import { AudioModule, type AudioStream, useAudioStream } from 'expo-audio';
import { File } from 'expo-file-system';
import { type PropsWithChildren, useLayoutEffect, useMemo } from 'react';
import { AccessibilityInfo, AppState } from 'react-native';
import { recordingRepository } from '@/lib/database/repository';
import { createMicTestPort } from './mic-test-port';
import { RecordingContext } from './recording-context';
import { createRecordingController, recordingAnnouncement } from './recording-controller';
import { createTranscriptionRepository } from '@/lib/database/transcription-repository';
import { withDatabase } from '@/lib/database/database';
import { createTranscriptionService } from './transcription';
import { LocalSpeech, makeLocalSpeech } from './local-speech.ios';
import { micDestination, recordingFiles } from './recording-files.ios';

export function SermonAudioProvider({ children }: PropsWithChildren) {
  if (typeof Reflect.get(AudioModule, 'AudioStream') !== 'function') return children;
  return <MicTestProvider>{children}</MicTestProvider>;
}

function MicTestProvider({ children }: PropsWithChildren) {
  const { stream } = useAudioStream({ sampleRate: 16000, channels: 1, encoding: 'int16' });
  const supported = typeof stream.startFileRecordingAsync === 'function';
  const { controller, setMounted, bridge } = useMemo(() => createTestController(stream), [stream]);

  useLayoutEffect(() => {
    if (!supported) return;
    setMounted(true);
    const stop = () => {
      // Stop calls the native stream synchronously before waiting on SQLite.
      // An unfinished Start is invalidated and rechecks each late callback.
      void controller.stop('system-interruption');
      try { if (stream.isStreaming) stream.stop(); } catch { /* Controller verifies and offers retry. */ }
    };
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') stop();
      else if (!controller.busy()) void controller.transcription?.run();
    });
    const clock = setInterval(() => {
      if (AppState.currentState !== 'active') stop();
      else void controller.poll();
    }, 1000);
    let previous = controller.getSnapshot();
    const unsubscribe = controller.subscribe(() => {
      const next = controller.getSnapshot();
      const announcement = recordingAnnouncement(previous, next);
      previous = next;
      if (announcement) AccessibilityInfo.announceForAccessibility(announcement);
    });
    void controller.recover();
    return () => {
      setMounted(false);
      clearInterval(clock);
      subscription.remove();
      unsubscribe();
      stop();
    };
  }, [controller, setMounted, stream, supported]);

  return <RecordingContext value={supported ? controller : null}>{children}{supported ? <LocalSpeech bridge={bridge} /> : null}</RecordingContext>;
}

function createTestController(stream: AudioStream) {
  let mounted = false;
  const port = createMicTestPort({
    stream,
    permission: (request) => request ? AudioModule.requestRecordingPermissionsAsync()
      : AudioModule.getRecordingPermissionsAsync(),
    foreground: () => mounted && AppState.currentState === 'active',
    destination: micDestination,
    size: (uri) => { const file = new File(uri); return file.exists ? file.size : 0; },
  });
  const bridge = makeLocalSpeech();
  const speech = createTranscriptionService(bridge, createTranscriptionRepository(withDatabase));
  return { bridge, controller: createRecordingController(port, recordingFiles, recordingRepository, speech),
    setMounted(value: boolean) { mounted = value; } };
}
