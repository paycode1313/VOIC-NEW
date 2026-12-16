import React, { useMemo, useState } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import { useTheme } from '../constants/ThemeContext';
import { getStrings } from '../data/reportConfig';
import { showAlert } from '../utils/dialog';

/**
 * Kartu bagikan & link catatan: tombol Salin link, Bagikan, Buka di browser, Simpan PDF.
 * QR Code hanya tampil di layar lebar (>= 768px) dalam bagian yang bisa dilipat.
 */
export default function ShareNoteCard({
  shareUrl = '',
  sessionDateText = '',
  durationText = '',
  language = 'id',
}) {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const t = useMemo(() => getStrings(language), [language]);

  const [copied, setCopied] = useState(false);
  const [qrExpanded, setQrExpanded] = useState(false);
  const isWideScreen = width >= 768;

  if (!shareUrl) {
    return null;
  }

  const handleCopy = async () => {
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
        return;
      }
      await Share.share({ message: shareUrl });
    } catch (e) {
      showAlert(t.copyLink, shareUrl);
    }
  };

  const handleShare = async () => {
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: t.headerTitle,
          text: t.shareSubtitle,
          url: shareUrl,
        });
        return;
      }
      await Share.share({
        title: t.headerTitle,
        message: `${t.shareSubtitle}\n${shareUrl}`,
      });
    } catch (e) {
      // User membatalkan dialog share
    }
  };

  const handleOpenBrowser = async () => {
    try {
      await Linking.openURL(shareUrl);
    } catch (e) {
      showAlert(t.openBrowser, shareUrl);
    }
  };

  const handleSavePdf = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
      return;
    }
    showAlert(
      t.savePdf,
      language === 'en'
        ? 'Open the note link in your browser and choose Print > Save as PDF.'
        : 'Buka link catatan di browser lalu pilih Cetak > Simpan sebagai PDF.'
    );
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.iconBox}>
          <Feather name="share-2" size={16} color={colors.accentCyan} />
        </View>
        <View style={styles.headerCopy}>
          <Text style={styles.title}>{t.shareTitle}</Text>
          <Text style={styles.subtitle}>{t.shareSubtitle}</Text>
        </View>
      </View>

      <View style={styles.actionsGrid}>
        <Pressable
          onPress={handleCopy}
          accessibilityRole="button"
          accessibilityLabel={copied ? t.copied : t.copyLink}
          style={({ pressed, hovered, focused }) => [
            styles.actionBtn,
            copied && styles.actionBtnSuccess,
            hovered && styles.actionBtnHovered,
            pressed && styles.actionBtnPressed,
            focused && styles.actionBtnFocused,
          ]}
        >
          <Feather
            name={copied ? 'check' : 'copy'}
            size={15}
            color={copied ? colors.successText : colors.accentCyan}
          />
          <Text style={[styles.actionText, copied && { color: colors.successText }]}>
            {copied ? t.copied : t.copyLink}
          </Text>
        </Pressable>

        <Pressable
          onPress={handleShare}
          accessibilityRole="button"
          accessibilityLabel={t.shareButton}
          style={({ pressed, hovered, focused }) => [
            styles.actionBtn,
            hovered && styles.actionBtnHovered,
            pressed && styles.actionBtnPressed,
            focused && styles.actionBtnFocused,
          ]}
        >
          <Feather name="share" size={15} color={colors.accentCyan} />
          <Text style={styles.actionText}>{t.shareButton}</Text>
        </Pressable>

        <Pressable
          onPress={handleOpenBrowser}
          accessibilityRole="button"
          accessibilityLabel={t.openBrowser}
          style={({ pressed, hovered, focused }) => [
            styles.actionBtn,
            hovered && styles.actionBtnHovered,
            pressed && styles.actionBtnPressed,
            focused && styles.actionBtnFocused,
          ]}
        >
          <Feather name="external-link" size={15} color={colors.accentCyan} />
          <Text style={styles.actionText}>{t.openBrowser}</Text>
        </Pressable>

        <Pressable
          onPress={handleSavePdf}
          accessibilityRole="button"
          accessibilityLabel={t.savePdf}
          style={({ pressed, hovered, focused }) => [
            styles.actionBtn,
            hovered && styles.actionBtnHovered,
            pressed && styles.actionBtnPressed,
            focused && styles.actionBtnFocused,
          ]}
        >
          <Feather name="download" size={15} color={colors.accentCyan} />
          <Text style={styles.actionText}>{t.savePdf}</Text>
        </Pressable>
      </View>

      {isWideScreen && (
        <View style={styles.qrSection}>
          <Pressable
            onPress={() => setQrExpanded((prev) => !prev)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.qrToggle, pressed && { opacity: 0.8 }]}
          >
            <Feather name="maximize-2" size={14} color={colors.textSecondary} />
            <Text style={styles.qrToggleText}>{qrExpanded ? t.hideQr : t.showQr}</Text>
            <Feather
              name={qrExpanded ? 'chevron-up' : 'chevron-down'}
              size={14}
              color={colors.textSecondary}
            />
          </Pressable>

          {qrExpanded && (
            <View style={styles.qrFrame}>
              <QRCode value={shareUrl} size={130} color="#070B14" backgroundColor="#FFFFFF" />
            </View>
          )}
        </View>
      )}

      {(!!sessionDateText || !!durationText) && (
        <View style={styles.metaFooter}>
          <Feather name="calendar" size={12} color={colors.textSecondary} />
          <Text style={styles.metaFooterText}>
            {[sessionDateText, durationText].filter(Boolean).join(' · ')}
          </Text>
        </View>
      )}
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.card,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      padding: 16,
      gap: 14,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    iconBox: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: colors.tint,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    headerCopy: {
      flex: 1,
      minWidth: 0,
    },
    title: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.textStrong,
    },
    subtitle: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 2,
    },
    actionsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    actionBtn: {
      minHeight: 44,
      width: '48.5%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: 10,
      borderRadius: 12,
      backgroundColor: colors.inset,
      borderWidth: 1,
      borderColor: colors.borderStrong,
    },
    actionBtnSuccess: {
      backgroundColor: colors.successSoft,
      borderColor: colors.successBorder,
    },
    actionBtnHovered: {
      borderColor: colors.primaryLight,
      backgroundColor: colors.tint,
    },
    actionBtnPressed: {
      transform: [{ scale: 0.98 }],
    },
    actionBtnFocused: {
      borderColor: colors.accentCyan,
    },
    actionText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    qrSection: {
      alignItems: 'center',
      gap: 12,
      paddingTop: 4,
    },
    qrToggle: {
      minHeight: 40,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
    },
    qrToggleText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    qrFrame: {
      padding: 12,
      borderRadius: 16,
      backgroundColor: '#FFFFFF',
    },
    metaFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.hairline,
    },
    metaFooterText: {
      fontSize: 12,
      color: colors.textSecondary,
    },
  });
