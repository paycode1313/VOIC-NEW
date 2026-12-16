import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../constants/ThemeContext';

const DEFAULT_STEPS = [
  { number: 1, label: 'Pilih teman' },
  { number: 2, label: 'Atur telepon' },
];

/**
 * Stepper berlabel ringkas: "1 Pilih teman" -> "2 Atur telepon".
 * Langkah yang sudah selesai menampilkan tanda centang.
 */
export default function StepIndicator({
  currentStep = 1,
  steps = DEFAULT_STEPS,
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`Langkah ${currentStep} dari ${steps.length}: ${steps[currentStep - 1]?.label || ''}`}
    >
      {steps.map((stepItem, index) => {
        const isCompleted = stepItem.number < currentStep;
        const isActive = stepItem.number === currentStep;
        const isLast = index === steps.length - 1;

        return (
          <React.Fragment key={stepItem.number}>
            <View style={styles.stepGroup}>
              <View
                style={[
                  styles.badge,
                  isCompleted && styles.badgeCompleted,
                  isActive && styles.badgeActive,
                ]}
              >
                {isCompleted ? (
                  <Feather name="check" size={11} color={colors.onPrimary} />
                ) : (
                  <Text
                    style={[
                      styles.badgeNumber,
                      isActive && styles.badgeNumberActive,
                    ]}
                  >
                    {stepItem.number}
                  </Text>
                )}
              </View>

              <Text
                style={[
                  styles.label,
                  isActive && styles.labelActive,
                  isCompleted && styles.labelCompleted,
                ]}
                numberOfLines={1}
              >
                {stepItem.label}
              </Text>
            </View>

            {!isLast && (
              <Feather
                name="chevron-right"
                size={14}
                color={colors.textSecondary}
                style={styles.separator}
              />
            )}
          </React.Fragment>
        );
      })}
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flexWrap: 'wrap',
    },
    stepGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    badge: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: colors.inset,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primaryLight,
    },
    badgeCompleted: {
      backgroundColor: colors.success,
      borderColor: colors.success,
    },
    badgeNumber: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    badgeNumberActive: {
      color: colors.onPrimary,
    },
    label: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.textSecondary,
    },
    labelActive: {
      color: colors.textStrong,
      fontWeight: '700',
    },
    labelCompleted: {
      color: colors.textSecondary,
      fontWeight: '600',
    },
    separator: {
      marginHorizontal: 2,
    },
  });
