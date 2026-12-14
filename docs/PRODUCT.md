# Faithfully Wired — Product Specification

## Product Summary

Faithfully Wired is a Christian discipleship app designed first for autistic and ADHD Christians.

It helps users engage in Scripture, prayer, reflection, worship, and church participation without treating executive dysfunction, distraction, sensory overload, inconsistent routines, or limited capacity as spiritual failure.

The app should feel calm, private, low-pressure, and easy to re-enter after absence.

Core principle:

> Executive dysfunction must never be treated as lack of faithfulness.

---

## Primary Users

Faithfully Wired is designed first for:

- autistic Christians
- Christians with ADHD
- Christians with both autism and ADHD
- Christians who struggle with executive function, overwhelm, attention, initiation, or consistency

The app may also be useful to Christians without a formal diagnosis who experience similar barriers.

The product should never infantilize neurodivergent users.

---

## Product Goals

Faithfully Wired should help users:

1. begin spiritual practices when initiation is difficult
2. engage at a depth appropriate to their current capacity
3. return after missed days without shame
4. remember and reflect on Scripture
5. capture prayer and journal reflections privately
6. participate in church with less cognitive, social, and sensory friction
7. develop meaningful patterns of Christian discipleship without gamified pressure

---

## Core Product Principles

### Capacity before intensity

The app should ask what the user can realistically engage with today rather than assuming equal capacity every day.

Possible capacity levels:

- Very little
- I can engage
- I want to go deeper

Different capacity levels should change the depth of engagement, not define different levels of faithfulness.

### Returns, not streaks

Faithfully Wired must not use broken streaks.

Missing a day:

- does not reset progress
- does not trigger a warning
- does not create a backlog
- does not require a grace-day mechanic
- does not imply spiritual failure

The app may instead track "Returns": occasions when the user comes back and engages again.

Example:

> You returned 12 times this month.

A gap is simply a gap.

### Privacy by default

Prayer entries, journal entries, capacity check-ins, and personal reflections are private by default.

No social feed is part of the MVP.

No content should be shared automatically.

### Scripture must remain distinct

Biblical text must always be clearly distinguishable from:

- commentary
- devotional writing
- application prompts
- AI-generated material
- summaries
- user-generated content

The interface must never make generated or interpretive material appear to be Scripture.

### Low cognitive load

The app should minimize:

- unnecessary choices
- crowded screens
- excessive notifications
- competing visual elements
- long setup flows
- guilt-based reminders
- artificial urgency

Every screen should make the next action easy to identify.

---

# MVP

The first usable version of Faithfully Wired consists of five primary experiences.

## 1. Home / Capacity Check

The home screen should make starting easy.

The primary prompt is:

> How much capacity do you have right now?

Initial options:

- Very little
- I can engage
- I want to go deeper

The user should be able to begin an appropriate spiritual practice with very few taps.

The home screen should not resemble a productivity dashboard.

---

## 2. Today's Practice

Today's Practice provides Scripture-centered engagement adapted to the user's chosen capacity.

### Very little

Target: approximately 2–5 minutes.

Example flow:

1. read a short Scripture passage
2. answer one simple reflection question
3. optionally write one sentence of prayer

### I can engage

Target: approximately 5–15 minutes.

Example flow:

1. read the passage
2. observation prompt
3. application/reflection prompt
4. prayer prompt

### I want to go deeper

Provides more extensive engagement such as:

- literary context
- observation prompts
- interpretation prompts
- cross-reference opportunities
- fuller journaling
- extended prayer or reflection

The MVP may initially use placeholder/local Scripture content while licensing and long-term Scripture sourcing are resolved.

---

## 3. Returns

Returns replaces conventional streak mechanics.

The app may record:

- engagement dates
- number of returns in a period
- recent participation history

It must not:

- display a broken streak
- show failure language
- punish gaps
- create overdue devotional content
- encourage compulsive completion

Possible language:

> You returned 8 times this month.

> Welcome back.

Avoid language such as:

