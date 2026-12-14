import { useLocalSearchParams } from 'expo-router';

import { ReflectionScreen } from '@/features/history/reflection-screen';
import { parseSessionId } from '@/features/practice/session-types';

export default function ReflectionRoute() {
  const { sessionId } = useLocalSearchParams<{ sessionId?: string | string[] }>();
  const id = parseSessionId(sessionId);
  return <ReflectionScreen key={id ?? 'missing'} sessionId={id} />;
}
