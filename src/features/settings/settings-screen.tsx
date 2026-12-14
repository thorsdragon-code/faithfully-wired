import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Screen } from '@/components/screen';
import { spacing } from '@/theme/tokens';

export function SettingsScreen() {
  return <Screen>
    <AppText variant="title" accessibilityRole="header">Settings</AppText>
    <View style={styles.section}>
      <AppText variant="brand" accessibilityRole="header">Private writing and audio</AppText>
      <AppText>Your entries and recordings stay in local storage. The app relies on your device’s protection and adds no separate encryption. Use a screen lock if you share your device.</AppText>
      <AppText>Device backups may include this data. Uninstalling the app or clearing browser data can erase it. Faithfully Wired has no cloud recovery.</AppText>
    </View>
    <View style={styles.section}>
      <AppText variant="brand" accessibilityRole="header">Microphone access</AppText>
      <AppText>This trial has a separate local journal. Use only synthetic speech in a quiet, consented space. Allow microphone access for Expo Go in iPhone Settings. You can always take notes.</AppText>
      <AppText>Keep Expo Go in front and the screen unlocked. Stop before changing apps. Use synthetic speech only. The test uses a WAV file and a local Whisper Tiny English model. Recognition may make mistakes. Draft notes are excerpts. Use short clips and keep the app open.</AppText>
    </View>
    <View style={styles.section}>
      <AppText variant="brand" accessibilityRole="header">Delete one recording</AppText>
      <AppText>In Church → Church Journal, open the visit, choose Delete Recording and confirm. This removes that file from the app. Copies in backups may remain.</AppText>
      <AppText>Your saved transcript, draft notes, writing and other recordings stay. You can delete automatic text separately. You can edit writing, but the app can’t delete whole visits, journal entries or practice records.</AppText>
    </View>
  </Screen>;
}

const styles = StyleSheet.create({ section: { gap: spacing.md } });
