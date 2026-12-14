import { useLocalSearchParams } from 'expo-router';

import { JournalEntryScreen } from '@/features/journal/journal-entry-screen';
import { parseSessionId as parseEntryId } from '@/features/practice/session-types';

export default function JournalEntryRoute() {
  const { entryId, newEntry } = useLocalSearchParams<{ entryId?: string | string[]; newEntry?: string }>();
  const id = parseEntryId(entryId);
  return <JournalEntryScreen key={id ?? 'missing'} entryId={id} isNewEntry={newEntry === '1'} />;
}
