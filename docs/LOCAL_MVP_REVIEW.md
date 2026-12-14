# Faithfully Wired local MVP review

December 14, 2026 · SDK 57 · SQLite schema 5

This is the pre-transcription assessment. See the [SDK 58 speech test and updated evidence](LOCAL_SPEECH_TEST.md) for the subsequent approved change to recording, local processing and schema version 6.

**Decision.** Local implementation and browser checks are complete. Proceed to supervised synthetic testing once configured builds and test phones are available. Neither platform is cleared for real sermon reliance. No participant outcomes were measured.

This review follows the [Sunday baseline](SUNDAY_EXPERIENCE_REVIEW.md) and the [5B-1 checklist](MILESTONE_5B1_REVIEW.md#exact-physical-device-checklist--outstanding). The working tree contained the full uncommitted Church, SOAP, audio and migration work at HEAD `e39572c`. A checkout of that commit alone is incomplete. No files were staged, committed or published. No new app dependency, schema change, backend or processing service was added.

## What changed

- [Landing](../src/features/church/church-screen.tsx) and [session editor](../src/features/church/church-session-screen.tsx) open a new Sermon directly or offer a dated resume. A separate control finds the recording owner. Leave for later preserves the visit. Save and close ends it and opens Church Journal with a direct link to the record.
- [Stage content](../src/features/church/church-stage-content.tsx) leads with chosen supports, quiet Worship, an immediate exit line and early close. Revealing one field never requires another. [Settings](../src/features/settings/settings-screen.tsx) covers device protection, backups, microphone use, deletion limits and uninstall risk. History covers practices. Journal points to Church Journal.
- [Recording](../src/features/church/audio/recording-controller.ts) separates permission recovery from Start. [Exit handling](../src/features/church/church-exit.ts) attempts Stop before waiting for writing. Pending starts can be canceled. Stop verification, audio metadata and writing have independent outcomes. Stage and Leave paths label continued recording. A single persistent Stop remains available across the app.
- [Playback](../src/features/church/audio/recording-playback.native.tsx) opens one selected segment, waits for Play and supports direct time entry, timeline adjustment and ten-second replay. The [list](../src/features/church/church-journal-screen.tsx) uses a metadata count. It makes no claim that audio is playable. Confirmed deletion targets one file.
- The [practice catalog](../src/features/practice/practice-catalog.ts) still offers only Matthew 11:28–30, World English Bible, under `matthew-11-28-30-web-v1` across all three capacities. Editorial review is needed before expanding the sample. No Scripture, commentary or theological content changed.

## Measured effort

Edge with touch emulation, English locale, fresh browser storage and default text. Numbers are initial vertical positions in CSS pixels. The tab bar starts around 602 or 867 px. “Scroll” means the target was outside the usable first view. Actual phones may differ. Taps exclude permission sheets, typed digits and keyboard dismissal.

| Task | 375 × 667 before → after | 430 × 932 before → after |
| --- | --- | --- |
| Start from Home without an active visit | 5 taps, scroll → 3 taps, no scroll. Start at 404 → 272 | 5 taps, scroll → 3 taps, no scroll. Start at 381 → 272 |
| Choose a stage from Prepare | 1 tap after scrolling at 1600 → 1 tap near the heading | 1 tap after scrolling at 1600 → 1 tap near the heading |
| Find an exit line from Fellowship | 1 capacity choice and scroll to 854 → 0 taps, visible at 202 | 1 capacity choice and scroll to 854 → 0 taps, visible at 202 |
| Close from idle Decompress | 1 tap after scrolling to 1715 → 1 tap at 228, no scroll | 1 tap after scrolling to 1715 → 1 tap at 228, no scroll |
| Play from minute 38 of the selected recording in an open record | No direct seek, Play at 603 needed scrolling → 3 taps plus digits, Play at 445 and Jump at 538, no scroll | No direct seek, Play at 577 → 3 taps plus digits, Play at 419 and Jump at 512, no scroll |

The old Start path was Church → Begin Church Mode → Choose a stage → Sermon → Start Recording. The new path is Church → Open Sermon → Start Recording. Open Sermon measured 86 px at both sizes. In the old Fellowship view the exit line was unavailable with no answer or Very little. For playback from the Church landing add Church Journal and the record selection. After closing, Open saved record takes one tap. Enter 38 in Minutes, tap Jump, then Play. One Back 10 seconds action moved 38:00 to 37:50.

**Evidence boundaries**

- Actual web exports tested navigation and SQLite. The web app offers notes only. The two browser scenarios in [tests/ui](../tests/ui) passed at both widths without console warnings or errors. They cover double activation, a nine-week gap, new versus old visits, closing the older record, editing, tab changes, exact whitespace, hidden fields, all-blank visits, reading order through keyboard focus, headings, targets and reduced motion. The return scenario retained three intentional visits, with no extra visit from opening the tab or double activation.
- Start measurements used isolated copies of the old and new UI with synthetic recorder and file ports in place of the web provider. The after simulation included Android notification copy. The live app never exposes a simulated recorder. The test exercised actual controls, the editor, controller, navigation and SQLite. Denial followed by a grant on Check produced zero recording starts. A recording survived tab changes, Leave, direct stage jumps and closing another visit. Stop and go to Fellowship stopped the owner. A failed writing save still silenced capture and retained the exact buffer. An unverified Stop blocked close until retry. Late permission and preparation callbacks after close produced no new capture.
- A separate browser harness rendered the native playback component and record screen with simulated navigation, four metadata rows, file access and a 4,500-second player. No audio was decoded. Paused Jump remained silent, 91 minutes clamped to 75, and only one player and file opened initially. Interrupted, unavailable, decoder retry and cancel/confirm deletion paths were exercised. Only segment two was removed. The positions above use an untitled record, no banner, no OS keyboard and no native insets.
- Browser keyboard tests covered Tab, Enter, Space, arrows, expanded/checked states, visible focus and at least 48 × 48 targets on stage entry. The initial keyboard scroll blurred the support input. The web-only keyboard dismissal fix passed retesting. A close guard that blocked its own navigation and a hydration mismatch from conditional tab wrappers were also fixed and retested.
- Scaled 200% and 310% text checks found no horizontal text overflow on the six stages after fixing wrapping. At 310% the notes shortcut focused the field. Start required scrolling. In a 340 px-high viewport proxy, the persistent Stop remained at y=8 with a 109 px target. Larger type and an open keyboard can leave little space for writing. This is a layout simulation, **not** a maximum system text, keyboard, VoiceOver or TalkBack pass.
- Calculated contrast against the warm background was 12.22:1 for primary text, 5.44:1 for secondary text and 3.36:1 for the control outline. Primary button text measured 7.25:1 against the accent. Test glare in the actual room before drawing comfort conclusions.

## Local verification

| Command | Observed result |
| --- | --- |
| `npx expo lint` and `npx tsc --noEmit` | Baseline and final passed. Interim ref lint and typing issues were fixed. |
| `npm test` | 65 baseline → 86 final, all passed. Node 24.19.0, file-backed SQLite, mocked native audio. Includes upgrades, rollback and preservation. |
| `npx expo-doctor` | 20/21 baseline → 21/21 final. |
| `npx expo install --check` | Nine mismatches → up to date. |
| `npx expo export --platform all` | Android, iOS and web passed, 39 web routes. A separate `--output-dir` preserved existing exports. This does not compile a native binary. |
| `npx expo config --type introspect --json` | iOS microphone description and background audio, Android RECORD_AUDIO, foreground service, microphone service type permission, POST_NOTIFICATIONS and AudioRecordingService present. |
| iOS guard | Autolinking resolved `buildFromSource` for expo-audio. Tested repeated config application, the installed Swift source in temporary copies, explicit Start preservation, both implicit starts removed, failure flag forwarded and unexpected source rejected. CocoaPods, compilation and runtime unverified. |

The targeted `npx expo install` updated only the nine flagged direct ranges for Expo, UI, Asset, Constants, Glass Effect, Linking, Router, Splash Screen and SQLite. npm also refreshed their transitive lockfile resolutions. Expo is 57.0.34, Audio 57.0.5, FileSystem 57.0.7 and SQLite 57.0.7. npm audit reported 15 findings, nine moderate, five high and one critical including the Windows [cross-spawn advisory](https://github.com/advisories/GHSA-ghv9-86vm-4v8m). Review separately before distribution. No forced fixes or script approvals. npm reported a blocked unrs-resolver postinstall. Node module-type and Metro color-variable warnings remained nonfatal.

Repeat the browser checks with a new output directory and Playwright available to Node outside the app. Set `EDGE` to an installed Edge executable or use Playwright’s configured Chromium. The test server binds only to loopback and supplies SQLite’s isolation headers.

The [audio UI suite](../tests/ui/audio.cjs) creates a disposable copy, links installed dependencies and uses a distinct Metro cache for that copy. It substitutes a [simulated recorder, file store, confirmation sheet and player](../tests/ui/audio-fixture.jsx). It exercises the app controller, navigation, writing, SQLite and playback controls together. At both sizes, after three simulated starts and confirmed deletion of the second segment, a reload retained two recording rows and the exact notes. The reloaded recorder stayed idle, including after canceled permission and preparation callbacks. The initial test expected the old in-memory counter to persist through reload. The corrected test checks three starts before reload and zero afterward.

```powershell
npx expo export --platform all --output-dir .expo/local-mvp-check
node tests/ui/sunday.cjs .expo/local-mvp-check
node tests/ui/audio.cjs
```

## Installed-device rehearsal

Both device columns are **unverified** for all applicable [15 checklist items](MILESTONE_5B1_REVIEW.md#exact-physical-device-checklist--outstanding). The Windows host had no connected test phone, adb, Xcode or installed test binaries. The app has no configured iOS bundle ID, Android package ID or EAS build profile. Signing and provisioning were not established. No credentials were requested, and no project upload, build service, charge or distribution was authorized or performed.

| Evidence to record separately | iPhone | Android phone |
| --- | --- | --- |
| Device, OS, signed build identity, offline cold start and upgrade | Unverified | Unverified |
| 75-minute take, battery, size, intelligibility, continuity, lock and other app | Unverified | Unverified |
| Stop, offline restart, correct record, seek, rewind, deletion and preservation | Unverified | Unverified |
| Denial, revocation, calls, headset, Bluetooth, storage, missing file and force close | Unverified | Unverified |
| Maximum text, keyboard, focus, announcements, reduced motion | VoiceOver unverified | TalkBack unverified |
| Platform-specific checks | Source guard and interruption behavior unverified on hardware | Foreground notification, denial and system Stop unverified |

1. Obtain approved identities and signing for self-contained, freshly rebuilt test apps. Preserve a separate upgrade installation with the same identity and seeded synthetic v4 records. On iOS verify the [guard](../plugins/with-explicit-recording.js) ran at pod installation and ExpoAudio compiled from the guarded sources. Use [Expo’s source-build configuration](https://docs.expo.dev/guides/prebuilt-expo-modules/) and inspect the build log. Reinstall pods after restoring npm dependencies. A JavaScript update or Expo Go cannot provide this assurance. On Android verify the recording notification before the long test. Use a separate run for denied notification permission.
2. Use a quiet consented setting. Play the local reference from a second device at a normal speaking level and a representative seat distance. Never use private worship, a real service or fellowship conversation. The generated file is `.expo/sunday-trial/speech-75-minutes.wav`. Regenerate on Windows with `./tests/device/make-speech.ps1 -OutputFile <new-wav-path>`. The generator never opens the microphone. The checked source was 72,000,000 mono 16-bit PCM frames at 16 kHz, exactly 4,500 seconds. All 300 slots contained signal. Each 15-second slot starts with spoken minute and second markers, followed by sample speech and up to 4.78 seconds of intentional padding. Samples checked at 0:00, 37:30, 38:00 and 74:45 were intelligible in the **source**.
3. For each phone, disable networking before cold launch. Record device, build, free bytes, battery and route. Start capture just before the source and note the offset using an independent clock. Keep one continuous segment. Type synthetic notes around minutes 2, 9, 29, 39, 57 and 73, including editing earlier text. Lock from 10:00 to 27:00 and switch to another app from 42:00 to 54:00. Check the system indicator, elapsed time, keyboard and Stop on return. Do not change routes or trigger calls during this uninterrupted run.
4. After the full track, tap Stop. Verify system microphone release, outcome and saved visit. Restart offline, locate the correct segment in Church Journal and check actual bytes, decoded duration versus the independent clock, battery/temperature and exact writing. The nominal 64 kbit/s estimate of 36 MB before overhead is not a size guarantee. Listen at the start, middle, end and on both sides of every lock, app switch and editing transition. Compare timestamps and pauses with the source. Seek to 38:00 plus the offset, listen for the blue bicycle line and replay ten seconds. Note gaps, clipping, missing words or unexpected silence with times. Fail the trial on unintended capture, unintelligible speech, unexplained gaps, lost data or an unresolved stop.
5. Run all other checklist cases in separate sessions. Include an incoming call while JS is suspended, explicit Stop during preparation, two sessions, denial then grant without Start, Bluetooth changes, low space on disposable hardware, Android notification Stop, cold recovery, corrupt files, individual deletion and preservation. With VoiceOver and TalkBack, test accessible time adjustment, silent ticks, single outcome announcements, maximum text with the keyboard up and returning to the owner. Inspect offline behavior and test traffic without collecting private content. Record only consented synthetic evidence. Repeat after fixes on the affected build.

The local [reference generator](../tests/device/make-speech.ps1) uses the installed Windows voice. The original WAV SHA-256 is `8ff11767b969a894b89e8b3a715a64fae66edb433a6b71e864c2e4c81885962b`. A different voice or system may produce different bytes.

**Release decision.** The next step is a supervised technical rehearsal. A real sermon and participant reliance remain on hold pending device evidence. Comfort, repeat use and returning voluntarily require separate participant evidence.
