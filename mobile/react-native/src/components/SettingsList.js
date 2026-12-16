import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../constants/ThemeContext';

/**
 * Daftar baris pengaturan/tautan dalam kartu bergaya VOIC.
 * Mendukung item bertipe 'toggle' (Switch) maupun 'link' (nilai + chevron),
 * dengan area sentuh minimal 48px, divider tipis, serta state hover/pressed/focus.
 */
export default function SettingsList({ title, items = [] }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const getValueColor = (statusTone) => {
    if (statusTone === 'success') return colors.successText;
    if (statusTone === 'warning') return colors.warningText;
    if (statusTone === 'danger') return colors.dangerText;
    return colors.textSecondary;
  };

  return (
    <View style={styles.wrapper}>
      {!!title && <Text style={styles.sectionTitle}>{title}</Text>}

      <View style={styles.card}>
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          const isToggle = item.type === 'toggle';
          const iconColor = item.iconColor || colors.accentCyan;

          const rowContent = (
            <View style={styles.rowInner}>
              <View style={styles.rowLeft}>
                <View style={styles.iconWrap}>
                  <Feather name={item.icon} size={18} color={iconColor} />
                </View>
                <Text style={styles.label} numberOfLines={1}>
                  {item.label}
                </Text>
              </View>

              <View style={styles.rowRight}>
                {isToggle ? (
                  <Switch
                    value={Boolean(item.value)}
                    onValueChange={item.onValueChange}
                    trackColor={{ false: colors.borderStrong, true: colors.primary }}
                    thumbColor={colors.onPrimary}
                    ios_backgroundColor={colors.borderStrong}
                    accessibilityLabel={item.label}
                  />
                ) : (
                  <>
                    {!!item.value && (
                      <View style={styles.valueWrap}>
                        {item.statusTone === 'success' && (
                          <View style={[styles.statusDot, { backgroundColor: colors.success }]} />
                        )}
                        {item.statusTone === 'warning' && (
                          <View style={[styles.statusDot, { backgroundColor: colors.warning }]} />
                        )}
                        <Text
                          style={[styles.valueText, { color: getValueColor(item.statusTone) }]}
                          numberOfLines={1}
                        >
                          {item.value}
                        </Text>
                      </View>
                    )}
                    <Feather name="chevron-right" size={18} color={colors.textSecondary} />
                  </>
                )}
              </View>
            </View>
          );

          return (
            <View key={item.key}>
              {isToggle ? (
                <Pressable
                  onPress={() => item.onValueChange?.(!item.value)}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: Boolean(item.value) }}
                  accessibilityLabel={item.label}
                  style={({ pressed, hovered, focused }) => [
                    styles.row,
                    hovered && styles.rowHovered,
                    pressed && styles.rowPressed,
                    focused && styles.rowFocused,
                  ]}
                >
                  {rowContent}
                </Pressable>
              ) : (
                <Pressable
                  onPress={item.onPress}
                  accessibilityRole="button"
                  accessibilityLabel={item.value ? `${item.label}, ${item.value}` : item.label}
                  style={({ pressed, hovered, focused }) => [
                    styles.row,
                    hovered && styles.rowHovered,
                    pressed && styles.rowPressed,
                    focused && styles.rowFocused,
                  ]}
                >
                  {rowContent}
                </Pressable>
              )}

              {!isLast && <View style={styles.divider} />}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    wrapper: {
      gap: 8,
    },
    sectionTitle: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
      paddingHorizontal: 4,
    },
    card: {
      borderRadius: 20,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      overflow: 'hidden',
    },
    row: {
      minHeight: 52,
      paddingHorizontal: 16,
      paddingVertical: 10,
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: 'transparent',
    },
    rowHovered: {
      backgroundColor: colors.fill,
    },
    rowPressed: {
      backgroundColor: colors.tint,
    },
    rowFocused: {
      borderColor: colors.primaryLight,
    },
    rowInner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    rowLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      flex: 1,
      minWidth: 0,
    },
    iconWrap: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: colors.tint,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    label: {
      color: colors.textPrimary,
      fontSize: 14,
      fontWeight: '600',
      flexShrink: 1,
    },
    rowRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flexShrink: 0,
    },
    valueWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    statusDot: {
      width: 7,
      height: 7,
      borderRadius: 999,
    },
    valueText: {
      fontSize: 13,
      fontWeight: '600',
    },
    divider: {
      height: 1,
      backgroundColor: colors.hairline,
      marginLeft: 62,
      marginRight: 16,
    },
  });
