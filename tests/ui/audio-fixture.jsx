// This file is used only as the web provider in a disposable test export.
// No microphone, decoder, OS permissions or recording storage are accessed.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Alert } from 'react-native';
import { RecordingContext } from '@/features/church/audio/recording-context';
import { createRecordingController } from '@/features/church/audio/recording-controller';
import { createTranscriptionService } from '@/features/church/audio/transcription';
import { createTranscriptionRepository } from '@/lib/database/transcription-repository';
import { withDatabase } from '@/lib/database/database';
import { churchRepository, recordingRepository } from '@/lib/database/repository';

const trial = globalThis.trial = {
  active: false, permitted: true, keep: false, writingOK: true,
  requests: 0, starts: 0, stops: 0, files: 0, players: [], removed: [],
  transcribed: [],
};
const save = churchRepository.saveSession;
churchRepository.saveSession = async (...args) => {
  if (!trial.writingOK) throw new Error('Synthetic write failure.');
  return save(...args);
};
Alert.alert = (_title, _message, actions) => { trial.actions = actions; };

export const recordingFiles = {
  freeBytes: () => 123456789,
  relativePath: (value) => value,
  async inspect(uri) { return { exists: uri !== trial.missing, size: 321, uri }; },
  async remove(uri) { trial.removed.push(uri); },
};
const port = {
  async permission() {
    trial.requests++;
    if (trial.delay === 'permission') await new Promise((done) => { trial.release = done; });
    return { granted: trial.permitted, canAskAgain: false };
  },
  async prepare() {
    if (trial.delay === 'prepare') await new Promise((done) => { trial.release = done; });
    return 'Audio/recording-' + (++trial.files) + '.m4a';
  },
  record() { trial.starts++; trial.active = true; },
  status() { return { isRecording: trial.active, durationMillis: 4500000 }; },
  async stop() { trial.stops++; trial.active = trial.keep; return { hasError: false }; },
  async releaseSession() {},
};

const speech = {
  async availability() { return 'ready'; },
  async transcribe(path) {
    trial.transcribed.push(path);
    return 'A blue bicycle stands near the library. The farmer carries a green basket.';
  },
  async cancel() {},
};
export function SermonAudioProvider({ children }) {
  const [controller] = useState(() => createRecordingController(port, recordingFiles, recordingRepository,
    createTranscriptionService(speech, createTranscriptionRepository(withDatabase))));
  useEffect(() => {
    trial.controller = controller;
    void controller.recover();
    const timer = setInterval(() => void controller.poll(), 1000);
    return () => clearInterval(timer);
  }, [controller]);
  return <RecordingContext value={controller}>{children}</RecordingContext>;
}

export async function setAudioModeAsync() {}
export function useAudioPlayer({ uri }) {
  const [player] = useState(() => {
    let status = { isLoaded: true, playing: false, currentTime: 0, duration: 4500 };
    const listeners = new Set();
    const update = (changes) => { status = { ...status, ...changes }; listeners.forEach((listener) => listener()); };
    const result = {
      uri, update, read: () => status,
      subscribe: (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
      play: () => update({ playing: true }),
      pause: () => update({ playing: false }),
      seekTo: async (time) => update({ currentTime: time, didJustFinish: time === status.duration }),
      replace: () => update({ error: null }),
    };
    trial.players.push(result);
    return result;
  });
  return player;
}
export function useAudioPlayerStatus(player) {
  return useSyncExternalStore(player.subscribe, player.read, player.read);
}
