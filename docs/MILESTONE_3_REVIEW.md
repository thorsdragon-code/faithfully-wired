# Milestone 3 review

Milestone 3 adds local persistence, resumable practices, and History. History records engagement; it does not grade it. No commit or push was made.

## Behavior and data

- Begin creates a session in SQLite before opening the practice. When previous sessions exist, Resume previous practice opens the most recently active one; Start new practice retains all older sessions.
- A practice restores its original capacity, content version, step, and responses. Responses save after a 500 ms pause in typing, on blur/backgrounding, and before navigation, Leave, or Finish. Navigation waits for its save; a failed save keeps the editor available.
- Leave saves a resumable practice and returns Home without a completion screen or confirmation. Navigation Back also preserves the session.
- Finish here for today and Finish for today both save a completed practice and show the same calm summary. Only entered responses appear, verbatim. The notice now says “Saved to History. Take a screenshot if you’d like a copy.”
- History shows newest-started sessions first, with date, Scripture reference, translation, and capacity. Resumable sessions offer Continue. Completed entries open reflection detail.
- Deliberate Save changes appends a response revision. Detail shows the latest text and can show the original. Identical saves create no revision. Follow-up reflection is optional, separately editable, and saved with its own explicit button.
- Scripture remains the approved public-domain WEB Matthew 11:28–30 fixture. No Scripture text or theological content was changed.

The schema is version **1**, maintained with `PRAGMA user_version` and transactional, non-destructive migrations:

| Table | Purpose |
| --- | --- |
| `practice_sessions` | Session identity, timestamps, capacity, passage metadata, content version, internal status, position, and internal completion reason. |
| `practice_responses` | Stable step identity, type, label, prompt snapshot, order, original text, and timestamps. Drafts are mutable until completion; completed originals are preserved. |
| `response_revisions` | Later deliberately saved response versions, ordered by revision ID, with creation timestamps. |
| `follow_up_reflections` | A separate optional editable note and timestamps for each completed session. |

All SQL stays in the database layer. Bound parameters protect user text. A single queue prevents unrelated queries from joining an async transaction. Unknown schema/content versions are not silently replaced or reset.

## Dependency changes

