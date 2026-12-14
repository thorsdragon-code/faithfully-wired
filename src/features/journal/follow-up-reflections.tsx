import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { ReflectionField } from '@/components/reflection-field';
import { journalDate, type FollowUp } from '@/features/journal/journal-types';
import { SaveStatus } from '@/features/journal/save-status';
import { useLocalWriting } from '@/features/journal/use-local-writing';
import { journalRepository } from '@/lib/database/repository';
import { borders, colors, spacing } from '@/theme/tokens';

export function FollowUpReflections({ entryId }: { entryId: number }) {
  const [notes, setNotes] = useState<FollowUp[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const creating = useRef(false);

  useEffect(() => {
    let current = true;
    void journalRepository.listFollowUps(entryId).then((saved) => {
      if (current) { setNotes(saved); setLoaded(true); }
    }).catch(() => { if (current) setError(true); });
    return () => { current = false; };
  }, [entryId, attempt]);

  async function add() {
    if (creating.current) return;
    creating.current = true;
    setBusy(true);
    setError(false);
    try {
      const note = await journalRepository.createFollowUp(entryId);
      setNotes((previous) => [...previous, note]);
    } catch { setError(true); }
    finally { creating.current = false; setBusy(false); }
  }

  return (
    <View style={styles.section}>
      <AppText variant="brand" accessibilityRole="header">Follow-up reflections</AppText>
      <AppText tone="secondary">Space for anything you’d like to add later.</AppText>
      {notes.map((note, index) => <FollowUpEditor key={note.id} note={note} position={index + 1} />)}
      {!loaded && !error ? <AppText>Opening your reflections…</AppText> : null}
      {error ? (
        <>
          <AppText accessibilityRole="alert">Couldn’t open a follow-up yet. Please try again.</AppText>
          {!loaded ? <ActionButton label="Try again" variant="secondary" onPress={() => { setError(false); setAttempt((n) => n + 1); }} /> : null}
        </>
      ) : null}
      {loaded ? <ActionButton label="Add a follow-up reflection" variant="secondary" disabled={busy} onPress={() => { void add(); }} /> : null}
    </View>
  );
}

function FollowUpEditor({ note, position }: { note: FollowUp; position: number }) {
  const writing = useLocalWriting(note.text, (text) => journalRepository.saveFollowUp(note.entryId, note.id, text));
  const date = journalDate(note.createdAt, true);
  return (
    <View style={styles.note}>
      <AppText variant="label" accessibilityRole="header">Follow-up — {date}</AppText>
      <ReflectionField label="Your follow-up (optional)" accessibilityLabel={`Follow-up reflection ${position}, ${date}`}
        value={writing.value} onChangeText={writing.update} onBlur={writing.autosave} />
      <ActionButton label="Save reflection" accessibilityLabel={`Save follow-up reflection ${position}, ${date}`}
        variant="secondary" onPress={writing.autosave} />
      <SaveStatus status={writing.status} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.xl, borderTopWidth: borders.thin, borderTopColor: colors.border, paddingTop: spacing.xl },
  note: { gap: spacing.lg },
});
