import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../constants/ThemeContext';
import { SECTION_STATUS, getStrings } from '../data/reportConfig';

/**
 * Kartu metrik bicara kontekstual dengan status per bagian
 * ('pending' | 'ready' | 'failed' | 'insufficient_data'), skeleton sesuai bentuk akhir,
 * dan tinggi minimum tetap untuk mencegah layout shift.
 */
export default function MetricCard({
  icon = 'activity',
  label,
  valueText,
  targetText,
  statusLabel,
  statusTone = 'ok', // 'good' | 'ok' | 'improve' | 'reduce' | 'neutral'
  deltaText = '',
  tooltipText = '',
  sectionStatus = SECTION_STATUS.Ready,
  language = 'id',
  onRetry,
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const t = useMemo(() => getStrings(language), [language]);

  const [showTooltip, setShowTooltip] = useState(false);
  const pulseAnim = useRef(new Animated.Value(0.35)).current;
  const fadeAnim = useRef(new Animated.Value(sectionStatus === SECTION_STATUS.Ready ? 1 : 0)).current;

  const isPending = sectionStatus === SECTION_STATUS.Pending;
  const isFailed = sectionStatus === SECTION_STATUS.Failed;
  const isInsufficient = sectionStatus === SECTION_STATUS.InsufficientData;
  const isReady = sectionStatus === SECTION_STATUS.Ready;

  useEffect(() => {
    if (!isPending) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 0.75, duration: 650, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0.35, duration: 650, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isPending, pulseAnim]);

  useEffect(() => {
    if (!isReady) return;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => {
        if (reduce) {
          fadeAnim.setValue(1);
        } else {
          Animated.timing(fadeAnim, { toValue: 1, duration: 220, useNativeDriver: true }).start();
        }
      })
      .catch(() => fadeAnim.setValue(1));
  }, [isReady, fadeAnim]);

  const tonePalette =
    statusTone === 'good'
      ? { text: colors.successText, bg: colors.successSoft, border: colors.successBorder, icon: 'check-circle' }
      : statusTone === 'improve' || statusTone === 'reduce'
        ? { text: colors.warningText, bg: colors.warningSoft, border: colors.warningBorder, icon: statusTone === 'reduce' ? 'trending-down' : 'trending-up' }
        : statusTone === 'neutral'
          ? { text: colors.textSecondary, bg: colors.fill, border: colors.border, icon: 'minus-circle' }
          : { text: colors.accentCyan, bg: colors.tint, border: colors.tintBorder, icon: 'check' };

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.labelRow}>
          <Feather name={icon} size={14} color={colors.accentCyan} />
          <Text style={styles.label} numberOfLines={1}>
            {label}
          </Text>
        </View>

        {!!tooltipText && isReady && (
          <Pressable
            onPress={() => setShowTooltip((prev) => !prev)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Info ${label}`}
            style={({ pressed }) => [styles.infoBtn, pressed && { opacity: 0.7 }]}
          >
            <Feather name="help-circle" size={14} color={colors.textSecondary} />
          </Pressable>
        )}
      </View>

      {isPending && (
        <View style={styles.skeletonWrap}>
          <Animated.View style={[styles.skeletonVal, { opacity: pulseAnim }]} />
          <Animated.View style={[styles.skeletonPill, { opacity: pulseAnim }]} />
          <Animated.View style={[styles.skeletonSub, { opacity: pulseAnim }]} />
        </View>
      )}

      {isFailed && (
        <View style={styles.failedWrap}>
          <Text style={styles.failedText}>{t.sectionFailedTitle}</Text>
          {typeof onRetry === 'function' && (
            <Pressable
              onPress={onRetry}
              accessibilityRole="button"
              style={({ pressed }) => [styles.retryLink, pressed && { opacity: 0.7 }]}
            >
              <Feather name="refresh-cw" size={12} color={colors.accentCyan} />
              <Text style={styles.retryText}>{t.retry}</Text>
            </Pressable>
          )}
        </View>
      )}

      {isInsufficient && (
        <View style={styles.insufficientWrap}>
          <Text style={styles.insufficientText}>{t.insufficientData}</Text>
          {!!targetText && (
            <Text style={styles.targetText} numberOfLines={1}>
              {targetText}
            </Text>
          )}
        </View>
      )}

      {isReady && (
        <Animated.View style={{ opacity: fadeAnim, gap: 4 }}>
          <Text style={styles.value} numberOfLines={1}>
            {valueText}
          </Text>

          <View style={styles.statusRow}>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: tonePalette.bg, borderColor: tonePalette.border },
              ]}
            >
              <Feather name={tonePalette.icon} size={11} color={tonePalette.text} />
              <Text style={[styles.statusText, { color: tonePalette.text }]} numberOfLines={1}>
                {statusLabel}
              </Text>
            </View>
          </View>

          {!!targetText && (
            <Text style={styles.targetText} numberOfLines={1}>
              {targetText}
            </Text>
          )}

          {!!deltaText && (
            <Text style={styles.deltaText} numberOfLines={1}>
              {deltaText}
            </Text>
          )}
        </Animated.View>
      )}

      {showTooltip && !!tooltipText && (
        <View style={styles.tooltipBox}>
          <Text style={styles.tooltipText}>{tooltipText}</Text>
        </View>
      )}
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    card: {
      width: '48.5%',
      minHeight: 132,
      backgroundColor: colors.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      padding: 14,
      gap: 6,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 6,
    },
    labelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flex: 1,
      minWidth: 0,
    },
    label: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
      flexShrink: 1,
    },
    infoBtn: {
      width: 24,
      height: 24,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    value: {
      fontSize: 20,
      fontWeight: '800',
      color: colors.textStrong,
      marginTop: 2,
    },
    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 2,
    },
    statusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
      borderWidth: 1,
    },
    statusText: {
      fontSize: 12,
      fontWeight: '700',
    },
    targetText: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    deltaText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.accentCyan,
    },
    insufficientWrap: {
      paddingVertical: 12,
      gap: 6,
    },
    insufficientText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    failedWrap: {
      paddingVertical: 10,
      gap: 8,
    },
    failedText: {
      fontSize: 12.5,
      color: colors.warningText,
      fontWeight: '600',
    },
    retryLink: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      alignSelf: 'flex-start',
      paddingVertical: 4,
    },
    retryText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.accentCyan,
    },
    tooltipBox: {
      marginTop: 4,
      padding: 8,
      borderRadius: 10,
      backgroundColor: colors.inset,
      borderWidth: 1,
      borderColor: colors.border,
    },
    tooltipText: {
      fontSize: 12,
      color: colors.textPrimary,
      lineHeight: 17,
    },
    skeletonWrap: {
      gap: 8,
      paddingTop: 6,
    },
    skeletonVal: {
      width: '52%',
      height: 24,
      borderRadius: 6,
      backgroundColor: colors.fill,
    },
    skeletonPill: {
      width: '44%',
      height: 20,
      borderRadius: 999,
      backgroundColor: colors.fill,
    },
    skeletonSub: {
      width: '78%',
      height: 12,
      borderRadius: 4,
      backgroundColor: colors.fill,
    },
  });
