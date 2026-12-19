import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  KeyboardAvoidingView,
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  UIManager,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { withAlpha } from '../constants/theme';
import { useTheme } from '../constants/ThemeContext';
import { API_BASE_URL } from '../constants/api';
import { apiService } from '../services/apiService';
import { userErrorMessage } from '../utils/errorMessage';
import VoicLogo from '../components/VoicLogo';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// Hanya menangkap salah ketik; aturan sebenarnya diperiksa server.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SPACE = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
};

const RADIUS = {
  pill: 999,
  chip: 10,
  tab: 10,
  tabTrack: 14,
  input: 14,
  button: 14,
  card: 24,
};

const getLoginTokens = (colors) => {
  const isLight = colors.mode === 'light';

  return {
    isLight,
    bg: colors.background,
    surface: isLight ? '#FFFFFF' : 'rgba(15, 28, 47, 0.9)',
    surfaceElevated: isLight ? '#F8FAFC' : '#162742',
    inset: isLight ? '#F1F5F9' : '#09111E',
    insetFocus: isLight ? '#FFFFFF' : '#0C1729',
    border: isLight ? 'rgba(15, 23, 42, 0.12)' : 'rgba(148, 163, 184, 0.16)',
    borderSubtle: isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.1)',
    borderFocus: isLight ? '#2563EB' : 'rgba(59, 130, 246, 0.72)',
    hairline: isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.12)',
    primary: colors.primary,
    primaryHover: isLight ? '#1D4ED8' : '#3B82F6',
    primaryEnd: '#1D4ED8',
    onPrimary: colors.onPrimary,
    accentCyan: colors.accentCyan,
    text: isLight ? '#0F172A' : '#E2E8F0',
    textStrong: isLight ? '#0F172A' : '#F8FAFC',
    muted: isLight ? '#475569' : '#94A3B8',
    placeholder: isLight ? 'rgba(71, 85, 105, 0.65)' : 'rgba(148, 163, 184, 0.56)',
    icon: isLight ? '#64748B' : '#94A3B8',
    iconFocus: isLight ? '#2563EB' : '#60A5FA',
    tabActiveBg: isLight ? '#FFFFFF' : '#172B49',
    tabActiveBorder: isLight ? 'rgba(37, 99, 235, 0.25)' : 'rgba(59, 130, 246, 0.42)',
    tabHoverBg: isLight ? 'rgba(15, 23, 42, 0.04)' : 'rgba(148, 163, 184, 0.08)',
    chipBg: isLight ? '#F8FAFC' : 'rgba(148, 163, 184, 0.06)',
    chipBorder: isLight ? 'rgba(15, 23, 42, 0.09)' : 'rgba(148, 163, 184, 0.12)',
    chipText: isLight ? '#334155' : '#CBD5E1',
    focusOutline: isLight ? '#2563EB' : '#93C5FD',
    tint: colors.tint,
    tintBorder: colors.tintBorder,
    textAccent: colors.textAccent,
    success: colors.success,
    dangerSoft: colors.dangerSoft,
    dangerBorder: colors.dangerBorder,
    dangerText: colors.dangerText,
    shadowColor: colors.shadowColor,
    auraTop: withAlpha('37, 99, 235', isLight ? 0.1 : 0.22),
    auraBottom: withAlpha('56, 189, 248', isLight ? 0.07 : 0.12),
    shadowCardCss: isLight
      ? '0 16px 36px rgba(15, 23, 42, 0.08)'
      : '0 20px 44px rgba(2, 6, 23, 0.55), 0 1px 0 rgba(255, 255, 255, 0.04) inset',
    shadowCtaCss: isLight
      ? '0 6px 16px rgba(37, 99, 235, 0.22)'
      : '0 6px 18px rgba(37, 99, 235, 0.24)',
    shadowCtaHoverCss: isLight
      ? '0 10px 22px rgba(37, 99, 235, 0.3)'
      : '0 10px 24px rgba(37, 99, 235, 0.34)',
    shadowFocusCss: isLight
      ? '0 0 0 3px rgba(37, 99, 235, 0.16)'
      : '0 0 0 3px rgba(59, 130, 246, 0.2)',
  };
};

