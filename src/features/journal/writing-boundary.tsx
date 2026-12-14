import { useNavigation } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Keyboard } from 'react-native';
import { useSaveBeforeTabChange } from '@/components/tab-writing-boundary';

type Flush = () => Promise<void>;
const WritingContext = createContext<{
  register: (flush: Flush) => () => void;
  flushAll: () => Promise<boolean>;
} | null>(null);

// Screen-local coordination only: each editor owns its writing; SQLite owns saved data.
// Back/Leave waits for every open field, without a Save/discard dialog.
export function WritingBoundary({ children, canNavigate }: PropsWithChildren<{ canNavigate?: () => boolean }>) {
  const writers = useRef(new Set<Flush>());
  const navigating = useRef(false);
  const [leaving, setLeaving] = useState(false);
  const navigation = useNavigation();
  const register = useCallback((flush: Flush) => {
    writers.current.add(flush);
    return () => { writers.current.delete(flush); };
  }, []);
  const flushAll = useCallback(async () => {
    const results = await Promise.allSettled([...writers.current].map((flush) => flush()));
    return results.every((result) => result.status === 'fulfilled');
  }, []);
  // A tab press or hardware Back must not race a pending explicit close.
  const saveBeforeLeaving = useCallback(async () => {
    if (canNavigate && !canNavigate()) return false;
    return await flushAll() && (!canNavigate || canNavigate());
  }, [canNavigate, flushAll]);
  useSaveBeforeTabChange(saveBeforeLeaving);

  usePreventRemove(!leaving, ({ data }) => {
    if (navigating.current) return;
    navigating.current = true;
    Keyboard.dismiss();
    void saveBeforeLeaving().then((saved) => {
      if (saved) {
        setLeaving(true);
        navigation.dispatch(data.action);
      }
      navigating.current = false;
    });
  });

  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state !== 'active') void flushAll();
    });
    return () => { listener.remove(); void flushAll(); };
  }, [flushAll]);

  const context = useMemo(() => ({ register, flushAll }), [register, flushAll]);
  return <WritingContext value={context}>{children}</WritingContext>;
}

export function useWritingBoundary() {
  const context = useContext(WritingContext);
  if (!context) throw new Error('Writing needs a screen boundary.');
  return context;
}
