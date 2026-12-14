# Milestone 5B-1 — local sermon audio review

**December 14 follow-up.** This is the historical October baseline. See the [current local MVP review and rehearsal procedure](LOCAL_MVP_REVIEW.md) for changes to access recovery, stopping, iOS build safeguards, Android notification permission, storage thresholds, playback and validation. The 15 physical checks below are still required on each applicable platform. No device result has been recorded.

Review date: October 11, 2026. Implementation is ready for physical-device testing, not certified for an actual sermon yet. No native device, microphone recording, sustained capture, playback, screen-lock recording or interruption test has been performed in this environment. No commit, push, deployment, EAS build, paid action or credential provisioning was performed. Milestone 5B-2 and 5C are not implemented.

## Scope and dependencies

The existing Expo SDK is **57** (`expo` installed 57.0.27; React Native 0.86.3). Installed through Expo's compatible workflow:

```sh
npx expo install expo-audio expo-file-system
npx expo install expo-asset
```

- `expo-audio ~57.0.5`: native recording and playback.
- `expo-file-system ~57.0.7`: durable document paths, file availability/size, free-space checks and individual deletion. It was already transitive and is now declared directly.
- `expo-asset ~57.0.19`: required direct native peer of `expo-audio`, identified by Expo Doctor. Already transitive; now declared directly.

The lockfile adds only the audio package and these direct declarations; it does not upgrade unrelated packages. No ORM, state-management library, backend, AI, transcription, analytics, cloud storage or audio telemetry was added.

## Files created

All paths below are relative to the repository. Inventory compares against the working tree at the start of 5B-1, preserving earlier uncommitted milestone work.

| File | Purpose |
| --- | --- |
| `src/features/church/audio/audio-provider.native.tsx` | App-lifetime native recorder, permission/audio-mode adapters, events, polling, announcements. |
| `src/features/church/audio/audio-provider.tsx` | Web fallback without native capture. |
| `src/features/church/audio/recording-context.tsx` | Stable controller context and isolated status subscription. |
| `src/features/church/audio/recording-controller.ts` | Serialized recording lifecycle, recovery, playback coordination and deletion. |
| `src/features/church/audio/recording-types.ts` | Metadata and native/file ports, duration formatting, strict file-path validation. |
| `src/features/church/audio/recording-options.ts` | Shared documented speech recording format/options. |
| `src/features/church/audio/recording-files.native.ts` | Persistent document-file operations. |
| `src/features/church/audio/recording-files.ts` | Honest native-only file fallback for web. |
| `src/features/church/audio/recording-controls.tsx` | Sermon controls, permission recovery, timer and persistent indicator/Stop action. |
| `src/features/church/audio/recording-playback.native.tsx` | Accessible Play/Pause, load errors, capture exclusion and playback cleanup. |
| `src/features/church/audio/recording-playback.tsx` | Native-only playback explanation for web. |
| `src/features/church/audio/sermon-recordings.tsx` | Church Journal recording list, availability and confirmed individual deletion. |
| `src/lib/database/recording-migration.ts` | Additive schema version 5. |
| `src/lib/database/recording-repository.ts` | Recording-only SQL through the existing database queue. |
| `tests/sermon-recording.test.mjs` | Focused lifecycle, storage, migration and preservation tests. |
| `docs/MILESTONE_5B1_REVIEW.md` | This review and device checklist. |

## Files modified

| File | Change |
| --- | --- |
| `app.json` | Configured Expo Audio microphone/background-recording plugin; required Expo Asset plugin. |
| `package.json`, `package-lock.json` | Three direct Expo dependencies described above. |
| `src/app/_layout.tsx` | Mounts recorder ownership and indicator above the existing root Stack. |
| `src/features/church/church-stage-content.tsx` | Adds recording controls to Sermon while keeping the notes field independent. |
| `src/features/church/church-session-screen.tsx` | Passes session ID; Sermon heading; explicit close stops/saves owned capture before navigation. |
| `src/features/church/church-record-screen.tsx` | Displays real recordings alongside existing notes, titles and reflections. |
| `src/lib/database/schema.ts` | Advances version 4 to 5 through an ordered transaction. |
| `src/lib/database/repository.ts` | Exposes recording repository using the same database. |
| `tests/database-fixture.mjs` | Adds populated version-4 upgrade support and recording repository access. |
| `docs/PRODUCT.md` | Describes local recording, notes, navigation, playback, deletion and future boundaries. |
| `docs/ARCHITECTURE.md` | Documents lifecycle, SQLite/files, background configuration, privacy and future integration. |
| `docs/DESIGN.md` | Documents nonanimated recording state, persistent Stop and accessible feedback. |