const buildWebStylesheet = (tokens) => `
  #voic-login-root {
    --bg: ${tokens.bg};
    --surface: ${tokens.surface};
    --surface-elevated: ${tokens.surfaceElevated};
    --inset: ${tokens.inset};
    --inset-focus: ${tokens.insetFocus};
    --border: ${tokens.border};
    --border-subtle: ${tokens.borderSubtle};
    --border-focus: ${tokens.borderFocus};
    --primary: ${tokens.primary};
    --primary-hover: ${tokens.primaryHover};
    --primary-end: ${tokens.primaryEnd};
    --text: ${tokens.text};
    --text-strong: ${tokens.textStrong};
    --muted: ${tokens.muted};
    --placeholder: ${tokens.placeholder};
    --icon: ${tokens.icon};
    --icon-focus: ${tokens.iconFocus};
    --tab-active-bg: ${tokens.tabActiveBg};
    --tab-active-border: ${tokens.tabActiveBorder};
    --focus-outline: ${tokens.focusOutline};
    --radius-card: ${RADIUS.card}px;
    --radius-input: ${RADIUS.input}px;
    --radius-button: ${RADIUS.button}px;
    --radius-tab-track: ${RADIUS.tabTrack}px;
    --radius-tab: ${RADIUS.tab}px;
    --radius-chip: ${RADIUS.chip}px;
    --radius-pill: ${RADIUS.pill}px;
    --space-1: ${SPACE[1]}px;
    --space-2: ${SPACE[2]}px;
    --space-3: ${SPACE[3]}px;
    --space-4: ${SPACE[4]}px;
    --space-5: ${SPACE[5]}px;
    --space-6: ${SPACE[6]}px;
    --space-8: ${SPACE[8]}px;
    --space-10: ${SPACE[10]}px;
    --shadow-card: ${tokens.shadowCardCss};
    --shadow-cta: ${tokens.shadowCtaCss};
    --shadow-cta-hover: ${tokens.shadowCtaHoverCss};
    --shadow-focus: ${tokens.shadowFocusCss};
    color-scheme: ${tokens.isLight ? 'light' : 'dark'};
    background-color: var(--bg);
    overflow-x: hidden;
  }

  #voic-login-scroll > div {
    min-height: 100%;
  }

  #voic-login-root [data-voic-content-max="true"] {
    margin-top: auto;
    margin-bottom: auto;
  }

  #voic-login-root [data-voic-aura="top"] {
    background: radial-gradient(circle, ${tokens.auraTop} 0%, rgba(37, 99, 235, 0) 70%);
    filter: blur(48px);
  }

  #voic-login-root [data-voic-aura="bottom"] {
    background: radial-gradient(circle, ${tokens.auraBottom} 0%, rgba(56, 189, 248, 0) 72%);
    filter: blur(52px);
  }

  #voic-login-root [data-voic-card="true"] {
    background-color: var(--surface);
    border-color: var(--border);
    border-radius: var(--radius-card);
    box-shadow: var(--shadow-card);
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
  }

  #voic-login-root .voic-login-form {
    display: flex;
    flex-direction: column;
    width: 100%;
  }

  #voic-login-root .voic-field-label {
    display: block;
    font-size: 11px;
    font-weight: 700;
    line-height: 16px;
    letter-spacing: 0.9px;
    text-transform: uppercase;
    color: var(--muted);
    margin-bottom: var(--space-2);
    margin-left: 2px;
    cursor: pointer;
    user-select: none;
  }

  #voic-login-root [data-voic-input-wrap="true"] {
    background-color: var(--inset);
    border-color: var(--border);
    border-radius: var(--radius-input);
    transition: border-color 180ms ease, box-shadow 180ms ease, background-color 180ms ease;
  }

  #voic-login-root [data-voic-input-wrap="true"][data-voic-focused="true"] {
    background-color: var(--inset-focus);
    border-color: var(--border-focus);
    box-shadow: var(--shadow-focus);
  }

  #voic-login-root input {
    color-scheme: ${tokens.isLight ? 'light' : 'dark'};
    background-color: transparent !important;
    border: 0 !important;
    outline: none !important;
    box-shadow: none !important;
    color: var(--text);
    caret-color: var(--text);
    width: 100%;
  }

  #voic-login-root input::placeholder {
    color: var(--placeholder);
    opacity: 1;
  }

  #voic-login-root input:-webkit-autofill,
  #voic-login-root input:-webkit-autofill:hover,
  #voic-login-root input:-webkit-autofill:focus,
  #voic-login-root input:-webkit-autofill:active {
    -webkit-box-shadow: 0 0 0 1000px var(--inset) inset !important;
    box-shadow: 0 0 0 1000px var(--inset) inset !important;
    -webkit-text-fill-color: var(--text) !important;
    caret-color: var(--text) !important;
    border-radius: 0 !important;
    transition: background-color 9999s ease-in-out 0s, color 9999s ease-in-out 0s !important;
  }

  #voic-login-root [data-voic-focused="true"] input:-webkit-autofill,
  #voic-login-root [data-voic-focused="true"] input:-webkit-autofill:hover,
  #voic-login-root [data-voic-focused="true"] input:-webkit-autofill:focus {
    -webkit-box-shadow: 0 0 0 1000px var(--inset-focus) inset !important;
    box-shadow: 0 0 0 1000px var(--inset-focus) inset !important;
  }

  #voic-login-root [data-voic-eye-btn="true"] {
    cursor: pointer;
    transition: background-color 160ms ease, color 160ms ease;
  }

  #voic-login-root [data-voic-eye-btn="true"]:focus-visible,
  #voic-login-root [data-voic-tab="true"]:focus-visible {
    outline: 2px solid var(--focus-outline);
    outline-offset: 2px;
  }

  #voic-login-root [data-voic-tab="true"] {
    cursor: pointer;
    transition: background-color 200ms ease, border-color 200ms ease, color 200ms ease, box-shadow 200ms ease;
  }

  #voic-login-root [data-voic-cta="true"] {
    border-radius: var(--radius-button);
    box-shadow: var(--shadow-cta);
    cursor: pointer;
    transition: transform 180ms ease, filter 180ms ease, box-shadow 180ms ease, opacity 180ms ease;
  }

  #voic-login-root [data-voic-cta="true"]:not([data-voic-cta-disabled="true"]):hover {
    transform: translateY(-1px);
    filter: brightness(1.07);
    box-shadow: var(--shadow-cta-hover);
  }

  #voic-login-root [data-voic-cta="true"]:not([data-voic-cta-disabled="true"]):active {
    transform: translateY(1px) scale(0.99);
    filter: brightness(0.97);
  }

  #voic-login-root [data-voic-cta="true"]:focus-visible {
    outline: 2px solid var(--focus-outline);
    outline-offset: 2px;
  }

  #voic-login-root [data-voic-cta="true"][data-voic-cta-disabled="true"] {
    opacity: 0.6;
    cursor: not-allowed;
  }

  #voic-login-root [data-voic-cta-arrow="true"] {
    transition: transform 180ms ease;
  }

  #voic-login-root [data-voic-cta="true"]:not([data-voic-cta-disabled="true"]):hover [data-voic-cta-arrow="true"] {
    transform: translateX(3px);
  }

  @media (prefers-reduced-motion: reduce) {
    #voic-login-root *,
    #voic-login-root *::before,
    #voic-login-root *::after {
      transition-duration: 0.01ms !important;
      animation-duration: 0.01ms !important;
      transform: none !important;
    }
  }
`;

