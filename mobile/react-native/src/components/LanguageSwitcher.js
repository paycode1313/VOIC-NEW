import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../constants/ThemeContext';

const LANGUAGE_OPTIONS = [
  { key: 'id', code: 'ID', label: 'Bahasa Indonesia' },
  { key: 'en', code: 'EN', label: 'English' },
];

/**
 * Pengalih bahasa percakapan (Bahasa Indonesia / English) dengan animasi geser halus
 * yang menghormati pengaturan reduce motion perangkat.
 */
export default function LanguageSwitcher({ value = 'id', onChange }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [segmentWidth, setSegmentWidth] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  const activeIndex = value === 'en' ? 1 : 0;
  const slideAnim = useRef(new Animated.Value(activeIndex)).current;

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      slideAnim.setValue(activeIndex);
      return;
    }

    Animated.spring(slideAnim, {
      toValue: activeIndex,
      useNativeDriver: true,
      tension: 140,
      friction: 18,
    }).start();
  }, [activeIndex, reduceMotion, slideAnim]);

  const innerPadding = 4;
  const gap = 6;
  const optionWidth =
    segmentWidth > 0 ? (segmentWidth - innerPadding * 2 - gap) / 2 : 0;

  const translateX = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, optionWidth + gap],
  });

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Bahasa percakapan</Text>
      <Text style={styles.subtitle}>
        Pilih bahasa utama. Istilah campur tetap oke.
      </Text>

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

        {LANGUAGE_OPTIONS.map((lang) => {
          const isActive = value === lang.key;
          return (
            <Pressable
              key={lang.key}
              onPress={() => onChange?.(lang.key)}
              accessibilityRole="radio"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={lang.label}
              style={({ pressed, hovered, focused }) => [
                styles.option,
                hovered && !isActive && styles.optionHovered,
                pressed && styles.optionPressed,
                focused && styles.optionFocused,
              ]}
            >
              <View style={[styles.codeBadge, isActive && styles.codeBadgeActive]}>
                <Text style={[styles.codeText, isActive && styles.codeTextActive]}>
                  {lang.code}
                </Text>
              </View>
              <Text
                style={[styles.optionLabel, isActive && styles.optionLabelActive]}
                numberOfLines={1}
              >
                {lang.label}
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
      backgroundColor: colors.card,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      padding: 16,
    },
    title: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.textStrong,
    },
    subtitle: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 4,
      lineHeight: 18,
    },
    segment: {
      position: 'relative',
      flexDirection: 'row',
      gap: 6,
      marginTop: 12,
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
      gap: 8,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: 'transparent',
      paddingHorizontal: 8,
      zIndex: 1,
    },
    optionHovered: {
      backgroundColor: colors.fill,
    },
    optionPressed: {
      transform: [{ scale: 0.98 }],
    },
    optionFocused: {
      borderColor: colors.accentCyan,
    },
    codeBadge: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
      backgroundColor: colors.fill,
    },
    codeBadgeActive: {
      backgroundColor: colors.primary,
    },
    codeText: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.textSecondary,
    },
    codeTextActive: {
      color: colors.onPrimary,
    },
    optionLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textSecondary,
      flexShrink: 1,
    },
    optionLabelActive: {
      color: colors.textStrong,
      fontWeight: '700',
    },
  });
