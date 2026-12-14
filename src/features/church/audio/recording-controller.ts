import type { RecordingRepository } from '../../../lib/database/recording-repository.ts';
import type { TranscriptionService } from './transcription.ts';
import { recordingHeadroom, type RecorderPort, type RecordingFiles, type SermonRecording } from './recording-types.ts';

export type CapturePhase = 'idle' | 'checking' | 'requesting' | 'preparing' | 'recording' | 'stopping' | 'saved' | 'interrupted' | 'error';
export type CaptureSnapshot = {
  phase: CapturePhase; sessionId: number | null; durationMillis: number; message: string | null;
  ready: boolean; accessChecked: boolean; permissionDenied: boolean; canAskAgain: boolean; notificationDenied: boolean;
  needsRetry: boolean; stopped: boolean; revision: number;
};
export const idleCapture: CaptureSnapshot = { phase: 'idle', sessionId: null, durationMillis: 0, message: null,
  ready: false, accessChecked: false, permissionDenied: false, canAskAgain: true, notificationDenied: false, needsRetry: false,
  stopped: true, revision: 0 };
export const lowSpaceMessage = 'Low storage. A long recording may be cut short.';
export const unknownSpaceMessage = 'Can’t check free storage.';
const criticalSpaceMessage = 'Too little storage to record. Free space on this device first.';
type FinishResult = Parameters<RecordingRepository['finish']>[1];

// One announcement source for the whole app. Timer and revision updates are deliberately silent.
export function recordingAnnouncement(previous: CaptureSnapshot, next: CaptureSnapshot) {
  if (previous.phase === next.phase && previous.message === next.message) return null;
  if (next.phase === 'recording' && previous.phase !== next.phase) {
    return next.message ? `Recording started. ${next.message}` : 'Recording started.';
  }
  return next.message;
}

