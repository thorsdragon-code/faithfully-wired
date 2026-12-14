# Faithfully Wired — Technical Architecture

## Purpose

This document defines the technical architecture for Faithfully Wired.

The architecture should remain simple enough for a solo founder to understand, maintain, and extend with Codex assistance.

Primary engineering principle:

> Prefer the simplest architecture that can safely support the product.

Do not introduce infrastructure merely because it may be useful someday.

---

# Approved Technology Stack

## Mobile Application

Use:

- React Native
- Expo
- TypeScript
- Expo Router

The application should remain compatible with both iOS and Android from one codebase.

Web support may remain functional where Expo provides it naturally, but web optimization is not an MVP priority.

---

## Package Manager

Use npm unless explicitly changed later.

Do not introduce:

- Yarn
- pnpm
- Bun

without approval.

Keep dependency-management conventions consistent across the repository.

---

# Current Development Phase

The first development phase is a local-only MVP.

During this phase:

Do not implement:

- Supabase
- authentication
- cloud synchronization
- subscriptions
- RevenueCat
- OpenAI
- analytics platforms
- push notifications
- remote APIs

The purpose of the local MVP is to validate the core user experience before adding infrastructure.

---

# Planned Backend

When backend functionality is approved, use:

- Supabase
- PostgreSQL
- Supabase Authentication
- Supabase Row Level Security
- Supabase Edge Functions where server-side execution is needed

Do not introduce a separate custom backend unless a demonstrated requirement cannot reasonably be handled by Supabase.

---

# Planned AI Architecture

The local MVP permits on-device speech recognition for Church recordings and deterministic transcript excerpt selection. It has no generative model service. The following server-side plan is outside the local MVP.

If approved later, use the OpenAI API from trusted server-side infrastructure.

Expected flow:

Mobile Application
→ Supabase Edge Function
→ OpenAI API

Never call OpenAI directly from the mobile client using a secret API key.

Never embed secret credentials inside:

- source code
- app configuration committed to Git
- Expo public environment variables
- client bundles

---

# Planned Subscription Architecture

Subscriptions are not part of the initial MVP.

When approved later, use RevenueCat for:

- Apple App Store subscriptions
- Google Play subscriptions
- entitlement management

Do not build custom receipt-validation infrastructure unless a specific requirement makes it necessary.

---

# Source Structure

Prefer a structure similar to:

src/
  app/
  components/
  features/
  hooks/
  lib/
  theme/
  types/
  utils/

The exact structure may evolve as the app grows, but responsibilities should remain clearly separated.

---

# src/app

`src/app` contains Expo Router routes and navigation layouts.

Route files should remain lightweight.

Avoid placing substantial business logic directly inside route files.

Route files should primarily:

- compose screens
- retrieve required state
- connect navigation
- pass data to feature components

---

# src/components

Contains reusable presentation components used across multiple features.

Examples may include:

- Screen
- PrimaryButton
- SecondaryButton
- ScriptureBlock
- SectionHeader
- EmptyState
- FormField

Do not place feature-specific components here merely to make them globally accessible.

A component should generally move here only when reuse is real.

---

# src/features

Feature-specific logic and components should live near each other.

Possible future structure:

src/features/capacity/
src/features/practice/
src/features/journal/
src/features/returns/
src/features/church/

Each feature may contain its own:

- components
- hooks
- types
- helpers
- state logic

Do not create deeply nested architecture unless complexity actually requires it.

---

# src/theme

All shared visual tokens should live here.

Centralize:

- colors
- spacing
- typography
- border radii
- shadows
- touch target sizes

Do not hard-code the same visual values repeatedly throughout components.

---

# src/lib

Use for application-wide integrations or foundational services.

Future examples:

- Supabase client
- storage abstraction
- API client
- logging
- RevenueCat integration

Do not use `lib` as a miscellaneous dumping ground.

---

# src/types

Use for types that are shared broadly across multiple parts of the application.

Feature-specific types should remain inside their feature directories where practical.

Avoid creating duplicate competing types for the same domain concept.

---

# src/utils

Use only for small, stateless, broadly reusable helper functions.