No existing source files were deleted by this phase. `THEOLOGY.md`, SOAP Journal logic, History logic, title storage and existing Church data tables were not changed. Temporary snapshots, validation logs and bundles are inside ignored `.expo/`.

## Recording architecture and lifecycle

The native provider owns one recorder above all routes. Its lifetime is independent of the Sermon stage and notes field. Timer updates subscribe only in audio controls; typing does not recreate the recorder and native status does not drive the editor's state. All encoding happens in the native module. Notes keep the existing 500 ms SQLite autosave, background/blur saves and save-before-navigation boundary.

1. Explicit Start enters `requesting`. Check permission first; request only if it can be asked again. No launch or Church-tab prompt. Denial leaves notes usable and offers retry/check access and device Settings.
2. `preparing`: check available storage, pause existing playback, create metadata tied to this session, configure native audio, prepare a unique document file and persist its relative path before recording starts.
3. `recording`: native capture, clear text state and readable timer. Record last known duration roughly every 30 seconds while JS runs. Check free space at those checkpoints. A 10 MiB guard is a conservative stop/start threshold, not a guarantee of room for 75 minutes.
4. `stopping`: ignore duplicate starts/stops, capture duration before native Stop resets it, await stop/finalization status, confirm native capture stopped, inspect the file, then save metadata. A missing completion event after 2.5 seconds is treated conservatively as unconfirmed finalization.
5. `saved`: only a nonempty file with no observed finalization error gets Recording saved. Metadata-write failure retains the same pending result for retry rather than stopping again or creating another file.
6. `interrupted`/`error`: retain notes and any existing file. Failed/unknown native stop retains ownership and a Retry Stop / Save action. Native errors arriving while an operation is running are retained for handling when it finishes. Multiple sequential recordings are separate ordered rows/files.

Stage changes, ordinary Leave and bottom-tab navigation do not stop capture. A visible control above the root navigator keeps state/Stop available across screens and above the keyboard. Explicit Save and close Church Mode (or Save Changes while editing its session) flushes notes and stops/saves that session's recording before returning. Another session cannot start recording until the current capture has stopped. Existing tab routes, active-tab behavior and numeric session parameters are preserved; `/practice` remains the intentionally focused route.

Playback is secondary to the record, mutually exclusive with capture, and pauses on blur/background or before a new recording. There is no background-playback feature. A failed decoder/load shows that the retained audio could not be played and offers retry.

## Schema and persistent files

Schema **4 → 5** adds only `church_sermon_recordings` and indexes. Earlier tables are not rebuilt or rewritten.

| Field | Meaning |
| --- | --- |
| `id` | Recording identity. |
| `church_session_id` | Required foreign key to one Church session. |
| `created_at`, `stopped_at` | Start preparation and finalization/detection timestamps; stopped time nullable while active. |
| `duration_millis` | Captured/last known duration, never a completion score. |
| `relative_file_path` | Unique app-relative file identifier; nullable before preparation or after deletion. |
| `mime_type` | `audio/mp4`. |
| `file_size_bytes` | Actual file size when available. |
| `status` | Internal preparing, recording, saved, interrupted, unavailable, deleting or deleted state. |
| `interruption_details` | Non-private reason code; no notes/audio contents. |

A partial unique index allows one preparing/recording row globally. Session/created-at/ID ordering preserves separate recordings. All SQL stays in the repository and uses the existing serialized connection.

Expo Audio defaults to cache; this implementation explicitly uses `directory: 'document'`. Android creates `Audio/recording-UUID.m4a`; iOS creates `ExpoAudio/recording-UUID.m4a`. Store only that relative path, resolving `Paths.document` at runtime so sandbox root changes do not invalidate saved paths. Strict validation rejects traversal, absolute paths, other extensions and unrelated documents. Audio is never stored as a SQLite blob or loaded wholesale into JavaScript.

