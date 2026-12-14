import assert from 'node:assert/strict';
import test from 'node:test';

import { fixture } from './database-fixture.mjs';
import { migrateDatabase, SCHEMA_VERSION } from '../src/lib/database/schema.ts';
import { createWritingBuffer } from '../src/features/journal/writing-buffer.ts';

const exactText = "  Synthetic private writing.\n'Quotes' and Christ’s invitation.\n  ";

async function legacyData(f) {
  await f.access(async (db) => {
    for (const [id, status, completed, reason] of [[1, 'completed', '2026-10-06T14:00:00Z', 'chosen'], [2, 'unfinished', null, null], [3, 'completed', '2026-10-06T16:00:00Z', 'final']]) {
      await db.runAsync(`INSERT INTO practice_sessions
        (id, started_at, updated_at, completed_at, capacity, scripture_reference, translation, content_id, status, current_step_id, completion_reason)
        VALUES (?, ?, ?, ?, 'very-little', 'Matthew 11:28–30', 'World English Bible (WEB)', 'matthew-11-28-30-web-v1', ?, 'notice', ?)`,
      id, '2026-10-06T12:00:00Z', '2026-10-06T14:00:00Z', completed, status, reason);
      await db.runAsync(`INSERT INTO practice_responses
        (id, session_id, step_id, step_type, step_label, prompt, position, original_text, created_at, updated_at)
        VALUES (?, ?, 'notice', 'reflection', 'Notice', 'Original stored prompt', 1, ?, '2026-10-06T12:00:00Z', '2026-10-06T13:00:00Z')`, id, id, exactText);
    }
    await db.runAsync("INSERT INTO response_revisions (response_id, text, created_at) VALUES (1, ?, '2026-10-06T15:00:00Z')", 'Synthetic later version');
    await db.runAsync("INSERT INTO follow_up_reflections VALUES (1, ?, '2026-10-06T16:00:00Z', '2026-10-06T17:00:00Z')", '  Existing follow-up\nPreserve exactly  ');
  });
}

test('v1 migration preserves History, resumable sessions, response originals, revisions and follow-up timestamps', async (t) => {
  const f = await fixture(t, { legacy: true });
  await legacyData(f);
  const before = await f.access(async (db) => ({
    sessions: await db.getAllAsync('SELECT * FROM practice_sessions ORDER BY id'),
    responses: await db.getAllAsync('SELECT * FROM practice_responses ORDER BY id'),
    revisions: await db.getAllAsync('SELECT * FROM response_revisions ORDER BY id'),
    notes: await db.getAllAsync('SELECT * FROM follow_up_reflections'),
  }));
  await f.reopen();
  await f.access(migrateDatabase);
  const after = await f.access(async (db) => ({
    sessions: await db.getAllAsync('SELECT * FROM practice_sessions ORDER BY id'),
    responses: await db.getAllAsync('SELECT * FROM practice_responses ORDER BY id'),
    revisions: await db.getAllAsync('SELECT * FROM response_revisions ORDER BY id'),
  }));
  assert.deepEqual(after.sessions, before.sessions);
  assert.deepEqual(after.revisions, before.revisions);
  assert.deepEqual(after.responses.map(({ pending_text, ...row }) => ({ ...row })), before.responses.map((row) => ({ ...row })));
  assert.ok(after.responses.every((row) => row.pending_text === null));
  assert.equal((await f.access((db) => db.getFirstAsync('PRAGMA user_version'))).user_version, SCHEMA_VERSION);
  assert.deepEqual(await f.access((db) => db.getAllAsync('PRAGMA foreign_key_check')), []);
  assert.equal((await f.journal.listEntries()).length, 2);
  const saved = await f.repository.getSession(1);
  const [note] = await f.journal.listFollowUps(saved.journalEntryId);
  assert.equal(note.text, before.notes[0].text);
  assert.equal(note.createdAt, before.notes[0].created_at);
  assert.equal(note.updatedAt, before.notes[0].updated_at);
  assert.equal(saved.responses[0].text, 'Synthetic later version');
  assert.equal(saved.responses[0].originalText, exactText);
  assert.equal((await f.repository.mostRecentResumable()).id, 2);
  assert.equal((await f.repository.getSession(2)).journalEntryId, null);
  await f.repository.resumeSession(2);
  assert.equal((await f.repository.getSession(2)).responses[0].text, exactText);
});

