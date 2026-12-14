# Milestone 5A — Church Mode review

Ready for physical-device review. Final validation: October 10, 2026.

## Implemented behavior

Church Mode now offers Prepare, Arrive, Worship, Sermon, Fellowship, and Decompress, one stage at a time. Every check-in and writing field is optional. Back, Continue, and Choose a stage let users revisit or skip stages without completion indicators. Worship stays minimal; Sermon provides one large notes field; fellowship suggestions follow an independent capacity choice.

Opening Church does not create a session. Begin creates one at Prepare, or offers Resume previous session / Start new session when an active session exists. Resume chooses the most recently updated active session. Starting another preserves all older sessions. Leave saves and returns to Church without ending the session. Save and close Church Mode can end a session from any stage and returns to Church Journal.

Church Journal stays inside Church, separate from SOAP Journal and Practice History. Records list newest first by original start date, with neutral resume wording where applicable. Detail shows exact entered content and omits empty sections. Edit Church session reuses the stage editor; Save Changes saves and returns to the refreshed record. Editing preserves the start/end dates and does not reactivate an ended session.

## Files created (18)

| File | Purpose |
| --- | --- |
| `src/app/church-session.tsx` | Lightweight session/editor route with validated ID. |
| `src/app/church-journal.tsx` | Lightweight Church Journal route. |
| `src/app/church-record.tsx` | Lightweight record route with validated ID. |
| `src/features/church/church-types.ts` | Stage order, independent check-in types, support suggestions, session/writing models. |
| `src/features/church/church-screen.tsx` | Landing, begin, and resume/new-session choice. |
| `src/features/church/church-session-screen.tsx` | Sequential editor, stage navigation, leave, end, and edit/save behavior. |
| `src/features/church/church-stage-content.tsx` | Six stages and optional fields/capacity-based suggestions. |
| `src/features/church/church-choices.tsx` | Accessible radio/checkbox choices using existing keyboard behavior and theme tokens. |
| `src/features/church/preparation-supports.tsx` | Optional support selection and reusable custom supports. |
| `src/features/church/breathing-cycle.ts` | Small cancellable inhale/exhale rhythm. |
| `src/features/church/breathing-guide.tsx` | Shared optional visual/text guide and lifecycle cleanup. |
| `src/features/church/church-journal-screen.tsx` | Saved-session list and empty state. |
| `src/features/church/church-record-screen.tsx` | Readable preserved record and edit/resume actions. |
| `src/lib/database/church-migration.ts` | Additive schema version 3. |
| `src/lib/database/church-repository.ts` | Bound SQL and Church persistence on the existing database queue. |
| `tests/church.test.mjs` | Eleven focused Church, migration, and breathing tests. |
| `tests/fixtures/milestone-4.sql` | Frozen version-2 schema for realistic upgrade tests. |
| `docs/MILESTONE_5A_REVIEW.md` | This implementation and validation record. |

## Files modified (9)

| File | Change |
| --- | --- |
| `src/app/(tabs)/church.tsx` | Replaces the placeholder with Church Mode. |
| `src/app/_layout.tsx` | Registers the three Church stack routes. |
| `src/lib/database/schema.ts` | Advances schema version to 3 and runs the additive migration. |
| `src/lib/database/repository.ts` | Exposes the Church repository using the shared serialized connection. |
| `tests/database-fixture.mjs` | Supports the frozen Milestone 4 database and Church repository. |
| `tests/journal.test.mjs` | Uses the current schema version in an existing reopen assertion. |
| `docs/PRODUCT.md` | Documents implemented Church stages, persistence, separate Journal, and future boundaries. |
| `docs/ARCHITECTURE.md` | Documents schema, repositories, saving, breathing lifecycle, privacy, and future integration points. |
| `docs/DESIGN.md` | Documents optional breathing, neutral stage navigation, and Church record conventions. |

This inventory compares against the working Milestone 4 implementation at the start of 5A. Earlier uncommitted Milestone 4 work remains in the checkout and is not counted as a 5A change. No files were deleted for 5A.

## Database and preparation-support design

The existing `faithfully-wired.db` now has schema version 3. The established migration transaction adds three tables and indexes; it does not alter or recreate earlier tables:

- `church_sessions`: ID, start/update/nullable end times, internal active/ended status, current stage, separate optional sleep/fellowship-capacity/post-service-state columns, and separate preparation/sermon/fellowship/decompression/personal-decompression-support text fields.
- `church_support_preferences`: reusable user-defined support IDs, labels, and creation times. Built-in examples remain static options. Add personal support saves a custom option; selection remains an explicit choice.
- `church_session_supports`: session ID, stable support key, exact label snapshot, and display order. Historical selections do not depend on mutable preference labels. Deselecting a support does not remove it from personal options or alter another session.

No scores, per-stage completion state, recording tables, location, or inferred information are stored. No second database, ORM, or global state system was introduced.

## Saving, resuming, and editing

Church uses the existing screen-local writing buffer and navigation save boundary. Writing/check-in changes debounce for 500 ms; blur, app backgrounding, and unmount also request a save. Navigation, stage changes, explicit close, and Save Changes await pending writes. A failed save retains the current writing for retry.

Session content and its support snapshots save together in a transaction. Ordinary edits update modification time while leaving status, original start time, and end time alone. Deliberate ending is idempotent. Resume restores the stage, check-ins, support labels, and exact notes from SQLite. Church never writes into SOAP Journal, Practice responses, response revisions, or their follow-up tables.

