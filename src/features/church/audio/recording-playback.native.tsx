import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useNavigation } from 'expo-router';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AppState, Keyboard, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { borders, colors, radii, spacing, touchTargets, typography } from '@/theme/tokens';
import { enteredTime, positionPlayer, seekPosition } from './playback-time';
import { useRecordingController } from './recording-context';
import { recordingTime } from './recording-types';

export function RecordingPlayback({ uri, label }: { uri: string; label: string }) {
  const player = useAudioPlayer({ uri }, { updateInterval: 1000 });
  const status = useAudioPlayerStatus(player);
  const controller = useRecordingController();
  const navigation = useNavigation();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [trackFocused, setTrackFocused] = useState(false);
  const working = useRef(false);
  const trackWidth = useRef(0);
  const generation = useRef(0);
  const elapsed = seekPosition(status.currentTime, status.duration);
  const atEnd = status.didJustFinish || elapsed === status.duration;
  const loaded = status.isLoaded && elapsed !== null;

  useLayoutEffect(() => {
    const interrupt = () => { generation.current++; player.pause(); };
    const unsubscribe = controller?.registerPlayer(() => player.pause());
    const blur = navigation.addListener('blur', interrupt);
    const app = AppState.addEventListener('change', (state) => { if (state !== 'active') interrupt(); });
    // Detach before useAudioPlayer releases the native object, including when switching segments.
    return () => { interrupt(); unsubscribe?.(); blur(); app.remove(); };
  }, [controller, navigation, player]);

  useEffect(() => {
    if (loaded || error) return;
    const timeout = setTimeout(() => setError(true), 10_000);
    return () => clearTimeout(timeout);
  }, [loaded, error]);

  async function control(target?: number) {
    if (working.current || !controller || elapsed === null) return;
    const current = generation.current;
    const focused = () => current === generation.current && navigation.isFocused() && AppState.currentState === 'active';
    if (!focused()) return;
    working.current = true;
    setBusy(true);
    try {
      if (target === undefined && status.playing) { player.pause(); return; }
      const position = target === undefined ? atEnd ? 0 : null : seekPosition(target, status.duration);
      const play = target === undefined || (status.playing && position !== status.duration);
      const accepted = await controller.play(async () => {
        if (target === undefined) {
          await setAudioModeAsync({ allowsRecording: false, allowsBackgroundRecording: false,
            shouldPlayInBackground: false, playsInSilentMode: true, interruptionMode: 'doNotMix' });
        }
        await positionPlayer(player, position, play, focused);
      });
      if (!accepted) setError(true);
    } catch { setError(true); }
    finally { working.current = false; setBusy(false); }
  }

  if (error || status.error) return <View style={styles.controls}>
    <AppText accessibilityRole="alert">Couldn’t play this audio. Your notes are unchanged.</AppText>
    <ActionButton variant="secondary" label="Try loading audio again" onPress={() => {
      try { player.pause(); player.replace({ uri }); setError(false); } catch { setError(true); }
    }} />
  </View>;
  if ((!status.isLoaded && !status.isBuffering) || elapsed === null) return <AppText tone="secondary">Opening audio…</AppText>;

  const time = `${recordingTime(elapsed * 1000)} of ${recordingTime(status.duration * 1000)}`;
  const action = status.playing ? 'Pause' : atEnd ? 'Play from start' : 'Play';
  return <View style={styles.controls}>
    <Pressable accessibilityRole="adjustable" accessibilityLabel={`Playback position, recording ${label}`}
      accessibilityLiveRegion="none"
      accessibilityHint="Adjust by one minute, or use the time fields below."
      accessibilityValue={{ text: time }} accessibilityState={{ disabled: busy }} disabled={busy}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === 'increment') void control(elapsed + 60);
        if (nativeEvent.actionName === 'decrement') void control(elapsed - 60);
      }}
      onLayout={({ nativeEvent }) => { trackWidth.current = nativeEvent.layout.width; }}
      onPress={({ nativeEvent }) => {
        if (trackWidth.current && Number.isFinite(nativeEvent.locationX)) {
          void control(status.duration * nativeEvent.locationX / trackWidth.current);
        }
      }}
      onFocus={() => setTrackFocused(true)} onBlur={() => setTrackFocused(false)}
      style={[styles.timeline, trackFocused && styles.focused]}>
      <AppText pointerEvents="none" style={styles.time}>{time}</AppText>
      <View pointerEvents="none" style={styles.track}>
        <View style={[styles.progress, { width: `${100 * elapsed / status.duration}%` }]}>
          <View style={styles.thumb} />
        </View>
      </View>
    </Pressable>
    <View style={styles.row}>
      <ActionButton label={action} variant="secondary" disabled={busy} accessibilityLabel={`${action}, recording ${label}`}
        onPress={() => { void control(); }} />
      <ActionButton label="Back 10 seconds" variant="secondary" disabled={busy}
        accessibilityLabel={`Back 10 seconds, recording ${label}`} onPress={() => { void control(elapsed - 10); }} />
    </View>
    <TimeJump disabled={busy} onSeek={(seconds) => { void control(seconds); }} />
  </View>;
}

