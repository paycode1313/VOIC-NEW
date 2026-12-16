import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../constants/ThemeContext';
import { getStrings } from '../data/reportConfig';

/**
 * Kartu jujur ketika durasi atau giliran bicara masih di bawah ambang minimal.
 */
export default function ShortSessionNotice({ language = 'id' }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const t = useMemo(() => getStrings(language), [language]);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.iconBox}>
          <Feather name="clock" size={18} color={colors.warningText} />
        </View>
        <Text style={styles.title}>{t.shortTitle}</Text>
      </View>

      <Text style={styles.body}>{t.shortBody}</Text>

      <View style={styles.tipsBox}>
        <View style={styles.tipRow}>
          <Feather name="check" size={14} color={colors.accentCyan} style={styles.tipIcon} />
          <Text style={styles.tipText}>{t.shortTip1}</Text>
        </View>
        <View style={styles.tipRow}>
          <Feather name="check" size={14} color={colors.accentCyan} style={styles.tipIcon} />
          <Text style={styles.tipText}>{t.shortTip2}</Text>
        </View>
      </View>
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.card,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.warningBorder,
      padding: 16,
      gap: 12,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    iconBox: {
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: colors.warningSoft,
      borderWidth: 1,
      borderColor: colors.warningBorder,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    title: {
      flex: 1,
      fontSize: 15,
      fontWeight: '700',
      color: colors.textStrong,
      lineHeight: 20,
    },
    body: {
      fontSize: 14,
      color: colors.textSecondary,
      lineHeight: 20,
    },
    tipsBox: {
      backgroundColor: colors.inset,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      gap: 8,
    },
    tipRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
    },
    tipIcon: {
      marginTop: 3,
      flexShrink: 0,
    },
    tipText: {
      flex: 1,
      fontSize: 13,
      color: colors.textPrimary,
      lineHeight: 19,
    },
  });
