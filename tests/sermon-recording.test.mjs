import assert from 'node:assert/strict';
import test from 'node:test';
import { fixture } from './database-fixture.mjs';
import { createRecordingController, lowSpaceMessage, recordingAnnouncement } from '../src/features/church/audio/recording-controller.ts';
import { recordingCompletion, recordingHeadroom, recordingTime, validateRecordingPath } from '../src/features/church/audio/recording-types.ts';
import { churchWriting } from '../src/features/church/church-types.ts';
import { createWritingBuffer } from '../src/features/journal/writing-buffer.ts';
import { migrateDatabase, SCHEMA_VERSION } from '../src/lib/database/schema.ts';

const exact = '  Synthetic sermon notes\nKeep every word.  ';
const tick = () => new Promise((resolve) => setImmediate(resolve));
function deferred() { let resolve; const promise = new Promise((done) => { resolve = done; }); return { promise, resolve }; }

// Mocks test lifecycle orchestration, not native recording, encoding or background capabilities.
async function capture(t, options = {}) {
  const f = await fixture(t);
  const id = await f.church.createSession();
  const disk = new Map();
  const calls = { permission: [], prepare: 0, record: 0, stop: 0, release: 0, remove: [] };
  const native = { isRecording: false, durationMillis: 0 };
  const controls = { permission: { granted: true, canAskAgain: true }, space: true, stopError: false, removeError: false, ...options };
  let uri;
  const files = {
    relativePath: (value) => validateRecordingPath(value.replace('file:///documents/', '')),
    freeBytes: () => controls.space ? controls.bytes ?? 128 * 1024 * 1024 : 0,
    async inspect(path) { return { exists: disk.has(path), size: disk.get(path) ?? null, uri: disk.has(path) ? 'file:///documents/' + path : null }; },
    async remove(path) { validateRecordingPath(path); calls.remove.push(path); if (controls.removeError) throw new Error('Synthetic failure'); disk.delete(path); },
  };
  const port = {
    async permission(request) { calls.permission.push(request); await controls.permissionGate?.promise; return controls.permission; },
    async prepare() {
      calls.prepare++;
      await controls.prepareGate?.promise;
      if (controls.prepareError) throw new Error('Synthetic failure');
      uri = 'file:///documents/Audio/recording-' + calls.prepare + '.m4a';
      disk.set(files.relativePath(uri), 2048);
      native.durationMillis = 0;
      return uri;
    },
    record() { calls.record++; native.isRecording = true; },
    status: () => ({ ...native }),
    async stop() { calls.stop++; await controls.stopGate?.promise; native.isRecording = !!controls.keepRecording; return { hasError: controls.stopError }; },
    async releaseSession() { calls.release++; },
  };
  const controller = createRecordingController(port, files, f.recordings);
  await controller.recover();
  return { ...f, id, disk, calls, native, controls, files, port, controller };
}

test('granted permission starts one recorder, after durable metadata is attached to its Church session', async (t) => {
  const f = await capture(t);
  assert.deepEqual(f.calls.permission, []); // No launch/Church-tab permission prompt.
  assert.equal(await f.controller.start(f.id), true);
  assert.deepEqual(f.calls.permission, [false]);
  assert.equal(f.calls.record, 1);
  const [row] = await f.recordings.list(f.id);
  assert.equal(row.churchSessionId, f.id);
  assert.equal(row.status, 'recording');
  assert.match(row.relativeFilePath, /^Audio\/recording-/);
  assert.equal(f.controller.getSnapshot().phase, 'recording');
});

test('denied permission creates no audio or metadata, requests only on explicit retry, and can recover after Settings', async (t) => {
  const f = await capture(t, { permission: { granted: false, canAskAgain: true } });
  assert.equal(await f.controller.start(f.id), false);
  assert.deepEqual(f.calls.permission, [false, true]);
  assert.equal(f.controller.getSnapshot().permissionDenied, true);
  f.controls.permission = { granted: false, canAskAgain: false };
  await f.controller.start(f.id);
  assert.deepEqual(f.calls.permission, [false, true, false]);
  assert.equal(f.calls.prepare, 0);
  assert.deepEqual(await f.recordings.list(f.id), []);
  assert.equal(f.controller.busy(), false);
  f.controls.permission = { granted: true, canAskAgain: false };
  assert.equal(await f.controller.start(f.id), true);
});