Do not place business logic here merely because it is difficult to categorize.

---

# State Management

Use the simplest state-management option appropriate to the requirement.

Prefer initially:

- React component state
- Context where truly useful
- focused custom hooks

Do not introduce Redux, MobX, Zustand, or another global state-management library without a demonstrated need and explicit approval.

Persistent local state may use an Expo-compatible storage solution when required.

Do not persist sensitive content casually.

---

# Local MVP Data

The local MVP may use:

- in-memory state
- local fixture data
- safe device-local persistence where necessary

Placeholder content is acceptable during early development.

The local MVP should not require a network connection for its core demonstration flow.

## Today's Practice and local History (Milestone 3)

- The root stack contains `(tabs)` and the focused `/practice` experience. Journal, Church, and History each have a nested Stack inside Tabs, keeping the single primary tab bar visible on their lists, records, and editors. Route groups do not change existing URLs or numeric route parameters. Initial routes anchor direct links to the corresponding list/landing screen; Back and explicit save destinations stay within that tab.
- Home creates a SQLite session after the explicit Begin action and passes only its validated numeric `sessionId` in route parameters. If a non-completed session exists, an accessible screen offers Resume previous practice or Start new practice. Older sessions are kept. No reflection or prayer text enters route parameters, logs, or network requests.
- `src/features/practice` owns content and the open editor's React state. `use-practice-session.ts` debounces response writes by 500 ms, saves on blur and app backgrounding, and awaits saves before step changes, leaving (including navigation Back), and finishing. A failed navigation save leaves the editor and its text available for retry. Abrupt process termination can still interrupt a pending write; this is not a guarantee against every last-keystroke loss.
- `src/features/history` reads persisted sessions on focus and uses a virtualized list. Completion summaries show only non-empty responses verbatim in practice order. Saved reflection detail uses stored prompt/step snapshots rather than depending on the current practice content.
- Step data distinguishes Scripture, explanatory context, reflection prompts, and prayer prompts. User responses are separate state keyed by step ID.
- `scripture.ts` provides the public-domain World English Bible text of Matthew 11:28–30 through `getScripturePassage`, with publisher and licensing URLs. UI components receive passage data so the fixture lookup can later be replaced by an approved Scripture provider.
- Each step resets the scroll position and places accessibility focus on its heading. Practice uses the shared screen's keyboard avoidance and full safe-area insets; the tab screens retain their existing layout.

### SQLite and migrations

- Expo SDK 58 uses `expo-sqlite` 58.0.19, installed with `npx expo install expo-sqlite`. It is available in Expo Go. There is no ORM or global state library.
- `src/lib/database/database.ts` lazily opens `faithfully-wired.db` and runs `schema.ts`. `PRAGMA user_version` is currently **5**. Future versions add ordered, transactional migrations; do not recreate the database to migrate it. A newer unknown schema is refused without deleting data.
- Foreign keys, WAL, and a busy timeout are enabled. All repository reads and writes share one serial queue: Expo's non-exclusive async transactions must not accidentally include unrelated queries. User text is always bound as SQL parameters. Raw SQL stays inside `src/lib/database`.
- `practice_sessions`: ID, started/updated/completed timestamps, capacity, Scripture reference, translation, content ID, internal status, stable current step ID, and optional internal completion reason (`chosen` or `final`). Both completion reasons produce the same visible saved-practice treatment. `active` and `unfinished` are both resumable; History uses Continue rather than exposing status terminology.
- `practice_responses`: session/step IDs, step kind and label, prompt snapshot, ordering, original text, and timestamps. During an open practice this text is an editable draft; completion freezes it as the original. Late autosaves cannot alter a completed original.
- `response_revisions`: response ID, text, and creation timestamp. Only deliberate Save changes appends a revision; identical saves are no-ops. Detail displays the latest revision and offers View original response. All previous revisions remain stored, without a version-control UI.
- Milestone 3 introduced one optional editable follow-up per completed session. Milestone 4 migrates those notes to the shared, multiple-follow-up model described below, retaining their text and timestamps.
- No deletion API or UI is implemented in this milestone.

### Stable content

