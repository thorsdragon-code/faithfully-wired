import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { useRecordingRevision } from '@/features/church/audio/recording-context';
import type { ChurchJournalItem } from '@/features/church/church-types';
import { journalDate } from '@/features/journal/journal-types';
import { parseSessionId } from '@/features/practice/session-types';
import { churchRepository } from '@/lib/database/repository';
import { colors, layout, spacing } from '@/theme/tokens';

export function ChurchJournalScreen() {
  const { savedSessionId } = useLocalSearchParams<{ savedSessionId?: string | string[] }>();
  const savedId = parseSessionId(savedSessionId);
  const [sessions, setSessions] = useState<ChurchJournalItem[]>([]);
  const revision = useRecordingRevision();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const request = useRef(0);
  const load = useCallback(() => {
    const current = ++request.current;
    setLoading(true); setError(false);
    void churchRepository.listSessions().then((saved) => { if (current === request.current) setSessions(saved); })
      .catch(() => { if (current === request.current) setError(true); }).finally(() => { if (current === request.current) setLoading(false); });
  }, []);
  useFocusEffect(useCallback(() => {
    void revision;
    load();
    return () => { request.current++; };
  }, [load, revision]));
  const saved = sessions.find((item) => item.id === savedId && item.status === 'ended');
  const others = saved ? sessions.filter((item) => item.id !== savedId) : sessions;
  return <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
    <FlatList key={savedId ?? 'list'} data={others} keyExtractor={(session) => String(session.id)} contentContainerStyle={styles.content}
      ListHeaderComponent={<View style={styles.header}>
        <View style={styles.back}><ActionButton label="‹ Church" accessibilityLabel="Back to Church" variant="quiet" onPress={() => router.dismissTo('/church')} /></View>
        <AppText variant="title" accessibilityRole="header">Church Journal</AppText>
        <AppText tone="secondary">Find sermon notes, audio and reflections here.</AppText>
        {loading ? <AppText accessibilityLiveRegion="polite">Opening Church Journal…</AppText> : null}
        {error ? <><AppText accessibilityRole="alert">Couldn’t open Church Journal yet. Please try again.</AppText>
          <ActionButton label="Try again" variant="secondary" onPress={load} /></> : null}
        {!loading && !error && !sessions.length ? <AppText>No Church sessions saved yet.</AppText> : null}
        {saved ? <SessionLink item={saved} justSaved /> : null}
        {saved && others.length ? <AppText accessibilityRole="header" variant="brand">Other sessions</AppText> : null}
      </View>}
      ItemSeparatorComponent={SessionSpacing}
      renderItem={({ item, index }) => <SessionLink item={item} sameMinute={[others[index - 1], others[index + 1]].some(
        (neighbor) => neighbor && neighbor.startedAt.slice(0, 16) === item.startedAt.slice(0, 16)
      )} />}
    />
  </SafeAreaView>;
}

function SessionLink({ item, justSaved, sameMinute }: { item: ChurchJournalItem; justSaved?: boolean; sameMinute?: boolean }) {
  const details = [
    justSaved ? 'Open saved record' : null,
    item.title,
    journalDate(item.startedAt, true),
    sameMinute ? `Record ${item.id}` : null,
    item.recordingCount ? `Audio details (${item.recordingCount})` : null,
    item.status === 'active' ? 'Available to resume' : null,
  ].filter(Boolean);
  return <ActionButton variant={justSaved ? 'primary' : 'secondary'} label={details.join('\n')}
    accessibilityLabel={`${justSaved ? '' : 'Open '}${details.join('. ')}`}
    onPress={() => router.navigate({ pathname: '/church-record', params: { sessionId: item.id } })} />;
}
function SessionSpacing() { return <View style={styles.separator} />; }
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { width: '100%', maxWidth: layout.contentMaxWidth, alignSelf: 'center', padding: spacing.xl, paddingBottom: spacing.xxxl },
  header: { gap: spacing.xl, marginBottom: spacing.xl }, back: { alignSelf: 'flex-start' }, separator: { height: spacing.lg },
});
