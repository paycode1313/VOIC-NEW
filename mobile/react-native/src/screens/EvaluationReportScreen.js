import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../constants/ThemeContext';
import { getModeAccent, heroColors, modeKeyForRoleType } from '../constants/theme';
import { apiService } from '../services/apiService';
import {
  METRIC_TARGETS,
  REPORT_LOADING_CONFIG,
  SECTION_STATUS,
  buildKeyMoments,
  buildStructuredFeedback,
  evaluateMetricStatus,
  formatClockTimestamp,
  getStrings,
  isShortSession,
} from '../data/reportConfig';
import ConfirmModal from '../components/ConfirmModal';
import SessionSummaryHeader from '../components/SessionSummaryHeader';
import ShortSessionNotice from '../components/ShortSessionNotice';
import MetricCard from '../components/MetricCard';
import FeedbackSection from '../components/FeedbackSection';
import KeyMomentList from '../components/KeyMomentList';
import TranscriptSheet from '../components/TranscriptSheet';
import NextStepActions from '../components/NextStepActions';
import ShareNoteCard from '../components/ShareNoteCard';

const SCENARIO_TITLES = {
  wawancara: { id: 'Wawancara Kerja', en: 'Job Interview' },
  sidang: { id: 'Sidang Skripsi', en: 'Thesis Defense' },
  pitching: { id: 'Pitching Startup', en: 'Startup Pitch' },
};

const TRACKED_SECTIONS = [
  'summary',
  'metrics',
  'strengths',
  'improvements',
  'nextTarget',
  'keyMoments',
  'shareLink',
];

