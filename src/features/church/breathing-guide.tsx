import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, Platform, StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { startBreathingCycle, type BreathPhase } from '@/features/church/breathing-cycle';
import { borders, colors, radii, spacing } from '@/theme/tokens';

export function BreathingGuide() {
  const [mode, setMode] = useState<'idle' | 'running' | 'paused'>('idle');
  const [phase, setPhase] = useState<BreathPhase>('inhale');
  // Start conservatively: no animation before the device preference is known.
  const [reducedMotion, setReducedMotion] = useState(true);
  const [scale] = useState(() => new Animated.Value(0.75));
  const stopGuide = useRef<() => void>(() => {});

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => { if (active) setReducedMotion(enabled); }).catch(() => undefined);
    const preference = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    const lifecycle = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        stopGuide.current();
        setMode((previous) => previous === 'running' ? 'paused' : previous);
      }
    });
    return () => { active = false; preference.remove(); lifecycle.remove(); };
  }, []);

  useFocusEffect(useCallback(() => () => {
    stopGuide.current();
    setMode((previous) => previous === 'running' ? 'paused' : previous);
  }, []));

  useEffect(() => {
    if (mode !== 'running') return;
    scale.setValue(0.75);
    const stop = startBreathingCycle((next, duration) => {
      setPhase(next);
      if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(next === 'inhale' ? 'Inhale gently' : 'Exhale gently');
      if (!reducedMotion) {
        const animation = Animated.timing(scale, { toValue: next === 'inhale' ? 1 : 0.75, duration,
          easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web', isInteraction: false });
        animation.start();
        return () => animation.stop();
      }
    });
    // Runs on Pause, Stop, reduced-motion changes, stage changes and screen unmount.
    const cleanup = () => { stop(); scale.stopAnimation(); };
    stopGuide.current = cleanup;
    return cleanup;
  }, [mode, reducedMotion, scale]);

  return (
    <View style={styles.group}>
      <ActionButton label={mode === 'running' ? 'Pause breathing guide' : mode === 'paused' ? 'Restart breathing guide' : 'Start breathing guide'}
        variant="secondary" onPress={() => setMode(mode === 'running' ? 'paused' : 'running')} />
      {mode !== 'idle' ? <>
        <AppText variant="label" accessibilityLiveRegion="polite">
          {mode === 'paused' ? 'Guide paused.' : phase === 'inhale' ? 'Inhale gently' : 'Exhale gently'}
        </AppText>
        <ActionButton label="Stop breathing guide" variant="quiet" onPress={() => { setMode('idle'); scale.stopAnimation(); scale.setValue(0.75); }} />
        <AppText tone="secondary">About 4 seconds in and 6 seconds out. Breathe at your own pace.</AppText>
        {reducedMotion ? <AppText variant="supporting" tone="secondary">Text guide · reduced motion</AppText>
          : <View style={styles.visual} accessible={false} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Animated.View style={[styles.circle, { transform: [{ scale }] }]} />
          </View>}
      </> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.lg },
  visual: { height: 144, alignItems: 'center', justifyContent: 'center' },
  circle: { width: 120, height: 120, borderRadius: radii.round, backgroundColor: colors.selected,
    borderColor: colors.accent, borderWidth: borders.strong },
});
