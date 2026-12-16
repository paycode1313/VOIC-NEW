import React, { useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../constants/ThemeContext';

/**
 * Kartu ringkas satu baris untuk menampilkan persona & skenario yang sedang dipilih,
 * dilengkapi tombol ghost "Ganti" dengan area sentuh minimal 44px.
 */
export default function PersonaSummaryBar({
  avatar,
  roleName,
  scenarioTitle,
  onChangePersona,
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.card}>
      <Image source={avatar} style={styles.avatar} />

      <View style={styles.infoCol}>
        <Text style={styles.roleName} numberOfLines={1} ellipsizeMode="tail">
          {roleName}
        </Text>
        <Text style={styles.scenarioTitle} numberOfLines={1} ellipsizeMode="tail">
          {scenarioTitle}
        </Text>
      </View>

      <Pressable
        onPress={onChangePersona}
        accessibilityRole="button"
        accessibilityLabel="Ganti teman ngobrol"
        style={({ pressed, hovered, focused }) => [
          styles.changeButton,
          hovered && styles.changeButtonHovered,
          pressed && styles.changeButtonPressed,
          focused && styles.changeButtonFocused,
        ]}
      >
        <Feather name="repeat" size={14} color={colors.accentCyan} />
        <Text style={styles.changeButtonText}>Ganti</Text>
      </Pressable>
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: 20,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.cardBorder,
    },
    avatar: {
      width: 44,
      height: 44,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: colors.tintBorder,
      backgroundColor: colors.inset,
      flexShrink: 0,
    },
    infoCol: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    roleName: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.textStrong,
    },
    scenarioTitle: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.textSecondary,
    },
    changeButton: {
      minHeight: 44,
      minWidth: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: 12,
      borderRadius: 12,
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: colors.border,
      flexShrink: 0,
    },
    changeButtonHovered: {
      backgroundColor: colors.tint,
      borderColor: colors.tintBorder,
    },
    changeButtonPressed: {
      backgroundColor: colors.tint,
      transform: [{ scale: 0.98 }],
    },
    changeButtonFocused: {
      borderColor: colors.accentCyan,
    },
    changeButtonText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.accentCyan,
    },
  });
