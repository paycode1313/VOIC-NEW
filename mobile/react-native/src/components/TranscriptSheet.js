import React, { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../constants/ThemeContext';
import { getStrings } from '../data/reportConfig';

/**
 * Bottom sheet transkrip percakapan lengkap bergiliran dengan timestamp.
 */
export default function TranscriptSheet({
  visible = false,
  messages = [],
  speakerCoachName = '',
  language = 'id',
  onClose,
}) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const t = useMemo(() => getStrings(language), [language]);

  return (
    <Modal
      visible={Boolean(visible)}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropTap} onPress={onClose} />

        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <Text style={styles.title}>{t.transcriptTitle}</Text>
            <Pressable
              onPress={onClose}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Tutup transkrip"
              style={({ pressed, hovered, focused }) => [
                styles.closeBtn,
                hovered && styles.closeBtnHovered,
                pressed && styles.closeBtnPressed,
                focused && styles.closeBtnFocused,
              ]}
            >
              <Feather name="x" size={18} color={colors.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {messages.length === 0 ? (
              <View style={styles.emptyBox}>
                <Feather name="message-square" size={22} color={colors.textSecondary} />
                <Text style={styles.emptyText}>{t.transcriptEmpty}</Text>
              </View>
            ) : (
              messages.map((msg, idx) => {
                const isUser = msg.sender === 'user';
                const speaker = isUser ? t.speakerYou : speakerCoachName || t.speakerCoach;
                return (
                  <View
                    key={msg.id || idx}
                    style={[styles.turnBox, isUser ? styles.turnUser : styles.turnCoach]}
                  >
                    <View style={styles.turnHeader}>
                      <Text style={[styles.speaker, isUser && styles.speakerUser]}>
                        {speaker}
                      </Text>
                      {!!msg.timestamp && (
                        <Text style={styles.timestamp}>{msg.timestamp}</Text>
                      )}
                    </View>
                    <Text style={styles.messageText}>{msg.message}</Text>
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: colors.scrim,
      justifyContent: 'flex-end',
    },
    backdropTap: {
      flex: 1,
    },
    sheet: {
      maxHeight: '82%',
      backgroundColor: colors.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      paddingTop: 10,
    },
    handle: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.borderStrong,
      alignSelf: 'center',
      marginBottom: 10,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    title: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.textStrong,
    },
    closeBtn: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: colors.fill,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    closeBtnHovered: {
      backgroundColor: colors.tint,
    },
    closeBtnPressed: {
      transform: [{ scale: 0.98 }],
    },
    closeBtnFocused: {
      borderColor: colors.accentCyan,
    },
    scroll: {
      flexGrow: 0,
    },
    scrollContent: {
      padding: 16,
      gap: 10,
    },
    emptyBox: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 32,
      gap: 8,
    },
    emptyText: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    turnBox: {
      padding: 12,
      borderRadius: 14,
      borderWidth: 1,
      gap: 4,
    },
    turnUser: {
      backgroundColor: colors.tint,
      borderColor: colors.tintBorder,
    },
    turnCoach: {
      backgroundColor: colors.card,
      borderColor: colors.border,
    },
    turnHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    speaker: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    speakerUser: {
      color: colors.accentCyan,
    },
    timestamp: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.textSecondary,
    },
    messageText: {
      fontSize: 14,
      color: colors.textPrimary,
      lineHeight: 20,
    },
  });
