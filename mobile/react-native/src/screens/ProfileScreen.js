import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { heroColors } from '../constants/theme';
import { useTheme } from '../constants/ThemeContext';
import { apiService } from '../services/apiService';
import VoicLogo from '../components/VoicLogo';
import ConfirmModal from '../components/ConfirmModal';

const THEME_OPTIONS = [
  { key: 'system', label: 'Sistem', icon: 'smartphone' },
  { key: 'light', label: 'Terang', icon: 'sun' },
  { key: 'dark', label: 'Gelap', icon: 'moon' },
];

export default function ProfileScreen({ user, onLogout }) {
  const insets = useSafeAreaInsets();
  const { colors, preference, setPreference } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [profile, setProfile] = useState(user || {});
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  useEffect(() => {
    let isMounted = true;

    apiService
      .getCurrentUser()
      .then((response) => {
        if (isMounted && response.success && response.user) {
          setProfile(response.user);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  const confirmLogout = () => {
    setShowLogoutConfirm(true);
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await apiService.logout();
    } catch (error) {
    } finally {
      setIsLoggingOut(false);
      setShowLogoutConfirm(false);
      onLogout();
    }
  };

  const stats = profile.stats || {};

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) }]}>
        <VoicLogo width={84} height={24} wordmarkColor={colors.textStrong} />
        <View style={styles.headerBadge}>
          <Text style={styles.headerLabel}>PROFIL PESERTA</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Identity card: selalu gelap di kedua tema, seperti panel navy di web */}
        <LinearGradient
          colors={heroColors.heroCardGradient}
          style={styles.identityCard}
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
              <Text style={styles.avatarText}>
                {(profile.name || 'V').trim().charAt(0).toUpperCase()}
              </Text>
            </LinearGradient>

            <View style={styles.profileInfo}>
              <View style={styles.verifiedRow}>
                <Text style={styles.name} numberOfLines={1}>
                  {profile.name || 'Pengguna VOIC'}
                </Text>
                <View style={styles.verifiedBadge}>
                  <Feather name="check-circle" size={12} color={heroColors.success} />
                  <Text style={styles.verifiedText}>Aktif</Text>
                </View>
              </View>
              <Text style={styles.email} numberOfLines={1}>
                {profile.email || 'Email belum tersedia'}
              </Text>
            </View>
          </View>

          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <View style={styles.statIconWrap}>
                <Feather name="layers" size={14} color={heroColors.accentCyan} />
              </View>
              <Text style={styles.statValue}>
                {stats.completed_sessions ?? stats.total_sessions ?? 0}
              </Text>
              <Text style={styles.statLabel}>TOTAL SESI SELESAI</Text>
            </View>

            <View style={styles.statBox}>
              <View style={styles.statIconWrap}>
                <Feather name="award" size={14} color={heroColors.warningText} />
              </View>
              <Text style={styles.statValue}>{Number(stats.avg_score || 0).toFixed(1)}</Text>
              <Text style={styles.statLabel}>RATA-RATA SKOR</Text>
            </View>
          </View>
        </LinearGradient>

        {/* Tampilan: Sistem / Terang / Gelap */}
        <View style={styles.settingCard}>
          <View style={styles.settingHeader}>
            <View style={styles.infoIconBox}>
              <Feather name="droplet" size={18} color={colors.accentCyan} />
            </View>
            <View style={styles.noteCopy}>
              <Text style={styles.noteTitle}>Tampilan Aplikasi</Text>
              <Text style={styles.noteText}>
                Pilih tema terang seperti versi web, tema gelap, atau ikuti pengaturan perangkat.
              </Text>
            </View>
          </View>

          <View style={styles.themeSegment} accessibilityRole="radiogroup">
            {THEME_OPTIONS.map((option) => {
              const isActive = preference === option.key;
              return (
                <TouchableOpacity
                  key={option.key}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isActive }}
                  accessibilityLabel={`Tema ${option.label}`}
                  onPress={() => setPreference(option.key)}
                  style={[styles.themeOption, isActive && styles.themeOptionActive]}
                  activeOpacity={0.85}
                >
                  <Feather
                    name={option.icon}
                    size={15}
                    color={isActive ? colors.primaryLight : colors.textMuted}
                  />
                  <Text style={[styles.themeOptionText, isActive && styles.themeOptionTextActive]}>
                    {option.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Security & Privacy Card */}
        <View style={styles.infoCard}>
          <View style={styles.infoIconBox}>
            <Feather name="shield" size={18} color={colors.accentCyan} />
          </View>
          <View style={styles.noteCopy}>
            <Text style={styles.noteTitle}>Privasi & Keamanan Data VOIC</Text>
            <Text style={styles.noteText}>
              Rekaman latihan dan rapor evaluasi terhubung secara aman ke akun Anda. Analisis kamera diproses langsung di perangkat tanpa disimpan ke server.
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={confirmLogout}
          disabled={isLoggingOut}
          activeOpacity={0.85}
        >
          {isLoggingOut ? (
            <ActivityIndicator color={colors.danger} />
          ) : (
            <Feather name="log-out" size={17} color={colors.dangerText} />
          )}
          <Text style={styles.logoutText}>
            {isLoggingOut ? 'Mengakhiri sesi...' : 'Keluar dari Akun VOIC'}
          </Text>
        </TouchableOpacity>

        <View style={{ height: 90 }} />
      </ScrollView>

      <ConfirmModal
        visible={showLogoutConfirm}
        icon="log-out"
        tone="danger"
        title="Keluar dari VOIC?"
        message="Anda perlu masuk kembali untuk melanjutkan latihan."
        cancelLabel="Batal"
        confirmLabel="Keluar"
        isLoading={isLoggingOut}
        onCancel={() => setShowLogoutConfirm(false)}
        onConfirm={handleLogout}
      />
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      paddingHorizontal: 20,
      paddingBottom: 14,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerBadge: {
      backgroundColor: colors.tint,
      borderWidth: 1,
      borderColor: colors.tintBorder,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    headerLabel: { color: colors.accentCyan, fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
    content: { padding: 18 },

    identityCard: {
      borderRadius: 24,
      borderWidth: 1,
      borderColor: heroColors.cardBorder,
      padding: 20,
      marginBottom: 16,
    },
    profileRow: {
      flexDirection: 'row',
      alignItems: 'center',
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
    },
    avatarText: { color: heroColors.onPrimary, fontSize: 22, fontWeight: '800' },
    profileInfo: { flex: 1, minWidth: 0 },
    verifiedRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    name: { color: heroColors.textStrong, fontSize: 17, fontWeight: '800', flexShrink: 1 },
    verifiedBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: heroColors.successSoft,
      paddingHorizontal: 8,
      paddingVertical: 2.5,
      borderRadius: 999,
    },
    verifiedText: { color: heroColors.successText, fontSize: 10, fontWeight: '700' },
    email: { color: heroColors.textSecondary, fontSize: 13, marginTop: 4 },
    statsGrid: {
      flexDirection: 'row',
      gap: 12,
      marginTop: 18,
    },
    statBox: {
      flex: 1,
      backgroundColor: heroColors.fill,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: heroColors.border,
      padding: 14,
    },
    statIconWrap: {
      width: 28,
      height: 28,
      borderRadius: 8,
      backgroundColor: heroColors.hairline,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 8,
    },
    statValue: { color: heroColors.textStrong, fontSize: 22, fontWeight: '800' },
    statLabel: {
      color: heroColors.textMuted,
      fontSize: 9.5,
      fontWeight: '800',
      marginTop: 4,
      letterSpacing: 0.5,
    },

    settingCard: {
      padding: 16,
      borderRadius: 20,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 14,
    },
    settingHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
    },
    themeSegment: {
      flexDirection: 'row',
      gap: 6,
      marginTop: 14,
      padding: 4,
      borderRadius: 14,
      backgroundColor: colors.inset,
      borderWidth: 1,
      borderColor: colors.hairline,
    },
    themeOption: {
      flex: 1,
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    themeOptionActive: {
      backgroundColor: colors.card,
      borderColor: colors.tintBorder,
    },
    themeOptionText: { color: colors.textSecondary, fontSize: 12.5, fontWeight: '600' },
    themeOptionTextActive: { color: colors.textStrong, fontWeight: '800' },

    infoCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      padding: 16,
      borderRadius: 20,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    infoIconBox: {
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: colors.tint,
      alignItems: 'center',
      justifyContent: 'center',
    },
    noteCopy: { flex: 1 },
    noteTitle: { color: colors.textPrimary, fontSize: 13.5, fontWeight: '800' },
    noteText: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, marginTop: 4 },
    logoutButton: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      marginTop: 20,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      backgroundColor: colors.dangerSoft,
    },
    logoutText: { color: colors.dangerText, fontSize: 14, fontWeight: '800' },
  });
