import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';

import { serializeDatabase } from '../src/lib/database/database.types.ts';
import { migrateDatabase } from '../src/lib/database/schema.ts';
import { createPracticeRepository } from '../src/lib/database/practice-repository.ts';
import { CURRENT_PRACTICE_ID, getPracticeContent } from '../src/features/practice/practice-catalog.ts';
import { parseSessionId } from '../src/features/practice/session-types.ts';

// Real file-backed SQLite, with the same small async surface used by Expo.
async function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'faithfully-wired-test-'));
  const path = join(directory, 'practice.db');
  let connection;
  let adapter;
  function open() {
    connection = new DatabaseSync(path);
    adapter = {
      async execAsync(sql) { connection.exec(sql); },
      async runAsync(sql, ...params) {
        const result = connection.prepare(sql).run(...params);
        return { lastInsertRowId: Number(result.lastInsertRowid), changes: Number(result.changes) };
      },
      async getFirstAsync(sql, ...params) { return connection.prepare(sql).get(...params) ?? null; },
      async getAllAsync(sql, ...params) { return connection.prepare(sql).all(...params); },
      async withTransactionAsync(work) {
        connection.exec('BEGIN');
        try { await work(); connection.exec('COMMIT'); }
        catch (error) { connection.exec('ROLLBACK'); throw error; }
      },
    };
    return adapter;
  }
  await migrateDatabase(open());
  t.after(() => {
    connection.close();
    // Remove only the known files inside this test's freshly-created temporary directory.
    for (const suffix of ['', '-wal', '-shm']) rmSync(path + suffix, { force: true });
    rmdirSync(directory);
  });
  const access = serializeDatabase(async () => adapter);
  return {
    repository: createPracticeRepository(access), access,
    async reopen() { connection.close(); await migrateDatabase(open()); },
  };
}

test('schema initialization is repeatable and never resets a newer database', async (t) => {
  const { repository, access, reopen } = await fixture(t);
  const id = await repository.createSession('very-little');
  await reopen();
  assert.equal((await repository.getSession(id)).session.contentId, CURRENT_PRACTICE_ID);
  await access((db) => db.execAsync('PRAGMA user_version = 2'));
  await assert.rejects(access(migrateDatabase), /newer version/);
  assert.equal((await repository.listSessions()).length, 1);
});

for (const capacity of ['very-little', 'can-engage', 'go-deeper']) {
  test(`${capacity}: responses, capacity, content and position survive closing and reopening SQLite`, async (t) => {
    const { repository, reopen } = await fixture(t);
    const id = await repository.createSession(capacity);
    const content = getPracticeContent(CURRENT_PRACTICE_ID, capacity);
    const step = content.steps.find((item) => item.kind === 'reflection');
    const text = "  Synthetic test response: 'quotes', Christ’s invitation.\nSecond line.  ";
    await repository.saveSession(id, step.id, { [step.id]: text }, 'unfinished');
    await reopen();
    const saved = await repository.getSession(id);
    assert.equal(saved.session.status, 'unfinished');
    assert.equal(saved.session.currentStepId, step.id);
    assert.equal(saved.session.capacity, capacity);
    assert.equal(saved.session.contentId, CURRENT_PRACTICE_ID);
    assert.equal(saved.session.scriptureReference, 'Matthew 11:28–30');
    assert.equal(saved.responses.find((response) => response.stepId === step.id).text, text);
    assert.equal(saved.responses.find((response) => response.stepId === step.id).prompt, step.prompt);
    await repository.resumeSession(id);
    assert.equal((await repository.getSession(id)).session.status, 'active');
  });
}

test('new practices retain all older sessions; most recently used is offered for resuming', async (t) => {
  const { repository, access } = await fixture(t);
  const first = await repository.createSession('very-little');
  const second = await repository.createSession('can-engage');
  await repository.saveSession(first, 'notice', { notice: 'Synthetic first response' }, 'unfinished');
  // Deterministic timestamps avoid relying on the test machine's millisecond clock.
  await access((db) => db.runAsync('UPDATE practice_sessions SET updated_at = ? WHERE id = ?', '2099-01-01T00:00:00Z', first));
  assert.equal((await repository.mostRecentResumable()).id, first);
  assert.deepEqual((await repository.listSessions()).map((session) => session.id), [second, first]);
  await repository.saveSession(first, 'notice', {}, 'completed', 'chosen');
  assert.equal((await repository.mostRecentResumable()).id, second);
});

