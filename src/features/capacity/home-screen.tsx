import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { Screen } from '@/components/screen';
import { capacityOptions, type Capacity } from '@/features/capacity/capacity';
import { CapacityOption } from '@/features/capacity/capacity-option';
import { borders, colors, spacing } from '@/theme/tokens';

export function HomeScreen() {
  // Selection stays on Home until the user explicitly begins a practice.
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
            key={option.id}
            label={option.label}
            selected={capacity === option.id}
            isTabStop={capacity === option.id || (capacity === null && index === 0)}
            onSelect={() => setCapacity(option.id)}
          />
        ))}
      </View>
      {capacity ? (
        <ActionButton
          label="Begin today’s practice"
          onPress={() => router.navigate({ pathname: '/practice', params: { capacity } })}
        />
      ) : null}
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
