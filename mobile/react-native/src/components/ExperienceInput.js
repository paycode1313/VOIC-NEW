import React, { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../constants/ThemeContext';
import { showAlert } from '../utils/dialog';

const MAX_LENGTH = 500;

/**
 * Input ringkasan pengalaman/konteks (maksimal 500 karakter) dengan opsi Unggah CV (PDF).
 */
export default function ExperienceInput({
  value = '',
  onChangeText,
  attachedPdfName = '',
  onAttachPdf,
  onRemovePdf,
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [focused, setFocused] = useState(false);

  const length = value.length;
  const counterColor =
    length >= 490
      ? colors.dangerText
      : length >= 450
        ? colors.warningText
        : colors.textSecondary;

  const handlePickPdf = () => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.pdf,application/pdf';
      input.onchange = (event) => {
        const file = event?.target?.files?.[0];
        if (!file) return;
        if (file.type && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
          showAlert('Format tidak didukung', 'Pilih file berformat PDF.');
          return;
        }
        onAttachPdf?.(file.name);
      };
      input.click();
      return;
    }

    showAlert(
      'Unggah CV (PDF)',
      'Untuk saat ini, kamu bisa tempel ringkasan pengalamanmu langsung di kolom teks di atas.'
    );
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Ringkasan pengalaman (opsional)</Text>
        <Text style={[styles.counter, { color: counterColor }]}>
          {length}/{MAX_LENGTH}
        </Text>
      </View>

      <Text style={styles.helper}>Biar pertanyaannya lebih nyambung.</Text>

      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder="Tulis pengalaman, proyek, atau fokus materi..."
        placeholderTextColor={colors.textMuted}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        multiline
        maxLength={MAX_LENGTH}
        textAlignVertical="top"
        accessibilityLabel="Ringkasan pengalaman opsional"
        style={[styles.textArea, focused && styles.textAreaFocused]}
      />

      <View style={styles.pdfRow}>
        {attachedPdfName ? (
          <View style={styles.pdfBadge}>
            <Feather name="file-text" size={14} color={colors.accentCyan} />
            <Text style={styles.pdfName} numberOfLines={1}>
              {attachedPdfName}
            </Text>
            <Pressable
              onPress={onRemovePdf}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Hapus file CV"
              style={({ pressed }) => [styles.removeBtn, pressed && { opacity: 0.7 }]}
            >
              <Feather name="x" size={14} color={colors.textSecondary} />
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={handlePickPdf}
            accessibilityRole="button"
            accessibilityLabel="Unggah CV PDF"
            style={({ pressed, hovered, focused: isFocused }) => [
              styles.uploadButton,
              hovered && styles.uploadButtonHovered,
              pressed && styles.uploadButtonPressed,
              isFocused && styles.uploadButtonFocused,
            ]}
          >
            <Feather name="upload" size={14} color={colors.accentCyan} />
            <Text style={styles.uploadButtonText}>Unggah CV (PDF)</Text>
          </Pressable>
        )}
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
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    title: {
      flex: 1,
      fontSize: 15,
      fontWeight: '700',
      color: colors.textStrong,
    },
    counter: {
      fontSize: 12,
      fontWeight: '700',
    },
    helper: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 4,
    },
    textArea: {
      minHeight: 96,
      marginTop: 12,
      borderRadius: 14,
      backgroundColor: colors.inset,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      paddingHorizontal: 14,
      paddingTop: 12,
      paddingBottom: 12,
      color: colors.textStrong,
      fontSize: 14,
      lineHeight: 20,
    },
    textAreaFocused: {
      borderColor: colors.primaryLight,
    },
    pdfRow: {
      marginTop: 12,
    },
    uploadButton: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingHorizontal: 14,
      borderRadius: 12,
      backgroundColor: colors.tint,
      borderWidth: 1,
      borderColor: colors.tintBorder,
      alignSelf: 'flex-start',
    },
    uploadButtonHovered: {
      borderColor: colors.primaryLight,
    },
    uploadButtonPressed: {
      transform: [{ scale: 0.98 }],
    },
    uploadButtonFocused: {
      borderColor: colors.accentCyan,
    },
    uploadButtonText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.accentCyan,
    },
    pdfBadge: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 12,
      borderRadius: 12,
      backgroundColor: colors.inset,
      borderWidth: 1,
      borderColor: colors.tintBorder,
    },
    pdfName: {
      flex: 1,
      fontSize: 13,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    removeBtn: {
      width: 28,
      height: 28,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
