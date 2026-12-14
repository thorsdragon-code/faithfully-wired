import assert from 'node:assert/strict';
import test from 'node:test';
import { fixture } from './database-fixture.mjs';
import { migrateDatabase, SCHEMA_VERSION } from '../src/lib/database/schema.ts';
import { churchStages, churchWriting, suggestedSupports } from '../src/features/church/church-types.ts';
import { createWritingBuffer } from '../src/features/journal/writing-buffer.ts';
import { startBreathingCycle } from '../src/features/church/breathing-cycle.ts';

const exact = "  Synthetic notes — preserve my words.\n'Quotation'\n  ";

test('Church opens no session on reads; explicit creation starts at Prepare and belongs only to Church Journal', async (t) => {
  const f = await fixture(t);
  assert.deepEqual(await f.church.listSessions(), []);
  assert.equal(await f.church.mostRecentResumable(), null);
  const id = await f.church.createSession();
  await f.reopen();
  const session = await f.church.getSession(id);
  assert.equal(session.currentStage, 'prepare');
  assert.equal(session.status, 'active');
  assert.equal(session.endedAt, null);
  assert.equal(session.sleepQuality, null);
  assert.equal(session.fellowshipCapacity, null);
  assert.equal(session.postServiceState, null);
  assert.deepEqual(session.selectedFocusSupports, []);
  assert.equal((await f.church.listSessions())[0].id, id);
  assert.deepEqual(await f.journal.listEntries(), []);
  assert.equal(await f.repository.mostRecentResumable(), null);
});

test('stage navigation, optional check-ins and exact notes survive autosave, leave and reopen', async (t) => {
  const f = await fixture(t);
  const id = await f.church.createSession();
  const initial = await f.church.getSession(id);
  const writing = { ...churchWriting(initial), sleepQuality: 'Difficult', preparationNotes: exact,
    selectedFocusSupports: [suggestedSupports[0], suggestedSupports[1]], sermonNotes: exact.repeat(250),
    fellowshipCapacity: 'go-deeper', fellowshipNotes: 'Fellowship only', postServiceState: 'Drained',
    decompressNotes: 'My later reflection', decompressionSupports: 'Familiar music' };
  const buffer = createWritingBuffer(writing, (value) => f.church.saveSession(id, value));
  // Forward, back and direct skips all persist without stage-completion state.
  for (const stage of [...churchStages, churchStages[2], churchStages[0], churchStages[3]]) {
    buffer.update({ ...writing, currentStage: stage.id });
    await buffer.flush();
    await f.reopen();
    const saved = await f.church.getSession(id);
    assert.deepEqual({ ...churchWriting(saved), selectedFocusSupports: saved.selectedFocusSupports.map((support) => ({ ...support })) },
      { ...writing, currentStage: stage.id });
    assert.equal(saved.startedAt, initial.startedAt);
    assert.equal(saved.status, 'active');
    assert.equal(saved.endedAt, null);
  }
  await f.church.resumeSession(id);
  assert.equal((await f.church.getSession(id)).currentStage, 'sermon');
  assert.equal((await f.church.getSession(id)).sermonNotes, writing.sermonNotes);
});

test('new sessions preserve older ones; the most recently updated active session is offered for resume', async (t) => {
  const f = await fixture(t);
  const first = await f.church.createSession();
  const second = await f.church.createSession();
  await f.access((db) => db.runAsync('UPDATE church_sessions SET updated_at = ? WHERE id = ?', '2000-01-01T00:00:00Z', first));
  assert.equal((await f.church.mostRecentResumable()).id, second);
  await f.church.resumeSession(first);
  // A different timestamp avoids a clock-resolution tie in a fast local test.
  await f.access((db) => db.runAsync('UPDATE church_sessions SET updated_at = ? WHERE id = ?', '2000-01-01T00:00:00Z', second));
  assert.equal((await f.church.mostRecentResumable()).id, first);
  assert.equal((await f.church.listSessions()).length, 2);
  await f.church.endSession(first);
  assert.equal((await f.church.mostRecentResumable()).id, second);
  assert.ok(await f.church.getSession(first));
});

