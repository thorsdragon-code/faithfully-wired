import { Stack, ThemeProvider } from 'expo-router';
import Head from 'expo-router/head';
import { StatusBar } from 'expo-status-bar';
import { Platform, StyleSheet, View } from 'react-native';
import { SermonAudioProvider } from '@/features/church/audio/audio-provider';
import { RecordingIndicator } from '@/features/church/audio/recording-controls';

import { navigationTheme } from '@/theme/navigation-theme';
import { colors } from '@/theme/tokens';

export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
  return (
    <ThemeProvider value={navigationTheme}>
      {Platform.OS === 'web' ? <Head><title>Faithfully Wired</title></Head> : null}
      <StatusBar style="dark" animated={false} />
      <SermonAudioProvider><View style={styles.app}><RecordingIndicator /><Stack
        screenOptions={{
          headerShown: false,
          animation: 'none',
          contentStyle: { backgroundColor: colors.background },
        }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="practice" />
      </Stack></View></SermonAudioProvider>
    </ThemeProvider>
  );
}
const styles = StyleSheet.create({ app: { flex: 1, backgroundColor: colors.background } });
