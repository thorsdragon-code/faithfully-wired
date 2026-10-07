import { Stack, ThemeProvider } from 'expo-router';
import Head from 'expo-router/head';
import { StatusBar } from 'expo-status-bar';
import { Platform } from 'react-native';

import { navigationTheme } from '@/theme/navigation-theme';
import { colors } from '@/theme/tokens';

export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
  return (
    <ThemeProvider value={navigationTheme}>
      {Platform.OS === 'web' ? <Head><title>Faithfully Wired</title></Head> : null}
      <StatusBar style="dark" animated={false} />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'none',
          contentStyle: { backgroundColor: colors.background },
        }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="practice" />
        <Stack.Screen name="reflection" />
      </Stack>
    </ThemeProvider>
  );
}
