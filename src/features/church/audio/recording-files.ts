import type { RecordingFiles } from './recording-types';

// Browser blobs are not durable native recordings. Keep the web notes experience usable.
export const recordingFiles: RecordingFiles = {
  relativePath() { throw new Error('Recording requires the iOS or Android app.'); },
  async inspect() { return { exists: false, size: null, uri: null }; },
  async remove() { throw new Error('Recording requires the iOS or Android app.'); },
  freeBytes: () => 0,
};