Confirmed Delete Recording persists deletion intent, removes only that file, then hides a deleted metadata tombstone and clears its path/size. Notes, titles, check-ins and the session are unchanged. Restart retries a previously confirmed interrupted deletion, including when the file is already absent. Active recording cannot be deleted. No automatic or bulk deletion is implemented.

## Format and storage estimate

- MPEG-4/M4A container, AAC encoder, mono, 44.1 kHz, target **64 kbit/s**; iOS high encoding quality; metering disabled.
- Estimated 30 minutes: **14.4 MB**; 60 minutes: **28.8 MB / 27.5 MiB**; 75 minutes: **36 MB**, plus container overhead. Actual bitrate and size depend on the native encoder/device; inspect real files during testing.
- M4A/AAC is intended for speech and future transcription compatibility, but no provider integration or limit is assumed. A compressed one-hour file can still exceed a provider's upload limit. 5B-2 must check the chosen service's then-current format, byte, duration and request limits and deliberately handle long audio. Compression/chunking, uploads and summaries are not implemented here.

## Background configuration and build requirements

The Expo Audio config plugin enables background recording and supplies the requested microphone explanation. Configuration introspection verified:

- iOS `NSMicrophoneUsageDescription` and `UIBackgroundModes: [audio]`.
- Android `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MICROPHONE`, `POST_NOTIFICATIONS` and a non-exported `AudioRecordingService` with microphone foreground-service type.
- Runtime audio mode enables recording/background recording, silent-mode audio and `doNotMix`; background playback is false.

The Android service's platform recording notification is part of sustained capture, not an engagement/push notification feature. No notification library or app notification permission prompt was added. Inspect notification behavior on target Android versions, including denied notification permission. Stopping from a native notification is conservatively recorded as a stop outside the app; retained audio remains available.

**Expo Go:** SDK 57 includes the native audio module, so foreground permission/capture/playback can be explored there if supported by the installed Expo Go version. The app requests background mode; Expo Go behavior and permission wording depend on its host binary. Expo Go is not evidence that this project's native background configuration works.

**Installed native build required:** verify project-specific permissions, Android foreground service, lock/background behavior and sustained capture in a freshly rebuilt app. This Windows environment has no available `adb`, connected native test device or iOS toolchain. All-platform export compiled JavaScript/Hermes bundles; it did not compile/sign/install a native app.

Before a separate build task, select stable Android package/iOS bundle identifiers and configure the appropriate native/EAS development profile. `expo-dev-client` can be installed through `npx expo install expo-dev-client` for development-client tooling if desired; it was not added to this phase. A local Android build requires the Android toolchain. An EAS build requires an Expo account and may incur charges depending on account/usage. EAS installation on a physical iPhone requires the applicable Apple signing/provisioning and paid Apple Developer membership; a Mac/Xcode local-development path can use personal signing with its limitations. Simulator builds do not establish physical microphone/background behavior. No credentials or paid build were initiated.

## Interruptions and privacy limits

- Incoming calls, loss of microphone access, media-service reset and observed unexpected stops result in conservative interrupted/error handling. This is tested with mocks; exact OS behavior is not yet measured.
- Native code can pause/resume during an interruption while JS is suspended. Not every gap necessarily reaches the app. No promise is made to detect all silent gaps or preserve a complete sermon through every interruption.
- On reload/restart, nonfinalized rows become interrupted if a nonempty file exists, otherwise unavailable. The path and last persisted duration are retained; a file may be partial/unplayable because its M4A container was not finalized. This does not resume native capture or repair damaged audio. The recorded stop timestamp may be the time interruption was discovered.
- Force closing, OS termination, low storage and uninstalling the app can lose audio or pending note writes. A crash in the brief prepare/path-commit interval could leave an empty, unindexed native file; no capture starts before the path commit. Orphan scanning and audio repair are out of scope.
- SQLite and document audio rely on OS/device protections. They do not provide independent application-level encryption. No cloud-backup code is added, but OS backup policy may include local files; uninstall/backup/restore and privacy architecture need deliberate production review. Deletion here removes the app's file, not copies retained by an OS backup.
- Microphone permission occurs only after explicit Start. The on-screen explanation includes local storage and future explicit processing/sharing language; no such processing or sharing feature exists now. A short reminder covers church policy, permission and applicable law without claiming to give legal advice. Notes and audio contents are not logged or transmitted.

