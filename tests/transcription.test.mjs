import assert from 'node:assert/strict';
import test from 'node:test';
import { fixture } from './database-fixture.mjs';
import { migrateDatabase } from '../src/lib/database/schema.ts';
import { createTranscriptionService } from '../src/features/church/audio/transcription.ts';
import { createRecordingController } from '../src/features/church/audio/recording-controller.ts';
import { churchWriting } from '../src/features/church/church-types.ts';

const heard = 'A blue bicycle stands near the library. Seven bright windows face the garden.';
const writing = '  My private observation.  \nKept exactly. ';
const path = (n) => 'ExpoAudio/recording-' + String(n).padStart(8, '0') + '-0000-4000-8000-000000000000.m4a';
const saved = { status: 'saved', durationMillis: 4500000, fileSizeBytes: 36000000, details: null };
function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

async function setup(t, overrides = {}) {
  const f = await fixture(t);
  const session = await f.church.createSession('sermon');
  const original = churchWriting(await f.church.getSession(session));
  await f.church.saveSession(session, { ...original, sermonNotes: writing });
  const calls = [];
  const speech = {
    async availability() { return 'ready'; },
    async transcribe(uri) { calls.push(uri); return heard; },
    async download() { throw Error('No automatic download'); },
    async cancel() {},
    ...overrides,
  };
  const service = createTranscriptionService(speech, f.transcripts);
  async function segment(result = saved, automatic = true, visit = session) {
    const { id } = await f.recordings.create(visit);
    await f.recordings.attach(id, path(id));
    await f.recordings.started(id);
    await f.recordings.finish(id, result, automatic);
    return id;
  }
  return { ...f, session, segment, calls, service, speech };
}

test('a successful Stop queues only the correct file and never waits for on-device speech', async (t) => {
  const gate = deferred(), started = deferred();
  const f = await setup(t, { async transcribe(uri) { started.resolve(uri); return gate.promise; } });
  let active = false;
  let next = 0;
  const controller = createRecordingController({
    async permission() { return { granted: true, canAskAgain: true }; },
    async prepare() { return path(++next); },
    record() { active = true; },
    status: () => ({ isRecording: active, durationMillis: 10000 }),
    async stop() { active = false; return { hasError: false }; },
    async releaseSession() {},
  }, {
    relativePath: (uri) => uri, freeBytes: () => 2 ** 28,
    async inspect(uri) { return { exists: true, size: 3456, uri }; },
  }, f.recordings, f.service);
  await controller.recover();
  await controller.start(f.session);
  await controller.stopOwned(f.session + 1);
  assert.equal(active, true);
  assert.equal(await f.transcripts.next(), null);
  assert.equal(await controller.stopOwned(f.session), true);
  assert.equal(active, false);
  assert.equal(controller.busy(), false);
  assert.equal(await started.promise, path(1));
  await f.church.endSession(f.session);
  gate.resolve(heard);
  await f.service.run();
  const [record] = await f.recordings.list(f.session);
  assert.equal(record.transcriptionStatus, 'ready');
  assert.deepEqual(await f.transcripts.read(record.id), { transcript: heard, notes: heard.split(/(?<=\.) /) });
  await f.reopen();
  assert.equal((await f.church.getSession(f.session)).sermonNotes, writing);
  assert.equal((await f.transcripts.read(record.id)).transcript, heard);
  const other = await f.church.createSession('sermon');
  assert.equal(await controller.start(other, false), true);
  await controller.stop();
  await f.service.run();
  assert.equal((await f.recordings.list(other))[0].transcriptionStatus, null);
});

test('only requested, completed segments run automatically, in original order even after restart', async (t) => {
  const f = await setup(t);
  const a = await f.segment();
  const b = await f.segment({ ...saved, status: 'interrupted' });
  const c = await f.segment(saved, true, await f.church.createSession());
  const d = await f.segment({ ...saved, status: 'unavailable' });
  const e = await f.segment(saved, false);
  await f.reopen();
  await Promise.all([f.service.run(), f.service.run(), f.service.run()]);
  assert.deepEqual(f.calls, [path(a), path(c)]);
  await f.service.request(b);
  await f.service.run();
  assert.deepEqual(f.calls, [path(a), path(c), path(b)]);
  await assert.rejects(f.service.request(d));
  await assert.rejects(f.service.request(a));
  assert.equal(await f.transcripts.read(e), null);
});

test('unsupported devices and missing language packs never send audio or download automatically', async (t) => {
  let state = 'unsupported', downloads = 0;
  const f = await setup(t, {
    async availability() { return state; },
    async download() { downloads++; state = 'ready'; },
  });
  const a = await f.segment();
  await f.service.run();
  assert.equal(f.service.getSnapshot().availability, 'unsupported');
  state = 'download';
  await f.service.run();
  assert.equal(downloads, 0);
  assert.deepEqual(f.calls, []);
  assert.equal((await f.transcripts.next()).id, a);
  await f.service.download();
  assert.equal(downloads, 1);
  assert.deepEqual(f.calls, [path(a)]);
});

