import type { FollowUp, JournalEntry, JournalListEntry, JournalWriting } from '../../features/journal/journal-types';
import type { DatabaseAccess, LocalDatabase } from './database.types.ts';

const entryColumns = `id, created_at AS createdAt, updated_at AS updatedAt, title, source, format,
  linked_practice_session_id AS linkedPracticeSessionId, freeform, scripture, observation,
  application, prayer, current_section AS currentSection`;
const followUpColumns = 'id, entry_id AS entryId, text, created_at AS createdAt, updated_at AS updatedAt';

async function readEntry(db: LocalDatabase, id: number) {
  return db.getFirstAsync<JournalEntry>(`SELECT ${entryColumns} FROM journal_entries WHERE id = ?`, id);
}

// Reuse the caller's transaction; never enter the repository queue from inside it.
export async function ensurePracticeJournal(db: LocalDatabase, sessionId: number) {
  await db.runAsync(`INSERT INTO journal_entries
    (created_at, updated_at, title, source, format, linked_practice_session_id)
    SELECT started_at, completed_at, scripture_reference, 'practice', 'practice', id
    FROM practice_sessions WHERE id = ? AND status = 'completed'
    ON CONFLICT(linked_practice_session_id) DO NOTHING`, sessionId);
}

export function createJournalRepository(access: DatabaseAccess) {
  return {
    createEntry(): Promise<number> {
      return access(async (db) => {
        const now = new Date().toISOString();
        const result = await db.runAsync(`INSERT INTO journal_entries
          (created_at, updated_at, source, format) VALUES (?, ?, 'manual', 'soap')`, now, now);
        return result.lastInsertRowId;
      });
    },

    listEntries(): Promise<JournalListEntry[]> {
      return access((db) => db.getAllAsync<JournalListEntry>(
        'SELECT id, created_at AS createdAt, title FROM journal_entries ORDER BY created_at DESC, id DESC'));
    },

    getEntry(id: number): Promise<JournalEntry | null> { return access((db) => readEntry(db, id)); },

    saveTitle(id: number, title: string | null): Promise<void> {
      return access(async (db) => {
        const result = await db.runAsync('UPDATE journal_entries SET title = ?, updated_at = ? WHERE id = ?',
          title?.trim() ? title : null, new Date().toISOString(), id);
        if (!result.changes) throw new Error('Journal entry not found.');
      });
    },

    saveEntry(id: number, format: JournalEntry['format'], writing: JournalWriting): Promise<void> {
      return access(async (db) => {
        const result = await db.runAsync(`UPDATE journal_entries SET freeform = ?, scripture = ?,
          observation = ?, application = ?, prayer = ?, current_section = ?, updated_at = ?
          WHERE id = ? AND format = ?`, writing.freeform, writing.scripture, writing.observation,
        writing.application, writing.prayer, writing.currentSection, new Date().toISOString(), id, format);
        // Editing preserves the stored format, including legacy freeform entries.
        if (!result.changes) throw new Error('The entry changed. Reopen it before continuing.');
      });
    },

    listFollowUps(entryId: number): Promise<FollowUp[]> {
      return access((db) => db.getAllAsync<FollowUp>(`SELECT ${followUpColumns} FROM follow_up_reflections
        WHERE entry_id = ? ORDER BY created_at, id`, entryId));
    },

    createFollowUp(entryId: number): Promise<FollowUp> {
      return access(async (db) => {
        const now = new Date().toISOString();
        const result = await db.runAsync(`INSERT INTO follow_up_reflections (entry_id, created_at, updated_at)
          VALUES (?, ?, ?)`, entryId, now, now);
        return { id: result.lastInsertRowId, entryId, text: '', createdAt: now, updatedAt: now };
      });
    },

    saveFollowUp(entryId: number, id: number, text: string): Promise<void> {
      return access(async (db) => {
        const result = await db.runAsync(`UPDATE follow_up_reflections SET text = ?, updated_at = ?
          WHERE id = ? AND entry_id = ?`, text, new Date().toISOString(), id, entryId);
        if (!result.changes) throw new Error('Follow-up not found.');
      });
    },
  };
}
