import { Tabs } from 'expo-router';
import { useIsFocused } from 'expo-router/react-navigation';
import type { PropsWithChildren } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { AppTabBar } from '@/components/app-tab-bar';
import { colors } from '@/theme/tokens';

export default function AppTabs() {
  return (
    <Tabs
      initialRouteName="index"
      backBehavior="history"
      tabBar={(props) => <AppTabBar {...props} />}
      screenLayout={Platform.OS === 'web' ? ({ children }) => <WebTabScene>{children}</WebTabScene> : undefined}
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

function WebTabScene({ children }: PropsWithChildren) {
  const focused = useIsFocused();
  // Keep tab state mounted, but keep inactive controls out of the browser's focus order.
  return <View style={[styles.scene, !focused && styles.hidden]}>{children}</View>;
}

const styles = StyleSheet.create({ scene: { flex: 1 }, hidden: { display: 'none' } });
