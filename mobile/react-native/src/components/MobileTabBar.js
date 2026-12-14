import React, { useMemo } from 'react';
import { Text, TouchableOpacity, View, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../constants/ThemeContext';

const tabs = [
  { key: 'practice', label: 'Latihan', icon: 'mic' },
  { key: 'history', label: 'Riwayat', icon: 'clock' },
  { key: 'profile', label: 'Profil', icon: 'user' },
];

export default function MobileTabBar({ activeTab, onSelectTab }) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.key;

        return (
          <TouchableOpacity
            key={tab.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={tab.label}
            onPress={() => onSelectTab(tab.key)}
            style={styles.tab}
            activeOpacity={0.75}
          >
            <View style={[styles.iconPill, isActive && styles.iconPillActive]}>
              <Feather name={tab.icon} size={19} color={isActive ? colors.primaryLight : colors.textMuted} />
            </View>
            <Text style={[styles.label, isActive && styles.activeLabel]}>{tab.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    container: {
      minHeight: 66,
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 7,
    },
    tab: {
      flex: 1,
      minHeight: 48,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
    },
    iconPill: {
      width: 48,
      height: 28,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconPillActive: {
      backgroundColor: colors.tint,
    },
    label: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '600',
    },
    activeLabel: {
      color: colors.primaryLight,
      fontWeight: '700',
    },
  });