`practice-catalog.ts` resolves the explicit `matthew-11-28-30-web-v1` identifier. Keep that version's steps, prompts, and passage available when introducing future content versions. Never repoint an old identifier to incompatible content. Unknown content or step IDs cannot silently resume a different practice; the saved data remains intact. Scripture remains separate from context, prompts, and response records.

### Local verification

`npm test` uses Node's built-in test runner and file-backed SQLite (Node 24+); no test framework is installed. The repository accepts the small `LocalDatabase` interface so tests exercise the real schema, transactions, and queries, including a closed/reopened database. Explicit `.ts` imports in this pure boundary allow Node to run TypeScript directly; Metro handles them normally.

The web preview requires WASM support and COOP/COEP headers for [Expo SQLite on web](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/). `metro.config.js` configures these for development. Any future web host would need equivalent headers. SQLite is dynamically imported at first use, which also avoids a development worker-bundling failure with an eager import. Web storage is browser-specific and requires separate validation.

The tab screen layout keeps inactive web tab content mounted but hidden, preventing keyboard focus from reaching covered controls. Native tab rendering is unchanged. The root layout supplies a static web document title for accessibility; it contains no private session data.

## Journal and Practice integration (Milestone 4)

### Routes and editing

- The Journal tab loads a virtualized list on focus. New Journal Entry creates a SOAP record directly and opens `/journal-entry?entryId=…`. The `newEntry=1` parameter only selects the initial editor's button wording; it is not a persisted draft/completion state. Reopening from the list uses the same route without that flag. The writing-choice route is removed. Routes remain lightweight and never carry private writing in their parameters. Feature UI and editor state live in `src/features/journal`.
- Lists query only ID, creation date, and title. Ordering is `created_at DESC, id DESC`, so later edits preserve an entry's chronological position. All rows have the same treatment; tapping the tab itself never opens an entry.
- New manual entries are SOAP-only. Manual writing updates directly, preserving `createdAt` and updating `updatedAt`. SOAP retains four distinct optional fields and the last displayed section. Its Scripture field is user-generated content with ordinary writing-field styling, not the app's Scripture block. There is no entry completion state; any entry can be revisited and expanded later.
- `use-local-writing.ts` owns each open field's React state, a 500 ms debounce, and a small serial writing buffer. It flushes on blur and unmount. A screen-local `WritingBoundary` registers open editors, flushes on app backgrounding, and waits for all saves before Back/Leave. The tab navigator registers only focused boundaries' save callbacks and waits for them before switching tabs, suppressing repeated navigation requests during a save. It stores no writing. The buffer drains changes entered while a write is running. Save buttons use the same writes. Failures keep writing visible for retry; no Save/discard dialog or global content store is introduced. Sudden termination can still lose the last pending write.
- Journal and Church records share an explicit Edit Title / Save Title control with a visible, accessible confirmation. Title-only repository writes cannot overwrite content, and content autosaves cannot overwrite titles. A blank title stores null; headings fall back to the date, Scripture reference, or Church Session as appropriate. Practice Scripture metadata remains canonical. Record editors reload from SQLite on focus so changes made through another tab appear when returning.
- SOAP navigation flushes writing before switching sections. The screen resets scroll/focus for the next section. A new entry's Prayer action is Save & Return to Journal; reopened entries offer Save Changes on every section. Both wait for registered editors to save (and practice revisions to commit when applicable), then dismiss to Journal, whose focus reload refreshes the list. Failed saves keep the editor open for retry. Keyboard avoidance follows the existing iOS padding / Android resize pattern; fields and controls support dynamic text, scrolling, explicit labels, and existing touch-target tokens.
- The SOAP-only revision required no schema migration: version 2's existing freeform column/format remain supported for legacy data. Existing freeform entries stay readable/editable as stored, with their titles, dates and follow-ups intact. Creation always inserts SOAP, and the conversion API and UI have been removed. No freeform writing is copied into a SOAP field or reinterpreted as Scripture. Practice-derived entries retain their canonical practice links and response revision behavior.

### Schema version 2

