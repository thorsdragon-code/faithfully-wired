export type BreathPhase = 'inhale' | 'exhale';

// The same cancellable rhythm drives visual and text-only guides. No breath holding.
export function startBreathingCycle(onPhase: (phase: BreathPhase, duration: number) => void | (() => void),
  schedule = (callback: () => void, delay: number) => setTimeout(callback, delay),
  cancel = (timer: ReturnType<typeof setTimeout>) => clearTimeout(timer)) {
  let active = true;
  let timer: ReturnType<typeof setTimeout>;
  let stopMotion: void | (() => void);
  function phase(next: BreathPhase) {
    if (!active) return;
    const duration = next === 'inhale' ? 4000 : 6000;
    stopMotion?.();
    stopMotion = onPhase(next, duration);
    timer = schedule(() => phase(next === 'inhale' ? 'exhale' : 'inhale'), duration);
  }
  phase('inhale');
  return () => { active = false; cancel(timer); stopMotion?.(); stopMotion = undefined; };
}