test('chosen and final finishes are both completed; optional blank answers are valid', async (t) => {
  const { repository } = await fixture(t);
  for (const [step, reason] of [['read', 'chosen'], ['pray', 'final']]) {
    const id = await repository.createSession('very-little');
    await repository.saveSession(id, step, {}, 'completed', reason);
    const saved = await repository.getSession(id);
    assert.equal(saved.session.status, 'completed');
    assert.ok(saved.session.completedAt);
    assert.equal(saved.session.completionReason, reason);
    assert.ok(saved.responses.every((response) => response.text === ''));
    await repository.saveSession(id, 'notice', { notice: 'Late autosave must not change original' });
    assert.deepEqual(await repository.getSession(id), saved);
  }
  assert.equal(await repository.mostRecentResumable(), null);
});

test('failed transactions keep both the old response and position, and the queue recovers', async (t) => {
  const { repository } = await fixture(t);
  const id = await repository.createSession('very-little');
  await repository.saveSession(id, 'notice', { notice: 'Before failure' });
  const before = await repository.getSession(id);
  await assert.rejects(repository.saveSession(id, 'pray', { notice: 'Should roll back' }, 'completed', null));
  assert.deepEqual(await repository.getSession(id), before);
  await repository.saveSession(id, 'pray', { notice: 'Recovered' }, 'completed', 'final');
  assert.equal((await repository.getSession(id)).responses[0].text, 'Recovered');
});

test('deliberate edits append revisions, preserve exact originals and do not version no-op saves', async (t) => {
  const { repository, access, reopen } = await fixture(t);
  const id = await repository.createSession('very-little');
  const original = "  Synthetic original.\n'); DROP TABLE practice_sessions; --  ";
  await repository.saveSession(id, 'notice', { notice: original }, 'completed', 'chosen');
  const before = await repository.getSession(id);
  const responseId = before.responses[0].id;
  await repository.saveRevision(id, responseId, original);
  await repository.saveRevision(id, responseId, 'Revision one');
  await repository.saveRevision(id, responseId, 'Revision two');
  await repository.saveRevision(id, responseId, 'Revision two');
  await reopen();
  const after = await repository.getSession(id);
  assert.equal(after.responses[0].text, 'Revision two');
  assert.equal(after.responses[0].originalText, original);
  assert.deepEqual(after.session, before.session);
  assert.equal((await access((db) => db.getFirstAsync('SELECT COUNT(*) AS count FROM response_revisions'))).count, 2);
  await repository.saveRevision(id, responseId, '');
  assert.equal((await repository.getSession(id)).responses[0].text, '');
  assert.equal((await repository.getSession(id)).responses[0].originalText, original);
});

test('follow-up is separately editable and preserves original practice metadata and responses', async (t) => {
  const { repository, reopen } = await fixture(t);
  const id = await repository.createSession('can-engage');
  await repository.saveSession(id, 'reflect', { reflect: 'Synthetic reflection' }, 'completed', 'chosen');
  const before = await repository.getSession(id);
  await repository.saveFollowUp(id, 'First follow-up');
  await repository.saveFollowUp(id, '  Revised follow-up\nExact whitespace  ');
  await reopen();
  const after = await repository.getSession(id);
  assert.equal(after.followUp, '  Revised follow-up\nExact whitespace  ');
  assert.deepEqual(after.session, before.session);
  assert.deepEqual(after.responses, before.responses);
});

test('unknown content cannot silently resume a different practice or overwrite saved text', async (t) => {
  const { repository, access } = await fixture(t);
  const id = await repository.createSession('very-little');
  await repository.saveSession(id, 'notice', { notice: 'Keep this' });
  await access((db) => db.runAsync('UPDATE practice_sessions SET content_id = ? WHERE id = ?', 'future-content', id));
  await assert.rejects(repository.resumeSession(id));
  await assert.rejects(repository.saveSession(id, 'notice', { notice: 'Wrong content' }));
  assert.equal((await repository.getSession(id)).responses[0].text, 'Keep this');
});

test('concurrent operations serialize and responses cannot be revised through another session', async (t) => {
  const { repository } = await fixture(t);
  const [first, second] = await Promise.all([
    repository.createSession('very-little'), repository.createSession('go-deeper'),
  ]);
  await Promise.all([
    repository.saveSession(first, 'notice', { notice: 'First' }, 'completed', 'chosen'),
    repository.saveSession(second, 'pray', { pray: 'Second' }, 'completed', 'final'),
  ]);
  const responseId = (await repository.getSession(first)).responses[0].id;
  await assert.rejects(repository.saveRevision(second, responseId, 'Wrong session'));
  assert.equal((await repository.getSession(first)).responses[0].text, 'First');
  assert.equal((await repository.listSessions()).length, 2);
});

test('route IDs are strictly validated', () => {
  assert.equal(parseSessionId('12'), 12);
  for (const invalid of [undefined, null, ['12'], '0', '-1', '1.5', '1e2', '12oops', '9007199254740992']) {
    assert.equal(parseSessionId(invalid), null);
  }
});