export default function EvaluationReportScreen({
  report: initialReport,
  role,
  scenario,
  language: propLanguage,
  modeKey,
  onPracticeAgain,
  onTryOtherScenario,
  onBackToHome,
}) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [reportData, setReportData] = useState(initialReport);
  useEffect(() => {
    setReportData(initialReport);
  }, [initialReport]);

  // Isi percakapan (transkrip dan momen kunci) tidak ikut di balasan akhir telepon maupun daftar riwayat.
  const initialSessionId = initialReport?.id || initialReport?.session_id;
  useEffect(() => {
    if (!initialSessionId || initialReport?.messages?.length) return undefined;
    let active = true;
    apiService
      .getPracticeSession(initialSessionId)
      .then((res) => {
        const messages = res?.session?.messages;
        if (active && Array.isArray(messages)) {
          setReportData((prev) => ({ ...prev, messages }));
        }
      })
      .catch((err) => console.warn('[VOIC] Transkrip gagal dimuat:', err?.message || err));
    return () => {
      active = false;
    };
  }, [initialReport, initialSessionId]);

  const resolvedModeKey =
    modeKey ||
    modeKeyForRoleType(
      role?.role_type || reportData?.ai_role?.role_type || reportData?.aiRole?.role_type
    );
  const accent = getModeAccent(resolvedModeKey);

  const band = reportData?.report || reportData?.feedback_notes?.exam_report || null;
  const coach = reportData?.coach_report || reportData?.feedback_notes?.coach_report || null;

  const sessionLanguage =
    propLanguage || coach?.language || band?.language || reportData?.language || 'id';
  const lang = sessionLanguage === 'en' ? 'en' : 'id';
  const t = useMemo(() => getStrings(lang), [lang]);

  const stats = coach?.stats || band?.stats || {};
  const durationSeconds = Number(reportData?.duration_seconds || stats?.speaking_seconds || 0);
  const userTurns = Number(stats?.turns ?? stats?.answers ?? 0);
  const totalWords = Number(stats?.total_words ?? 0);
  const wpm = Number(stats?.average_wpm ?? 0);
  const fillerCount = Number(stats?.filler_count ?? 0);

  const shortSession = isShortSession(durationSeconds, userTurns);
  const isCoachPendingOnServer = coach?.summary_source === 'pending';
  const shareUrl = reportData?.share_url || reportData?.report_url || '';

  // Server baru menulis catatan AI setelah diminta. Sambil menunggu, catatan dasarnya sudah ada di laporan,
  // jadi bila AI gagal atau terlalu lama, catatan dasar itu yang tampil, bukan pesan gagal.
  const needsCoachNotes = isCoachPendingOnServer && !shortSession && Boolean(initialSessionId);
  const [gaveUpWaiting, setGaveUpWaiting] = useState(false);

  const sectionStatus = useMemo(() => {
    let notes = SECTION_STATUS.Ready;
    if (shortSession) {
      notes = SECTION_STATUS.InsufficientData;
    } else if (needsCoachNotes && !gaveUpWaiting) {
      notes = SECTION_STATUS.Pending;
    } else if (isCoachPendingOnServer && !coach?.strengths?.length) {
      notes = SECTION_STATUS.Failed;
    }
    const measured = shortSession ? SECTION_STATUS.InsufficientData : SECTION_STATUS.Ready;
    return {
      summary: notes,
      metrics: measured,
      strengths: notes,
      improvements: notes,
      nextTarget: notes,
      keyMoments: notes,
      shareLink: shareUrl ? SECTION_STATUS.Ready : SECTION_STATUS.InsufficientData,
    };
  }, [shortSession, needsCoachNotes, gaveUpWaiting, isCoachPendingOnServer, coach?.strengths?.length, shareUrl]);

  const [isSlowLoading, setIsSlowLoading] = useState(false);
  const [previousStats, setPreviousStats] = useState(null);
  const [showTranscript, setShowTranscript] = useState(false);
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const bannerAnim = useRef(new Animated.Value(1)).current;
  const summaryPulseAnim = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (!mounted) return;
        setReduceMotion(Boolean(enabled));
        if (enabled) {
          fadeAnim.setValue(1);
        } else {
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 240,
            useNativeDriver: true,
          }).start();
        }
      })
      .catch(() => fadeAnim.setValue(1));
    return () => {
      mounted = false;
    };
  }, [fadeAnim]);

  const pendingCount = useMemo(
    () =>
      TRACKED_SECTIONS.filter((key) => sectionStatus[key] === SECTION_STATUS.Pending).length,
    [sectionStatus]
  );
  const completedCount = TRACKED_SECTIONS.length - pendingCount;
  const hasAnyPending = pendingCount > 0;

  // Animasi skeleton ringkasan utama saat pending
  useEffect(() => {
    if (sectionStatus.summary !== SECTION_STATUS.Pending) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(summaryPulseAnim, { toValue: 0.75, duration: 650, useNativeDriver: true }),
        Animated.timing(summaryPulseAnim, { toValue: 0.35, duration: 650, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [sectionStatus.summary, summaryPulseAnim]);

  // Transisi banner loading otomatis hilang saat semua bagian selesai/gagal
  useEffect(() => {
    if (reduceMotion) {
      bannerAnim.setValue(hasAnyPending ? 1 : 0);
      return;
    }
    Animated.timing(bannerAnim, {
      toValue: hasAnyPending ? 1 : 0,
      duration: 240,
      useNativeDriver: true,
    }).start();
  }, [hasAnyPending, reduceMotion, bannerAnim]);

  // Statistik sesi sebelumnya di skenario yang sama, untuk "vs sesi lalu"
  useEffect(() => {
    let active = true;
    apiService
      .getPracticeHistory()
      .then((res) => {
        const sessions = Array.isArray(res?.sessions?.data) ? res.sessions.data : [];
        const previous = sessions.find(
          (item) =>
            modeKeyForRoleType(item?.ai_role?.role_type || item?.aiRole?.role_type) === resolvedModeKey &&
            item.id < initialSessionId
        );
        const stats =
          (previous?.feedback_notes?.coach_report || previous?.coach_report)?.stats ||
          (previous?.feedback_notes?.exam_report || previous?.report)?.stats;
        if (active && stats) {
          setPreviousStats(stats);
        }
      })
      .catch((err) => console.warn('[VOIC] Sesi sebelumnya gagal dimuat:', err?.message || err));
    return () => {
      active = false;
    };
  }, [initialSessionId, resolvedModeKey]);

  // Minta catatan AI. Jawaban yang datang setelah batas waktu tetap dipakai.
  const [notesAttempt, setNotesAttempt] = useState(0);
  useEffect(() => {
    if (!needsCoachNotes) return undefined;

    let active = true;
    setGaveUpWaiting(false);
    setIsSlowLoading(false);
    const slowTimer = setTimeout(() => setIsSlowLoading(true), REPORT_LOADING_CONFIG.slowWarningMs);
    const timeoutTimer = setTimeout(() => setGaveUpWaiting(true), REPORT_LOADING_CONFIG.timeoutMs);

    apiService
      .getCoachNotes(initialSessionId)
      .then((res) => {
        if (!active) return;
        if (res?.coach_report && res.coach_report.summary_source !== 'pending') {
          setReportData((prev) => ({ ...prev, coach_report: res.coach_report }));
        } else {
          setGaveUpWaiting(true);
        }
      })
      .catch((err) => {
        console.warn('[VOIC] Catatan AI gagal dimuat:', err?.message || err);
        if (active) setGaveUpWaiting(true);
      });

    return () => {
      active = false;
      clearTimeout(slowTimer);
      clearTimeout(timeoutTimer);
    };
  }, [needsCoachNotes, initialSessionId, notesAttempt]);

  const retryCoachNotes = useCallback(() => setNotesAttempt((n) => n + 1), []);

  // Susun transkrip dari reportData.messages atau band.answers
  const transcriptMessages = useMemo(() => {
    const rawMessages = Array.isArray(reportData?.messages) ? reportData.messages : [];
    if (rawMessages.length > 0) {
      return rawMessages.map((msg, idx) => ({
        id: msg.id || idx,
        sender: msg.sender === 'user' ? 'user' : 'ai',
        message: msg.message || msg.text || '',
        timestamp:
          msg.timestamp_seconds != null
            ? formatClockTimestamp(msg.timestamp_seconds)
            : msg.meta?.timestamp_seconds != null
              ? formatClockTimestamp(msg.meta.timestamp_seconds)
              : '',
      }));
    }

    const answers = Array.isArray(band?.answers) ? band.answers : [];
    const flattened = [];
    answers.forEach((ans, idx) => {
      if (ans.question) {
        flattened.push({ id: `q-${idx}`, sender: 'ai', message: ans.question, timestamp: '' });
      }
      if (ans.answer) {
        flattened.push({ id: `a-${idx}`, sender: 'user', message: ans.answer, timestamp: '' });
      }
    });
    return flattened;
  }, [reportData?.messages, band?.answers]);

  const userMessages = useMemo(
    () => transcriptMessages.filter((m) => m.sender === 'user'),
    [transcriptMessages]
  );

  const scenarioTitle = SCENARIO_TITLES[resolvedModeKey]?.[lang] || SCENARIO_TITLES.wawancara[lang];
  const roleTitle = role?.title || role?.name || reportData?.ai_role?.title || 'AI Coach';
  const topicName = scenario?.name || reportData?.topic || '';
  const roleSubtitle =
    topicName && topicName.toLowerCase() !== scenarioTitle.toLowerCase()
      ? `${roleTitle} · ${topicName}`
      : roleTitle;

  const rawStrengths =
    coach?.strengths || band?.strengths || reportData?.feedback_notes?.strengths || [];
  const rawImprovements =
    coach?.practice ||
    (band?.focus || []).map((f) => `${f.title}: ${f.drill}`) ||
    reportData?.feedback_notes?.improvements ||
    [];

  const structuredStrengths = useMemo(
    () => buildStructuredFeedback(rawStrengths, userMessages, 'strength', lang),
    [rawStrengths, userMessages, lang]
  );

  const structuredImprovements = useMemo(
    () => buildStructuredFeedback(rawImprovements, userMessages, 'improvement', lang),
    [rawImprovements, userMessages, lang]
  );

  const keyMoments = useMemo(
    () =>
      buildKeyMoments({
        strengths: structuredStrengths,
        improvements: structuredImprovements,
        userMessages,
        answers: band?.answers,
        language: lang,
      }),
    [structuredStrengths, structuredImprovements, userMessages, band?.answers, lang]
  );

  // Ringkasan & target hanya diambil dari data percakapan saat status "ready"
  const mainInsightText =
    sectionStatus.summary === SECTION_STATUS.Ready
      ? structuredStrengths[0]?.observation || reportData?.ai_conclusion || ''
      : '';

  const nextTargetText =
    sectionStatus.nextTarget === SECTION_STATUS.Ready
      ? structuredImprovements[0]?.observation || ''
      : '';

  const formatDelta = (currentVal, prevVal, unit = '') => {
    if (prevVal == null || Number.isNaN(Number(prevVal))) return '';
    const diff = Number(currentVal) - Number(prevVal);
    if (diff === 0) return '';
    const sign = diff > 0 ? '+' : '';
    return `${sign}${diff}${unit ? ` ${unit}` : ''} ${t.vsPrevious}`;
  };

  const turnsStatus = evaluateMetricStatus('turns', userTurns, lang);
  const wordsStatus = evaluateMetricStatus('words', totalWords, lang);
  const wpmStatus = evaluateMetricStatus('wpm', wpm, lang);
  const fillersStatus = evaluateMetricStatus('fillers', fillerCount, lang);

  const formatDurationText = (totalSec) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    if (m > 0 && s > 0) return `${m} ${t.minuteUnit} ${s} ${t.secondUnit}`;
    if (m > 0) return `${m} ${t.minuteUnit}`;
    return `${s} ${t.secondUnit}`;
  };

  const sessionDateText = useMemo(() => {
    const rawDate = reportData?.created_at || reportData?.updated_at;
    if (!rawDate) return '';
    try {
      return new Date(rawDate).toLocaleDateString(lang === 'en' ? 'en-US' : 'id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch (e) {
      return '';
    }
  }, [reportData?.created_at, reportData?.updated_at, lang]);

  const handleRequestClose = () => {
    if (hasAnyPending) {
      setShowUnsavedModal(true);
      return;
    }
    onBackToHome?.();
  };

  const progressText = t.loadingProgress
    .replace('{done}', String(completedCount))
    .replace('{total}', String(TRACKED_SECTIONS.length));

  if (!reportData) {
    return (
      <View style={styles.container}>
        <SessionSummaryHeader
          accent={accent}
          scenarioTitle={scenarioTitle}
          roleSubtitle={roleSubtitle}
          language={lang}
          onClose={handleRequestClose}
        />
        <View style={styles.errorState}>
          <View style={styles.errorIconBox}>
            <Feather name="alert-circle" size={24} color={colors.warningText} />
          </View>
          <Text style={styles.errorTitle}>{t.errorTitle}</Text>
          <Text style={styles.errorSubtitle}>{t.errorSubtitle}</Text>
          <Pressable
            onPress={retryCoachNotes}
            accessibilityRole="button"
            style={({ pressed }) => [styles.retryBtn, pressed && { transform: [{ scale: 0.98 }] }]}
          >
            <Feather name="refresh-cw" size={15} color={colors.onPrimary} />
            <Text style={styles.retryBtnText}>{t.retry}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <SessionSummaryHeader
        accent={accent}
        scenarioTitle={scenarioTitle}
        roleSubtitle={roleSubtitle}
        language={lang}
        onClose={handleRequestClose}
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={[styles.innerWrap, { opacity: fadeAnim }]}>
          {/* Banner loading bertahap: hanya tampil saat ada bagian "pending" */}
          {hasAnyPending && (
            <Animated.View style={[styles.loadingBanner, { opacity: bannerAnim }]}>
              <View style={styles.loadingTopRow}>
                <Feather name="loader" size={15} color={colors.accentCyan} />
                <Text style={styles.loadingBannerText}>
                  {isSlowLoading ? t.loadingSlowWarning : t.loadingText}
                </Text>
              </View>
              <Text style={styles.loadingProgressText}>{progressText}</Text>
            </Animated.View>
          )}

          {/* 1. Ringkasan sesi / State sesi pendek */}
          {shortSession ? (
            <ShortSessionNotice language={lang} />
          ) : (
            <LinearGradient
              colors={heroColors.heroCardGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.insightCard}
            >
              <View style={styles.insightTop}>
                <View style={styles.insightTopLeft}>
                  <Feather name="message-square" size={15} color={heroColors.accentCyan} />
                  <Text style={styles.insightLabel}>{t.insightTitle}</Text>
                </View>
                {sectionStatus.summary === SECTION_STATUS.Pending && (
                  <View style={styles.pendingPill}>
                    <Text style={styles.pendingPillText}>{t.sectionComposing}</Text>
                  </View>
                )}
              </View>

              {sectionStatus.summary === SECTION_STATUS.Pending && (
                <View style={styles.insightSkeletonWrap}>
                  <Animated.View style={[styles.insightSkelLine, { opacity: summaryPulseAnim }]} />
                  <Animated.View style={[styles.insightSkelShort, { opacity: summaryPulseAnim }]} />
                </View>
              )}

              {sectionStatus.summary === SECTION_STATUS.Failed && (
                <View style={styles.insightFailedRow}>
                  <Text style={styles.insightFailedText}>{t.sectionFailedTitle}</Text>
                  <Pressable onPress={retryCoachNotes} hitSlop={8}>
                    <Text style={styles.insightRetryText}>{t.retry}</Text>
                  </Pressable>
                </View>
              )}

              {sectionStatus.summary === SECTION_STATUS.Ready && !!mainInsightText && (
                <>
                  <Text style={styles.insightMain}>{mainInsightText}</Text>
                  <Text style={styles.insightNote}>{t.insightSubtitle}</Text>
                </>
              )}
            </LinearGradient>
          )}

          {transcriptMessages.length > 0 && (
            <Pressable
              onPress={() => setShowTranscript(true)}
              accessibilityRole="button"
              accessibilityLabel={t.viewTranscript}
              style={({ pressed, hovered, focused }) => [
                styles.transcriptBtn,
                hovered && styles.transcriptBtnHovered,
                pressed && styles.transcriptBtnPressed,
                focused && styles.transcriptBtnFocused,
              ]}
            >
              <Feather name="file-text" size={15} color={colors.accentCyan} />
              <Text style={styles.transcriptBtnText}>{t.viewTranscript}</Text>
              <Feather name="chevron-right" size={16} color={colors.accentCyan} />
            </Pressable>
          )}

          {/* 2. Yang udah oke & Yang perlu dilatih */}
          <FeedbackSection
            title={t.strengthsTitle}
            icon="check-circle"
            tone="success"
            items={structuredStrengths}
            status={sectionStatus.strengths}
            language={lang}
            onRetry={retryCoachNotes}
          />

          <FeedbackSection
            title={t.improvementsTitle}
            icon="zap"
            tone="warning"
            items={structuredImprovements}
            status={sectionStatus.improvements}
            language={lang}
            onRetry={retryCoachNotes}
          />

          {/* 3. Metrik bicara */}
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <Feather name="bar-chart-2" size={16} color={colors.accentCyan} />
              <Text style={styles.sectionTitle}>{t.metricsTitle}</Text>
            </View>

            <View style={styles.metricsGrid}>
              <MetricCard
                icon="message-circle"
                label={t.turnsLabel}
                valueText={`${userTurns}x`}
                targetText={METRIC_TARGETS.turns.idealLabel[lang]}
                statusLabel={turnsStatus.label}
                statusTone={turnsStatus.tone}
                deltaText={formatDelta(userTurns, previousStats?.turns ?? previousStats?.answers)}
                sectionStatus={
                  userTurns > 0 ? SECTION_STATUS.Ready : sectionStatus.metrics
                }
                language={lang}
                onRetry={retryCoachNotes}
              />

              <MetricCard
                icon="type"
                label={t.wordsLabel}
                valueText={`${totalWords}`}
                targetText={METRIC_TARGETS.words.idealLabel[lang]}
                statusLabel={wordsStatus.label}
                statusTone={wordsStatus.tone}
                deltaText={formatDelta(totalWords, previousStats?.total_words)}
                sectionStatus={
                  totalWords > 0 ? SECTION_STATUS.Ready : sectionStatus.metrics
                }
                language={lang}
                onRetry={retryCoachNotes}
              />

              <MetricCard
                icon="activity"
                label={t.tempoLabel}
                valueText={wpm > 0 ? `${wpm} ${t.tempoUnit}` : '—'}
                targetText={METRIC_TARGETS.wpm.idealLabel[lang]}
                statusLabel={wpmStatus.label}
                statusTone={wpmStatus.tone}
                deltaText={!shortSession ? formatDelta(wpm, previousStats?.average_wpm, t.tempoUnit) : ''}
                sectionStatus={
                  shortSession || wpm === 0
                    ? SECTION_STATUS.InsufficientData
                    : sectionStatus.metrics
                }
                language={lang}
                onRetry={retryCoachNotes}
              />

              <MetricCard
                icon="volume-2"
                label={t.fillersLabel}
                valueText={fillerCount === 0 ? t.fillerClean : `${fillerCount}`}
                targetText={METRIC_TARGETS.fillers.idealLabel[lang]}
                statusLabel={fillerCount === 0 ? t.statusGood : fillersStatus.label}
                statusTone={fillersStatus.tone}
                tooltipText={t.fillerTooltip}
                sectionStatus={
                  shortSession ? SECTION_STATUS.InsufficientData : sectionStatus.metrics
                }
                language={lang}
                onRetry={retryCoachNotes}
              />
            </View>
          </View>

          {/* 4. Momen kunci */}
          <KeyMomentList
            moments={keyMoments}
            status={sectionStatus.keyMoments}
            language={lang}
          />

          {/* 5. Aksi lanjut */}
          <NextStepActions
            nextTarget={nextTargetText}
            targetStatus={sectionStatus.nextTarget}
            language={lang}
            onRetryTarget={retryCoachNotes}
            onPracticeAgain={onPracticeAgain || onBackToHome}
            onTryOther={onTryOtherScenario || onBackToHome}
            onBackHome={onBackToHome}
          />

          {/* 6. Bagikan & link catatan */}
          {sectionStatus.shareLink === SECTION_STATUS.Ready && (
            <ShareNoteCard
              shareUrl={shareUrl}
              sessionDateText={sessionDateText}
              durationText={formatDurationText(durationSeconds)}
              language={lang}
            />
          )}
        </Animated.View>
      </ScrollView>

      <TranscriptSheet
        visible={showTranscript}
        messages={transcriptMessages}
        speakerCoachName={role?.name || t.speakerCoach}
        language={lang}
        onClose={() => setShowTranscript(false)}
      />

      <ConfirmModal
        visible={showUnsavedModal}
        icon="alert-circle"
        tone="primary"
        title={t.unsavedTitle}
        message={t.unsavedMessage}
        cancelLabel={t.cancel}
        confirmLabel={t.confirmClose}
        onCancel={() => setShowUnsavedModal(false)}
        onConfirm={() => {
          setShowUnsavedModal(false);
          onBackToHome?.();
        }}
      />
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 16,
    },
    innerWrap: {
      width: '100%',
      maxWidth: 480,
      alignSelf: 'center',
      gap: 16,
    },
    loadingBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 14,
      backgroundColor: colors.tint,
      borderWidth: 1,
      borderColor: colors.tintBorder,
    },
    loadingTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flex: 1,
      minWidth: 0,
    },
    loadingBannerText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.accentCyan,
      flexShrink: 1,
    },
    loadingProgressText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
      flexShrink: 0,
    },
    insightCard: {
      minHeight: 104,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: heroColors.cardBorder,
      padding: 16,
      gap: 8,
    },
    insightTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    insightTopLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    insightLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: heroColors.accentCyan,
    },
    pendingPill: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 999,
      backgroundColor: 'rgba(56, 189, 248, 0.14)',
      borderWidth: 1,
      borderColor: 'rgba(56, 189, 248, 0.3)',
    },
    pendingPillText: {
      fontSize: 11,
      fontWeight: '600',
      color: heroColors.accentCyan,
    },
    insightSkeletonWrap: {
      gap: 8,
      paddingTop: 4,
    },
    insightSkelLine: {
      width: '92%',
      height: 16,
      borderRadius: 6,
      backgroundColor: 'rgba(148, 163, 184, 0.25)',
    },
    insightSkelShort: {
      width: '64%',
      height: 14,
      borderRadius: 5,
      backgroundColor: 'rgba(148, 163, 184, 0.18)',
    },
    insightFailedRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    insightFailedText: {
      fontSize: 13,
      color: heroColors.warningText,
      fontWeight: '600',
    },
    insightRetryText: {
      fontSize: 13,
      fontWeight: '700',
      color: heroColors.accentCyan,
    },
    insightMain: {
      fontSize: 15,
      fontWeight: '700',
      color: heroColors.textStrong,
      lineHeight: 22,
    },
    insightNote: {
      fontSize: 13,
      color: '#CBD5E1',
      lineHeight: 18,
    },
    transcriptBtn: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      borderRadius: 14,
      backgroundColor: colors.tint,
      borderWidth: 1,
      borderColor: colors.tintBorder,
      paddingHorizontal: 14,
    },
    transcriptBtnHovered: {
      borderColor: colors.primaryLight,
    },
    transcriptBtnPressed: {
      transform: [{ scale: 0.98 }],
    },
    transcriptBtnFocused: {
      borderColor: colors.primaryLight,
    },
    transcriptBtnText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.accentCyan,
    },
    sectionBlock: {
      gap: 10,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 2,
    },
    sectionTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.textStrong,
    },
    metricsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      gap: 8,
    },
    errorState: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 24,
      gap: 10,
    },
    errorIconBox: {
      width: 52,
      height: 52,
      borderRadius: 16,
      backgroundColor: colors.warningSoft,
      borderWidth: 1,
      borderColor: colors.warningBorder,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    errorTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.textStrong,
      textAlign: 'center',
    },
    errorSubtitle: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 20,
    },
    retryBtn: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 20,
      borderRadius: 14,
      backgroundColor: colors.primary,
      marginTop: 8,
    },
    retryBtnText: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.onPrimary,
    },
  });