function AuthField({
  inputId,
  labelId,
  label,
  icon,
  isFocused,
  tokens,
  styles,
  inputRef,
  rightAccessory = null,
  inputProps,
}) {
  return (
    <View style={styles.fieldGroup}>
      {Platform.OS === 'web' ? (
        <label htmlFor={inputId} id={labelId} className="voic-field-label">
          {label}
        </label>
      ) : (
        <Text
          nativeID={labelId}
          style={styles.fieldLabel}
          onPress={() => inputRef?.current?.focus()}
        >
          {label}
        </Text>
      )}

      <View
        dataSet={{
          voicInputWrap: 'true',
          voicFocused: isFocused ? 'true' : 'false',
        }}
        style={[
          styles.inputWrapper,
          rightAccessory && styles.inputWrapperWithAccessory,
          isFocused && styles.inputWrapperFocused,
        ]}
      >
        <View style={styles.inputIconWrap}>
          <Feather
            name={icon}
            size={18}
            color={isFocused ? tokens.iconFocus : tokens.icon}
          />
        </View>
        <TextInput
          ref={inputRef}
          nativeID={inputId}
          aria-labelledby={labelId}
          accessibilityLabel={label}
          placeholderTextColor={tokens.placeholder}
          underlineColorAndroid="transparent"
          style={styles.input}
          {...inputProps}
        />
        {rightAccessory}
      </View>
    </View>
  );
}