- `journal_entries`: ID, created/updated timestamps, nullable title, source (`manual`/`practice`), format (`freeform`/`soap`/`practice`), a unique nullable practice-session foreign key, freeform text, separate Scripture/Observation/Application/Prayer text, and current SOAP section. Checks prevent practice-derived entries from holding a second copy of response text. Their private writing is read from the linked practice responses.
- `follow_up_reflections`: ID, journal-entry foreign key, text, created/updated timestamps. One entry can have multiple notes, displayed in creation order below the main writing. Both History and Journal use the same repository and component. Editing a follow-up changes neither the main journal content nor the practice session/response records.
- `practice_responses.pending_text`: a nullable autosaved editing buffer on the canonical response record. Journal and History both use it to protect edits during typing and tab navigation without appending a revision at every pause. Reads prefer pending text, then the latest revision, then the original. History can show the original even while an edit is pending. Close edit retains the autosaved text. Deliberate Save / Save changes uses the existing revision mechanism and clears the buffer transactionally; identical saves create no revision. The completed original and previous revisions remain untouched.
- The migration backfills one linked Journal record for every existing completed practice, using its original start date, completion timestamp, and Scripture reference as the default title. Unfinished sessions are excluded. It copies old follow-ups with their exact text and timestamps into the shared table and checks that every old note was copied before removing the superseded table, all inside the migration transaction. Practice sessions and existing revisions are not rebuilt or rewritten.
- `ensurePracticeJournal` runs in the same transaction as practice completion. A unique session link and conflict no-op make repeated completion safe, including after a Journal title was changed or removed. Both completion reasons have identical integration. Ordinary Leave remains History/resume data only.
- `journal-repository.ts` and the existing practice repository share the same connection and serial database queue. There is no new dependency, ORM, storage system, backend, or content provider.

### Verification and privacy

The existing Node test runner exercises a frozen Milestone 3 schema with populated sessions, responses, revisions, and follow-ups before upgrading. Tests cover rollback/retry, closed/reopened files, existing version-2 freeform preservation without reinterpretation, SOAP-only creation, optional/partially written sections, ordering, optional titles, idempotent completion, canonical response editing, multiple follow-ups, and save-buffer ordering/retry. Use synthetic writing for browser/device checks; never log real journal content.

Journal inherits the privacy limitations below. Local SQLite is not independent application-level encryption, and no cloud backup or transmission code is added. Native keyboard, VoiceOver/TalkBack, large-text, and OS interruption behavior still require physical-device review.

---

## Church Mode and Church Journal (Milestone 5A)

- The Church tab opens the landing screen. `/church-session?sessionId=…`, `/church-journal` (optional `savedSessionId`), and `/church-record?sessionId=…` are lightweight stack routes. Route parameters contain validated IDs and optional editing context, never notes. Church Journal does not insert into `journal_entries` or change Practice History.
- `src/features/church` owns six-stage UI, check-in choices, support selection, the shared Arrive/Decompress breathing guide, and record views. It reuses the existing Screen, ReflectionField, ActionButton, heading focus, and Journal's screen-local WritingBoundary/use-local-writing/serial buffer. No new state library or separate saving system is introduced.
- Autosave debounces by 500 ms, flushes on blur/background/unmount, and awaits saves before navigation, stage changes, and explicit close/save. Leave keeps `active` status. Save and close ends from any stage; Save Changes returns to the updated record and preserves existing start/end dates. An ended session can be edited without being reactivated. Failure keeps entered writing available for retry. The existing abrupt-process-termination limitation remains.

### Additive schema version 3

`church-migration.ts` runs inside the existing ordered migration transaction. It adds three tables and indexes without altering any Milestone 3/4 table or data:

- `church_sessions`: ID; started/updated/nullable ended timestamps; internal `active`/`ended` status; current stage; optional sleep, fellowship capacity, and post-service state in separate constrained columns; preparation, sermon, fellowship, decompression reflection, and personal decompression-support text in separate fields. There are no scores or per-stage completion flags.
- `church_support_preferences`: reusable user-defined support IDs, labels and creation timestamps. Built-in examples remain static suggestions. No supports are automatically selected for a future session, and no preference algorithm is present.
- `church_session_supports`: session ID, stable support key, exact label snapshot, and display order. This deliberately does not join historical labels to mutable preferences. Saving a selection transactionally replaces only that session's snapshot rows. Deselecting never removes a reusable preference or changes another session.

