-- Frozen Milestone 3 schema from e39572c (before Journal). Synthetic data only.
PRAGMA foreign_keys = ON;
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
