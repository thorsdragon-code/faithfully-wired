import type { TranscriptionJob, TranscriptionRepository } from '../../../lib/database/transcription-repository.ts';
import { automaticNotes } from './automatic-notes.ts';
import { validateRecordingPath } from './recording-types.ts';

type Availability = 'ready' | 'download' | 'unsupported';
export interface DeviceSpeech {
  availability(): Promise<Availability>;
  download(): Promise<void>;
  transcribe(relativePath: string): Promise<string>;
  cancel(): Promise<void>;
}
export type SpeechState = {
  availability: Availability | 'checking' | 'downloading' | 'error';
  automatic: boolean;
  activeId: number | null;
  revision: number;
  storageError: boolean;
};
export const initialSpeechState: SpeechState = {
  availability: 'checking', automatic: true, activeId: null, revision: 0, storageError: false,
};

// One serial consumer for the durable queue. Only a completed local file can be processed.
// A quit leaves 'queued' in SQLite. Failed or silent segments wait for an explicit retry.
export function createTranscriptionService(speech: DeviceSpeech, repository: TranscriptionRepository) {
  let state = initialSpeechState;
  const listeners = new Set<() => void>();
  let worker: Promise<void> | null = null;
  let rerun = false;
  let generation = 0;
  let recording = false;
  function publish(change: Partial<SpeechState>) {
    state = { ...state, ...change };
    listeners.forEach((listener) => listener());
  }
  const changed = () => publish({ revision: state.revision + 1 });

  async function processFile(job: TranscriptionJob) {
    const token = generation;
    publish({ activeId: job.id });
    let text: string;
    try {
      text = await speech.transcribe(validateRecordingPath(job.path));
    } catch {
      if (token === generation) await repository.finish(job, 'failed');
      return;
    }
    if (token !== generation) return;
    await repository.finish(job, text.trim() ? { transcript: text, notes: automaticNotes(text) } : 'empty');
  }

  async function drain() {
    do {
      rerun = false;
      if (recording || state.availability === 'downloading') return;
      try {
        publish({ availability: await speech.availability(), storageError: false });
      } catch {
        publish({ availability: 'error' });
        return;
      }
      if (state.availability !== 'ready') return;
      while (!recording) {
        const job = await repository.next();
        if (!job || recording) break;
        try { await processFile(job); }
        finally { publish({ activeId: null }); changed(); }
      }
    } while (rerun);
  }

  function run() {
    if (worker) {
      rerun = true;
      return worker;
    }
    worker = drain().catch(() => publish({ storageError: true })).finally(() => {
      worker = null;
      // A request may race the last pending SELECT or the resolution of the worker.
      if (rerun && !recording && !state.storageError) void run();
    });
    return worker;
  }

  function cancelActive(id: number) {
    if (state.activeId !== id) return;
    generation++;
    void speech.cancel().catch(() => {});
  }

  return {
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    getSnapshot: () => state,
    // Preserve the choice across editor remounts. Start snapshots it for each new segment.
    setAutomatic(automatic: boolean) { publish({ automatic }); },
    run,
    cancelActive,
    setRecording(active: boolean) {
      if (active === recording) return;
      recording = active;
      if (active && state.activeId !== null) cancelActive(state.activeId);
      if (!active) void run();
    },
    async download() {
      if (state.availability !== 'download' || recording) return;
      publish({ availability: 'downloading' });
      try {
        await speech.download();
        publish({ availability: 'checking' });
        await run();
      } catch { publish({ availability: 'error' }); }
    },
    async request(id: number) {
      await repository.request(id);
      changed();
      void run();
    },
    async clear(id: number) {
      await repository.clear(id);
      cancelActive(id);
      changed();
    },
    read: repository.read,
  };
}
export type TranscriptionService = ReturnType<typeof createTranscriptionService>;
