-- Frozen Milestone 4 schema for non-destructive upgrade verification.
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
          updated_at TEXT NOT NULL, pending_text TEXT,
          UNIQUE(session_id, step_id)
        );

CREATE TABLE response_revisions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          response_id INTEGER NOT NULL REFERENCES practice_responses(id),
          text TEXT NOT NULL,
          created_at TEXT NOT NULL
        );

CREATE INDEX revisions_latest ON response_revisions(response_id, id DESC);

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

CREATE TABLE follow_up_reflections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entry_id INTEGER NOT NULL REFERENCES journal_entries(id),
      text TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

CREATE INDEX follow_ups_entry ON follow_up_reflections(entry_id, created_at, id);
PRAGMA user_version = 2;
