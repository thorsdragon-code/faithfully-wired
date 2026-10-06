import { router } from 'expo-router';
import { useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { Screen } from '@/components/screen';
import { capacityOptions, type Capacity } from '@/features/capacity/capacity';
import { practiceSteps } from '@/features/practice/practice-content';
import { PracticeHeading } from '@/features/practice/practice-heading';
import { ReflectionInput } from '@/features/practice/reflection-input';
import { ReflectionSummary } from '@/features/practice/reflection-summary';
import { getScripturePassage } from '@/features/practice/scripture';
import { ScriptureBlock } from '@/features/practice/scripture-block';
import { spacing } from '@/theme/tokens';

function returnHome() {
  Keyboard.dismiss();
  router.dismissTo('/');
}

export function PracticeScreen({ capacity }: { capacity: Capacity | null }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [finished, setFinished] = useState(false);

  function finish() {
    Keyboard.dismiss();
    setFinished(true);
  }

  function moveTo(index: number) {
    Keyboard.dismiss();
    setStepIndex(index);
  }

  if (!capacity) {
    return (
      <Screen includeBottomInset>
        <PracticeHeading>Today’s Practice</PracticeHeading>
        <AppText>Choose your capacity on Home to begin today’s practice.</AppText>
        <ActionButton label="Return Home" onPress={returnHome} />
      </Screen>
    );
  }

  const steps = practiceSteps[capacity];
  const capacityLabel = capacityOptions.find((option) => option.id === capacity)!.label;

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
            onChangeText={(value) => setResponses((current) => ({ ...current, [step.id]: value }))}
          />
        </View>
      ) : null}

      <View style={styles.navigation}>
        <ActionButton
          label={next ? `Continue to ${next.title}` : 'Finish for today'}
          onPress={next ? () => moveTo(stepIndex + 1) : finish}
        />
        {previous ? (
          <ActionButton
            label={`Back to ${previous.title}`}
            variant="secondary"
            onPress={() => moveTo(stepIndex - 1)}
          />
        ) : null}
        {next ? <ActionButton label="Finish here for today" variant="quiet" onPress={finish} /> : null}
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
