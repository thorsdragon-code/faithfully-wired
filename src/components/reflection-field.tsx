import { type Ref, useState } from 'react';
import { StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { borders, colors, radii, spacing, typography } from '@/theme/tokens';

type ReflectionFieldProps = {
  inputRef?: Ref<React.ComponentRef<typeof TextInput>>;
  label: string;
  accessibilityLabel?: string;
  value: string;
  onChangeText: (value: string) => void;
  onBlur?: () => void;
  editable?: boolean;
  lines?: number;
  placeholder?: string;
};

export function ReflectionField({ inputRef, label, accessibilityLabel = label, value, onChangeText,
  onBlur, editable = true, lines = 4, placeholder = 'Write here if you’d like.' }: ReflectionFieldProps) {
  const [focused, setFocused] = useState(false);
  const { fontScale } = useWindowDimensions();

  return (
    <View style={styles.field}>
      <AppText variant="supporting" tone="secondary">{label}</AppText>
      <TextInput
        ref={inputRef}
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled: !editable }}
        allowFontScaling
        multiline={lines !== 1}
        autoComplete="off"
        editable={editable}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => { setFocused(false); onBlur?.(); }}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        selectionColor={colors.accent}
        underlineColorAndroid={colors.transparent}
        style={[
          styles.input,
          // Scrollable writing space grows with the system's text size.
          { height: typography.body.lineHeight * fontScale * lines + spacing.lg * 2 },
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
