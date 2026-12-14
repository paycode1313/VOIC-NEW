import React, { useMemo } from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { heroColors } from '../constants/theme';
import { useTheme } from '../constants/ThemeContext';

/**
 * Modal konfirmasi bergaya VOIC yang bekerja seragam di Web maupun Android/iOS.
 */
export default function ConfirmModal({
  visible,
  title,
  message,
  confirmLabel = 'Lanjutkan',
  cancelLabel = 'Batal',
  icon = 'alert-circle',
  tone = 'primary', // 'primary' | 'danger'
  forceDark = false,
  isLoading = false,
  onConfirm,
  onCancel,
}) {
  const { colors: themeColors } = useTheme();
  const palette = forceDark ? heroColors : themeColors;
  const styles = useMemo(() => createStyles(palette, tone), [palette, tone]);

  const iconColor = tone === 'danger' ? palette.dangerText : palette.accentCyan;

  return (
    <Modal
      visible={Boolean(visible)}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!isLoading && onCancel) onCancel();
      }}
    >
      <View style={styles.backdrop}>
        <View style={styles.dialogCard}>
          <View style={styles.iconCircle}>
            <Feather name={icon} size={22} color={iconColor} />
          </View>

          <Text style={styles.title}>{title}</Text>
          {!!message && <Text style={styles.message}>{message}</Text>}

          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={onCancel}
              disabled={isLoading}
              activeOpacity={0.8}
              accessibilityRole="button"
            >
              <Text style={styles.cancelText}>{cancelLabel}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.confirmButton}
              onPress={onConfirm}
              disabled={isLoading}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              {isLoading ? (
                <ActivityIndicator size="small" color={palette.onPrimary} />
              ) : (
                <Text style={styles.confirmText}>{confirmLabel}</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (colors, tone) => {
  const isDanger = tone === 'danger';

  return StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: colors.scrim,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 24,
    },
    dialogCard: {
      width: '100%',
      maxWidth: 380,
      backgroundColor: colors.card,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 22,
      alignItems: 'center',
      shadowColor: colors.shadowColor,
      shadowOffset: { width: 0, height: 14 },
      shadowOpacity: 0.3,
      shadowRadius: 24,
      elevation: 16,
    },
    iconCircle: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: isDanger ? colors.dangerSoft : colors.tint,
      borderWidth: 1,
      borderColor: isDanger ? colors.dangerBorder : colors.tintBorder,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 14,
    },
    title: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.textStrong,
      textAlign: 'center',
    },
    message: {
      fontSize: 13,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 19,
      marginTop: 8,
    },
    buttonRow: {
      flexDirection: 'row',
      gap: 10,
      width: '100%',
      marginTop: 20,
    },
    cancelButton: {
      flex: 1,
      minHeight: 46,
      borderRadius: 14,
      backgroundColor: colors.inset,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 12,
    },
    cancelText: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    confirmButton: {
      flex: 1,
      minHeight: 46,
      borderRadius: 14,
      backgroundColor: isDanger ? colors.danger : colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 12,
    },
    confirmText: {
      fontSize: 13.5,
      fontWeight: '800',
      color: colors.onPrimary,
    },
  });
};
