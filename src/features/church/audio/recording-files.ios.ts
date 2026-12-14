import { Directory, File, FileMode, Paths } from 'expo-file-system';
import { validWave, waveDuration, wavHeaderSize } from './mic-test-port';
import { validateRecordingPath, type RecordingFiles } from './recording-types';

function file(path: string) {
  if (!path.startsWith('MicTests/')) throw new Error('Unexpected test path.');
  return new File(Paths.document, validateRecordingPath(path));
}

export function micDestination(id: number) {
  const directory = new Directory(Paths.document, 'MicTests');
  directory.create({ idempotent: true, intermediates: true });
  const target = file('MicTests/take-' + id + '-' + Date.now() + '.wav');
  if (target.exists) throw new Error('Test recording already exists.');
  return target.uri;
}

export const recordingFiles: RecordingFiles = {
  relativePath(uri) {
    const prefix = Paths.document.uri.replace(/\/$/, '') + '/';
    if (!uri.startsWith(prefix)) throw new Error('Expected a local test file.');
    const path = uri.slice(prefix.length);
    if (file(path).uri !== uri) throw new Error('Unexpected test path.');
    return path;
  },
  async inspect(path) {
    const missing = { exists: false, size: null, uri: null };
    if (!path) return missing;
    const audio = file(path);
    if (!audio.exists) return missing;
    const size = audio.size;
    if (size <= wavHeaderSize) return { ...missing, size };
    const handle = audio.open(FileMode.ReadOnly);
    try {
      const valid = validWave(handle.readBytesSync(wavHeaderSize), size);
      return { exists: true, size, uri: audio.uri, incomplete: !valid,
        durationMillis: valid ? waveDuration(size) : undefined };
    } finally { handle.close(); }
  },
  async remove(path) { const audio = file(path); if (audio.exists) audio.delete(); },
  freeBytes: () => Paths.availableDiskSpace,
};
