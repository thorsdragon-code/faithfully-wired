import assert from 'node:assert/strict';
import test from 'node:test';
import { fixture } from './database-fixture.mjs';
import { churchWriting } from '../src/features/church/church-types.ts';
import { settleChurchExit } from '../src/features/church/church-exit.ts';
import { createWritingBuffer } from '../src/features/journal/writing-buffer.ts';

test('direct Sermon creates one new blank visit without changing the older resumable visit', async (t) => {
  const f = await fixture(t);
  const old = await f.church.createSession();
  await f.church.saveSession(old, {
    ...churchWriting(await f.church.getSession(old)),
    currentStage: 'fellowship', sermonNotes: '  Old synthetic writing  ',
    selectedFocusSupports: [{ key: 'seat', label: 'A familiar seat' }],
  });
  await f.access((db) => db.runAsync('UPDATE church_sessions SET started_at = ?, updated_at = ? WHERE id = ?',
    '2026-01-18T16:00:00Z', '2026-01-18T16:12:00Z', old));
  const original = await f.church.getSession(old);
  const previous = await f.church.mostRecentResumable();
  assert.equal(previous.currentStage, 'fellowship');
  assert.equal(previous.startedAt, original.startedAt);
  assert.equal('sermonNotes' in previous, false);

  const id = await f.church.createSession('sermon');
  await f.reopen();
  const direct = await f.church.getSession(id);
  assert.equal(direct.currentStage, 'sermon');
  assert.equal(direct.sermonNotes, '');
  assert.deepEqual(direct.selectedFocusSupports, []);
  assert.deepEqual(await f.recordings.list(id), []);
  assert.equal((await f.church.sessionSummary(old)).id, old);
  assert.equal((await f.church.mostRecentResumable()).id, id);
  await f.church.endSession(id);
  assert.deepEqual(await f.church.mostRecentResumable(), previous);
  assert.deepEqual(await f.church.getSession(old), original);
  assert.deepEqual((await f.church.listSessions()).map((row) => row.id), [id, old]);
});

test('close silences the owned microphone before a blocked or failed writing flush, retaining the exact buffer', async (t) => {
  const f = await fixture(t);
  const id = await f.church.createSession('sermon');
  const before = churchWriting(await f.church.getSession(id));
  const note = '   Synthetic note\n\n last line   ';
  let active = true;
  let fail = true;
  let stops = 0;
  const recorder = {
    ownsSession: (sessionId) => active && sessionId === id,
    async stopOwned(sessionId) {
      if (this.ownsSession(sessionId)) { active = false; stops++; }
      return true;
    },
  };
  const buffer = createWritingBuffer(before, async (writing) => {
    assert.equal(active, false);
    if (fail) throw Error('Synthetic storage failure');
    await f.church.saveSession(id, writing);
  });
  buffer.update({ ...before, sermonNotes: note });
  const flush = async () => { await buffer.flush(); return true; };
  const result = settleChurchExit(id, recorder, flush);
  assert.equal(stops, 1);
  assert.deepEqual(await result, { audioSaved: true, writingSaved: false });
  assert.equal(buffer.value.sermonNotes, note);
  assert.equal(buffer.dirty, true);
  assert.equal((await f.church.getSession(id)).status, 'active');
  fail = false;
  assert.deepEqual(await settleChurchExit(id, recorder, flush), { audioSaved: true, writingSaved: true });
  assert.equal(stops, 1);
  await f.reopen();
  assert.equal((await f.church.getSession(id)).sermonNotes, note);
});

test('close waits for both outcomes and verifies ownership even if Stop reports success', async () => {
  for (const stopOwned of [async () => true, async () => false, async () => { throw Error('Synthetic failure'); }]) {
    const recorder = { ownsSession: (id) => id === 1, stopOwned };
    assert.deepEqual(await settleChurchExit(1, recorder, async () => true), { audioSaved: false, writingSaved: true });
    assert.deepEqual(await settleChurchExit(1, recorder, async () => false), { audioSaved: false, writingSaved: false });
  }
  const recorder = { ownsSession: (id) => id === 2, stopOwned: async (id) => id !== 2 };
  assert.deepEqual(await settleChurchExit(1, recorder, async () => true), { audioSaved: true, writingSaved: true });
  assert.deepEqual(await settleChurchExit(1, null, async () => false), { audioSaved: true, writingSaved: false });
});
