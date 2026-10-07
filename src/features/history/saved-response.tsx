import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { ReflectionField } from '@/components/reflection-field';
import type { SavedResponse as Response } from '@/features/practice/session-types';
import { practiceRepository } from '@/lib/database/repository';
import { borders, colors, spacing } from '@/theme/tokens';

export function SavedResponse({ sessionId, response, onSaved }: {
  sessionId: number;
  response: Response;
  onSaved: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(response.text);
  const [showOriginal, setShowOriginal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function save() {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      await practiceRepository.saveRevision(sessionId, response.id, draft);
      await onSaved();
      setEditing(false);
    } catch {
      setError(true);
    } finally { setBusy(false); }
  }

  return (
    <View style={styles.section}>
      <AppText variant="brand" accessibilityRole="header">{response.stepLabel}</AppText>
      <AppText variant="supporting" tone="secondary">
        {response.stepType === 'prayer' ? 'Prayer prompt' : 'Reflection prompt'}
      </AppText>
      <AppText tone="secondary">{response.prompt}</AppText>
      {editing ? (
        <View style={styles.controls}>
          <ReflectionField label="Your response" accessibilityLabel={`Edit ${response.stepLabel} response. ${response.prompt}`}
            value={draft} onChangeText={setDraft} editable={!busy} />
          <AppText variant="supporting" tone="secondary">Saving an edit keeps your original response.</AppText>
          {error ? <AppText accessibilityRole="alert">Couldn’t save this edit yet. Your writing is still here.</AppText> : null}
          <ActionButton label={busy ? 'Saving changes…' : 'Save changes'} disabled={busy} onPress={() => { void save(); }} />
          <ActionButton label="Cancel edit" variant="quiet" disabled={busy} onPress={() => { setEditing(false); setError(false); }} />
        </View>
      ) : (
        <>
          <AppText selectable>{response.text.trim() ? response.text : 'No text in this version.'}</AppText>
          <ActionButton label="Edit response" accessibilityLabel={`Edit ${response.stepLabel} response`} variant="secondary" onPress={() => {
            setDraft(response.text); setEditing(true);
          }} />
        </>
      )}
      {response.revisionId !== null ? (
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

const styles = StyleSheet.create({
  section: { gap: spacing.lg, borderTopWidth: borders.thin, borderTopColor: colors.border, paddingTop: spacing.xl },
  controls: { gap: spacing.md },
  original: { gap: spacing.md, padding: spacing.lg, backgroundColor: colors.surface },
});
