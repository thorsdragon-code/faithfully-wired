import { router, useNavigation } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Keyboard } from 'react-native';

import { getPracticeContent } from '@/features/practice/practice-catalog';
import type { CompletionReason, SessionDetail } from '@/features/practice/session-types';
import { practiceRepository } from '@/lib/database/repository';

// React owns the open editor; SQLite owns saved sessions. Refs capture the last keystroke
// even when a navigation event arrives before React renders it.
export function usePracticeSession(detail: SessionDetail) {
  const { session } = detail;
  const { steps } = getPracticeContent(session.contentId, session.capacity);
  const [stepIndex, setStepIndex] = useState(() => steps.findIndex((step) => step.id === session.currentStepId));
  const [responses, setResponses] = useState(() => Object.fromEntries(detail.responses.map((r) => [r.stepId, r.text])));
  const [finished, setFinished] = useState(session.status === 'completed');
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const draft = useRef({ stepId: session.currentStepId, responses, change: 0, saved: 0 });
  const terminal = useRef(finished);
  const transitioning = useRef(false);
  const mounted = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navigation = useNavigation();

  const cancelTimer = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const autosave = useCallback(async () => {
    cancelTimer();
    if (terminal.current || transitioning.current || draft.current.change === draft.current.saved) return;
    const snapshot = { ...draft.current };
    try {
      await practiceRepository.saveSession(session.id, snapshot.stepId, snapshot.responses);
      draft.current.saved = Math.max(draft.current.saved, snapshot.change);
      if (mounted.current) setSaveError(false);
    } catch {
      if (mounted.current) setSaveError(true);
    }
  }, [cancelTimer, session.id]);

  useEffect(() => {
    mounted.current = true;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') void autosave();
    });
    return () => {
      mounted.current = false;
      subscription.remove();
      cancelTimer();
      // Best effort for an app-tree teardown; ordinary navigation is awaited below.
      void autosave();
    };
  }, [autosave, cancelTimer]);

  async function saveTransition(stepId: string, action: 'move' | 'leave' | CompletionReason) {
    if (transitioning.current || terminal.current) return false;
    transitioning.current = true;
    setBusy(true);
    cancelTimer();
    Keyboard.dismiss();
    try {
      const completing = action === 'final' || action === 'chosen';
      await practiceRepository.saveSession(session.id, stepId, draft.current.responses,
        completing ? 'completed' : action === 'leave' ? 'unfinished' : 'active', completing ? action : null);
      draft.current.stepId = stepId;
      draft.current.saved = draft.current.change;
      terminal.current = completing || action === 'leave';
      setSaveError(false);
      return true;
    } catch {
      setSaveError(true);
      return false;
    } finally {
      transitioning.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  // Back gestures / hardware Back save just like Leave, without a confirmation dialog.
  usePreventRemove(!finished, ({ data }) => {
    void saveTransition(draft.current.stepId, 'leave').then((saved) => {
      if (saved) navigation.dispatch(data.action);
    });
  });

  function updateResponse(stepId: string, text: string) {
    if (transitioning.current || terminal.current) return;
    const next = { ...draft.current.responses, [stepId]: text };
    draft.current.responses = next;
    draft.current.change += 1;
    setResponses(next);
    cancelTimer();
    timer.current = setTimeout(() => { void autosave(); }, 500);
  }

  async function moveTo(index: number) {
    if (await saveTransition(steps[index].id, 'move')) setStepIndex(index);
  }

  async function finish(reason: CompletionReason) {
    if (await saveTransition(draft.current.stepId, reason)) setFinished(true);
  }

  function returnHome() {
    Keyboard.dismiss();
    router.dismissTo('/');
  }

  return { steps, stepIndex, responses, finished, busy, saveError, updateResponse,
    autosave, moveTo, finish, returnHome };
}
