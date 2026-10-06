import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Screen } from '@/components/screen';
import { borders, colors, spacing } from '@/theme/tokens';

type PlaceholderScreenProps = { title: string; description: string };

export function PlaceholderScreen({ title, description }: PlaceholderScreenProps) {
  return (
    <Screen>
      <AppText variant="brand" tone="accent">Faithfully Wired</AppText>
      <View style={styles.heading}>
        <AppText variant="title" accessibilityRole="header">{title}</AppText>
        <AppText tone="secondary">{description}</AppText>
      </View>
      <View style={styles.notice}>
        <AppText variant="supporting" tone="secondary">
          This space is not available yet.
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.md },
  notice: {
    borderTopWidth: borders.thin,
    borderTopColor: colors.border,
    paddingTop: spacing.xl,
  },
});
