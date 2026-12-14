# Milestone 4 review — local Journal

Implemented October 7, 2026; updated after the focused Journal UX revision. Ready for another physical-device review; native validation of this revision is still pending. No commit or push was made, and Milestone 5 was not started.

## Delivered behavior

- Journal shows a concise SOAP explanation, one primary New Journal Entry action, and uniform entries newest first. List rows contain only dates and optional titles. Tapping the tab does not automatically open an entry; there is no Continue Writing or completion-status treatment.
- New manual entries open directly at Scripture. SOAP presents one optional section at a time, with Back/Next controls. Titles are optional and editable, including removal. Entries with any number of written sections remain valid and can be revisited later.
- Writing autosaves locally after 500 ms of inactivity, on blur, and on backgrounding. Navigation waits for pending saves, without a Save/discard dialog. New entries show Save & Return to Journal on Prayer; reopened entries show Save Changes. Both save all open writing and return to the list. SOAP reopens at its last section.
- Freeform creation and the entire conversion workflow/API are removed. Existing prototype freeform records remain readable/editable as originally stored, with titles, dates and follow-ups preserved. No text is mapped into Scripture or another SOAP field.
- Every completed practice has exactly one linked Journal record, including intentional finishes on intermediate steps and existing completed Milestone 3 practices. Leave continues to preserve a resumable History session without creating a Journal entry.
- Practice-derived entries show canonical Scripture metadata, capacity, and entered responses. Their optional Journal title is independent of the Scripture reference. The completion summary and its wording remain unchanged.
- Multiple dated, editable follow-ups appear beneath the main entry. A completed practice's notes are shared between History and Journal.
- Journal and History remain separate tabs. No Returns metric, deletion, search, sharing, cloud service, or AI functionality was added.

## Database and architecture

The installed packages remain Expo **57.0.26**, React Native **0.86.3**, and Expo SQLite **57.0.4**. No dependencies were added or upgraded; `package.json` and `package-lock.json` are unchanged.

The existing database, `faithfully-wired.db`, migrates from `PRAGMA user_version = 1` to **2** in a transaction:

| Change | Purpose |
| --- | --- |
| Add `journal_entries` | IDs, creation/update timestamps, nullable title, source/format, unique optional practice link, freeform content, separate SOAP fields, last SOAP section |
| Extend `practice_responses` with `pending_text` | Autosave ongoing historical-response edits on the canonical response without generating a revision for every typing pause |
| Migrate `follow_up_reflections` | Replace the single-session-note shape with IDs, Journal-entry links, text, and individual creation/update timestamps; retain every existing note |
| Backfill completed practices | Create one Journal link per completed practice using its original start date, completion timestamp, and reference as the default title |

The focused UX revision does **not** change schema version 2 or run a new migration. Its freeform column and format remain solely for compatibility with existing records. New manual creation always inserts `soap`. No stored data is deleted, rebuilt, or reinterpreted by this revision.

Existing session rows and revision rows are not rebuilt. Original response text and timestamps remain intact. The follow-up migration verifies the copied row count before dropping the superseded table; failure rolls back the migration. Tests also check foreign-key integrity after migration.

Completion and Journal creation share the same transaction. A unique practice-session link plus conflict no-op prevents duplicates and preserves user-edited titles on repeated completion calls. Journal never stores a second unrelated copy of practice responses.

All SQL remains in `src/lib/database`, using the existing connection and serial queue. Route files only select screens and validate record IDs. Editor state lives in feature components/hooks; `WritingBoundary` coordinates saves only within the current screen, with no global state library.

The list orders by creation date and ID, descending. Editing an older entry does not move it above newer entries. Follow-ups use their own creation order and timestamps without changing the main entry. Practice response edits update the Journal record's modification time without changing the original session metadata.

## Editing and original-response protection

Manual Journal fields update directly and preserve `createdAt`; there is no formal manual-entry version history.

Practice response autosave updates the nullable `pending_text` on the existing response record. Both views read this saved writing before the latest revision/original, so leaving without pressing Save does not discard it. History still offers the original response. Deliberate Save or Save changes appends through the existing revision mechanism and clears the pending buffer transactionally. Identical saves add no revision. Existing revisions and the original text remain preserved.

## Exact file inventory

### Created — 16 files (overall Milestone 4)

