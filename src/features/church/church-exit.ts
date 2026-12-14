import type { RecordingController } from './audio/recording-controller.ts';

// Invoke Stop immediately, even when the writing queue is slow or rejects.
// Neither operation can stand in for the other. A retry uses the same buffers and file.
export async function settleChurchExit(
  sessionId: number,
  recorder: Pick<RecordingController, 'stopOwned' | 'ownsSession'> | null,
  flushAll: () => Promise<boolean>,
) {
  const stop = async () => !recorder || await recorder.stopOwned(sessionId);
  const [audio, writing] = await Promise.allSettled([stop(), flushAll()]);
  return {
    audioSaved: audio.status === 'fulfilled' && audio.value && !recorder?.ownsSession(sessionId),
    writingSaved: writing.status === 'fulfilled' && writing.value,
  };
}
