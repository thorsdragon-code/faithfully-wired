import { useLocalSearchParams } from 'expo-router';

import { PracticeScreen } from '@/features/practice/practice-screen';
import { parseSessionId } from '@/features/practice/session-types';

export default function PracticeRoute() {
  const { sessionId } = useLocalSearchParams<{ sessionId?: string | string[] }>();
  const id = parseSessionId(sessionId);

  return <PracticeScreen key={id ?? 'missing'} sessionId={id} />;
}
