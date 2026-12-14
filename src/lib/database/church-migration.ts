import type { LocalDatabase } from './database.types.ts';

// Additive migration, inside the existing schema transaction. No earlier tables change.
export async function migrateChurch(db: LocalDatabase) {
  await db.execAsync(`
    CREATE TABLE church_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      started_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      ended_at TEXT,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ended')),
      current_stage TEXT NOT NULL DEFAULT 'prepare'
        CHECK (current_stage IN ('prepare', 'arrive', 'worship', 'sermon', 'fellowship', 'decompress')),
      sleep_quality TEXT CHECK (sleep_quality IN ('Restful', 'Mixed', 'Difficult', 'Prefer not to say')),
      preparation_notes TEXT NOT NULL DEFAULT '',
      sermon_notes TEXT NOT NULL DEFAULT '',
      fellowship_capacity TEXT CHECK (fellowship_capacity IN ('very-little', 'can-engage', 'go-deeper')),
      fellowship_notes TEXT NOT NULL DEFAULT '',
      post_service_state TEXT CHECK (post_service_state IN ('Drained', 'About the same', 'Steadier', 'Something else', 'Prefer not to say')),
      decompress_notes TEXT NOT NULL DEFAULT '',
      decompression_supports TEXT NOT NULL DEFAULT '',
      CHECK ((status = 'active' AND ended_at IS NULL) OR (status = 'ended' AND ended_at IS NOT NULL))
    );
    CREATE INDEX church_recent ON church_sessions(started_at DESC, id DESC);
    CREATE INDEX church_resume ON church_sessions(status, updated_at DESC, id DESC);
    CREATE TABLE church_support_preferences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      label TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK (length(trim(label)) > 0),
      created_at TEXT NOT NULL
    );
    CREATE TABLE church_session_supports (
      session_id INTEGER NOT NULL REFERENCES church_sessions(id),
      support_key TEXT NOT NULL,
      label TEXT NOT NULL,
      position INTEGER NOT NULL,
      PRIMARY KEY (session_id, support_key)
    );
    PRAGMA user_version = 3;
  `);
}
