import React, { useMemo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../constants/ThemeContext';

/**
 * Bottom bar aksi sticky dengan gradient fade di atasnya, ringkasan 1 baris,
 * state disabled/loading/error, dan tombol CTA full-width "Mulai Telepon".
 */
export default function StickyActionBar({
  summaryTopic = '',
  durationText = 'Maks 10 menit',
  disabled = false,
  disabledReason = '',
  isLoading = false,
  errorMessage = '',
  onStart,
  onRetry,
}) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const isCtaDisabled = disabled || isLoading;

  return (
    <View style={styles.wrapper}>
      <LinearGradient
        colors={['transparent', colors.surface]}
        style={styles.topFade}
        pointerEvents="none"
      />

      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {!!errorMessage && (
          <View style={styles.errorBanner} accessible accessibilityLiveRegion="polite">
            <Feather name="alert-circle" size={14} color={colors.dangerText} />
            <Text style={styles.errorText} numberOfLines={2}>
              {errorMessage}
            </Text>
            {typeof onRetry === 'function' && (
              <Pressable
                onPress={onRetry}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Coba lagi"
                style={({ pressed }) => [styles.retryLink, pressed && { opacity: 0.7 }]}
              >
                <Text style={styles.retryLinkText}>Coba lagi</Text>
              </Pressable>
            )}
          </View>
        )}

        <View style={styles.summaryRow}>
          <Text style={styles.summaryTopic} numberOfLines={1} ellipsizeMode="tail">
            {summaryTopic || 'Pilih topik dulu'}
          </Text>
          <Text style={styles.summaryDivider}>·</Text>
          <Text style={styles.summaryDuration}>{durationText}</Text>
        </View>

        {disabled && !!disabledReason && (
          <Text style={styles.disabledReason}>{disabledReason}</Text>
        )}

        <Pressable
          onPress={onStart}
          disabled={isCtaDisabled}
          accessibilityRole="button"
          accessibilityState={{ disabled: isCtaDisabled, busy: isLoading }}
          accessibilityLabel={isLoading ? 'Menghubungkan telepon' : 'Mulai Telepon'}
          style={({ pressed, hovered, focused }) => [
            styles.ctaButton,
            hovered && !isCtaDisabled && styles.ctaHovered,
            pressed && !isCtaDisabled && styles.ctaPressed,
            focused && styles.ctaFocused,
            isCtaDisabled && styles.ctaDisabled,
          ]}
        >
          <LinearGradient
            colors={colors.buttonGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.ctaGradient}
          >
            {isLoading ? (
              <View style={styles.ctaContent}>
                <ActivityIndicator size="small" color={colors.onPrimary} />
                <Text style={styles.ctaText}>Menghubungkan...</Text>
              </View>
            ) : (
              <View style={styles.ctaContent}>
                <Feather name="video" size={18} color={colors.onPrimary} />
                <Text style={styles.ctaText}>Mulai Telepon</Text>
              </View>
            )}
          </LinearGradient>
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    wrapper: {
      position: 'relative',
    },
    topFade: {
      position: 'absolute',
      top: -22,
      left: 0,
      right: 0,
      height: 22,
    },
    bar: {
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingHorizontal: 16,
      paddingTop: 12,
      gap: 8,
    },
    errorBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 12,
      backgroundColor: colors.dangerSoft,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
    },
    errorText: {
      flex: 1,
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.dangerText,
    },
    retryLink: {
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    retryLinkText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.accentCyan,
    },
    summaryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    summaryTopic: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textPrimary,
      flexShrink: 1,
    },
    summaryDivider: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    summaryDuration: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.accentCyan,
      flexShrink: 0,
    },
    disabledReason: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.warningText,
    },
    ctaButton: {
      minHeight: 52,
      borderRadius: 16,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: 'transparent',
    },
    ctaHovered: {
      opacity: 0.94,
    },
    ctaPressed: {
      transform: [{ scale: 0.98 }],
    },
    ctaFocused: {
      borderColor: colors.accentCyan,
    },
    ctaDisabled: {
      opacity: 0.5,
    },
    ctaGradient: {
      minHeight: 52,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
    },
    ctaContent: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
    },
    ctaText: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.onPrimary,
      letterSpacing: 0.2,
    },
  });