test('checking Settings and retrying microphone access can grant permission without starting or preparing audio', async (t) => {
  const f = await capture(t, { permission: { granted: false, canAskAgain: false } });
  await f.controller.start(f.id);
  assert.equal(await f.controller.checkPermission(f.id), false);
  assert.deepEqual(f.calls.permission, [false, false]);
  f.controls.permission = { granted: true, canAskAgain: false };
  await f.controller.poll(); // Returning from Settings.
  assert.deepEqual(f.calls.permission, [false, false]);
  assert.equal(await f.controller.checkPermission(f.id), true);
  assert.equal(f.controller.getOwner(), null);
  f.port.permission = async (request) => ({ granted: request, canAskAgain: true });
  assert.equal(await f.controller.checkPermission(f.id, true), true);
  assert.equal(f.controller.getPhase(), 'idle');
  assert.equal(f.calls.prepare, 0);
  assert.equal(f.calls.record, 0);
  assert.deepEqual(await f.recordings.list(f.id), []);
  assert.equal(await f.controller.start(f.id), true);
  assert.equal(await f.controller.checkPermission(f.id, true), false);
  assert.equal(f.calls.record, 1);
  await f.controller.stop();
  // Revoke after a successful segment. No new audio or writing loss.
  f.port.permission = async () => ({ granted: false, canAskAgain: false });
  assert.equal(await f.controller.start(f.id), false);
  await f.church.saveSession(f.id, { ...churchWriting(await f.church.getSession(f.id)), sermonNotes: exact });
  assert.equal((await f.church.getSession(f.id)).sermonNotes, exact);
  assert.equal((await f.recordings.list(f.id)).length, 1);
});

test('Android recording notification permission follows explicit Start only, never microphone recovery or resume', async (t) => {
  const f = await capture(t);
  let requests = 0;
  f.port.requestRecordingNotification = async () => { requests++; return { granted: false }; };
  await f.controller.checkPermission(f.id, true);
  await f.controller.poll();
  assert.equal(requests, 0);
  assert.equal(await f.controller.start(f.id), false);
  assert.equal(requests, 1);
  assert.equal(f.controller.getSnapshot().notificationDenied, true);
  assert.equal(f.calls.prepare, 0);
  assert.equal(f.controller.getOwner(), null);
  assert.deepEqual(await f.recordings.list(f.id), []);
  const gate = deferred();
  f.port.requestRecordingNotification = () => gate.promise;
  const pending = f.controller.start(f.id);
  await tick();
  const close = f.controller.stopOwned(f.id);
  gate.resolve({ granted: true });
  assert.equal(await pending, false);
  assert.equal(await close, true);
  assert.equal(f.calls.record, 0);
  assert.equal(await f.controller.start(f.id), true);
});

test('owned Close cancels a pending microphone request, ignores its late grant and releases ownership', async (t) => {
  const f = await capture(t);
  const other = await f.church.createSession();
  const gate = deferred();
  f.port.permission = async (request) => request ? gate.promise : { granted: false, canAskAgain: true };
  const starting = f.controller.start(f.id);
  await tick();
  assert.equal(f.controller.getOwner(), f.id);
  assert.equal(await f.controller.stopOwned(other), true);
  assert.equal(f.controller.getPhase(), 'requesting');
  const close = f.controller.stopOwned(f.id);
  assert.equal(f.controller.getPhase(), 'stopping');
  assert.equal(await f.controller.start(other), false);
  gate.resolve({ granted: true, canAskAgain: true });
  assert.equal(await starting, false);
  assert.equal(await close, true);
  assert.equal(f.controller.getOwner(), null);
  assert.equal(f.controller.busy(), false);
  assert.equal(f.calls.prepare, 0);
  assert.equal(f.calls.record, 0);
  assert.deepEqual(await f.recordings.list(f.id), []);
});

