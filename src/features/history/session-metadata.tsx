import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { capacityOptions } from '@/features/capacity/capacity';
import type { PracticeSession } from '@/features/practice/session-types';
import { spacing } from '@/theme/tokens';

export function practiceDate(session: PracticeSession) {
  return new Date(session.startedAt).toLocaleDateString(undefined, {
    year: 'numeric', month: 'long', day: 'numeric',
  });
}

export function capacityLabel(session: PracticeSession) {
  return capacityOptions.find((option) => option.id === session.capacity)!.label;
}

export function SessionMetadata({ session }: { session: PracticeSession }) {
  return (
    <View style={styles.metadata}>
      <AppText variant="supporting" tone="secondary">{practiceDate(session)}</AppText>
      <AppText variant="label">{session.scriptureReference}</AppText>
      <AppText variant="supporting" tone="secondary">{session.translation}</AppText>
      <AppText tone="secondary">Capacity: {capacityLabel(session)}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({ metadata: { gap: spacing.sm } });
