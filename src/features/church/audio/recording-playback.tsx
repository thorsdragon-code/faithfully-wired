import { AppText } from '@/components/app-text';

export function RecordingPlayback(_props: { uri: string; label: string }) {
  return <AppText tone="secondary">Open the iOS or Android app to play this recording.</AppText>;
}
