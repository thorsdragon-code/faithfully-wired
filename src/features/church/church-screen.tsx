import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { Screen } from '@/components/screen';
import { useRecordingOwner } from '@/features/church/audio/recording-context';
import { churchStages, type ChurchSessionListItem } from '@/features/church/church-types';
import { journalDate } from '@/features/journal/journal-types';
import { churchRepository } from '@/lib/database/repository';
import { spacing } from '@/theme/tokens';

type Landing = { previous: ChurchSessionListItem | null; owner: ChurchSessionListItem | null };

function describe(session: ChurchSessionListItem) {
  const stage = churchStages.find((item) => item.id === session.currentStage);
  return `${journalDate(session.startedAt, true)} · ${stage?.label}`;
}

export function ChurchScreen() {
  const ownerId = useRecordingOwner();
  const [landing, setLanding] = useState<Landing | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const opening = useRef(false);
  const focused = useRef(false);
  const request = useRef(0);
  const load = useCallback(() => {
    const current = ++request.current;
    setError(false);
    setLanding(null);
    void Promise.all([
      churchRepository.mostRecentResumable(),
      ownerId ? churchRepository.sessionSummary(ownerId) : null,
    ]).then(([previous, owner]) => {
      if (current === request.current) setLanding({ previous, owner });
    }).catch(() => { if (current === request.current) setError(true); });
  }, [ownerId]);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    load();
    return () => { request.current++; focused.current = false; };
  }, [load]));

  async function open(target: 'prepare' | 'sermon' | number) {
    if (opening.current || !landing) return;
    opening.current = true;
    setBusy(true);
    setError(false);
    try {
      const sessionId = typeof target === 'number' ? target : await churchRepository.createSession(target);
      if (focused.current) router.navigate({ pathname: '/church-session', params: { sessionId } });
    } catch {
      if (focused.current) setError(true);
    } finally {
      // Keep the lock through the navigation dispatch, even on a very fast double tap.
      requestAnimationFrame(() => { opening.current = false; setBusy(false); });
    }
  }

  const previous = landing?.previous;
  const owner = landing?.owner;
  return <Screen>
    <View style={styles.group}>
      <AppText variant="title" accessibilityRole="header">Church Mode</AppText>
      {!landing && !error ? <AppText tone="secondary">Opening Church Mode…</AppText> : null}
      {owner ? <>
        <AppText>{describe(owner)}</AppText>
        <ActionButton label="Return to recording session" disabled={busy} onPress={() => void open(owner.id)} />
      </> : null}
      {previous && previous.id !== owner?.id ? <>
        <AppText>{describe(previous)}</AppText>
        <ActionButton label="Resume Church Mode" variant={owner ? 'secondary' : 'primary'}
          accessibilityLabel={`Resume Church Mode, ${describe(previous)}`} disabled={busy} onPress={() => void open(previous.id)} />
      </> : null}
      {landing ? <>
        {previous || owner ? <AppText tone="secondary">A new session keeps earlier visits separate.</AppText> : null}
        <ActionButton label={previous || owner ? 'Open Sermon in a new session' : 'Open Sermon'}
          variant={previous || owner ? 'secondary' : 'primary'} disabled={busy} onPress={() => void open('sermon')} />
        <ActionButton label={previous || owner ? 'Start new session at Prepare' : 'Begin Church Mode'}
          variant="secondary" disabled={busy} onPress={() => void open('prepare')} />
      </> : null}
      {error ? <><AppText accessibilityRole="alert">Couldn’t open Church Mode yet. Please try again.</AppText>
        <ActionButton label="Try again" variant="secondary" onPress={load} /></> : null}
    </View>
    <View style={styles.journal}>
      <ActionButton label="Church Journal" variant="secondary" disabled={busy} onPress={() => router.navigate('/church-journal')} />
      <AppText variant="supporting" tone="secondary">Find sermon notes, recordings and earlier visits here.</AppText>
    </View>
  </Screen>;
}

const styles = StyleSheet.create({
  group: { gap: spacing.lg },
  journal: { gap: spacing.sm },
});
