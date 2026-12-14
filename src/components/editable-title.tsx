import { useRef, useState } from 'react';
import { AccessibilityInfo, Keyboard, Platform, StyleSheet, View } from 'react-native';
import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { ReflectionField } from '@/components/reflection-field';
import { useLocalWriting } from '@/features/journal/use-local-writing';
import { spacing } from '@/theme/tokens';

// The title has its own writer: renaming cannot overwrite content or canonical metadata.
export function EditableTitle({ title, fallback, saveTitle }: {
  title: string | null; fallback: string; saveTitle: (title: string) => Promise<void>;
}) {
  const writing = useLocalWriting(title ?? '', saveTitle);
  const [editing, setEditing] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const heading = useRef<React.ComponentRef<typeof View>>(null);

  async function save() {
    if (saving.current) return;
    saving.current = true; setBusy(true); Keyboard.dismiss();
    try {
      await writing.flush();
      setEditing(false); setConfirmed(true);
      if (heading.current) {
        if (Platform.OS === 'web') heading.current.focus();
        else AccessibilityInfo.sendAccessibilityEvent(heading.current, 'focus');
      }
      if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility('Title saved.');
    } catch { /* The writing buffer exposes the error and retains the entered title. */ }
    finally { saving.current = false; setBusy(false); }
  }

  return <View style={styles.group}>
    <View ref={heading} accessible accessibilityRole="header" tabIndex={Platform.OS === 'web' ? -1 : undefined}>
      <AppText variant="title">{writing.value.trim() ? writing.value : fallback}</AppText>
    </View>
    {editing ? <>
      <ReflectionField label="Title (optional)" lines={1} value={writing.value} editable={!busy}
        placeholder="Leave blank to remove the title." onBlur={writing.autosave}
        onChangeText={(text) => { setConfirmed(false); writing.update(text); }} />
      <ActionButton label={busy ? 'Saving title…' : 'Save Title'} disabled={busy} onPress={() => { void save(); }} />
    </> : <ActionButton label="Edit Title" accessibilityLabel="Edit Title" variant="quiet"
      onPress={() => { setEditing(true); setConfirmed(false); }} />}
    {writing.status === 'error' ? <AppText accessibilityRole="alert">Couldn’t save the title yet. Your text is still here. Try Save Title again.</AppText> : null}
    {confirmed ? <AppText accessibilityLiveRegion="polite" tone="secondary">Title saved.</AppText> : null}
  </View>;
}
const styles = StyleSheet.create({ group: { gap: spacing.md } });
