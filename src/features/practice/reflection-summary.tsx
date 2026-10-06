import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import type { PracticeStep } from '@/features/practice/practice-content';
import { getScripturePassage } from '@/features/practice/scripture';
import { borders, colors, spacing } from '@/theme/tokens';

type ReflectionSummaryProps = {
  steps: readonly PracticeStep[];
  responses: Readonly<Record<string, string>>;
  capacityLabel: string;
};

export function ReflectionSummary({ steps, responses, capacityLabel }: ReflectionSummaryProps) {
  return (
    <View style={styles.summary}>
      <AppText variant="brand" accessibilityRole="header">Today’s reflection</AppText>
      <View style={styles.metadata}>
        {steps.map((step) => {
          if (step.kind !== 'scripture') return null;
          const passage = getScripturePassage(step.passageId);
          return (
            <View key={step.id} style={styles.metadata}>
              <AppText variant="label">{passage.reference}</AppText>
              <AppText tone="secondary">{passage.translation}</AppText>
            </View>
          );
        })}
        <AppText tone="secondary">Capacity: {capacityLabel}</AppText>
      </View>

      {steps.map((step) => {
        if (step.kind !== 'reflection' && step.kind !== 'prayer') return null;
        const response = responses[step.id];
        // Whitespace only determines whether an answer is empty; display the original text.
        if (!response?.trim()) return null;
        return (
          <View key={step.id} style={styles.response}>
            <AppText variant="label" accessibilityRole="header">{step.title}</AppText>
            <AppText selectable>{response}</AppText>
          </View>
        );
      })}

      <AppText variant="supporting" tone="secondary">
        Your responses aren’t saved yet. Take a screenshot now if you’d like to keep them.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: {
    borderTopWidth: borders.thin,
    borderTopColor: colors.border,
    paddingTop: spacing.xl,
    gap: spacing.xl,
  },
  metadata: { gap: spacing.xs },
  response: { gap: spacing.sm },
});