Installed `expo-sqlite` **57.0.4** using **`npx expo install expo-sqlite`**, matching installed Expo **57.0.26 / SDK 57** and its [versioned SQLite documentation](https://docs.expo.dev/versions/v57.0.0/sdk/sqlite/). The lockfile also adds SQLite's transitive `await-lock` dependency. Expo added the SQLite config plugin automatically.

No ORM, test framework, global state manager, encryption package, backend, or external service was added. Tests use the installed Node 24 runtime's built-in test runner and SQLite.

## Files created

Paths below are relative to the repository root.

| File | Why |
| --- | --- |
| `metro.config.js` | WASM support and local web cross-origin isolation headers required by Expo SQLite. |
| `src/app/reflection.tsx` | Lightweight saved-reflection route with validated session ID. |
| `src/components/reflection-field.tsx` | Shared accessible multiline input for practice, historical edits, and follow-up notes. |
| `src/features/history/history-screen.tsx` | Database-backed, virtualized History with loading, retry, empty, and Continue states. |
| `src/features/history/reflection-screen.tsx` | Saved reflection detail and its data loading. |
| `src/features/history/session-metadata.tsx` | Shared date, passage, translation, and capacity presentation. |
| `src/features/history/saved-response.tsx` | Deliberate response editing and original-response viewing. |
| `src/features/history/follow-up-reflection.tsx` | Separate optional follow-up editor and save feedback. |
| `src/features/practice/practice-catalog.ts` | Stable, explicitly versioned practice lookup. |
| `src/features/practice/session-types.ts` | Session/response data types and strict route ID parsing. |
| `src/features/practice/use-practice-session.ts` | Editor state, autosaving, navigation saves, and finish/leave behavior. |
| `src/lib/database/database.ts` | Lazy Expo SQLite connection and initialization. |
| `src/lib/database/database.types.ts` | Small testable database interface and shared operation queue. |
| `src/lib/database/schema.ts` | Version 1 tables, indexes, constraints, and migration entry point. |
| `src/lib/database/practice-repository.ts` | Parameterized session, response, revision, and follow-up queries. |
| `src/lib/database/repository.ts` | Connects the repository to the device database. |
| `tests/storage.test.mjs` | File-backed SQLite regression tests using Node's built-in runner. |
| `docs/MILESTONE_3_REVIEW.md` | This change inventory, validation record, limitations, and device-review checklist. |

## Files modified

| File | Why |
| --- | --- |
| `app.json` | Expo-compatible SQLite config plugin. |
| `package.json` | SQLite dependency and `npm test` script. |
| `package-lock.json` | Exact SQLite and transitive dependency versions. |
| `tsconfig.json` | Allows explicit TypeScript imports in the pure repository boundary, so Node can run its tests directly. |
| `src/app/_layout.tsx` | Adds the reflection route and an accessible web document title. |
| `src/app/practice.tsx` | Opens a persisted session by ID instead of passing capacity alone. |
| `src/app/(tabs)/history.tsx` | Replaces the placeholder with the History feature screen. |
| `src/components/action-button.tsx` | Accessible disabled state during awaited saves. |
| `src/components/app-tabs.tsx` | Prevents hidden web tabs from receiving keyboard focus while keeping their state mounted. |
| `src/features/capacity/home-screen.tsx` | Creates sessions and offers resume/new choices; refreshes that choice after navigating elsewhere. |
| `src/features/practice/practice-screen.tsx` | Loads persisted sessions and connects the existing experience to saving, retry, and resume behavior. |
| `src/features/practice/reflection-input.tsx` | Uses the shared field, supports blur saving, and explains device-local saving. |
| `src/features/practice/reflection-summary.tsx` | Replaces the unsaved-prototype notice with the saved-to-History notice. |
| `docs/ARCHITECTURE.md` | Documents the SQLite schema, queue, migrations, content versions, revisions, testing, and privacy limitations. |
| `docs/PRODUCT.md` | Documents local History/resuming and preserves History versus Returns without introducing a metric. |

## Validation

- Reviewed all changed source, configuration, lockfile, tests, and documentation.
- `npx expo lint`: passed, no warnings.
- `npx tsc --noEmit`: passed.
- `npm test`: **12 passed**. Covers migrations, all three capacities, file close/reopen durability, multiple resumable sessions, both completion reasons, blank optional responses, rollback, queue recovery/concurrency, immutable completed originals, revisions, separate follow-ups, unknown content, and route IDs. Node emits a non-failing module-type inference warning for directly executed TypeScript.
- `npx expo export --platform all --output-dir dist/m3-final`: passed for iOS, Android, and web. These are bundle checks, not installed native-app tests.
- `git diff --check`: passed.
- Browser checks used only synthetic writing and real Expo SQLite: empty History; all capacity paths; Leave; navigation Back; restore after full JavaScript reload; multiple retained sessions; most-recent resume despite a different Home capacity; backward/forward response restoration; chosen and final finishes; skipped prompts; persisted revisions, original viewing, and follow-up notes.
- Inspected mobile-width screenshots of History, saved detail, and short/deeper completion summaries. Confirmed longer summaries scroll. Browser accessibility checks identified and fixed missing document title and hidden-tab keyboard focus; History, reflection detail, and completion have zero reported WCAG A/AA violations in the checked states.
- `npx expo-doctor`: **20/21 passed**. The remaining dependency-version check reports pre-existing recommended patch updates: `@expo/ui` 57.0.21 → 57.0.22; `expo` 57.0.26 → 57.0.27; `expo-constants` 57.0.20 → 57.0.21; `expo-linking` 57.0.11 → 57.0.12; `expo-router` 57.0.24 → 57.0.25. SQLite passes compatibility checking. Existing packages were not upgraded as part of this milestone.
- Confirmed the dependency/lockfile diff adds only SQLite and its required transitive dependency. No response logging, network requests carrying writing, analytics, cloud infrastructure, deletion, or export functionality was added.

## Privacy and remaining limitations

SQLite is not application-level encryption. This prototype relies on operating-system/device protections. Review encryption, OS backup behavior, Expo Go isolation, shared-device access, and deletion/privacy controls before production. No cloud backup code was added. Removing the app or clearing its storage may remove local records; browser storage also depends on the browser's retention policy.

Autosaving reduces loss during ordinary interruptions, but a force-kill during the debounce window or an unfinished database write can still lose the most recent edit. Follow-up notes and historical edits require their explicit Save actions. No deletion UI is included, as requested.

No controllable physical iPhone or Android device was available in this environment. Native Expo Go restart/background behavior, hardware Back, keyboard avoidance, large system text, VoiceOver, and TalkBack therefore remain physical-device review items. The web SQLite implementation is alpha; browser checks do not establish native behavior.

## Physical-device review

From the project directory, run `npx expo start` and open the project in an SDK 57-compatible Expo Go on each platform.

1. Begin each capacity path. Write a synthetic response, move between steps, and verify the response stays exact.
2. Leave, then choose Resume previous practice. Confirm capacity, position, and writing are restored. Repeat with Android Back / iOS back gesture where available.
3. Background and reopen the app, reload JavaScript, and close/reopen Expo Go. Verify both History and resumable practices remain.
4. Start new practice while another exists. Verify both are still in History and the newest resumable practice is offered next time.
5. Finish on an intermediate step and on Pray, including without writing. Compare the calm completion screens and saved History entries.
6. Edit a saved response, save, view its original, and restart. Add/revise a separate follow-up note and restart again.
7. Check the keyboard with long responses, large system text, screen-reader order/labels, reachable actions, and scrolling to Return Home in a long summary.

Milestone 4, Journal expansion, Church Mode functionality, Returns metrics, deletion, and external infrastructure are outside this change.
