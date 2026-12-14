import { memo, useEffect, useState } from 'react';
import { Keyboard, Linking, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { colors, spacing } from '@/theme/tokens';
import { useRecordingController, useRecordingSnapshot, useSpeechState } from './recording-context';
import { SpeechSetup } from './transcript-controls';
import { ChurchChoice } from '../church-choices';
import { lowSpaceMessage, unknownSpaceMessage } from './recording-controller';
import { recordingTime } from './recording-types';

type RecordingProps = { sessionId: number; disabled?: boolean };
export const RecordingControls = memo(function RecordingControls({ sessionId, disabled }: RecordingProps) {
  const controller = useRecordingController();
  const state = useRecordingSnapshot();
  const [settingsError, setSettingsError] = useState(false);
  const { availability, automatic } = useSpeechState();
  if (!controller) return <AppText variant="supporting" tone="secondary">{Platform.OS === 'ios'
    ? 'This Expo Go version can’t run the microphone trial. You can still write notes.'
    : 'Record in the iOS or Android app. You can write notes here.'}</AppText>;
  const canProcess = !!controller.transcription && availability !== 'unsupported';
  const own = state.sessionId === sessionId;
  if (!state.ready) return <AppText tone="secondary">You can write notes while recording is unavailable.</AppText>;
  if (controller.busy()) {
    if (own && state.phase === 'checking') return <AppText tone="secondary">Checking microphone access…</AppText>;
    if (own) return null; // The persistent control carries the status and the only Stop action.
    return <AppText tone="secondary">Audio is in use elsewhere. You can write notes here.</AppText>;
  }
  const denied = own && state.permissionDenied;
  const settings = denied || (own && state.notificationDenied);
  const lowSpace = !denied && controller.headroom() === 'low';
  const androidNotification = Platform.OS === 'android' && Platform.Version >= 33;
  return <View style={styles.group}>
    {own && state.message && (state.phase === 'error' || state.phase === 'idle')
      ? <AppText tone="secondary">{state.message}</AppText> : null}
    {Platform.OS === 'ios' ? <>
      <AppText variant="label">Short speech test</AppText>
      <AppText variant="supporting" tone="secondary">Use synthetic speech only. Keep Expo Go open and unlocked. Stop before leaving. No audio or text uploads.</AppText>
      {controller.transcription ? <SpeechSetup service={controller.transcription} /> : null}
    </> : null}
    {Platform.OS === 'ios' && !state.accessChecked && !denied ? <ActionButton label="Check microphone access" disabled={disabled} onPress={() => { void controller.checkPermission(sessionId, true); }} /> : denied ? <ActionButton label={state.canAskAgain ? 'Retry microphone access' : 'Check microphone access'}
      disabled={disabled} onPress={() => { void controller.checkPermission(sessionId, state.canAskAgain); }} />
      : <>
        <AppText variant="supporting" tone="secondary">
          Recording uses your microphone and saves on this device. Get permission and follow church policy and applicable law.
          {androidNotification ? ' Android also needs permission to show the recording notification.' : ''}
        </AppText>
        {lowSpace ? <AppText variant="supporting">{lowSpaceMessage}</AppText> : null}
        {canProcess ? <ChurchChoice multiple selected={automatic} disabled={disabled}
          label="Create a transcript and draft notes on this iPhone after Stop"
          onPress={() => controller.transcription?.setAutomatic(!automatic)} /> : null}
        <ActionButton label="Start Recording" disabled={disabled}
          onPress={() => { void controller.start(sessionId, canProcess && automatic); }} />

      </>}
    {settings ? <ActionButton label="Open device settings" variant="secondary" disabled={disabled} onPress={() => {
      setSettingsError(false);
      void Linking.openSettings().catch(() => setSettingsError(true));
    }} /> : null}
    {settings && settingsError ? <AppText accessibilityRole="alert">Open Settings on your device and check permissions for Expo Go.</AppText> : null}
  </View>;
});

// Above the root Stack so that tabs, stage navigation and the keyboard don't cover Stop.
export function RecordingIndicator() {
  const controller = useRecordingController();
  const state = useRecordingSnapshot();
  const { width, height, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 280;
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    if (!compact || !controller) return;
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => { show.remove(); hide.remove(); };
  }, [compact, controller]);
  if (!controller) return null;
  const pending = state.phase === 'requesting' || state.phase === 'preparing';
  const recording = state.phase === 'recording';
  const saving = state.phase === 'stopping';
  const notice = state.phase === 'saved' || state.phase === 'interrupted';
  const recovery = state.phase === 'error' && !state.ready;
  if (!pending && !recording && !saving && !notice && !recovery && !state.needsRetry) return null;

  const stopLabel = pending ? 'Cancel recording start' : !state.needsRetry ? 'Stop Recording'
    : state.stopped ? 'Retry saving recording' : 'Retry Stop Recording';
  const action = pending ? 'Cancel' : compact ? state.stopped ? 'Save' : 'Stop'
    : state.needsRetry ? state.stopped ? 'Retry save' : 'Retry Stop' : 'Stop Recording';
  const shortNotice = state.phase === 'saved' ? 'Audio saved' : state.phase === 'interrupted' ? 'Check audio'
    : recovery ? 'Check storage' : state.stopped ? 'Save failed' : 'Mic may be on';
  const shortWarning = state.message === lowSpaceMessage ? 'Low storage'
    : state.message === unknownSpaceMessage ? 'Storage unknown' : 'Recovery limited';
  const elapsed = recordingTime(state.durationMillis);
  const tight = compact && (keyboard || height / fontScale < 180 || !!state.message);
  return <SafeAreaView edges={['top', 'left', 'right']} style={styles.banner}>
    <View style={styles.row}>
      <View style={styles.description}>
        {recording && tight ?
          <AppText variant="supporting" accessibilityLiveRegion="none"
            accessibilityLabel={`Recording, elapsed time ${elapsed}`}>Mic on</AppText> : recording ? <>
          <AppText variant={compact ? 'supporting' : 'label'}>{compact ? 'Mic on' : 'Recording'}</AppText>
          <AppText variant="supporting" accessibilityLiveRegion="none" accessibilityLabel={`Elapsed recording time, ${elapsed}`}>{elapsed}</AppText>
        </> : pending || saving
          ? <AppText variant="supporting">{pending ? 'Starting…' : state.stopped ? 'Saving…' : 'Stopping…'}</AppText>
          : <AppText variant="supporting" accessibilityLabel={state.message ?? shortNotice}>{compact ? shortNotice : state.message}</AppText>}
      </View>
      {pending || recording || state.needsRetry ? <ActionButton label={action} accessibilityLabel={stopLabel}
        onPress={() => { if (state.sessionId !== null) void controller.stopOwned(state.sessionId); }} /> : null}
      {recovery ? <ActionButton label="Retry" accessibilityLabel="Retry checking recording storage" variant="secondary"
        onPress={() => { void controller.recover(); }} /> : null}
      {notice ? <ActionButton label={compact ? 'Hide' : 'Dismiss'} accessibilityLabel="Dismiss recording notice" variant="quiet"
        onPress={() => controller.dismissNotice()} /> : null}
    </View>
    {recording && state.message ? <AppText variant="supporting" accessibilityLabel={state.message}>
      {compact ? shortWarning : state.message}
    </AppText> : null}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  group: { gap: spacing.md },
  banner: { backgroundColor: colors.surface, padding: spacing.sm, gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  description: { flex: 1 },
});
