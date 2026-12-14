import type { ChurchJournalItem, ChurchSession, ChurchSessionListItem, ChurchWriting, FocusSupport } from '../../features/church/church-types';
import type { DatabaseAccess } from './database.types.ts';
import { visibleRecording } from './recording-repository.ts';

const sessionColumns = `id, title, started_at AS startedAt, updated_at AS updatedAt, ended_at AS endedAt,
  status, current_stage AS currentStage, sleep_quality AS sleepQuality, preparation_notes AS preparationNotes,
  sermon_notes AS sermonNotes, fellowship_capacity AS fellowshipCapacity, fellowship_notes AS fellowshipNotes,
  post_service_state AS postServiceState, decompress_notes AS decompressNotes, decompression_supports AS decompressionSupports`;
const listColumns = 'id, title, started_at AS startedAt, updated_at AS updatedAt, status, current_stage AS currentStage';

export function createChurchRepository(access: DatabaseAccess) {
  return {
    saveTitle(id: number, title: string | null): Promise<void> {
      return access(async (db) => {
        const result = await db.runAsync('UPDATE church_sessions SET title = ?, updated_at = ? WHERE id = ?',
          title?.trim() ? title : null, new Date().toISOString(), id);
        if (!result.changes) throw new Error('Church session not found.');
      });
    },
    createSession(stage: 'prepare' | 'sermon' = 'prepare'): Promise<number> {
      return access(async (db) => {
        const now = new Date().toISOString();
        return (await db.runAsync('INSERT INTO church_sessions (started_at, updated_at, current_stage) VALUES (?, ?, ?)',
          now, now, stage)).lastInsertRowId;
      });
    },
    listSessions(): Promise<ChurchJournalItem[]> {
      // A count is a cue to open the record, never evidence that a file can be played.
      return access((db) => db.getAllAsync(`SELECT ${listColumns},
        (SELECT COUNT(*) FROM church_sermon_recordings
          WHERE church_session_id = church_sessions.id AND ${visibleRecording}) AS recordingCount
        FROM church_sessions ORDER BY started_at DESC, id DESC`));
    },
    sessionSummary(id: number): Promise<ChurchSessionListItem | null> {
      return access((db) => db.getFirstAsync(`SELECT ${listColumns} FROM church_sessions WHERE id = ?`, id));
    },
    mostRecentResumable(): Promise<ChurchSessionListItem | null> {
      return access((db) => db.getFirstAsync(`SELECT ${listColumns} FROM church_sessions
        WHERE status = 'active' ORDER BY updated_at DESC, id DESC LIMIT 1`));
    },
    getSession(id: number): Promise<ChurchSession | null> {
      return access(async (db) => {
        const session = await db.getFirstAsync<Omit<ChurchSession, 'selectedFocusSupports'>>(
          `SELECT ${sessionColumns} FROM church_sessions WHERE id = ?`, id);
        if (!session) return null;
        const selectedFocusSupports = await db.getAllAsync<FocusSupport>(
          'SELECT support_key AS key, label FROM church_session_supports WHERE session_id = ? ORDER BY position', id);
        return { ...session, selectedFocusSupports };
      });
    },
    saveSession(id: number, writing: ChurchWriting): Promise<void> {
      return access((db) => db.withTransactionAsync(async () => {
        const result = await db.runAsync(`UPDATE church_sessions SET current_stage = ?, sleep_quality = ?,
          preparation_notes = ?, sermon_notes = ?, fellowship_capacity = ?, fellowship_notes = ?,
          post_service_state = ?, decompress_notes = ?, decompression_supports = ?, updated_at = ? WHERE id = ?`,
        writing.currentStage, writing.sleepQuality, writing.preparationNotes, writing.sermonNotes,
        writing.fellowshipCapacity, writing.fellowshipNotes, writing.postServiceState, writing.decompressNotes,
        writing.decompressionSupports, new Date().toISOString(), id);
        if (!result.changes) throw new Error('Church session not found.');
        // Replace only this session's selection snapshot, never the reusable preferences.
        await db.runAsync('DELETE FROM church_session_supports WHERE session_id = ?', id);
        for (const [position, support] of writing.selectedFocusSupports.entries()) {
          await db.runAsync('INSERT INTO church_session_supports (session_id, support_key, label, position) VALUES (?, ?, ?, ?)',
            id, support.key, support.label, position);
        }
      }));
    },
    resumeSession(id: number): Promise<void> {
      return access(async (db) => {
        const result = await db.runAsync("UPDATE church_sessions SET updated_at = ? WHERE id = ? AND status = 'active'", new Date().toISOString(), id);
        if (!result.changes) throw new Error('This Church session is not available to resume.');
      });
    },
    endSession(id: number): Promise<void> {
      return access(async (db) => {
        const now = new Date().toISOString();
        const result = await db.runAsync("UPDATE church_sessions SET status = 'ended', ended_at = ?, updated_at = ? WHERE id = ? AND status = 'active'", now, now, id);
        if (!result.changes && !await db.getFirstAsync('SELECT id FROM church_sessions WHERE id = ?', id)) throw new Error('Church session not found.');
      });
    },
    listPersonalSupports(): Promise<FocusSupport[]> {
      return access((db) => db.getAllAsync("SELECT 'custom:' || id AS key, label FROM church_support_preferences ORDER BY id"));
    },
    addPersonalSupport(label: string): Promise<FocusSupport> {
      const trimmed = label.trim();
      if (!trimmed) return Promise.reject(new Error('A support needs a name.'));
      return access(async (db) => {
        await db.runAsync('INSERT INTO church_support_preferences (label, created_at) VALUES (?, ?) ON CONFLICT(label) DO NOTHING', trimmed, new Date().toISOString());
        const support = await db.getFirstAsync<FocusSupport>("SELECT 'custom:' || id AS key, label FROM church_support_preferences WHERE label = ?", trimmed);
        if (!support) throw new Error('Could not open the support.');
        return support;
      });
    },
  };
}
