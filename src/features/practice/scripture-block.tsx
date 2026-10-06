import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import type { ScripturePassage } from '@/features/practice/scripture';
import { borders, colors, radii, spacing } from '@/theme/tokens';

export function ScriptureBlock({ passage }: { passage: ScripturePassage }) {
  return (
    <View style={styles.block}>
      <View style={styles.heading}>
        <AppText variant="supporting" tone="accent">Scripture</AppText>
        <AppText variant="brand" accessibilityRole="header">{passage.reference}</AppText>
        <AppText variant="supporting" tone="secondary">{passage.translation}</AppText>
      </View>
      {passage.verses.map((verse) => (
        <AppText key={verse.number} selectable>
          <AppText variant="supporting" tone="secondary">{verse.number} </AppText>
          {verse.text}
        </AppText>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    backgroundColor: colors.surface,
    borderRadius: radii.small,
    borderLeftWidth: borders.strong,
    borderLeftColor: colors.accent,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  heading: { gap: spacing.xs },
});
