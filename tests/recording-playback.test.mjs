import assert from 'node:assert/strict';
import test from 'node:test';

import { fixture } from './database-fixture.mjs';
import { enteredTime, playbackSource, positionPlayer, seekPosition } from '../src/features/church/audio/playback-time.ts';
import { createRecordingController } from '../src/features/church/audio/recording-controller.ts';
import { churchWriting } from '../src/features/church/church-types.ts';

test('playback time fields accept minutes, seconds, or both and clamp seeks to the decoded duration', () => {
  assert.equal(enteredTime('38', ''), 2280);
  assert.equal(enteredTime('60', '07'), 3607);
  assert.equal(enteredTime('', '45'), 45);
  assert.equal(enteredTime('0', ''), 0);
  for (const fields of [['', ''], ['-5', '0'], ['1.5', '00'], ['1', '60'], ['no', ''], ['1e3', '']]) {
    assert.equal(enteredTime(...fields), null);
  }
  assert.equal(seekPosition(enteredTime('91', ''), 4500.25), 4500.25);
  assert.equal(seekPosition(2280 - 10, 4500), 2270);
  assert.equal(seekPosition(3 - 10, 4500), 0);
  assert.equal(seekPosition(2280, 0), null);
  assert.equal(seekPosition(2280, Infinity), null);
  assert.equal(seekPosition(NaN, 60), null);
});

test('paused seeks and late seek callbacks after blur stay silent, including while recording start is blocked', async (t) => {
  const f = await fixture(t);
  const id = await f.church.createSession();
  const controller = createRecordingController({}, {}, f.recordings);
  await controller.recover();
  const calls = [];
  let focused = true;
  const player = {
    async seekTo(...args) { calls.push(args); },
    play() { calls.push('play'); },
  };
  const seek = (position, play) => controller.play(() => positionPlayer(player, position, play, () => focused));
  assert.equal(await seek(2280, false), true);
  assert.deepEqual(calls, [[2280, 0, 0]]);
  assert.equal(await seek(2270, true), true);
  assert.deepEqual(calls, [[2280, 0, 0], [2270, 0, 0], 'play']);
  const gate = Promise.withResolvers();
  player.seekTo = () => gate.promise;
  const pending = seek(2400, true);
  assert.equal(controller.busy(), true);
  assert.equal(await controller.start(id), false);
  assert.equal(await seek(20, true), false);
  focused = false;
  gate.resolve();
  await pending;
  assert.equal(calls.length, 3);
  assert.equal(controller.busy(), false);
  focused = true;
  player.seekTo = async () => { throw new Error('Synthetic decoder error'); };
  await assert.rejects(seek(1800, true), /Synthetic decoder/);
  assert.equal(controller.busy(), false);
  assert.equal(calls.length, 3);
});

test('only retained nonempty audio may reach the player, including interrupted segments', () => {
  const record = { relativeFilePath: 'Audio/recording-1.m4a', status: 'interrupted' };
  const file = { uri: 'file:///Audio/recording-1.m4a', exists: true, size: 123 };
  assert.equal(playbackSource(record, file), file.uri);
  for (const status of ['deleted', 'deleting', 'preparing', 'recording']) {
    assert.equal(playbackSource({ ...record, status }, file), null);
  }
  for (const change of [{ exists: false }, { size: null }, { size: 0 }, { uri: null }]) {
    assert.equal(playbackSource(record, { ...file, ...change }), null);
  }
  assert.equal(playbackSource({ ...record, status: 'unavailable', relativeFilePath: null }, file), null);
});

test('Church Journal counts audio metadata after v4 upgrade and keeps other segments, dates and writing on deletion', async (t) => {
  const f = await fixture(t, { schemaVersion: 4 });
  const first = await f.church.createSession();
  const later = await f.church.createSession();
  const writing = churchWriting(await f.church.getSession(first));
  await f.church.saveSession(first, { ...writing, sermonNotes: '  Exact synthetic note.\n  ' });
  await f.church.saveTitle(first, 'Synthetic title');
  await f.church.endSession(first);
  await f.reopen();
  const before = await f.church.getSession(first);
  const make = async (status, details = null) => {
    const { id } = await f.recordings.create(first);
    await f.recordings.attach(id, `Audio/recording-${id}.m4a`);
    await f.recordings.finish(id, { status, details, durationMillis: 6000, fileSizeBytes: status === 'unavailable' ? 0 : 256 });
    return id;
  };
  const one = await make('saved');
  const two = await make('interrupted');
  const three = await make('unavailable');
  await make('unavailable', 'start-cancelled');
  const rows = await f.church.listSessions();
  assert.deepEqual(rows.map((item) => [item.id, item.recordingCount]), [[later, 0], [first, 3]]);
  assert.equal(rows[1].title, before.title);
  assert.equal(rows[1].startedAt, before.startedAt);
  assert.equal('sermonNotes' in rows[1], false);
  assert.equal('relativeFilePath' in rows[1], false);
  assert.deepEqual((await f.recordings.list(first)).map((item) => item.id), [one, two, three]);
  const removed = [];
  const controller = createRecordingController({}, { remove: async (path) => removed.push(path) }, f.recordings);
  await controller.recover();
  await controller.deleteRecording(two);
  await f.reopen();
  assert.deepEqual(removed, [`Audio/recording-${two}.m4a`]);
  assert.deepEqual((await f.recordings.list(first)).map((item) => item.id), [one, three]);
  assert.equal((await f.church.listSessions())[1].recordingCount, 2);
  assert.deepEqual(await f.church.getSession(first), before);
});
