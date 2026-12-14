import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  BackHandler,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getModeAccent, heroColors, withAlpha } from '../constants/theme';
import { useTheme } from '../constants/ThemeContext';
import { apiService } from '../services/apiService';
import VoicLogo from '../components/VoicLogo';
import { showAlert } from '../utils/dialog';

// Warna tiap penguji (amber / indigo / violet) berasal dari getModeAccent, sama dengan web.
const MODE_VISUALS = {
  wawancara: {
    icon: 'briefcase',
    avatar: require('../../assets/avatars/hrd.jpg'),
    badge: 'KARIR · HRD RECRUITER',
  },
  sidang: {
    icon: 'book-open',
    avatar: require('../../assets/avatars/dosen.jpg'),
    badge: 'AKADEMIK · DOSEN PENGUJI',
  },
  pitching: {
    icon: 'trending-up',
    avatar: require('../../assets/avatars/investor.jpg'),
    badge: 'VENTURE · INVESTOR VC',
  },
};

function getUserInitials(name) {
  if (!name) return 'V';
  return name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');
}

export default function HomeScreen({ user, onStartPractice }) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const scrollRef = useRef(null);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [modes, setModes] = useState([]);
  const [step, setStep] = useState(1); // 1 = pilih penguji, 2 = atur sesi
  const [selectedModeKey, setSelectedModeKey] = useState('wawancara');
  const [sessionType, setSessionType] = useState('exam'); // 'exam' | 'coach'
  const [language, setLanguage] = useState('id'); // 'id' | 'en'
  const [selectedTopic, setSelectedTopic] = useState('');
  const [customTopic, setCustomTopic] = useState('');
  const [contextMaterial, setContextMaterial] = useState('');
  const [topicFocused, setTopicFocused] = useState(false);
  const [contextFocused, setContextFocused] = useState(false);
  const [isStarting, setIsStarting] = useState(false);

  useEffect(() => {
    loadModes();
  }, []);

  // Tombol back Android: dari langkah 2 kembali ke langkah 1, bukan keluar aplikasi.
  useEffect(() => {
    if (Platform.OS !== 'android' || step !== 2) {
      return undefined;
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setStep(1);
      return true;
    });
    return () => subscription.remove();
  }, [step]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [step]);

  const loadModes = async () => {
    setIsLoading(true);
    setLoadError(false);
    try {
      const res = await apiService.getExamModes('id');
      if (res.success && Array.isArray(res.modes) && res.modes.length > 0) {
        setModes(res.modes);
        setSelectedModeKey(res.modes[0].key);
        const firstTopics = res.modes[0].topics_i18n?.id || res.modes[0].topics || [];
        if (firstTopics.length > 0) {
          setSelectedTopic(firstTopics[0]);
        }
      } else {
        setLoadError(true);
      }
    } catch (err) {
      console.log('Error fetching exam modes:', err);
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  };

  const selectedMode = modes.find((m) => m.key === selectedModeKey) || modes[0] || null;
  const isEn = language === 'en';

  const handleSelectMode = (mode) => {
    setSelectedModeKey(mode.key);
    const nextTopics = mode.topics_i18n?.[language] || mode.topics || [];
    setSelectedTopic(nextTopics[0] || '');
    setCustomTopic('');
    setStep(2);
  };

  const handleChangeLanguage = (nextLang) => {
    setLanguage(nextLang);
    if (selectedMode) {
      const currentList = selectedMode.topics_i18n?.[language] || selectedMode.topics || [];
      const nextList = selectedMode.topics_i18n?.[nextLang] || selectedMode.topics || [];
      const currentIdx = currentList.indexOf(selectedTopic);
      if (currentIdx >= 0 && nextList[currentIdx]) {
        setSelectedTopic(nextList[currentIdx]);
      } else if (nextList.length > 0 && selectedTopic !== '') {
        setSelectedTopic(nextList[0]);
      }
    }
  };

  const resolvedTopic = customTopic.trim() || selectedTopic || null;

  const handleStart = async () => {
    if (!selectedMode) return;
    setIsStarting(true);
    try {
      const res = await apiService.startExam(selectedMode.key, {
        topic: resolvedTopic,
        language,
        contextMaterial: contextMaterial.trim() || null,
        sessionType,
      });

      if (res.success) {
        onStartPractice({
          sessionId: res.session_id,
          modeKey: selectedMode.key,
          role: {
            name: selectedMode.examiner?.name || 'VOIC AI',
            title: selectedMode.examiner?.title_i18n?.[language] || selectedMode.examiner?.title || '',
            role_type: selectedMode.role_type,
          },
          scenario: {
            name: resolvedTopic || (selectedMode.title_i18n?.[language] || selectedMode.title),
          },
          language,
          sessionType,
          initialGreeting: res.examiner_message?.text || '',
          initialAudioUrl: res.examiner_message?.audio_url,
          partTitle: res.part_title,
          initialPayload: res,
        });
      } else if (res.message && !String(res.message).toLowerCase().includes('unauthenticated')) {
        showAlert('Gagal Memulai Sesi', res.message || 'Coba periksa kembali pilihanmu.');
      }
    } catch (err) {
      showAlert('Gagal Memulai Sesi', 'Pastikan server Laravel aktif dan koneksi Wi-Fi stabil.');
    } finally {
      setIsStarting(false);
    }
  };

  const renderTopBar = () => (
    <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 14) }]}>
      <View style={styles.brandRow}>
        <VoicLogo width={84} height={24} wordmarkColor={colors.textStrong} />
        <View style={styles.liveChip}>
          <View style={styles.liveChipDot} />
          <Text style={styles.liveChipText}>ONLINE</Text>
        </View>
      </View>

      <View style={styles.userProfilePill}>
        <View style={styles.userAvatarCircle}>
          <Text style={styles.userAvatarInitials}>{getUserInitials(user?.name)}</Text>
        </View>
        <Text style={styles.userGreeting} numberOfLines={1}>
          {user?.name?.split(' ')[0] || 'Peserta'}
        </Text>
      </View>
    </View>
  );

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Menyiapkan Penguji AI VOIC...</Text>
      </View>
    );
  }

  if (loadError || modes.length === 0) {
    return (
      <View style={styles.container}>
        {renderTopBar()}
        <View style={styles.errorState}>
          <View style={styles.errorIcon}>
            <Feather name="wifi-off" size={26} color={colors.warning} />
          </View>
          <Text style={styles.errorTitle}>Daftar penguji belum bisa dimuat</Text>
          <Text style={styles.errorCopy}>
            Pastikan server Laravel aktif dan HP berada di Wi-Fi yang sama dengan laptop, lalu coba lagi.
          </Text>
          <TouchableOpacity style={styles.retryButton} onPress={loadModes} activeOpacity={0.85}>
            <Feather name="refresh-cw" size={15} color={colors.onPrimary} />
            <Text style={styles.retryText}>Coba Lagi</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const accent = getModeAccent(selectedMode?.key);
  const accentText = colors.mode === 'light' ? accent.dark : accent.light;
  const visual = MODE_VISUALS[selectedMode?.key] || MODE_VISUALS.sidang;

  const modeTitle = selectedMode?.title_i18n?.[language] || selectedMode?.title || 'Simulasi';
  const modeTopicLabel = selectedMode?.topic_label_i18n?.[language] || selectedMode?.topic_label || 'Topik Latihan';
  const modeTopicPlaceholder = selectedMode?.topic_placeholder_i18n?.[language] || selectedMode?.topic_placeholder || 'Tulis topik spesifik...';
  const modeContextLabel = selectedMode?.context_label_i18n?.[language] || selectedMode?.context_label || 'Catatan konteks tambahan (opsional)';
  const modeTopics = selectedMode?.topics_i18n?.[language] || selectedMode?.topics || [];
  const examinerTitle = selectedMode?.examiner?.title_i18n?.[language] || selectedMode?.examiner?.title || '';

  const renderStepIndicator = () => (
    <View style={styles.stepIndicator} accessibilityLabel={`Langkah ${step} dari 2`}>
      <View style={styles.stepDots}>
        <View style={[styles.stepDot, styles.stepDotActive]} />
        <View style={[styles.stepDot, step === 2 && styles.stepDotActive]} />
      </View>
      <Text style={styles.stepIndicatorText}>
        {step === 1 ? 'LANGKAH 1 DARI 2 · PILIH PENGUJI' : 'LANGKAH 2 DARI 2 · ATUR SESI'}
      </Text>
    </View>
  );

  const renderStepOne = () => (
    <>
      {/* Hero ringkas: selalu gelap di kedua tema, seperti panel navy di web */}
      <LinearGradient
        colors={heroColors.heroCardGradient}
        style={styles.heroBanner}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={styles.heroGlowAccent} />
        <View style={styles.heroTag}>
          <Feather name="cpu" size={11} color={heroColors.accentCyan} />
          <Text style={styles.heroTagText}>AI VOICE & OPTICS COACH</Text>
        </View>
        <Text style={styles.heroTitle}>
          {isEn ? 'Who will examine you today?' : 'Mau latihan dengan penguji AI mana?'}
        </Text>
        <View style={styles.heroFacts}>
          <View style={styles.heroFact}>
            <Feather name="layers" size={12} color={heroColors.accentCyan} />
            <Text style={styles.heroFactText}>{isEn ? '3 parts' : '3 bagian'}</Text>
          </View>
          <View style={styles.heroFact}>
            <Feather name="mic" size={12} color={heroColors.success} />
            <Text style={styles.heroFactText}>{isEn ? 'Voice & gaze' : 'Suara & tatapan'}</Text>
          </View>
          <View style={styles.heroFact}>
            <Feather name="award" size={12} color={heroColors.warningText} />
            <Text style={styles.heroFactText}>{isEn ? 'Band 0–9 report' : 'Rapor Band 0–9'}</Text>
          </View>
        </View>
      </LinearGradient>

      {renderStepIndicator()}

      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>
          {isEn ? 'Choose Simulation & Examiner' : 'Pilih Simulasi & Penguji AI'}
        </Text>
        <View style={styles.sectionCountPill}>
          <Text style={styles.sectionCountText}>{modes.length} Mode</Text>
        </View>
      </View>

      {modes.map((mode) => {
        const modeAccent = getModeAccent(mode.key);
        const modeAccentText = colors.mode === 'light' ? modeAccent.dark : modeAccent.light;
        const modeVisual = MODE_VISUALS[mode.key] || MODE_VISUALS.sidang;
        const localizedTitle = mode.title_i18n?.[language] || mode.title;
        const localizedTagline = mode.tagline_i18n?.[language] || mode.tagline;
        const localizedExaminerTitle = mode.examiner?.title_i18n?.[language] || mode.examiner?.title;
        const partsLabel = (mode.parts || [])
          .map((p) => p.title_i18n?.[language] || p.title)
          .join(' · ');

        return (
          <TouchableOpacity
            key={mode.key}
            onPress={() => handleSelectMode(mode)}
            style={styles.modeCard}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={`${localizedTitle} bersama ${mode.examiner?.name || 'penguji AI'}`}
          >
            <View style={styles.modeCardTop}>
              <View style={styles.modeAvatarWrap}>
                <Image
                  source={modeVisual.avatar}
                  style={[styles.modeAvatarImg, { borderColor: withAlpha(modeAccent.rgb, 0.55) }]}
                />
                <View style={styles.modeOnlineDot} />
              </View>

              <View style={styles.modeMetaCol}>
                <View
                  style={[
                    styles.modeBadge,
                    {
                      backgroundColor: withAlpha(modeAccent.rgb, 0.14),
                      borderColor: withAlpha(modeAccent.rgb, 0.35),
                    },
                  ]}
                >
                  <Feather name={modeVisual.icon} size={10} color={modeAccentText} />
                  <Text style={[styles.modeBadgeText, { color: modeAccentText }]}>{modeVisual.badge}</Text>
                </View>
                <Text style={styles.modeTitle}>{localizedTitle}</Text>
                <Text style={styles.modeExaminer}>
                  {mode.examiner?.name} · {localizedExaminerTitle}
                </Text>
              </View>

              <View style={[styles.modeChevron, { backgroundColor: modeAccent.main }]}>
                <Feather name="arrow-right" size={16} color={colors.onPrimary} />
              </View>
            </View>

            <Text style={styles.modeTagline}>{localizedTagline}</Text>

            {partsLabel ? (
              <View style={styles.modePartsStrip}>
                <Feather name="list" size={12} color={colors.textMuted} />
                <Text style={styles.modePartsText} numberOfLines={1}>
                  {partsLabel}
                </Text>
              </View>
            ) : null}
          </TouchableOpacity>
        );
      })}
    </>
  );

  const renderStepTwo = () => (
    <>
      <TouchableOpacity
        style={styles.backRow}
        onPress={() => setStep(1)}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={isEn ? 'Change examiner' : 'Ganti penguji'}
      >
        <Feather name="chevron-left" size={18} color={colors.textSecondary} />
        <Text style={styles.backText}>{isEn ? 'Change examiner' : 'Ganti penguji'}</Text>
      </TouchableOpacity>

      {/* Penguji terpilih */}
      <View style={[styles.examinerCard, { borderColor: withAlpha(accent.rgb, 0.4) }]}>
        <View style={[styles.examinerGlow, { backgroundColor: withAlpha(accent.rgb, colors.mode === 'light' ? 0.1 : 0.16) }]} />
        <Image source={visual.avatar} style={[styles.examinerAvatar, { borderColor: accent.main }]} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.examinerEyebrow, { color: accentText }]}>{visual.badge}</Text>
          <Text style={styles.examinerName}>{selectedMode?.examiner?.name}</Text>
          <Text style={styles.examinerRole} numberOfLines={1}>
            {modeTitle}{examinerTitle ? ` · ${examinerTitle}` : ''}
          </Text>
        </View>
        <View style={styles.examinerOnline}>
          <View style={styles.examinerOnlineDot} />
          <Text style={styles.examinerOnlineText}>Online</Text>
        </View>
      </View>

      {renderStepIndicator()}

      {/* Gaya latihan & bahasa */}
      <View style={styles.sectionCard}>
        <Text style={styles.cardTitle}>
          {isEn ? 'How do you want to practise?' : 'Mau mode latihan yang seperti apa?'}
        </Text>

        <View style={styles.sessionTypeGrid}>
          {[
            {
              key: 'exam',
              icon: 'target',
              title: isEn ? 'Mock Exam' : 'Simulasi Ujian',
              desc: isEn ? '3 parts · Band score 0–9 & full report' : '3 bagian · Ada nilai Band 0–9 & rapor',
            },
            {
              key: 'coach',
              icon: 'message-circle',
              title: isEn ? 'Coach Chat' : 'Ngobrol Coach',
              desc: isEn ? '10 min · Relaxed, guided tips, no score' : '10 mnt · Santai, diajari cara jawab',
            },
          ].map((type) => {
            const isActive = sessionType === type.key;
            return (
              <TouchableOpacity
                key={type.key}
                style={[
                  styles.typeCard,
                  isActive && {
                    borderColor: accent.main,
                    backgroundColor: withAlpha(accent.rgb, colors.mode === 'light' ? 0.07 : 0.12),
                  },
                ]}
                onPress={() => setSessionType(type.key)}
                activeOpacity={0.85}
                accessibilityRole="radio"
                accessibilityState={{ selected: isActive }}
              >
                <View style={styles.typeCardTop}>
                  <Feather name={type.icon} size={16} color={isActive ? accentText : colors.textSecondary} />
                  {isActive && <Feather name="check-circle" size={14} color={accentText} />}
                </View>
                <Text style={[styles.typeCardTitle, isActive && { color: colors.textStrong }]}>{type.title}</Text>
                <Text style={styles.typeCardDesc}>{type.desc}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={[styles.inputLabel, { marginTop: 16 }]}>{isEn ? 'LANGUAGE' : 'BAHASA'}</Text>
        <View style={styles.segmentedRow}>
          {[
            { key: 'id', code: 'ID', label: 'Bahasa Indonesia' },
            { key: 'en', code: 'EN', label: 'English' },
          ].map((lang) => {
            const isActive = language === lang.key;
            return (
              <TouchableOpacity
                key={lang.key}
                style={[styles.segmentBtn, isActive && styles.segmentBtnActive]}
                onPress={() => handleChangeLanguage(lang.key)}
                activeOpacity={0.85}
                accessibilityRole="radio"
                accessibilityState={{ selected: isActive }}
              >
                <Text style={[styles.segmentCode, isActive && { backgroundColor: accent.main, color: colors.onPrimary }]}>
                  {lang.code}
                </Text>
                <Text style={[styles.segmentText, isActive && styles.segmentTextActive]}>{lang.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Topik */}
      <View style={styles.sectionCard}>
        <Text style={styles.cardTitle}>{modeTopicLabel}</Text>
        <Text style={styles.cardSub}>
          {isEn
            ? 'Pick a preset below or type your own so examiner questions stay relevant.'
            : 'Pilih salah satu di bawah atau tulis sendiri agar pertanyaan penguji langsung nyambung.'}
        </Text>

        <View style={[styles.topicChipWrap, { marginTop: 12 }]}>
          {modeTopics.map((topic) => {
            const isPicked = !customTopic.trim() && selectedTopic === topic;
            return (
              <TouchableOpacity
                key={topic}
                onPress={() => {
                  setCustomTopic('');
                  setSelectedTopic(topic);
                }}
                style={[
                  styles.topicChip,
                  isPicked && {
                    backgroundColor: withAlpha(accent.rgb, 0.16),
                    borderColor: accent.main,
                  },
                ]}
                activeOpacity={0.85}
              >
                <Text style={[styles.topicChipText, isPicked && styles.topicChipTextActive]}>{topic}</Text>
              </TouchableOpacity>
            );
          })}
          {(() => {
            const isGeneral = !customTopic.trim() && selectedTopic === '';
            return (
              <TouchableOpacity
                onPress={() => {
                  setCustomTopic('');
                  setSelectedTopic('');
                }}
                style={[
                  styles.topicChip,
                  isGeneral && {
                    backgroundColor: withAlpha(accent.rgb, 0.16),
                    borderColor: accent.main,
                  },
                ]}
                activeOpacity={0.85}
              >
                <Text style={[styles.topicChipText, isGeneral && styles.topicChipTextActive]}>
                  {isEn ? 'General / Any' : 'Bebas / Umum'}
                </Text>
              </TouchableOpacity>
            );
          })()}
        </View>

        <Text style={[styles.inputLabel, { marginTop: 16 }]}>
          {isEn ? 'OR TYPE YOUR EXACT TOPIC' : 'ATAU TULIS TOPIK SPESIFIKMU'}
        </Text>
        <TextInput
          style={[styles.textInput, topicFocused && { borderColor: accent.main }]}
          placeholder={modeTopicPlaceholder}
          placeholderTextColor={colors.textMuted}
          value={customTopic}
          onChangeText={setCustomTopic}
          onFocus={() => setTopicFocused(true)}
          onBlur={() => setTopicFocused(false)}
          maxLength={150}
        />

        <View style={styles.contextLabelRow}>
          <Text style={styles.inputLabelFlat} numberOfLines={1}>{modeContextLabel.toUpperCase()}</Text>
          <Text style={styles.charCounter}>{contextMaterial.length}/300</Text>
        </View>
        <TextInput
          style={[styles.textInput, styles.textArea, contextFocused && { borderColor: accent.main }]}
          placeholder={
            isEn
              ? 'Optional: key points, abstract, or background to guide follow-up questions...'
              : 'Opsional: ringkasan singkat agar penguji bisa bertanya lebih tajam...'
          }
          placeholderTextColor={colors.textMuted}
          value={contextMaterial}
          onChangeText={setContextMaterial}
          onFocus={() => setContextFocused(true)}
          onBlur={() => setContextFocused(false)}
          multiline
          maxLength={300}
        />
      </View>
    </>
  );

  return (
    <View style={styles.container}>
      {renderTopBar()}

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {step === 1 ? renderStepOne() : renderStepTwo()}
        <View style={{ height: step === 2 ? 24 : 32 + Math.max(insets.bottom, 0) }} />
      </ScrollView>

      {/* Aksi utama menempel di bawah supaya selalu terlihat tanpa menggulir */}
      {step === 2 && (
        <View style={styles.footer}>
          <View style={styles.summaryStrip}>
            <View style={{ flex: 1 }}>
              <Text style={styles.summaryEyebrow}>{isEn ? 'READY TO START' : 'RINGKASAN SIAP MULAI'}</Text>
              <Text style={styles.summaryStripText} numberOfLines={1}>
                {modeTitle} · {resolvedTopic || (isEn ? 'General topic' : 'Topik umum')}
              </Text>
            </View>
            <Text style={[styles.summaryStripBadge, { color: accentText, backgroundColor: withAlpha(accent.rgb, 0.14) }]}>
              {sessionType === 'coach' ? 'COACH 10M' : 'SIMULASI'}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.startButton, { shadowColor: accent.main }]}
            onPress={handleStart}
            disabled={isStarting || !selectedMode}
            activeOpacity={0.88}
            accessibilityRole="button"
          >
            <LinearGradient
              colors={accent.gradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.buttonGradient}
            >
              {isStarting ? (
                <ActivityIndicator color={colors.onPrimary} />
              ) : (
                <View style={styles.ctaContent}>
                  <Feather name="video" size={18} color={colors.onPrimary} />
                  <Text style={styles.startButtonText}>
                    {sessionType === 'coach'
                      ? (isEn ? `Chat with ${modeTitle} Coach` : `Ngobrol Coach ${modeTitle}`)
                      : (isEn ? `Start ${modeTitle}` : `Mulai ${modeTitle}`)}
                  </Text>
                  <Feather name="arrow-right" size={17} color="rgba(255, 255, 255, 0.85)" />
                </View>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const createStyles = (colors) => {
  const isLight = colors.mode === 'light';
  const cardShadow = isLight
    ? {
        shadowColor: colors.shadowColor,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.06,
        shadowRadius: 12,
        elevation: 1,
      }
    : {};

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    centerContainer: {
      flex: 1,
      backgroundColor: colors.background,
      justifyContent: 'center',
      alignItems: 'center',
    },
    loadingText: {
      color: colors.textSecondary,
      fontSize: 13,
      marginTop: 12,
      fontWeight: '500',
    },

    errorState: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 32,
    },
    errorIcon: {
      width: 60,
      height: 60,
      borderRadius: 30,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.warningSoft,
      borderWidth: 1,
      borderColor: colors.warningBorder,
      marginBottom: 16,
    },
    errorTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.textStrong,
      textAlign: 'center',
    },
    errorCopy: {
      fontSize: 13,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 19,
      marginTop: 8,
    },
    retryButton: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 20,
      paddingHorizontal: 22,
      borderRadius: 14,
      backgroundColor: colors.primary,
    },
    retryText: {
      color: colors.onPrimary,
      fontSize: 14,
      fontWeight: '800',
    },

    topBar: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingBottom: 14,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    liveChip: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.successSoft,
      borderWidth: 1,
      borderColor: colors.successBorder,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
    },
    liveChipDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.success,
      marginRight: 5,
    },
    liveChipText: {
      fontSize: 9.5,
      fontWeight: '800',
      color: colors.successText,
      letterSpacing: 0.6,
    },
    userProfilePill: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingLeft: 4,
      paddingRight: 11,
      paddingVertical: 4,
      borderRadius: 999,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    userAvatarCircle: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: colors.primary,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 7,
    },
    userAvatarInitials: {
      fontSize: 10.5,
      fontWeight: '800',
      color: colors.onPrimary,
    },
    userGreeting: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textPrimary,
      maxWidth: 100,
    },

    scrollContent: {
      padding: 18,
    },

    heroBanner: {
      padding: 18,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: heroColors.cardBorder,
      marginBottom: 18,
      overflow: 'hidden',
    },
    heroGlowAccent: {
      position: 'absolute',
      top: -50,
      right: -40,
      width: 160,
      height: 160,
      borderRadius: 80,
      backgroundColor: withAlpha('37, 99, 235', 0.18),
    },
    heroTag: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
      backgroundColor: heroColors.tint,
      borderWidth: 1,
      borderColor: heroColors.tintBorder,
      marginBottom: 10,
    },
    heroTagText: {
      fontSize: 10,
      fontWeight: '800',
      color: heroColors.accentCyan,
      letterSpacing: 0.7,
    },
    heroTitle: {
      fontSize: 20,
      fontWeight: '800',
      color: heroColors.textStrong,
      letterSpacing: -0.3,
    },
    heroFacts: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 12,
    },
    heroFact: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: heroColors.fill,
      borderWidth: 1,
      borderColor: heroColors.border,
    },
    heroFactText: {
      fontSize: 11,
      fontWeight: '700',
      color: heroColors.textPrimary,
    },

    stepIndicator: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginBottom: 14,
    },
    stepDots: {
      flexDirection: 'row',
      gap: 5,
    },
    stepDot: {
      width: 22,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.borderStrong,
    },
    stepDotActive: {
      backgroundColor: colors.primaryLight,
    },
    stepIndicatorText: {
      fontSize: 10,
      fontWeight: '800',
      color: colors.accentCyan,
      letterSpacing: 0.9,
    },

    sectionHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
      gap: 10,
    },
    sectionTitle: {
      flex: 1,
      fontSize: 17,
      fontWeight: '800',
      color: colors.textStrong,
      letterSpacing: -0.2,
    },
    sectionCountPill: {
      backgroundColor: colors.tint,
      borderWidth: 1,
      borderColor: colors.tintBorder,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 999,
    },
    sectionCountText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textAccent,
    },

    modeCard: {
      backgroundColor: colors.card,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      marginBottom: 12,
      ...cardShadow,
    },
    modeCardTop: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    modeAvatarWrap: {
      position: 'relative',
      marginRight: 13,
    },
    modeAvatarImg: {
      width: 56,
      height: 56,
      borderRadius: 17,
      borderWidth: 2,
      backgroundColor: colors.inset,
    },
    modeOnlineDot: {
      position: 'absolute',
      bottom: -2,
      right: -2,
      width: 13,
      height: 13,
      borderRadius: 7,
      backgroundColor: colors.success,
      borderWidth: 2,
      borderColor: colors.card,
    },
    modeMetaCol: {
      flex: 1,
      marginRight: 8,
    },
    modeBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 5,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
      borderWidth: 1,
      marginBottom: 5,
    },
    modeBadgeText: {
      fontSize: 9.5,
      fontWeight: '800',
      letterSpacing: 0.6,
    },
    modeTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.textStrong,
    },
    modeExaminer: {
      fontSize: 11.5,
      color: colors.textSecondary,
      fontWeight: '600',
      marginTop: 2,
    },
    modeChevron: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modeTagline: {
      fontSize: 12.5,
      color: colors.textSecondary,
      lineHeight: 18,
      marginTop: 11,
    },
    modePartsStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 10,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.hairline,
    },
    modePartsText: {
      flex: 1,
      fontSize: 11,
      fontWeight: '600',
      color: colors.textMuted,
    },

    backRow: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      minHeight: 40,
      marginLeft: -6,
      paddingRight: 12,
      marginBottom: 6,
    },
    backText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    examinerCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 14,
      borderRadius: 20,
      borderWidth: 1,
      backgroundColor: colors.card,
      overflow: 'hidden',
      marginBottom: 16,
      ...cardShadow,
    },
    examinerGlow: {
      position: 'absolute',
      top: -40,
      right: -30,
      width: 130,
      height: 130,
      borderRadius: 65,
    },
    examinerAvatar: {
      width: 52,
      height: 52,
      borderRadius: 16,
      borderWidth: 2,
      backgroundColor: colors.inset,
    },
    examinerEyebrow: {
      fontSize: 9.5,
      fontWeight: '800',
      letterSpacing: 0.6,
    },
    examinerName: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.textStrong,
      marginTop: 2,
    },
    examinerRole: {
      fontSize: 11.5,
      fontWeight: '600',
      color: colors.textSecondary,
      marginTop: 1,
    },
    examinerOnline: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
      backgroundColor: colors.successSoft,
      borderWidth: 1,
      borderColor: colors.successBorder,
    },
    examinerOnlineDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.success,
    },
    examinerOnlineText: {
      fontSize: 10,
      fontWeight: '800',
      color: colors.successText,
    },

    sectionCard: {
      backgroundColor: colors.card,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      marginBottom: 14,
      ...cardShadow,
    },
    cardTitle: {
      fontSize: 15.5,
      fontWeight: '800',
      color: colors.textStrong,
    },
    cardSub: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 3,
      lineHeight: 17,
    },

    sessionTypeGrid: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 12,
    },
    typeCard: {
      flex: 1,
      backgroundColor: colors.inset,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: colors.border,
      padding: 12,
    },
    typeCardTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    typeCardTitle: {
      fontSize: 13.5,
      fontWeight: '800',
      color: colors.textSecondary,
    },
    typeCardDesc: {
      fontSize: 11,
      color: colors.textMuted,
      marginTop: 3,
      lineHeight: 15,
    },

    segmentedRow: {
      flexDirection: 'row',
      backgroundColor: colors.inset,
      borderRadius: 14,
      padding: 4,
      gap: 6,
      borderWidth: 1,
      borderColor: colors.hairline,
    },
    segmentBtn: {
      flex: 1,
      minHeight: 40,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 8,
      borderRadius: 10,
      gap: 7,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    segmentBtnActive: {
      backgroundColor: colors.card,
      borderColor: colors.border,
    },
    segmentCode: {
      fontSize: 10,
      fontWeight: '800',
      color: colors.textMuted,
      backgroundColor: colors.hairline,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 5,
      overflow: 'hidden',
    },
    segmentText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    segmentTextActive: {
      color: colors.textStrong,
      fontWeight: '700',
    },

    topicChipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    topicChip: {
      minHeight: 36,
      justifyContent: 'center',
      backgroundColor: colors.inset,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 13,
      paddingVertical: 7,
    },
    topicChipText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    topicChipTextActive: {
      color: colors.textStrong,
      fontWeight: '700',
    },

    inputLabel: {
      fontSize: 10.5,
      fontWeight: '800',
      color: colors.textSecondary,
      letterSpacing: 0.7,
      marginBottom: 6,
    },
    inputLabelFlat: {
      flex: 1,
      fontSize: 10.5,
      fontWeight: '800',
      color: colors.textSecondary,
      letterSpacing: 0.7,
      marginRight: 8,
    },
    contextLabelRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 16,
      marginBottom: 6,
    },
    charCounter: {
      fontSize: 10.5,
      color: colors.textMuted,
      fontWeight: '600',
    },
    textInput: {
      height: 48,
      borderRadius: 12,
      backgroundColor: colors.inset,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 13,
      color: colors.textStrong,
      fontSize: 13.5,
    },
    textArea: {
      height: 80,
      paddingTop: 12,
      textAlignVertical: 'top',
    },

    footer: {
      paddingHorizontal: 18,
      paddingTop: 12,
      paddingBottom: 12,
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    summaryEyebrow: {
      fontSize: 10,
      fontWeight: '800',
      color: colors.accentCyan,
      letterSpacing: 0.8,
      marginBottom: 2,
    },
    summaryStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 10,
      gap: 10,
    },
    summaryStripText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    summaryStripBadge: {
      fontSize: 10,
      fontWeight: '800',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      overflow: 'hidden',
    },
    startButton: {
      borderRadius: 16,
      overflow: 'hidden',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.35,
      shadowRadius: 14,
      elevation: 6,
    },
    buttonGradient: {
      height: 52,
      justifyContent: 'center',
      alignItems: 'center',
    },
    ctaContent: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    startButtonText: {
      color: colors.onPrimary,
      fontSize: 15,
      fontWeight: '800',
      letterSpacing: 0.2,
    },
  });
};