`church-repository.ts` uses the shared serialized database queue. One parameterized INSERT creates a visit at Prepare or Sermon. Resume reads the most recently updated active row. A separate ID lookup identifies a different recording owner without reading notes. The journal query orders by start date and ID descending and counts visible recording metadata using the session index. It never opens files. A validated just-saved ID can move one ended row above the others without inserting a second entry. Content writes preserve status and creation and end dates.

### Breathing lifecycle

`breathing-cycle.ts` supplies a small cancellable four-second inhale/six-second exhale rhythm. `breathing-guide.tsx` uses React Native Animated timing with a native driver on iOS/Android, gentle scale changes and no interaction handle. Text cues use the same rhythm; reduced motion disables the visual. Motion is disabled until the device preference has been read, and live preference changes are respected. Pause cancels the cycle; Restart begins a fresh inhale. Cleanup cancels both scheduled cues and the current animation, including on unmount/stage change; losing focus or backgrounding pauses the guide. No sound, vibration, permission, or automatic navigation is involved.

### Additive schema version 4 — editable Church titles

The navigation/title refinement adds only nullable `church_sessions.title` with an ordered, transactional `ALTER TABLE`. Existing records receive null; their content, check-ins, timestamps, supports, and status remain unchanged. Journal reuses its existing nullable title column. Title changes update only the title and modification timestamp. Tests migrate a populated version-3 database, check every prior table, exercise rollback/retry, and reopen renamed records from disk.

### Future integration boundaries — not implemented

Milestone 5B-1 adds local recording as described below. The approved speech extension attaches the transcript and automatic excerpts to one recording and its stable Church session. Private writing stays separate.

Milestone 5C can read explicitly provided sleep/support/capacity/state fields and dates from this repository. No inference, recommendation, causality claim, analytics event, or pattern-recognition implementation exists now. Both future milestones require their own approval and privacy review.

### Verification and privacy

The frozen `tests/fixtures/milestone-4.sql` initializes a real version-2 database populated with SOAP and legacy freeform records, completed/resumable practices, originals/revisions/pending edits and follow-ups. Tests compare all earlier rows before/after migration and Church writes, verify rollback/retry, and close/reopen SQLite. Church tests cover independent check-ins, long notes, skips/back/resume, support snapshots, ordering, early close, later editing and failed-save recovery. Breathing tests verify rhythm and cancellation of late callbacks/motion.

Church data inherits the device and privacy limits below. The app does not add encryption, location, external transmission or backup code. Native keyboards, assistive technology and interruptions still need installed-device validation.

## Local sermon recording (Milestone 5B-1)

- `src/features/church/audio` owns the audio integration. The root `SermonAudioProvider` owns one `expo-audio` recorder; routes and stage editors do not own or dispose it. A small controller with injected native/file/repository ports serializes start, stop, playback setup and deletion. React Context distributes only that controller; `useSyncExternalStore` updates the recording controls/timer without rerendering the notes editor. No state-management package is added.
- Capture phases include idle, checking access, requesting permission, preparing, recording, stopping, saved, interrupted and error. Access recovery has no path to prepare or record. Only Start checks for the Android 13+ recording notification permission after microphone access. The foreground service requires this permission in the installed SDK. SQLite enforces one preparing or recording row. Each segment gets a new document path committed before capture.
- `church-exit.ts` requests `stopOwned(id)` before waiting on any writing. It awaits the independent results and rechecks ownership. Close cancels pending Start synchronously, including while waiting for permission, file preparation or a database write. Late callbacks cannot proceed to recording. During close, the editor blocks concurrent tab and Back requests. Ordinary stage, tab and Leave actions preserve capture. A live microphone, failed verification or unsaved recording metadata keeps the editor open on a requested stop. Writing retains its own retryable buffer.
- `recording-options.ts` selects AAC in an M4A/MPEG-4 container (`audio/mp4`), mono, 44.1 kHz, target 64,000 bit/s. Estimated payload: 28.8 MB (27.5 MiB) for 60 minutes, plus container overhead; 75 minutes is approximately 36 MB. Actual encoders/file sizes vary. This is not a promise that a sermon fits a future provider's request limit.
- `directory: 'document'` writes directly to persistent app documents, not Expo Audio's default cache. SQLite stores only a validated relative `Audio/recording-UUID.m4a` (Android) or `ExpoAudio/recording-UUID.m4a` (iOS). `expo-file-system` resolves `Paths.document` at runtime, checks existence/size/free space, and removes only a selected validated audio file. No binary audio is stored in SQLite or read into JS memory. `expo-asset` is a required direct peer of `expo-audio`.

