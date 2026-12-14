# Faithfully Wired — Design System and UX Principles

## Design Goal

Faithfully Wired should feel calm, clear, warm, and low-stimulation.

The interface should reduce cognitive load rather than compete for attention.

The app should feel appropriate for adults and should never look childish, overly clinical, or like a productivity dashboard.

Primary design principle:

> The user should always be able to tell what to do next without scanning the entire screen.

---

# Overall Visual Character

Faithfully Wired should feel:

- calm
- warm
- uncluttered
- grounded
- readable
- spacious
- intentional
- mature

Avoid:

- bright gradients
- neon colors
- excessive animation
- busy illustrations
- visual clutter
- dense dashboards
- achievement graphics
- confetti
- streak flames
- badges
- excessive icons
- decorative elements without functional purpose

The visual system should support contemplation rather than stimulation.

---

# Color Direction

Use a restrained, warm palette.

Preferred direction:

- warm off-white or soft neutral backgrounds
- charcoal or deep neutral primary text
- muted earth tones
- subdued blue, green, or clay accents
- gentle contrast rather than harsh contrast

Avoid:

- pure white backgrounds when a warmer neutral is appropriate
- large areas of pure black
- highly saturated accent colors
- red for missed activity or inactivity
- green/red success/failure coding for spiritual engagement

Color must never be the only method used to communicate meaning.

All final color choices must meet accessibility contrast requirements.

---

# Dark Mode

Dark mode should be supported eventually.

Dark mode should use:

- deep warm-neutral backgrounds
- comfortable off-white text
- restrained accents
- reduced glare

Avoid pure black unless technically necessary.

Dark mode should preserve the same calm visual hierarchy as light mode.

---

# Typography

Typography should prioritize readability.

Use a clean, highly legible system or accessible sans-serif font for interface text.

Avoid:

- decorative fonts for body text
- condensed fonts
- thin font weights
- excessive capitalization
- very small text
- long italicized passages

Scripture may receive subtle typographic distinction, but it must remain highly readable.

Recommended hierarchy:

- Screen title: clear and prominent
- Section heading: clearly subordinate to title
- Body text: comfortable reading size
- Supporting text: readable and secondary, not tiny
- Button text: concise and immediately understandable

Use consistent typography rather than many sizes and weights.

---

# Spacing

Generous spacing is a core accessibility feature.

Screens should have:

- comfortable margins
- visible separation between sections
- sufficient space between tap targets
- limited information density

Prefer fewer elements with more breathing room over many compact elements.

Do not attempt to maximize information visible above the fold.

Scrolling is preferable to crowding.

---

# Touch Targets

Interactive elements must be comfortably tappable.

Minimum target size should follow current iOS and Android accessibility guidance.

Buttons should not be placed too close together.

Do not rely on small text links for important actions.

Primary actions should be visually obvious.

---

# Navigation

Navigation must be predictable.

The user should not need to remember where features are located.

Preferred primary navigation:

- Home
- Journal
- Church
- History
- Settings

History is the navigation and screen label. Returns remains the product concept for recognizing renewed engagement without streaks.

Use familiar platform conventions.

Avoid:

- hidden navigation
- gesture-only navigation
- deeply nested menus
- multiple competing navigation systems
- frequently changing navigation layouts

Back behavior must be predictable.

Keep one primary tab bar visible through ordinary list, detail, and editing screens, including Church stages. Only focused Today's Practice uses the full-screen layout, with an obvious exit. Nested screens keep their owning tab selected. Save current writing before switching tabs; the tab bar owns the bottom safe-area inset. Tab selection has both a selected accessibility state and a visible underline.

---

# Screen Hierarchy

Each screen should have one obvious primary purpose.

Prefer:

1. screen title or orienting question
2. primary content
3. primary action
4. optional secondary content

Avoid placing several equally prominent actions on the same screen.

If the user must make a decision, present only the choices necessary for that decision.

---

# Home Screen

The home screen should not resemble:

- a dashboard
- task manager
- habit tracker
- analytics screen

The primary experience should center on:

> How much capacity do you have right now?

Initial options:

- Very little
- I can engage
- I want to go deeper

These options should feel like neutral descriptions, not ranked levels.

Avoid visual cues implying:

