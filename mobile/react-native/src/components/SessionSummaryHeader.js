import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { withAlpha } from '../constants/theme';
import { getStrings } from '../data/reportConfig';

/**
 * Header ringkas Catatan Telepon dengan ikon kecil, gradient halus,
 * nama skenario + subjudul peran, serta tombol tutup minimal 44px.
 */
export default function SessionSummaryHeader({
  accent,
  scenarioTitle,
  roleSubtitle,
  language = 'id',
  onClose,
}) {
  const insets = useSafeAreaInsets();
  const t = useMemo(() => getStrings(language), [language]);

  return (
    <LinearGradient
      colors={accent.headerGradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.header, { paddingTop: Math.max(insets.top + 8, 16) }]}
    >
      <View style={styles.row}>
        <View
          style={[
            styles.iconBox,
            {
              backgroundColor: withAlpha(accent.rgb, 0.2),
              borderColor: withAlpha(accent.rgb, 0.45),
            },
          ]}
        >
          <Feather name="message-circle" size={18} color={accent.light} />
        </View>

        <View style={styles.titleCol}>
          <Text style={styles.eyebrow} numberOfLines={1}>
            {t.headerTitle}
          </Text>
          <Text style={styles.title} numberOfLines={1} ellipsizeMode="tail">
            {scenarioTitle}
          </Text>
          {!!roleSubtitle && (
            <Text style={styles.subtitle} numberOfLines={1} ellipsizeMode="tail">
              {roleSubtitle}
            </Text>
          )}
        </View>

        <Pressable
          onPress={onClose}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={t.backHome}
          style={({ pressed, hovered, focused }) => [
            styles.closeButton,
            hovered && styles.closeButtonHovered,
            pressed && styles.closeButtonPressed,
            focused && styles.closeButtonFocused,
          ]}
        >
          <Feather name="x" size={18} color="#FFFFFF" />
        </Pressable>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  titleCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '600',
    color: '#93C5FD',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '500',
    color: '#CBD5E1',
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  closeButtonHovered: {
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  closeButtonPressed: {
    transform: [{ scale: 0.98 }],
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
  },
  closeButtonFocused: {
    borderColor: '#38BDF8',
  },
});
