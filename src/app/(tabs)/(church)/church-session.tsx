import { useLocalSearchParams } from 'expo-router';
import { ChurchSessionScreen } from '@/features/church/church-session-screen';
import { parseSessionId } from '@/features/practice/session-types';

export default function ChurchSessionRoute() {
  const { sessionId, editing } = useLocalSearchParams<{ sessionId?: string | string[]; editing?: string }>();
  const id = parseSessionId(sessionId);
  return <ChurchSessionScreen key={`${id}-${editing}`} sessionId={id} editing={editing === '1'} />;
}
