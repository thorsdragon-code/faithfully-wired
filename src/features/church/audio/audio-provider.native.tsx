import { isRunningInExpoGo, requireOptionalNativeModule } from 'expo';
import { AudioModule, requestNotificationPermissionsAsync, setAudioModeAsync, useAudioRecorder, type RecordingStatus } from 'expo-audio';
import { type PropsWithChildren, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, Platform } from 'react-native';
import { recordingRepository } from '@/lib/database/repository';
import { withDatabase } from '@/lib/database/database';
import { createTranscriptionRepository } from '@/lib/database/transcription-repository';
import { createTranscriptionService, type DeviceSpeech } from './transcription';
import { RecordingContext } from './recording-context';
import { createRecordingController, recordingAnnouncement } from './recording-controller';
import { recordingFiles } from './recording-files';
import { sermonRecordingOptions } from './recording-options';
import { recordingCompletion } from './recording-types';

export function SermonAudioProvider({ children }: PropsWithChildren) {
  // Expo Go cannot apply our iOS native interruption guard.
  if (Platform.OS === 'ios' && isRunningInExpoGo()) return children;
  return <NativeCapture>{children}</NativeCapture>;
}

function NativeCapture({ children }: PropsWithChildren) {
  const eventHandler = useRef<(event: RecordingStatus) => void>(() => {});
  const recorder = useAudioRecorder(sermonRecordingOptions, (event) => eventHandler.current(event));
  const [capture] = useState(() => {
    let stopResult: ((result: { hasError: boolean }) => void) | null = null;
    let currentUri: string | null = null;
    const speech = Platform.OS === 'ios' ? requireOptionalNativeModule<DeviceSpeech>('SermonTranscription') : null;
    const controller = createRecordingController({
      permission: (request) => request ? AudioModule.requestRecordingPermissionsAsync() : AudioModule.getRecordingPermissionsAsync(),
      // The Android foreground recording service requires POST_NOTIFICATIONS at preparation.
      requestRecordingNotification: Platform.OS === 'android' && Platform.Version >= 33
        ? requestNotificationPermissionsAsync : undefined,
      async prepare() {
        currentUri = null;
        await setAudioModeAsync({ allowsRecording: true, allowsBackgroundRecording: true,
          playsInSilentMode: true, shouldPlayInBackground: false, interruptionMode: 'doNotMix' });
        // Passing options on every prepare gives each recording a new native-generated filename.
        await recorder.prepareToRecordAsync(sermonRecordingOptions);
        if (!recorder.uri) throw new Error('No recording file.');
        currentUri = recorder.uri;
        return currentUri;
      },
      record: () => recorder.record(),
      status() {
        // Permission loss or an interruption can make the native status and recorder disagree.
        // Either active signal blocks release. A disagreement during capture needs a safe stop.
        const status = recorder.getStatus();
        const live = recorder.isRecording;
        return { ...status, isRecording: live || status.isRecording, inconsistent: live !== status.isRecording };
      },
      async stop() {
        // Android can resolve stop() even when finalization failed; its status event is authoritative.
        let timer: ReturnType<typeof setTimeout>;
        const event = new Promise<{ hasError: boolean }>((resolve) => {
          stopResult = resolve;
          timer = setTimeout(() => resolve({ hasError: true }), 2500);
        });
        try { await recorder.stop(); return await event; }
        finally { clearTimeout(timer!); stopResult = null; }
      },
      releaseSession: () => setAudioModeAsync({ allowsRecording: false, allowsBackgroundRecording: false, shouldPlayInBackground: false }),
    }, recordingFiles, recordingRepository,
    speech ? createTranscriptionService(speech, createTranscriptionRepository(withDatabase)) : null);
    return { controller, onStatus(event: RecordingStatus) {
      const completion = recordingCompletion(currentUri, event);
      if (!completion) return;
      if (stopResult) stopResult({ hasError: completion === 'error' });
      else controller.nativeFinished(completion === 'error');
    } };
  });
  const { controller } = capture;

  useEffect(() => {
    eventHandler.current = capture.onStatus;
    void controller.recover();
    const timer = setInterval(() => { void controller.poll(); }, 1000);
    const app = AppState.addEventListener('change', (state) => {
      // Do not stop on backgrounding. Native background capture owns that lifecycle.
      if (state === 'active') {
        void controller.poll();
        if (controller.getSnapshot().ready && !controller.busy()) void controller.transcription?.run();
      }
    });
    let previous = controller.getSnapshot();
    const unsubscribe = controller.subscribe(() => {
      const next = controller.getSnapshot();
      const announcement = recordingAnnouncement(previous, next);
      previous = next;
      if (announcement) AccessibilityInfo.announceForAccessibility(announcement);
    });
    return () => { clearInterval(timer); app.remove(); unsubscribe(); };
  }, [controller, capture]);

  return <RecordingContext value={controller}>{children}</RecordingContext>;
}
