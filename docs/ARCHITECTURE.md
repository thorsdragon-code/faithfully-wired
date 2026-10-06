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

## Today's Practice prototype (Milestone 2)

- The root stack contains the existing `(tabs)` group and `/practice`. Grouping does not change the five tab URLs. Practice opens above the tabs and leaves Home's capacity selection mounted.
- Home passes only a validated capacity identifier in route parameters, after an explicit Begin action. Missing or invalid identifiers lead back to Home to choose; they do not silently choose a capacity.
- `src/features/practice` owns the ordered steps and screen-local session state. Responses survive backward/forward movement and finishing, so the completion screen can show a reflection summary for manual screenshots. The summary displays non-empty answers verbatim in practice order, alongside the passage reference, translation, and capacity. Responses are discarded when the session is left, including returning Home. No responses enter route parameters, storage, logs, or a network request.
- Step data distinguishes Scripture, explanatory context, reflection prompts, and prayer prompts. User responses are separate state keyed by step ID.
- `scripture.ts` provides the public-domain World English Bible text of Matthew 11:28–30 through `getScripturePassage`, with publisher and licensing URLs. UI components receive passage data so the fixture lookup can later be replaced by an approved Scripture provider.
- Each step resets the scroll position and places accessibility focus on its heading. Practice uses the shared screen's keyboard avoidance and full safe-area insets; the tab screens retain their existing layout.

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
