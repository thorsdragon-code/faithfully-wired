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

AI functionality is not part of the initial MVP.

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

- The root stack contains the existing `(tabs)` group, `/practice`, and `/reflection`. Practice and saved reflection detail open above the tabs. Grouping does not change the five tab URLs.
- Home creates a SQLite session after the explicit Begin action and passes only its validated numeric `sessionId` in route parameters. If a non-completed session exists, an accessible screen offers Resume previous practice or Start new practice. Older sessions are kept. No reflection or prayer text enters route parameters, logs, or network requests.
- `src/features/practice` owns content and the open editor's React state. `use-practice-session.ts` debounces response writes by 500 ms, saves on blur and app backgrounding, and awaits saves before step changes, leaving (including navigation Back), and finishing. A failed navigation save leaves the editor and its text available for retry. Abrupt process termination can still interrupt a pending write; this is not a guarantee against every last-keystroke loss.
- `src/features/history` reads persisted sessions on focus and uses a virtualized list. Completion summaries show only non-empty responses verbatim in practice order. Saved reflection detail uses stored prompt/step snapshots rather than depending on the current practice content.
- Step data distinguishes Scripture, explanatory context, reflection prompts, and prayer prompts. User responses are separate state keyed by step ID.
- `scripture.ts` provides the public-domain World English Bible text of Matthew 11:28–30 through `getScripturePassage`, with publisher and licensing URLs. UI components receive passage data so the fixture lookup can later be replaced by an approved Scripture provider.
- Each step resets the scroll position and places accessibility focus on its heading. Practice uses the shared screen's keyboard avoidance and full safe-area insets; the tab screens retain their existing layout.

### SQLite and migrations

- Expo SDK 57 uses `expo-sqlite` 57.0.4, installed with `npx expo install expo-sqlite`; it is available in Expo Go. There is no ORM or global state library.
- `src/lib/database/database.ts` lazily opens `faithfully-wired.db` and runs `schema.ts`. `PRAGMA user_version` is currently **1**. Future versions add ordered, transactional migrations; do not recreate the database to migrate it. A newer unknown schema is refused without deleting data.
- Foreign keys, WAL, and a busy timeout are enabled. All repository reads and writes share one serial queue: Expo's non-exclusive async transactions must not accidentally include unrelated queries. User text is always bound as SQL parameters. Raw SQL stays inside `src/lib/database`.
- `practice_sessions`: ID, started/updated/completed timestamps, capacity, Scripture reference, translation, content ID, internal status, stable current step ID, and optional internal completion reason (`chosen` or `final`). Both completion reasons produce the same visible saved-practice treatment. `active` and `unfinished` are both resumable; History uses Continue rather than exposing status terminology.
- `practice_responses`: session/step IDs, step kind and label, prompt snapshot, ordering, original text, and timestamps. During an open practice this text is an editable draft; completion freezes it as the original. Late autosaves cannot alter a completed original.
- `response_revisions`: response ID, text, and creation timestamp. Only deliberate Save changes appends a revision; identical saves are no-ops. Detail displays the latest revision and offers View original response. All previous revisions remain stored, without a version-control UI.
- `follow_up_reflections`: one optional editable note per completed session, with its own timestamps. Saving it changes neither the session metadata nor original responses.
- No deletion API or UI is implemented in this milestone.

### Stable content

`practice-catalog.ts` resolves the explicit `matthew-11-28-30-web-v1` identifier. Keep that version's steps, prompts, and passage available when introducing future content versions. Never repoint an old identifier to incompatible content. Unknown content or step IDs cannot silently resume a different practice; the saved data remains intact. Scripture remains separate from context, prompts, and response records.

### Local verification

`npm test` uses Node's built-in test runner and file-backed SQLite (Node 24+); no test framework is installed. The repository accepts the small `LocalDatabase` interface so tests exercise the real schema, transactions, and queries, including a closed/reopened database. Explicit `.ts` imports in this pure boundary allow Node to run TypeScript directly; Metro handles them normally.

The web preview requires WASM support and COOP/COEP headers for [Expo SQLite's alpha web implementation](https://docs.expo.dev/versions/v57.0.0/sdk/sqlite/). `metro.config.js` configures these for development; any future web host would need equivalent headers. SQLite is dynamically imported at first use, which also avoids a development worker-bundling failure with an eager import. Web storage is browser-specific and is not a substitute for native Expo Go validation.

The tab screen layout keeps inactive web tab content mounted but hidden, preventing keyboard focus from reaching covered controls. Native tab rendering is unchanged. The root layout supplies a static web document title for accessibility; it contains no private session data.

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