test('cancel while native preparation or a metadata commit is pending suppresses late capture and preserves any file', async (t) => {
  for (const step of ['prepare', 'attach', 'started']) {
    const f = await capture(t);
    const entered = deferred();
    const resume = deferred();
    const port = step === 'prepare' ? f.port : f.recordings;
    const original = port[step];
    port[step] = async (...args) => { entered.resolve(); await resume.promise; return original(...args); };
    const starting = f.controller.start(f.id);
    await entered.promise;
    const cancel = step === 'prepare' ? f.controller.stop() : f.controller.stopOwned(f.id);
    assert.equal(f.controller.getPhase(), 'stopping');
    resume.resolve();
    assert.equal(await cancel, true);
    assert.equal(await starting, false);
    assert.equal(f.native.isRecording, false);
    assert.equal(f.calls.record, 0);
    assert.equal(f.calls.stop, 1);
    assert.equal(f.calls.release, 1);
    assert.equal(f.controller.getOwner(), null);
    const [retained] = await f.recordings.list(f.id);
    assert.equal(retained.status, 'interrupted');
    assert.equal(retained.interruptionDetails, 'start-cancelled');
    assert.equal(f.disk.has(retained.relativeFilePath), true);
    assert.equal(await f.controller.start(f.id), true);
  }
});

test('a Stop listener on the first recording update stops native capture before Start settles', async (t) => {
  const f = await capture(t);
  let stopped;
  const unsubscribe = f.controller.subscribe(() => {
    if (f.controller.getPhase() === 'recording') stopped = f.controller.stopOwned(f.id);
  });
  await f.controller.start(f.id);
  unsubscribe();
  assert.equal(await stopped, true);
  assert.equal(f.calls.stop, 1);
  assert.equal(f.native.isRecording, false);
  assert.equal(f.controller.getOwner(), null);
});

test('Close joins an in-flight Stop, ignores other owners and remains blocked until native state is verified', async (t) => {
  const f = await capture(t, { keepRecording: true, stopGate: deferred() });
  const other = await f.church.createSession();
  await f.controller.start(f.id);
  assert.equal(await f.controller.stopOwned(other), true);
  assert.equal(f.calls.stop, 0);
  const stopping = f.controller.stop();
  const close = f.controller.stopOwned(f.id);
  assert.equal(f.calls.stop, 1);
  f.controls.stopGate.resolve();
  assert.equal(await stopping, false);
  assert.equal(await close, false);
  assert.equal(f.controller.getOwner(), f.id);
  f.controls.keepRecording = false;
  assert.equal(await f.controller.stopOwned(f.id), true);
  assert.equal(await f.controller.start(other), true);
  assert.equal(await f.controller.stopOwned(f.id), true);
  assert.equal(f.calls.stop, 2);
  assert.equal(f.controller.getOwner(), other);
  const [old] = await f.recordings.list(f.id);
  await assert.rejects(f.controller.deleteRecording(old.id));
  assert.equal(f.native.isRecording, true);
});

test('late completion from a previous segment cannot end or finalize the current segment', () => {
  const old = 'file:///documents/Audio/recording-1.m4a';
  const next = 'file:///documents/Audio/recording-2.m4a';
  const event = { url: old, isFinished: true, hasError: false };
  assert.equal(recordingCompletion(next, event), null);
  assert.equal(recordingCompletion(null, event), null);
  assert.equal(recordingCompletion(next, { ...event, url: next }), 'finished');
  assert.equal(recordingCompletion(next, { ...event, url: null, hasError: true }), 'error');
  assert.equal(recordingCompletion(next, { ...event, url: null, mediaServicesDidReset: true }), 'error');
});

test('double Start during permission/preparation cannot create duplicate recorders or change the session owner', async (t) => {
  const f = await capture(t, { permissionGate: deferred(), prepareGate: deferred() });
  const other = await f.church.createSession();
  const first = f.controller.start(f.id);
  assert.equal(f.controller.ownsSession(f.id), true);
  assert.equal(await f.controller.start(other), false);
  f.controls.permissionGate.resolve();
  await tick();
  assert.equal(f.controller.getSnapshot().phase, 'preparing');
  assert.equal(await f.controller.start(f.id), false);
  f.controls.prepareGate.resolve();
  assert.equal(await first, true);
  assert.equal(f.calls.prepare, 1);
  assert.equal(f.calls.record, 1);
  assert.equal((await f.recordings.list(f.id)).length, 1);
  assert.equal((await f.recordings.list(other)).length, 0);
});

