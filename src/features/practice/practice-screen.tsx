import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { Screen } from '@/components/screen';
import { capacityOptions } from '@/features/capacity/capacity';
import { getPracticeContent } from '@/features/practice/practice-catalog';
import { PracticeHeading } from '@/features/practice/practice-heading';
import { ReflectionInput } from '@/features/practice/reflection-input';
import { ReflectionSummary } from '@/features/practice/reflection-summary';
import { getScripturePassage } from '@/features/practice/scripture';
import { ScriptureBlock } from '@/features/practice/scripture-block';
import type { SessionDetail } from '@/features/practice/session-types';
import { usePracticeSession } from '@/features/practice/use-practice-session';
import { practiceRepository } from '@/lib/database/repository';
import { spacing } from '@/theme/tokens';

export function PracticeScreen({ sessionId }: { sessionId: number | null }) {
  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    async function load() {
      try {
        if (!sessionId) throw new Error('Missing session.');
        const saved = await practiceRepository.getSession(sessionId);
        if (!saved) throw new Error('Session not found.');
        const content = getPracticeContent(saved.session.contentId, saved.session.capacity);
        if (!content.steps.some((step) => step.id === saved.session.currentStepId)) throw new Error('Unavailable step.');
        if (!current) return;
        await practiceRepository.resumeSession(sessionId);
        if (current) setDetail(saved);
      } catch {
        if (current) setError(true);
      }
    }
    void load();
    return () => { current = false; };
  }, [sessionId, attempt]);

  if (!detail) {
    return (
      <Screen includeBottomInset>
        <PracticeHeading>Today’s Practice</PracticeHeading>
        <AppText accessibilityLiveRegion="polite">
          {error ? 'This practice could not be opened. You can try again or return Home.' : 'Opening your practice…'}
        </AppText>
        {error ? <ActionButton label="Try again" onPress={() => { setError(false); setAttempt((n) => n + 1); }} /> : null}
        <ActionButton label="Return Home" variant="quiet" onPress={() => router.dismissTo('/')} />
      </Screen>
    );
  }

  return <SavedPractice detail={detail} />;
}

function SavedPractice({ detail }: { detail: SessionDetail }) {
  const { steps, stepIndex, responses, finished, busy, saveError, updateResponse,
    autosave, moveTo, finish, returnHome } = usePracticeSession(detail);
  const capacityLabel = capacityOptions.find((option) => option.id === detail.session.capacity)!.label;

  if (finished) {
    return (
      <Screen key="finished" includeBottomInset>
        <AppText variant="supporting" tone="accent">Today’s Practice</AppText>
        <PracticeHeading>You’re done for today.</PracticeHeading>
        <AppText tone="secondary">You can return whenever you’re ready.</AppText>
        <ReflectionSummary steps={steps} responses={responses} capacityLabel={capacityLabel} />
        <ActionButton label="Return Home" onPress={returnHome} />
      </Screen>
    );
  }

  const step = steps[stepIndex];
  const previous = steps[stepIndex - 1];
  const next = steps[stepIndex + 1];

  return (
    <Screen
      key={step.id}
      includeBottomInset
      avoidKeyboard
      header={
        <View style={styles.leave}>
          <ActionButton
            label="‹ Leave"
            accessibilityLabel="Leave practice and return Home"
            variant="quiet"
            disabled={busy}
            onPress={returnHome}
          />
        </View>
      }>
      <View style={styles.heading}>
        <AppText variant="supporting" tone="accent">Today’s Practice</AppText>
        <AppText variant="supporting" tone="secondary">{capacityLabel}</AppText>
        <PracticeHeading>{step.title}</PracticeHeading>
      </View>

      {step.kind === 'scripture' ? <ScriptureBlock passage={getScripturePassage(step.passageId)} /> : null}
      {step.kind === 'context' ? (
        <View style={styles.content}>
          <AppText variant="supporting" tone="secondary">Explanatory content · not Scripture</AppText>
          <AppText>{step.text}</AppText>
        </View>
      ) : null}
      {step.kind === 'reflection' || step.kind === 'prayer' ? (
        <View style={styles.content}>
          <AppText variant="supporting" tone="secondary">
            {step.kind === 'prayer' ? 'Prayer prompt' : 'Reflection prompt'}
          </AppText>
          <AppText>{step.prompt}</AppText>
          <ReflectionInput
            stepTitle={step.title}
            prompt={step.prompt}
            value={responses[step.id] ?? ''}
            onChangeText={(value) => updateResponse(step.id, value)}
            onBlur={() => { void autosave(); }}
            editable={!busy}
          />
        </View>
      ) : null}

      {saveError ? (
        <AppText accessibilityRole="alert">Couldn’t save yet. Your writing is still here. Please try again.</AppText>
      ) : null}
      {busy ? <AppText variant="supporting" accessibilityLiveRegion="polite">Saving on this device…</AppText> : null}
      <View style={styles.navigation}>
        <ActionButton
          label={next ? `Continue to ${next.title}` : 'Finish for today'}
          disabled={busy}
          onPress={next ? () => { void moveTo(stepIndex + 1); } : () => { void finish('final'); }}
        />
        {previous ? (
          <ActionButton
            label={`Back to ${previous.title}`}
            variant="secondary"
            disabled={busy}
            onPress={() => moveTo(stepIndex - 1)}
          />
        ) : null}
        {next ? <ActionButton label="Finish here for today" variant="quiet" disabled={busy} onPress={() => { void finish('chosen'); }} /> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  leave: { alignSelf: 'flex-start' },
  heading: { gap: spacing.sm },
  content: { gap: spacing.lg },
  navigation: { gap: spacing.md },
});
