# Faithfully Wired | The Sunday experience

**December 14, 2026 · Local MVP review · [Implementation prompt for 6.3 Astra](ASTRA_6_3_PROMPT.md)**

## Decision

**Keep the six stages. Make each useful on its own. Treat dependable, intentional sermon recording as a condition of release.** The strongest reason to return next Sunday is being able to listen without trying to remember every word, then find the part you missed at home. The strongest reason to abandon the app is losing that moment while scrolling, losing the recording itself, or discovering the microphone was still on during a private conversation.

There is a second reason to come back even where recording is prohibited. A person can bring their own supports, participate without assignments during worship, find words when conversation is hard, and leave without having to explain or grade their participation. A successful Sunday might involve opening the app for ten seconds.

These are product judgments based on the working app and code. No participant interviews or repeat-use data were available for this review. The volunteer examples are useful tests for effort, trust and time pressure. Scheduling, team messaging and attendance tracking fall outside this product.

## What happens on Sunday

I walked all six stages in a fresh 375 × 667 web preview at default text size. Positions below are approximate CSS pixels from the top at the initial scroll position. They describe this preview. Native safe areas, keyboards and text settings need separate checks.

| Moment | What earns a return visit | What costs attention | First change to test |
| --- | --- | --- | --- |
| Getting ready | No account, setup or Home capacity answer required. Personal supports are reusable. The user can choose water, earplugs, a familiar seat or a trusted person. | The first Prepare screen showed the sleep question and its four answers. Practical help was below the fold. “Choose a stage” started at **1,623 px**. Adding a custom support saves it as an option but does not select it for today. | Lead with “What might help you today?” Show chosen supports together. Keep sleep, extra writing and adding a support optional and easy to reveal. Make adding versus using today clear. |
| Arriving | A short invitation gives permission to settle. The breathing guide waits for a request and supports reduced motion. | The guide occupies most of the first view, even when unused. The selected seat or trusted person would help here, before worship starts. | Show the person's chosen supports at arrival. Offer breathing as a single optional action and keep the way to Worship visible. |
| Worship | “Be present as you’re able.” No response, moving timer or task is required. My earplugs selection appeared here, and Continue to Sermon was visible. | The app is light-only. Glare may make opening it uncomfortable in a dim sanctuary. More prompts would compete with the service. | Preserve the quiet screen and immediate path to Sermon. Test the warm palette in a dim room before expanding theme scope. |
| Sermon | Native capture and private notes can work together. A persistent Stop control, separate audio segments and interruption handling are strong foundations. Notes work without microphone permission. | With no previous session, the shortcut path from Home is **Church → Begin → Choose a stage → Sermon → Start Recording**, plus scrolling and any OS prompt. The recording risks below matter even after reaching it. | Put “Open Sermon” on Church, with an explicit Start inside. Target three app taps from Home when there is no session ambiguity. |
| Fellowship | The app asks about current social capacity independently. It treats going home as a valid choice. The existing scripts are concrete and adult. | Only “I want to go deeper” reveals the exit line. At “Very little” even the reassurance was below the first view in the preview. A person may need words before they can answer a question. | Show one short exit line immediately. Offer the other scripts on request at any capacity. Make stopping audio before conversation obvious. |
| Winding down | Leave and Resume restored Decompress. Save and close preserved my synthetic sermon note and support in Church Journal. Reflection is optional. | Breathing, three questions, two text fields and five state choices precede close at **1,741 px**. Leave is visible but keeps the session active. The person most ready to finish gets the longest route. | Put “Save and close” first. Let users reveal breathing or reflection independently. A blank response should require no explanation. |
| Listening at home and next Sunday | Church Journal preserves dated records, optional titles, writing and audio. Confirmed audio deletion keeps notes. | Untitled same-day rows look alike. The list gives no hint which contains audio. Playback has Play/Pause but no way to find minute 38 directly. Resume lacks date and stage on the landing page. | Distinguish sessions by time and audio status, support accessible seeking, and label Resume with date and stage. Preserve the separate journal without requiring people to memorize where audio lives. |

## Recording risks in priority order

These findings come from the current source and tests. The web version explicitly offers notes only.

