// Run with node tests/ui/audio.cjs and external Playwright. Never alters the app or its export.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const run = require('./sunday.cjs');

async function audio(page, width) {
  const button = (name) => page.getByRole('button', { name, exact: true });
  const tap = (name) => button(name).tap();
  const tab = (name) => page.getByRole('tab', { name, exact: true }).tap();
  const heading = (name) => page.getByRole('heading', { name, exact: true }).waitFor();
  const notes = page.getByRole('textbox', { name: 'Sermon notes (optional)' });
  const setup = (changes) => page.evaluate((values) => { Object.assign(globalThis.trial, values); }, changes);
  const check = async (expected) => {
    for (const [key, value] of Object.entries(expected)) {
      assert.deepEqual(await page.evaluate((key) => globalThis.trial[key], key), value, key);
    }
  };
  const stop = button('Stop Recording');
  await tab('Church');
  await tap('Open Sermon');
  await button('Start Recording').waitFor();
  const rect = await button('Start Recording').boundingBox();
  console.log(width, 'Start Recording y', rect.y, 'height', rect.height);
  assert.ok(rect.y >= 0 && rect.y + rect.height <= (await page.getByRole('tablist').boundingBox()).y);
  const automatic = page.getByRole('checkbox', { name: /Create a transcript/ });
  assert.equal(await automatic.isChecked(), true);
  await automatic.tap();
  await tap('Choose a stage');
  await tap('Fellowship');
  await tap('Back to Sermon');
  assert.equal(await automatic.isChecked(), false);
  await automatic.tap();
  await check({ requests: 0 });
  await setup({ permitted: false });
  await tap('Start Recording');
  await button('Check microphone access').waitFor();
  await notes.fill('  denied\n  ');
  await setup({ permitted: true });
  await tap('Check microphone access');
  await button('Start Recording').waitFor();
  await check({ starts: 0, files: 0 });
  assert.equal(await notes.inputValue(), '  denied\n  ');

  await tap('Start Recording');
  await stop.waitFor();
  await check({ active: true, starts: 1 });
  const exact = '  synthetic   \n second line \n';
  await notes.fill(exact);
  const viewport = page.viewportSize();
  await page.setViewportSize({ width, height: 340 });
  await notes.focus();
  await page.waitForFunction(() => globalThis.trial.controller.getSnapshot().durationMillis > 0);
  const target = await stop.boundingBox();
  assert.ok(target.y >= 0 && target.height >= 48 && target.y + target.height <= 340);
  await page.setViewportSize(viewport);
  await tab('Journal');
  await stop.waitFor();
  await tab('Church');
  assert.equal(await notes.inputValue(), exact);
  await tap(/Leave for later.*keep recording/);
  await tap('Open Sermon in a new session');
  await heading('Sermon');
  assert.equal(await notes.inputValue(), '');
  assert.equal(await button('Start Recording').count(), 0);
  await tap(/Save and close.*keep recording/);
  await button(/Open saved record/).waitFor();
  await check({ active: true, stops: 0 });
  await tap('Back to Church');
  await tap('Return to recording session');
  assert.equal(await notes.inputValue(), exact);
  for (const name of ['Fellowship', 'Decompress', 'Sermon']) {
    await tap('Choose a stage');
    await tap(name + ' · keep recording');
    await heading(name);
    await check({ active: true });
  }
  await tap('Stop and go to Fellowship');
  await heading('Fellowship');
  await check({ active: false, stops: 1 });
  await tap('Dismiss recording notice');
  await tap('Back to Sermon');
  await tap('Start Recording');
  await stop.waitFor();
  await setup({ writingOK: false });
  await notes.fill(exact + 'failed');
  await tap('Stop, save and close');
  await button('Retry saving writing').waitFor();
  assert.equal(await notes.inputValue(), exact + 'failed');
  await check({ stops: 2, active: false });
  await setup({ writingOK: true });
  await tap('Retry saving writing');
  await page.getByText('Saved', { exact: true }).waitFor();
  await tap('Start Recording');
  await stop.waitFor();
  await setup({ keep: true });
  await tap('Stop, save and close');
  await button('Retry Stop Recording').waitFor();
  await heading('Sermon');
  await check({ active: true });
  await setup({ keep: false });
  await tap('Retry Stop Recording');
  await tap('Dismiss recording notice');
  await tap('Save and close');
  await tap(/Open saved record/);
  const saved = page.getByText(/second line[\s\S]*failed/);
  await saved.waitFor();

  const play = button(/^Play, recording/);
  await play.waitFor();
  await button(/^Show transcript, recording 1/).waitFor();
  await page.getByText('• A blue bicycle stands near the library.', { exact: true }).first().waitFor();
  await tap(/^Show transcript, recording 1/);
  await page.getByText('A blue bicycle stands near the library. The farmer carries a green basket.', { exact: true }).waitFor();
  await tap(/^Hide transcript, recording 1/);
  assert.equal(await saved.textContent(), exact + 'failed');
  assert.equal(await page.evaluate(() => globalThis.trial.players.length), 1);
  await page.getByLabel('Jump to time, minutes').fill('38');
  await tap('Jump to time');
  await page.getByText('38:00 of 1:15:00').waitFor();
  await play.tap();
  await button(/^Pause/).waitFor();
  await tap(/^Back 10 seconds/);
  await page.getByText('37:50 of 1:15:00').waitFor();
  await tap(/^Pause/);
  await page.getByLabel('Jump to time, minutes').fill('91');
  await tap('Jump to time');
  await page.getByText('1:15:00 of 1:15:00').waitFor();
  await tap(/Open recording 2/);
  await page.getByText('00:00 of 1:15:00').waitFor();
  await play.waitFor();
  await page.evaluate(() => globalThis.trial.players.at(-1).update({ error: 'Synthetic error' }));
  await tap('Try loading audio again');
  await play.waitFor();
  await setup({ missing: 'Audio/recording-3.m4a' });
  await tap(/Open recording 3/);
  await page.getByText(/Audio unavailable on this device/).waitFor();
  await tap(/Delete recording 2/);
  await page.evaluate(() => globalThis.trial.actions[0].onPress?.());
  await check({ removed: [] });
  await tap(/Delete recording 2/);
  await page.evaluate(() => globalThis.trial.actions[1].onPress());
  await page.waitForFunction(() => globalThis.trial.removed.length === 1);
  await check({ removed: ['Audio/recording-2.m4a'] });
  await check({ starts: 3, active: false });
  await page.reload();
  await play.waitFor();
  // Only SQLite survives a reload. The new port must stay idle even after late callbacks.
  await check({ starts: 0, active: false });
  assert.equal(await button(/^Delete recording /).count(), 2);
  await page.getByText('Audio deleted.', { exact: true }).waitFor();
  await button(/^Show transcript, recording 2/).waitFor();
  await tap(/^Delete transcript and draft notes, recording 2/);
  await page.evaluate(() => globalThis.trial.actions[1].onPress());
  await page.getByText('Audio deleted.', { exact: true }).waitFor({ state: 'detached' });
  await button(/^Show transcript, recording 1/).waitFor();
  await check({ transcribed: [] });
  assert.equal(await saved.textContent(), exact + 'failed');
  await tap('Back to Church Journal');
  await tap('Back to Church');
  await setup({ files: 3 }); // Continue issuing unique file names across this reload.

  for (const delay of ['permission', 'prepare']) {
    await tap('Open Sermon');
    await setup({ delay });
    await tap('Start Recording');
    await page.waitForFunction(() => !!globalThis.trial.release);
    await tap('Cancel start, save and close');
    await page.waitForFunction(() => globalThis.trial.controller.getPhase() === 'stopping');
    await page.evaluate(() => {
      const trial = globalThis.trial;
      trial.release();
      trial.release = trial.delay = null;
    });
    await button(/Open saved record/).waitFor();
    await check({ starts: 0, active: false });
    await tap('Back to Church');
  }
}

