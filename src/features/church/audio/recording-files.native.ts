import { File, Paths } from 'expo-file-system';
import { validateRecordingPath, type RecordingFiles } from './recording-types';

function file(path: string) { return new File(Paths.document, validateRecordingPath(path)); }
export const recordingFiles: RecordingFiles = {
  relativePath(uri) {
    const root = Paths.document.uri.replace(/\/$/, '') + '/';
    if (!uri.startsWith(root)) throw new Error('Recording is not in document storage.');
    return validateRecordingPath(uri.slice(root.length));
  },
  async inspect(path) {
    if (!path) return { exists: false, size: null, uri: null };
    const audio = file(path);
    return { exists: audio.exists, size: audio.exists ? audio.size : null, uri: audio.exists ? audio.uri : null };
  },
  async remove(path) { const audio = file(path); if (audio.exists) audio.delete(); },
  freeBytes: () => Paths.availableDiskSpace,
};