- Very little = bad
- Deeper = better
- High capacity = more faithful

All capacity choices are valid.

---

# Buttons

Button labels should describe what will happen.

Prefer:

- Begin
- Continue
- Save Entry
- Open Church Mode
- Finish for Today

Avoid vague labels such as:

- Go
- Submit
- Next

unless context makes their meaning completely obvious.

Primary buttons should be visually stronger than secondary actions.

Do not use aggressive call-to-action language.

---

# Cards

Use cards only when they meaningfully group related information.

Cards should:

- have subtle boundaries
- use moderate corner rounding
- avoid heavy shadows
- avoid creating dozens of competing visual containers

Do not turn every piece of content into a card.

---

# Icons

Icons should reinforce clear labels.

Avoid icon-only controls for important actions unless the meaning is universally understood and accessibility labels are provided.

Prefer simple line icons.

Do not use decorative icons excessively.

---

# Motion

Motion should be minimal and purposeful.

Allowed uses may include:

- gentle screen transitions
- subtle state changes
- small confirmation animations
- an explicitly started, optional Church breathing guide, with a text-only reduced-motion alternative

Avoid:

- bouncing
- pulsing
- flashing
- autoplay animation
- confetti
- gamification animation
- unnecessary parallax
- motion that delays interaction

Respect reduced-motion operating-system preferences.

No essential information should depend on animation.

---

# Notifications and Urgency

The visual system must not create artificial urgency.

Avoid:

- red notification badges for spiritual practices
- countdown timers
- overdue labels
- warning symbols for missed days
- streak expiration indicators
- urgent colors for inactivity

Spiritual engagement is not an emergency.

---

# Returns

The Returns experience should communicate continuity rather than performance.

Appropriate presentation:

> You returned 8 times this month.

A calendar or history view may show engagement days neutrally.

Do not visually mark missed days as failures.

Avoid:

- red gaps
- X marks
- broken-chain imagery
- lost streak indicators
- negative statistics

---

# Scripture Presentation

Scripture must always be visually identifiable as Scripture.

A Scripture block should include:

- passage reference
- biblical text
- translation identification when applicable

Scripture styling must differ clearly from:

- reflection prompts
- commentary
- application material
- user journal content
- AI-generated content

Do not use quotation styling alone to distinguish Scripture.

The interface must not make generated text look like biblical text.

---

# Today's Practice

Today's Practice should be sequential and low-friction.

Prefer showing one meaningful step at a time when that reduces overwhelm.

Examples:

1. Read
2. Notice
3. Reflect
4. Pray

Do not create the feeling of a long checklist.

Users should always be allowed to finish early.

No practice should end with language implying the user failed to complete enough.

---

# Journal

The journal screen should prioritize writing.

The writing field should be visually dominant.

Structured prompts should be optional and easy to ignore.

Avoid:

- excessive metadata
- mandatory categories
- complex tagging
- multiple required fields
- crowded toolbars

Saving should be obvious and reliable.

The user should never wonder whether an entry was saved.

Entry headings offer a labeled Edit Title action. Titles remain optional; Save Title gives a readable confirmation and keeps canonical Scripture/session metadata separate. New Journal saves return to the list. Save Changes returns to the list or updated record with the primary tabs still visible.

---

# Church Mode

Church Mode should be especially low-stimulation.

Primary stages:

- Prepare
- Arrive
- Worship
- Sermon
- Fellowship
- Decompress

During the sermon, visual distractions should be reduced further.

Sermon keeps one freeform field with “Write down anything you want to remember.” Large type adds a Write notes shortcut. Start Recording appears above the field on native devices. During capture the root banner owns the timer and the single persistent Stop action. The compact version prioritizes Mic on and Stop above the keyboard. Recording outcomes are announced once, without pulsing or live timer announcements. Controls for leaving or changing stages name continued recording. Stop and go to Fellowship is prominent before conversation.

On supported iPhones a labeled checkbox before Start controls local speech processing. Changing stages preserves the choice. Speech setup, progress and failures never block writing, Stop or close. Keep the transcript collapsed until requested. Distinguish automatic transcript, draft excerpts and personal writing by heading and explain that recognition errors can change meaning. Neither automatic text nor private writing belongs in a list preview. Deleting audio and deleting automatic text require distinct confirmations.

