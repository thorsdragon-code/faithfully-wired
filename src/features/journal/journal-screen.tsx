import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { journalDate, type JournalListEntry } from '@/features/journal/journal-types';
import { journalRepository } from '@/lib/database/repository';
import { borders, colors, layout, radii, spacing, touchTargets } from '@/theme/tokens';

function openEntry(entryId: number) { router.navigate({ pathname: '/journal-entry', params: { entryId } }); }

export function JournalScreen() {
  const [entries, setEntries] = useState<JournalListEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState(false);
  const creatingRef = useRef(false);
  const focused = useRef(false);
  const request = useRef(0);
  const load = useCallback(async () => {
    const current = ++request.current;
    setLoading(true);
    setError(false);
    try {
      const saved = await journalRepository.listEntries();
      if (current === request.current) setEntries(saved);
    } catch { if (current === request.current) setError(true); }
    finally { if (current === request.current) setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => {
    focused.current = true;
    void load();
    return () => { focused.current = false; request.current += 1; };
  }, [load]));

  async function createEntry() {
    if (creatingRef.current) return;
    creatingRef.current = true;
    setCreating(true);
    setCreateError(false);
    try {
      const entryId = await journalRepository.createEntry();
      if (focused.current) router.navigate({ pathname: '/journal-entry', params: { entryId, newEntry: '1' } });
    } catch { if (focused.current) setCreateError(true); }
    finally { creatingRef.current = false; setCreating(false); }
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <FlatList data={entries} keyExtractor={(entry) => String(entry.id)}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <AppText variant="title" accessibilityRole="header">Journal</AppText>
            <View style={styles.explanation}>
              <AppText variant="brand" accessibilityRole="header">SOAP Journaling</AppText>
              <AppText tone="secondary">Write in any section — Scripture, Observation, Application or Prayer. You can add more later.</AppText>
            </View>
            <ActionButton label={creating ? 'Opening your entry…' : 'New Journal Entry'} disabled={creating}
              onPress={() => { void createEntry(); }} />
            <AppText variant="supporting" tone="secondary">Find sermon notes and audio in Church → Church Journal.</AppText>
            {createError ? <AppText accessibilityRole="alert">Couldn’t create an entry yet. Please try again.</AppText> : null}
            {loading ? <AppText accessibilityLiveRegion="polite">Opening Journal…</AppText> : null}
            {error ? (
              <>
                <AppText accessibilityRole="alert">Couldn’t open Journal yet. Please try again.</AppText>
                <ActionButton label="Try again" variant="secondary" onPress={() => { void load(); }} />
              </>
            ) : null}
            {!entries.length && !loading && !error ? (
              <View style={styles.empty}>
                <AppText variant="brand">No journal entries yet.</AppText>
                <AppText tone="secondary">When you want to write something down, your entries will appear here.</AppText>
              </View>
            ) : null}
          </View>
        }
        ItemSeparatorComponent={EntrySpacing}
        renderItem={({ item }) => <EntryRow entry={item} />}
      />
    </SafeAreaView>
  );
}

function EntryLabel({ entry }: { entry: JournalListEntry }) {
  return <View style={styles.label}>
    <AppText variant={entry.title ? 'supporting' : 'label'} tone={entry.title ? 'secondary' : 'primary'}>{journalDate(entry.createdAt)}</AppText>
    {entry.title ? <AppText variant="label">{entry.title}</AppText> : null}
  </View>;
}

function EntryRow({ entry }: { entry: JournalListEntry }) {
  const [focused, setFocused] = useState(false);
  return <Pressable accessibilityRole="button"
    accessibilityLabel={`Open journal entry. ${journalDate(entry.createdAt)}${entry.title ? `. ${entry.title}` : ''}`}
    onPress={() => openEntry(entry.id)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    style={({ pressed }) => [styles.row, pressed && styles.pressed, focused && styles.focused]}>
    <EntryLabel entry={entry} />
  </Pressable>;
}

function EntrySpacing() { return <View style={styles.separator} />; }

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { width: '100%', maxWidth: layout.contentMaxWidth, alignSelf: 'center',
    paddingHorizontal: spacing.xl, paddingTop: spacing.xxl, paddingBottom: spacing.xxxl },
  header: { gap: spacing.xl, marginBottom: spacing.lg },
  explanation: { gap: spacing.md },
  empty: { gap: spacing.md },
  label: { gap: spacing.sm },
  row: { padding: spacing.lg, minHeight: touchTargets.minimum, borderWidth: borders.thin, borderColor: colors.border,
    borderRadius: radii.control, backgroundColor: colors.surface },
  pressed: { backgroundColor: colors.pressed },
  focused: { outlineColor: colors.accent, outlineWidth: borders.strong, outlineOffset: spacing.xs },
  separator: { height: spacing.lg },
});
