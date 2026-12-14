import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { ReflectionField } from '@/components/reflection-field';
import { useLocalWriting } from '@/features/journal/use-local-writing';
import type { SavedResponse as Response } from '@/features/practice/session-types';
import { practiceRepository } from '@/lib/database/repository';
import { borders, colors, spacing } from '@/theme/tokens';

export function SavedResponse({ sessionId, response, onSaved }: {
  sessionId: number;
  response: Response;
  onSaved: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);

  return (
    <View style={styles.section}>
      <AppText variant="brand" accessibilityRole="header">{response.stepLabel}</AppText>
      <AppText variant="supporting" tone="secondary">
        {response.stepType === 'prayer' ? 'Prayer prompt' : 'Reflection prompt'}
      </AppText>
      <AppText tone="secondary">{response.prompt}</AppText>
      {editing ? (
        <ResponseEdit sessionId={sessionId} response={response} onSaved={async () => { await onSaved(); setEditing(false); }} />
      ) : (
        <>
          <AppText selectable>{response.text.trim() ? response.text : 'No text in this version.'}</AppText>
          <ActionButton label="Edit response" accessibilityLabel={`Edit ${response.stepLabel} response`} variant="secondary" onPress={() => {
            setEditing(true);
          }} />
        </>
      )}
      {response.revisionId !== null || response.pendingText !== null ? (
        <View style={styles.controls}>
          <AppText variant="supporting" tone="secondary">Edited response · original kept</AppText>
          <ActionButton label={showOriginal ? 'Hide original response' : 'View original response'}
            accessibilityLabel={`${showOriginal ? 'Hide' : 'View'} original ${response.stepLabel} response`}
            variant="quiet" onPress={() => setShowOriginal((shown) => !shown)} />
          {showOriginal ? (
            <View style={styles.original}>
              <AppText variant="label">Original response</AppText>
              <AppText selectable>{response.originalText}</AppText>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function ResponseEdit({ sessionId, response, onSaved }: { sessionId: number; response: Response; onSaved: () => Promise<void> }) {
  const writing = useLocalWriting(response.text, (text) => practiceRepository.saveResponseDraft(sessionId, response.id, text));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function finish(commit: boolean) {
    if (busy) return;
    setBusy(true); setError(false);
    try {
      await writing.flush();
      if (commit) await practiceRepository.saveRevision(sessionId, response.id, writing.current());
      await onSaved();
    } catch { setError(true); }
    finally { setBusy(false); }
  }
  return <View style={styles.controls}>
    <ReflectionField label="Your response" accessibilityLabel={`Edit ${response.stepLabel} response. ${response.prompt}`}
      value={writing.value} onChangeText={writing.update} onBlur={writing.autosave} editable={!busy} />
    <AppText variant="supporting" tone="secondary">Your writing saves automatically. Saving changes keeps your original response.</AppText>
    {error || writing.status === 'error' ? <AppText accessibilityRole="alert">Couldn’t save this edit yet. Your writing is still here.</AppText> : null}
    <ActionButton label={busy ? 'Saving changes…' : 'Save changes'} disabled={busy} onPress={() => { void finish(true); }} />
    <ActionButton label="Close edit" variant="quiet" disabled={busy} onPress={() => { void finish(false); }} />
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: spacing.lg, borderTopWidth: borders.thin, borderTopColor: colors.border, paddingTop: spacing.xl },
  controls: { gap: spacing.md },
  original: { gap: spacing.md, padding: spacing.lg, backgroundColor: colors.surface },
});