Each stage starts at a focused heading, with Choose a stage and Leave for later nearby. Continue and Back keep their predictable order. Prepare leads with supports and shows selected items together. Arrive and Worship show the chosen supports, with a direct way to continue. Fellowship offers the exit line before any capacity choice. Decompress starts with quiet rest and Save and close. Optional sections open independently and keep responses when hidden.

Arrive and Decompress reuse the same optional breathing guide. Motion starts only after an explicit action, never flashes, and stops on pause, stop, stage exit, screen exit, or backgrounding. Inhale/exhale text remains available without following the visual. Reduced motion uses text only. No sound, vibration, breath holding, countdown, or automatic stage advance is used.

Church Journal identifies visits by date and time, with an optional title and audio details. User writing stays separate from SOAP Journal. Play, Pause, time entry and Back 10 seconds supplement the adjustable timeline. Individual deletion explains what stays and asks for confirmation. Save Changes returns to the updated record. At large text sizes, headers can scroll with the content and the tab bar scrolls horizontally to leave room for writing.

---

# Accessibility

Accessibility is a foundational requirement.

The app should support:

- screen readers
- dynamic text sizing
- sufficient contrast
- reduced motion
- large touch targets
- semantic labels
- keyboard accessibility where relevant
- clear focus behavior
- readable error messages

Do not rely exclusively on:

- color
- position
- animation
- iconography

to communicate important information.

Test interfaces at increased text sizes.

Content should remain usable when system font size is enlarged.

---

# Neurodivergent UX Principles

## Reduce working-memory demands

Do not require users to remember previous choices unnecessarily.

Keep relevant information visible when possible.

## Reduce decision load

Do not present optional choices merely because they could exist.

Prefer sensible defaults.

## Support task initiation

The first meaningful action should require very little effort.

## Support re-entry

If the user leaves midway through something, returning should be understandable.

Do not punish abandoned sessions.

## Make state visible

If something is saved, selected, completed, or currently active, make that state obvious.

## Avoid ambiguity

Labels and instructions should be concrete.

Do not rely heavily on subtle social language, clever wording, or hidden meaning.

---

# Error Messages

Errors should explain:

1. what happened
2. whether anything was lost
3. what the user can do next

Prefer:

> We couldn't save this entry. Your text is still here. Try again when you're ready.

Avoid:

> Error 503.

Avoid blaming language such as:

> You entered something incorrectly.

---

# Loading States

Loading indicators should be calm and clear.

Avoid indefinite-looking spinners when possible.

If an action could take noticeable time, explain what is happening.

Never create fake progress indicators.

---

# Empty States

Empty states should be neutral and useful.

Example:

> No journal entries yet.

> When you want to write something down, your entries will appear here.

Avoid:

> You haven't started journaling!

Avoid language that creates pressure to fill the app with activity.

---

# Confirmation Language

Successful completion should be acknowledged calmly.

Prefer:

> Saved.

> You're done for today.

> Your note is here when you return.

Avoid:

> Amazing job!

> You're crushing it!

> Keep the streak alive!

The app should not sound like a motivational productivity coach.

---

# Responsive Design

The primary target is mobile.

Design first for:

- iPhone
- common Android phone sizes

Interfaces should adapt gracefully to different screen sizes.

Tablet optimization may come later.

Avoid layouts that depend on one exact device size.

---

# Design Tokens

Codex should create reusable design tokens rather than hard-coding visual values throughout components.

At minimum, centralize:

- colors
- spacing
- border radius
- typography
- shadows
- touch-target sizing

Components should reference the design system.

Do not scatter arbitrary visual constants throughout the codebase.

---

# Reusable Components

Prefer reusable components for recurring interface patterns, such as:

- Screen
- PrimaryButton
- SecondaryButton
- CapacityOption
- ScriptureBlock
- ReflectionPrompt
- TextInput
- SectionHeader
- EmptyState

Do not over-engineer a component library before the MVP needs it.

---

# Design Change Rule

Codex must not introduce a substantially different visual language without explicit approval.

When uncertain, choose the option that is:

1. calmer
2. clearer
3. simpler
4. more accessible
5. less cognitively demanding

Visual novelty is not a product goal.