### Additive schema version 5

`recording-migration.ts` creates `church_sermon_recordings` inside the existing migration transaction. Columns: ID, Church-session foreign key, created/stopped timestamps, last known duration in milliseconds, unique nullable relative file path, MIME type, nullable file size, constrained internal status and nullable interruption reason code. Status is preparing/recording/saved/interrupted/unavailable/deleting/deleted. Session/date/ID indexing preserves sequential order; a partial unique index permits only one preparing/recording row. Earlier tables and content are untouched. The repository uses the existing serialized database queue and parameter binding.

Stop saves the duration before native reset, waits for finalization, checks native status before and after releasing audio mode, and inspects the file before saving metadata. Native flags that disagree trigger conservative stop handling. A metadata failure keeps the result for retry without a second Stop. A storage check runs at Start and approximately every 30 seconds of recording while JS runs. At or below 10 MiB, block Start or attempt a safe Stop. Below 50 MiB, warn about headroom for the roughly 36 MB payload plus overhead. Unknown space blocks Start and warns during capture. Space and continuity cannot be guaranteed.

Startup marks unfinished rows interrupted if nonempty audio exists and unavailable otherwise. Previously confirmed deletion intent is retried. No capture restarts. Tagged callbacks for a different URI are ignored. Treat untagged native errors conservatively. Poll again on foreground return. OS interruptions may leave gaps or an unplayable file even if the metadata survives.

**iOS build guard.** In `expo-audio` 58.0.12, foreground and interruption callbacks can restart a system-paused recorder through `resumeAfterSystemPause()`. The local [config plugin](../plugins/with-explicit-recording.js) uses `withPodfile` to run a checked, idempotent source change at pod installation. It stops the segment at that shared restart site and forwards the native completion failure flag. Explicit Start remains untouched. `expo.autolinking.ios.buildFromSource` opts this package out of precompiled binaries. Use a fresh configured iOS build and repeat pod installation after restoring dependencies. Review the guard before changing this dependency. Unknown source shapes or versions fail installation. The regular iOS app disables the recorder in Expo Go because it cannot apply this guard.

### Local speech and schema version 6

The migration transaction adds three nullable columns to each recording. Existing rows stay unqueued. The same update that saves a successfully stopped segment can set `transcription_status` to `queued`. Other outcomes are `ready`, `empty` or `failed`. Only a matching, still queued recording and file can accept a result. `transcript` and `automatic_notes` (a JSON string array) contain no user writing. List queries omit these fields. The [repository](../src/lib/database/transcription-repository.ts) checks every returned excerpt against the saved transcript.

The [worker](../src/features/church/audio/transcription.ts) processes one saved file at a time. Recovery and foreground return can resume the queue. Starting a recording cancels active recognition and gives capture priority. Explicit cancellation clears the queued intent. Failed and silent jobs wait for a retry. Stop, writing and closing a visit never wait for a transcript. [Draft notes](../src/features/church/audio/automatic-notes.ts) select up to six chronological excerpts by recurring terms and explicit cues. No model interprets the content.

The [local Expo module](../modules/sermon-transcription/ios/SermonTranscriptionModule.swift) requires the iOS 26 or newer Speech SDK. It checks hardware, US English and installation at runtime. Downloading Apple speech assets requires an explicit action. Only local, nonempty recorder files under Documents/ExpoAudio pass validation. The module consumes final results from SpeechAnalyzer with no server fallback. Android retains recording, playback and personal notes. See the [separate Windows and iPhone experiment](LOCAL_SPEECH_TEST.md) for the Expo Go test boundary.

