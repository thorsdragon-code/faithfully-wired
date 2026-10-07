import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { ReflectionField } from '@/components/reflection-field';
import { practiceRepository } from '@/lib/database/repository';
import { borders, colors, spacing } from '@/theme/tokens';

export function FollowUpReflection({ sessionId, initialText }: { sessionId: number; initialText: string }) {
  const [text, setText] = useState(initialText);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function save() {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      await practiceRepository.saveFollowUp(sessionId, text);
      setMessage('Follow-up reflection saved on this device.');
    } catch {
      setMessage('Couldn’t save your follow-up yet. Your writing is still here. Please try again.');
    } finally { setBusy(false); }
  }

  return (
    <View style={styles.section}>
      <AppText variant="brand" accessibilityRole="header">Follow-up reflection</AppText>
      <AppText tone="secondary">Space for anything you’d like to add later. Your practice responses stay as they are.</AppText>
      <ReflectionField label="Your follow-up (optional)" accessibilityLabel="Follow-up reflection (optional)"
        value={text} editable={!busy} onChangeText={(value) => { setText(value); setMessage(''); }} />
      <AppText variant="supporting" tone="secondary">Choose Save reflection to keep your note.</AppText>
      <ActionButton label={busy ? 'Saving reflection…' : 'Save reflection'} disabled={busy} onPress={() => { void save(); }} />
      {message ? <AppText accessibilityLiveRegion="polite" tone="secondary">{message}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.lg, borderTopWidth: borders.thin, borderTopColor: colors.border, paddingTop: spacing.xl },
});