function TimeJump({ disabled, onSeek }: { disabled: boolean; onSeek: (seconds: number) => void }) {
  const { fontScale } = useWindowDimensions();
  const [minutes, setMinutes] = useState('');
  const [seconds, setSeconds] = useState('');
  const [focused, setFocused] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  function jump() {
    const time = enteredTime(minutes, seconds);
    setInvalid(time === null);
    if (time === null) return;
    Keyboard.dismiss();
    onSeek(time);
  }

  function field(label: string, value: string, change: (value: string) => void) {
    return <View style={[styles.field, { flexBasis: typography.body.fontSize * 5 * fontScale }]}>
      <AppText tone="secondary" variant="supporting">{label}</AppText>
      <TextInput accessibilityLabel={`Jump to time, ${label.toLowerCase()}`} inputMode="numeric" allowFontScaling
        autoComplete="off" placeholder="0" value={value} onChangeText={(text) => { change(text); setInvalid(false); }}
        onFocus={() => setFocused(label)} onBlur={() => setFocused(null)} onSubmitEditing={jump}
        placeholderTextColor={colors.textSecondary} selectionColor={colors.accent} underlineColorAndroid={colors.transparent}
        style={[styles.input, focused === label && styles.focused]} />
    </View>;
  }

  return <>
    <View style={styles.row}>
      {field('Minutes', minutes, setMinutes)}
      {field('Seconds', seconds, setSeconds)}
      <ActionButton label="Jump" accessibilityLabel="Jump to time" disabled={disabled} variant="secondary" onPress={jump} />
    </View>
    {invalid ? <AppText accessibilityRole="alert">Enter minutes or seconds. Seconds can be 0 to 59.</AppText> : null}
  </>;
}

const styles = StyleSheet.create({
  controls: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md, flexWrap: 'wrap' },
  timeline: { minHeight: touchTargets.minimum, justifyContent: 'center', gap: spacing.sm },
  time: { fontVariant: ['tabular-nums'] },
  track: { height: spacing.sm, borderRadius: radii.round, backgroundColor: colors.controlBorder },
  progress: { height: '100%', borderRadius: radii.round, backgroundColor: colors.text, justifyContent: 'center' },
  thumb: {
    position: 'absolute', right: -spacing.sm, width: spacing.lg, height: spacing.lg,
    borderRadius: radii.round, backgroundColor: colors.text,
  },
  field: { flexGrow: 1, maxWidth: '100%', minWidth: touchTargets.minimum, gap: spacing.xs },
  input: {
    ...typography.body, backgroundColor: colors.surface, color: colors.text, minHeight: touchTargets.minimum,
    borderWidth: borders.strong, borderColor: colors.controlBorder, borderRadius: radii.control, padding: spacing.md,
  },
  focused: { outlineColor: colors.accent, outlineWidth: borders.strong, outlineOffset: spacing.xs },
});