### Playback, individual deletion and native configuration

Opening a Church record checks only the selected segment and mounts at most one player. The elapsed/total timeline uses the decoded duration. Tap the timeline, adjust by one minute via accessibility actions, enter minutes and optional seconds, or go back ten seconds. Targets are clamped. A paused seek stays silent. Blur, background and unmount invalidate pending playback. The controller excludes overlapping recording, deletion and playback operations. The browser offers notes only.

After confirmation, Delete Recording persists `deleting`, cancels pending recognition, unlinks that file, then marks it `deleted` and clears its path and size. Startup retries an interrupted confirmed deletion. A saved transcript and its draft notes remain visible on that visit until separately deleted. Clearing the automatic text leaves audio and personal writing alone. No bulk deletion, automatic expiry or whole-visit deletion exists.

The Expo Audio plugin enables background recording, declares the microphone purpose, and adds iOS `UIBackgroundModes: audio` and Android's microphone foreground service/permissions (including the platform's recording notification). Runtime audio mode enables recording/background recording, silent-mode audio and `doNotMix`. Background playback is disabled. These native capabilities require a rebuilt installed app; Expo Go cannot validate project-specific plugin configuration. Web retains notes/journaling and explains that recording/playback are native-only, without fake browser recordings.

Audio and SQLite rely on device/OS protections. The app adds no independent encryption, upload, telemetry, backup code or API keys. OS backups may still include app documents depending on device policy. Consent/policy/law reminders precede explicit recording. Native file finalization, sustained capture, screen lock, calls, Bluetooth, storage pressure and accessibility remain device-test requirements. See [Milestone 5B-1 review](MILESTONE_5B1_REVIEW.md) for documentation sources, validation and the exact checklist.

---

# Data Modeling Principles

Domain concepts should be modeled clearly.

Expected future concepts include:

- User
- CapacityCheckIn
- Practice
- PracticeSession
- JournalEntry
- Return
- ChurchSession
- UserPreferences

Names should reflect product language.

For example, use `Return` or `Engagement` rather than `Streak`.

Do not encode product concepts using language that conflicts with PRODUCT.md.

---

# Privacy Architecture

Faithfully Wired contains potentially sensitive personal and spiritual reflections.

Privacy must influence architecture from the beginning.

Milestone 3 stores personal writing only in the device's local SQLite database. It adds no network service, analytics, crash reporting, or cloud backup code. SQLite is **not application-level encryption**: this prototype relies on operating-system/device protections. Device backups, Expo Go's sandbox, app removal, browser storage eviction, and shared/unlocked devices have their own privacy and retention implications. Review storage encryption, backup policy, and privacy/deletion controls before production release. No encryption dependency is included in this milestone.

Principles:

- collect only necessary data
- private by default
- avoid unnecessary third-party services
- never log journal or prayer contents to analytics
- never expose secrets in client code
- minimize transmission of private content
- make future deletion technically possible

When Supabase is introduced, every user-owned table must use Row Level Security.

A user must not be able to retrieve another user's private data through ordinary client requests.

---

# Scripture Content

Scripture licensing is unresolved during the initial MVP.

Do not populate the repository with copyrighted Bible translations unless licensing permits it.

For development:

- use small approved samples
- use clearly identified placeholder Scripture
- or use public-domain/licensed content

The content architecture should allow the Scripture provider to be replaced later without rewriting the entire app.

Scripture data should be accessed through an abstraction rather than scattered hard-coded passages throughout UI components.

---

# Content Separation

The architecture should preserve clear content categories.

At minimum distinguish:

- Scripture
- editorial/devotional content
- reflection prompts
- user content
- future AI-generated content

Do not store all content as indistinguishable generic text if doing so would make it difficult to identify its source or type.

---

# Error Handling

Expected failures should be handled intentionally.

Do not silently swallow errors.

User-facing errors should follow DESIGN.md.

Development errors should provide enough context for diagnosis without exposing private user content.

Do not print journal or prayer contents into logs merely for debugging convenience.

---

# Logging

During development, console logging may be used sparingly.

