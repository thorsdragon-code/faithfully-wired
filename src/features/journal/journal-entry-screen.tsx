import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { EditableTitle } from '@/components/editable-title';
import { ReflectionField } from '@/components/reflection-field';
import { Screen } from '@/components/screen';
import { SessionMetadata } from '@/features/history/session-metadata';
import { FollowUpReflections } from '@/features/journal/follow-up-reflections';
import { journalDate, soapSections, type JournalEntry, type JournalWriting, type SoapSection } from '@/features/journal/journal-types';
import { PracticeResponseEditor } from '@/features/journal/practice-response-editor';
import { SaveStatus } from '@/features/journal/save-status';
import { useLocalWriting } from '@/features/journal/use-local-writing';
import { useWritingBoundary, WritingBoundary } from '@/features/journal/writing-boundary';
import { PracticeHeading } from '@/features/practice/practice-heading';
import type { SessionDetail } from '@/features/practice/session-types';
import { journalRepository, practiceRepository } from '@/lib/database/repository';
import { spacing } from '@/theme/tokens';

export function JournalEntryScreen({ entryId, isNewEntry = false }: { entryId: number | null; isNewEntry?: boolean }) {
  const [entry, setEntry] = useState<JournalEntry | null>(null);
  const [practice, setPractice] = useState<SessionDetail | null>(null);
  const [error, setError] = useState(false);
  const request = useRef(0);
  const reload = useCallback(() => {
    const current = ++request.current;
    setError(false);
    setEntry(null);
    async function load() {
      try {
        if (!entryId) throw new Error('Missing entry.');
        const saved = await journalRepository.getEntry(entryId);
        if (!saved) throw new Error('Entry not found.');
        const session = saved.linkedPracticeSessionId ? await practiceRepository.getSession(saved.linkedPracticeSessionId) : null;
        if (saved.source === 'practice' && session?.session.status !== 'completed') throw new Error('Practice not available.');
        if (current === request.current) { setPractice(session); setEntry(saved); }
      } catch { if (current === request.current) setError(true); }
    }
    void load();
  }, [entryId]);
  useFocusEffect(useCallback(() => { reload(); return () => { request.current++; }; }, [reload]));

  if (!entry) return (
    <Screen header={<BackToJournal />}>
      <PracticeHeading>Journal</PracticeHeading>
      <AppText accessibilityLiveRegion="polite">{error ? 'Couldn’t open this entry yet. Please try again.' : 'Opening your entry…'}</AppText>
      {error ? <ActionButton label="Try again" onPress={reload} /> : null}
    </Screen>
  );
  return <WritingBoundary>
    <EntryEditor key={entry.id} entry={entry} practice={practice} isNewEntry={isNewEntry} />
  </WritingBoundary>;
}

function EntryEditor({ entry, practice, isNewEntry }: {
  entry: JournalEntry; practice: SessionDetail | null; isNewEntry: boolean;
}) {
  const writing = useLocalWriting<JournalWriting>({ freeform: entry.freeform, scripture: entry.scripture,
    observation: entry.observation, application: entry.application, prayer: entry.prayer, currentSection: entry.currentSection },
  (value) => journalRepository.saveEntry(entry.id, entry.format, value));
  const { flushAll } = useWritingBoundary();
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const saving = useRef(false);
  const [title, setTitle] = useState(entry.title);
  const sectionIndex = soapSections.findIndex((section) => section.id === writing.value.currentSection);
  const section = soapSections[sectionIndex];
  // This is invocation context, not a stored draft/completion state.
  const newSoapEntry = isNewEntry && entry.format === 'soap';

  function update(field: keyof JournalWriting, value: string) {
    writing.update({ ...writing.current(), [field]: value });
  }

  async function moveSection(destination: SoapSection) {
    Keyboard.dismiss();
    if (!await flushAll()) return;
    update('currentSection', destination);
    writing.autosave();
  }

  async function save() {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setSaveError(false);
    Keyboard.dismiss();
    try {
      if (!await flushAll()) { setSaveError(true); return; }
      if (practice) await practiceRepository.savePendingRevisions(practice.session.id);
      router.dismissTo('/journal');
    } catch { setSaveError(true); }
    finally { saving.current = false; setBusy(false); }
  }

  return (
    <Screen key={entry.format === 'soap' ? section.id : entry.format} avoidKeyboard header={<BackToJournal />}>
      <View style={styles.group}>
        <AppText variant="brand" tone="accent" accessibilityRole="header">Journal</AppText>
        <AppText tone="secondary">{journalDate(entry.createdAt)}</AppText>
        <EditableTitle title={title} fallback={practice?.session.scriptureReference ?? journalDate(entry.createdAt)}
          saveTitle={async (next) => { await journalRepository.saveTitle(entry.id, next); setTitle(next); }} />
      </View>
      {entry.format === 'freeform' ? (
        <ReflectionField label="Your writing (optional)" lines={9} value={writing.value.freeform} editable={!busy}
          onChangeText={(text) => update('freeform', text)} onBlur={writing.autosave} />
      ) : entry.format === 'soap' ? (
        <View style={styles.group}>
          <PracticeHeading>{section.label}</PracticeHeading>
          {section.id === 'scripture' ? <AppText tone="secondary">Your own writing space for a reference, passage, or Scripture-related notes.</AppText> : null}
          <ReflectionField label={`${section.label} (optional)`} lines={8} value={writing.value[section.id]} editable={!busy}
            onChangeText={(text) => update(section.id, text)} onBlur={writing.autosave} />
        </View>
      ) : practice ? (
        <View style={styles.group}>
          <AppText variant="brand" accessibilityRole="header">Today’s Practice</AppText>
          <SessionMetadata session={practice.session} />
        </View>
      ) : null}
      {practice ? practice.responses.filter((response) => response.text.trim() || response.originalText.trim() || response.revisionId !== null || response.pendingText !== null)
        .map((response) => <PracticeResponseEditor key={response.id} sessionId={practice.session.id} response={response} editable={!busy} />) : null}
      <View style={styles.group}>
        {!newSoapEntry || section.id === 'prayer' ? (
          <ActionButton label={busy ? 'Saving…' : newSoapEntry ? 'Save & Return to Journal' : 'Save Changes'}
            disabled={busy} onPress={() => { void save(); }} />
        ) : null}
        <SaveStatus status={saveError ? 'error' : writing.status} />
        {entry.format === 'soap' ? <>
          {soapSections[sectionIndex + 1] ? <ActionButton label={`Next: ${soapSections[sectionIndex + 1].label}`}
            variant={newSoapEntry ? 'primary' : 'secondary'} disabled={busy} onPress={() => { void moveSection(soapSections[sectionIndex + 1].id); }} /> : null}
          {soapSections[sectionIndex - 1] ? <ActionButton label={`Back: ${soapSections[sectionIndex - 1].label}`}
            variant="quiet" disabled={busy} onPress={() => { void moveSection(soapSections[sectionIndex - 1].id); }} /> : null}
        </> : null}
      </View>
      <FollowUpReflections entryId={entry.id} />
    </Screen>
  );
}

function BackToJournal() {
  return <View style={styles.back}><ActionButton label="‹ Journal" accessibilityLabel="Back to Journal" variant="quiet"
    onPress={() => { Keyboard.dismiss(); router.dismissTo('/journal'); }} /></View>;
}

const styles = StyleSheet.create({ group: { gap: spacing.lg }, back: { alignSelf: 'flex-start' } });