async function main() {
  const repo = path.resolve(module.path, '../..');
  const base = fs.realpathSync(os.tmpdir());
  const root = fs.mkdtempSync(path.join(base, 'faithfully-wired-audio-'));
  const modules = path.join(root, 'node_modules');
  try {
    for (const item of ['src', 'assets', 'plugins', 'app.json', 'tsconfig.json', 'package.json', 'metro.config.js']) {
      fs.cpSync(path.join(repo, item), path.join(root, item), { recursive: true });
    }
    fs.symlinkSync(path.join(repo, 'node_modules'), modules, 'junction');
    // The router's transformed context references this specific temporary root.
    fs.appendFileSync(path.join(root, 'metro.config.js'),
      "\nconfig.cacheVersion = __dirname;\nconfig.watchFolders.push(require('fs').realpathSync('./node_modules'));\n");
    const file = (name) => path.join(root, 'src/features/church/audio', name);
    fs.copyFileSync(require.resolve('./audio-fixture.jsx'), file('audio-provider.tsx'));
    fs.writeFileSync(file('recording-files.ts'), "export { recordingFiles } from './audio-provider';");
    const playback = fs.readFileSync(file('recording-playback.native.tsx'), 'utf8');
    assert.ok(playback.includes("from 'expo-audio'"));
    fs.writeFileSync(file('recording-playback.tsx'), playback.replace("from 'expo-audio'", "from './audio-provider'"));
    execFileSync(process.execPath, [path.join(modules, 'expo/bin/cli'), 'export', '--platform', 'web'], {
      cwd: root, stdio: 'inherit',
    });
    await run(path.join(root, 'dist'), [audio]);
  } finally {
    if (path.dirname(fs.realpathSync(root)) === base && path.basename(root).startsWith('faithfully-wired-audio-')) {
      if (fs.lstatSync(modules, { throwIfNoEntry: false })?.isSymbolicLink()) fs.unlinkSync(modules);
      fs.rmSync(root, { recursive: true, maxRetries: 3 });
    }
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
