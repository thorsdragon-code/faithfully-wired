import type { SermonRecording } from '../../features/church/audio/recording-types.ts';
import { validateRecordingPath } from '../../features/church/audio/recording-types.ts';
import type { DatabaseAccess } from './database.types.ts';

const columns = `id, church_session_id AS churchSessionId, created_at AS createdAt, stopped_at AS stoppedAt,
  duration_millis AS durationMillis, relative_file_path AS relativeFilePath, mime_type AS mimeType,
  file_size_bytes AS fileSizeBytes, status, interruption_details AS interruptionDetails,
  transcription_status AS transcriptionStatus`;
// Preparing and cancelling without any captured bytes leaves no audio to look for.
export const visibleRecording = `status != 'deleted'
  AND NOT (status = 'unavailable' AND interruption_details IS 'start-cancelled')`;

export function createRecordingRepository(access: DatabaseAccess) {
  return {
    create(churchSessionId: number): Promise<SermonRecording> {
      return access(async (db) => {
        const result = await db.runAsync("INSERT INTO church_sermon_recordings (church_session_id, created_at, status) VALUES (?, ?, 'preparing')",
          churchSessionId, new Date().toISOString());
        return (await db.getFirstAsync<SermonRecording>(`SELECT ${columns} FROM church_sermon_recordings WHERE id = ?`, result.lastInsertRowId))!;
      });
    },
    get(id: number): Promise<SermonRecording | null> {
      return access((db) => db.getFirstAsync(`SELECT ${columns} FROM church_sermon_recordings WHERE id = ?`, id));
    },
    list(churchSessionId: number, includeRetainedText = false): Promise<SermonRecording[]> {
      return access((db) => db.getAllAsync(`SELECT ${columns} FROM church_sermon_recordings
        WHERE church_session_id = ? AND ((${visibleRecording}) OR (? AND transcription_status = 'ready'))
        ORDER BY created_at, id`, churchSessionId, Number(includeRetainedText)));
    },
    pending(): Promise<SermonRecording[]> {
      return access((db) => db.getAllAsync(`SELECT ${columns} FROM church_sermon_recordings WHERE status IN ('preparing','recording','deleting') ORDER BY id`));
    },
    attach(id: number, path: string): Promise<void> {
      validateRecordingPath(path);
      return access(async (db) => {
        const result = await db.runAsync("UPDATE church_sermon_recordings SET relative_file_path = ?, mime_type = ? WHERE id = ? AND status = 'preparing' AND relative_file_path IS NULL", path, path.endsWith('.wav') ? 'audio/wav' : 'audio/mp4', id);
        if (!result.changes) throw new Error('Recording cannot be attached.');
      });
    },
    started(id: number): Promise<void> {
      return access(async (db) => {
        const result = await db.runAsync("UPDATE church_sermon_recordings SET status = 'recording' WHERE id = ? AND status = 'preparing' AND relative_file_path IS NOT NULL", id);
        if (!result.changes) throw new Error('Recording cannot start.');
      });
    },
    checkpoint(id: number, duration: number): Promise<void> {
      return access(async (db) => { await db.runAsync("UPDATE church_sermon_recordings SET duration_millis = MAX(duration_millis, ?) WHERE id = ? AND status = 'recording'", Math.round(duration), id); });
    },
    finish(id: number, result: { status: 'saved' | 'interrupted' | 'unavailable'; durationMillis: number; fileSizeBytes: number | null; details: string | null }, automatic = false): Promise<void> {
      return access(async (db) => {
        const update = await db.runAsync(`UPDATE church_sermon_recordings SET status = ?, stopped_at = COALESCE(stopped_at, ?),
          duration_millis = MAX(duration_millis, ?), file_size_bytes = ?, interruption_details = ?,
          transcription_status = COALESCE(transcription_status, ?)
          WHERE id = ? AND status NOT IN ('deleting','deleted')`, result.status, new Date().toISOString(),
        Math.round(result.durationMillis), result.fileSizeBytes, result.details,
        automatic && result.status === 'saved' ? 'queued' : null, id);
        if (!update.changes) throw new Error('Recording cannot be saved.');
      });
    },
    markDeleting(id: number): Promise<void> {
      return access(async (db) => {
        const result = await db.runAsync(`UPDATE church_sermon_recordings SET status = 'deleting',
          transcription_status = CASE WHEN transcription_status = 'ready' THEN 'ready' END
          WHERE id = ? AND status NOT IN ('preparing','recording','deleted')`, id);
        if (!result.changes) throw new Error('Stop this recording before deleting it.');
      });
    },
    markDeleted(id: number): Promise<void> {
      return access(async (db) => { await db.runAsync("UPDATE church_sermon_recordings SET status = 'deleted', relative_file_path = NULL, file_size_bytes = NULL WHERE id = ? AND status = 'deleting'", id); });
    },
  };
}
export type RecordingRepository = ReturnType<typeof createRecordingRepository>;
