import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { heroColors, withAlpha } from '../constants/theme';

/**
 * Hero ringkas untuk halaman Latihan agar kartu skenario langsung terlihat tanpa scroll.
 */
export default function HeroCard({
  title = 'Mau nelpon siapa duluan?',
  subtitle = '10 menit · Suara & kamera · Ada catatan',
}) {
  return (
    <LinearGradient
      colors={heroColors.heroCardGradient}
      style={styles.banner}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <View style={styles.glowAccent} pointerEvents="none" />
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      <Text style={styles.subtitle} numberOfLines={1}>
        {subtitle}
      </Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  banner: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: heroColors.cardBorder,
    overflow: 'hidden',
  },
  glowAccent: {
    position: 'absolute',
    top: -48,
    right: -32,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: withAlpha('37, 99, 235', 0.2),
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: heroColors.textStrong,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#CBD5E1',
    marginTop: 4,
  },
});