## Automated and browser validation

| Check | Result |
| --- | --- |
| `npx expo lint` | Pass, no warnings/errors after fixes. |
| `npx tsc --noEmit` | Pass. |
| `npm test` | **65/65 pass**: 43 existing tests plus 22 recording tests. Native APIs/files mocked; database/schema/queries use real file-backed SQLite. |
| `npx expo-doctor` | **21/21 pass** after adding required direct `expo-asset` peer. |
| `npx expo export --platform all` | iOS, Android and web bundle/export pass; not a native binary build. |
| `npx expo config --type introspect --json` | Background mode, permission description and Android service/permission declarations verified without creating native project directories. |
| Migration | Populated version-4 database upgraded and reopened; every prior table compared unchanged. Interrupted migration rolls back and retries. Foreign-key checks pass. Existing version-1/2/3 upgrade tests still pass. |
| Browser smoke test | New Church session → Sermon → long synthetic notes → switch to Journal → return/reload → exact notes restored → Save and close → Church Journal record. Five tabs remain present with Church selected. No captured browser warnings/errors. Web correctly offers notes without fake capture. |

Recording tests cover permission granted/denied/retry; double Start/Stop; session ownership; note-buffer saves during mocked capture; finalized metadata/reopen; missing/empty files; interruption/reset/native errors during Start; unconfirmed Stop; database-save retry; sequential files; restart recovery; playback exclusion; low storage; safe deletion/retry; strict file paths; and preservation of prior SQLite data. Tests cannot prove device recording or simultaneous native keyboard behavior.

Known tooling output: Node reports the existing module-type warning while running TypeScript tests; Metro reports the existing NO_COLOR/FORCE_COLOR warning. The install reports 29 dependency audit findings (11 moderate, 18 high) and the existing blocked `unrs-resolver` install script. No unrelated dependency versions were changed or forced audit fixes applied. These are not evidence of a native recording test.

## Exact physical-device checklist — outstanding

Use synthetic sermon/notes content and a quiet, consented test setting. Run separately on an Android phone and iPhone using a fresh configured native build. Record OS/device/build, actual file size, elapsed time and result for each item. Keep personal reflections out of diagnostic logs.

