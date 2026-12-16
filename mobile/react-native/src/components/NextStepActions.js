import React, { useEffect, useMemo, useRef } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../constants/ThemeContext';
import { SECTION_STATUS, getStrings } from '../data/reportConfig';

/**
 * Target sesi berikutnya (mendukung status pending/ready/failed/insufficient_data)
 * dan tiga tingkatan tombol aksi.
 */
export default function NextStepActions({
  nextTarget = '',
  targetStatus = SECTION_STATUS.Ready,
  language = 'id',
  onRetryTarget,
  onPracticeAgain,
  onTryOther,
  onBackHome,
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const t = useMemo(() => getStrings(language), [language]);

  const pulseAnim = useRef(new Animated.Value(0.35)).current;
  const fadeAnim = useRef(new Animated.Value(targetStatus === SECTION_STATUS.Ready ? 1 : 0)).current;

  const isPending = targetStatus === SECTION_STATUS.Pending;
  const isFailed = targetStatus === SECTION_STATUS.Failed;
  const isReady = targetStatus === SECTION_STATUS.Ready;
  const isInsufficient = targetStatus === SECTION_STATUS.InsufficientData;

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

  return (
    <View style={styles.container}>
      {!isInsufficient && (
        <View style={styles.targetCard}>
          <View style={styles.targetHeader}>
            <View style={styles.targetHeaderLeft}>
              <Feather name="target" size={15} color={colors.accentCyan} />
              <Text style={styles.targetLabel}>{t.nextTargetLabel}</Text>
            </View>
            {isPending && (
              <View style={styles.pendingPill}>
                <Text style={styles.pendingPillText}>{t.sectionComposing}</Text>
              </View>
            )}
          </View>

          {isPending && (
            <View style={styles.skeletonWrap}>
              <Animated.View style={[styles.skeletonLine, { opacity: pulseAnim }]} />
              <Animated.View style={[styles.skeletonLineShort, { opacity: pulseAnim }]} />
            </View>
          )}

          {isFailed && (
            <View style={styles.failedWrap}>
              <Text style={styles.failedText}>{t.sectionFailedTitle}</Text>
              {typeof onRetryTarget === 'function' && (
                <Pressable onPress={onRetryTarget} hitSlop={8}>
                  <Text style={styles.retryLink}>{t.retry}</Text>
                </Pressable>
              )}
            </View>
          )}

          {isReady && !!nextTarget && (
            <Animated.Text style={[styles.targetText, { opacity: fadeAnim }]}>
              {nextTarget}
            </Animated.Text>
          )}
        </View>
      )}

      <View style={styles.buttonsWrap}>
        <Pressable
          onPress={onPracticeAgain}
          accessibilityRole="button"
          accessibilityLabel={t.practiceAgain}
          style={({ pressed, hovered, focused }) => [
            styles.primaryBtn,
            hovered && styles.primaryBtnHovered,
            pressed && styles.btnPressed,
            focused && styles.btnFocused,
          ]}
        >
          <LinearGradient
            colors={colors.buttonGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.primaryGradient}
          >
            <Feather name="rotate-cw" size={17} color={colors.onPrimary} />
            <Text style={styles.primaryText}>{t.practiceAgain}</Text>
          </LinearGradient>
        </Pressable>

        <Pressable
          onPress={onTryOther}
          accessibilityRole="button"
          accessibilityLabel={t.tryOther}
          style={({ pressed, hovered, focused }) => [
            styles.secondaryBtn,
            hovered && styles.secondaryBtnHovered,
            pressed && styles.btnPressed,
            focused && styles.btnFocused,
          ]}
        >
          <Feather name="grid" size={16} color={colors.textPrimary} />
          <Text style={styles.secondaryText}>{t.tryOther}</Text>
        </Pressable>

        <Pressable
          onPress={onBackHome}
          accessibilityRole="button"
          accessibilityLabel={t.backHome}
          style={({ pressed, hovered, focused }) => [
            styles.tertiaryBtn,
            hovered && styles.tertiaryBtnHovered,
            pressed && styles.btnPressed,
            focused && styles.btnFocused,
          ]}
        >
          <Text style={styles.tertiaryText}>{t.backHome}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    container: {
      gap: 12,
    },
    targetCard: {
      minHeight: 80,
      backgroundColor: colors.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.tintBorder,
      padding: 14,
      gap: 8,
    },
    targetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    targetHeaderLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    targetLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.accentCyan,
    },
    pendingPill: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 999,
      backgroundColor: colors.tint,
      borderWidth: 1,
      borderColor: colors.tintBorder,
    },
    pendingPillText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.accentCyan,
    },
    targetText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.textStrong,
      lineHeight: 20,
    },
    skeletonWrap: {
      gap: 6,
    },
    skeletonLine: {
      width: '92%',
      height: 14,
      borderRadius: 6,
      backgroundColor: colors.fill,
    },
    skeletonLineShort: {
      width: '58%',
      height: 14,
      borderRadius: 6,
      backgroundColor: colors.fill,
    },
    failedWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    failedText: {
      fontSize: 13,
      color: colors.warningText,
      fontWeight: '600',
    },
    retryLink: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.accentCyan,
    },
    buttonsWrap: {
      gap: 10,
    },
    primaryBtn: {
      minHeight: 52,
      borderRadius: 16,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: 'transparent',
    },
    primaryBtnHovered: {
      opacity: 0.94,
    },
    primaryGradient: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      paddingHorizontal: 16,
    },
    primaryText: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.onPrimary,
    },
    secondaryBtn: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      borderRadius: 16,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      paddingHorizontal: 16,
    },
    secondaryBtnHovered: {
      backgroundColor: colors.tint,
      borderColor: colors.tintBorder,
    },
    secondaryText: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    tertiaryBtn: {
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 12,
      paddingHorizontal: 16,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    tertiaryBtnHovered: {
      backgroundColor: colors.fill,
    },
    tertiaryText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    btnPressed: {
      transform: [{ scale: 0.98 }],
    },
    btnFocused: {
      borderColor: colors.primaryLight,
    },
  });
