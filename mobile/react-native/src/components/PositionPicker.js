import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../constants/ThemeContext';

/**
 * Pemilih posisi/topik terpadu: menampilkan 5 pilihan populer dinamis dari skenario
 * ditambah chip "Lainnya" yang membuka input teks, beserta validasi inline.
 */
export default function PositionPicker({
  label = 'Posisi yang dilamar',
  subtitle = 'Pilih salah satu atau ketuk Lainnya untuk menulis sendiri.',
  placeholder = 'Tulis pilihan spesifikmu...',
  chips = [],
  selectedTopic = '',
  customTopic = '',
  isCustomMode = false,
  validationError = '',
  onSelectChip,
  onSelectCustom,
  onChangeCustomTopic,
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [inputFocused, setInputFocused] = useState(false);

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{label}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>

      <View style={styles.chipWrap} accessibilityRole="radiogroup">
        {chips.map((item) => {
          const isSelected = !isCustomMode && selectedTopic === item;
          return (
            <Pressable
              key={item}
              onPress={() => onSelectChip?.(item)}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={item}
              style={({ pressed, hovered, focused }) => [
                styles.chip,
                isSelected && styles.chipSelected,
                hovered && !isSelected && styles.chipHovered,
                pressed && styles.chipPressed,
                focused && styles.chipFocused,
              ]}
            >
              {isSelected && (
                <Feather name="check" size={14} color={colors.onPrimary} />
              )}
              <Text
                style={[styles.chipText, isSelected && styles.chipTextSelected]}
                numberOfLines={1}
              >
                {item}
              </Text>
            </Pressable>
          );
        })}

        <Pressable
          onPress={() => onSelectCustom?.()}
          accessibilityRole="radio"
          accessibilityState={{ selected: isCustomMode }}
          accessibilityLabel="Lainnya"
          style={({ pressed, hovered, focused }) => [
            styles.chip,
            isCustomMode && styles.chipSelected,
            hovered && !isCustomMode && styles.chipHovered,
            pressed && styles.chipPressed,
            focused && styles.chipFocused,
          ]}
        >
          {isCustomMode ? (
            <Feather name="check" size={14} color={colors.onPrimary} />
          ) : (
            <Feather name="edit-3" size={13} color={colors.textSecondary} />
          )}
          <Text style={[styles.chipText, isCustomMode && styles.chipTextSelected]}>
            Lainnya
          </Text>
        </Pressable>
      </View>

      {isCustomMode && (
        <View style={styles.inputWrap}>
          <TextInput
            value={customTopic}
            onChangeText={onChangeCustomTopic}
            placeholder={placeholder}
            placeholderTextColor={colors.textMuted}
            onFocus={() => setInputFocused(true)}
            onBlur={() => setInputFocused(false)}
            maxLength={120}
            autoFocus
            accessibilityLabel={label}
            style={[
              styles.input,
              inputFocused && styles.inputFocused,
              !!validationError && styles.inputError,
            ]}
          />
        </View>
      )}

      {!!validationError && (
        <View style={styles.errorRow} accessible accessibilityLiveRegion="polite">
          <Feather name="alert-circle" size={14} color={colors.dangerText} />
          <Text style={styles.errorText}>{validationError}</Text>
        </View>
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
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 12,
    },
    chip: {
      minHeight: 40,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 999,
      backgroundColor: colors.inset,
      borderWidth: 1,
      borderColor: colors.borderStrong,
    },
    chipSelected: {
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
      color: colors.textPrimary,
    },
    chipTextSelected: {
      color: colors.onPrimary,
      fontWeight: '700',
    },
    inputWrap: {
      marginTop: 12,
    },
    input: {
      minHeight: 48,
      borderRadius: 14,
      backgroundColor: colors.inset,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      paddingHorizontal: 14,
      color: colors.textStrong,
      fontSize: 14,
      fontWeight: '500',
    },
    inputFocused: {
      borderColor: colors.primaryLight,
    },
    inputError: {
      borderColor: colors.danger,
    },
    errorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 10,
    },
    errorText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.dangerText,
      flex: 1,
    },
  });
