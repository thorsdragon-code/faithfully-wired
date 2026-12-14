import type { RecorderPort } from './recording-types.ts';

// This isolated iPhone preview uses AudioStream's AVAudioEngine, not the
// AVAudioRecorder that can restart after an interruption inside Expo Go.
type TestStream = {
  readonly isStreaming: boolean;
  readonly channels: number;
  readonly sampleRate: number;
  start(): Promise<void>;
  stop(): void;
  startFileRecordingAsync(options: { uri: string; format: 'wav' }): Promise<{ uri: string }>;
};
type TestPorts = {
  stream: TestStream;
  foreground: () => boolean;
  permission: RecorderPort['permission'];
  destination: (id: number) => string;
  size: (uri: string) => number;
  now?: () => number;
};

export const bytesPerSecond = 16000 * 2;
export const wavHeaderSize = 44;
export const waveDuration = (size: number) => Math.max(0, Math.floor((size - wavHeaderSize) / (bytesPerSecond / 1000)));

export function validWave(header: Uint8Array, size: number) {
  if (header.byteLength < wavHeaderSize || size <= wavHeaderSize || size % 2 !== 0) return false;
  const view = new DataView(header.buffer, header.byteOffset, header.byteLength);
  return view.getUint32(0) === 0x52494646 && view.getUint32(4, true) === size - 8 &&
    view.getUint32(8) === 0x57415645 && view.getUint32(12) === 0x666d7420 &&
    view.getUint16(20, true) === 1 && view.getUint16(22, true) === 1 &&
    view.getUint32(24, true) === 16000 && view.getUint16(34, true) === 16 &&
    view.getUint32(36) === 0x64617461 && view.getUint32(40, true) === size - wavHeaderSize;
}

export function createMicTestPort({ stream, foreground, permission, destination, size, now = Date.now }: TestPorts): RecorderPort {
  let uri: string | null = null;
  let canceled = false;
  let opening = false;
  let bytes = 0;
  let lastWrite = 0;
  function active() {
    if (canceled || !foreground()) throw new Error('The test was interrupted.');
  }
  // stopFileRecordingAsync only closes the writer. stop() removes the microphone
  // tap first, then drains and finalizes the native WAV writer synchronously.
  function stopNow() {
    canceled = true;
    if (opening || stream.isStreaming) stream.stop();
  }
  return {
    previewWave: true,
    permission,
    async prepare(id) {
      if (!foreground() || stream.isStreaming) throw new Error('Microphone is unavailable.');
      canceled = false;
      bytes = 0;
      uri = destination(id);
      return uri;
    },
    async record() {
      active();
      if (!uri || size(uri) > 0 || typeof stream.startFileRecordingAsync !== 'function') {
        throw new Error('Cannot start a new WAV in this installation.');
      }
      opening = true;
      try {
        await stream.start();
        active();
        if (!stream.isStreaming || stream.channels !== 1 || stream.sampleRate !== 16000) {
          throw new Error('Requested microphone format is unavailable.');
        }
        const result = await stream.startFileRecordingAsync({ uri, format: 'wav' });
        active();
        if (result.uri !== uri || !stream.isStreaming) throw new Error('Cannot confirm the test file.');
        lastWrite = now();
      } catch (error) {
        stopNow();
        throw error;
      } finally { opening = false; }
    },
    cancelPendingStart: stopNow,
    status() {
      const live = stream.isStreaming;
      if (live && uri && !opening) {
        const count = size(uri);
        if (count > bytes) { bytes = count; lastWrite = now(); }
      }
      // A stalled writer or stopped audio engine must never look healthy.
      return { isRecording: live, durationMillis: waveDuration(bytes),
        inconsistent: live && (!foreground() || (!opening && now() - lastWrite > 5000)) };
    },
    async stop() { stopNow(); return { hasError: stream.isStreaming }; },
    async releaseSession() { uri = null; },
  };
}
