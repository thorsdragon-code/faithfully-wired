import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ReflectionField } from '@/components/reflection-field';
import { SaveStatus } from '@/features/journal/save-status';
import { useLocalWriting } from '@/features/journal/use-local-writing';
import type { SavedResponse } from '@/features/practice/session-types';
import { practiceRepository } from '@/lib/database/repository';
import { borders, colors, spacing } from '@/theme/tokens';

export function PracticeResponseEditor({ sessionId, response, editable }: { sessionId: number; response: SavedResponse; editable: boolean }) {
  const writing = useLocalWriting(response.text, (text) => practiceRepository.saveResponseDraft(sessionId, response.id, text));
  // The entry's Save Changes action commits pending revisions and returns to Journal.
  // Autosave preserves text here without changing the frozen original.

  return (
    <View style={styles.section}>
      <AppText variant="brand" accessibilityRole="header">{response.stepLabel}</AppText>
      <AppText variant="supporting" tone="secondary">{response.stepType === 'prayer' ? 'Prayer prompt' : 'Reflection prompt'}</AppText>
      <AppText tone="secondary">{response.prompt}</AppText>
      <ReflectionField label="Your response" accessibilityLabel={`${response.stepLabel} response. ${response.prompt}`}
        value={writing.value} onChangeText={writing.update} onBlur={writing.autosave} editable={editable} />
      <SaveStatus status={writing.status} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.lg, borderTopWidth: borders.thin, borderTopColor: colors.border, paddingTop: spacing.xl },
});