1. **Upgrade:** install over the same app identity/sandbox containing version-4 Church sessions, notes, custom supports, titles, SOAP entries, Practice History, response revisions and follow-ups. Do not uninstall. Confirm records/creation dates/text survive and Church titles remain editable. Expo Go data does not automatically migrate into a separately installed app's sandbox.
2. **Permission.** Launch and open Church and Sermon without a prompt. Read the reminder, choose Start Recording and deny. Write and save. Grant on Retry microphone access and verify silence until a separate Start Recording. Repeat with permanent denial, a Settings grant and Check microphone access. Confirm no capture or metadata row on leaving Settings, resuming or checking access. Separately deny the Android recording notification, confirm no capture and retain notes. Allow it in Settings for the next explicit Start.
3. **Basic capture:** start a 1–2 minute synthetic recording, verify visible state/time, rapidly tap Start/Stop, and confirm one file per start. Stop, see Recording saved, reopen Church Journal and play/pause. Listen to the beginning and end; confirm actual codec/rate/channels and duration/file size where device tools permit.
4. **Simultaneous writing:** record while typing long notes, editing earlier lines, scrolling, dismissing/reopening the keyboard and switching stages/tabs. Confirm uninterrupted capture, stable text focus and exact notes after reopening. Recording/Stop must remain visible above the keyboard. Return to the correct selected Church tab without repeated Back steps.
5. **Separate sessions:** start capture in session A, leave and create/open B. Confirm B cannot start another recorder or acquire A's audio. Stop from the persistent control, then record B. Verify correct session links, ordered separate files and no overwritten notes/audio.
6. **Explicit close.** Use Stop, save and close from an intermediate stage. Verify audio and writing, Church Journal and Open saved record. Retry during permission and preparation, including a late grant. Force a writing failure in a test build. Confirm microphone Stop is attempted, unsaved text remains and navigation waits. Verify separate writing and audio retries, direct Stop and go to Fellowship, explicit keep-recording choices, Decompress, Leave and returning to the owner. Reopen and edit with Save Changes without resetting dates or losing title edits.
7. **Sustained recording:** perform a full **75-minute** capture, with notes throughout. Measure actual duration/size, battery/temperature behavior and audio continuity at the beginning, middle and end. A short successful test does not pass this item.
8. **Screen lock/background:** during a long recording lock/unlock for at least 15 minutes; separately switch to another app for at least 10 minutes. Confirm native indicator/service, increasing time on return, notes retained, and continuous playable audio across transitions. Check Android system recording notification and its Stop action, including notification-permission-denied behavior.
9. **Interruptions:** in separate test recordings exercise incoming/answered calls, another app requesting microphone/audio focus, Bluetooth/headphone route changes and background/foreground transitions. Verify accurate state and retained partial files/notes; inspect audio for gaps even when native capture appears to resume. Start another segment only after safe stop.
10. **Permission/storage changes.** Revoke permission between sessions and during a synthetic take. On a disposable test device, check low headroom below 50 MiB, critical storage at or below 10 MiB and unreadable capacity. Check that Stop and metadata retries are distinct and that notes and older recordings survive. Avoid deliberately filling a personal phone.
11. **Restart:** after a normal saved recording, restart JS and close/reopen the app; confirm metadata, file, playback and notes. Separately reload/force-close during a synthetic recording. Confirm interrupted/unavailable wording, retained file when possible and safe new capture; do not expect guaranteed recovery or a complete file.
12. **Missing/corrupt file:** in a disposable test installation, make one synthetic file unavailable or unplayable using native development tools. Confirm clear availability/load-error text, no false completed-audio claim and intact notes. Retrying playback must not start a microphone recording.
13. **Deletion:** play then pause a saved test recording. Choose Delete Recording, cancel and verify it remains. Confirm deletion on a second attempt; restart and verify that only that recording disappears while notes, title, session and other recordings remain. Exercise an interrupted deletion on a disposable installation and confirm retry/restart consistency.
14. **Accessibility:** VoiceOver and TalkBack announce start/stop outcomes without reading each timer tick; labels, reading order, focus and controls remain understandable. Test maximum system text, small-screen portrait, safe areas, open keyboard and reduced motion. No pulsing/flashing is used. Confirm the persistent banner does not make writing/navigation inaccessible.
15. **Privacy/offline:** with networking unavailable after loading the development bundle (or in an installed self-contained test build), record/save/reopen/play successfully. Inspect test traffic to confirm no audio or notes leave the app. Respect recording policies and consent throughout.

Until those tests pass, sustained/background sermon recording remains **unverified**. Do not depend on this build as the sole recording of an important sermon.

## Future 5B-2 integration requirements — not implemented

Resolve the saved relative file through the existing recording service and link any processing result to the recording/session ID. Do not duplicate or reinterpret personal notes. Handle unavailable/interrupted audio explicitly, preserve sequential segment order, and check real file sizes against the chosen service's current limits. Any upload needs explicit consent and a reviewed privacy/security design; credentials must never ship in client code. Plan processing and failure/retry behavior for long audio before choosing a chunking approach. Future Church Journal order remains transcript, source-grounded summary, personal sermon notes, then personal reflections; display only real content. Do not silently delete source audio after processing.

## Documentation consulted

- [Expo SDK 57 index](https://docs.expo.dev/versions/v57.0.0/) and [Expo documentation index](https://docs.expo.dev/llms.txt).
- [Expo Audio, SDK 57](https://docs.expo.dev/versions/v57.0.0/sdk/audio/): recording options, permissions, lifecycle, playback and background plugin configuration.
- [Expo FileSystem, SDK 57](https://docs.expo.dev/versions/v57.0.0/sdk/filesystem/): persistent document paths and file operations.
- [Expo SQLite, SDK 57](https://docs.expo.dev/versions/v57.0.0/sdk/sqlite/): existing persistence conventions.
- [Development builds](https://docs.expo.dev/develop/development-builds/introduction/): native configuration, rebuilds and platform/toolchain requirements.
- [React Native 0.86 AppState](https://reactnative.dev/docs/0.86/appstate), [Alert](https://reactnative.dev/docs/0.86/alert), and [Linking](https://reactnative.dev/docs/0.86/linking).

Installed SDK source was also checked for native filenames, duration reset behavior and completion/error events. It was not modified. React and full-flow verification skill checklists were applied within this local/native scope; no external service was contacted with user content.
