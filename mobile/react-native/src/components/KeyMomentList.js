import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../constants/ThemeContext';
import { SECTION_STATUS, getStrings } from '../data/reportConfig';

/**
 * Daftar maksimal 3 momen kunci dari percakapan beserta tombol untuk membuka transkrip lengkap.
 */
export default function KeyMomentList({
  moments = [],
  status = SECTION_STATUS.Ready,
  language = 'id',
  onOpenTranscript,
  hasTranscript = true,
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const t = useMemo(() => getStrings(language), [language]);

  const isInsufficient = status === SECTION_STATUS.InsufficientData;

  if ((isInsufficient || moments.length === 0) && !hasTranscript) {
    return null;
  }

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.iconBox}>
          <Feather name="bookmark" size={16} color={colors.accentCyan} />
        </View>
        <Text style={styles.title}>{t.keyMomentsTitle}</Text>
      </View>

      {!isInsufficient && status === SECTION_STATUS.Ready && moments.length > 0 && (
        <View style={styles.list}>
          {moments.slice(0, 3).map((moment, idx) => {
            const isStrong = moment.tone === 'strong';
            return (
              <View key={moment.id || idx} style={styles.momentItem}>
                <View style={styles.momentTop}>
                  <View style={[styles.badge, isStrong ? styles.badgeStrong : styles.badgeImprove]}>
                    <Text style={[styles.badgeText, isStrong ? styles.badgeTextStrong : styles.badgeTextImprove]}>
                      {moment.label}
                    </Text>
                  </View>
                  {!!moment.timestamp && (
                    <Text style={styles.timestamp}>{moment.timestamp}</Text>
                  )}
                </View>

                <Text style={styles.quote}>{`"${moment.quote}"`}</Text>
              </View>
            );
          })}
        </View>
      )}

      {typeof onOpenTranscript === 'function' && hasTranscript && (
        <Pressable
          onPress={onOpenTranscript}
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
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    iconBox: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: colors.tint,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    title: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.textStrong,
    },
    list: {
      gap: 10,
    },
    momentItem: {
      backgroundColor: colors.inset,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      gap: 6,
    },
    momentTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    badge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
      borderWidth: 1,
    },
    badgeStrong: {
      backgroundColor: colors.successSoft,
      borderColor: colors.successBorder,
    },
    badgeImprove: {
      backgroundColor: colors.warningSoft,
      borderColor: colors.warningBorder,
    },
    badgeText: {
      fontSize: 12,
      fontWeight: '700',
    },
    badgeTextStrong: {
      color: colors.successText,
    },
    badgeTextImprove: {
      color: colors.warningText,
    },
    timestamp: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    quote: {
      fontSize: 14,
      color: colors.textPrimary,
      lineHeight: 20,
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
  });
