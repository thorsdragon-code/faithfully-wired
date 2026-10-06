import { useState } from 'react';
import { StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { borders, colors, radii, spacing, typography } from '@/theme/tokens';

type ReflectionInputProps = {
  stepTitle: string;
  prompt: string;
  value: string;
  onChangeText: (value: string) => void;
};

export function ReflectionInput({ stepTitle, prompt, value, onChangeText }: ReflectionInputProps) {
  const [focused, setFocused] = useState(false);
  const { fontScale } = useWindowDimensions();

  return (
    <View style={styles.field}>
      <AppText variant="supporting" tone="secondary">Your response (optional)</AppText>
      <TextInput
        accessibilityLabel={`${stepTitle} response (optional). ${prompt}`}
        accessibilityHint="You can continue without writing a response."
        allowFontScaling
        multiline
        autoComplete="off"
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder="Write here if you’d like."
        placeholderTextColor={colors.textSecondary}
        selectionColor={colors.accent}
        underlineColorAndroid={colors.transparent}
        style={[
          styles.input,
          // Keep long responses scrollable within four lines that grow with system text size.
          { height: typography.body.lineHeight * fontScale * 4 + spacing.lg * 2 },
          focused && styles.focused,
        ]}
      />
      <AppText variant="supporting" tone="secondary">
        You can continue without writing. Responses are not saved in this prototype.
      </AppText>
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