| File | Reason |
| --- | --- |
| `src/app/journal-entry.tsx` | Lightweight entry route with validated numeric ID |
| `src/features/journal/journal-screen.tsx` | SOAP introduction, direct creation, empty state, uniform virtualized entry list |
| `src/features/journal/journal-entry-screen.tsx` | Entry loading, sequential SOAP, legacy writing, linked practice detail, save-and-return flow |
| `src/features/journal/journal-types.ts` | Entry/follow-up types, SOAP sections, date formatting |
| `src/features/journal/practice-response-editor.tsx` | Autosaved practice edits with deliberate revision saves |
| `src/features/journal/follow-up-reflections.tsx` | Shared multiple-note UI for Journal and History |
| `src/features/journal/use-local-writing.ts` | Debounced editor persistence and saved/error state |
| `src/features/journal/writing-buffer.ts` | Serial, retryable snapshot writes that retain newer typing |
| `src/features/journal/writing-boundary.tsx` | Screen-local navigation/background save coordination |
| `src/features/journal/save-status.tsx` | Shared calm, accessible save feedback |
| `src/lib/database/journal-migration.ts` | Transactional version-2 schema and existing-data migration |
| `src/lib/database/journal-repository.ts` | SOAP-only creation, existing-entry editing, follow-ups, idempotent practice linking |
| `tests/database-fixture.mjs` | Shared file-backed SQLite fixture using the existing Node test approach |
| `tests/fixtures/milestone-3.sql` | Frozen schema from baseline commit `e39572c` for real upgrade tests |
| `tests/journal.test.mjs` | Thirteen focused Journal/storage/migration test cases |
| `docs/MILESTONE_4_REVIEW.md` | This implementation, validation, and device-review report |

### Modified — 12 files

| File | Reason |
| --- | --- |
| `src/app/(tabs)/journal.tsx` | Replace placeholder with Journal screen |
| `src/app/_layout.tsx` | Register the Journal entry stack route |
| `src/components/reflection-field.tsx` | Configurable writing height, single-line optional title, contextual placeholder |
| `src/features/history/reflection-screen.tsx` | Use shared follow-ups and navigation save boundary |
| `src/features/history/saved-response.tsx` | Make original response available while a Journal edit is autosaved |
| `src/features/practice/session-types.ts` | Add linked Journal ID and pending response text to read models |
| `src/lib/database/practice-repository.ts` | Atomic practice linking, canonical edit autosave, reused revision writes |
| `src/lib/database/repository.ts` | Expose Journal repository on the same database queue |
| `src/lib/database/schema.ts` | Advance schema version and run the ordered Journal migration |
| `tests/storage.test.mjs` | Reuse the fixture, retain M3 regressions, adapt follow-up test to shared storage |
| `docs/ARCHITECTURE.md` | Document schema, autosave, revision buffer, migration, privacy, and route conventions |
| `docs/PRODUCT.md` | Document implemented Journal behavior and its relationship with History |

### Replaced — 1 file removed

`src/features/history/follow-up-reflection.tsx` was replaced by the shared `src/features/journal/follow-up-reflections.tsx`. No saved notes were deleted by this change.

## Validation

| Check | Result |
| --- | --- |
| Review every changed/created file | Completed; the focused revision was also compared against its pre-revision file snapshots |
| `npx expo lint` | Passed |
| `npx tsc --noEmit` | Passed |
| `npm test` | **25 passed**: 12 practice/storage regression cases and 13 Journal cases; obsolete conversion tests replaced by SOAP-only and lossless legacy-data checks |
| `npx expo export --platform all --output-dir dist/m4-ux-final` | Passed for iOS, Android, and web; this is bundle validation, not a native-device run |
| `git diff --check` | Passed |
| Dependency/lockfile comparison | Unchanged; no new services or project dependencies |
| `npx expo-doctor` | **20/21 passed**; same pre-existing patch-version check as Milestone 3 |

The Doctor warning recommends `@expo/ui` 57.0.22 (installed 57.0.21), Expo 57.0.27 (57.0.26), `expo-constants` 57.0.21 (57.0.20), `expo-linking` 57.0.12 (57.0.11), and `expo-router` 57.0.25 (57.0.24). No package upgrades were included in this milestone. Node emits its existing module-type detection warning during tests; tests pass.

Storage tests use real file-backed SQLite, including closed/reopened connections. They cover a populated version-1 upgrade, rollback and retry, preserved History/resume data, existing version-2 freeform writing and follow-ups without reinterpretation, SOAP-only creation, blank/partially written entries, exact SOAP fields, ordering, optional titles, completion/link atomicity and idempotency, original-response preservation, editable follow-ups, and serial save recovery. The user's physical-device database was not accessed; migration and preservation checks use synthetic fixtures.

Browser checks for the revision used synthetic writing and the real Expo SQLite web implementation. Verified direct SOAP creation, leaving with Scripture alone, reopening after JavaScript reload, editing an older entry, optional blank sections, final Save & Return to Journal navigation, existing-entry Save Changes navigation, saved follow-ups after reload, and newest-first uniform rows. Accessibility scans of Journal home and SOAP detail reported zero WCAG 2 A/AA and 2.1 AA violations.

