import assert from 'node:assert/strict';
import test from 'node:test';
import { fixture } from './database-fixture.mjs';
import { migrateDatabase, SCHEMA_VERSION } from '../src/lib/database/schema.ts';
import { churchWriting } from '../src/features/church/church-types.ts';
import { createWritingBuffer } from '../src/features/journal/writing-buffer.ts';
import { createSaveBeforeNavigation } from '../src/lib/navigation/save-before-navigation.ts';

const exact = '  Synthetic private writing\nKeep these exact words.  ';
function withoutModified(record) { const { updatedAt, ...rest } = record; return rest; }

test('SOAP title add, rename and removal persist without altering writing, dates, order or entry count', async (t) => {
  const f = await fixture(t);
  const id = await f.journal.createEntry();
  await f.journal.saveEntry(id, 'soap', { ...await f.journal.getEntry(id), scripture: exact, prayer: exact });
  const before = await f.journal.getEntry(id);
  const later = await f.journal.createEntry();
  for (const title of ['My title', 'Renamed title', '', null]) {
    await f.journal.saveTitle(id, title);
    // A content writer with an older title cannot undo a rename.
    await f.journal.saveEntry(id, 'soap', before);
    await f.reopen();
    assert.deepEqual(withoutModified(await f.journal.getEntry(id)), { ...withoutModified(before), title: title || null });
    const list = await f.journal.listEntries();
    assert.deepEqual(list.map((entry) => entry.id), [later, id]);
    assert.equal(list[1].title, title || null);
  }
});

test('practice display title is independent from Scripture, response originals/revisions and repeated completion', async (t) => {
  const f = await fixture(t);
  const id = await f.repository.createSession('very-little');
  await f.repository.saveSession(id, 'notice', { notice: exact }, 'completed', 'chosen');
  const before = await f.repository.getSession(id);
  for (const title of ['A quiet reflection', null]) {
    await f.journal.saveTitle(before.journalEntryId, title);
    await f.repository.saveSession(id, 'notice', { notice: 'Must not replace the original' }, 'completed', 'chosen');
    await f.reopen();
    const saved = await f.repository.getSession(id);
    assert.equal(saved.session.scriptureReference, before.session.scriptureReference);
    assert.deepEqual(saved.responses, before.responses);
    assert.equal((await f.journal.getEntry(before.journalEntryId)).title, title);
    assert.equal((await f.journal.listEntries()).length, 1);
  }
});

test('Church titles persist separately from session dates, check-ins, stage and notes', async (t) => {
  const f = await fixture(t);
  const id = await f.church.createSession();
  await f.church.saveSession(id, { ...churchWriting(await f.church.getSession(id)), sermonNotes: exact, sleepQuality: 'Mixed' });
  await f.church.endSession(id);
  const before = await f.church.getSession(id);
  for (const title of ['Sunday reflection', 'A later title', '  ']) {
    await f.church.saveTitle(id, title);
    await f.church.saveSession(id, churchWriting(before));
    await f.reopen();
    const expected = title.trim() ? title : null;
    assert.deepEqual(withoutModified(await f.church.getSession(id)), { ...withoutModified(before), title: expected });
    assert.equal((await f.church.listSessions())[0].title, expected);
    assert.equal((await f.church.listSessions()).length, 1);
    assert.equal(await f.church.mostRecentResumable(), null);
  }
});

async function rows(f) {
  const result = {};
  for (const table of ['journal_entries', 'practice_sessions', 'practice_responses', 'response_revisions',
    'follow_up_reflections', 'church_sessions', 'church_support_preferences', 'church_session_supports']) {
    result[table] = await f.access((db) => db.getAllAsync('SELECT * FROM ' + table));
  }
  return result;
}

test('version-3 title migration preserves every existing row and can roll back and retry', async (t) => {
  const f = await fixture(t, { schemaVersion: 3 });
  const id = await f.church.createSession();
  await f.church.addPersonalSupport('Synthetic support');
  await f.access((db) => db.runAsync('UPDATE church_sessions SET sermon_notes = ? WHERE id = ?', exact, id));
  await f.access((db) => db.runAsync('INSERT INTO church_session_supports VALUES (?, ?, ?, ?)', id, 'custom:1', 'Synthetic support', 0));
  const entry = await f.journal.createEntry();
  await f.journal.saveTitle(entry, 'Existing SOAP title');
  const followUp = await f.journal.createFollowUp(entry);
  await f.journal.saveFollowUp(entry, followUp.id, exact);
  const practice = await f.repository.createSession('very-little');
  await f.repository.saveSession(practice, 'notice', { notice: exact }, 'completed', 'chosen');
  const response = (await f.repository.getSession(practice)).responses[0];
  await f.repository.saveRevision(practice, response.id, exact + 'Later');
  await f.repository.saveResponseDraft(practice, response.id, exact + 'Pending');
  const before = await rows(f);
  await assert.rejects(f.access((db) => migrateDatabase({ ...db, execAsync: async (sql) => {
    await db.execAsync(sql);
    if (sql.includes('ADD COLUMN title')) throw new Error('Synthetic migration interruption');
  } })), /Synthetic migration interruption/);
  assert.equal((await f.access((db) => db.getFirstAsync('PRAGMA user_version'))).user_version, 3);
  assert.deepEqual(await rows(f), before);
  await f.reopen();
  const after = await rows(f);
  for (const row of after.church_sessions) { assert.equal(row.title, null); delete row.title; }
  assert.deepEqual(after, before);
  assert.equal((await f.access((db) => db.getFirstAsync('PRAGMA user_version'))).user_version, SCHEMA_VERSION);
  assert.deepEqual(await f.access((db) => db.getAllAsync('PRAGMA foreign_key_check')), []);
});

test('tab navigation waits for all focused writers and suppresses repeated taps while saving', async () => {
  const gate = createSaveBeforeNavigation();
  let release;
  let navigations = 0;
  const unregister = gate.register(() => new Promise((resolve) => { release = resolve; }));
  const first = gate.run(() => navigations++);
  assert.equal(await gate.run(() => navigations++), false);
  assert.equal(navigations, 0);
  release(true);
  assert.equal(await first, true);
  assert.equal(navigations, 1);
  unregister();
  assert.equal(await gate.run(() => navigations++), true);
});

test('failed tab save keeps the current screen and allows retry', async () => {
  const gate = createSaveBeforeNavigation();
  let navigated = false;
  let fail = true;
  gate.register(async () => !fail);
  assert.equal(await gate.run(() => { navigated = true; }), false);
  assert.equal(navigated, false);
  fail = false;
  assert.equal(await gate.run(() => { navigated = true; }), true);
  assert.equal(navigated, true);
});

test('navigation flush drains text entered during an in-flight write before switching screens', async () => {
  let release;
  let began;
  const started = new Promise((resolve) => { began = resolve; });
  const saved = [];
  const buffer = createWritingBuffer('', async (text) => {
    if (!saved.length) { began(); await new Promise((resolve) => { release = resolve; }); }
    saved.push(text);
  });
  buffer.update('First text');
  const gate = createSaveBeforeNavigation();
  gate.register(async () => { await buffer.flush(); return true; });
  let atNavigation;
  const leaving = gate.run(() => { atNavigation = saved.at(-1); });
  await started;
  buffer.update('Latest text');
  release();
  await leaving;
  assert.equal(atNavigation, 'Latest text');
  assert.equal(buffer.dirty, false);
});
