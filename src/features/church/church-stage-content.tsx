import type { ReactNode, Ref } from 'react';
import { StyleSheet, type TextInputInstance, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ReflectionField } from '@/components/reflection-field';
import { capacityOptions } from '@/features/capacity/capacity';
import { BreathingGuide } from '@/features/church/breathing-guide';
import { ChurchChoices, StageOption } from '@/features/church/church-choices';
import { postServiceChoices, sleepChoices, type ChurchWriting } from '@/features/church/church-types';
import { PreparationSupports, SelectedSupports } from '@/features/church/preparation-supports';
import { RecordingControls } from '@/features/church/audio/recording-controls';
import { spacing } from '@/theme/tokens';

export function ChurchStageContent({ sessionId, value, update, autosave, leadAction, busy, notesRef }: {
  notesRef: Ref<TextInputInstance>;
  sessionId: number;
  value: ChurchWriting;
  update: <K extends keyof ChurchWriting>(key: K, next: ChurchWriting[K]) => void;
  autosave: () => void;
  leadAction?: ReactNode;
  busy: boolean;
}) {
  switch (value.currentStage) {
    case 'prepare': return <>
      <PreparationSupports selected={value.selectedFocusSupports} disabled={busy} onChange={(next) => update('selectedFocusSupports', next)} />
      <View style={styles.options}>
        <StageOption label="sleep check-in">
          <ChurchChoices label="How was your sleep?" options={sleepChoices.map((id) => ({ id, label: id }))}
            selected={value.sleepQuality} disabled={busy} onSelect={(next) => update('sleepQuality', next)} />
        </StageOption>
        <StageOption label="preparation notes">
          <ReflectionField label="Anything you want to remember before church?" value={value.preparationNotes}
            editable={!busy} onChangeText={(next) => update('preparationNotes', next)} onBlur={autosave} />
        </StageOption>
      </View>
    </>;
    case 'arrive': return <>
      <AppText variant="brand">You can take a moment to settle in.</AppText>
      {leadAction}
      <BreathingGuide />
      <SelectedSupports selected={value.selectedFocusSupports} />
    </>;
    case 'worship': return <>
      <AppText variant="brand">Be present as you’re able.</AppText>
      {leadAction}
      <SelectedSupports selected={value.selectedFocusSupports} />
    </>;
    case 'sermon': return <>
      <RecordingControls sessionId={sessionId} disabled={busy} />
      <ReflectionField inputRef={notesRef} label="Sermon notes (optional)" placeholder="Write down anything you want to remember."
        lines={12} value={value.sermonNotes} editable={!busy}
        onChangeText={(next) => update('sermonNotes', next)} onBlur={autosave} />
    </>;
    case 'fellowship': return <>
      <Script label="If you need to leave" text="It was good talking with you. I’m going to head out." />
      <StageOption label="conversation examples">
        <Script label="Joining a conversation" text="Mind if I join you?" />
        <Script label="Starting a conversation" text="How has your week been?" />
        <Script label="Ending a conversation" text="Thanks for talking. I’m going to take a quiet moment." />
      </StageOption>
      <View style={styles.options}>
        <ChurchChoices label="How much capacity do you have for fellowship right now? (optional)" options={capacityOptions}
          selected={value.fellowshipCapacity} disabled={busy} onSelect={(next) => update('fellowshipCapacity', next)} />
        {value.fellowshipCapacity === 'very-little' ? <AppText>Going home is a valid choice. If you stay, you could sit with someone you trust.</AppText>
          : value.fellowshipCapacity === 'can-engage' ? <AppText>You could find a comfortable place to sit and let conversation happen naturally.</AppText>
            : value.fellowshipCapacity === 'go-deeper' ? <AppText>You could ask someone about their week or join a conversation.</AppText> : null}
      </View>
      <StageOption label="fellowship notes">
        <ReflectionField label="Anything you want to remember about fellowship today?" value={value.fellowshipNotes}
          editable={!busy} onChangeText={(next) => update('fellowshipNotes', next)} onBlur={autosave} />
      </StageOption>
    </>;
    case 'decompress': return <>
      <AppText variant="brand">Quiet rest is enough.</AppText>
      {leadAction}
      <View style={styles.options}>
        <BreathingGuide />
        <StageOption label="check-in">
          <ChurchChoices label="How would you describe your state now? (optional)" options={postServiceChoices.map((id) => ({ id, label: id }))}
            selected={value.postServiceState} disabled={busy} onSelect={(next) => update('postServiceState', next)} />
        </StageOption>
        <StageOption label="reflection">
          <AppText tone="secondary">How are you feeling now? What felt helpful today? Was anything especially difficult?</AppText>
          <ReflectionField label="After-church reflection (optional)" lines={6} value={value.decompressNotes}
            editable={!busy} onChangeText={(next) => update('decompressNotes', next)} onBlur={autosave} />
        </StageOption>
        <StageOption label="my decompression supports">
          <ReflectionField label="What helps you decompress? (optional)" value={value.decompressionSupports}
            placeholder="Perhaps quiet time, familiar music, time alone, or a comfortable space."
            editable={!busy} onChangeText={(next) => update('decompressionSupports', next)} onBlur={autosave} />
        </StageOption>
      </View>
    </>;
  }
}

function Script({ label, text }: { label: string; text: string }) {
  return <View style={styles.script}><AppText variant="label" accessibilityRole="header">{label}</AppText><AppText>{text}</AppText></View>;
}
const styles = StyleSheet.create({
  options: { gap: spacing.lg },
  script: { gap: spacing.sm },
});
