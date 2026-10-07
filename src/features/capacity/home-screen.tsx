import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { Screen } from '@/components/screen';
import { capacityOptions, type Capacity } from '@/features/capacity/capacity';
import { CapacityOption } from '@/features/capacity/capacity-option';
import { PracticeHeading } from '@/features/practice/practice-heading';
import type { PracticeSession } from '@/features/practice/session-types';
import { practiceRepository } from '@/lib/database/repository';
import { borders, colors, spacing } from '@/theme/tokens';

export function HomeScreen() {
  // Selection stays on Home until the user explicitly begins a practice.
  const [capacity, setCapacity] = useState<Capacity | null>(null);
  const [previous, setPrevious] = useState<PracticeSession | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const opening = useRef(false);
  const focused = useRef(true);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => {
      focused.current = false;
      // A later Begin queries SQLite again; another screen may have changed this session.
      setPrevious(null);
    };
  }, []));

  async function begin(startNew = false) {
    if (!capacity || opening.current) return;
    opening.current = true;
    setBusy(true);
    setError(false);
    try {
      const resumable = startNew ? null : await practiceRepository.mostRecentResumable();
      if (!focused.current) return;
      if (resumable) {
        setPrevious(resumable);
      } else {
        const sessionId = await practiceRepository.createSession(capacity);
        setPrevious(null);
        if (focused.current) router.navigate({ pathname: '/practice', params: { sessionId } });
      }
    } catch {
      setError(true);
    } finally {
      opening.current = false;
      setBusy(false);
    }
  }

  if (previous) {
    return (
      <Screen key="resume-choice">
        <PracticeHeading>A practice is here when you’re ready.</PracticeHeading>
        <AppText>You can return to it or begin with your capacity today.</AppText>
        <View style={styles.heading}>
          <AppText variant="label">{previous.scriptureReference}</AppText>
          <AppText tone="secondary">{capacityOptions.find((option) => option.id === previous.capacity)!.label}</AppText>
        </View>
        <ActionButton label="Resume previous practice" disabled={busy} onPress={() => {
          setPrevious(null);
          router.navigate({ pathname: '/practice', params: { sessionId: previous.id } });
        }} />
        <ActionButton label="Start new practice" variant="secondary" disabled={busy} onPress={() => { void begin(true); }} />
        {error ? <AppText accessibilityRole="alert">Couldn’t open a practice yet. Please try again.</AppText> : null}
        <ActionButton label="Back to capacity choices" variant="quiet" disabled={busy} onPress={() => setPrevious(null)} />
      </Screen>
    );
  }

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
          disabled={busy}
          onPress={() => { void begin(); }}
        />
      ) : null}
      {busy ? <AppText variant="supporting" accessibilityLiveRegion="polite">Opening your practice…</AppText> : null}
      {error ? <AppText accessibilityRole="alert">Couldn’t open a practice yet. Please try again.</AppText> : null}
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
