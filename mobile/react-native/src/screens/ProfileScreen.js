import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync } from 'expo-audio';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import appConfig from '../../app.json';
import { useTheme } from '../constants/ThemeContext';
import { apiService } from '../services/apiService';
import { showAlert } from '../utils/dialog';
import VoicLogo from '../components/VoicLogo';
import ConfirmModal from '../components/ConfirmModal';
import ProfileCard from '../components/ProfileCard';
import ThemeSwitcher from '../components/ThemeSwitcher';
import SettingsList from '../components/SettingsList';

const APP_VERSION = appConfig?.expo?.version || '1.0.0';
const AUDIO_QUALITY_OPTIONS = ['Otomatis', 'Tinggi', 'Hemat Data'];

export default function ProfileScreen({ user, onLogout }) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const scrollRef = useRef(null);
  const settingsOffsetY = useRef(0);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(10)).current;

  const [profile, setProfile] = useState(user || {});
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // State pengaturan lokal
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [micPermissionGranted, setMicPermissionGranted] = useState(true);
  const [audioQualityIndex, setAudioQualityIndex] = useState(0);

  // State modal Edit Profil
  const [showEditModal, setShowEditModal] = useState(false);
  const [draftName, setDraftName] = useState('');

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 260,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 260,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim]);

  useEffect(() => {
    let isMounted = true;

    apiService
      .getCurrentUser()
      .then((response) => {
        if (isMounted && response.success && response.user) {
          setProfile(response.user);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) {
          setIsLoadingStats(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    if (Platform.OS === 'web') {
      return undefined;
    }

    getRecordingPermissionsAsync()
      .then((status) => {
        if (isMounted && status && typeof status.granted === 'boolean') {
          setMicPermissionGranted(status.granted);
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

  const handleScrollToSettings = () => {
    scrollRef.current?.scrollTo({
      y: Math.max(0, settingsOffsetY.current - 12),
      animated: true,
    });
  };

  const handleOpenEditProfile = () => {
    setDraftName(profile.name || '');
    setShowEditModal(true);
  };

  const handleSaveEditProfile = () => {
    const trimmed = draftName.trim();
    if (!trimmed) {
      showAlert('Nama tidak boleh kosong', 'Masukkan nama tampilan yang ingin digunakan.');
      return;
    }
    setProfile((prev) => ({ ...prev, name: trimmed }));
    setShowEditModal(false);
  };

  const handleMicPermissionPress = async () => {
    if (Platform.OS === 'web') {
      showAlert('Izin Mikrofon', 'Izin mikrofon dikelola langsung melalui pengaturan browser Anda.');
      return;
    }

    try {
      const result = await requestRecordingPermissionsAsync();
      if (result && typeof result.granted === 'boolean') {
        setMicPermissionGranted(result.granted);
        showAlert(
          'Izin Mikrofon',
          result.granted
            ? 'Mikrofon sudah diizinkan untuk sesi latihan suara.'
            : 'Izin mikrofon ditolak. Aktifkan melalui pengaturan perangkat.'
        );
      }
    } catch (error) {
      showAlert('Izin Mikrofon', 'Tidak dapat memeriksa status izin mikrofon saat ini.');
    }
  };

  const handleCycleAudioQuality = () => {
    setAudioQualityIndex((prev) => (prev + 1) % AUDIO_QUALITY_OPTIONS.length);
  };

  const settingsItems = [
    {
      key: 'notifications',
      icon: 'bell',
      label: 'Notifikasi',
      type: 'toggle',
      value: notificationsEnabled,
      onValueChange: setNotificationsEnabled,
    },
    {
      key: 'language',
      icon: 'globe',
      label: 'Bahasa',
      type: 'link',
      value: 'Indonesia',
      onPress: () =>
        showAlert('Bahasa Aplikasi', 'Saat ini antarmuka aplikasi VOIC menggunakan Bahasa Indonesia.'),
    },
    {
      key: 'mic-permission',
      icon: 'mic',
      label: 'Izin Mikrofon',
      type: 'link',
      value: micPermissionGranted ? 'Diizinkan' : 'Perlu Izin',
      statusTone: micPermissionGranted ? 'success' : 'warning',
      onPress: handleMicPermissionPress,
    },
    {
      key: 'audio-quality',
      icon: 'sliders',
      label: 'Kualitas Audio',
      type: 'link',
      value: AUDIO_QUALITY_OPTIONS[audioQualityIndex],
      onPress: handleCycleAudioQuality,
    },
  ];

  const helpItems = [
    {
      key: 'help-center',
      icon: 'help-circle',
      label: 'Pusat Bantuan',
      type: 'link',
      onPress: () =>
        showAlert(
          'Pusat Bantuan VOIC',
          'Butuh bantuan terkait simulasi atau akun? Hubungi tim dukungan VOIC melalui halaman bantuan resmi.'
        ),
    },
    {
      key: 'privacy-policy',
      icon: 'shield',
      label: 'Kebijakan Privasi',
      type: 'link',
      onPress: () =>
        showAlert(
          'Kebijakan Privasi',
          'Rekaman dan catatan latihan tersimpan aman di akunmu. Kamera diproses langsung di perangkat dan video tidak dikirim ke server.'
        ),
    },
    {
      key: 'terms',
      icon: 'file-text',
      label: 'Syarat & Ketentuan',
      type: 'link',
      onPress: () =>
        showAlert(
          'Syarat & Ketentuan',
          'Penggunaan layanan VOIC tunduk pada ketentuan layanan dan etika penggunaan platform latihan AI.'
        ),
    },
  ];

  const bottomPadding = Math.max(insets.bottom, 16) + 84;

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 8, 16) }]}>
        <View style={styles.headerLeft}>
          <View style={styles.logoWrap}>
            <VoicLogo width={88} height={25} wordmarkColor={colors.textStrong} />
          </View>
          <View style={styles.headerDivider} />
          <Text style={styles.headerTitle} numberOfLines={1}>
            Profil
          </Text>
        </View>

        <Pressable
          onPress={handleScrollToSettings}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Buka Pengaturan"
          style={({ pressed, hovered, focused }) => [
            styles.headerIconButton,
            hovered && styles.headerIconButtonHovered,
            pressed && styles.headerIconButtonPressed,
            focused && styles.headerIconButtonFocused,
          ]}
        >
          <Feather name="settings" size={20} color={colors.textPrimary} />
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding }]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={[
            styles.innerContent,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <ProfileCard
            profile={profile}
            isLoadingStats={isLoadingStats}
            onEditProfile={handleOpenEditProfile}
          />

          <ThemeSwitcher />

          <View
            onLayout={(event) => {
              settingsOffsetY.current = event.nativeEvent.layout.y;
            }}
          >
            <SettingsList title="Pengaturan" items={settingsItems} />
          </View>

          <SettingsList title="Bantuan & Tentang" items={helpItems} />

          <Pressable
            onPress={confirmLogout}
            disabled={isLoggingOut}
            accessibilityRole="button"
            accessibilityLabel="Keluar dari akun VOIC"
            style={({ pressed, hovered, focused }) => [
              styles.logoutButton,
              hovered && styles.logoutButtonHovered,
              pressed && styles.logoutButtonPressed,
              focused && styles.logoutButtonFocused,
            ]}
          >
            {isLoggingOut ? (
              <ActivityIndicator size="small" color={colors.dangerText} />
            ) : (
              <Feather name="log-out" size={18} color={colors.dangerText} />
            )}
            <Text style={styles.logoutText}>
              {isLoggingOut ? 'Mengakhiri sesi...' : 'Keluar'}
            </Text>
          </Pressable>

          <Text style={styles.versionText}>VOIC Mobile v{APP_VERSION}</Text>
        </Animated.View>
      </ScrollView>

      <ConfirmModal
        visible={showLogoutConfirm}
        icon="log-out"
        tone="danger"
        title="Keluar dari VOIC?"
        message="Kamu perlu masuk lagi untuk melanjutkan latihan."
        cancelLabel="Batal"
        confirmLabel="Keluar"
        isLoading={isLoggingOut}
        onCancel={() => setShowLogoutConfirm(false)}
        onConfirm={handleLogout}
      />

      <Modal
        visible={showEditModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEditModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit Profil</Text>
            <Text style={styles.modalSubtitle}>Perbarui nama tampilan akun VOIC kamu.</Text>

            <TextInput
              value={draftName}
              onChangeText={setDraftName}
              placeholder="Nama lengkap"
              placeholderTextColor={colors.textSecondary}
              style={styles.modalInput}
              autoFocus
              maxLength={60}
            />

            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setShowEditModal(false)}
                accessibilityRole="button"
                style={({ pressed, hovered }) => [
                  styles.modalCancelBtn,
                  (hovered || pressed) && styles.modalBtnActive,
                ]}
              >
                <Text style={styles.modalCancelText}>Batal</Text>
              </Pressable>
              <Pressable
                onPress={handleSaveEditProfile}
                accessibilityRole="button"
                style={({ pressed, hovered }) => [
                  styles.modalSaveBtn,
                  (hovered || pressed) && styles.modalSaveBtnActive,
                ]}
              >
                <Text style={styles.modalSaveText}>Simpan</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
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
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      flex: 1,
      minWidth: 0,
    },
    logoWrap: {
      flexShrink: 0,
      justifyContent: 'center',
    },
    headerDivider: {
      width: 1,
      height: 18,
      backgroundColor: colors.borderStrong,
    },
    headerTitle: {
      color: colors.textStrong,
      fontSize: 16,
      fontWeight: '700',
      letterSpacing: 0.1,
    },
    headerIconButton: {
      width: 44,
      height: 44,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.fill,
      borderWidth: 1,
      borderColor: colors.border,
      flexShrink: 0,
    },
    headerIconButtonHovered: {
      backgroundColor: colors.tint,
      borderColor: colors.tintBorder,
    },
    headerIconButtonPressed: {
      backgroundColor: colors.tint,
      transform: [{ scale: 0.96 }],
    },
    headerIconButtonFocused: {
      borderColor: colors.primaryLight,
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 16,
    },
    innerContent: {
      width: '100%',
      maxWidth: 480,
      alignSelf: 'center',
      gap: 16,
    },
    logoutButton: {
      minHeight: 52,
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      marginTop: 4,
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: colors.dangerBorder,
      backgroundColor: colors.dangerSoft,
    },
    logoutButtonHovered: {
      backgroundColor: 'rgba(239, 68, 68, 0.16)',
      borderColor: colors.danger,
    },
    logoutButtonPressed: {
      backgroundColor: 'rgba(239, 68, 68, 0.22)',
      transform: [{ scale: 0.99 }],
    },
    logoutButtonFocused: {
      borderColor: colors.dangerText,
    },
    logoutText: {
      color: colors.dangerText,
      fontSize: 15,
      fontWeight: '700',
    },
    versionText: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '500',
      textAlign: 'center',
      marginTop: 4,
      marginBottom: 8,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: colors.scrim,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 24,
    },
    modalCard: {
      width: '100%',
      maxWidth: 380,
      backgroundColor: colors.card,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      padding: 20,
    },
    modalTitle: {
      color: colors.textStrong,
      fontSize: 17,
      fontWeight: '800',
    },
    modalSubtitle: {
      color: colors.textSecondary,
      fontSize: 13,
      marginTop: 4,
      marginBottom: 14,
    },
    modalInput: {
      minHeight: 48,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      backgroundColor: colors.inset,
      paddingHorizontal: 14,
      color: colors.textPrimary,
      fontSize: 14,
      fontWeight: '600',
    },
    modalActions: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 18,
    },
    modalCancelBtn: {
      flex: 1,
      minHeight: 48,
      borderRadius: 14,
      backgroundColor: colors.inset,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalBtnActive: {
      opacity: 0.85,
    },
    modalCancelText: {
      color: colors.textSecondary,
      fontSize: 14,
      fontWeight: '700',
    },
    modalSaveBtn: {
      flex: 1,
      minHeight: 48,
      borderRadius: 14,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalSaveBtnActive: {
      backgroundColor: colors.primaryHover,
    },
    modalSaveText: {
      color: colors.onPrimary,
      fontSize: 14,
      fontWeight: '700',
    },
  });
