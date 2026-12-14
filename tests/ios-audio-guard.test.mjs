import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import withExplicitRecording from '../plugins/with-explicit-recording.js';

test('iOS config adds one audio guard before installing pods, including on repeated prebuilds', async () => {
  const config = withExplicitRecording({ name: 'test', slug: 'test' });
  const mod = config.mods.ios.podfile;
  const fixture = { modRequest: { platform: 'ios', modName: 'podfile' }, modResults: { contents: 'use_expo_modules!' } };
  const result = await mod(await mod(fixture));
  assert.match(result.modResults.contents, /^system\('node', .*with-explicit-recording\.js.*\|\| raise.*\nuse_expo_modules!$/);
});

function fixture(t) {
  // No native project is needed. Only run the build transform on disposable copies.
  const root = mkdtempSync(join(tmpdir(), 'faithfully-wired-ios-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dir = 'node_modules/expo-audio/ios';
  mkdirSync(join(root, dir), { recursive: true });
  mkdirSync(join(root, 'plugins'));
  const command = 'plugins/with-explicit-recording.js';
  const audio = dir + '/AudioModule.swift';
  const recorder = dir + '/AudioRecorder.swift';
  for (const file of [command, 'package.json', 'node_modules/expo-audio/package.json', audio, recorder]) {
    copyFileSync(new URL('../' + file, import.meta.url), join(root, file));
  }
  const run = () => spawnSync(process.execPath, [join(root, command)], { encoding: 'utf8' });
  const read = (file) => readFileSync(join(root, file), 'utf8');
  const write = (file, source) => writeFileSync(join(root, file), source);
  return { run, read, write, audio, recorder };
}

test('iOS guard ends system pauses, leaves explicit recording modes intact and forwards finalization errors', (t) => {
  const { run, read, audio, recorder } = fixture(t);
  const originalModule = read(audio);
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  // The interruption and foreground paths share a single gated native method.
  assert.equal(read(audio), originalModule);
  assert.equal(originalModule.match(/recorder\.resumeAfterSystemPause\(\)/g)?.length, 2);
  assert.equal(originalModule.match(/recorder\.startRecording\(\)/g)?.length, 1);
  assert.match(originalModule, /return try recorder\.startRecording\(\)/);
  const source = read(recorder);
  assert.match(source, /func resumeAfterSystemPause\(\) throws \{\s*if isPausedBySystem && currentState == \.paused \{\s*stopRecording\(\)/);
  assert.equal(source.match(/startRecording\(\)/g)?.length, 1, 'only the method definition remains');
  assert.match(source, /func startRecording\(\) throws[^{}]+\{\s*isPausedBySystem = false/);
  assert.match(source, /ref\.record\(atTime: absoluteTime, forDuration: seconds\)/);
  assert.match(source, /ref\.record\(forDuration: seconds\)/);
  assert.match(source, /ref\.record\(atTime: absoluteTime\)/);
  assert.match(source, /ref\.record\(forDuration: limit\)/);
  assert.match(source, /ref\.record\(\)/);
  assert.match(source, /func didFinish\([^)]*successfully flag: Bool\)[^}]*"hasError": !flag/);
});

test('repeated pod installs accept CRLF sources and leave an already guarded file untouched', (t) => {
  const { run, read, write, audio, recorder } = fixture(t);
  const crlf = (text) => text.replace(/\r?\n/g, '\r\n');
  write(audio, crlf(read(audio)));
  write(recorder, crlf(read(recorder)));
  const first = run();
  assert.equal(first.status, 0, first.stderr);
  const guarded = crlf(read(recorder));
  write(recorder, guarded);
  const second = run();
  assert.equal(second.status, 0, second.stderr);
  assert.equal(read(recorder), guarded);
});

test('unknown iOS source, extra starts, altered finalization, SDK drift and prebuilt audio fail closed', (t) => {
  const { run, read, write, audio, recorder } = fixture(t);
  function reject(file, modify) {
    const before = read(file);
    const changed = modify(before);
    assert.notEqual(before, changed);
    write(file, changed);
    const inputs = [read(audio), read(recorder)];
    const result = run();
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Review iOS recorder behavior/);
    assert.deepEqual([read(audio), read(recorder)], inputs);
    write(file, before);
  }
  reject('node_modules/expo-audio/package.json', (s) => s.replace('58.0.12', '58.0.13'));
  reject('package.json', (s) => s.replace('"buildFromSource"', '"missingBuildFromSource"'));
  reject(audio, (s) => s + '\n_ = try? recorder.startRecording()');
  reject(recorder, (s) => s.replace('func pauseForSystem() {', 'func pauseForSystem() { ref.record()'));
  const first = run();
  assert.equal(first.status, 0, first.stderr);
  reject(recorder, (s) => s.replace('"hasError": !flag', '"hasError": false'));
  reject(audio, (s) => s.replace('try? recorder.resumeAfterSystemPause()', '_ = try? recorder.startRecording()'));
});