test('long notes autosave independently during capture and leaving/stage navigation does not stop recording', async (t) => {
  const f = await capture(t);
  await f.controller.start(f.id);
  const writing = createWritingBuffer(churchWriting(await f.church.getSession(f.id)), (value) => f.church.saveSession(f.id, value));
  for (const stage of ['sermon', 'fellowship', 'prepare', 'sermon']) {
    writing.update({ ...churchWriting(await f.church.getSession(f.id)), currentStage: stage, sermonNotes: exact.repeat(300) });
    await writing.flush();
    assert.equal((await f.church.getSession(f.id)).sermonNotes, exact.repeat(300));
    assert.equal(f.native.isRecording, true);
  }
  assert.equal(f.calls.stop, 0);
  f.native.durationMillis = 60 * 60 * 1000;
  await f.controller.poll();
  await f.controller.stop();
  await f.reopen();
  assert.equal((await f.church.getSession(f.id)).sermonNotes, exact.repeat(300));
  assert.equal((await f.recordings.list(f.id))[0].durationMillis, 3600000);
});

test('Stop finalizes metadata once, handles double Stop, and survives a database restart', async (t) => {
  const f = await capture(t, { stopGate: deferred() });
  await f.controller.start(f.id);
  f.native.durationMillis = 4_500_000;
  const stopping = f.controller.stop();
  assert.equal(await f.controller.stop(), false);
  assert.equal(await f.controller.start(f.id), false);
  f.controls.stopGate.resolve();
  assert.equal(await stopping, true);
  assert.equal(f.calls.stop, 1);
  assert.equal(f.calls.release, 1);
  assert.equal(f.controller.busy(), false);
  assert.equal(f.controller.getSnapshot().phase, 'saved');
  const [before] = await f.recordings.list(f.id);
  assert.equal(before.durationMillis, 4500000);
  assert.equal(before.mimeType, 'audio/mp4');
  assert.equal(before.fileSizeBytes, 2048);
  assert.ok(before.stoppedAt);
  await f.reopen();
  assert.deepEqual(await f.recordings.list(f.id), [before]);
});

test('missing/empty audio never claims successful recording; notes stay intact', async (t) => {
  const f = await capture(t);
  await f.church.saveSession(f.id, { ...churchWriting(await f.church.getSession(f.id)), sermonNotes: exact });
  for (const missing of [true, false]) {
    await f.controller.start(f.id);
    const row = (await f.recordings.list(f.id)).at(-1);
    if (missing) f.disk.delete(row.relativeFilePath); else f.disk.set(row.relativeFilePath, 0);
    await f.controller.stop();
    assert.equal((await f.recordings.get(row.id)).status, 'unavailable');
    assert.equal(f.controller.getSnapshot().phase, 'interrupted');
  }
  assert.equal((await f.church.getSession(f.id)).sermonNotes, exact);
});

test('unexpected native stop, finalization error and media reset keep partial audio without claiming it is complete', async (t) => {
  const f = await capture(t);
  for (const failure of ['unexpected', 'finalization', 'reset']) {
    await f.controller.start(f.id);
    f.native.durationMillis = 7000;
    if (failure === 'unexpected') f.native.isRecording = false;
    if (failure === 'finalization') f.controls.stopError = true;
    if (failure === 'reset') f.native.mediaServicesDidReset = true;
    if (failure === 'finalization') await f.controller.stop(); else await f.controller.poll();
    const row = (await f.recordings.list(f.id)).at(-1);
    assert.equal(row.status, 'interrupted');
    assert.equal(row.durationMillis, 7000);
    assert.equal(f.disk.has(row.relativeFilePath), true);
    assert.ok(row.interruptionDetails);
    f.controls.stopError = false; f.native.mediaServicesDidReset = false;
  }
});

test('unconfirmed Stop retains ownership until a retry stops capture safely', async (t) => {
  const f = await capture(t, { keepRecording: true });
  await f.controller.start(f.id);
  assert.equal(await f.controller.stop(), false);
  assert.equal(f.controller.getSnapshot().needsRetry, true);
  assert.equal(await f.controller.start(f.id), false);
  assert.equal(f.calls.release, 0);
  f.controls.keepRecording = false;
  assert.equal(await f.controller.stop(), true);
  assert.equal(f.calls.release, 1);
});

