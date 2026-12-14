import { createContext, useContext, useSyncExternalStore } from 'react';
import { idleCapture, type RecordingController } from './recording-controller';
import { initialSpeechState } from './transcription';

export const RecordingContext = createContext<RecordingController | null>(null);
const emptySubscribe = () => () => {};
const emptySnapshot = () => idleCapture;
export function useRecordingController() { return useContext(RecordingContext); }
export function useRecordingSnapshot() {
  const controller = useRecordingController();
  return useSyncExternalStore(controller?.subscribe ?? emptySubscribe, controller?.getSnapshot ?? emptySnapshot, emptySnapshot);
}

// Stage navigation and journal lists don't need to rerender for each elapsed second.
const noOwner = () => null;
const noRevision = () => 0;
const noPhase = () => idleCapture.phase;
const noSpeech = () => initialSpeechState;
export function useSpeechState() {
  const service = useRecordingController()?.transcription;
  return useSyncExternalStore(service?.subscribe ?? emptySubscribe, service?.getSnapshot ?? noSpeech, noSpeech);
}
export function useRecordingPhase() {
  const controller = useRecordingController();
  return useSyncExternalStore(controller?.subscribe ?? emptySubscribe, controller?.getPhase ?? noPhase, noPhase);
}
export function useRecordingOwner() {
  const controller = useRecordingController();
  return useSyncExternalStore(controller?.subscribe ?? emptySubscribe, controller?.getOwner ?? noOwner, noOwner);
}
export function useRecordingRevision() {
  const controller = useRecordingController();
  return useSyncExternalStore(controller?.subscribe ?? emptySubscribe, controller?.getRevision ?? noRevision, noRevision);
}