> You lost your streak.

> You missed 4 days.

> Get back on track.

---

## 4. Journal

The journal is private and simple.

Manually created entries use SOAP journaling, one section at a time.

The sequence is:

- Scripture
- Observation
- Application
- Prayer

Every section is optional. An entry with writing in any number of sections is a valid record, and any entry may be revisited and expanded later. Entries are not labeled complete or incomplete.

Journal design should prioritize writing over organization features.

### Implemented local Journal (Milestone 4)

A journal entry is allowed to keep growing after the moment in which it was created.

- Journal opens with a concise SOAP explanation, one primary New Journal Entry action, and uniform entries newest first. Rows contain only the creation date and an optional title. There is no special Continue Writing treatment. Editing an older entry preserves its date and position; it does not move it above newer entries.
- New Journal Entry opens directly at Scripture. SOAP shows Scripture, Observation, Application, and Prayer one section at a time, with Back/Next controls. Every field and the title are optional; moving between sections never requires a response. The manual-format choice has been removed.
- SOAP's Scripture field is private user writing, not an app-provided or validated Bible quotation. No lookup, parsing, or translation selection is performed.
- Writing saves automatically on this device. On a new entry's Prayer section, Save & Return to Journal saves all current writing and returns to the list. Reopened entries have Save Changes, which also saves and returns to Journal. Leaving at any section preserves writing without a Draft/Finished workflow or a warning about unanswered sections. An explicit Edit Title action lets users add, change, or remove an optional title; Save Title confirms the change and updates the heading and list without changing the entry's writing or creation date.
- Existing prototype freeform entries retain their exact stored content and remain readable and editable in their original form. New freeform creation and freeform-to-SOAP conversion are removed. Existing writing is never automatically placed into Scripture or another SOAP field.
- Every completed Today's Practice appears in Journal, including Finish here for today. Existing completed practices are included when upgrading from Milestone 3. Merely leaving a resumable practice does not create a Journal entry. A practice entry's default title is its Scripture reference, but changing its Journal title never changes the practice metadata.
- Practice entries link to their original session and responses. Continuing to edit them preserves the original responses; History can still display those originals. Only entered responses are shown, without empty prompt sections or completion rankings.
- Every entry supports multiple optional, dated follow-up reflections beneath its main writing. Follow-ups can be edited later without changing the original entry. Practice follow-ups are the same notes in History and Journal.

History answers “What practice sessions have I done or left available to resume?” Journal answers “What have I written, prayed, reflected on, and continued thinking about?” Completed practices belong in both views. History remains session-oriented; Journal remains reflection-oriented. Returns remains an unresolved engagement concept, with no metric introduced here.

All Journal data stays in the existing local SQLite database. This prototype relies on operating-system/device protections and does not provide independent database encryption. There is no synchronization, deletion, search, export, sharing, or AI processing in this milestone.

The MVP does not need:

- public sharing
- community comments
- follower systems
- complex tagging
- AI interpretation of entries

---

## 5. Church Mode

Church Mode helps Christians participate in gathered worship according to their actual capacity. It does not measure how successfully someone performed church.

### Implemented local Church Mode (Milestone 5A)

Opening Church creates nothing. Begin Church Mode starts a visit at Prepare. Open Sermon starts one at Sermon without requesting the microphone. The landing page identifies a resumable visit by date, time and stage, with separate new-visit actions and a way back to the recording owner. Older visits remain in Church Journal.

One stage is shown at a time, in this predictable sequence:

1. Prepare
2. Arrive
3. Worship
4. Sermon
5. Fellowship
6. Decompress

### Prepare

Practical supports come first. A reminder groups the ones chosen for this visit. Saving a personal option makes it reusable and offers a separate choice to use it now. New visits start with nothing selected. Historical labels stay intact. Sleep, preparation notes and adding an option are independent and optional. Sleep never drives suggestions.

### Arrive

