import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { journalDate } from '@/features/journal/journal-types';
import { recordingRepository } from '@/lib/database/repository';
import { borders, colors, spacing } from '@/theme/tokens';
import { playbackSource } from './playback-time';
import { useRecordingController, useRecordingOwner, useRecordingPhase, useRecordingRevision, useSpeechState } from './recording-context';
import { TranscriptControls } from './transcript-controls';
import { recordingFiles } from './recording-files';
import { RecordingPlayback } from './recording-playback';
import { recordingTime, type SermonRecording } from './recording-types';

export function SermonRecordings({ sessionId }: { sessionId: number }) {
  const [items, setItems] = useState<SermonRecording[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [error, setError] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);
  const working = useRef(false);
  const request = useRef(0);
  const controller = useRecordingController();
  const revision = useRecordingRevision();
  const { revision: textRevision } = useSpeechState();
  const phase = useRecordingPhase();
  const blocked = useRecordingOwner() !== null || phase === 'stopping' ||
    (phase === 'error' && controller?.getSnapshot().needsRetry);
  const load = useCallback(() => {
    const version = ++request.current;
    void recordingRepository.list(sessionId, true).then((records) => {
      if (request.current === version) { setItems(records); setError(false); }
    }).catch(() => { if (request.current === version) setError(true); });
  }, [sessionId]);
  useFocusEffect(useCallback(() => {
    void revision;
    void textRevision;
    load();
    return () => { request.current++; };
  }, [load, revision, textRevision]));

  async function remove(id: number) {
    if (!controller || working.current) return;
    working.current = true; setDeleting(id); setError(false);
    try {
      await controller.deleteRecording(id);
      load();
    } catch { setError(true); }
    finally { working.current = false; setDeleting(null); }
  }

  function confirmDelete(id: number, label: string) {
    Alert.alert(`Delete recording ${label}?`,
      'Only this audio file will be removed. Any saved transcript, draft notes, your writing and other recordings stay here.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete Recording', style: 'destructive', onPress: () => { void remove(id); } },
      ]);
  }

  if (!items.length && !error) return null;
  const open = items.find((item) => item.id === selected) ??
    items.find((item) => item.relativeFilePath && ['saved', 'interrupted'].includes(item.status));
  return <View style={styles.section}>
    <AppText variant="brand" accessibilityRole="header">Sermon audio</AppText>
    {blocked ? <AppText tone="secondary">Playback and deletion are available after recording stops and saves.</AppText> : null}
    {!controller ? <AppText tone="secondary">Open the iOS or Android app to listen to recordings on that device.</AppText> : null}
    {items.map((item, index) => {
      const pending = item.status === 'recording' || item.status === 'preparing';
      const label = `${index + 1} · ${journalDate(item.createdAt, true)}`;
      const removed = item.status === 'deleted';
      const duration = recordingTime(item.durationMillis);
      return <View key={item.id} style={styles.item}>
        <AppText variant="label" accessibilityRole="header">Recording {label}</AppText>
        {removed ? <AppText tone="secondary">Audio deleted.</AppText>
          : pending ? <AppText tone="secondary">Recording hasn’t been finalized.</AppText>
          : item.status === 'deleting' ? <AppText>Deletion hasn’t finished. Retry Delete Recording.</AppText>
          : <>
            {!item.relativeFilePath ? <AppText tone="secondary">Audio file unavailable.</AppText>
              : item.status === 'interrupted' || item.status === 'unavailable'
                ? <AppText tone="secondary">{item.status === 'interrupted' ? 'Interrupted. ' : ''}The file may be partial or unplayable.</AppText> : null}
            {!blocked && item.relativeFilePath && deleting !== item.id && controller ? (
              open?.id === item.id ? <SelectedAudio item={item} label={label} /> :
                <ActionButton label={`Open recording ${index + 1} · ${item.status === 'saved' ? duration : 'last known ' + duration}`}
                  variant="secondary" onPress={() => setSelected(item.id)} />
            ) : null}
          </>}
        {controller?.transcription && !pending && item.status !== 'deleting' ?
          <TranscriptControls item={item} service={controller.transcription} label={label} blocked={!!blocked} /> : null}
        {!removed && !pending && controller && !blocked ? <ActionButton label={deleting === item.id ? 'Deleting recording…' : 'Delete Recording'}
          variant="quiet" accessibilityLabel={`Delete recording ${label}`} disabled={deleting !== null}
          onPress={() => confirmDelete(item.id, label)} /> : null}
      </View>;
    })}
    {error ? <><AppText accessibilityRole="alert">Couldn’t update the recordings. Your notes are unchanged.</AppText>
      <ActionButton label="Refresh recordings" variant="secondary" onPress={load} /></> : null}
  </View>;
}

// Only the selected segment needs filesystem access and a native player.
function SelectedAudio({ item, label }: { item: SermonRecording; label: string }) {
  // A transcript update must not remount the player or reset the listener's position.
  const { relativeFilePath, status } = item;
  const [uri, setUri] = useState<string | null | undefined>(undefined);
  const [retry, setRetry] = useState(0);
  useFocusEffect(useCallback(() => {
    void retry;
    let current = true;
    setUri(undefined);
    void recordingFiles.inspect(relativeFilePath).then((file) => {
      if (current) setUri(playbackSource({ relativeFilePath, status }, file));
    }).catch(() => { if (current) setUri(null); });
    return () => { current = false; };
  }, [relativeFilePath, status, retry]));

  if (uri === undefined) return <AppText tone="secondary">Checking audio…</AppText>;
  if (!uri) return <>
    <AppText tone="secondary">Audio unavailable on this device. Last known duration {recordingTime(item.durationMillis)}.</AppText>
    <ActionButton label="Check file again" variant="secondary" onPress={() => setRetry((value) => value + 1)} />
  </>;
  return <RecordingPlayback uri={uri} label={label} />;
}

const styles = StyleSheet.create({
  section: { gap: spacing.md, borderTopWidth: borders.thin, borderTopColor: colors.border, paddingTop: spacing.lg },
  item: { gap: spacing.sm },
});
