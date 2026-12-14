import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { Screen } from '@/components/screen';
import { FollowUpReflections } from '@/features/journal/follow-up-reflections';
import { WritingBoundary } from '@/features/journal/writing-boundary';
import { SavedResponse } from '@/features/history/saved-response';
import { SessionMetadata } from '@/features/history/session-metadata';
import { PracticeHeading } from '@/features/practice/practice-heading';
import type { SessionDetail } from '@/features/practice/session-types';
import { practiceRepository } from '@/lib/database/repository';

export function ReflectionScreen({ sessionId }: { sessionId: number | null }) {
  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [error, setError] = useState(false);
  const request = useRef(0);

  const read = useCallback(async () => {
    if (!sessionId) throw new Error('Missing session.');
    const saved = await practiceRepository.getSession(sessionId);
    if (!saved) throw new Error('Session not found.');
    return saved;
  }, [sessionId]);

  const reload = useCallback(() => {
    const current = ++request.current;
    setError(false);
    setDetail(null);
    void read().then((saved) => { if (current === request.current) setDetail(saved); })
      .catch(() => { if (current === request.current) setError(true); });
  }, [read]);
  useFocusEffect(useCallback(() => { reload(); return () => { request.current++; }; }, [reload]));

  return (
    <WritingBoundary><Screen avoidKeyboard header={
      <View style={styles.back}>
        <ActionButton label="‹ History" accessibilityLabel="Back to History" variant="quiet" onPress={() => router.dismissTo('/history')} />
      </View>
    }>
      <PracticeHeading>Your reflection</PracticeHeading>
      {!detail ? (
        <>
          <AppText accessibilityLiveRegion="polite">{error ? 'Couldn’t open this reflection yet. Please try again.' : 'Opening your reflection…'}</AppText>
          {error ? <ActionButton label="Try again" onPress={reload} /> : null}
        </>
      ) : (
        <>
          <SessionMetadata session={detail.session} />
          {detail.session.status === 'completed' ? (
            <>
              {detail.responses.filter((response) => response.text.trim() || response.originalText.trim() || response.revisionId !== null || response.pendingText !== null).map((response) => (
                <SavedResponse key={response.id} sessionId={detail.session.id} response={response}
                  onSaved={async () => setDetail(await read())} />
              ))}
              {detail.journalEntryId ? <FollowUpReflections entryId={detail.journalEntryId} /> : null}
            </>
          ) : (
            <ActionButton label="Continue practice" onPress={() => router.replace({ pathname: '/practice', params: { sessionId: detail.session.id } })} />
          )}
        </>
      )}
    </Screen></WritingBoundary>
  );
}

const styles = StyleSheet.create({ back: { alignSelf: 'flex-start' } });