“You can take a moment to settle in.” Continue to Worship is immediately available. Chosen supports appear when present. An optional breathing guide offers a gentle rhythm of approximately four seconds in and six seconds out, without breath holding. It begins only when requested and has Pause and Stop controls. Reduced motion uses text cues, and leaving the stage or backgrounding stops motion. Users may breathe at their own pace, skip it, or continue whenever they wish.

### Worship

“Be present as you're able.” This stage has no questions, writing, timer, or tasks. Selected preparation supports appear quietly near the lower part of the content; no reminder appears when none were selected.

### Sermon

Sermon Notes provides one large, optional, freeform field with “Write down anything you want to remember.” It autosaves locally and supports references, statements, questions, or personal thoughts without parsing or reorganizing them.

Only Start Recording can initiate capture. The app explains local microphone use and asks people to get permission and respect church policy and applicable law. Checking or retrying access and returning from device settings never initiate recording. Notes remain usable after denial. Android may need permission for its recording notification. The persistent Stop control follows the user across screens. Leave, stage changes and tab switches can keep recording. Stop and go to Fellowship ends capture before moving on. Stopping is independent of saving writing. The app keeps each segment separate and identifies interruptions without promising continuity.

Church Journal offers playback on iOS and Android. The user chooses Play, Pause, a point on the timeline, a minute and second, or Back 10 seconds. Nothing plays on opening. Confirmed Delete Recording removes only the selected file. Notes, titles, the visit and other recordings stay. Files stay local. There is no automatic deletion or upload. Sustained capture requires physical-device testing. Web supports writing only.

On supported installed iPhones, the recording control offers US English transcription and draft notes after Stop. The choice starts selected each app launch and stays visible before capture. People can turn it off before Start. Missing speech files require an explicit download. The app can record without them. Recognition runs on this device and may miss or change words. Up to six draft notes quote the automatic transcript verbatim. They may omit context. Check the recording before relying on a phrase. The app never interprets a passage, supplies new teaching or edits the user's words. Church Journal keeps automatic text with its recording and allows separate confirmation to delete that text.

### Fellowship

A polite exit line is available immediately. Joining, starting and ending examples are optional at every capacity. Very little, I can engage and I want to go deeper remain independent of sleep, Today’s Practice and post-service state. Writing is optional. Staying and leaving are both valid choices.

### Decompress

Quiet rest is enough. Save and close is available immediately. Breathing, a check-in, reflection and personal decompression supports open independently. Closing a section preserves what the user entered. No debrief, diagnosis or causal inference is involved.

### Saving, revisiting, and Church Journal

- Notes, check-ins, supports, and the current stage save locally. Back/Continue and Choose a stage allow revisiting or skipping without required answers, percentages, or stage-completion tracking.
- Leave for later keeps a visit resumable. Save and close stops any recording owned by the visit, waits for both saves and ends the visit. Church Journal then offers Open saved record for that visit, even when it is older.
- Church Journal is separate from SOAP Journal and Practice History. Visits show date, time, optional title, availability to resume and an audio details count where relevant. Earlier visits are ordered newest first. No writing previews or claims about playback appear in this list.
- Church Journal records offer Edit Title and Save Title. A personal title is optional and separate from the session date, check-ins, and notes. Without a title, the list uses the date and time and the detail heading uses Church Session.
- Records show available sermon notes, preparation information, fellowship reflections, and after-church content verbatim, omitting empty sections. Edit Church session reuses the stages; Save Changes saves and returns to the updated record. Creation and end dates are preserved; edits update the modification time without reopening an ended session.
- No session deletion, attendance metric, precise location or external transmission is introduced. Milestone 5B-1 permits confirmed deletion of an individual recording and uses Android's system recording notification for its microphone foreground service. No engagement or push notifications are added. Existing local-device privacy limitations apply to both writing and audio.

### Future boundaries

The approved extension to local recording covers only on-device sermon transcription and automatic excerpts. Prior visits and interrupted captures require a separate request for transcription. The app makes no observations or inferences about personal patterns. Milestone 5C remains out of scope.

---

# Navigation

