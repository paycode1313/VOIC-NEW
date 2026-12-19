import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { getModeAccent, withAlpha } from '../constants/theme';
import { useTheme } from '../constants/ThemeContext';

const LEVEL_TONE = {
  Pemula: 'success',
  Menengah: 'info',
  Sulit: 'warning',
};

/**
 * Kartu skenario latihan VOIC dengan foto persona, badge kategori,
 * alur sesi, metadata, tombol dengar suara, dan seluruh kartu sebagai target sentuh.
 *
 * Tombol kartu dan tombol "Dengar suara" sengaja bersebelahan, bukan bersarang:
 * di web keduanya menjadi <button>, dan <button> di dalam <button> tidak valid.
 * Isi kartu meneruskan sentuhan ke tombol kartu yang terbentang di belakangnya.
 */
export default function ScenarioCard({
  scenario,
  onPress,
  onPreviewVoice,
  isPlayingVoice = false,
  disabled = false,
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const accent = getModeAccent(scenario.key);
  const levelTone = LEVEL_TONE[scenario.level] || 'info';
  const hasAttempted = scenario.attemptCount > 0;
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [focused, setFocused] = useState(false);

  const levelColor =
    levelTone === 'success'
      ? colors.successText
      : levelTone === 'warning'
        ? colors.warningText
        : colors.accentCyan;

  return (
    <View
      style={[
        styles.card,
        hovered && !disabled && styles.cardHovered,
        pressed && !disabled && styles.cardPressed,
        focused && styles.cardFocused,
        disabled && styles.cardDisabled,
      ]}
    >
      <Pressable
        onPress={() => onPress?.(scenario)}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${scenario.title}, ${scenario.roleLabel}. ${scenario.statusLabel}`}
        style={styles.cardTouch}
      />

      {/* Baris utama: Avatar + Judul/Peran + Tombol Mulai */}
      <View style={[styles.topRow, styles.touchThrough]}>
        <View style={styles.avatarWrap}>
          <Image
            source={scenario.avatar}
            style={[styles.avatarImg, { borderColor: withAlpha(accent.rgb, 0.55) }]}
          />
          <View style={styles.onlineDot} />
        </View>

        <View style={styles.infoCol}>
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={1} ellipsizeMode="tail">
              {scenario.title}
            </Text>
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryBadgeText} numberOfLines={1}>
                {scenario.categoryLabel}
              </Text>
            </View>
          </View>

          <Text style={styles.role} numberOfLines={1} ellipsizeMode="tail">
            {scenario.roleLabel}
          </Text>
        </View>

        <View style={styles.startPill}>
          <Text style={styles.startPillText}>Mulai</Text>
          <Feather name="arrow-right" size={13} color={colors.onPrimary} />
        </View>
      </View>

      {/* Deskripsi maksimal 2 baris */}
      {!!scenario.description && (
        <Text style={[styles.description, styles.touchThrough]} numberOfLines={2} ellipsizeMode="tail">
          {scenario.description}
        </Text>
      )}

      {/* Alur sesi sebagai chip/step dots kecil */}
      {Array.isArray(scenario.steps) && scenario.steps.length > 0 && (
        <View style={[styles.stepsRow, styles.touchThrough]}>
          {scenario.steps.map((stepTitle, idx) => (
            <View key={`${stepTitle}-${idx}`} style={styles.stepChipWrap}>
              {idx > 0 && <View style={styles.stepDotSeparator} />}
              <Text style={styles.stepText} numberOfLines={1}>
                {stepTitle}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Baris metadata: Durasi, Level, Status + tombol Dengar suara */}
      <View style={styles.metaFooter}>
        <View style={[styles.metaGroup, styles.touchThrough]}>
          <View style={styles.metaItem}>
            <Feather name="clock" size={12} color={colors.textSecondary} />
            <Text style={styles.metaText}>{scenario.durationLabel}</Text>
          </View>

          <View style={styles.metaDot} />

          <Text style={[styles.metaLevel, { color: levelColor }]}>{scenario.level}</Text>

          <View style={styles.metaDot} />

          <Text
            style={[
              styles.metaStatus,
              hasAttempted && { color: colors.successText },
            ]}
          >
            {scenario.statusLabel}
          </Text>
        </View>

        {typeof onPreviewVoice === 'function' && (
          <Pressable
            onPress={() => onPreviewVoice(scenario)}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={
              isPlayingVoice
                ? `Hentikan contoh suara ${scenario.roleLabel}`
                : `Dengar contoh suara ${scenario.roleLabel}`
            }
            style={({ pressed, hovered, focused }) => [
              styles.voiceBtn,
              isPlayingVoice && styles.voiceBtnActive,
              hovered && styles.voiceBtnHovered,
              pressed && styles.voiceBtnPressed,
              focused && styles.voiceBtnFocused,
            ]}
          >
            <Feather
              name={isPlayingVoice ? 'square' : 'volume-2'}
              size={12}
              color={isPlayingVoice ? colors.onPrimary : colors.accentCyan}
            />
            <Text style={[styles.voiceBtnText, isPlayingVoice && styles.voiceBtnTextActive]}>
              {isPlayingVoice ? 'Stop' : 'Dengar suara'}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

/**
 * Placeholder skeleton loading untuk daftar ScenarioCard.
 */
export function ScenarioCardSkeleton() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const pulseAnim = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.75,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.35,
          duration: 650,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <Animated.View style={[styles.skeletonAvatar, { opacity: pulseAnim }]} />
        <View style={styles.infoCol}>
          <Animated.View style={[styles.skeletonTitle, { opacity: pulseAnim }]} />
          <Animated.View style={[styles.skeletonSub, { opacity: pulseAnim }]} />
        </View>
        <Animated.View style={[styles.skeletonBtn, { opacity: pulseAnim }]} />
      </View>
      <Animated.View style={[styles.skeletonDesc, { opacity: pulseAnim }]} />
      <Animated.View style={[styles.skeletonMeta, { opacity: pulseAnim }]} />
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.card,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      padding: 16,
      gap: 12,
    },
    cardTouch: {
      ...StyleSheet.absoluteFill,
      borderRadius: 20,
    },
    touchThrough: {
      pointerEvents: 'none',
    },
    cardHovered: {
      borderColor: colors.primaryLight,
      backgroundColor: colors.surfaceElevated,
    },
    cardPressed: {
      transform: [{ scale: 0.98 }],
      borderColor: colors.primaryLight,
    },
    cardFocused: {
      borderColor: colors.accentCyan,
    },
    cardDisabled: {
      opacity: 0.5,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    avatarWrap: {
      position: 'relative',
      flexShrink: 0,
    },
    avatarImg: {
      width: 54,
      height: 54,
      borderRadius: 16,
      borderWidth: 2,
      backgroundColor: colors.inset,
    },
    onlineDot: {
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
    infoCol: {
      flex: 1,
      minWidth: 0,
      gap: 4,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    title: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.textStrong,
      flexShrink: 1,
    },
    categoryBadge: {
      backgroundColor: colors.tint,
      borderWidth: 1,
      borderColor: colors.tintBorder,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 999,
      flexShrink: 0,
    },
    categoryBadgeText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.accentCyan,
    },
    role: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.textSecondary,
    },
    startPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.primary,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 999,
      flexShrink: 0,
    },
    startPillText: {
      color: colors.onPrimary,
      fontSize: 12,
      fontWeight: '700',
    },
    description: {
      fontSize: 13,
      lineHeight: 18,
      color: colors.textSecondary,
    },
    stepsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 6,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.hairline,
    },
    stepChipWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      maxWidth: '100%',
    },
    stepDotSeparator: {
      width: 4,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.accentCyan,
    },
    stepText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    metaFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      flexWrap: 'wrap',
      pointerEvents: 'box-none',
    },
    metaGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flexWrap: 'wrap',
      flexShrink: 1,
    },
    metaItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    metaText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    metaDot: {
      width: 3,
      height: 3,
      borderRadius: 2,
      backgroundColor: colors.textSecondary,
    },
    metaLevel: {
      fontSize: 12,
      fontWeight: '700',
    },
    metaStatus: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    voiceBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      minHeight: 32,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
      backgroundColor: colors.tint,
      borderWidth: 1,
      borderColor: colors.tintBorder,
    },
    voiceBtnActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primaryLight,
    },
    voiceBtnHovered: {
      borderColor: colors.primaryLight,
    },
    voiceBtnPressed: {
      transform: [{ scale: 0.96 }],
    },
    voiceBtnFocused: {
      borderColor: colors.accentCyan,
    },
    voiceBtnText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.accentCyan,
    },
    voiceBtnTextActive: {
      color: colors.onPrimary,
    },
    skeletonAvatar: {
      width: 54,
      height: 54,
      borderRadius: 16,
      backgroundColor: colors.fill,
    },
    skeletonTitle: {
      width: '65%',
      height: 16,
      borderRadius: 6,
      backgroundColor: colors.fill,
    },
    skeletonSub: {
      width: '45%',
      height: 13,
      borderRadius: 5,
      backgroundColor: colors.fill,
    },
    skeletonBtn: {
      width: 68,
      height: 32,
      borderRadius: 999,
      backgroundColor: colors.fill,
    },
    skeletonDesc: {
      width: '92%',
      height: 28,
      borderRadius: 6,
      backgroundColor: colors.fill,
    },
    skeletonMeta: {
      width: '75%',
      height: 16,
      borderRadius: 6,
      backgroundColor: colors.fill,
    },
  });
