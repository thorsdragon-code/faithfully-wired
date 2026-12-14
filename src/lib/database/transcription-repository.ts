import type { DatabaseAccess } from './database.types.ts';

export type TranscriptionJob = { id: number; path: string };
export type TranscriptResult = { transcript: string; notes: string[] };
type Outcome = 'failed' | 'empty' | TranscriptResult;

// Results live on the segment itself. No writing fields, other visits, or audio bytes enter this API.
export function createTranscriptionRepository(access: DatabaseAccess) {
  return {
    next(): Promise<TranscriptionJob | null> {
      return access((db) => db.getFirstAsync(`SELECT id, relative_file_path AS path FROM church_sermon_recordings
        WHERE transcription_status = 'queued' AND status IN ('saved','interrupted')
          AND relative_file_path IS NOT NULL ORDER BY created_at, id LIMIT 1`));
    },
    request(id: number) {
      return access(async (db) => {
        const result = await db.runAsync(`UPDATE church_sermon_recordings SET transcription_status = 'queued'
          WHERE id = ? AND status IN ('saved','interrupted') AND relative_file_path IS NOT NULL
          AND (transcription_status IS NULL OR transcription_status IN ('failed','empty'))`, id);
        if (!result.changes) throw new Error('Recording cannot be queued.');
      });
    },
    finish(job: TranscriptionJob, outcome: Outcome) {
      return access(async (db) => {
        const result = typeof outcome === 'string' ? null : outcome;
        // A completion after cancellation or deletion must never recreate private text.
        const update = await db.runAsync(`UPDATE church_sermon_recordings
          SET transcription_status = ?, transcript = ?, automatic_notes = ?
          WHERE id = ? AND relative_file_path = ? AND status IN ('saved','interrupted')
            AND transcription_status = 'queued'`,
        typeof outcome === 'string' ? outcome : 'ready', result?.transcript ?? null,
        result ? JSON.stringify(result.notes) : null, job.id, job.path);
        return update.changes === 1;
      });
    },
    read(id: number): Promise<TranscriptResult | null> {
      return access(async (db) => {
        const result = await db.getFirstAsync<{ transcript: string; notes: string }>(`SELECT transcript, automatic_notes AS notes
          FROM church_sermon_recordings WHERE id = ? AND transcription_status = 'ready'`, id);
        if (!result) return null;
        const notes: unknown = JSON.parse(result.notes);
        if (!Array.isArray(notes) || !notes.every((text) => typeof text === 'string' && result.transcript.includes(text))) {
          throw new Error('Invalid draft notes.');
        }
        return { transcript: result.transcript, notes };
      });
    },
    clear(id: number) {
      return access(async (db) => {
        await db.runAsync(`UPDATE church_sermon_recordings
          SET transcript = NULL, automatic_notes = NULL, transcription_status = NULL WHERE id = ?`, id);
      });
    },
  };
}
export type TranscriptionRepository = ReturnType<typeof createTranscriptionRepository>;