test('failed v1 migration rolls back and a later retry preserves data', async (t) => {
  const f = await fixture(t, { legacy: true });
  await legacyData(f);
  await assert.rejects(f.access((db) => migrateDatabase({ ...db, execAsync: async (sql) => {
    if (sql.includes('DROP TABLE legacy_follow_up_reflections')) throw new Error('Synthetic interruption');
    await db.execAsync(sql);
  } })), /Synthetic interruption/);
  assert.equal((await f.access((db) => db.getFirstAsync('PRAGMA user_version'))).user_version, 1);
  assert.equal((await f.access((db) => db.getAllAsync('SELECT * FROM follow_up_reflections'))).length, 1);
  await f.reopen();
  assert.equal((await f.journal.listEntries()).length, 2);
});

test('new manual entries are SOAP-only, with every section initially optional and empty', async (t) => {
  const f = await fixture(t);
  const id = await f.journal.createEntry();
  await f.reopen();
  const saved = await f.journal.getEntry(id);
  assert.equal(saved.source, 'manual');
  assert.equal(saved.format, 'soap');
  assert.equal(saved.title, null);
  assert.equal(saved.linkedPracticeSessionId, null);
  assert.equal(saved.currentSection, 'scripture');
  for (const field of ['freeform', 'scripture', 'observation', 'application', 'prayer']) assert.equal(saved[field], '');
  assert.equal((await f.journal.listEntries())[0].id, id);
});

test('SOAP fields, optional titles and position survive reopen, while editing preserves creation time', async (t) => {
  const f = await fixture(t);
  const id = await f.journal.createEntry();
  await f.access((db) => db.runAsync('UPDATE journal_entries SET created_at = ?, updated_at = ? WHERE id = ?',
    '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', id));
  const initial = await f.journal.getEntry(id);
  const writing = { ...initial, scripture: exactText, observation: 'Observe', application: 'Apply', prayer: 'Pray', currentSection: 'application' };
  await f.journal.saveEntry(id, 'soap', writing);
  await f.reopen();
  let saved = await f.journal.getEntry(id);
  for (const key of ['freeform', 'scripture', 'observation', 'application', 'prayer', 'currentSection']) assert.equal(saved[key], writing[key]);
  assert.equal(saved.createdAt, initial.createdAt);
  assert.notEqual(saved.updatedAt, initial.updatedAt);
  await f.journal.saveTitle(id, 'Optional title');
  saved = await f.journal.getEntry(id);
  assert.equal(saved.title, 'Optional title');
  await f.journal.saveTitle(id, '');
  assert.equal((await f.journal.getEntry(id)).title, null);
});

for (const observation of ['', 'A later observation']) {
  test('leaving with Scripture' + (observation ? ' and Observation' : ' alone') + ' keeps a valid entry after reopen', async (t) => {
    const f = await fixture(t);
    const id = await f.journal.createEntry();
    const entry = await f.journal.getEntry(id);
    const buffer = createWritingBuffer(entry, (writing) => f.journal.saveEntry(id, 'soap', writing));
    buffer.update({ ...entry, scripture: exactText, observation, currentSection: 'observation' });
    await buffer.flush();
    await f.reopen();
    const saved = await f.journal.getEntry(id);
    assert.equal(saved.scripture, exactText);
    assert.equal(saved.observation, observation);
    assert.equal(saved.application, '');
    assert.equal(saved.prayer, '');
    assert.equal((await f.journal.listEntries())[0].id, id);
  });
}

