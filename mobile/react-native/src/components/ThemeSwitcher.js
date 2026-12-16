import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../constants/ThemeContext';

const THEME_OPTIONS = [
  { key: 'system', label: 'Sistem', icon: 'smartphone' },
  { key: 'light', label: 'Terang', icon: 'sun' },
  { key: 'dark', label: 'Gelap', icon: 'moon' },
];

/**
 * Pengalih tema Sistem / Terang / Gelap dengan indikator aktif beranimasi halus.
 */
export default function ThemeSwitcher() {
  const { colors, preference, setPreference } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [segmentWidth, setSegmentWidth] = useState(0);
  const activeIndex = Math.max(
    0,
    THEME_OPTIONS.findIndex((option) => option.key === preference)
  );
  const slideAnim = useRef(new Animated.Value(activeIndex)).current;

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: activeIndex,
      useNativeDriver: true,
      tension: 140,
      friction: 18,
    }).start();
  }, [activeIndex, slideAnim]);

  const innerPadding = 4;
  const gap = 4;
  const optionWidth =
    segmentWidth > 0
      ? (segmentWidth - innerPadding * 2 - gap * (THEME_OPTIONS.length - 1)) / THEME_OPTIONS.length
      : 0;

  const translateX = slideAnim.interpolate({
    inputRange: [0, 1, 2],
    outputRange: [0, optionWidth + gap, (optionWidth + gap) * 2],
  });

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.iconBox}>
          <MaterialCommunityIcons name="palette-outline" size={20} color={colors.accentCyan} />
        </View>
        <View style={styles.copy}>
          <Text style={styles.title}>Tampilan Aplikasi</Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            Pilih tema tampilan aplikasi.
          </Text>
        </View>
      </View>

      <View
        style={styles.segment}
        accessibilityRole="radiogroup"
        onLayout={(event) => {
          const width = event.nativeEvent.layout.width;
          if (width > 0 && Math.abs(width - segmentWidth) > 1) {
            setSegmentWidth(width);
          }
        }}
      >
        {optionWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.activeIndicator,
              {
                width: optionWidth,
                transform: [{ translateX }],
              },
            ]}
          />
        )}

        {THEME_OPTIONS.map((option) => {
          const isActive = preference === option.key;
          return (
            <Pressable
              key={option.key}
              accessibilityRole="radio"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={`Tema ${option.label}`}
              onPress={() => setPreference(option.key)}
              style={({ pressed, hovered, focused }) => [
                styles.option,
                hovered && !isActive && styles.optionHovered,
                pressed && styles.optionPressed,
                focused && styles.optionFocused,
              ]}
            >
              <Feather
                name={option.icon}
                size={15}
                color={isActive ? colors.primaryLight : colors.textSecondary}
              />
              <Text style={[styles.optionText, isActive && styles.optionTextActive]} numberOfLines={1}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    card: {
      padding: 16,
      borderRadius: 20,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.cardBorder,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    iconBox: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.tint,
      borderWidth: 1,
      borderColor: colors.tintBorder,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    copy: {
      flex: 1,
      minWidth: 0,
    },
    title: {
      color: colors.textStrong,
      fontSize: 15,
      fontWeight: '800',
    },
    subtitle: {
      color: colors.textSecondary,
      fontSize: 13,
      marginTop: 2,
    },
    segment: {
      position: 'relative',
      flexDirection: 'row',
      gap: 4,
      marginTop: 14,
      padding: 4,
      borderRadius: 14,
      backgroundColor: colors.inset,
      borderWidth: 1,
      borderColor: colors.border,
    },
    activeIndicator: {
      position: 'absolute',
      top: 4,
      bottom: 4,
      left: 4,
      borderRadius: 10,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.tintBorder,
    },
    option: {
      flex: 1,
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: 'transparent',
      zIndex: 1,
    },
    optionHovered: {
      backgroundColor: colors.fill,
    },
    optionPressed: {
      opacity: 0.85,
    },
    optionFocused: {
      borderColor: colors.primaryLight,
    },
    optionText: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: '600',
    },
    optionTextActive: {
      color: colors.textStrong,
      fontWeight: '800',
    },
  });
