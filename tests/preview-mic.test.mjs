import assert from 'node:assert/strict';
import test from 'node:test';
import { fixture } from './database-fixture.mjs';
import { createMicTestPort, validWave, waveDuration } from '../src/features/church/audio/mic-test-port.ts';
import { createRecordingController } from '../src/features/church/audio/recording-controller.ts';
import { recordingHeadroom, validateRecordingPath } from '../src/features/church/audio/recording-types.ts';
import { churchWriting } from '../src/features/church/church-types.ts';

const deferred = () => Promise.withResolvers();

async function mic(t, delay) {
  const db = await fixture(t);
  const id = await db.church.createSession('sermon');
  const gate = deferred();
  const entered = deferred();
  const files = new Map();
  const state = { foreground: true, starts: 0, uri: '', now: 100, allowed: true, remaining: 200 * 1024 * 1024 };
  const stream = {
    channels: 1, sampleRate: 16000, isStreaming: false,
    async start() {
      if (delay === 'mic') { entered.resolve(); await gate.promise; }
      this.isStreaming = true;
      state.starts++;
    },
    async startFileRecordingAsync({ uri, format }) {
      assert.equal(format, 'wav');
      if (delay === 'error') throw new Error('Synthetic error');
      files.set(uri, 44);
      state.uri = uri;
      if (delay === 'file') { entered.resolve(); await gate.promise; }
      return { uri };
    },
    stop() { this.isStreaming = false; },
  };
  const port = createMicTestPort({
    stream, foreground: () => state.foreground,
    destination: (id) => 'MicTests/take-' + id + '-1800000000000.wav',
    size: (uri) => files.get(uri) ?? 0,
    now: () => state.now,
    permission: async () => {
      if (delay === 'permission') { entered.resolve(); await gate.promise; }
      return { granted: state.allowed, canAskAgain: true };
    },
  });
  const controller = createRecordingController(port, {
    relativePath: validateRecordingPath,
    freeBytes: () => state.remaining,
    async inspect(uri) {
      const size = files.get(uri) ?? 0;
      return { exists: size > 44, size, durationMillis: waveDuration(size), uri };
    },
    async remove(uri) { files.delete(uri); },
  }, db.recordings);
  await controller.recover();
  return { ...db, id, gate, entered, files, state, stream, controller };
}

for (const wait of ['permission', 'mic', 'file']) {
  test('foreground loss or cancellation during ' + wait + ' prevents late capture', async (t) => {
    const f = await mic(t, wait);
    const starting = f.controller.start(f.id);
    await f.entered.promise;
    f.state.foreground = false;
    const stopping = f.controller.stop('system-interruption');
    assert.equal(f.stream.isStreaming, false);
    f.state.foreground = true;
    f.gate.resolve();
    assert.equal(await starting, false);
    assert.equal(await stopping, true);
    assert.equal(f.stream.isStreaming, false);
    await f.controller.poll();
    assert.equal(f.state.starts, wait === 'permission' ? 0 : 1);
    assert.equal((await f.recordings.list(f.id)).length, 0);
  });
}

test('check and denial never start audio, writer failure immediately stops the engine', async (t) => {
  const f = await mic(t, 'error');
  f.state.allowed = false;
  assert.equal(await f.controller.checkPermission(f.id, true), false);
  f.state.allowed = true;
  assert.equal(await f.controller.checkPermission(f.id, true), true);
  assert.equal(f.state.starts, 0);
  assert.equal(await f.controller.start(f.id), false);
  assert.equal(f.stream.isStreaming, false);
  assert.equal(f.controller.busy(), false);
});

test('WAV segments stay separate, survive database reopen and confirmed deletion preserves notes', async (t) => {
  const f = await mic(t);
  const exact = '  Synthetic writing\n   ';
  const visit = await f.church.getSession(f.id);
  for (const reason of [null, 'system-interruption']) {
    assert.equal(await f.controller.start(f.id), true);
    assert.equal(await f.controller.start(f.id), false);
    assert.equal(f.stream.isStreaming, true);
    assert.equal((await f.recordings.list(f.id)).at(-1).relativeFilePath, f.state.uri);
    f.files.set(f.state.uri, 32044);
    await f.church.saveSession(f.id, { ...churchWriting(visit), sermonNotes: exact });
    const done = f.controller.stop(reason);
    assert.equal(f.stream.isStreaming, false);
    assert.equal(await done, true);
  }
  await f.reopen();
  const records = await f.recordings.list(f.id);
  assert.equal(records.length, 2);
  assert.equal(f.files.size, 2);
  assert.equal(records[0].mimeType, 'audio/wav');
  assert.equal(records[0].durationMillis, 1000);
  assert.equal(records[0].status, 'saved');
  assert.equal(records[1].status, 'interrupted');
  await f.controller.deleteRecording(records[0].id);
  assert.equal(f.files.size, 1);
  assert.ok(f.files.has(records[1].relativeFilePath));
  assert.equal((await f.church.getSession(f.id)).sermonNotes, exact);
});

test('stalled writer stops the mic without a time-based recording limit', async (t) => {
  const f = await mic(t);
  await f.controller.start(f.id);
  f.state.now += 4500000;
  f.files.set(f.state.uri, 144000044);
  await f.controller.poll();
  assert.equal(f.stream.isStreaming, true);
  f.state.now += 5500;
  await f.controller.poll();
  assert.equal(f.stream.isStreaming, false);
  assert.equal((await f.recordings.list(f.id))[0].status, 'interrupted');
});

test('WAV cost, header validation and path boundaries match the Expo iOS writer', () => {
  assert.equal(waveDuration(144000044), 4500000);
  assert.equal(recordingHeadroom(100 * 1024 * 1024, true), 'low');
  assert.equal(recordingHeadroom(10 * 1024 * 1024, true), 'critical');
  assert.equal(recordingHeadroom(160 * 1024 * 1024, true), 'normal');
  assert.throws(() => validateRecordingPath('MicTests/../take-1-1800000000000.wav'));
  const h = Buffer.alloc(44);
  h.write('RIFF'); h.writeUInt32LE(32036, 4); h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(16000, 24); h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(32000, 40);
  assert.equal(validWave(h, 32044), true);
  assert.equal(validWave(h, 44), false);
  assert.equal(validWave(h, 30204), false);
  h.writeUInt16LE(2, 22);
  assert.equal(validWave(h, 32044), false);
});
