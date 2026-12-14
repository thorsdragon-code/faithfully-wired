import type { LocalDatabase } from './database.types.ts';
import { migrateJournal } from './journal-migration.ts';
import { migrateChurch } from './church-migration.ts';
import { migrateRecordings } from './recording-migration.ts';

export const SCHEMA_VERSION = 6;

export async function migrateDatabase(db: LocalDatabase) {
  await db.execAsync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  const version = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  if (version > SCHEMA_VERSION) throw new Error('This database needs a newer version of the app.');
  if (version === SCHEMA_VERSION) return;

  await db.withTransactionAsync(async () => {
    if (version === 0) {
      await db.execAsync(`
        CREATE TABLE practice_sessions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          started_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          completed_at TEXT,
          capacity TEXT NOT NULL CHECK (capacity IN ('very-little', 'can-engage', 'go-deeper')),
          scripture_reference TEXT NOT NULL,
          translation TEXT NOT NULL,
          content_id TEXT NOT NULL,
          status TEXT NOT NULL CHECK (status IN ('active', 'unfinished', 'completed')),
          current_step_id TEXT NOT NULL,
          completion_reason TEXT CHECK (completion_reason IN ('final', 'chosen')),
          CHECK ((status = 'completed' AND completed_at IS NOT NULL AND completion_reason IS NOT NULL)
            OR (status != 'completed' AND completed_at IS NULL AND completion_reason IS NULL))
        );
        CREATE INDEX sessions_recent ON practice_sessions(started_at DESC, id DESC);
        CREATE INDEX sessions_resumable ON practice_sessions(status, updated_at DESC, id DESC);
        CREATE TABLE practice_responses (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          session_id INTEGER NOT NULL REFERENCES practice_sessions(id),
          step_id TEXT NOT NULL,
          step_type TEXT NOT NULL CHECK (step_type IN ('reflection', 'prayer')),
          step_label TEXT NOT NULL,
          prompt TEXT NOT NULL,
          position INTEGER NOT NULL,
          original_text TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          UNIQUE(session_id, step_id)
        );
        CREATE TABLE response_revisions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          response_id INTEGER NOT NULL REFERENCES practice_responses(id),
          text TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        CREATE INDEX revisions_latest ON response_revisions(response_id, id DESC);
        CREATE TABLE follow_up_reflections (
          session_id INTEGER PRIMARY KEY REFERENCES practice_sessions(id),
          text TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        PRAGMA user_version = 1;
      `);
    }
    if (version < 2) await migrateJournal(db);
    if (version < 3) await migrateChurch(db);
    if (version < 4) await db.execAsync('ALTER TABLE church_sessions ADD COLUMN title TEXT; PRAGMA user_version = 4;');
    if (version < 5) await migrateRecordings(db);
    if (version < 6) await db.execAsync(`
      ALTER TABLE church_sermon_recordings ADD COLUMN transcription_status TEXT
        CHECK (transcription_status IN ('queued','ready','empty','failed'));
      ALTER TABLE church_sermon_recordings ADD COLUMN transcript TEXT;
      ALTER TABLE church_sermon_recordings ADD COLUMN automatic_notes TEXT;
      PRAGMA user_version = 6;
    `);
  });
}
