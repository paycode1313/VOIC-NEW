import 'package:flutter/material.dart';

/// Token warna VOIC untuk Flutter. Nilainya disamakan dengan versi React Native
/// (mobile/react-native/src/constants/theme.js) dan web (frontend/tailwind.config.js).
class VoicColors {
  // Brand Backgrounds (navy)
  static const Color background = Color(0xFF070B14);
  static const Color surface = Color(0xFF0B121E);
  static const Color card = Color(0xFF0F1C2F);
  static const Color cardBorder = Color(0xFF1B2D47);

  // Brand Accents (Hitam/Navy · Biru · Putih)
  static const Color primary = Color(0xFF2563EB);
  static const Color primaryHover = Color(0xFF1D4ED8);
  static const Color secondary = Color(0xFF1D4ED8);
  static const Color accentCyan = Color(0xFF38BDF8);

  // Status & Telemetry
  static const Color success = Color(0xFF10B981); // Emerald (Eye Contact / Smile)
  static const Color warning = Color(0xFFF59E0B); // Amber
  static const Color danger = Color(0xFFEF4444); // Red

  // Typography
  static const Color textPrimary = Color(0xFFF8FAFC);
  static const Color textSecondary = Color(0xFF94A3B8);
  static const Color textMuted = Color(0xFF64748B);

  // Audio Orb Gradients (sama dengan logo/orb web)
  static const List<Color> orbGradients = [
    Color(0xFF256FE6),
    Color(0xFF1D4ED8),
    Color(0xFF0E3260),
  ];
}
