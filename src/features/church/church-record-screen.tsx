import { router, useFocusEffect } from 'expo-router';
import { type ReactNode, useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { EditableTitle } from '@/components/editable-title';
import { Screen } from '@/components/screen';
import { capacityOptions } from '@/features/capacity/capacity';
import type { ChurchSession } from '@/features/church/church-types';
import { SermonRecordings } from '@/features/church/audio/sermon-recordings';
import { journalDate } from '@/features/journal/journal-types';
import { useWritingBoundary, WritingBoundary } from '@/features/journal/writing-boundary';
import { churchRepository } from '@/lib/database/repository';
import { borders, colors, spacing } from '@/theme/tokens';

export function ChurchRecordScreen({ sessionId }: { sessionId: number | null }) {
  const [session, setSession] = useState<ChurchSession | null>(null);
  const [error, setError] = useState(false);
  const request = useRef(0);
  const load = useCallback(() => {
    const current = ++request.current;
    setSession(null);
    setError(false);
    void churchRepository.getSession(sessionId ?? -1).then((saved) => {
      if (!saved) throw new Error('Session not found.');
      if (current === request.current) setSession(saved);
    }).catch(() => { if (current === request.current) setError(true); });
  }, [sessionId]);
  useFocusEffect(useCallback(() => { load(); return () => { request.current++; }; }, [load]));

  return <WritingBoundary><Screen avoidKeyboard header={<View style={styles.back}>
    <ActionButton label="‹ Church Journal" accessibilityLabel="Back to Church Journal" variant="quiet" onPress={() => router.dismissTo('/church-journal')} />
  </View>}>
    {!session ? <AppText variant="title" accessibilityRole="header">Church Session</AppText> : null}
    {error ? <><AppText accessibilityRole="alert">Couldn’t open this record yet. Please try again.</AppText>
      <ActionButton label="Try again" variant="secondary" onPress={load} /></> : null}
    {!session && !error ? <AppText accessibilityLiveRegion="polite">Opening your Church session…</AppText> : null}
    {session ? <>
      <View style={styles.heading}>
        <EditableTitle key={session.id} title={session.title} fallback="Church Session"
          saveTitle={(title) => churchRepository.saveTitle(session.id, title)} />
        <AppText tone="secondary">{journalDate(session.startedAt, true)}</AppText>
      </View>
      {session.status === 'active' ? <SessionAction sessionId={session.id} /> : null}
      <SermonRecordings sessionId={session.id} />
      <SessionAction sessionId={session.id} editing />
      {session.sermonNotes.trim() ? <RecordSection title="Sermon Notes"><AppText selectable>{session.sermonNotes}</AppText></RecordSection> : null}
      {session.sleepQuality || session.selectedFocusSupports.length || session.preparationNotes.trim() ? <RecordSection title="Preparation">
        {session.sleepQuality ? <AppText>Sleep: {session.sleepQuality}</AppText> : null}
        {session.selectedFocusSupports.length ? <AppText>Focus supports: {session.selectedFocusSupports.map((support) => support.label).join(', ')}</AppText> : null}
        {session.preparationNotes.trim() ? <AppText selectable>{session.preparationNotes}</AppText> : null}
      </RecordSection> : null}
      {session.fellowshipCapacity || session.fellowshipNotes.trim() ? <RecordSection title="Fellowship">
        {session.fellowshipCapacity ? <AppText>Capacity: {capacityOptions.find((option) => option.id === session.fellowshipCapacity)!.label}</AppText> : null}
        {session.fellowshipNotes.trim() ? <AppText selectable>{session.fellowshipNotes}</AppText> : null}
      </RecordSection> : null}
      {session.postServiceState || session.decompressNotes.trim() || session.decompressionSupports.trim() ? <RecordSection title="After Church">
        {session.postServiceState ? <AppText>After-church state: {session.postServiceState}</AppText> : null}
        {session.decompressNotes.trim() ? <AppText selectable>{session.decompressNotes}</AppText> : null}
        {session.decompressionSupports.trim() ? <><AppText variant="label">What helps me decompress</AppText><AppText selectable>{session.decompressionSupports}</AppText></> : null}
      </RecordSection> : null}
    </> : null}
  </Screen></WritingBoundary>;
}

function SessionAction({ sessionId, editing }: { sessionId: number; editing?: boolean }) {
  const { flushAll } = useWritingBoundary();
  const pending = useRef(false);
  async function open() {
    if (pending.current) return;
    pending.current = true;
    try {
      // Pushing another route doesn't remove this one, so explicitly await pending title edits.
      if (await flushAll()) router.navigate({
        pathname: '/church-session', params: { sessionId, ...(editing ? { editing: '1' } : {}) },
      });
    } finally { pending.current = false; }
  }
  return <ActionButton label={editing ? 'Edit Church session' : 'Resume Church Mode'}
    variant={editing ? 'secondary' : 'primary'} onPress={() => { void open(); }} />;
}
function RecordSection({ title, children }: { title: string; children: ReactNode }) {
  return <View style={styles.section}><AppText variant="brand" accessibilityRole="header">{title}</AppText>{children}</View>;
}
const styles = StyleSheet.create({
  back: { alignSelf: 'flex-start' },
  heading: { gap: spacing.md },
  section: { gap: spacing.lg, borderTopWidth: borders.thin, borderTopColor: colors.border, paddingTop: spacing.xl },
});