test('native error during Start is retained and finalized after Start releases its lock', async (t) => {
  const f = await capture(t);
  const record = f.port.record;
  f.port.record = () => { record(); f.controller.nativeFinished(true); };
  await f.controller.start(f.id);
  while (f.controller.getSnapshot().phase === 'stopping') await tick();
  assert.equal(f.calls.stop, 1);
  assert.equal(f.native.isRecording, false);
  assert.equal((await f.recordings.list(f.id))[0].status, 'interrupted');
});

test('unreadable native status after Stop keeps ownership until it can be verified', async (t) => {
  const f = await capture(t);
  await f.controller.start(f.id);
  const status = f.port.status;
  f.port.status = () => { throw new Error('Synthetic native unavailable'); };
  assert.equal(await f.controller.stop(), false);
  assert.equal(f.controller.getSnapshot().needsRetry, true);
  assert.equal(f.calls.release, 0);
  assert.equal(await f.controller.start(f.id), false);
  f.port.status = status;
  assert.equal(await f.controller.stop(), true);
});

test('native notification Stop retains its file and reports a stop outside the app without a second native Stop', async (t) => {
  const f = await capture(t);
  await f.controller.start(f.id);
  f.native.durationMillis = 5000;
  await f.controller.poll();
  f.native.isRecording = false;
  f.controller.nativeFinished(false);
  while (f.controller.getSnapshot().phase === 'stopping') await tick();
  assert.equal(f.calls.stop, 0);
  const [row] = await f.recordings.list(f.id);
  assert.equal(row.status, 'interrupted');
  assert.equal(row.durationMillis, 5000);
  assert.equal(row.interruptionDetails, 'stopped-outside-app');
});

test('database failure after audio finalization retries metadata without stopping again or duplicating a file', async (t) => {
  const f = await capture(t);
  await f.controller.start(f.id);
  await f.access((db) => db.execAsync("CREATE TRIGGER fail_recording_save BEFORE UPDATE OF stopped_at ON church_sermon_recordings BEGIN SELECT RAISE(ABORT, 'Synthetic disk failure'); END;"));
  assert.equal(await f.controller.stop(), false);
  assert.equal(f.controller.getSnapshot().needsRetry, true);
  assert.equal(f.controller.getOwner(), null); // Microphone off. The save still belongs to this session.
  assert.equal(f.controller.ownsSession(f.id), true);
  assert.equal(await f.controller.stopOwned(f.id), false);
  assert.equal(f.disk.size, 1);
  await f.access((db) => db.execAsync('DROP TRIGGER fail_recording_save'));
  assert.equal(await f.controller.stop(), true);
  assert.equal(f.calls.stop, 1);
  assert.equal((await f.recordings.list(f.id)).length, 1);
  assert.equal((await f.recordings.list(f.id))[0].status, 'saved');
});

test('multiple sequential recordings have distinct durable files, stay ordered, and belong to exactly one session', async (t) => {
  const f = await capture(t);
  const other = await f.church.createSession();
  for (const id of [f.id, f.id, other]) { await f.controller.start(id); await f.controller.stop(); }
  assert.equal(f.disk.size, 3);
  const records = await f.recordings.list(f.id);
  assert.equal(records.length, 2);
  assert.ok(records[0].id < records[1].id);
  assert.notEqual(records[0].relativeFilePath, records[1].relativeFilePath);
  assert.equal((await f.recordings.list(other)).length, 1);
  await assert.rejects(f.recordings.create(999999));
  const active = await f.recordings.create(f.id);
  await assert.rejects(f.recordings.create(other)); // DB constraint also prevents competing captures.
  await assert.rejects(f.recordings.attach(active.id, records[0].relativeFilePath));
});

