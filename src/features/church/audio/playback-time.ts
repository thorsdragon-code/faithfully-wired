import type { FileAvailability, SermonRecording } from './recording-types.ts';

export function playbackSource(record: Pick<SermonRecording, 'status' | 'relativeFilePath'>, file: FileAvailability) {
  if (!['saved', 'interrupted', 'unavailable'].includes(record.status) || !record.relativeFilePath) return null;
  // Existence lets us try the decoder. It cannot prove continuity or playability.
  return file.exists && (file.size ?? 0) > 0 ? file.uri : null;
}

export function seekPosition(seconds: number, duration: number) {
  if (!Number.isFinite(seconds) || !Number.isFinite(duration) || duration <= 0) return null;
  return Math.max(0, Math.min(seconds, duration));
}

export function enteredTime(minutes: string, seconds: string) {
  if ((!minutes && !seconds) || !/^\d*$/.test(minutes) || !/^\d{0,2}$/.test(seconds) || Number(seconds) > 59) return null;
  const target = Number(minutes) * 60 + Number(seconds);
  return Number.isSafeInteger(target) ? target : null;
}

// The capture controller pauses all registered players before running this action.
// A seek while paused must remain silent. Blur or background invalidates a pending Play.
export async function positionPlayer(
  player: { seekTo: (time: number, before: number, after: number) => Promise<void>; play: () => void },
  position: number | null, shouldPlay: boolean, stillFocused: () => boolean,
) {
  if (!stillFocused()) return;
  if (position !== null) await player.seekTo(position, 0, 0);
  if (shouldPlay && stillFocused()) player.play();
}