test('personal supports are reusable options; historical selections snapshot labels and deselection does not remove preferences', async (t) => {
  const f = await fixture(t);
  const support = await f.church.addPersonalSupport('  A familiar scarf  ');
  assert.deepEqual(await f.church.addPersonalSupport('A familiar scarf'), support);
  const id = await f.church.createSession();
  const writing = churchWriting(await f.church.getSession(id));
  await f.church.saveSession(id, { ...writing, selectedFocusSupports: [support] });
  await f.access((db) => db.runAsync('UPDATE church_support_preferences SET label = ?', 'Changed personal preference'));
  await f.reopen();
  assert.deepEqual((await f.church.getSession(id)).selectedFocusSupports, [support]);
  assert.equal((await f.church.listPersonalSupports())[0].label, 'Changed personal preference');
  const next = await f.church.createSession();
  assert.deepEqual((await f.church.getSession(next)).selectedFocusSupports, []);
  await f.church.saveSession(id, { ...writing, selectedFocusSupports: [] });
  assert.equal((await f.church.listPersonalSupports()).length, 1);
  await assert.rejects(f.church.addPersonalSupport('   '));
});

test('a single edit after reopening keeps collapsed fields, independent choices and personal supports intact', async (t) => {
  const f = await fixture(t);
  const id = await f.church.createSession();
  const personal = await f.church.addPersonalSupport('Synthetic support');
  const prior = {
    currentStage: 'decompress', sleepQuality: 'Mixed', preparationNotes: 'Prepare' + exact,
    selectedFocusSupports: [personal], sermonNotes: 'Sermon' + exact, fellowshipCapacity: 'very-little',
    fellowshipNotes: 'Fellowship' + exact, postServiceState: 'Steadier',
    decompressNotes: 'Reflection' + exact, decompressionSupports: 'Supports' + exact,
  };
  await f.church.saveSession(id, prior);
  await f.church.endSession(id);
  await f.reopen();
  const reopened = await f.church.getSession(id);
  const buffer = createWritingBuffer(churchWriting(reopened), (value) => f.church.saveSession(id, value));
  buffer.update({ ...buffer.value, postServiceState: null });
  await buffer.flush();
  await f.reopen();
  const saved = await f.church.getSession(id);
  assert.deepEqual(churchWriting(saved), { ...prior, postServiceState: null });
  assert.equal(saved.startedAt, reopened.startedAt);
  assert.equal(saved.endedAt, reopened.endedAt);
  assert.equal((await f.church.listSessions()).length, 1);
});

test('all stages may end equally; editing preserves start/end dates and does not reactivate a session', async (t) => {
  const f = await fixture(t);
  for (const stage of churchStages) {
    const id = await f.church.createSession();
    await f.church.saveSession(id, { ...churchWriting(await f.church.getSession(id)), currentStage: stage.id });
    await f.church.endSession(id);
    const ended = await f.church.getSession(id);
    await f.church.endSession(id);
    assert.deepEqual(await f.church.getSession(id), ended);
    await f.access((db) => db.runAsync('UPDATE church_sessions SET updated_at = ? WHERE id = ?', '2000-01-01T00:00:00Z', id));
    await f.church.saveSession(id, { ...churchWriting(ended), sermonNotes: exact, sleepQuality: 'Mixed', postServiceState: 'Steadier' });
    await f.reopen();
    const edited = await f.church.getSession(id);
    assert.equal(edited.startedAt, ended.startedAt);
    assert.equal(edited.endedAt, ended.endedAt);
    assert.equal(edited.status, 'ended');
    assert.equal(edited.sermonNotes, exact);
    assert.notEqual(edited.updatedAt, '2000-01-01T00:00:00Z');
    await assert.rejects(f.church.resumeSession(id));
  }
  assert.equal(await f.church.mostRecentResumable(), null);
});

test('Church Journal stays in newest-first creation order after later edits', async (t) => {
  const f = await fixture(t);
  const first = await f.church.createSession();
  const second = await f.church.createSession();
  await f.access((db) => db.runAsync('UPDATE church_sessions SET started_at = ?', '2026-10-01T00:00:00Z'));
  await f.church.saveSession(first, { ...churchWriting(await f.church.getSession(first)), preparationNotes: exact });
  assert.deepEqual((await f.church.listSessions()).map((session) => session.id), [second, first]);
});

test('failed autosave rolls back notes and support selection together and retains text for retry', async (t) => {
  const f = await fixture(t);
  const id = await f.church.createSession();
  const before = await f.church.getSession(id);
  await f.access((db) => db.execAsync("CREATE TRIGGER fail_church_support BEFORE INSERT ON church_session_supports BEGIN SELECT RAISE(ABORT, 'Synthetic disk failure'); END;"));
  const buffer = createWritingBuffer(churchWriting(before), (writing) => f.church.saveSession(id, writing));
  buffer.update({ ...churchWriting(before), sermonNotes: exact, selectedFocusSupports: [suggestedSupports[0]] });
  await assert.rejects(buffer.flush());
  assert.equal(buffer.dirty, true);
  assert.deepEqual(await f.church.getSession(id), before);
  await f.access((db) => db.execAsync('DROP TRIGGER fail_church_support'));
  await buffer.flush();
  await f.reopen();
  assert.equal((await f.church.getSession(id)).sermonNotes, exact);
});

