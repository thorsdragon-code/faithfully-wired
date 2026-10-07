import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ReflectionField } from '@/components/reflection-field';
import { spacing } from '@/theme/tokens';

type ReflectionInputProps = {
  stepTitle: string;
  prompt: string;
  value: string;
  onChangeText: (value: string) => void;
  onBlur: () => void;
  editable: boolean;
};

export function ReflectionInput({ stepTitle, prompt, ...field }: ReflectionInputProps) {
  return (
    <View style={styles.field}>
      <ReflectionField
        {...field}
        label="Your response (optional)"
        accessibilityLabel={`${stepTitle} response (optional). ${prompt}`}
      />
      <AppText variant="supporting" tone="secondary">
        You can continue without writing. Responses are saved on this device.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({ field: { gap: spacing.sm } });