Settings explains local storage, device protection, possible OS backups, uninstall risk, microphone access and individual audio deletion. It makes no promise of app-level encryption, complete erasure or cloud recovery.

The initial app should remain simple.

Likely primary destinations:

- Home
- Journal
- Church
- History
- Settings

History is the navigation and screen label. Returns remains the product concept for recognizing renewed engagement without streaks.

In Milestone 3, History records device-local practice sessions, newest first. It records engagement; it does not grade it. Finishing at any point creates the same kind of saved reflection. Leaving preserves a practice with a Continue action. Before beginning another practice, the user may resume the most recently active practice or start a new one; older practices remain stored.

Saved reflection details show the passage reference, translation, capacity, and the user's own responses. Later follow-up reflections stay separate and are shared with Journal. Deliberately editing a saved response keeps its original available. There are no Returns counts, scores, streaks, missing-step labels, deletion controls, or synchronization in this milestone. The broader Returns concept remains unresolved and unchanged.

Navigation should be recognizable and predictable.

One primary tab bar stays visible while browsing or editing Journal, Church Journal, Church stages, and History records. Switching tabs waits for current writing to save and preserves the nested navigation position where practical. Today's Practice remains a focused screen with a clear Leave/Return Home action. Explicit Journal saves return directly to Journal; Church session edits return to their record. No repeated Back sequence is needed to recover the tabs.

Do not add destinations unless they support an approved MVP requirement.

---

# Notifications

Notifications are not required for the first local MVP.

When notifications are introduced later:

- they must be optional
- they must not use shame
- they must not warn about streak loss
- they must not imply that God is disappointed with the user
- they should be easy to disable

---

# Artificial Intelligence

Local speech recognition for optional sermon recordings is the sole approved machine learning use. Draft notes use sentence selection. No remote model service is involved.

Do not add:

- chatbots
- generated devotionals
- AI spiritual advisors
- AI journal analysis
- automated theological interpretation

until explicitly approved.

Potential future AI uses may include:

- breaking an engagement activity into smaller steps
- adapting content to available capacity
- helping organize sermon notes
- summarizing user-selected personal notes
- providing executive-function assistance

AI must never present itself as:

- Scripture
- divine revelation
- God's voice
- pastoral authority
- spiritual certainty

---

# Monetization

Monetization is not part of the initial local MVP.

Future business model may include:

- free core experience
- optional individual subscription
- annual subscription
- church or ministry licensing

Do not add:

- advertisements
- paywalls
- subscription code
- purchase prompts

until explicitly approved.

---

# Explicit MVP Non-Goals

Do not implement the following without explicit approval:

- social network
- public profiles
- accountability partners
- messaging
- prayer-request feeds
- church directories
- dating features
- leaderboards
- streaks
- points
- badges
- competitive gamification
- AI chatbot
- subscriptions
- advertisements
- church administration software
- full Bible-study software
- cloud transcription or generative sermon interpretation
- audio recording beyond the approved local sermon capture in Milestone 5B-1
- pastoral counseling functionality
- mental-health diagnosis or treatment
- theological debate tools

A good idea is not automatically an MVP feature.

---

# Product Tone

Faithfully Wired should communicate:

- calm
- dignity
- clarity
- warmth
- theological seriousness
- permission to engage within real limitations

Avoid language that sounds:

- childish
- therapeutic for its own sake
- corporate
- overly cheerful
- guilt-driven
- productivity obsessed
- patronizing

The user should feel that the app understands difficulty without defining the user by difficulty.

---

# MVP Success Criterion

The first meaningful product question is:

> Does Faithfully Wired make it easier for a neurodivergent Christian to begin, engage in, and return to Christian spiritual practices?

Before adding backend infrastructure, subscriptions, AI, or significant feature expansion, the local MVP should be usable enough to test that question.

---

# Product Change Rule

Codex must not add new product features merely because they are common in similar apps.

If a requested implementation would materially expand the product beyond this specification, stop and ask for approval before implementing it.