test('restart recovery marks unfinalized audio interrupted using persisted path and last duration checkpoint', async (t) => {
  const f = await capture(t);
  await f.controller.start(f.id);
  f.native.durationMillis = 45000;
  await f.controller.poll();
  await f.reopen();
  const restarted = createRecordingController(f.port, f.files, f.recordings);
  // Simulates a new native process; it cannot recover a previous native recorder.
  f.native.isRecording = false;
  await restarted.recover();
  const [row] = await f.recordings.list(f.id);
  assert.equal(row.status, 'interrupted');
  assert.equal(row.durationMillis, 45000);
  assert.equal(row.interruptionDetails, 'app-restarted-finalization-unknown');
  assert.equal(f.disk.has(row.relativeFilePath), true);
  assert.equal(restarted.getSnapshot().ready, true);
  assert.equal(await restarted.start(f.id), true);
});

test('restart recovery with missing file remains honest and permits another recording', async (t) => {
  const f = await capture(t);
  await f.controller.start(f.id);
  f.disk.clear(); f.native.isRecording = false;
  const restarted = createRecordingController(f.port, f.files, f.recordings);
  await restarted.recover();
  assert.equal((await f.recordings.list(f.id))[0].status, 'unavailable');
  assert.equal(await restarted.start(f.id), true);
});

test('confirmed deletion removes only that audio, preserves Church writing/title, and cannot delete active capture', async (t) => {
  const f = await capture(t);
  await f.church.saveTitle(f.id, 'Sunday');
  await f.church.saveSession(f.id, { ...churchWriting(await f.church.getSession(f.id)), sermonNotes: exact, sleepQuality: 'Mixed' });
  const before = await f.church.getSession(f.id);
  await f.controller.start(f.id);
  const [row] = await f.recordings.list(f.id);
  await assert.rejects(f.controller.deleteRecording(row.id));
  await f.controller.stop();
  await f.controller.start(f.id); await f.controller.stop();
  await f.controller.deleteRecording(row.id);
  await f.controller.deleteRecording(row.id); // Idempotent repeated action.
  await f.reopen();
  assert.equal((await f.recordings.list(f.id)).length, 1);
  assert.equal(f.disk.has(row.relativeFilePath), false);
  assert.equal(f.disk.size, 1);
  assert.equal((await f.recordings.get(row.id)).status, 'deleted');
  assert.deepEqual(await f.church.getSession(f.id), before);
});

test('interrupted deletion persists intent and completes after restart, including an already-missing file', async (t) => {
  const f = await capture(t);
  await f.controller.start(f.id); await f.controller.stop();
  const [row] = await f.recordings.list(f.id);
  f.controls.removeError = true;
  await assert.rejects(f.controller.deleteRecording(row.id));
  assert.equal((await f.recordings.get(row.id)).status, 'deleting');
  f.controls.removeError = false;
  f.disk.delete(row.relativeFilePath); // File may have been removed before the database write failed.
  await f.reopen();
  const restarted = createRecordingController(f.port, f.files, f.recordings);
  await restarted.recover();
  assert.equal(restarted.getSnapshot().ready, true);
  assert.equal((await f.recordings.get(row.id)).status, 'deleted');
  assert.deepEqual(await f.recordings.list(f.id), []);
});

test('low storage blocks start and later stops capture conservatively without deleting partial audio', async (t) => {
  const f = await capture(t, { space: false });
  assert.equal(await f.controller.start(f.id), false);
  assert.equal(f.calls.prepare, 0);
  f.controls.space = true;
  await f.controller.start(f.id);
  f.controls.space = false;
  f.native.durationMillis = 31000;
  await f.controller.poll();
  const [row] = await f.recordings.list(f.id);
  assert.equal(row.status, 'interrupted');
  assert.equal(row.interruptionDetails, 'low-storage');
  assert.equal(f.disk.size, 1);
});

