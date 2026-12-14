import type { LocalDatabase } from './database.types.ts';

export async function migrateRecordings(db: LocalDatabase) {
  await db.execAsync(`
    CREATE TABLE church_sermon_recordings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      church_session_id INTEGER NOT NULL REFERENCES church_sessions(id),
      created_at TEXT NOT NULL,
      stopped_at TEXT,
      duration_millis INTEGER NOT NULL DEFAULT 0 CHECK (duration_millis >= 0),
      relative_file_path TEXT UNIQUE,
      mime_type TEXT NOT NULL DEFAULT 'audio/mp4',
      file_size_bytes INTEGER CHECK (file_size_bytes >= 0),
      status TEXT NOT NULL CHECK (status IN ('preparing','recording','saved','interrupted','unavailable','deleting','deleted')),
      interruption_details TEXT
    );
    CREATE INDEX sermon_session_order ON church_sermon_recordings(church_session_id, created_at, id);
    CREATE UNIQUE INDEX sermon_single_capture ON church_sermon_recordings((1)) WHERE status IN ('preparing','recording');
    PRAGMA user_version = 5;
  `);
}
