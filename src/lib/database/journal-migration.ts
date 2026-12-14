import type { LocalDatabase } from './database.types.ts';

// Called inside the schema migration transaction. Existing practice tables stay intact.
export async function migrateJournal(db: LocalDatabase) {
  await db.execAsync(`
    CREATE TABLE journal_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      title TEXT,
      source TEXT NOT NULL CHECK (source IN ('manual', 'practice')),
      format TEXT NOT NULL CHECK (format IN ('freeform', 'soap', 'practice')),
      linked_practice_session_id INTEGER UNIQUE REFERENCES practice_sessions(id),
      freeform TEXT NOT NULL DEFAULT '',
      scripture TEXT NOT NULL DEFAULT '',
      observation TEXT NOT NULL DEFAULT '',
      application TEXT NOT NULL DEFAULT '',
      prayer TEXT NOT NULL DEFAULT '',
      current_section TEXT NOT NULL DEFAULT 'scripture'
        CHECK (current_section IN ('scripture', 'observation', 'application', 'prayer')),
      CHECK ((source = 'manual' AND format IN ('freeform', 'soap') AND linked_practice_session_id IS NULL)
        OR (source = 'practice' AND format = 'practice' AND linked_practice_session_id IS NOT NULL)),
      CHECK (format != 'practice' OR (freeform = '' AND scripture = '' AND observation = '' AND application = '' AND prayer = ''))
    );
    CREATE INDEX journal_recent ON journal_entries(created_at DESC, id DESC);
    INSERT INTO journal_entries (created_at, updated_at, title, source, format, linked_practice_session_id)
      SELECT started_at, completed_at, scripture_reference, 'practice', 'practice', id
      FROM practice_sessions WHERE status = 'completed' ORDER BY started_at, id;

    ALTER TABLE practice_responses ADD COLUMN pending_text TEXT;

    ALTER TABLE follow_up_reflections RENAME TO legacy_follow_up_reflections;
    CREATE TABLE follow_up_reflections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entry_id INTEGER NOT NULL REFERENCES journal_entries(id),
      text TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX follow_ups_entry ON follow_up_reflections(entry_id, created_at, id);
    INSERT INTO follow_up_reflections (entry_id, text, created_at, updated_at)
      SELECT j.id, f.text, f.created_at, f.updated_at
      FROM legacy_follow_up_reflections f
      JOIN journal_entries j ON j.linked_practice_session_id = f.session_id;
  `);
  const counts = await db.getFirstAsync<{ oldCount: number; newCount: number }>(`
    SELECT (SELECT COUNT(*) FROM legacy_follow_up_reflections) AS oldCount,
      (SELECT COUNT(*) FROM follow_up_reflections) AS newCount`);
  if (!counts || counts.oldCount !== counts.newCount) throw new Error('Follow-up migration could not preserve every note.');
  // Drop only the superseded table after verifying that all notes were copied.
  await db.execAsync('DROP TABLE legacy_follow_up_reflections; PRAGMA user_version = 2;');
}