test('warning headroom includes a nominal 75-minute payload while critical storage blocks capture', async (t) => {
  assert.equal(recordingHeadroom(10 * 1024 * 1024), 'critical');
  assert.equal(recordingHeadroom(36_000_000), 'low');
  assert.equal(recordingHeadroom(50 * 1024 * 1024), 'normal');
  assert.equal(recordingHeadroom(NaN), 'unknown');
  const f = await capture(t, { bytes: 36_000_000 });
  assert.equal(await f.controller.start(f.id), true);
  assert.equal(f.controller.getSnapshot().message, lowSpaceMessage);
  f.controls.bytes = 70 * 1024 * 1024;
  f.native.durationMillis = 31000;
  await f.controller.poll();
  assert.equal(f.controller.getSnapshot().message, null);
  f.controls.bytes = 20 * 1024 * 1024;
  f.native.durationMillis = 62000;
  await f.controller.poll();
  assert.equal(f.controller.getSnapshot().message, lowSpaceMessage);
  assert.equal(f.native.isRecording, true);
  f.files.freeBytes = () => { throw new Error('Space unavailable'); };
  f.native.durationMillis = 93000;
  await f.controller.poll();
  assert.equal(f.native.isRecording, true);
  assert.match(f.controller.getSnapshot().message, /check free storage/);
  await f.controller.stop();
  assert.equal(await f.controller.start(f.id), false);
  assert.equal(f.disk.size, 1);
});

test('conflicting native recorder signals trigger a stop and a verified interruption, never a restart', async (t) => {
  const f = await capture(t);
  await f.controller.start(f.id);
  f.native.inconsistent = true;
  f.native.durationMillis = 4000;
  await f.controller.poll();
  f.native.inconsistent = false;
  await f.controller.poll();
  assert.equal(f.calls.stop, 1);
  assert.equal(f.calls.record, 1);
  assert.equal(f.controller.getOwner(), null);
  const [interrupted] = await f.recordings.list(f.id);
  assert.equal(interrupted.status, 'interrupted');
  assert.equal(interrupted.durationMillis, 4000);
});

test('one start and stop announcement per segment, no timer announcements, one failure or interruption notice', async (t) => {
  const f = await capture(t);
  const spoken = [];
  let previous = f.controller.getSnapshot();
  const unsubscribe = f.controller.subscribe(() => {
    const next = f.controller.getSnapshot();
    const message = recordingAnnouncement(previous, next);
    if (message) spoken.push(message);
    previous = next;
  });
  await f.controller.start(f.id);
  for (let i = 1; i <= 70; i++) {
    f.native.durationMillis = i * 1000;
    await f.controller.poll();
  }
  assert.deepEqual(spoken, ['Recording started.']);
  await f.controller.stop();
  assert.equal(spoken.length, 2);
  assert.match(spoken[1], /stopped/);
  await f.controller.start(f.id);
  f.native.isRecording = false;
  await f.controller.poll();
  assert.equal(spoken.length, 4);
  assert.match(spoken[3], /interrupted/);
  f.controls.prepareError = true;
  await f.controller.start(f.id);
  assert.equal(spoken.length, 5);
  assert.match(spoken[4], /start recording/);
  unsubscribe();
});

test('file inspection failure retries only the outstanding audio save, keeping the duration and original segment', async (t) => {
  const f = await capture(t);
  await f.controller.start(f.id);
  f.native.durationMillis = 58000;
  const inspect = f.files.inspect;
  f.files.inspect = async () => { throw new Error('Unavailable'); };
  assert.equal(await f.controller.stopOwned(f.id), false);
  assert.equal(f.controller.getSnapshot().stopped, true);
  assert.equal(f.controller.getSnapshot().needsRetry, true);
  assert.equal(f.controller.getOwner(), null);
  assert.equal(f.controller.ownsSession(f.id), true);
  f.files.inspect = inspect;
  assert.equal(await f.controller.stopOwned(f.id), true);
  assert.equal(f.calls.stop, 1);
  assert.equal(f.calls.release, 1);
  const [saved] = await f.recordings.list(f.id);
  assert.equal(saved.durationMillis, 58000);
  assert.equal(saved.status, 'saved');
  assert.equal(f.disk.size, 1);
});

test('preparation failure releases the recorder and preserves the Church session', async (t) => {
  const f = await capture(t, { prepareError: true });
  const before = await f.church.getSession(f.id);
  assert.equal(await f.controller.start(f.id), false);
  assert.equal(f.calls.record, 0);
  assert.equal(f.controller.busy(), false);
  assert.deepEqual(await f.church.getSession(f.id), before);
  f.controls.prepareError = false;
  assert.equal(await f.controller.start(f.id), true);
});

