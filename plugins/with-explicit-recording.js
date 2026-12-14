// Expo Audio 58.0.12 resumes system-paused recorders on iOS without asking JS.
// JS may be suspended for the entire interruption. Apply the guard at pod installation,
// including after npm reinstalls, and compile only this Expo module from source.
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const guard = "system('node', File.expand_path('../plugins/with-explicit-recording.js', __dir__)) || raise('Review Expo Audio recording safety before building.')";

function withExplicitRecording(config) {
  const { withPodfile } = require('expo/config-plugins');
  return withPodfile(config, (mod) => {
    if (!mod.modResults.contents.includes(guard)) {
      mod.modResults.contents = guard + '\n' + mod.modResults.contents;
    }
    return mod;
  });
}

function applyRecordingGuard(root) {
  const audio = path.join(root, 'node_modules', 'expo-audio');
  const info = JSON.parse(fs.readFileSync(path.join(audio, 'package.json'), 'utf8'));
  const config = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const review = 'Review iOS recorder behavior for this Expo Audio version before building.';
  const modules = config.expo?.autolinking?.ios?.buildFromSource;
  if (info.name !== 'expo-audio' || info.version !== '58.0.12' || !Array.isArray(modules) || !modules.includes('expo-audio')) {
    throw new Error(review);
  }
  function readSource(name) {
    const file = path.join(audio, 'ios', name);
    if (path.relative(fs.realpathSync(root), fs.realpathSync(file)) !== path.relative(root, file)) throw new Error(review);
    return { file, source: fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n') };
  }

  // Review both the callers and the recorder on SDK changes. Checking only the
  // replacement strings would miss any new native entry point in these files.
  const hash = (source) => createHash('sha256').update(source).digest('hex');
  const moduleHash = '09e3ebb6bfee5020a9c1c285cbd615ab5b5474c1d11f7cf5d8d9541f96ab235a';
  const originalHash = 'dda2b6b3b41e8d1b5dd4bf38287389b89770a4ee5ac2c6cd5ab2910bd51edef2';
  const guardedHash = 'd60c097a3812eb210d8ce2238a6e175c08033fdcc92fefd4bfe5891b209af3fb';
  if (hash(readSource('AudioModule.swift').source) !== moduleHash) throw new Error(review);
  const { file, source } = readSource('AudioRecorder.swift');
  const inputHash = hash(source);
  if (inputHash === guardedHash) return;
  if (inputHash !== originalHash) throw new Error(review);

  // Both the foreground and interruption callbacks use resumeAfterSystemPause().
  // Keep its state check so a late callback cannot stop a newly started segment.
  const guarded = source
    .replace('_ = try startRecording()', 'stopRecording() // A system pause ends this segment. Only an explicit Start may record again.')
    .replace('"hasError": false,\n      "error": nil,\n      "url": recorder.url.absoluteString',
      '"hasError": !flag,\n      "error": nil,\n      "url": recorder.url.absoluteString');
  if (hash(guarded) !== guardedHash) throw new Error(review);
  fs.writeFileSync(file, guarded);
}

if (require.main === module) applyRecordingGuard(path.resolve(module.path, '..'));
module.exports = withExplicitRecording;
