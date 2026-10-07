import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/app-text';
import { borders, colors, radii, spacing, touchTargets } from '@/theme/tokens';

type ActionButtonProps = {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'quiet';
  disabled?: boolean;
};

export function ActionButton({
  label,
  accessibilityLabel = label,
  onPress,
  variant = 'primary',
  disabled = false,
}: ActionButtonProps) {
  const [focused, setFocused] = useState(false);
  const primary = variant === 'primary';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.button,
        styles[variant],
        pressed && (primary ? styles.primaryPressed : styles.pressed),
        focused && styles.focused,
      ]}>
      <AppText variant="label" style={[styles.label, primary && styles.primaryLabel]}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: touchTargets.minimum,
    minWidth: touchTargets.minimum,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.control,
    borderWidth: borders.strong,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primary: { backgroundColor: colors.accent, borderColor: colors.accent },
  secondary: { backgroundColor: colors.surface, borderColor: colors.controlBorder },
  quiet: { borderColor: colors.transparent },
  pressed: { backgroundColor: colors.pressed },
  primaryPressed: { backgroundColor: colors.text, borderColor: colors.text },
  focused: { outlineColor: colors.accent, outlineWidth: borders.strong, outlineOffset: spacing.xs },
  label: { textAlign: 'center', flexShrink: 1 },
  primaryLabel: { color: colors.onAccent },
});