1. **A permission check can start the microphone.** [Recording controls](../src/features/church/audio/recording-controls.tsx#L28) route “Check microphone access” and “Retry microphone access” to the same [start method](../src/features/church/audio/recording-controller.ts#L107) as Start Recording. After a grant, that path proceeds into capture. Make a check an actual check. Only a clearly named recording action should initiate capture.
2. **Ending the session can leave audio running if writing fails.** The [editor](../src/features/church/church-session-screen.tsx#L62) returns on a failed writing flush before calling Stop. The separate persistent Stop remains available. Explicitly requesting stop or close should always attempt to silence the owned microphone, report its actual state, retain unsaved text and offer separate retries. Test close during permission and preparation as well.
3. **Audio can follow the user into fellowship.** Ordinary Leave, switching tabs and changing stages deliberately keep recording. This protects a sermon while taking notes. It also creates an opportunity to capture conversations unintentionally. Keep ordinary navigation predictable. While recording, offer a clear “Stop and go to Fellowship” path and explicitly label the alternative that continues recording. Cover stage jumps and Leave. Never infer that the sermon ended from a timer or location.
4. **A saved file is only part of the promise.** The current [free-space check](../src/features/church/audio/recording-files.native.ts) uses 10 MiB. At the [configured bitrate](../src/features/church/audio/recording-options.ts) a 75-minute sermon needs roughly 36 MB before overhead. Give an early, plain warning if space looks tight. Report observed interruptions honestly. Test intelligibility from a seat, continuity, playback after reopening, and recovery on installed phones. The [project checklist](MILESTONE_5B1_REVIEW.md#exact-physical-device-checklist--outstanding) is still outstanding.

## How the six abandonment risks apply

| Risk | Current assessment |
| --- | --- |
| Login and navigation | No login friction. The Church tab is one tap away. Getting to the right moment inside it is the bottleneck. Begin can prompt again about a previous session even when Resume was already offered. |
| Notifications | Preserve the absence of engagement alerts. The Android recording indicator serves microphone transparency and belongs with capture. [Expo Audio for SDK 57](https://docs.expo.dev/versions/v57.0.0/sdk/audio/) describes the native configuration. |
| Checklist tone | Equal capacity choices, optional writing, quiet worship and no missed-day warnings reinforce dignity. A long optional form can still feel like an assignment. Put the practical benefit before the question. |
| Dead ends | Autosave, revisiting and individual audio deletion are valuable. A person who missed one point still needs to locate it. Make saved audio findable and seekable. Settings currently promises future preferences and offers no help. |
| Overload | One stage at a time works. The biggest gains come from shortening the first view of Prepare, Arrive and Decompress, and revealing social help sooner. Keep stage switching available without scrolling through answers. |
| Unreliable mobile use | SQLite, local audio files and bundled content suit a sanctuary with poor reception. Offline cold launch, sustained recording, Bluetooth, calls, battery, lock screen, large text and screen readers need real devices. No claim about startup speed is warranted yet. |

## Rest of the app and delivery status

- **Home and Today's Practice** support three neutral capacities, early finishing and resumption. The [catalog](../src/features/practice/practice-catalog.ts) currently offers one passage, Matthew 11:28–30, across all three depths. That limits weekday variety. Keep the reviewed sample and preserve its identifier until additional content is approved.
- **History and Journal** support returning without streaks, optional SOAP writing, preserved originals and later follow-ups. History is practice-oriented. There is no separate Returns metric, and the product leaves that decision open. A brief pointer to Church Journal can prevent fruitless searching.
- **Privacy** rests on device protections. Local storage has no separate app encryption. OS backups may include data. Audio deletion is available, while Church session and journal deletion are absent. Explain these limits accurately in the existing Settings space. Review retention, backup and deletion policy before public release.
- **Handoff risk** is immediate. Local HEAD `e39572c` covers practice persistence and History. Journal, Church, recording, route changes and tests include uncommitted and untracked files. Astra needs this working directory or a complete equivalent snapshot. A fresh checkout of that commit omits the main work reviewed here.

## Evidence and release decision

| Check run for this review | Result |
| --- | --- |
| `npx expo lint` and `npx tsc --noEmit` | Both passed. |
| `npm test` | 65 passed, including 22 recording tests. SQLite uses real test databases. The [recorder and files are simulated](../tests/sermon-recording.test.mjs). Node reported a module-type warning. |
| `npx expo export --platform all` | iOS, Android and web exports passed. No installed native binary was tested. |
| Expo Doctor via locally cached CLI | **20/21 passed.** Nine SDK 57 patch mismatches involving Expo, UI, Asset, Constants, Glass Effect, Linking, Router, Splash Screen and SQLite. Recheck before building. No dependencies changed. |
| Small-screen web walkthrough | All six stages, selected support, synthetic note, capacity comparison, Leave, Resume, close and record retrieval verified. No microphone test. |

**Recommendation** — move to an installed-device rehearsal after the recording fixes. Require a 75-minute offline test on each platform using consented test speech, including screen lock, background use, note entry and listening checks at the beginning, middle and end. Test interruptions separately. Keep real sermon reliance on hold until both platforms pass.

Then invite autistic and ADHD Christians, including people who serve on Sundays, to try the app voluntarily on two different Sundays. Give them a late-arrival scenario, a conversation they want to end, and a point to find later. Ask “When did you put the phone away because you had what you needed?” and “When did you put it away because it was too much?” Ask what they reached for the second time. Collect only consented observations and no private writing or audio. Returning voluntarily for a specific need is stronger evidence than completing six stages.
