/**
 * VOIC design tokens (mobile).
 *
 * Brand identik dengan web (frontend/tailwind.config.js): navy-*, brand-*.
 * Dua palet dengan nama token yang sama: `darkColors` (identitas utama mobile) dan
 * `lightColors` (mengikuti tampilan web yang terang: latar #F6F6F3, kartu putih).
 *
 * - Layar biasa memakai `useTheme().colors` dari ThemeContext.js (mengikuti pilihan Sistem/Terang/Gelap).
 * - Ruang panggilan (PracticeArenaScreen) dan blok "hero" selalu gelap, seperti panel navy di web,
 *   jadi memakai `colors` / `heroColors` (= palet gelap) langsung.
 */

export const withAlpha = (rgb, alpha) => `rgba(${rgb}, ${alpha})`;

/**
 * Aksen penguji diseragamkan ke palet inti VOIC (Hitam/Navy · Biru · Putih)
 * agar tampilan tetap stabil dan konsisten di semua mode.
 */
const BLUE_ACCENT = {
  key: 'blue',
  main: '#2563EB',
  light: '#60A5FA',
  dark: '#1D4ED8',
  gradient: ['#2563EB', '#1D4ED8'],
  headerGradient: ['#0F172A', '#1E3A8A', '#1E40AF'],
  rgb: '37, 99, 235',
};

export const modeAccents = {
  wawancara: { ...BLUE_ACCENT },
  sidang: { ...BLUE_ACCENT, light: '#38BDF8' },
  pitching: { ...BLUE_ACCENT, gradient: ['#2563EB', '#1E40AF'] },
};

export const getModeAccent = (modeKey) => modeAccents[modeKey] || modeAccents.sidang;

/** Pemetaan role_type dari API lama ke slug mode ujian. */
export const modeKeyForRoleType = (roleType) =>
  ({ hrd: 'wawancara', investor: 'pitching', dosen_penguji: 'sidang' }[roleType] || 'sidang');

const navy = {
  700: '#284063',
  750: '#223755',
  800: '#1B2D47',
  900: '#0F1C2F',
  950: '#080F1B',
};

const sharedGradients = {
  buttonGradient: ['#2563EB', '#1D4ED8'],
  orbGradients: ['#256FE6', '#1D4ED8', '#0E3260'],
  orbSpeaking: ['#2563EB', '#38BDF8', '#1D4ED8'],
  orbListening: ['#059669', '#10B981', '#06B6D4'],
  orbThinking: ['#D97706', '#F59E0B', '#EA580C'],
  heroCardGradient: ['#0F1C2F', '#080F1B'],
  glowBlue: 'rgba(37, 99, 235, 0.35)',
  successGlow: 'rgba(16, 185, 129, 0.35)',
};

export const darkColors = {
  mode: 'dark',
  statusBar: 'light',

  // Latar & permukaan
  background: '#070B14',
  surface: '#0B121E',
  surfaceElevated: '#0F1C2F',
  card: '#0F1C2F',
  cardSubtle: '#1B2D47',
  inset: '#080F1B', // sumur input / chip di dalam kartu

  // Garis & isi halus
  border: 'rgba(255, 255, 255, 0.08)',
  hairline: 'rgba(255, 255, 255, 0.06)',
  borderStrong: 'rgba(255, 255, 255, 0.22)',
  cardBorder: 'rgba(59, 130, 246, 0.22)',
  cardBorderSubtle: 'rgba(255, 255, 255, 0.08)',
  fill: 'rgba(255, 255, 255, 0.04)',
  scrim: 'rgba(8, 15, 27, 0.85)',
  shadowColor: '#000000',

  // Brand (web brand-600/500/700)
  primary: '#2563EB',
  primaryHover: '#1D4ED8',
  primaryLight: '#3B82F6',
  secondary: '#1D4ED8',
  accentCyan: '#38BDF8',
  accentTeal: '#06B6D4',
  tint: 'rgba(37, 99, 235, 0.14)',
  tintBorder: 'rgba(59, 130, 246, 0.28)',
  onPrimary: '#FFFFFF',

  // Status
  success: '#10B981',
  successText: '#6EE7B7',
  successSoft: 'rgba(16, 185, 129, 0.12)',
  successBorder: 'rgba(16, 185, 129, 0.3)',
  warning: '#F59E0B',
  warningText: '#FBBF24',
  warningSoft: 'rgba(245, 158, 11, 0.12)',
  warningBorder: 'rgba(245, 158, 11, 0.35)',
  danger: '#EF4444',
  dangerText: '#FCA5A5',
  dangerSoft: 'rgba(239, 68, 68, 0.1)',
  dangerBorder: 'rgba(239, 68, 68, 0.3)',

  // Teks
  textStrong: '#FFFFFF', // judul di atas kartu
  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  textAccent: '#60A5FA',

  navy,
  ...sharedGradients,
};

export const lightColors = {
  mode: 'light',
  statusBar: 'dark',

  background: '#F6F6F3',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  card: '#FFFFFF',
  cardSubtle: '#F1F5F9',
  inset: '#F1F5F9',

  border: 'rgba(15, 23, 42, 0.08)',
  hairline: 'rgba(15, 23, 42, 0.06)',
  borderStrong: 'rgba(15, 23, 42, 0.22)',
  cardBorder: 'rgba(37, 99, 235, 0.18)',
  cardBorderSubtle: 'rgba(15, 23, 42, 0.08)',
  fill: 'rgba(15, 23, 42, 0.03)',
  scrim: 'rgba(15, 23, 42, 0.45)',
  shadowColor: '#0F172A',

  primary: '#2563EB',
  primaryHover: '#1D4ED8',
  primaryLight: '#2563EB',
  secondary: '#1D4ED8',
  accentCyan: '#0369A1', // sky-700: kontras cukup di atas putih
  accentTeal: '#0E7490',
  tint: 'rgba(37, 99, 235, 0.08)',
  tintBorder: 'rgba(37, 99, 235, 0.22)',
  onPrimary: '#FFFFFF',

  success: '#059669',
  successText: '#047857',
  successSoft: 'rgba(16, 185, 129, 0.12)',
  successBorder: 'rgba(5, 150, 105, 0.3)',
  warning: '#D97706',
  warningText: '#B45309',
  warningSoft: 'rgba(245, 158, 11, 0.14)',
  warningBorder: 'rgba(217, 119, 6, 0.35)',
  danger: '#DC2626',
  dangerText: '#B91C1C',
  dangerSoft: 'rgba(239, 68, 68, 0.08)',
  dangerBorder: 'rgba(220, 38, 38, 0.28)',

  textStrong: '#0F172A',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  textAccent: '#2563EB',

  navy,
  ...sharedGradients,
};

/** Palet gelap tetap: dipakai ruang panggilan dan blok hero (selalu gelap di kedua tema). */
export const colors = darkColors;
export const heroColors = darkColors;
