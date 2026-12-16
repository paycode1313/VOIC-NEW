import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../constants/ThemeContext';

/**
 * Kartu ringkas kesiapan perangkat (Mikrofon & Kamera) sebelum sesi telepon dimulai.
 */
export default function DeviceReadinessCheck({
  micGranted = true,
  cameraGranted = true,
  permissionError = '',
  onRequestMic,
  onRequestCamera,
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const items = [
    {
      key: 'mic',
      icon: 'mic',
      ready: micGranted,
      label: micGranted ? 'Mikrofon siap' : 'Mikrofon belum diizinkan',
      onRequest: onRequestMic,
    },
    {
      key: 'camera',
      icon: 'video',
      ready: cameraGranted,
      label: cameraGranted ? 'Kamera siap' : 'Kamera belum diizinkan',
      onRequest: onRequestCamera,
    },
  ];

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Kesiapan perangkat</Text>

      <View style={styles.list}>
        {items.map((item) => (
          <View key={item.key} style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, item.ready ? styles.iconReady : styles.iconWarn]}>
                <Feather
                  name={item.ready ? 'check' : item.icon}
                  size={14}
                  color={item.ready ? colors.successText : colors.warningText}
                />
              </View>
              <Text style={styles.rowLabel}>{item.label}</Text>
            </View>

            {!item.ready && typeof item.onRequest === 'function' && (
              <Pressable
                onPress={item.onRequest}
                accessibilityRole="button"
                accessibilityLabel={`Izinkan ${item.key === 'mic' ? 'mikrofon' : 'kamera'}`}
                style={({ pressed, hovered, focused }) => [
                  styles.allowBtn,
                  hovered && styles.allowBtnHovered,
                  pressed && styles.allowBtnPressed,
                  focused && styles.allowBtnFocused,
                ]}
              >
                <Text style={styles.allowBtnText}>Izinkan</Text>
              </Pressable>
            )}
          </View>
        ))}
      </View>

      {!!permissionError && (
        <View style={styles.errorBox} accessible accessibilityLiveRegion="polite">
          <Feather name="alert-triangle" size={14} color={colors.warningText} />
          <Text style={styles.errorText}>{permissionError}</Text>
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
      gap: 12,
    },
    title: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.textStrong,
    },
    list: {
      gap: 10,
    },
    row: {
      minHeight: 40,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    rowLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flex: 1,
      minWidth: 0,
    },
    iconBox: {
      width: 28,
      height: 28,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      flexShrink: 0,
    },
    iconReady: {
      backgroundColor: colors.successSoft,
      borderColor: colors.successBorder,
    },
    iconWarn: {
      backgroundColor: colors.warningSoft,
      borderColor: colors.warningBorder,
    },
    rowLabel: {
      fontSize: 14,
      fontWeight: '500',
      color: colors.textPrimary,
      flexShrink: 1,
    },
    allowBtn: {
      minHeight: 36,
      paddingHorizontal: 14,
      borderRadius: 10,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    allowBtnHovered: {
      backgroundColor: colors.primaryHover,
    },
    allowBtnPressed: {
      transform: [{ scale: 0.98 }],
    },
    allowBtnFocused: {
      borderWidth: 1,
      borderColor: colors.accentCyan,
    },
    allowBtnText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.onPrimary,
    },
    errorBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
      padding: 12,
      borderRadius: 12,
      backgroundColor: colors.warningSoft,
      borderWidth: 1,
      borderColor: colors.warningBorder,
    },
    errorText: {
      flex: 1,
      fontSize: 12.5,
      lineHeight: 18,
      color: colors.warningText,
      fontWeight: '500',
    },
  });