export default function LoginScreen({ onLoginSuccess }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: viewportWidth } = useWindowDimensions();
  const tokens = useMemo(() => getLoginTokens(colors), [colors]);
  const styles = useMemo(() => createStyles(tokens, viewportWidth), [tokens, viewportWidth]);

  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [reduceMotion, setReduceMotion] = useState(false);

  const nameInputRef = useRef(null);
  const emailInputRef = useRef(null);
  const passwordInputRef = useRef(null);
  const confirmInputRef = useRef(null);

  useEffect(() => {
    let isMounted = true;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (isMounted) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (enabled) => {
      setReduceMotion(Boolean(enabled));
    });

    let mediaQuery;
    let handleMediaChange;
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.matchMedia) {
      mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (mediaQuery.matches) setReduceMotion(true);
      handleMediaChange = (event) => setReduceMotion(event.matches);
      mediaQuery.addEventListener?.('change', handleMediaChange);
    }

    return () => {
      isMounted = false;
      sub?.remove?.();
      mediaQuery?.removeEventListener?.('change', handleMediaChange);
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      return undefined;
    }

    const styleId = 'voic-login-web-styles';
    let styleEl = document.getElementById(styleId);
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = buildWebStylesheet(tokens);

    return () => {
      const existing = document.getElementById(styleId);
      if (existing && existing.parentNode) {
        existing.parentNode.removeChild(existing);
      }
    };
  }, [tokens]);

  const switchMode = (registerMode) => {
    if (registerMode === isRegisterMode) return;
    if (!reduceMotion && Platform.OS !== 'web') {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
    setError(null);
    setIsRegisterMode(registerMode);
    setPasswordConfirmation('');
  };

  // Kolom pertama yang bermasalah, dari atas ke bawah sesuai urutan di layar.
  const findFormProblem = () => {
    if (isRegisterMode && !name.trim()) {
      return { message: 'Nama lengkap wajib diisi.', inputRef: nameInputRef };
    }
    if (!email.trim()) {
      return { message: 'Alamat email wajib diisi.', inputRef: emailInputRef };
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      return { message: 'Format email belum benar. Contoh: nama@email.com', inputRef: emailInputRef };
    }
    if (!password) {
      return { message: 'Kata sandi wajib diisi.', inputRef: passwordInputRef };
    }
    if (isRegisterMode && password.length < 8) {
      return { message: 'Kata sandi harus memiliki minimal 8 karakter.', inputRef: passwordInputRef };
    }
    if (isRegisterMode && password !== passwordConfirmation) {
      return { message: 'Konfirmasi kata sandi belum sama.', inputRef: confirmInputRef };
    }
    return null;
  };

  const handleSubmit = async () => {
    if (isLoading) return;

    const problem = findFormProblem();
    if (problem) {
      setError(problem.message);
      problem.inputRef.current?.focus();
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      if (isRegisterMode) {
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
      setError(userErrorMessage(err, `${isRegisterMode ? 'Daftar' : 'Masuk'} gagal (${API_BASE_URL})`));
    } finally {
      setIsLoading(false);
    }
  };

  const scrollPaddingStyle = {
    paddingTop: Math.max(SPACE[8], insets.top + SPACE[4]),
    paddingBottom: Math.max(SPACE[10], insets.bottom + SPACE[6]),
  };

  const renderPasswordToggle = (field) => (
    <Pressable
      dataSet={{ voicEyeBtn: 'true' }}
      accessibilityRole="button"
      accessibilityLabel={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
      onPress={() => setShowPassword((visible) => !visible)}
      hitSlop={4}
      style={({ hovered, pressed }) => [
        styles.passwordToggle,
        hovered && styles.passwordToggleHover,
        pressed && styles.passwordTogglePressed,
      ]}
    >
      {({ hovered }) => (
        <Feather
          name={showPassword ? 'eye-off' : 'eye'}
          size={18}
          color={
            hovered || focusedField === field || showPassword
              ? tokens.text
              : tokens.icon
          }
        />
      )}
    </Pressable>
  );

  const formFieldsAndSubmit = (
    <>
      {isRegisterMode && (
        <AuthField
          inputId="login-name"
          labelId="login-name-label"
          label="NAMA LENGKAP"
          icon="user"
          isFocused={focusedField === 'name'}
          tokens={tokens}
          styles={styles}
          inputRef={nameInputRef}
          inputProps={{
            placeholder: 'Nama lengkap sesuai sertifikat',
            value: name,
            onChangeText: setName,
            onFocus: () => setFocusedField('name'),
            onBlur: () => setFocusedField(null),
            autoCapitalize: 'words',
            autoComplete: 'name',
            inputMode: 'text',
            returnKeyType: 'next',
            onSubmitEditing: () => emailInputRef.current?.focus(),
          }}
        />
      )}

      <AuthField
        inputId="login-email"
        labelId="login-email-label"
        label="ALAMAT EMAIL"
        icon="mail"
        isFocused={focusedField === 'email'}
        tokens={tokens}
        styles={styles}
        inputRef={emailInputRef}
        inputProps={{
          placeholder: 'nama@email.com',
          value: email,
          onChangeText: setEmail,
          onFocus: () => setFocusedField('email'),
          onBlur: () => setFocusedField(null),
          keyboardType: 'email-address',
          inputMode: 'email',
          autoCapitalize: 'none',
          autoCorrect: false,
          autoComplete: 'email',
          returnKeyType: 'next',
          onSubmitEditing: () => passwordInputRef.current?.focus(),
        }}
      />

      <AuthField
        inputId="login-password"
        labelId="login-password-label"
        label="KATA SANDI"
        icon="lock"
        isFocused={focusedField === 'password'}
        tokens={tokens}
        styles={styles}
        inputRef={passwordInputRef}
        inputProps={{
          placeholder: isRegisterMode ? 'Minimal 8 karakter' : 'Masukkan kata sandi',
          value: password,
          onChangeText: setPassword,
          onFocus: () => setFocusedField('password'),
          onBlur: () => setFocusedField(null),
          secureTextEntry: !showPassword,
          autoCapitalize: 'none',
          autoCorrect: false,
          autoComplete: isRegisterMode ? 'new-password' : 'current-password',
          returnKeyType: isRegisterMode ? 'next' : 'go',
          onSubmitEditing: () => {
            if (isRegisterMode) {
              confirmInputRef.current?.focus();
            } else {
              handleSubmit();
            }
          },
        }}
        rightAccessory={renderPasswordToggle('password')}
      />

      {isRegisterMode && (
        <AuthField
          inputId="login-password-confirm"
          labelId="login-password-confirm-label"
          label="KONFIRMASI KATA SANDI"
          icon="shield"
          isFocused={focusedField === 'confirm'}
          tokens={tokens}
          styles={styles}
          inputRef={confirmInputRef}
          inputProps={{
            placeholder: 'Ketik ulang kata sandi',
            value: passwordConfirmation,
            onChangeText: setPasswordConfirmation,
            onFocus: () => setFocusedField('confirm'),
            onBlur: () => setFocusedField(null),
            secureTextEntry: !showPassword,
            autoCapitalize: 'none',
            autoCorrect: false,
            autoComplete: 'new-password',
            returnKeyType: 'go',
            onSubmitEditing: handleSubmit,
          }}
          rightAccessory={renderPasswordToggle('confirm')}
        />
      )}

      {/* Primary CTA Button */}
      <Pressable
        dataSet={{
          voicCta: 'true',
          voicCtaDisabled: isLoading ? 'true' : 'false',
        }}
        accessibilityRole="button"
        accessibilityState={{ disabled: isLoading, busy: isLoading }}
        onPress={handleSubmit}
        disabled={isLoading}
        style={({ pressed }) => [
          styles.loginButton,
          isLoading && styles.loginButtonDisabled,
          pressed && !isLoading && !reduceMotion && styles.loginButtonPressed,
        ]}
      >
        {({ hovered }) => (
          <LinearGradient
            colors={[tokens.primary, tokens.primaryEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.buttonGradient}
          >
            {isLoading ? (
              <ActivityIndicator color={tokens.onPrimary} size="small" />
            ) : (
              <View style={styles.buttonInner}>
                <Text style={styles.buttonText}>
                  {isRegisterMode ? 'Buat Akun Gratis' : 'Masuk ke Akun VOIC'}
                </Text>
                <View
                  dataSet={{ voicCtaArrow: 'true' }}
                  style={
                    hovered && !reduceMotion
                      ? styles.buttonArrowHover
                      : undefined
                  }
                >
                  <Feather name="arrow-right" size={18} color={tokens.onPrimary} />
                </View>
              </View>
            )}
          </LinearGradient>
        )}
      </Pressable>
    </>
  );

  return (
    <KeyboardAvoidingView
      nativeID="voic-login-root"
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      {/* Ambient Radial Aura */}
      <View
        pointerEvents="none"
        dataSet={{ voicAura: 'top' }}
        style={styles.ambientAuraTop}
      />
      <View
        pointerEvents="none"
        dataSet={{ voicAura: 'bottom' }}
        style={styles.ambientAuraBottom}
      />

      <ScrollView
        nativeID="voic-login-scroll"
        contentContainerStyle={[styles.scrollContent, scrollPaddingStyle]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View
          dataSet={{ voicContentMax: 'true' }}
          style={styles.contentMax}
        >
          {/* Brand Header */}
          <View style={styles.headerSection}>
            <View style={styles.liveBadge}>
              <View style={styles.liveDot} />
              <Text style={styles.liveBadgeText}>TELEPON LATIHAN</Text>
            </View>

            <View style={styles.logoPedestal}>
              <VoicLogo width={148} height={42} wordmarkColor={tokens.textStrong} />
            </View>

            <Text style={styles.heroTitle}>
              {isRegisterMode ? 'Buat Akun VOIC Baru' : 'Selamat Datang Kembali'}
            </Text>
            <Text style={styles.heroSubtitle} numberOfLines={2}>
              {isRegisterMode
                ? 'Simpan catatan teleponmu dan lihat lagi kapan aja'
                : 'Masuk buat lanjut ngobrol sama HR, dosen penguji, atau investor'}
            </Text>
          </View>

          {/* Elevated Glass Auth Card */}
          <View
            dataSet={{ voicCard: 'true' }}
            style={styles.card}
          >
            {/* Segmented Mode Switcher */}
            <View style={styles.segmentedControl} accessibilityRole="tablist">
              <Pressable
                dataSet={{
                  voicTab: 'true',
                  voicTabActive: !isRegisterMode ? 'true' : 'false',
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: !isRegisterMode }}
                onPress={() => switchMode(false)}
                style={({ hovered }) => [
                  styles.segmentTab,
                  !isRegisterMode && styles.segmentTabActive,
                  hovered && isRegisterMode && styles.segmentTabHover,
                ]}
              >
                <Text style={[styles.segmentTabText, !isRegisterMode && styles.segmentTabTextActive]}>
                  Masuk Akun
                </Text>
              </Pressable>
              <Pressable
                dataSet={{
                  voicTab: 'true',
                  voicTabActive: isRegisterMode ? 'true' : 'false',
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: isRegisterMode }}
                onPress={() => switchMode(true)}
                style={({ hovered }) => [
                  styles.segmentTab,
                  isRegisterMode && styles.segmentTabActive,
                  hovered && !isRegisterMode && styles.segmentTabHover,
                ]}
              >
                <Text style={[styles.segmentTabText, isRegisterMode && styles.segmentTabTextActive]}>
                  Daftar Baru
                </Text>
              </Pressable>
            </View>

            {error && (
              <View style={styles.errorBox} accessibilityRole="alert">
                <Feather
                  name="alert-circle"
                  size={16}
                  color={tokens.dangerText}
                  style={styles.errorIcon}
                />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {/* Form Fields */}
            {Platform.OS === 'web' ? (
              <form
                className="voic-login-form"
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  handleSubmit();
                }}
              >
                {formFieldsAndSubmit}
                <button
                  type="submit"
                  tabIndex={-1}
                  aria-hidden="true"
                  style={{ display: 'none' }}
                />
              </form>
            ) : (
              formFieldsAndSubmit
            )}

            {/* Feature Pills */}
            <View style={styles.featurePillsRow}>
              <View style={styles.featurePill}>
                <Feather name="mic" size={12} color={tokens.accentCyan} />
                <Text style={styles.featurePillText}>Wawancara HRD</Text>
              </View>
              <View style={styles.featurePill}>
                <Feather name="award" size={12} color={tokens.accentCyan} />
                <Text style={styles.featurePillText}>Sidang Skripsi</Text>
              </View>
              <View style={styles.featurePill}>
                <Feather name="trending-up" size={12} color={tokens.accentCyan} />
                <Text style={styles.featurePillText}>Pitching VC</Text>
              </View>
            </View>
          </View>

          {/* Trust & Footer */}
          <View style={styles.trustRow}>
            <Feather name="shield" size={13} color={tokens.success} />
            <Text style={styles.trustText}>Enkripsi End-to-End · Privasi Suara & Kamera Terlindungi</Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const createStyles = (tokens, viewportWidth) => {
  const isCompact = viewportWidth < 360;
  const horizontalPad = isCompact ? SPACE[4] : SPACE[5];
  const cardPadding = isCompact ? SPACE[4] : SPACE[6];

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tokens.bg,
    },
    ambientAuraTop: {
      position: 'absolute',
      top: 12,
      alignSelf: 'center',
      width: 320,
      height: 220,
      borderRadius: 160,
      backgroundColor: Platform.OS === 'web' ? 'transparent' : tokens.auraTop,
    },
    ambientAuraBottom: {
      position: 'absolute',
      bottom: -40,
      right: -40,
      width: 260,
      height: 260,
      borderRadius: 130,
      backgroundColor: Platform.OS === 'web' ? 'transparent' : tokens.auraBottom,
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: Platform.OS === 'web' ? 'flex-start' : 'center',
      paddingHorizontal: horizontalPad,
    },
    contentMax: {
      width: '100%',
      maxWidth: 420,
      alignSelf: 'center',
    },
    headerSection: {
      alignItems: 'center',
      marginBottom: SPACE[6],
    },
    liveBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: tokens.tint,
      borderWidth: 1,
      borderColor: tokens.tintBorder,
      borderRadius: RADIUS.pill,
      paddingHorizontal: SPACE[3],
      paddingVertical: 6,
      marginBottom: SPACE[4],
    },
    liveDot: {
      width: 7,
      height: 7,
      borderRadius: RADIUS.pill,
      backgroundColor: tokens.success,
      marginRight: SPACE[2],
    },
    liveBadgeText: {
      color: tokens.textAccent,
      fontSize: 10.5,
      fontWeight: '700',
      letterSpacing: 1,
    },
    logoPedestal: {
      marginBottom: SPACE[4],
    },
    heroTitle: {
      fontSize: isCompact ? 22 : 24,
      lineHeight: isCompact ? 28 : 32,
      fontWeight: '800',
      color: tokens.textStrong,
      textAlign: 'center',
      letterSpacing: -0.4,
    },
    heroSubtitle: {
      fontSize: 13.5,
      lineHeight: 20,
      color: tokens.muted,
      textAlign: 'center',
      marginTop: SPACE[2],
      maxWidth: 328,
      paddingHorizontal: SPACE[2],
    },
    card: {
      backgroundColor: tokens.surface,
      borderRadius: RADIUS.card,
      borderWidth: 1,
      borderColor: tokens.border,
      padding: cardPadding,
      shadowColor: tokens.shadowColor,
      shadowOffset: { width: 0, height: tokens.isLight ? 10 : 18 },
      shadowOpacity: tokens.isLight ? 0.08 : 0.42,
      shadowRadius: tokens.isLight ? 22 : 32,
      elevation: tokens.isLight ? 4 : 10,
    },
    segmentedControl: {
      flexDirection: 'row',
      backgroundColor: tokens.inset,
      borderRadius: RADIUS.tabTrack,
      padding: SPACE[1],
      marginBottom: SPACE[5],
      borderWidth: 1,
      borderColor: tokens.borderSubtle,
      gap: SPACE[1],
    },
    segmentTab: {
      flex: 1,
      minHeight: 40,
      paddingVertical: 10,
      paddingHorizontal: SPACE[3],
      borderRadius: RADIUS.tab,
      borderWidth: 1,
      borderColor: 'transparent',
      alignItems: 'center',
      justifyContent: 'center',
    },
    segmentTabActive: {
      backgroundColor: tokens.tabActiveBg,
      borderColor: tokens.tabActiveBorder,
    },
    segmentTabHover: {
      backgroundColor: tokens.tabHoverBg,
    },
    segmentTabText: {
      fontSize: 13,
      fontWeight: '700',
      color: tokens.muted,
    },
    segmentTabTextActive: {
      color: tokens.textStrong,
    },
    errorBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: tokens.dangerSoft,
      borderWidth: 1,
      borderColor: tokens.dangerBorder,
      borderRadius: 12,
      padding: SPACE[3],
      marginBottom: SPACE[4],
    },
    errorIcon: {
      marginRight: SPACE[2],
    },
    errorText: {
      color: tokens.dangerText,
      fontSize: 13,
      lineHeight: 18,
      flex: 1,
    },
    fieldGroup: {
      marginBottom: SPACE[4],
    },
    fieldLabel: {
      fontSize: 11,
      lineHeight: 16,
      fontWeight: '700',
      color: tokens.muted,
      letterSpacing: 0.9,
      marginBottom: SPACE[2],
      marginLeft: 2,
    },
    inputWrapper: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 54,
      backgroundColor: tokens.inset,
      borderWidth: 1,
      borderColor: tokens.border,
      borderRadius: RADIUS.input,
      paddingLeft: SPACE[4],
      paddingRight: SPACE[4],
      overflow: 'hidden',
    },
    inputWrapperWithAccessory: {
      paddingRight: SPACE[2],
    },
    inputWrapperFocused: {
      borderColor: tokens.borderFocus,
      backgroundColor: tokens.insetFocus,
    },
    inputIconWrap: {
      width: 20,
      height: 20,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: SPACE[3],
    },
    input: {
      flex: 1,
      height: '100%',
      backgroundColor: 'transparent',
      color: tokens.text,
      fontSize: 15,
      paddingVertical: 0,
    },
    passwordToggle: {
      width: 40,
      height: 40,
      minWidth: 40,
      minHeight: 40,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: SPACE[1],
    },
    passwordToggleHover: {
      backgroundColor: tokens.tabHoverBg,
    },
    passwordTogglePressed: {
      opacity: 0.75,
    },
    loginButton: {
      marginTop: SPACE[2],
      borderRadius: RADIUS.button,
      overflow: 'hidden',
      shadowColor: tokens.primary,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: tokens.isLight ? 0.22 : 0.28,
      shadowRadius: 14,
      elevation: 6,
    },
    loginButtonDisabled: {
      opacity: 0.6,
    },
    loginButtonPressed: {
      transform: [{ scale: 0.99 }],
    },
    buttonGradient: {
      height: 54,
      paddingHorizontal: SPACE[5],
      justifyContent: 'center',
      alignItems: 'center',
      borderRadius: RADIUS.button,
    },
    buttonInner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: SPACE[2],
    },
    buttonText: {
      color: tokens.onPrimary,
      fontSize: 15,
      fontWeight: '700',
      letterSpacing: 0.2,
    },
    buttonArrowHover: {
      transform: [{ translateX: 3 }],
    },
    featurePillsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: SPACE[2],
      marginTop: SPACE[6],
      paddingTop: SPACE[5],
      borderTopWidth: 1,
      borderTopColor: tokens.hairline,
    },
    featurePill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: tokens.chipBg,
      borderWidth: 1,
      borderColor: tokens.chipBorder,
      paddingHorizontal: SPACE[3],
      paddingVertical: SPACE[2],
      borderRadius: RADIUS.chip,
      gap: 6,
    },
    featurePillText: {
      color: tokens.chipText,
      fontSize: 11.5,
      fontWeight: '600',
    },
    trustRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: SPACE[5],
      paddingHorizontal: SPACE[3],
    },
    trustText: {
      color: tokens.muted,
      fontSize: 11.5,
      lineHeight: 16,
      fontWeight: '500',
      marginLeft: 6,
      textAlign: 'center',
      flexShrink: 1,
    },
  });
};