test('existing v2 freeform writing and follow-ups reopen unchanged without mapping content into SOAP', async (t) => {
  const f = await fixture(t);
  // Simulate a previously installed Milestone 4 record; creation no longer offers this format.
  const id = await f.access(async (db) => (await db.runAsync(
    "INSERT INTO journal_entries (created_at, updated_at, title, source, format, freeform) VALUES (?, ?, ?, 'manual', 'freeform', ?)",
    '2026-10-01T10:00:00Z', '2026-10-02T11:00:00Z', 'Existing writing', exactText)).lastInsertRowId);
  const note = await f.journal.createFollowUp(id);
  await f.journal.saveFollowUp(id, note.id, exactText);
  const before = await f.journal.getEntry(id);
  const notes = await f.journal.listFollowUps(id);
  await f.reopen();
  assert.equal((await f.access((db) => db.getFirstAsync('PRAGMA user_version'))).user_version, SCHEMA_VERSION);
  assert.deepEqual(await f.journal.getEntry(id), before);
  assert.deepEqual(await f.journal.listFollowUps(id), notes);
  await f.journal.saveEntry(id, 'freeform', { ...before, freeform: exactText + 'Later writing' });
  await f.reopen();
  const edited = await f.journal.getEntry(id);
  assert.equal(edited.format, 'freeform');
  assert.equal(edited.freeform, exactText + 'Later writing');
  assert.equal(edited.createdAt, before.createdAt);
  assert.notEqual(edited.updatedAt, before.updatedAt);
  for (const field of ['scripture', 'observation', 'application', 'prayer']) assert.equal(edited[field], '');
  assert.deepEqual(await f.journal.listFollowUps(id), notes);
});

test('Journal uses newest creation date first with a stable id tie-break, regardless of later edits', async (t) => {
  const f = await fixture(t);
  const ids = await Promise.all([0, 1, 2].map(() => f.journal.createEntry()));
  await f.access((db) => db.runAsync('UPDATE journal_entries SET created_at = ?', '2026-10-06T00:00:00Z'));
  await f.access((db) => db.runAsync('UPDATE journal_entries SET created_at = ? WHERE id = ?', '2026-10-01T00:00:00Z', ids[2]));
  await f.journal.saveEntry(ids[2], 'soap', { ...await f.journal.getEntry(ids[2]), observation: 'Later writing' });
  assert.deepEqual((await f.journal.listEntries()).map((entry) => entry.id), [ids[1], ids[0], ids[2]]);
  assert.deepEqual(Object.keys((await f.journal.listEntries())[0]).sort(), ['createdAt', 'id', 'title']);
});

test('only completed practices create Journal records and repeated completions never duplicate or reset a title', async (t) => {
  const f = await fixture(t);
  for (const reason of ['chosen', 'final']) {
    const id = await f.repository.createSession('very-little');
    await f.repository.saveSession(id, 'notice', { notice: exactText }, 'unfinished');
    assert.equal((await f.repository.getSession(id)).journalEntryId, null);
    await f.repository.saveSession(id, reason === 'final' ? 'pray' : 'notice', {}, 'completed', reason);
    const session = await f.repository.getSession(id);
    const entry = await f.journal.getEntry(session.journalEntryId);
    assert.equal(entry.title, session.session.scriptureReference);
    assert.equal(entry.linkedPracticeSessionId, id);
    assert.equal(entry.freeform, '');
    await f.journal.saveTitle(entry.id, null);
    await Promise.all([f.repository.saveSession(id, 'pray', {}, 'completed', 'final'), f.repository.saveSession(id, 'notice', { notice: 'Late' })]);
    assert.equal((await f.journal.getEntry(entry.id)).title, null);
    assert.equal((await f.repository.getSession(id)).responses[0].text, exactText);
    assert.deepEqual((await f.repository.getSession(id)).session, session.session);
  }
  await f.reopen();
  assert.equal((await f.journal.listEntries()).length, 2);
});

test('completion and its Journal representation commit together or both roll back', async (t) => {
  const f = await fixture(t);
  const id = await f.repository.createSession('very-little');
  await f.access((db) => db.execAsync(`CREATE TRIGGER synthetic_failure BEFORE INSERT ON journal_entries
    BEGIN SELECT RAISE(ABORT, 'Synthetic full disk'); END;`));
  await assert.rejects(f.repository.saveSession(id, 'notice', { notice: exactText }, 'completed', 'chosen'));
  assert.equal((await f.repository.getSession(id)).session.status, 'active');
  assert.equal((await f.journal.listEntries()).length, 0);
  await f.access((db) => db.execAsync('DROP TRIGGER synthetic_failure'));
  await f.repository.saveSession(id, 'notice', { notice: exactText }, 'completed', 'chosen');
  assert.equal((await f.journal.listEntries()).length, 1);
});