test('playback and new capture cannot overlap; starting capture pauses an existing player', async (t) => {
  const f = await capture(t);
  let pauses = 0;
  f.controller.registerPlayer(() => { pauses++; });
  const gate = deferred();
  const playing = f.controller.play(() => gate.promise);
  assert.equal(await f.controller.start(f.id), false);
  gate.resolve(); await playing;
  await f.controller.start(f.id);
  assert.equal(pauses, 2);
  let played = false;
  assert.equal(await f.controller.play(async () => { played = true; }), false);
  assert.equal(played, false);
});

test('recording paths reject traversal, cache paths, unrelated private documents and nested paths', () => {
  for (const path of ['../practice.db', 'Audio/../practice.db', '/Audio/recording-1.m4a', 'file:///Audio/recording-1.m4a',
    'Audio/recording-1.m4a/other', 'Audio/recording-1.wav', 'Audio/%2e%2e/practice.db', 'Documents/practice.db']) {
    assert.throws(() => validateRecordingPath(path));
  }
  assert.equal(validateRecordingPath('ExpoAudio/recording-A0B1-22.m4a'), 'ExpoAudio/recording-A0B1-22.m4a');
  assert.equal(recordingTime(3600000), '1:00:00');
  assert.equal(recordingTime(4500999), '1:15:00');
});

async function existingRows(f) {
  const tables = await f.access((db) => db.getAllAsync("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name != 'church_sermon_recordings' ORDER BY name"));
  const result = {};
  for (const { name } of tables) result[name] = await f.access((db) => db.getAllAsync('SELECT * FROM ' + name));
  return result;
}

test('populated Milestone 5A version-4 upgrade preserves ALL existing records; interrupted migration rolls back and retries', async (t) => {
  const f = await fixture(t, { schemaVersion: 4 });
  const church = await f.church.createSession();
  await f.church.saveTitle(church, 'Original Church title');
  const support = await f.church.addPersonalSupport('Synthetic personal support');
  await f.church.saveSession(church, { ...churchWriting(await f.church.getSession(church)), sermonNotes: exact,
    preparationNotes: exact, fellowshipNotes: exact, decompressNotes: exact, selectedFocusSupports: [support] });
  await f.church.endSession(church);
  await f.church.createSession();
  const manual = await f.journal.createEntry();
  await f.journal.saveEntry(manual, 'soap', { ...await f.journal.getEntry(manual), scripture: exact, prayer: exact });
  const note = await f.journal.createFollowUp(manual);
  await f.journal.saveFollowUp(manual, note.id, exact);
  const practice = await f.repository.createSession('very-little');
  await f.repository.saveSession(practice, 'notice', { notice: exact }, 'completed', 'chosen');
  const response = (await f.repository.getSession(practice)).responses[0];
  await f.repository.saveRevision(practice, response.id, exact + 'revision');
  await f.repository.saveResponseDraft(practice, response.id, exact + 'pending');
  const active = await f.repository.createSession('can-engage');
  await f.repository.saveSession(active, 'observe', { observe: exact }, 'unfinished');
  const before = await existingRows(f);
  await assert.rejects(f.access((db) => migrateDatabase({ ...db, execAsync: async (sql) => {
    await db.execAsync(sql);
    if (sql.includes('PRAGMA user_version = 5')) throw new Error('Synthetic upgrade interruption');
  } })), /Synthetic upgrade interruption/);
  assert.deepEqual(await existingRows(f), before);
  assert.equal((await f.access((db) => db.getFirstAsync('PRAGMA user_version'))).user_version, 4);
  await f.reopen();
  assert.deepEqual(await existingRows(f), before);
  assert.equal((await f.access((db) => db.getFirstAsync('PRAGMA user_version'))).user_version, SCHEMA_VERSION);
  const recording = await f.recordings.create(church);
  await f.recordings.attach(recording.id, 'Audio/recording-a1.m4a');
  await f.recordings.finish(recording.id, { status: 'saved', durationMillis: 4500000, fileSizeBytes: 36000000, details: null });
  await f.reopen();
  assert.deepEqual(await existingRows(f), before);
  assert.deepEqual(await f.access((db) => db.getAllAsync('PRAGMA foreign_key_check')), []);
  assert.equal((await f.recordings.list(church))[0].churchSessionId, church);
});