async function populateMilestone4(f) {
  const practice = await f.repository.createSession('very-little');
  await f.repository.saveSession(practice, 'notice', { notice: exact }, 'completed', 'chosen');
  const saved = await f.repository.getSession(practice);
  await f.repository.saveRevision(practice, saved.responses[0].id, 'Synthetic revision');
  await f.repository.saveResponseDraft(practice, saved.responses[0].id, 'Synthetic pending writing');
  const active = await f.repository.createSession('can-engage');
  await f.repository.saveSession(active, 'observe', { observe: exact }, 'unfinished');
  const journal = await f.journal.createEntry();
  await f.journal.saveEntry(journal, 'soap', { ...await f.journal.getEntry(journal), scripture: 'Matthew 11:28', prayer: exact });
  await f.access((db) => db.runAsync("INSERT INTO journal_entries (created_at, updated_at, source, format, freeform) VALUES (?, ?, 'manual', 'freeform', ?)", '2026-10-01', '2026-10-02', exact));
  const note = await f.journal.createFollowUp(saved.journalEntryId);
  await f.journal.saveFollowUp(saved.journalEntryId, note.id, exact);
}
async function existingRows(f) {
  const result = {};
  for (const table of ['practice_sessions', 'practice_responses', 'response_revisions', 'journal_entries', 'follow_up_reflections']) {
    result[table] = await f.access((db) => db.getAllAsync('SELECT * FROM ' + table + ' ORDER BY id'));
  }
  return result;
}

test('populated Milestone 4 migration and Church writes preserve every existing Journal, Practice, revision and follow-up row', async (t) => {
  const f = await fixture(t, { schemaVersion: 2 });
  await populateMilestone4(f);
  const before = await existingRows(f);
  await f.reopen();
  assert.equal((await f.access((db) => db.getFirstAsync('PRAGMA user_version'))).user_version, SCHEMA_VERSION);
  assert.deepEqual(await existingRows(f), before);
  const id = await f.church.createSession();
  await f.church.saveSession(id, { ...churchWriting(await f.church.getSession(id)), sermonNotes: exact });
  await f.church.endSession(id);
  await f.reopen();
  assert.deepEqual(await existingRows(f), before);
  assert.deepEqual(await f.access((db) => db.getAllAsync('PRAGMA foreign_key_check')), []);
});

test('interrupted v2 migration rolls back and can retry without changing earlier data', async (t) => {
  const f = await fixture(t, { schemaVersion: 2 });
  await populateMilestone4(f);
  const before = await existingRows(f);
  await assert.rejects(f.access((db) => migrateDatabase({ ...db, execAsync: async (sql) => {
    if (sql.includes('PRAGMA user_version = 3')) {
      await db.execAsync(sql.replace('PRAGMA user_version = 3;', ''));
      throw new Error('Synthetic migration interruption');
    }
    return db.execAsync(sql);
  } })), /Synthetic migration interruption/);
  assert.equal((await f.access((db) => db.getFirstAsync('PRAGMA user_version'))).user_version, 2);
  assert.equal(await f.access((db) => db.getFirstAsync("SELECT name FROM sqlite_master WHERE name = 'church_sessions'")), null);
  assert.deepEqual(await existingRows(f), before);
  await f.reopen();
  assert.deepEqual(await existingRows(f), before);
});

test('breathing rhythm uses four/six seconds; cleanup stops motion and prevents late cues after leaving', () => {
  const phases = [];
  const pending = new Map();
  let nextId = 0;
  let stoppedMotion = 0;
  const stop = startBreathingCycle((phase, duration) => { phases.push([phase, duration]); return () => { stoppedMotion++; }; },
    (callback, delay) => { const id = ++nextId; pending.set(id, { callback, delay }); return id; },
    (id) => pending.delete(id));
  assert.deepEqual(phases, [['inhale', 4000]]);
  const first = pending.get(1); pending.delete(1); first.callback();
  assert.deepEqual(phases[1], ['exhale', 6000]);
  const late = pending.get(2).callback;
  stop(); stop();
  assert.equal(stoppedMotion, 2);
  assert.equal(pending.size, 0);
  late();
  assert.equal(phases.length, 2);
});

test('text-only breathing shares the same cancellable rhythm without animation', () => {
  let callback;
  let cues = 0;
  const stop = startBreathingCycle(() => { cues++; }, (next) => { callback = next; return 1; }, () => {});
  stop(); callback();
  assert.equal(cues, 1);
});
