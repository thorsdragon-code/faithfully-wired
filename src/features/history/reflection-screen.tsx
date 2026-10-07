import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { Screen } from '@/components/screen';
import { FollowUpReflection } from '@/features/history/follow-up-reflection';
import { SavedResponse } from '@/features/history/saved-response';
import { SessionMetadata } from '@/features/history/session-metadata';
import { PracticeHeading } from '@/features/practice/practice-heading';
import type { SessionDetail } from '@/features/practice/session-types';
import { practiceRepository } from '@/lib/database/repository';

export function ReflectionScreen({ sessionId }: { sessionId: number | null }) {
  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const read = useCallback(async () => {
    if (!sessionId) throw new Error('Missing session.');
    const saved = await practiceRepository.getSession(sessionId);
    if (!saved) throw new Error('Session not found.');
    return saved;
  }, [sessionId]);

  useEffect(() => {
    let current = true;
    void read().then((saved) => { if (current) setDetail(saved); })
      .catch(() => { if (current) setError(true); });
    return () => { current = false; };
  }, [read, attempt]);

  return (
    <Screen includeBottomInset avoidKeyboard header={
      <View style={styles.back}>
        <ActionButton label="‹ History" accessibilityLabel="Back to History" variant="quiet" onPress={() => router.dismissTo('/history')} />
      </View>
    }>
      <PracticeHeading>Your reflection</PracticeHeading>
      {!detail ? (
        <>
          <AppText accessibilityLiveRegion="polite">{error ? 'Couldn’t open this reflection yet. Please try again.' : 'Opening your reflection…'}</AppText>
          {error ? <ActionButton label="Try again" onPress={() => { setError(false); setAttempt((n) => n + 1); }} /> : null}
        </>
      ) : (
        <>
          <SessionMetadata session={detail.session} />
          {detail.session.status === 'completed' ? (
            <>
              {detail.responses.filter((response) => response.text.trim() || response.originalText.trim() || response.revisionId !== null).map((response) => (
                <SavedResponse key={response.id} sessionId={detail.session.id} response={response}
                  onSaved={async () => setDetail(await read())} />
              ))}
              <FollowUpReflection sessionId={detail.session.id} initialText={detail.followUp} />
            </>
          ) : (
            <ActionButton label="Continue practice" onPress={() => router.replace({ pathname: '/practice', params: { sessionId: detail.session.id } })} />
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ back: { alignSelf: 'flex-start' } });