// The controller owns the native recorder across routes. Only Start can call record().
export function createRecordingController(port: RecorderPort, files: RecordingFiles, repository: RecordingRepository, transcription: TranscriptionService | null = null) {
  let automatic = false;
  let state = idleCapture;
  let active: SermonRecording | null = null;
  let operation = false;
  let starting: Promise<boolean> | null = null;
  let stopping: Promise<boolean> | null = null;
  let cancelled = false;
  let interruption: string | null = null;
  let pendingResult: FinishResult | null = null;
  let lastCheckpoint = 0;
  let checkpointPending = false;
  const listeners = new Set<() => void>();
  const players = new Set<() => void>();
  const publish = (next: Partial<CaptureSnapshot>) => { state = { ...state, ...next }; listeners.forEach((fn) => fn()); };
  const changed = () => publish({ revision: state.revision + 1 });
  const busy = () => operation || !!starting || !!stopping || !!active;
  const ownsSession = (id: number) => active?.churchSessionId === id || (!!starting && state.sessionId === id);
  const releaseOperation = () => { operation = false; publish({}); };
  function headroom() {
    try { return recordingHeadroom(files.freeBytes(), port.previewWave); }
    catch { return 'unknown'; }
  }

  async function finalize(reason: string | null, nativeFinished = false) {
    if (!active) return false;
    interruption ??= reason;
    publish({ phase: 'stopping', needsRetry: false, message: null });
    try {
      if (!state.stopped) {
        let duration = state.durationMillis;
        try {
          const before = port.status();
          duration = Math.max(duration, before.durationMillis);
          if (before.mediaServicesDidReset || before.inconsistent || !before.isRecording) interruption ??= 'system-interruption';
        } catch { interruption ??= 'native-status-unavailable'; }
        if (!nativeFinished) {
          try { if ((await port.stop()).hasError) interruption ??= 'finalization-unconfirmed'; }
          catch { interruption ??= 'finalization-unconfirmed'; }
        }
        publish({ durationMillis: duration });
        // Stop can resolve even if native finalization fails. Keep ownership until status is known.
        if (port.status().isRecording) throw new Error('Recording still active.');
        await port.releaseSession();
        if (port.status().isRecording) throw new Error('Recording still active.');
        publish({ stopped: true });
      }
      if (!pendingResult) {
        const found = await files.inspect(active.relativeFilePath);
        const available = found.exists && (found.size ?? 0) > 0;
        if (found.incomplete) interruption ??= 'file-unconfirmed';
        pendingResult = { durationMillis: found.durationMillis ?? state.durationMillis, fileSizeBytes: found.size,
          status: available ? interruption ? 'interrupted' : 'saved' : 'unavailable',
          details: interruption ?? (available ? null : 'file-unavailable') };
      }
      await repository.finish(active.id, pendingResult, automatic);
      const saved = pendingResult.status === 'saved';
      const message = saved ? 'Recording stopped. Audio saved in Church Journal.'
        : interruption === 'low-storage' ? 'Recording stopped. Storage is low. Check Church Journal for audio.'
        : pendingResult.status === 'unavailable' ? 'Recording stopped. Audio is unavailable.'
        : 'Recording interrupted. Check Church Journal for partial audio.';
      pendingResult = null; active = null;
      transcription?.setRecording(false);
      if (interruption === 'start-cancelled') publish({ phase: 'idle', message: 'Recording canceled.' });
      else if (interruption === 'start-failed') publish({ phase: 'error', message: 'Couldn’t start recording. Check microphone access and storage.' });
      else publish({ phase: saved ? 'saved' : 'interrupted', message });
      changed();
      return true;
    } catch {
      publish({ phase: 'error', needsRetry: true,
        message: state.stopped ? 'Recording stopped. Audio details didn’t save.' : 'The microphone may still be on.' });
      return false;
    }
  }

  // Invalidate Start synchronously, then wait for any native preparation and its cleanup.
  // No awaited permission, storage or database callback may still start the microphone.
  async function cancelStart() {
    if (!cancelled) {
      cancelled = true;
      try { port.cancelPendingStart?.(); } catch { /* finalize verifies native status and retries Stop. */ }
      publish({ phase: 'stopping', message: null });
    }
    await starting;
    return active === null;
  }

  function stop(reason: string | null = null, nativeFinished = false): Promise<boolean> {
    // A listener may request Stop synchronously when recording is first published,
    // before the Start promise settles. At that point we must stop the live recorder.
    if (starting && (state.phase === 'requesting' || state.phase === 'preparing' || cancelled)) return cancelStart();
    if (stopping || state.phase === 'stopping' || !active) return Promise.resolve(false);
    stopping = finalize(reason, nativeFinished).finally(() => { stopping = null; publish({}); });
    return stopping;
  }

  function stopOwned(id: number): Promise<boolean> {
    if (!ownsSession(id)) return Promise.resolve(true);
    return stopping ?? stop();
  }

  async function recover() {
    if (busy() || state.ready) return;
    operation = true;
    publish({ phase: 'idle', message: null });
    try {
      const pending = await repository.pending();
      let recovered: SermonRecording | null = null;
      for (const record of pending) {
        if (record.status === 'deleting') {
          if (record.relativeFilePath) await files.remove(record.relativeFilePath);
          await repository.markDeleted(record.id);
        } else {
          const found = await files.inspect(record.relativeFilePath);
          await repository.finish(record.id, { status: found.exists && (found.size ?? 0) > 0 ? 'interrupted' : 'unavailable',
            durationMillis: found.durationMillis ?? record.durationMillis, fileSizeBytes: found.size, details: 'app-restarted-finalization-unknown' });
          recovered = record;
        }
      }
      publish({ ready: true, phase: recovered ? 'interrupted' : 'idle', sessionId: recovered?.churchSessionId ?? null,
        message: recovered ? 'Previous recording interrupted. Check Church Journal for audio.' : null });
      void transcription?.run();
      changed();
    } catch {
      publish({ phase: 'error', ready: false, message: 'Couldn’t check previous recordings.' });
    } finally { releaseOperation(); }
  }

  async function microphone(request: boolean) {
    let permission = await port.permission(false);
    if (request && !cancelled && !permission.granted && permission.canAskAgain) permission = await port.permission(true);
    return permission;
  }
  function denied(canAskAgain: boolean) {
    publish({ phase: 'idle', accessChecked: false, permissionDenied: true, canAskAgain, stopped: true,
      message: 'Microphone access is off. You can still write notes.' });
  }

  // Permission recovery ends here, even if the OS grants access. It has no path into preparation.
  async function checkPermission(sessionId: number, request = false) {
    if (busy() || !state.ready) return false;
    operation = true;
    publish({ phase: 'checking', sessionId, message: null });
    try {
      const permission = await microphone(request);
      if (!permission.granted) denied(permission.canAskAgain);
      else publish({ phase: 'idle', accessChecked: true, permissionDenied: false, message: 'Microphone access is on. Recording hasn’t started.' });
      return permission.granted;
    } catch {
      publish({ phase: 'error', message: 'Couldn’t check microphone access. You can still write notes.' });
      return false;
    } finally { releaseOperation(); }
  }

  async function begin(sessionId: number) {
    try {
      if (cancelled) return false;
      const permission = await microphone(!port.previewWave);
      if (cancelled) return false;
      if (!permission.granted) { denied(permission.canAskAgain); return false; }
      const space = headroom();
      if (space === 'critical' || space === 'unknown') {
        publish({ phase: 'error', stopped: true, message: space === 'critical' ? criticalSpaceMessage : unknownSpaceMessage });
        return false;
      }
      if (port.requestRecordingNotification) {
        const notification = await port.requestRecordingNotification();
        if (cancelled) return false;
        if (!notification.granted) {
          publish({ phase: 'error', stopped: true, notificationDenied: true,
            message: 'Allow notifications for Android’s recording indicator. You can still write notes.' });
          return false;
        }
      }
      players.forEach((pause) => pause());
      publish({ phase: 'preparing' });
      active = await repository.create(sessionId);
      if (!cancelled) {
        const path = files.relativePath(await port.prepare(active.id));
        // Retain the path even if canceled during preparation. Preserve any partial file.
        await repository.attach(active.id, path);
        active = { ...active, relativeFilePath: path };
        if (!cancelled && !interruption) await repository.started(active.id);
      }
      if (!cancelled && !interruption) {
        const capture = port.record();
        if (capture) await capture;
        const native = port.status();
        if (!native.isRecording || native.inconsistent || native.mediaServicesDidReset) throw new Error('Recorder did not start.');
        if (!cancelled && !interruption) {
          lastCheckpoint = 0;
          publish({ phase: 'recording', message: space === 'low' ? lowSpaceMessage : null });
          changed();
          return true;
        }
      }
    } catch {
      if (!active && !cancelled) publish({ phase: 'error', stopped: true, message: 'Couldn’t start recording. Check microphone access and storage.' });
    }
    if (active) await finalize(cancelled ? 'start-cancelled' : 'start-failed');
    return false;
  }

  function start(sessionId: number, includeTranscript = true): Promise<boolean> {
    if (!state.ready || busy()) return Promise.resolve(false);
    automatic = !!transcription && includeTranscript;
    transcription?.setRecording(true);
    cancelled = false;
    interruption = null;
    starting = Promise.resolve().then(() => begin(sessionId)).finally(() => {
      starting = null;
      if (!active) transcription?.setRecording(false);
      if (cancelled && !active && state.phase === 'stopping') {
        publish({ phase: 'idle', stopped: true, message: 'Recording canceled.' });
      } else publish({});
      cancelled = false;
    });
    publish({ phase: 'requesting', sessionId, stopped: false, durationMillis: 0,
      permissionDenied: false, notificationDenied: false, needsRetry: false, message: null });
    return starting;
  }

  async function poll() {
    if (starting || stopping || !active || state.phase !== 'recording') return;
    try {
      const native = port.status();
      publish({ durationMillis: Math.max(state.durationMillis, native.durationMillis) });
      if (!native.isRecording || native.inconsistent || native.mediaServicesDidReset) { await stop('system-interruption'); return; }
      if (!checkpointPending && state.durationMillis - lastCheckpoint >= (port.previewWave ? 5000 : 30_000)) {
        const id = active.id;
        const duration = state.durationMillis;
        const space = headroom();
        if (space === 'critical') { await stop('low-storage'); return; }
        const message = space === 'low' ? lowSpaceMessage : space === 'unknown' ? unknownSpaceMessage : null;
        if (message && !state.message) publish({ message });
        lastCheckpoint = duration;
        checkpointPending = true;
        try {
          await repository.checkpoint(id, duration);
          if (active?.id === id && state.phase === 'recording') {
            if (state.message !== message) publish({ message });
          }
        } catch {
          if (active?.id === id && state.phase === 'recording') {
            publish({ message: 'Recording continues. Recovery details didn’t save.' });
          }
        } finally { checkpointPending = false; }
      }
    } catch { await stop('native-status-unavailable'); }
  }

  return {
    getSnapshot: () => state,
    getPhase: () => state.phase,
    getOwner: () => state.stopped ? null : state.sessionId,
    getRevision: () => state.revision,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    recover, start, stop, stopOwned, poll, checkPermission, ownsSession, busy, headroom, transcription,
    dismissNotice() { if (!busy() && state.ready) publish({ phase: 'idle', message: null }); },
    nativeFinished(hasError: boolean) {
      if (!active || stopping || state.phase === 'stopping' || state.stopped) return;
      const reason = hasError ? 'native-error' : 'stopped-outside-app';
      if (starting && state.phase !== 'recording') interruption = reason;
      else void stop(reason, !hasError);
    },
    registerPlayer(pause: () => void) { players.add(pause); return () => { players.delete(pause); }; },
    async play(action: () => Promise<void>) {
      if (busy()) return false;
      operation = true;
      try { players.forEach((pause) => pause()); await action(); return true; }
      finally { releaseOperation(); }
    },
    async deleteRecording(id: number) {
      if (busy()) throw new Error('Stop recording before deleting audio.');
      operation = true;
      try {
        const record = await repository.get(id);
        if (!record || record.status === 'deleted') return;
        players.forEach((pause) => pause());
        // Persist intent first; restart can finish a user-confirmed interrupted deletion.
        await repository.markDeleting(id);
        transcription?.cancelActive(id);
        if (record.relativeFilePath) await files.remove(record.relativeFilePath);
        await repository.markDeleted(id);
        changed();
      } finally { releaseOperation(); }
    },
  };
}
export type RecordingController = ReturnType<typeof createRecordingController>;
