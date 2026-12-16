import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { heroColors } from '../constants/theme';
import StatCard from './StatCard';

/**
 * Kartu identitas pengguna dengan avatar inisial, badge status & paket,
 * tombol Edit Profil, serta grid 3 statistik utama.
 */
export default function ProfileCard({
  profile = {},
  isLoadingStats = false,
  onEditProfile,
}) {
  const stats = profile.stats || {};
  const initial = (profile.name || 'V').trim().charAt(0).toUpperCase() || 'V';
  const planLabel = profile.plan || profile.level || (profile.is_pro ? 'Pro' : 'Pemula');
  const isProPlan = String(planLabel).toLowerCase() === 'pro';

  const completedCalls = stats.completed_sessions ?? stats.total_sessions ?? 0;
  const totalMinutes = stats.total_minutes ?? 0;
  const streakDays = stats.streak_days ?? stats.current_streak ?? 0;

  return (
    <LinearGradient
      colors={heroColors.heroCardGradient}
      style={styles.card}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <View style={styles.profileRow}>
        <LinearGradient
          colors={heroColors.buttonGradient}
          style={styles.avatar}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <Text style={styles.avatarText}>{initial}</Text>
        </LinearGradient>

        <View style={styles.profileInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {profile.name || 'Pengguna VOIC'}
            </Text>
            <View style={styles.activeBadge}>
              <Feather name="check-circle" size={12} color={heroColors.successText} />
              <Text style={styles.activeBadgeText}>Aktif</Text>
            </View>
          </View>

          <Text style={styles.email} numberOfLines={1}>
            {profile.email || 'Email belum tersedia'}
          </Text>

          <View style={styles.metaRow}>
            <View style={[styles.planBadge, isProPlan && styles.planBadgePro]}>
              <Feather
                name={isProPlan ? 'zap' : 'award'}
                size={12}
                color={isProPlan ? heroColors.warningText : heroColors.accentCyan}
              />
              <Text style={[styles.planBadgeText, isProPlan && styles.planBadgeTextPro]}>
                {planLabel}
              </Text>
            </View>

            {typeof onEditProfile === 'function' && (
              <Pressable
                onPress={onEditProfile}
                accessibilityRole="button"
                accessibilityLabel="Edit Profil"
                style={({ pressed, hovered, focused }) => [
                  styles.editButton,
                  hovered && styles.editButtonHovered,
                  pressed && styles.editButtonPressed,
                  focused && styles.editButtonFocused,
                ]}
              >
                <Feather name="edit-2" size={12} color={heroColors.accentCyan} />
                <Text style={styles.editButtonText}>Edit Profil</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>

      <View style={styles.statsGrid}>
        <StatCard
          icon="phone-call"
          iconColor={heroColors.accentCyan}
          value={completedCalls}
          label="Telepon Selesai"
          isLoading={isLoadingStats}
        />
        <StatCard
          icon="mic"
          iconColor={heroColors.textAccent}
          value={totalMinutes}
          label="Menit Ngobrol"
          isLoading={isLoadingStats}
        />
        <StatCard
          icon="fire"
          iconFamily="mci"
          iconColor={heroColors.warningText}
          value={streakDays}
          label="Streak Hari"
          isLoading={isLoadingStats}
        />
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: heroColors.cardBorder,
    padding: 20,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: heroColors.border,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarText: {
    color: heroColors.onPrimary,
    fontSize: 22,
    fontWeight: '800',
  },
  profileInfo: {
    flex: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  name: {
    color: heroColors.textStrong,
    fontSize: 17,
    fontWeight: '800',
    flexShrink: 1,
  },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: heroColors.successSoft,
    borderWidth: 1,
    borderColor: heroColors.successBorder,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
    flexShrink: 0,
  },
  activeBadgeText: {
    color: heroColors.successText,
    fontSize: 11,
    fontWeight: '700',
  },
  email: {
    color: '#CBD5E1',
    fontSize: 13,
    marginTop: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  planBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.32)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  planBadgePro: {
    backgroundColor: heroColors.warningSoft,
    borderColor: heroColors.warningBorder,
  },
  planBadgeText: {
    color: heroColors.accentCyan,
    fontSize: 12,
    fontWeight: '700',
  },
  planBadgeTextPro: {
    color: heroColors.warningText,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 30,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(37, 99, 235, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.35)',
  },
  editButtonHovered: {
    backgroundColor: 'rgba(37, 99, 235, 0.28)',
  },
  editButtonPressed: {
    backgroundColor: 'rgba(37, 99, 235, 0.35)',
    transform: [{ scale: 0.97 }],
  },
  editButtonFocused: {
    borderColor: heroColors.accentCyan,
  },
  editButtonText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '700',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
  },
});