test('unreadable and silent files do not fabricate notes, retry stays local and preserves the recording', async (t) => {
  const f = await setup(t, { async transcribe() { throw Error('Unreadable'); } });
  const id = await f.segment();
  await f.service.run();
  assert.equal((await f.recordings.get(id)).transcriptionStatus, 'failed');
  assert.equal((await f.recordings.get(id)).status, 'saved');
  f.speech.transcribe = async () => '  ';
  await f.service.request(id);
  await f.service.run();
  assert.equal((await f.recordings.get(id)).transcriptionStatus, 'empty');
  assert.equal(await f.transcripts.read(id), null);
  f.speech.transcribe = async () => heard;
  await f.service.request(id);
  await f.service.run();
  assert.equal((await f.transcripts.read(id)).transcript, heard);
  assert.equal((await f.church.getSession(f.session)).sermonNotes, writing);
});

test('restarting capture interrupts processing, rejects late output and resumes from the saved file', async (t) => {
  const late = deferred(), began = deferred();
  let canceled = 0;
  const f = await setup(t, {
    async transcribe() { began.resolve(); return late.promise; },
    async cancel() { canceled++; },
  });
  const id = await f.segment();
  const drain = f.service.run();
  await began.promise;
  f.service.setRecording(true);
  late.resolve(heard);
  await drain;
  assert.equal(canceled, 1);
  assert.equal(await f.transcripts.read(id), null);
  assert.equal((await f.transcripts.next()).id, id);
  f.speech.transcribe = async () => heard;
  f.service.setRecording(false);
  await f.service.run();
  assert.equal((await f.transcripts.read(id)).transcript, heard);
});

test('audio deletion retains finished text, clear removes only selected text, late output cannot resurrect it', async (t) => {
  const f = await setup(t);
  const a = await f.segment(), b = await f.segment();
  await f.service.run();
  await f.recordings.markDeleting(a);
  await f.recordings.markDeleted(a);
  assert.equal((await f.recordings.list(f.session, true)).length, 2);
  assert.equal((await f.church.listSessions())[0].recordingCount, 1);
  assert.equal((await f.transcripts.read(a)).transcript, heard);
  await f.service.clear(a);
  assert.equal(await f.transcripts.read(a), null);
  assert.equal((await f.recordings.list(f.session, true)).length, 1);
  assert.equal((await f.transcripts.read(b)).transcript, heard);
  await f.service.clear(b);
  assert.equal((await f.recordings.get(b)).status, 'saved');
  const c = await f.segment();
  await f.recordings.markDeleting(c);
  assert.equal(await f.transcripts.finish({ id: c, path: path(c) }, { transcript: heard, notes: [] }), false);
  assert.equal((await f.church.getSession(f.session)).sermonNotes, writing);
});

test('explicit cancel and storage failure are independent from a saved segment and recover safely', async (t) => {
  const f = await setup(t);
  const id = await f.segment();
  const stuck = createTranscriptionService(f.speech, { ...f.transcripts, async finish() { throw Error('Storage'); } });
  await stuck.run();
  assert.equal(stuck.getSnapshot().storageError, true);
  assert.equal((await f.recordings.get(id)).status, 'saved');
  assert.equal((await f.transcripts.next()).id, id);
  const started = deferred(), late = deferred();
  f.speech.transcribe = async () => { started.resolve(); return late.promise; };
  const run = f.service.run();
  await started.promise;
  await f.service.clear(id);
  late.resolve(heard);
  await run;
  assert.equal(await f.transcripts.next(), null);
  assert.equal(await f.transcripts.read(id), null);
});

test('v5 upgrade and rollback preserve previous audio paths, timestamps and writing, without automatic backfill', async (t) => {
  const f = await fixture(t, { schemaVersion: 5 });
  const id = await f.church.createSession('sermon');
  await f.church.saveSession(id, { ...churchWriting(await f.church.getSession(id)), sermonNotes: writing });
  const before = await f.church.getSession(id);
  await f.access((db) => db.runAsync(`INSERT INTO church_sermon_recordings
    (church_session_id, created_at, relative_file_path, status) VALUES (?, ?, ?, 'saved')`, id, '2025-01-01', path(1)));
  await assert.rejects(f.access((db) => migrateDatabase({ ...db, async execAsync(sql) {
    await db.execAsync(sql);
    if (sql.includes('PRAGMA user_version = 6')) throw Error('Rollback');
  } })));
  assert.equal((await f.access((db) => db.getFirstAsync('PRAGMA user_version'))).user_version, 5);
  assert.equal((await f.access((db) => db.getAllAsync('PRAGMA table_info(church_sermon_recordings)'))).some((r) => r.name === 'transcript'), false);
  await f.reopen();
  assert.deepEqual(await f.church.getSession(id), before);
  assert.equal((await f.recordings.get(1)).relativeFilePath, path(1));
  assert.equal((await f.recordings.get(1)).createdAt, '2025-01-01');
  assert.equal(await f.transcripts.next(), null);
});
