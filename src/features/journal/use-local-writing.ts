import { useCallback, useEffect, useRef, useState } from 'react';

import { useWritingBoundary } from '@/features/journal/writing-boundary';
import { createWritingBuffer } from '@/features/journal/writing-buffer';

export function useLocalWriting<T>(initial: T, write: (value: T) => Promise<void>) {
  // Editors mount once per record; the buffer keeps the latest writing snapshot.
  const [buffer] = useState(() => createWritingBuffer(initial, write));
  const [value, setValue] = useState(initial);
  const [status, setStatus] = useState<'saved' | 'changed' | 'error'>('saved');
  const mounted = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { register } = useWritingBoundary();

  const cancelTimer = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  const flush = useCallback(async () => {
    cancelTimer();
    try {
      await buffer.flush();
      if (mounted.current) setStatus(buffer.dirty ? 'changed' : 'saved');
    } catch (error) {
      if (mounted.current) setStatus('error');
      throw error;
    }
  }, [buffer, cancelTimer]);
  const autosave = useCallback(() => { void flush().catch(() => undefined); }, [flush]);

  useEffect(() => {
    mounted.current = true;
    const unregister = register(flush);
    return () => {
      mounted.current = false;
      unregister();
      autosave();
    };
  }, [autosave, flush, register]);

  function update(next: T) {
    buffer.update(next);
    setValue(next);
    setStatus('changed');
    cancelTimer();
    timer.current = setTimeout(autosave, 500);
  }

  return { value, update, flush, autosave, status, current: () => buffer.value };
}