Before production:

- remove noisy debugging logs
- avoid logging private content
- avoid logging credentials or tokens

A production error-reporting service may be introduced later with privacy protections.

---

# Testing

Testing should grow with the product rather than being deferred until launch.

At minimum, the project should maintain:

- TypeScript type checking
- linting
- tests for important logic where appropriate

Feature work should not knowingly leave the repository with failing validation.

Codex should run the relevant validation before declaring a task complete.

---

# TypeScript

Use TypeScript throughout application code.

Avoid `any` unless there is a specific documented reason.

Prefer explicit domain types where they improve clarity.

Do not disable TypeScript checking simply to make errors disappear.

Fix the underlying type issue.

---

# Code Quality

Prefer:

- readable names
- small focused components
- straightforward control flow
- clear boundaries
- comments that explain why rather than restating what

Avoid:

- clever abstractions
- premature optimization
- giant components
- excessive indirection
- unnecessary design patterns
- duplicate logic

A future maintainer should be able to understand the code without reconstructing Codex's reasoning.

---

# Dependencies

Add dependencies conservatively.

Before introducing a package, consider whether:

1. the platform already provides the capability
2. the functionality is simple enough to implement safely
3. the package is actively maintained
4. the dependency meaningfully reduces complexity

Do not add several libraries that solve overlapping problems.

Do not replace an existing working dependency without a concrete reason.

---

# Environment Variables

Secrets must never be committed to Git.

Use appropriate environment configuration for private credentials.

Public Expo configuration values and actual secrets must be treated differently.

Files containing secrets should be covered by `.gitignore`.

Future documentation must identify which variables are:

- public client configuration
- server-only secrets

---

# Git Practices

`main` should represent a working baseline.

Before major changes:

- start from a clean working tree
- make focused changes
- validate the result
- commit meaningful milestones

Avoid commits containing unrelated large sets of changes.

Do not rewrite Git history or use destructive Git commands without explicit approval.

Never force-push without explicit approval.

---

# Generated Files

Do not manually edit generated files when the framework provides a supported configuration mechanism.

Do not commit build artifacts unless the framework specifically requires them.

Do not add large binary files to the repository unnecessarily.

---

# Platform-Specific Code

Prefer cross-platform React Native implementations.

Use platform-specific code only when:

- user experience requires it
- platform APIs differ materially
- a cross-platform solution is unreliable

Keep platform-specific behavior isolated and documented.

---

# Accessibility Architecture

Accessibility should be implemented in components rather than patched onto screens later.

Reusable controls should support:

- semantic accessibility roles
- labels
- hints where appropriate
- dynamic type
- sufficient touch targets
- reduced motion

Accessibility defects should be treated as functional defects.

---

# Performance

Do not optimize prematurely.

However, avoid obvious problems such as:

- unnecessary repeated rendering
- huge lists rendered without virtualization
- loading large resources unnecessarily
- blocking the UI thread with expensive work

Measure before introducing complex performance optimizations.

---

# Offline Behavior

The local MVP should work offline.

Future cloud-enabled versions should degrade gracefully when connectivity is unavailable.

Writing personal content should not depend unnecessarily on a live network connection.

When synchronization is eventually added, local edits should not be casually discarded because of connectivity failure.

---

# Security

Treat all client applications as untrusted.

Do not rely on hidden UI controls as authorization.

Future server-side resources must enforce authorization independently.

Never commit:

- passwords
- service-role keys
- private API keys
- signing certificates
- access tokens

If a credential is accidentally committed, treat it as compromised and rotate it rather than merely deleting the line from the latest commit.

---

# Architecture Change Rule

Codex must not substantially change the approved architecture without explicit approval.

Examples requiring approval include:

- replacing Expo
- replacing React Native
- adding a custom backend
- introducing global state-management frameworks
- adding a second database
- introducing GraphQL
- replacing npm
- adding AI infrastructure
- adding subscriptions
- adding analytics vendors

When multiple solutions are reasonable, prefer the solution with:

1. fewer moving parts
2. lower maintenance burden
3. better Expo compatibility
4. stronger privacy
5. easier solo-founder maintenance