Visual inspection covered a 390×844 viewport and a 200% browser zoom layout. The enlarged layout remained scrollable, Save and navigation remained usable, and the document had no horizontal overflow. Browser zoom and automated scans do not establish native Dynamic Type or screen-reader behavior. QA screenshots and bundle exports are ignored development artifacts, not app screenshot/export features.

Implementation consulted the installed SDK's [Expo 57 documentation](https://docs.expo.dev/versions/v57.0.0/), [SQLite API](https://docs.expo.dev/versions/v57.0.0/sdk/sqlite/), [Router API](https://docs.expo.dev/versions/v57.0.0/sdk/router/), the [Expo documentation index](https://docs.expo.dev/llms.txt), [keyboard guidance](https://docs.expo.dev/guides/keyboard-handling/), and React Native 0.86 [TextInput](https://reactnative.dev/docs/0.86/textinput) / [AppState](https://reactnative.dev/docs/0.86/appstate) documentation.

## Privacy and remaining limitations

All writing stays in local SQLite. No content logging, network transmission, analytics, AI, or cloud-backup implementation was added. SQLite is not independent application-level encryption; the prototype relies on operating-system/device protections. Encryption, OS backup behavior, app removal, shared-device access, and deletion/privacy controls still need deliberate review before production release. Web storage also depends on the browser profile and its retention policy.

An abrupt process kill during the debounce window or an unfinished disk write can still lose the newest edit. Ordinary navigation waits for saves and keeps the editor open on failure. Native keyboard, hardware Back, background/restart, VoiceOver/TalkBack, and system large-text behavior could not be exercised on a physical device in this environment.

## Physical-device review

Start the project with `npx expo start` and open it on the same device/app installation used for Milestone 3, without clearing its storage. Use synthetic writing for review.

1. Confirm existing History sessions and originals remain, old follow-ups are present, and completed practices now appear once in Journal.
2. Open an existing prototype freeform entry, if present. Confirm its original writing, title, dates and follow-ups remain; no conversion controls or automatic Scripture mapping should appear.
3. Tap New Journal Entry. Type a reference in Scripture, then leave and reopen; it should appear as an ordinary entry with no unfinished label. Repeat with Scripture and Observation, including background/restart and JavaScript reload.
4. Move through SOAP with some or all fields blank. On Prayer, use Save & Return to Journal; verify the list appears with the saved entry. Reopen, change an earlier section/title, add or edit follow-ups, then use Save Changes and verify the return to Journal and chronological position.
5. Leave a practice and confirm it remains resumable without a Journal entry. Finish it at an intermediate step, then complete another at Pray; both should appear once in Journal with the same treatment.
6. Edit a practice response in Journal, leave without manually saving, and reopen. Then use Save changes and verify History shows the latest text plus View original response. Change/remove the Journal title and verify History's Scripture reference remains canonical.
7. With large system text and VoiceOver/TalkBack enabled, check labels/order, section navigation, save-and-return behavior, keyboard visibility, scrolling, and hardware Back/gestures.

## Exact files changed by the focused UX revision

This inventory is relative to the existing uncommitted Milestone 4 implementation, not the Milestone 3 Git baseline. No new project files or dependencies were added by the revision.

| File | Revision |
| --- | --- |
| `src/app/_layout.tsx` | Remove the writing-choice route registration |
| `src/app/journal-entry.tsx` | Pass new-entry invocation context for save wording |
| `src/app/journal-new.tsx` | Removed obsolete choice route |
| `src/features/journal/new-entry-screen.tsx` | Removed freeform/SOAP choice screen |
| `src/features/journal/journal-screen.tsx` | SOAP explanation, direct creation, uniform newest-first rows |
| `src/features/journal/journal-entry-screen.tsx` | Remove conversion, preserve legacy editor, await saves and return to Journal |
| `src/features/journal/practice-response-editor.tsx` | Use the entry-level Save Changes action for revisions and navigation |
| `src/features/journal/journal-types.ts` | Retain freeform solely as an existing-record format |
| `src/features/journal/use-local-writing.ts` | Remove the obsolete format-conversion comment |
| `src/features/journal/save-status.tsx` | Keep error feedback applicable to intermediate sections without a Save button |
| `src/lib/database/journal-repository.ts` | Make creation SOAP-only; remove conversion API |
| `tests/journal.test.mjs` | Replace creation/conversion tests with SOAP and legacy-preservation coverage |
| `docs/PRODUCT.md` | Document revised Journal flow and legacy-data treatment |
| `docs/ARCHITECTURE.md` | Document unchanged schema, invocation context, save navigation and removed conversion |
| `docs/MILESTONE_4_REVIEW.md` | Update this behavior, validation and review inventory |
