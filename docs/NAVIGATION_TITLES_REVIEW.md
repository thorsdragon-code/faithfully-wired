# Milestone 5A navigation and title refinement

Ready for physical-device review. No commit or push was made. Milestones 5B and 5C were not started.

## Behavior

- SOAP, practice-derived Journal, and Church Journal records have an explicit **Edit Title** action, optional title field, and **Save Title** action with a readable confirmation. Titles may be added, changed, or removed. Headings and lists use the saved title or their date/Scripture/Church Session fallback.
- Title writes update only the display title and modification timestamp. Content autosaves cannot undo a rename. Creation dates, practice Scripture references, responses, Church check-ins, and canonical session metadata are preserved.
- Journal, Church, and History each use a Stack nested inside the existing Tabs navigator. There is one primary tab bar, including on Church stages, saved records, and writing screens. The owning tab stays selected. Existing URLs and ID parameters are unchanged.
- Only `/practice` intentionally remains full-screen, with its existing Leave and Return Home actions. Breathing stays in Church stages and stops on leaving the stage or switching tabs.
- Tab presses dismiss the keyboard and await the focused screen's writers. Repeated presses during a save do not navigate twice. Failed saves leave the screen and writing available for retry. This coordination contains callbacks, not a second content store.
- New SOAP entries still use **Save & Return to Journal** on Prayer. Existing Journal entries use **Save Changes** and return to Journal. Church **Save Changes** returns to the updated Church record. Saves never insert another entry.
- History response editors now autosave to the existing canonical pending-response field before tab navigation. **Close edit** retains that writing. Deliberate saves retain the existing revision/original-response guarantees. Journal and History reload from SQLite when focused, so edits made through either view appear in the other.

## Database migration

Schema version **3 → 4** adds only nullable `church_sessions.title` through the existing transactional migration mechanism. Existing Church rows receive null titles; no rows are rebuilt, deleted, or reinterpreted. Journal reuses `journal_entries.title`.

Tests migrate a populated version-3 database containing Church sessions/supports, SOAP entries, practice sessions, responses, revisions, pending edits, and follow-ups. Every existing row is compared before and after migration. An injected failure rolls back the new column and version, and a subsequent retry succeeds. Existing version-1 and version-2 migration tests also pass. No tester's physical-device database was accessed or altered during desktop validation.

## Files changed by this refinement

This inventory is relative to the working tree at the start of this refinement. Earlier uncommitted milestone work and package updates were preserved.

### New

| File | Purpose |
| --- | --- |
| `src/app/(tabs)/(journal)/_layout.tsx` | Journal nested Stack and direct-link list anchor. |
| `src/app/(tabs)/(church)/_layout.tsx` | Church nested Stack and landing anchor. |
| `src/app/(tabs)/(history)/_layout.tsx` | History nested Stack and list anchor. |
| `src/components/browsing-stack.tsx` | Shared calm Stack configuration. |
| `src/components/editable-title.tsx` | Accessible title editing and confirmation. |
| `src/components/tab-writing-boundary.tsx` | Connect focused writing boundaries to tab presses. |
| `src/lib/navigation/save-before-navigation.ts` | Await saves and suppress duplicate navigation. |
| `tests/navigation-titles.test.mjs` | Seven focused persistence, migration, and navigation-save tests. |
| `docs/NAVIGATION_TITLES_REVIEW.md` | This review and device-check handoff. |

### Moved without changing route contents

| Previous path | New path |
| --- | --- |
| `src/app/(tabs)/journal.tsx` | `src/app/(tabs)/(journal)/journal.tsx` |
| `src/app/journal-entry.tsx` | `src/app/(tabs)/(journal)/journal-entry.tsx` |
| `src/app/(tabs)/church.tsx` | `src/app/(tabs)/(church)/church.tsx` |
| `src/app/church-journal.tsx` | `src/app/(tabs)/(church)/church-journal.tsx` |
| `src/app/church-record.tsx` | `src/app/(tabs)/(church)/church-record.tsx` |
| `src/app/church-session.tsx` | `src/app/(tabs)/(church)/church-session.tsx` |
| `src/app/(tabs)/history.tsx` | `src/app/(tabs)/(history)/history.tsx` |
| `src/app/reflection.tsx` | `src/app/(tabs)/(history)/reflection.tsx` |

### Modified

