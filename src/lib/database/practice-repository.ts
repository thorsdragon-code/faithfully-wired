import type { Capacity } from '../../features/capacity/capacity';
import { CURRENT_PRACTICE_ID, getPracticeContent } from '../../features/practice/practice-catalog.ts';
import type { CompletionReason, PracticeSession, SavedResponse, SessionDetail, SessionStatus } from '../../features/practice/session-types';
import type { DatabaseAccess, LocalDatabase } from './database.types.ts';
import { ensurePracticeJournal } from './journal-repository.ts';

const sessionColumns = `id, started_at AS startedAt, updated_at AS updatedAt,
  completed_at AS completedAt, capacity, scripture_reference AS scriptureReference,
  translation, content_id AS contentId, status, current_step_id AS currentStepId,
  completion_reason AS completionReason`;

async function readSession(db: LocalDatabase, id: number) {
  return db.getFirstAsync<PracticeSession>(`SELECT ${sessionColumns} FROM practice_sessions WHERE id = ?`, id);
}

async function appendRevision(db: LocalDatabase, sessionId: number, responseId: number, text: string) {
  if ((await readSession(db, sessionId))?.status !== 'completed') throw new Error('Only saved reflections can be revised.');
  const original = await db.getFirstAsync<{ original_text: string }>(
    'SELECT original_text FROM practice_responses WHERE id = ? AND session_id = ?', responseId, sessionId);
  if (!original) throw new Error('Response not found.');
  const latest = await db.getFirstAsync<{ text: string }>(
    'SELECT text FROM response_revisions WHERE response_id = ? ORDER BY id DESC LIMIT 1', responseId);
  if ((latest?.text ?? original.original_text) !== text) {
    const now = new Date().toISOString();
    await db.runAsync('INSERT INTO response_revisions (response_id, text, created_at) VALUES (?, ?, ?)',
      responseId, text, now);
    await db.runAsync('UPDATE journal_entries SET updated_at = ? WHERE linked_practice_session_id = ?', now, sessionId);
  }
  await db.runAsync('UPDATE practice_responses SET pending_text = NULL WHERE id = ?', responseId);
}

