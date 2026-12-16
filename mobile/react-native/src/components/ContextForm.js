import React, { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../constants/ThemeContext';
import { showAlert } from '../utils/dialog';

/**
 * Ekstraksi teks ringan yang aman di Web untuk file PDF berbasis teks.
 */
async function extractReadableExcerptFromFile(file) {
  try {
    const raw = await file.text();
    // Ambil potongan teks terbaca di dalam tanda kurung PDF atau teks polos, buang kode biner/stream.
    const matches = raw.match(/\(([^()\\]{4,120})\)/g);
    if (matches && matches.length > 0) {
      const joined = matches
        .map((m) => m.slice(1, -1))
        .filter((s) => /[a-zA-Z0-9\s]{4,}/.test(s) && !/^(Type|Font|Page|Catalog|Parent|MediaBox)/i.test(s))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (joined.length >= 20) {
        return joined.slice(0, 450);
      }
    }
    return '';
  } catch (e) {
    return '';
  }
}

/**
 * Form konteks dinamis berdasarkan konfigurasi skenario (text, textarea, chips, dan upload PDF).
 */
export default function ContextForm({
  fields = [],
  values = {},
  uploadOption = null,
  attachedFile = null,
  errors = {},
  onChangeValue,
  onAttachFile,
  onRemoveFile,
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [focusedId, setFocusedId] = useState(null);
  const [customChipFieldIds, setCustomChipFieldIds] = useState({});

  const handlePickPdf = () => {
    if (!uploadOption) return;

    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = uploadOption.accept || '.pdf,application/pdf';
      input.onchange = async (event) => {
        const file = event?.target?.files?.[0];
        if (!file) return;
        if (file.type && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
          showAlert('Format tidak didukung', 'Pilih file berformat PDF.');
          return;
        }
        const extractedText = await extractReadableExcerptFromFile(file);
        onAttachFile?.({ name: file.name, extractedText });
      };
      input.click();
      return;
    }

    showAlert(
      uploadOption.label,
      'Untuk saat ini, kamu bisa tulis poin penting dari dokumenmu langsung di kolom ringkasan.'
    );
  };

  return (
    <View style={styles.card}>
      {fields.map((field, index) => {
        const val = String(values[field.id] || '');
        const maxLen = field.maxLength || 500;
        const isFocused = focusedId === field.id;
        const errorText = errors[field.id] || '';
        const isLastField = index === fields.length - 1;

        const counterColor =
          val.length >= Math.floor(maxLen * 0.96)
            ? colors.dangerText
            : val.length >= Math.floor(maxLen * 0.85)
              ? colors.warningText
              : colors.textSecondary;

        return (
          <View
            key={field.id}
            style={[styles.fieldBlock, !isLastField && styles.fieldBlockSpaced]}
          >
            <View style={styles.labelRow}>
              <Text style={styles.label}>
                {field.label}
                {field.required ? <Text style={styles.requiredMark}> *</Text> : null}
              </Text>
              {(field.type === 'textarea' || (field.type === 'text' && field.maxLength)) && (
                <Text style={[styles.counter, { color: counterColor }]}>
                  {val.length}/{maxLen}
                </Text>
              )}
            </View>

            {!!field.helperText && (
              <Text style={styles.helperText}>{field.helperText}</Text>
            )}

            {field.type === 'text' && (
              <TextInput
                value={val}
                onChangeText={(text) => onChangeValue?.(field.id, text)}
                placeholder={field.placeholder || ''}
                placeholderTextColor={colors.textMuted}
                onFocus={() => setFocusedId(field.id)}
                onBlur={() => setFocusedId(null)}
                maxLength={maxLen}
                accessibilityLabel={field.label}
                style={[
                  styles.textInput,
                  isFocused && styles.inputFocused,
                  !!errorText && styles.inputError,
                ]}
              />
            )}

            {field.type === 'textarea' && (
              <TextInput
                value={val}
                onChangeText={(text) => onChangeValue?.(field.id, text)}
                placeholder={field.placeholder || ''}
                placeholderTextColor={colors.textMuted}
                onFocus={() => setFocusedId(field.id)}
                onBlur={() => setFocusedId(null)}
                multiline
                maxLength={maxLen}
                textAlignVertical="top"
                accessibilityLabel={field.label}
                style={[
                  styles.textArea,
                  isFocused && styles.inputFocused,
                  !!errorText && styles.inputError,
                ]}
              />
            )}

            {field.type === 'chips' && (
              <>
                <View style={styles.chipWrap} accessibilityRole="radiogroup">
                  {(field.chips || []).map((chipLabel) => {
                    const isOtherOption =
                      chipLabel.toLowerCase() === 'lainnya' || chipLabel.toLowerCase() === 'other';
                    const isCustomActive = Boolean(customChipFieldIds[field.id]);
                    const isSelected = isOtherOption
                      ? isCustomActive
                      : !isCustomActive && val === chipLabel;

                    return (
                      <Pressable
                        key={chipLabel}
                        onPress={() => {
                          if (isOtherOption) {
                            setCustomChipFieldIds((prev) => ({ ...prev, [field.id]: true }));
                            if ((field.chips || []).includes(val)) {
                              onChangeValue?.(field.id, '');
                            }
                          } else {
                            setCustomChipFieldIds((prev) => ({ ...prev, [field.id]: false }));
                            onChangeValue?.(field.id, chipLabel);
                          }
                        }}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: isSelected }}
                        accessibilityLabel={chipLabel}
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
                          {chipLabel}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {Boolean(customChipFieldIds[field.id]) && (
                  <TextInput
                    value={val}
                    onChangeText={(text) => onChangeValue?.(field.id, text)}
                    placeholder={field.customPlaceholder || 'Tulis pilihanmu...'}
                    placeholderTextColor={colors.textMuted}
                    onFocus={() => setFocusedId(field.id)}
                    onBlur={() => setFocusedId(null)}
                    maxLength={80}
                    autoFocus
                    style={[styles.textInput, isFocused && styles.inputFocused]}
                  />
                )}
              </>
            )}

            {!!errorText && (
              <View style={styles.errorRow} accessible accessibilityLiveRegion="polite">
                <Feather name="alert-circle" size={13} color={colors.dangerText} />
                <Text style={styles.errorText}>{errorText}</Text>
              </View>
            )}
          </View>
        );
      })}

      {uploadOption && (
        <View style={styles.uploadSection}>
          {!!uploadOption.helperText && (
            <Text style={styles.uploadHelper}>{uploadOption.helperText}</Text>
          )}

          {attachedFile?.name ? (
            <View style={styles.pdfBadge}>
              <Feather name="file-text" size={14} color={colors.accentCyan} />
              <Text style={styles.pdfName} numberOfLines={1}>
                {attachedFile.name}
              </Text>
              <Pressable
                onPress={onRemoveFile}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Hapus file lampiran"
                style={({ pressed }) => [styles.removeBtn, pressed && { opacity: 0.7 }]}
              >
                <Feather name="x" size={14} color={colors.textSecondary} />
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={handlePickPdf}
              accessibilityRole="button"
              accessibilityLabel={uploadOption.label}
              style={({ pressed, hovered, focused }) => [
                styles.uploadButton,
                hovered && styles.uploadButtonHovered,
                pressed && styles.uploadButtonPressed,
                focused && styles.uploadButtonFocused,
              ]}
            >
              <Feather name="upload" size={14} color={colors.accentCyan} />
              <Text style={styles.uploadButtonText}>{uploadOption.label}</Text>
            </Pressable>
          )}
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
      gap: 16,
    },
    fieldBlock: {
      gap: 6,
    },
    fieldBlockSpaced: {
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.hairline,
    },
    labelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    label: {
      flex: 1,
      fontSize: 15,
      fontWeight: '700',
      color: colors.textStrong,
    },
    requiredMark: {
      color: colors.dangerText,
    },
    counter: {
      fontSize: 12,
      fontWeight: '600',
    },
    helperText: {
      fontSize: 13,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    textInput: {
      minHeight: 48,
      marginTop: 4,
      borderRadius: 14,
      backgroundColor: colors.inset,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      paddingHorizontal: 14,
      color: colors.textStrong,
      fontSize: 14,
      fontWeight: '500',
    },
    textArea: {
      minHeight: 96,
      marginTop: 4,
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
    inputFocused: {
      borderColor: colors.primaryLight,
    },
    inputError: {
      borderColor: colors.danger,
    },
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 4,
    },
    chip: {
      minHeight: 40,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: 12,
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
      borderColor: colors.primaryLight,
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
    errorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 2,
    },
    errorText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.dangerText,
      flex: 1,
    },
    uploadSection: {
      gap: 8,
    },
    uploadHelper: {
      fontSize: 12.5,
      color: colors.textSecondary,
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
      borderColor: colors.primaryLight,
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