| File | Purpose |
| --- | --- |
| `src/app/_layout.tsx` | Keep only Tabs and focused Practice in the root Stack. |
| `src/components/app-tabs.tsx` | Register nested tab groups and save coordination. |
| `src/components/app-tab-bar.tsx` | Wait for writing before tab navigation; dismiss keyboard. |
| `src/features/journal/journal-entry-screen.tsx` | Explicit title editor, focus reload, and tab-owned bottom inset. |
| `src/features/journal/journal-types.ts` | Separate title from content-writing snapshots. |
| `src/features/journal/writing-boundary.tsx` | Register focused screen saves with tab navigation. |
| `src/features/journal/writing-buffer.ts` | Drain text entered during an in-flight write before navigation resolves. |
| `src/features/church/church-journal-screen.tsx` | Display saved titles and use tab-owned bottom inset. |
| `src/features/church/church-record-screen.tsx` | Title editing, writing boundary, focus reload, keyboard avoidance. |
| `src/features/church/church-session-screen.tsx` | Reload persisted writing on focus and use tab-owned bottom inset. |
| `src/features/church/church-types.ts` | Nullable display title on records and list items. |
| `src/features/history/reflection-screen.tsx` | Reload shared responses on focus and use tab-owned bottom inset. |
| `src/features/history/saved-response.tsx` | Protect edits with the existing autosave and revision mechanism. |
| `src/lib/database/journal-repository.ts` | Title-only writes; content writes no longer include titles. |
| `src/lib/database/church-repository.ts` | Read/list/save the separate Church display title. |
| `src/lib/database/schema.ts` | Additive version-4 migration. |
| `tests/database-fixture.mjs` | Construct a populated pre-title version-3 database for migration tests. |
| `tests/journal.test.mjs` | Exercise the separate title-writing API. |
| `docs/ARCHITECTURE.md` | Nested routes, title separation, save coordination, schema version 4. |
| `docs/PRODUCT.md` | Visible tabs, editable titles, and clear save destinations. |
| `docs/DESIGN.md` | Shared navigation, title confirmation, and safe-area conventions. |

No dependencies, package/config changes, services, permissions, or infrastructure were added by this refinement. `package.json`, `package-lock.json`, and `app.json` match the pre-refinement snapshot. Installed Expo is **57.0.27**, Router **57.0.25**, React Native **0.86.3**.

## Validation

- Reviewed every changed file against the pre-refinement snapshot.
- `npx expo lint` — passed.
- `npx tsc --noEmit` — passed.
- `npm test` — **43 passed, 0 failed**, including seven new tests. Node prints the existing module-type detection warning; no test failure accompanies it.
- `npx expo-doctor` — **21/21 passed**.
- `npx expo export --platform all --output-dir .expo/navigation-titles-export` — iOS, Android, and web passed; old public route URLs remain in the export. Existing color-environment warnings are non-failing.
- Browser checks with synthetic data: SOAP title add/remove; new-entry save returning to the list; existing-entry save; Church rename/remove and Save Changes returning to its record; practice title independent of Scripture; writing preserved through tab switches; Journal/History edits visible in both views with the original response available; correct tabs from nested routes and direct links; browser close/reopen restored stored entries and SOAP position.
- At a 390 × 844 viewport, title editing and navigation were visually inspected. At 200% browser zoom the tabs wrap and writing/save controls remain reachable by scrolling. This does not replace native system-text testing.
- The title editor's automated WCAG A/AA browser audit reported **0 violations** (25 passing checks). No browser runtime errors were reported during the final checks. An earlier Journal-list audit also reported 0 violations.

Documentation consulted: [Expo SDK 57](https://docs.expo.dev/versions/v57.0.0/), [Router SDK API](https://docs.expo.dev/versions/v57.0.0/sdk/router/), [nested navigators](https://docs.expo.dev/router/advanced/nesting-navigators/), [tabs](https://docs.expo.dev/router/advanced/tabs/), [router settings](https://docs.expo.dev/router/advanced/router-settings/), [keyboard handling](https://docs.expo.dev/guides/keyboard-handling/), [SQLite SDK 57](https://docs.expo.dev/versions/v57.0.0/sdk/sqlite/), and [React Native 0.86 accessibility](https://reactnative.dev/docs/0.86/accessibilityinfo). The existing SDK-57-compatible screen-removal hook was retained.

## Physical-device checks still required

1. Upgrade an existing iPhone and Android install without clearing app storage. Confirm all prior Journal, Church, and History records remain available.
2. Add, change, and remove each type of title; verify confirmation, fallback heading, list text, original dates, and persistence after an app restart.
3. Type with the keyboard open and immediately change tabs or use Back. Return and confirm the latest text, active tab, and expected section. Check keyboard dismissal, safe areas, Save visibility, Android hardware Back, and iOS back gestures.
4. Save a new SOAP entry and an existing entry; confirm one record in the correct list. Edit a practice response through Journal and History and verify its original remains accessible.
5. Test VoiceOver/TalkBack focus, title-save announcements, tab labels/selected state, maximum system text, and long notes. Browser zoom and axe cannot confirm native behavior.
6. Start a breathing guide, switch tabs, and return; confirm it has stopped. Repeat with reduced motion enabled.

The established privacy limits remain: SQLite uses operating-system/device protections, not independent application encryption. No private content is transmitted or logged. Abrupt process termination may still interrupt a pending debounce/write; ordinary app navigation waits for saves. Native device checks are outstanding, with no known failing automated checks.