## Breathing implementation

Arrive and Decompress share one component. Start explicitly begins a gentle approximately four-second inhale/six-second exhale cycle. Pause freezes motion; Restart begins a fresh inhale; Stop resets the guide. There is no holding, sound, vibration, flashing, countdown, or automatic navigation.

React Native Animated uses the native driver on iOS/Android. Text cues describe each phase without requiring visual tracking. Reduced motion shows text only; motion remains disabled until the preference is known and responds to preference changes. Stage exit/unmount cancels timers and animation; screen focus loss and app backgrounding pause the guide. The controls and stage navigation remain available throughout.

## Future integration boundaries

The stable Church session ID is the future attachment point for Milestone 5B recording/transcript/summary records. Sermon notes stay in their own field so future recording can run alongside typing. No recording control, permission, storage, transcription, summary, or AI feature was implemented. The future Church record order is documented as transcript, summary, user's notes, then personal reflections.

The optional structured sleep/support/capacity/state values could support a separately approved Milestone 5C. No pattern recognition, recommendation, diagnostic inference, or causal claim was added.

## Validation

- Reviewed every 5A-created/modified file against the pre-5A working snapshot.
- `npx expo lint`: passed.
- `npx tsc --noEmit`: passed.
- `npm test`: all 36 tests passed, including the 25 existing tests and 11 new Church tests.
- `npx expo export --platform all --output-dir dist/m5a-final`: passed for iOS, Android, and web, including all 18 static routes.
- `git diff --check`: passed. Git reports the checkout's existing line-ending normalization notices.
- No dependency, lockfile, app-permission/configuration, or theological-document change. No external service was added. No commit or push.
- Installed Expo SDK is 57 (`expo` 57.0.26), with React Native 0.86.3 and Expo SQLite 57.0.4. Matching Expo documentation, Router/keyboard guidance, and React Native API documentation were consulted before implementation.

The real file-backed SQLite tests initialize a frozen version-2 database with SOAP entries, legacy freeform text, completed and resumable practices, original responses, revisions, pending edits, and follow-ups. Every pre-existing row is compared before/after migration, Church writes, and reopening the database. The migration failure test confirms rollback and successful retry; foreign-key checks pass. Other tests cover stage changes/skips, independent check-ins, long exact notes, multiple sessions, support snapshots, early ending, editing, ordering, failed-save retry, and breathing cancellation including late callbacks.

Browser validation used synthetic writing at a 390-pixel mobile viewport:

- New-session and resume/new-session flows preserve older records and restore the last stage.
- A 4,630-character sermon note survived Leave, JavaScript reload, and Resume with an exact-text comparison.
- Custom supports stayed available in another session without being automatically selected.
- Fellowship capacity options displayed their appropriate optional suggestions.
- Ending at Prepare and after later stages produced valid Church Journal records.
- Editing a closed record and Save Changes returned to the updated detail; revised text and check-in selection survived reload, and the record stayed closed.
- The separate SOAP Journal remained unaffected by Church entries.
- Breathing animated when explicitly started, froze on Pause, switched to text with reduced motion, and returned idle after leaving/revisiting the stage.
- Radio arrow keys and checkbox Space selection worked. Automated WCAG A/AA checks found no violations on the checked Prepare, enlarged Sermon, and record screens.
- At 200% browser zoom, the checked Sermon screen had no horizontal page overflow and the close action remained usable. Screenshots were visually reviewed. No browser runtime errors were reported in the final check.

These checks do not substitute for native device testing.

### Existing dependency warning

Expo Doctor passes 20 of 21 checks. Its remaining check reports existing patch-version mismatches, unchanged by this milestone:

| Package | Installed | Expected |
| --- | --- | --- |
| `@expo/ui` | 57.0.21 | ~57.0.22 |
| `expo` | 57.0.26 | ~57.0.27 |
| `expo-constants` | 57.0.20 | ~57.0.21 |
| `expo-linking` | 57.0.11 | ~57.0.12 |
| `expo-router` | 57.0.24 | ~57.0.25 |

No unrelated dependency update was made. Tests also emit Node's existing module-type warning; it does not fail the tests.

## Physical-device review and remaining limitations

No connected physical iOS/Android device was available to this development environment. Review on both platforms should verify:

1. Existing Milestone 4 data survives opening the updated app; SOAP Journal, Practice History, revisions, and follow-ups remain usable.
2. Leave and app restart restore all Church text and the stage; starting another preserves earlier sessions; both early and final close save equally.
3. Long sermon notes remain usable with the keyboard open, including scrolling, cursor movement, keyboard dismissal, and saving/navigation.
4. System large text, VoiceOver/TalkBack reading order, selected-state announcements, and accessible breathing cues work without hiding controls.
5. Reduced motion, Pause/Stop, stage exits, navigation gestures, and background/foreground transitions stop the guide as intended.
6. Later Church Journal edits preserve dates and return visibly to the updated record.

SQLite is not independently encrypted by the application. This prototype relies on operating-system/device protections; encryption, backup policy, and deletion/privacy controls require deliberate production review. No cloud backup code, analytics, content logging, or content transmission was added. Uninstalling the app or clearing its storage can remove local records. An abrupt process termination before a pending asynchronous save finishes can still lose the most recent unsaved change; explicit navigation/save waits for completion, but OS termination cannot be guaranteed. Browser zoom is only a partial large-text check, and browser SQLite validation does not establish native lifecycle behavior.

Milestones 5B and 5C have not begun.
