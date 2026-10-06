import { useLocalSearchParams } from 'expo-router';

import { isCapacity } from '@/features/capacity/capacity';
import { PracticeScreen } from '@/features/practice/practice-screen';

export default function PracticeRoute() {
  const { capacity } = useLocalSearchParams<{ capacity?: string | string[] }>();
  const selectedCapacity = isCapacity(capacity) ? capacity : null;

  return <PracticeScreen key={selectedCapacity ?? 'unselected'} capacity={selectedCapacity} />;
}
