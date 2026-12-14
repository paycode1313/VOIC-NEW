import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { withAlpha } from '../constants/theme';
import { useTheme } from '../constants/ThemeContext';
import { API_BASE_URL } from '../constants/api';
import { apiService } from '../services/apiService';
import VoicLogo from '../components/VoicLogo';

export default function LoginScreen({ onLoginSuccess }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const switchMode = (registerMode) => {
    setError(null);
    setIsRegisterMode(registerMode);
    setPasswordConfirmation('');
  };

  const handleSubmit = async () => {
    if (!email.trim() || !password) {
      setError('Email dan kata sandi wajib diisi.');
      return;
    }

    if (isRegisterMode && password.length < 8) {
      setError('Kata sandi harus memiliki minimal 8 karakter.');
      return;
    }

    if (isRegisterMode && password !== passwordConfirmation) {
      setError('Konfirmasi kata sandi belum sama.');
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      if (isRegisterMode) {
        if (!name.trim()) {
          setError('Nama lengkap wajib diisi.');
          setIsLoading(false);
          return;
        }
        const res = await apiService.register(name.trim(), email.trim(), password);
        if (res.success && res.token) {
          onLoginSuccess(res.user);
        } else {
          setError(Object.values(res.errors || {}).flat()[0] || res.message || 'Pendaftaran gagal. Periksa kembali data Anda.');
        }
      } else {
        const res = await apiService.login(email.trim(), password);
        if (res.success && res.token) {
          onLoginSuccess(res.user);
        } else {
          setError(Object.values(res.errors || {}).flat()[0] || res.message || 'Login gagal. Periksa email dan kata sandi Anda.');
        }
      }
    } catch (err) {
      const detail = err?.message ? ` (${err.message})` : '';
      setError(`Gagal terhubung ke API Laravel (${API_BASE_URL})${detail}. Periksa koneksi jaringan.`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      {/* Ambient Radial Aura */}
      <View style={styles.ambientAuraTop} />
      <View style={styles.ambientAuraBottom} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.contentMax}>
          {/* Brand Header */}
          <View style={styles.headerSection}>
            <View style={styles.liveBadge}>
              <View style={styles.liveDot} />
              <Text style={styles.liveBadgeText}>AI VOICE & OPTICS COACH</Text>
            </View>

            <View style={styles.logoPedestal}>
              <VoicLogo width={148} height={42} wordmarkColor={colors.textStrong} />
            </View>

            <Text style={styles.heroTitle}>
              {isRegisterMode ? 'Buat Akun VOIC Baru' : 'Selamat Datang Kembali'}
            </Text>
            <Text style={styles.heroSubtitle}>
              {isRegisterMode
                ? 'Simpan riwayat rapor & pantau perkembangan band score Anda'
                : 'Masuk untuk melanjutkan latihan wawancara, sidang, & pitching'}
            </Text>
          </View>

          {/* Elevated Glass Auth Card */}
          <View style={styles.card}>
            {/* Segmented Mode Switcher */}
            <View style={styles.segmentedControl}>
              <TouchableOpacity
                accessibilityRole="tab"
                accessibilityState={{ selected: !isRegisterMode }}
                style={[styles.segmentTab, !isRegisterMode && styles.segmentTabActive]}
                onPress={() => switchMode(false)}
                activeOpacity={0.85}
              >
                <Text style={[styles.segmentTabText, !isRegisterMode && styles.segmentTabTextActive]}>
                  Masuk Akun
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="tab"
                accessibilityState={{ selected: isRegisterMode }}
                style={[styles.segmentTab, isRegisterMode && styles.segmentTabActive]}
                onPress={() => switchMode(true)}
                activeOpacity={0.85}
              >
                <Text style={[styles.segmentTabText, isRegisterMode && styles.segmentTabTextActive]}>
                  Daftar Baru
                </Text>
              </TouchableOpacity>
            </View>

            {error && (
              <View style={styles.errorBox}>
                <Feather name="alert-circle" size={16} color={colors.dangerText} style={{ marginRight: 8 }} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {/* Form Fields */}
            {isRegisterMode && (
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>NAMA LENGKAP</Text>
                <View
                  style={[
                    styles.inputWrapper,
                    focusedField === 'name' && styles.inputWrapperFocused,
                  ]}
                >
                  <Feather
                    name="user"
                    size={18}
                    color={focusedField === 'name' ? colors.accentCyan : colors.textSecondary}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Nama lengkap sesuai sertifikat"
                    placeholderTextColor={colors.textMuted}
                    value={name}
                    onChangeText={setName}
                    onFocus={() => setFocusedField('name')}
                    onBlur={() => setFocusedField(null)}
                    autoCapitalize="words"
                  />
                </View>
              </View>
            )}

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>ALAMAT EMAIL</Text>
              <View
                style={[
                  styles.inputWrapper,
                  focusedField === 'email' && styles.inputWrapperFocused,
                ]}
              >
                <Feather
                  name="mail"
                  size={18}
                  color={focusedField === 'email' ? colors.accentCyan : colors.textSecondary}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="nama@email.com"
                  placeholderTextColor={colors.textMuted}
                  value={email}
                  onChangeText={setEmail}
                  onFocus={() => setFocusedField('email')}
                  onBlur={() => setFocusedField(null)}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>KATA SANDI</Text>
              <View
                style={[
                  styles.inputWrapper,
                  focusedField === 'password' && styles.inputWrapperFocused,
                ]}
              >
                <Feather
                  name="lock"
                  size={18}
                  color={focusedField === 'password' ? colors.accentCyan : colors.textSecondary}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder={isRegisterMode ? 'Minimal 8 karakter' : 'Masukkan kata sandi'}
                  placeholderTextColor={colors.textMuted}
                  value={password}
                  onChangeText={setPassword}
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField(null)}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  onPress={() => setShowPassword((visible) => !visible)}
                  style={styles.passwordToggle}
                >
                  <Feather
                    name={showPassword ? 'eye-off' : 'eye'}
                    size={18}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {isRegisterMode && (
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>KONFIRMASI KATA SANDI</Text>
                <View
                  style={[
                    styles.inputWrapper,
                    focusedField === 'confirm' && styles.inputWrapperFocused,
                  ]}
                >
                  <Feather
                    name="shield"
                    size={18}
                    color={focusedField === 'confirm' ? colors.accentCyan : colors.textSecondary}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Ketik ulang kata sandi"
                    placeholderTextColor={colors.textMuted}
                    value={passwordConfirmation}
                    onChangeText={setPasswordConfirmation}
                    onFocus={() => setFocusedField('confirm')}
                    onBlur={() => setFocusedField(null)}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                  />
                </View>
              </View>
            )}

            {/* Primary CTA Button */}
            <TouchableOpacity
              style={styles.loginButton}
              onPress={handleSubmit}
              disabled={isLoading}
              activeOpacity={0.88}
            >
              <LinearGradient
                colors={colors.buttonGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.buttonGradient}
              >
                {isLoading ? (
                  <ActivityIndicator color={colors.onPrimary} />
                ) : (
                  <View style={styles.buttonInner}>
                    <Text style={styles.buttonText}>
                      {isRegisterMode ? 'Buat Akun Gratis' : 'Masuk ke Akun VOIC'}
                    </Text>
                    <Feather name="arrow-right" size={18} color={colors.onPrimary} />
                  </View>
                )}
              </LinearGradient>
            </TouchableOpacity>

            {/* Feature Pills */}
            <View style={styles.featurePillsRow}>
              <View style={styles.featurePill}>
                <Feather name="mic" size={12} color={colors.accentCyan} />
                <Text style={styles.featurePillText}>Wawancara HRD</Text>
              </View>
              <View style={styles.featurePill}>
                <Feather name="award" size={12} color={colors.accentCyan} />
                <Text style={styles.featurePillText}>Sidang Skripsi</Text>
              </View>
              <View style={styles.featurePill}>
                <Feather name="trending-up" size={12} color={colors.accentCyan} />
                <Text style={styles.featurePillText}>Pitching VC</Text>
              </View>
            </View>
          </View>

          {/* Trust & Footer */}
          <View style={styles.trustRow}>
            <Feather name="shield" size={13} color={colors.success} />
            <Text style={styles.trustText}>Enkripsi End-to-End · Privasi Suara & Kamera Terlindungi</Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const createStyles = (colors) => {
  const isLight = colors.mode === 'light';

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    ambientAuraTop: {
      position: 'absolute',
      top: -100,
      alignSelf: 'center',
      width: 340,
      height: 340,
      borderRadius: 170,
      backgroundColor: withAlpha('37, 99, 235', isLight ? 0.08 : 0.16),
    },
    ambientAuraBottom: {
      position: 'absolute',
      bottom: -80,
      right: -40,
      width: 260,
      height: 260,
      borderRadius: 130,
      backgroundColor: withAlpha('56, 189, 248', isLight ? 0.06 : 0.1),
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: 22,
      paddingVertical: 32,
    },
    contentMax: {
      width: '100%',
      maxWidth: 420,
      alignSelf: 'center',
    },
    headerSection: {
      alignItems: 'center',
      marginBottom: 24,
    },
    liveBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.tint,
      borderWidth: 1,
      borderColor: colors.tintBorder,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 5,
      marginBottom: 16,
    },
    liveDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: colors.success,
      marginRight: 7,
    },
    liveBadgeText: {
      color: colors.textAccent,
      fontSize: 10.5,
      fontWeight: '700',
      letterSpacing: 1,
    },
    logoPedestal: {
      marginBottom: 14,
    },
    heroTitle: {
      fontSize: 24,
      fontWeight: '800',
      color: colors.textStrong,
      textAlign: 'center',
      letterSpacing: -0.4,
    },
    heroSubtitle: {
      fontSize: 13.5,
      color: colors.textSecondary,
      textAlign: 'center',
      marginTop: 6,
      lineHeight: 19,
      paddingHorizontal: 12,
    },
    card: {
      backgroundColor: isLight ? colors.card : withAlpha('15, 28, 47', 0.88),
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 20,
      shadowColor: colors.shadowColor,
      shadowOffset: { width: 0, height: isLight ? 10 : 16 },
      shadowOpacity: isLight ? 0.08 : 0.45,
      shadowRadius: isLight ? 20 : 28,
      elevation: isLight ? 4 : 10,
    },
    segmentedControl: {
      flexDirection: 'row',
      backgroundColor: colors.inset,
      borderRadius: 14,
      padding: 4,
      marginBottom: 20,
      borderWidth: 1,
      borderColor: colors.hairline,
    },
    segmentTab: {
      flex: 1,
      paddingVertical: 10,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    segmentTabActive: {
      backgroundColor: isLight ? colors.card : colors.cardSubtle,
      borderWidth: 1,
      borderColor: isLight ? colors.border : colors.tintBorder,
    },
    segmentTabText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textMuted,
    },
    segmentTabTextActive: {
      color: colors.textStrong,
    },
    errorBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.dangerSoft,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      borderRadius: 12,
      padding: 12,
      marginBottom: 16,
    },
    errorText: {
      color: colors.dangerText,
      fontSize: 13,
      flex: 1,
    },
    fieldGroup: {
      marginBottom: 14,
    },
    fieldLabel: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textSecondary,
      letterSpacing: 0.8,
      marginBottom: 6,
      marginLeft: 2,
    },
    inputWrapper: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.inset,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      paddingHorizontal: 14,
    },
    inputWrapperFocused: {
      borderColor: colors.primaryLight,
      backgroundColor: colors.surface,
    },
    inputIcon: {
      marginRight: 10,
    },
    input: {
      flex: 1,
      height: 50,
      color: colors.textStrong,
      fontSize: 15,
    },
    passwordToggle: {
      padding: 10,
      marginRight: -8,
    },
    loginButton: {
      marginTop: 8,
      borderRadius: 14,
      overflow: 'hidden',
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: isLight ? 0.3 : 0.45,
      shadowRadius: 16,
      elevation: 8,
    },
    buttonGradient: {
      height: 52,
      justifyContent: 'center',
      alignItems: 'center',
    },
    buttonInner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    buttonText: {
      color: colors.onPrimary,
      fontSize: 15,
      fontWeight: '700',
      letterSpacing: 0.3,
      marginRight: 6,
    },
    featurePillsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 18,
      paddingTop: 16,
      borderTopWidth: 1,
      borderTopColor: colors.hairline,
    },
    featurePill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.fill,
      paddingHorizontal: 9,
      paddingVertical: 6,
      borderRadius: 8,
    },
    featurePillText: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '600',
      marginLeft: 5,
    },
    trustRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 18,
    },
    trustText: {
      color: colors.textMuted,
      fontSize: 11.5,
      fontWeight: '500',
      marginLeft: 6,
    },
  });
};
