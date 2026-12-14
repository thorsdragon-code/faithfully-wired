import { useLocalSearchParams } from 'expo-router';
import { ChurchRecordScreen } from '@/features/church/church-record-screen';
import { parseSessionId } from '@/features/practice/session-types';

export default function ChurchRecordRoute() {
  const { sessionId } = useLocalSearchParams<{ sessionId?: string | string[] }>();
  const id = parseSessionId(sessionId);
  return <ChurchRecordScreen key={id ?? 'missing'} sessionId={id} />;
}
