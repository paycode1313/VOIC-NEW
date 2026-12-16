import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { useTheme } from '../constants/ThemeContext';

/**
 * Deretan chip filter kategori skenario yang dapat di-scroll horizontal.
 */
export default function FilterChips({ filters = [], activeKey = 'semua', onSelect }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scrollRow}
      accessibilityRole="tablist"
    >
      {filters.map((filter) => {
        const isActive = filter.key === activeKey;
        return (
          <Pressable
            key={filter.key}
            onPress={() => onSelect?.(filter.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={`Filter ${filter.label}`}
            style={({ pressed, hovered, focused }) => [
              styles.chip,
              isActive && styles.chipActive,
              hovered && !isActive && styles.chipHovered,
              pressed && styles.chipPressed,
              focused && styles.chipFocused,
            ]}
          >
            <Text style={[styles.chipText, isActive && styles.chipTextActive]} numberOfLines={1}>
              {filter.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    scrollRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 2,
    },
    chip: {
      minHeight: 36,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 999,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    chipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primaryLight,
    },
    chipHovered: {
      backgroundColor: colors.tint,
      borderColor: colors.tintBorder,
    },
    chipPressed: {
      transform: [{ scale: 0.98 }],
    },
    chipFocused: {
      borderColor: colors.accentCyan,
    },
    chipText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    chipTextActive: {
      color: colors.onPrimary,
      fontWeight: '700',
    },
  });
