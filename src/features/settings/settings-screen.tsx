import { Platform, StyleSheet, View } from 'react-native';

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
      <AppText>Recording is optional on iOS and Android. Change microphone access in your device settings. Android may also ask to show the recording notification. You can always take notes.</AppText>
      <AppText>Leaving Church Mode or locking the screen can keep recording. Use Stop Recording before private conversations.</AppText>
    </View>
    <View style={styles.section}>
      <AppText variant="brand" accessibilityRole="header">Delete one recording</AppText>
      <AppText>In Church → Church Journal, open the visit, choose Delete Recording and confirm. This removes that file from the app. Copies in backups may remain.</AppText>
      <AppText>Your notes and other recordings stay. You can edit writing, but the app can’t delete whole visits, journal entries or practice records.</AppText>
    </View>
    {Platform.OS === 'ios' ? <View style={styles.section}>
      <AppText variant="brand" accessibilityRole="header">On-device transcription</AppText>
      <AppText>In the installed app on supported iPhones, you can download US English speech files from Apple. After Stop, the app can transcribe saved audio and select excerpts on this phone. The app never uploads your recordings or text.</AppText>
      <AppText>Turn off automatic text before Start for audio only. Deleting audio keeps any saved text. You can delete the transcript and draft notes separately in Church Journal. Your own writing stays separate.</AppText>
    </View> : null}
  </Screen>;
}

const styles = StyleSheet.create({ section: { gap: spacing.md } });
