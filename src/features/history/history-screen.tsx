import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { capacityLabel, practiceDate, SessionMetadata } from '@/features/history/session-metadata';
import type { PracticeSession } from '@/features/practice/session-types';
import { practiceRepository } from '@/lib/database/repository';
import { borders, colors, layout, radii, spacing, touchTargets } from '@/theme/tokens';

export function HistoryScreen() {
  const [sessions, setSessions] = useState<PracticeSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const request = useRef(0);

  const load = useCallback(async () => {
    const current = ++request.current;
    setLoading(true);
    setError(false);
    try {
      const saved = await practiceRepository.listSessions();
      if (current === request.current) setSessions(saved);
    } catch {
      if (current === request.current) setError(true);
    } finally {
      if (current === request.current) setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void load();
    return () => { request.current += 1; };
  }, [load]));

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <FlatList
        data={sessions}
        keyExtractor={(session) => String(session.id)}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <AppText variant="title" accessibilityRole="header">History</AppText>
            <AppText tone="secondary">Revisit a reflection or continue a session from Today’s Practice. Come back whenever you like.</AppText>
            {loading ? <AppText accessibilityLiveRegion="polite">Opening History…</AppText> : null}
            {error ? (
              <View style={styles.message}>
                <AppText accessibilityRole="alert">Couldn’t open History yet. Please try again.</AppText>
                <ActionButton label="Try again" variant="secondary" onPress={() => { void load(); }} />
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={!loading && !error ? (
          <View style={styles.message}>
            <AppText variant="label">No saved practices yet.</AppText>
            <AppText tone="secondary">When you spend time in a practice, it will appear here.</AppText>
          </View>
        ) : undefined}
        ItemSeparatorComponent={HistorySpacing}
        renderItem={({ item }) => <HistoryCard session={item} />}
      />
    </SafeAreaView>
  );
}

function HistorySpacing() { return <View style={styles.separator} />; }

function HistoryCard({ session }: { session: PracticeSession }) {
  const [focused, setFocused] = useState(false);
  const completed = session.status === 'completed';
  const action = completed ? 'View reflection' : 'Continue';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${action}. ${practiceDate(session)}. ${session.scriptureReference}. ${session.translation}. Capacity: ${capacityLabel(session)}.`}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={() => router.navigate({ pathname: completed ? '/reflection' : '/practice', params: { sessionId: session.id } })}
      style={({ pressed }) => [styles.card, pressed && styles.pressed, focused && styles.focused]}>
      <SessionMetadata session={session} />
      <AppText variant="label" tone="accent">{action}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: {
    width: '100%', maxWidth: layout.contentMaxWidth, alignSelf: 'center',
    paddingHorizontal: spacing.xl, paddingTop: spacing.xxl, paddingBottom: spacing.xxxl,
  },
  header: { gap: spacing.lg, marginBottom: spacing.xxl },
  message: { gap: spacing.md },
  separator: { height: spacing.lg },
  card: {
    minHeight: touchTargets.minimum, gap: spacing.xl, padding: spacing.xl,
    borderWidth: borders.thin, borderColor: colors.border,
    borderRadius: radii.control, backgroundColor: colors.surface,
  },
  pressed: { backgroundColor: colors.pressed },
  focused: { outlineColor: colors.accent, outlineWidth: borders.strong, outlineOffset: spacing.xs },
});
