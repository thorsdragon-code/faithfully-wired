import { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import type { TranscriptResult } from '@/lib/database/transcription-repository';
import { spacing } from '@/theme/tokens';
import { useSpeechState } from './recording-context';
import type { SermonRecording } from './recording-types';
import type { TranscriptionService } from './transcription';

export function SpeechSetup({ service }: { service: TranscriptionService }) {
  const { availability, storageError } = useSpeechState();
  if (storageError || availability === 'error') return <>
    <AppText tone="secondary">{storageError ? 'Couldn’t update the transcript. Check device storage.'
      : 'Couldn’t prepare on-device speech. Recording still works.'}</AppText>
    <ActionButton label="Retry on-device speech" variant="secondary" onPress={() => void service.run()} />
  </>;
  if (availability === 'download') return <>
    <AppText tone="secondary" variant="supporting">
      Load the English speech model from your PC over local Wi-Fi (72 MB). Leave the app open.
    </AppText>
    <ActionButton label="Load speech model" variant="secondary" onPress={() => void service.download()} />
  </>;
  if (availability === 'unsupported') return <AppText tone="secondary">US English transcription is unavailable on this device. You can still record and write.</AppText>;
  if (availability === 'downloading') return <AppText accessibilityLiveRegion="polite">Loading the local speech model…</AppText>;
  return <AppText variant="supporting" tone="secondary">{availability === 'ready' ? 'English speech model ready.' : 'Checking speech model…'}</AppText>;
}

type Props = { item: SermonRecording; label: string; service: TranscriptionService; blocked: boolean };

export function TranscriptControls({ item, label, service, blocked }: Props) {
  const status = item.transcriptionStatus;
  const { activeId, availability, storageError } = useSpeechState();
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);
  const [result, setResult] = useState<TranscriptResult | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [readError, setReadError] = useState(false);
  useEffect(() => {
    if (status !== 'ready') return;
    let current = true;
    void service.read(item.id).then((saved) => {
      if (current) { setResult(saved); setReadError(!saved); }
    }).catch(() => { if (current) setReadError(true); });
    return () => { current = false; };
  }, [item.id, status, service, attempt]);

  async function change(clear: boolean) {
    if (working) return;
    setWorking(true);
    setFailed(false);
    try {
      if (clear) {
        await service.clear(item.id);
        setResult(null);
        setExpanded(false);
      } else await service.request(item.id);
    } catch { setFailed(true); }
    finally { setWorking(false); }
  }
  function confirmClear() {
    Alert.alert('Delete transcript and draft notes?', 'This removes the automatic text for this recording. Your own writing and any saved audio stay here.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete text', style: 'destructive', onPress: () => { void change(true); } },
    ]);
  }

  if (status !== 'ready' && (!item.relativeFilePath || !['saved', 'interrupted'].includes(item.status))) return null;
  const retry = status === 'empty' || status === 'failed';
  const action = retry ? 'Retry transcription' : item.status === 'interrupted' ? 'Transcribe partial audio' : 'Transcribe on this iPhone';
  return <View style={styles.group}>
    {status === 'ready' ? <>
      {readError ? <>
        <AppText accessibilityRole="alert">Couldn’t open the saved text.</AppText>
        <ActionButton label="Retry opening text" variant="secondary" onPress={() => { setReadError(false); setAttempt((n) => n + 1); }} />
      </> : result ? <>
        <AppText variant="label" accessibilityRole="header">Automatic transcript</AppText>
        <AppText variant="supporting" tone="secondary">Speech recognition can miss words or change meaning. Check the audio before quoting.</AppText>
        <ActionButton label={expanded ? 'Hide transcript' : 'Show transcript'} variant="secondary"
          accessibilityLabel={`${expanded ? 'Hide' : 'Show'} transcript, recording ${label}`}
          expanded={expanded} onPress={() => setExpanded(!expanded)} />
        {expanded ? <AppText selectable>{result.transcript}</AppText> : null}
        <AppText variant="label" accessibilityRole="header">Draft notes</AppText>
        <AppText variant="supporting" tone="secondary">{result.notes.length
          ? 'Selected excerpts from the transcript. Review them in context.'
          : 'There wasn’t enough clear text to select excerpts.'}</AppText>
        {result.notes.map((note, index) => <AppText selectable key={index}>• {note}</AppText>)}
      </> : <AppText tone="secondary">Opening text…</AppText>}
      <ActionButton label="Delete transcript and draft notes" accessibilityLabel={`Delete transcript and draft notes, recording ${label}`}
        onPress={confirmClear} disabled={working} variant="quiet" />
    </> : status === 'queued' ? <>
      <AppText accessibilityLiveRegion="polite">{activeId === item.id ? 'Transcribing on this iPhone…'
        : blocked ? 'Transcription will continue after recording.' : 'Waiting for on-device transcription.'}</AppText>
      {!blocked ? <SpeechSetup service={service} /> : null}
      <ActionButton label="Cancel transcription" accessibilityLabel={`Cancel transcription, recording ${label}`}
        onPress={() => void change(true)} disabled={working} variant="quiet" />
    </> : blocked ? null : <>
      {retry ? <AppText accessibilityLiveRegion="polite" tone="secondary">{status === 'empty'
        ? 'No clear speech was detected.' : 'Couldn’t transcribe this audio. You can still use your notes.'}</AppText> : null}
      {availability === 'ready' && !storageError ? <ActionButton label={action} variant="secondary"
        accessibilityLabel={`${action}, recording ${label}`} disabled={working} onPress={() => void change(false)} />
        : <SpeechSetup service={service} />}
    </>}
    {failed ? <AppText accessibilityRole="alert">Couldn’t update this transcript. Please try again.</AppText> : null}
  </View>;
}
const styles = StyleSheet.create({ group: { gap: spacing.md } });
