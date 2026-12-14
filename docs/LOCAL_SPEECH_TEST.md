# Recording, transcription and automatic notes

December 14, 2026 · Expo SDK 58 · SQLite 6

## Restore the iPhone test from GitHub

The main branch contains the installed app. The separate [codex/iphone-speech-trial branch](https://github.com/thorsdragon-code/faithfully-wired/tree/codex/iphone-speech-trial) preserves the foreground-only Expo Go experiment. To restore that test, open PowerShell in a folder with room for a fresh copy. Use Node 24, npm, Git and Windows tar.

```powershell
git clone --single-branch --branch codex/iphone-speech-trial https://github.com/thorsdragon-code/faithfully-wired.git faithfully-wired-trial
Set-Location -LiteralPath .\faithfully-wired-trial
npm ci
node scripts/prepare-speech-model.mjs
npx expo start --go --offline --port 8084
```

The first setup needs internet access to get public packages and model files. The script verifies the downloaded files and the generated model page. The app processes audio locally. No recorded audio, notes, test database or generated model page is in Git. For a fresh test clip on Windows, run `./tests/device/make-speech.ps1` in a second terminal in the trial folder, then play 15 seconds starting at 38:00 in `.expo\sunday-trial\speech-75-minutes.wav`. The generator needs an installed US English voice. Continue from step 3 below.

## Try a short clip on an iPhone from Windows

The original preview is for writing. Use the separate **Faithfully Wired · Speech Test** project for this check. It has its own journal. It does not import the original app's data. Use a quiet space where everyone present has agreed. Only use synthetic speech.

1. Put the PC and iPhone on the same trusted Wi-Fi. Keep the phone unlocked. Use the iPhone speaker for playback and disconnect Bluetooth headphones for this first test.
2. In another PowerShell window on the PC, run the following two lines. Keep that window open. The server supplies the app and speech model to the phone over the local network.

```powershell
Set-Location -LiteralPath "$env:TEMP\fw-63-review\iphone-trial"
npx expo start --go --offline --port 8084
```

3. Scan the **new** QR code with the iPhone Camera and open it in Expo Go. Choose **Church → Open Sermon**. Look for **Short speech test**. If a visit is already open, choose a new Sermon visit for this clip.
4. Tap **Load speech model**. Allow time for 72 MB from the PC. Wait for **English speech model ready.** Check that loading causes no microphone indicator. No extra model account or API key is needed.
5. Tap **Check microphone access** and allow Expo Go to use the microphone. This should leave the microphone idle. Confirm **Create a transcript and draft notes on this iPhone after Stop** says **Selected**. Scroll if needed.
6. Tap **Start Recording**. When Stop and the timer appear, play `.expo\sunday-trial\speech-test-15s.wav` on the PC speakers. Optionally type “test 1” on the phone. Keep Expo Go visible and the screen awake. Tap **Stop Recording** after the clip. Verify the iPhone microphone use ends. If capture does not stop, close Expo Go and stop testing.
7. Choose **Save and close → Open saved record**. Stay in the app for processing. Check **Play** for all three sentences, **Show transcript** for the blue bicycle by the library, the clock at five past six and the clouds over the hills, and **Draft notes** for selected phrases. Check that “test 1” stayed separate. Speech recognition may spell numbers or punctuation differently. Compare meaning and omissions against the audio. A file, elapsed time or a plausible transcript alone does not establish successful capture.
8. Return to **Church → Church Journal** and reopen the same visit. Pause, enter seconds, choose Jump and Play, then try Back 10 seconds. Reopen once more to verify persistence. Repeat with automatic text deselected. Check that the second clip stays audio-only. Confirm deleting that file leaves the first clip, the visit and the writing. Delete saved automatic text separately if desired. Stop the PC server with Ctrl+C when done.

**If a step fails**

- No Short speech test means the wrong project or incompatible Expo Go runtime. Confirm the new QR and current SDK 58 Expo Go. Avoid uninstalling an app that contains records.
- If speech preparation fails, reconnect to the same Wi-Fi, choose **Retry on-device speech**, then **Load speech model** if offered. The app rejects a file that fails integrity verification. A model load failure does not prevent recording.
- If permission is off, open Settings on the iPhone, find Expo Go, allow Microphone and return to **Check microphone access**. Start remains a separate tap.
- If the file plays but recognition failed, open the recording in Church Journal and choose **Retry transcription**. No speech or too little clear text may leave no draft excerpts. A recognition error is separate from a recording error. Record only the failed step, device, OS and nonprivate error wording.
- The development server and Expo Go still require a working local connection for startup. After model readiness, an optional second trial can test recognition without internet access on an isolated Wi-Fi network. Expo Go cannot establish a self-contained offline cold start.

The original test PC also has a local backup at `.expo\sunday-trial\iphone-trial.zip` containing the trial source, locked package versions, licenses, offline model and synthetic sample. If Windows removes the temporary folder, extract the archive into a fresh folder, run `npm ci` there to restore the locked dependencies, and start the server from that folder. The local archive stays outside Git. Use the branch instructions above on another PC.

## What was built

- The installed app uses the original [app-owned recorder](../src/features/church/audio/audio-provider.native.tsx) on iOS and Android. New [on-device iOS code](../modules/sermon-transcription/ios/SermonTranscriptionModule.swift) checks US English model and hardware availability. It reads the selected saved M4A with [Apple SpeechAnalyzer](https://developer.apple.com/videos/play/wwdc2025/277/). Missing assets require a separate action before going offline. The OS version alone does not establish availability. There is no cloud recognition fallback. Android has recording, playback and manual notes. It has no speech engine in this change.
- The installed iOS code requires a fresh build with the local native module and the SDK 58 interruption guard. [Expo Go has a fixed set of native libraries](https://docs.expo.dev/develop/development-builds/introduction/). The regular project keeps its unguarded iOS recorder disabled there.
- This PC's isolated Expo Go experiment uses [Expo Audio](https://docs.expo.dev/versions/v58.0.0/sdk/audio/) AudioStream, mono 16 kHz PCM WAV, and an embedded [WebView](https://docs.expo.dev/versions/v58.0.0/sdk/webview/) with [Whisper Tiny English](https://huggingface.co/Xenova/whisper-tiny.en) via [Transformers.js](https://huggingface.co/docs/transformers.js/v2.17.2/en/custom_usage). The model runs locally. The WebView accepts only its verified local file, with remote models disabled and page network requests blocked. Bounded chunks of captured audio go into that page on the device. No audio or transcript is sent to the PC by this feature. The WebView dependency and model are confined to the trial. Possible iPhone memory limits, WebAssembly support, recognition errors and chunk boundaries require observation.
- In the experiment, leaving the foreground requests Stop. A pending native audio engine start can briefly outlive cancellation until the callback runs. A finalized WAV may still be short or missing samples. Keep the experiment unlocked and use synthetic audio only. The installed app instead targets sustained capture while locked or using another app.
- Both paths use the same [queue](../src/features/church/audio/transcription.ts), [excerpt selection](../src/features/church/audio/automatic-notes.ts), [SQLite text storage](../src/lib/database/transcription-repository.ts) and [review controls](../src/features/church/audio/transcript-controls.tsx). Automatic notes select up to six exact excerpts from the transcript. They can omit context and contain recognition errors. No commentary or Scripture is generated. The checkbox starts selected on app launch, survives stage and tab changes and is sampled at Start. No previous recordings are processed automatically. Consent and local policies apply to recording and transcription. Device protection and potential operating-system backups still matter.

## Observed evidence on Windows

The dependency check moved from a mixed SDK 58 installation with 28 package mismatches to compatible versions. The project's existing Expo major was preserved. SDK 58 Router tab navigation, React refs and the iOS guard were updated for the installed source. No native project was generated. The install reported three moderate dependency audit findings. No forced upgrades were applied.

| Check | Result |
| --- | --- |
| Main project | Lint, TypeScript, 104 tests, Expo dependency check, 20/20 Doctor checks and all-platform export passed. |
| Isolated Expo Go test | Lint, TypeScript, 111 tests, dependency check, 20/20 Doctor checks and iOS development export passed. Local Metro returned the iOS bundle and a byte-identical 71,577,943-byte model page. |
| Browser UI | Sunday and audio scenarios passed at 375 × 667 and 430 × 932. Real screens and SQLite with simulated native ports. Start occupied y=376 to 430 at both sizes with the speech choice present. Changing stages retained an opt-out. |
| Speech | With browser networking disabled, four 15-second synthetic samples produced recognizable text. A separate test passed the 38:00 sample through the trial bridge, real local recognizer and SQLite, using simulated mobile file and WebView adapters. The transcript and three excerpts survived reopening. Typed writing was unchanged. Zero external HTTP requests were observed from that page. |
| Native | Swift syntax and module discovery checked on Windows. Xcode compilation, native XCTest, microphone, WebKit, playback and installed builds remain unverified. |

For the blue bicycle clip the recognizer selected “A blue bicycle stands near the library.”, “The clock in the hall reads 5 past 6.” and “The clouds move over the hills.” Source audio used spoken words for the numbers. The 15-second sample starts at second 2,280 of the [generated reference](../tests/device/make-speech.ps1). Its SHA-256 is `838eed83a93a2b8aeacc1098e5bf8673a4d2b4517570e0d35c738850caef4e15`. The bundled model page SHA-256 is `79a1bae4dba107b45e7c5ccde44002a844f38f6e1e32b4f80a2fad89e6c044dd`.

See the [before and after flow measurements](LOCAL_MVP_REVIEW.md#measured-effort). The normal direct route remains three taps from Home without a conflicting visit. The separate test adds model preparation and permission checks, and may require scrolling. Fellowship's exit line and Decompress close remained at y=202 and 228. The supported playback path is minutes, Jump and Play. The approved single practice sample remains `matthew-11-28-30-web-v1` and needs editorial review before expansion.

## Required device validation

Use **all 15 items** of the [physical-device checklist](MILESTONE_5B1_REVIEW.md#exact-physical-device-checklist--outstanding) for each platform and the [75-minute protocol](LOCAL_MVP_REVIEW.md). Preserve the original app identity for upgrade tests, including schema 5 audio. Use separate disposable installs for destructive fault tests. Start offline on fresh configured builds. Play the full reference from a second device, lock for at least 15 minutes, spend at least 10 minutes in another app and type intermittently. Compare file size, duration and intelligibility at the start, middle, end and every transition. Stop, restart offline, seek and listen. Test denial, revocation, calls, Bluetooth, space pressure, force-close recovery, large text, reduced motion, keyboard, VoiceOver or TalkBack and the Android notification's Stop. Log device, build, timing and pass/fail without private content.

On iOS also test missing speech files, declined download, unsupported device, installed model while offline, no speech, interrupted files, queued jobs after relaunch, rapid successive captures and deletion while processing. Compare all time markers and automatic excerpts to the actual replay, including omissions, and verify cancellation and independent text deletion. Check outbound traffic in an isolated synthetic test.

**iOS** · Reported iPhone 15 Plus, iOS 27.2.1. No remote access to the phone or signed installation. Both short capture on that phone and the complete native trial are unverified.

**Android** · No configured phone or installed build available. Long recording, interruptions, notification Stop and TalkBack are unverified. No Android transcription claim.

**Decision** · The separate short test is ready to attempt with supervision and synthetic material. The installed iOS implementation needs compilation and device validation. Neither platform is cleared for reliance during a real sermon. No participant outcome was measured. No credentials, external builds, distribution or project uploads were used.
