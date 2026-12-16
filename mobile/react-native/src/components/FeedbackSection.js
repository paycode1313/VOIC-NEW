import React, { useEffect, useMemo, useRef } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../constants/ThemeContext';
import { SECTION_STATUS, getStrings } from '../data/reportConfig';

/**
 * Bagian feedback ("Yang udah oke" / "Yang perlu dilatih") dengan status per bagian:
 * pending (skeleton 3 baris + penanda "Sedang disusun"), ready (fade-in), failed (Coba lagi), atau insufficient_data.
 */
export default function FeedbackSection({
  title,
  icon = 'check-circle',
  tone = 'success', // 'success' | 'warning'
  items = [],
  status = SECTION_STATUS.Ready,
  language = 'id',
  onRetry,
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors, tone), [colors, tone]);
  const t = useMemo(() => getStrings(language), [language]);

  const pulseAnim = useRef(new Animated.Value(0.35)).current;
  const fadeAnim = useRef(new Animated.Value(status === SECTION_STATUS.Ready ? 1 : 0)).current;

  const isPending = status === SECTION_STATUS.Pending;
  const isFailed = status === SECTION_STATUS.Failed;
  const isReady = status === SECTION_STATUS.Ready;
  const isInsufficient = status === SECTION_STATUS.InsufficientData;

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
          Animated.timing(fadeAnim, { toValue: 1, duration: 240, useNativeDriver: true }).start();
        }
      })
      .catch(() => fadeAnim.setValue(1));
  }, [isReady, fadeAnim]);

  const accentColor = tone === 'success' ? colors.successText : colors.warningText;

  if (isInsufficient || (isReady && items.length === 0)) {
    return null;
  }

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={styles.iconWrap}>
            <Feather name={icon} size={16} color={accentColor} />
          </View>
          <Text style={styles.title}>{title}</Text>
        </View>

        {isPending && (
          <View style={styles.pendingPill}>
            <Text style={styles.pendingPillText}>{t.sectionComposing}</Text>
          </View>
        )}
      </View>

      {isPending && (
        <View style={styles.skeletonList}>
          {[0, 1, 2].map((row) => (
            <View key={row} style={styles.skeletonItem}>
              <Animated.View style={[styles.skeletonDot, { opacity: pulseAnim }]} />
              <View style={styles.skeletonLines}>
                <Animated.View style={[styles.skeletonLine, { opacity: pulseAnim }]} />
                <Animated.View style={[styles.skeletonLineShort, { opacity: pulseAnim }]} />
              </View>
            </View>
          ))}
        </View>
      )}

      {isFailed && (
        <View style={styles.failedBox}>
          <Text style={styles.failedTitle}>{t.sectionFailedTitle}</Text>
          <Text style={styles.failedSub}>{t.sectionFailedSubtitle}</Text>
          {typeof onRetry === 'function' && (
            <Pressable
              onPress={onRetry}
              accessibilityRole="button"
              style={({ pressed }) => [styles.retryBtn, pressed && { transform: [{ scale: 0.98 }] }]}
            >
              <Feather name="refresh-cw" size={14} color={colors.accentCyan} />
              <Text style={styles.retryBtnText}>{t.retry}</Text>
            </Pressable>
          )}
        </View>
      )}

      {isReady && (
        <Animated.View style={[styles.list, { opacity: fadeAnim }]}>
          {items.slice(0, 3).map((item, idx) => (
            <View key={item.id || idx} style={styles.itemBlock}>
              <View style={styles.obsRow}>
                <Feather
                  name={tone === 'success' ? 'check' : 'arrow-up-right'}
                  size={15}
                  color={accentColor}
                  style={styles.obsIcon}
                />
                <Text style={styles.observation}>{item.observation}</Text>
              </View>

              {item.isGeneral ? (
                <View style={styles.generalTag}>
                  <Text style={styles.generalTagText}>{item.generalLabel}</Text>
                </View>
              ) : item.suggestion ? (
                <View style={styles.suggestionBox}>
                  <Text style={styles.suggestionText}>{item.suggestion}</Text>
                </View>
              ) : item.quote ? (
                <View style={styles.quoteBox}>
                  <Text style={styles.quoteText}>{`"${item.quote}"`}</Text>
                </View>
              ) : null}
            </View>
          ))}
        </Animated.View>
      )}
    </View>
  );
}

const createStyles = (colors, tone) => {
  const isSuccess = tone === 'success';

  return StyleSheet.create({
    card: {
      minHeight: 168,
      backgroundColor: colors.card,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: isSuccess ? colors.successBorder : colors.warningBorder,
      padding: 16,
      gap: 12,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flex: 1,
      minWidth: 0,
    },
    iconWrap: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: isSuccess ? colors.successSoft : colors.warningSoft,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    title: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.textStrong,
    },
    pendingPill: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
      backgroundColor: colors.tint,
      borderWidth: 1,
      borderColor: colors.tintBorder,
      flexShrink: 0,
    },
    pendingPillText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.accentCyan,
    },
    list: {
      gap: 12,
    },
    itemBlock: {
      gap: 8,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: colors.hairline,
    },
    obsRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
    },
    obsIcon: {
      marginTop: 3,
      flexShrink: 0,
    },
    observation: {
      flex: 1,
      fontSize: 14,
      fontWeight: '500',
      color: colors.textPrimary,
      lineHeight: 20,
    },
    quoteBox: {
      marginLeft: 23,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: colors.inset,
      borderLeftWidth: 2,
      borderLeftColor: isSuccess ? colors.success : colors.warning,
    },
    quoteText: {
      fontSize: 13,
      fontStyle: 'italic',
      color: colors.textSecondary,
      lineHeight: 18,
    },
    suggestionBox: {
      marginLeft: 23,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: colors.inset,
      borderWidth: 1,
      borderColor: colors.border,
    },
    suggestionText: {
      fontSize: 13,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    generalTag: {
      alignSelf: 'flex-start',
      marginLeft: 23,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
      backgroundColor: colors.fill,
      borderWidth: 1,
      borderColor: colors.border,
    },
    generalTagText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    skeletonList: {
      gap: 12,
      paddingTop: 4,
    },
    skeletonItem: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
    },
    skeletonDot: {
      width: 16,
      height: 16,
      borderRadius: 8,
      backgroundColor: colors.fill,
      marginTop: 2,
    },
    skeletonLines: {
      flex: 1,
      gap: 6,
    },
    skeletonLine: {
      width: '92%',
      height: 14,
      borderRadius: 6,
      backgroundColor: colors.fill,
    },
    skeletonLineShort: {
      width: '62%',
      height: 12,
      borderRadius: 5,
      backgroundColor: colors.fill,
    },
    failedBox: {
      padding: 12,
      borderRadius: 14,
      backgroundColor: colors.inset,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 6,
    },
    failedTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.warningText,
    },
    failedSub: {
      fontSize: 13,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    retryBtn: {
      minHeight: 40,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      alignSelf: 'flex-start',
      paddingHorizontal: 12,
      borderRadius: 10,
      backgroundColor: colors.tint,
      borderWidth: 1,
      borderColor: colors.tintBorder,
      marginTop: 4,
    },
    retryBtnText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.accentCyan,
    },
  });
};
