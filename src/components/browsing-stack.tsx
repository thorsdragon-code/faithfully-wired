import { Stack } from 'expo-router';
import { colors } from '@/theme/tokens';

export function BrowsingStack() {
  return <Stack screenOptions={{ headerShown: false, animation: 'none', contentStyle: { backgroundColor: colors.background } }} />;
}
