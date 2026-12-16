import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { heroColors } from '../constants/theme';

/**
 * Kartu statistik ringkas untuk ringkasan aktivitas pengguna di ProfileCard.
 * Mendukung state skeleton loading saat data profil sedang dimuat.
 */
export default function StatCard({
  icon,
  iconFamily = 'feather',
  iconColor = heroColors.accentCyan,
  value,
  label,
  isLoading = false,
}) {
  const pulseAnim = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    if (!isLoading) {
      return undefined;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.85,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.4,
          duration: 650,
          useNativeDriver: true,
        }),
      ])
    );

    loop.start();
    return () => loop.stop();
  }, [isLoading, pulseAnim]);

  const IconComponent = iconFamily === 'mci' ? MaterialCommunityIcons : Feather;

  return (
    <View style={styles.card} accessible accessibilityLabel={`${label}: ${isLoading ? 'memuat' : value}`}>
      <View style={styles.iconWrap}>
        <IconComponent name={icon} size={15} color={iconColor} />
      </View>

      {isLoading ? (
        <View style={styles.skeletonGroup}>
          <Animated.View style={[styles.skeletonValue, { opacity: pulseAnim }]} />
          <Animated.View style={[styles.skeletonLabel, { opacity: pulseAnim }]} />
        </View>
      ) : (
        <>
          <Text style={styles.value} numberOfLines={1}>
            {value}
          </Text>
          <Text style={styles.label} numberOfLines={2}>
            {label}
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.18)',
    padding: 12,
  },
  iconWrap: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  value: {
    color: heroColors.textStrong,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  label: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
    marginTop: 4,
    letterSpacing: 0.2,
  },
  skeletonGroup: {
    gap: 8,
  },
  skeletonValue: {
    width: 36,
    height: 22,
    borderRadius: 6,
    backgroundColor: 'rgba(148, 163, 184, 0.28)',
  },
  skeletonLabel: {
    width: '85%',
    height: 14,
    borderRadius: 4,
    backgroundColor: 'rgba(148, 163, 184, 0.2)',
  },
});
