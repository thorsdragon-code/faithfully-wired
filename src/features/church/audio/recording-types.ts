export type RecordingStatus = 'preparing' | 'recording' | 'saved' | 'interrupted' | 'unavailable' | 'deleting' | 'deleted';
export type TranscriptionStatus = 'queued' | 'ready' | 'empty' | 'failed';
export type SermonRecording = {
  id: number; churchSessionId: number; createdAt: string; stoppedAt: string | null;
  durationMillis: number; relativeFilePath: string | null; mimeType: string;
  fileSizeBytes: number | null; status: RecordingStatus; interruptionDetails: string | null; transcriptionStatus: TranscriptionStatus | null;
};
export type FileAvailability = { exists: boolean; size: number | null; uri: string | null; incomplete?: boolean; durationMillis?: number };
export interface RecordingFiles {
  relativePath(uri: string): string;
  inspect(path: string | null): Promise<FileAvailability>;
  remove(path: string): Promise<void>;
  freeBytes(): number;
}
// 75 minutes at 64 kbit/s is about 36 MB before overhead. Leave room for finalization and writing.
export function recordingHeadroom(bytes: number, previewWave = false) {
  if (!Number.isFinite(bytes) || bytes < 0) return 'unknown';
  if (bytes <= 10 * 1024 * 1024) return 'critical';
  // 75 minutes of 16 kHz mono 16-bit WAV takes 144 MB before overhead.
  return bytes < (previewWave ? 160 : 50) * 1024 * 1024 ? 'low' : 'normal';
}
export type NativeRecordingState = {
  isRecording: boolean; durationMillis: number; mediaServicesDidReset?: boolean; inconsistent?: boolean;
};
type RecordingEvent = { url: string | null; isFinished: boolean; hasError: boolean; mediaServicesDidReset?: boolean };

// Expo reuses the recorder ID. A completion with a different file URI belongs to a prior segment.
// Android errors and iOS media resets can arrive without a URI and still require a safe stop.
export function recordingCompletion(currentUri: string | null, event: RecordingEvent) {
  if (event.url && event.url !== currentUri) return null;
  if (event.hasError || event.mediaServicesDidReset) return 'error';
  return event.isFinished ? 'finished' : null;
}
export interface RecorderPort {
  permission(request: boolean): Promise<{ granted: boolean; canAskAgain: boolean }>;
  requestRecordingNotification?(): Promise<{ granted: boolean }>;
  previewWave?: boolean;
  prepare(id: number): Promise<string>;
  record(): void | Promise<void>;
  cancelPendingStart?(): void;
  stop(): Promise<{ hasError: boolean }>;
  status(): NativeRecordingState;
  releaseSession(): Promise<void>;
}
export function recordingTime(milliseconds: number) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return `${hours ? `${hours}:` : ''}${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

// Accept only Expo-generated audio files, never arbitrary paths or other private documents.
export function validateRecordingPath(path: string) {
  if (/^MicTests\/take-[1-9]\d*-\d{13}\.wav$/.test(path)) return path;
  if (!/^(?:Audio|ExpoAudio)\/recording-[a-f\d-]+\.m4a$/i.test(path)) throw new Error('Invalid recording path.');
  return path;
}
