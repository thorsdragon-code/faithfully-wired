import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Screen } from '@/components/screen';
import { CapacityOption } from '@/features/capacity/capacity-option';
import { borders, colors, spacing } from '@/theme/tokens';

const capacityOptions = ['Very little', 'I can engage', 'I want to go deeper'] as const;
type Capacity = (typeof capacityOptions)[number];

export function HomeScreen() {
  // This choice lives only in this mounted screen, never in storage or route params.
  const [capacity, setCapacity] = useState<Capacity | null>(null);

  return (
    <Screen>
      <View style={styles.brand}>
        <AppText variant="brand" tone="accent">Faithfully Wired</AppText>
        <AppText variant="supporting" tone="secondary">
          Scripture, prayer, and life with Christ.
        </AppText>
      </View>
      <View style={styles.heading}>
        <AppText variant="title" accessibilityRole="header">
          How much capacity do you have right now?
        </AppText>
        <AppText tone="secondary">Choose what fits this moment.</AppText>
      </View>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Your capacity right now"
        style={styles.options}>
        {capacityOptions.map((option, index) => (
          <CapacityOption
            key={option}
            label={option}
            selected={capacity === option}
            isTabStop={capacity === option || (capacity === null && index === 0)}
            onSelect={() => setCapacity(option)}
          />
        ))}
      </View>
      <AppText variant="supporting" tone="secondary">
        Your capacity is not a measure of your faithfulness. You can change your choice at any time.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: {
    gap: spacing.xs,
    paddingBottom: spacing.xl,
    borderBottomWidth: borders.thin,
    borderBottomColor: colors.border,
  },
  heading: { gap: spacing.md },
  options: { gap: spacing.md },
});
