import { ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import AppTabs from '@/components/app-tabs';
import { navigationTheme } from '@/theme/navigation-theme';

export default function RootLayout() {
  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style="dark" animated={false} />
      <AppTabs />
    </ThemeProvider>
  );
}