export function createPracticeRepository(access: DatabaseAccess) {
  return {
    createSession(capacity: Capacity): Promise<number> {
      const content = getPracticeContent(CURRENT_PRACTICE_ID, capacity);
      return access(async (db) => {
        let id = 0;
        const now = new Date().toISOString();
        await db.withTransactionAsync(async () => {
          const result = await db.runAsync(`INSERT INTO practice_sessions
            (started_at, updated_at, capacity, scripture_reference, translation, content_id, status, current_step_id)
            VALUES (?, ?, ?, ?, ?, ?, 'active', ?)`,
          now, now, capacity, content.passage.reference, content.passage.translation, content.id, content.steps[0].id);
          id = result.lastInsertRowId;
          for (const [position, step] of content.steps.entries()) {
            if (step.kind !== 'reflection' && step.kind !== 'prayer') continue;
            await db.runAsync(`INSERT INTO practice_responses
              (session_id, step_id, step_type, step_label, prompt, position, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, id, step.id, step.kind, step.title, step.prompt, position, now, now);
          }
        });
        return id;
      });
    },

    listSessions(): Promise<PracticeSession[]> {
      return access((db) => db.getAllAsync<PracticeSession>(
        `SELECT ${sessionColumns} FROM practice_sessions ORDER BY started_at DESC, id DESC`));
    },

    mostRecentResumable(): Promise<PracticeSession | null> {
      return access((db) => db.getFirstAsync<PracticeSession>(`SELECT ${sessionColumns} FROM practice_sessions
        WHERE status != 'completed' ORDER BY updated_at DESC, id DESC LIMIT 1`));
    },

    getSession(id: number): Promise<SessionDetail | null> {
      return access(async (db) => {
        const session = await readSession(db, id);
        if (!session) return null;
        const responses = await db.getAllAsync<SavedResponse>(`SELECT r.id, r.step_id AS stepId,
          r.step_type AS stepType, r.step_label AS stepLabel, r.prompt, r.original_text AS originalText,
          COALESCE(r.pending_text, (SELECT text FROM response_revisions WHERE response_id = r.id ORDER BY id DESC LIMIT 1), r.original_text) AS text,
          r.pending_text AS pendingText,
          (SELECT id FROM response_revisions WHERE response_id = r.id ORDER BY id DESC LIMIT 1) AS revisionId,
          r.created_at AS createdAt, r.updated_at AS updatedAt
          FROM practice_responses r WHERE session_id = ? ORDER BY position`, id);
        const journal = await db.getFirstAsync<{ id: number }>('SELECT id FROM journal_entries WHERE linked_practice_session_id = ?', id);
        return { session, responses, journalEntryId: journal?.id ?? null };
      });
    },

    resumeSession(id: number): Promise<void> {
      return access(async (db) => {
        const session = await readSession(db, id);
        if (!session || session.status === 'completed') return;
        const content = getPracticeContent(session.contentId, session.capacity);
        if (!content.steps.some((step) => step.id === session.currentStepId)) throw new Error('Unavailable saved step.');
        await db.runAsync("UPDATE practice_sessions SET status = 'active', updated_at = ? WHERE id = ?", new Date().toISOString(), id);
      });
    },

    saveSession(id: number, currentStepId: string, responses: Readonly<Record<string, string>>,
      status: SessionStatus = 'active', reason: CompletionReason | null = null): Promise<void> {
      return access(async (db) => {
        await db.withTransactionAsync(async () => {
          const session = await readSession(db, id);
          if (!session) throw new Error('Practice not found.');
          // Late autosaves and repeated Finish taps must never alter a completed original.
          if (session.status === 'completed') { await ensurePracticeJournal(db, id); return; }
          const content = getPracticeContent(session.contentId, session.capacity);
          if (!content.steps.some((step) => step.id === currentStepId)) throw new Error('Unavailable practice step.');
          const now = new Date().toISOString();
          for (const step of content.steps) {
            if ((step.kind !== 'reflection' && step.kind !== 'prayer') || responses[step.id] === undefined) continue;
            const text = responses[step.id];
            await db.runAsync(`UPDATE practice_responses SET original_text = ?, updated_at = ?
              WHERE session_id = ? AND step_id = ? AND original_text != ?`, text, now, id, step.id, text);
          }
          await db.runAsync(`UPDATE practice_sessions SET current_step_id = ?, status = ?,
            updated_at = ?, completed_at = ?, completion_reason = ? WHERE id = ?`, currentStepId, status, now,
          status === 'completed' ? now : null, status === 'completed' ? reason : null, id);
          if (status === 'completed') await ensurePracticeJournal(db, id);
        });
      });
    },

    saveRevision(sessionId: number, responseId: number, text: string): Promise<void> {
      return access(async (db) => {
        await db.withTransactionAsync(() => appendRevision(db, sessionId, responseId, text));
      });
    },

    savePendingRevisions(sessionId: number): Promise<void> {
      return access(async (db) => {
        await db.withTransactionAsync(async () => {
          const pending = await db.getAllAsync<{ id: number; text: string }>(
            'SELECT id, pending_text AS text FROM practice_responses WHERE session_id = ? AND pending_text IS NOT NULL', sessionId);
          for (const response of pending) await appendRevision(db, sessionId, response.id, response.text);
        });
      });
    },

    saveResponseDraft(sessionId: number, responseId: number, text: string): Promise<void> {
      return access(async (db) => {
        await db.withTransactionAsync(async () => {
          const result = await db.runAsync(`UPDATE practice_responses SET pending_text = ?
            WHERE id = ? AND session_id = ? AND EXISTS
            (SELECT 1 FROM practice_sessions WHERE id = ? AND status = 'completed')`, text, responseId, sessionId, sessionId);
          if (!result.changes) throw new Error('Saved response not available.');
          await db.runAsync('UPDATE journal_entries SET updated_at = ? WHERE linked_practice_session_id = ?',
            new Date().toISOString(), sessionId);
        });
      });
    },
  };
}
