import { AppText } from '@/components/app-text';

export function SaveStatus({ status }: { status: 'saved' | 'changed' | 'error' }) {
  if (status === 'error') {
    return <AppText accessibilityRole="alert">Couldn’t save yet. Your writing is still here. Please try again.</AppText>;
  }
  return (
    <AppText variant="supporting" tone="secondary" accessibilityLiveRegion="polite">
      {status === 'saved' ? 'Saved' : 'Saves automatically on this device.'}
    </AppText>
  );
}
