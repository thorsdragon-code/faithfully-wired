import { useState } from 'react';
import { StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { borders, colors, radii, spacing, typography } from '@/theme/tokens';

type ReflectionFieldProps = {
  label: string;
  accessibilityLabel?: string;
  value: string;
  onChangeText: (value: string) => void;
  onBlur?: () => void;
  editable?: boolean;
};

export function ReflectionField({ label, accessibilityLabel = label, value, onChangeText,
  onBlur, editable = true }: ReflectionFieldProps) {
  const [focused, setFocused] = useState(false);
  const { fontScale } = useWindowDimensions();

  return (
    <View style={styles.field}>
      <AppText variant="supporting" tone="secondary">{label}</AppText>
      <TextInput
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled: !editable }}
        allowFontScaling
        multiline
        autoComplete="off"
        editable={editable}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => { setFocused(false); onBlur?.(); }}
        placeholder="Write here if you’d like."
        placeholderTextColor={colors.textSecondary}
        selectionColor={colors.accent}
        underlineColorAndroid={colors.transparent}
        style={[
          styles.input,
          // Four scrollable lines grow with the system's text size.
          { height: typography.body.lineHeight * fontScale * 4 + spacing.lg * 2 },
          focused && styles.focused,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  input: {
    ...typography.body,
    color: colors.text,
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderWidth: borders.strong,
    borderColor: colors.controlBorder,
    borderRadius: radii.control,
    textAlignVertical: 'top',
  },
  focused: { borderColor: colors.accent, outlineColor: colors.accent, outlineWidth: borders.strong, outlineOffset: spacing.xs },
});