test('Journal practice edits autosave on the canonical response, then deliberate saves append revisions', async (t) => {
  const f = await fixture(t);
  const id = await f.repository.createSession('very-little');
  await f.repository.saveSession(id, 'notice', { notice: exactText }, 'completed', 'chosen');
  const before = await f.repository.getSession(id);
  const responseId = before.responses[0].id;
  await f.access((db) => db.runAsync('UPDATE journal_entries SET updated_at = ? WHERE id = ?', '2000-01-01T00:00:00Z', before.journalEntryId));
  await f.repository.saveResponseDraft(id, responseId, 'First typing');
  await f.repository.saveResponseDraft(id, responseId, '  Latest typing\nExact  ');
  await f.reopen();
  const reopened = await f.repository.getSession(id);
  assert.equal(reopened.responses[0].text, '  Latest typing\nExact  ');
  assert.equal(reopened.responses[0].originalText, exactText);
  assert.equal(reopened.responses[0].revisionId, null);
  assert.notEqual((await f.journal.getEntry(before.journalEntryId)).updatedAt, '2000-01-01T00:00:00Z');
  await f.repository.savePendingRevisions(id);
  await f.repository.savePendingRevisions(id);
  await f.reopen();
  const saved = await f.repository.getSession(id);
  assert.equal(saved.responses[0].text, reopened.responses[0].text);
  assert.equal(saved.responses[0].pendingText, null);
  assert.equal(saved.responses[0].originalText, exactText);
  assert.deepEqual(saved.session, before.session);
  assert.equal((await f.access((db) => db.getFirstAsync('SELECT COUNT(*) AS n FROM response_revisions'))).n, 1);
  await f.repository.saveRevision(id, responseId, 'History edit');
  assert.equal((await f.repository.getSession(id)).responses[0].text, 'History edit');
  assert.equal((await f.repository.getSession(id)).responses[0].originalText, exactText);
  await assert.rejects(f.repository.saveResponseDraft(id + 1, responseId, 'Wrong owner'));
});

test('multiple follow-ups remain separately editable and survive reopen without changing main content', async (t) => {
  const f = await fixture(t);
  const id = await f.journal.createEntry();
  await f.journal.saveEntry(id, 'soap', { ...await f.journal.getEntry(id), observation: exactText });
  const original = await f.journal.getEntry(id);
  const first = await f.journal.createFollowUp(id);
  const second = await f.journal.createFollowUp(id);
  await f.journal.saveFollowUp(id, first.id, 'First reflection');
  await f.journal.saveFollowUp(id, second.id, 'Second reflection');
  await f.journal.saveFollowUp(id, first.id, exactText);
  await f.reopen();
  const notes = await f.journal.listFollowUps(id);
  assert.deepEqual(notes.map((note) => note.text), [exactText, 'Second reflection']);
  assert.equal(notes[0].createdAt, first.createdAt);
  assert.deepEqual(await f.journal.getEntry(id), original);
  await assert.rejects(f.journal.saveFollowUp(id + 1, first.id, 'Wrong entry'));
});

test('writing buffer flushes the latest text on navigation, serializes saves, and retries failure', async (t) => {
  const f = await fixture(t);
  const id = await f.journal.createEntry();
  const entry = await f.journal.getEntry(id);
  let fail = true;
  const buffer = createWritingBuffer(entry, async (value) => {
    if (fail) throw new Error('Synthetic interrupted save');
    await f.journal.saveEntry(id, 'soap', value);
  });
  buffer.update({ ...entry, observation: 'Earlier typing' });
  await assert.rejects(buffer.flush());
  assert.equal(buffer.dirty, true);
  fail = false;
  const oldSave = buffer.flush();
  buffer.update({ ...entry, observation: exactText });
  await Promise.all([oldSave, buffer.flush(), buffer.flush()]);
  assert.equal(buffer.dirty, false);
  await f.reopen();
  assert.equal((await f.journal.getEntry(id)).observation, exactText);
});
