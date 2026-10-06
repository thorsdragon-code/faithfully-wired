import { Tabs } from 'expo-router';

import { AppTabBar } from '@/components/app-tab-bar';
import { colors } from '@/theme/tokens';

export default function AppTabs() {
  return (
    <Tabs
      initialRouteName="index"
      backBehavior="history"
      tabBar={(props) => <AppTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        animation: 'none',
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="journal" options={{ title: 'Journal' }} />
      <Tabs.Screen name="church" options={{ title: 'Church' }} />
      <Tabs.Screen name="history" options={{ title: 'History' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}
