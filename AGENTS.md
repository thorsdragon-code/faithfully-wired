This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Faithfully Wired Project Instructions

Before making substantive changes, read:

- `docs/PRODUCT.md`
- `docs/DESIGN.md`
- `docs/ARCHITECTURE.md`
- `docs/THEOLOGY.md`

These documents define the approved product, UX, architecture, and theological boundaries for Faithfully Wired.

If these project instructions conflict with generic implementation conventions, preserve the Faithfully Wired requirements unless doing so would create a technical or security defect. If a genuine conflict exists, explain it before changing the architecture or product behavior.

### Product Identity

Faithfully Wired is a Christian discipleship app designed first for autistic and ADHD Christians.

Its central product principle is:

> Executive dysfunction must never be treated as lack of faithfulness.

Design and implementation decisions should reduce cognitive load, shame, unnecessary choices, and artificial urgency.

The app must treat neurodivergent users as competent adults.

### Current Development Phase

We are currently building a local-only MVP.

Do not add any of the following unless explicitly requested:

- Supabase
- authentication
- cloud synchronization
- RevenueCat
- subscriptions
- paywalls
- OpenAI or other AI APIs
- analytics services
- push notifications
- advertisements
- social features
- public profiles
- messaging
- accountability systems

Do not build infrastructure for hypothetical future requirements.

### Approved MVP Features

The MVP is limited to:

1. Home / Capacity Check
2. Today's Practice
3. Returns
4. Journal
5. Church Mode

Do not add other product features merely because similar apps commonly contain them.

### Capacity

The initial capacity choices are:

- Very little
- I can engage
- I want to go deeper

These represent available capacity, not spiritual rank.

Never visually or verbally imply that higher capacity means greater faithfulness.

### Returns

Faithfully Wired uses Returns instead of streaks.

Never implement:

- streak counters
- broken streaks
- streak repair
- missed-day warnings
- penalties for inactivity
- overdue spiritual practices
- backlog accumulation
- guilt-based re-engagement

A gap is simply a gap.

### Privacy

Prayer, journaling, capacity information, and personal reflections are private by default.

Do not log private user content unnecessarily.

Never send private content to third parties unless a future approved feature explicitly requires it and the architecture has been reviewed.

### Scripture

Scripture must always remain distinguishable from:

- commentary
- devotional content
- application
- reflection prompts
- user writing
- generated content

Do not add substantial copyrighted Bible text without confirming that the project's licensing permits it.

During development, use approved samples, placeholders, or appropriately licensed/public-domain content.

Never fabricate a Scripture quotation.

### Theology

Follow `docs/THEOLOGY.md`.

Do not invent theological content merely to fill UI space.

Never make the application speak as God, Jesus, or the Holy Spirit.

Never imply that the app:

- receives revelation
- knows God's hidden will
- replaces pastoral care
- possesses spiritual authority

Where a theological issue is unclear or contested, flag it rather than silently choosing a position.

### UX

Follow `docs/DESIGN.md`.

Prefer interfaces that are:

- calm
- warm
- uncluttered
- predictable
- accessible
- low-stimulation
- easy to re-enter

Every screen should make the next meaningful action easy to identify.

Avoid:

- gamification
- confetti
- artificial urgency
- excessive animation
- dense dashboards
- childish styling
- motivational-productivity language
- unnecessary notifications

### Accessibility

Accessibility defects are functional defects.

Reusable interactive components should account for:

- semantic accessibility roles
- accessible labels
- dynamic text sizing
- adequate touch targets
- contrast
- reduced motion
- screen-reader use

Do not defer accessibility until final polish.

### Architecture

Follow `docs/ARCHITECTURE.md`.

Prefer the simplest implementation that safely satisfies the current requirement.

Do not introduce a new framework, service, state-management library, backend, database, analytics platform, or architectural layer without an actual need.

Route files in `src/app/` should remain lightweight.

Reusable UI belongs outside route files.

Feature-specific logic should remain near its feature.

### Dependencies

Add dependencies conservatively.

Before adding one:

1. check whether Expo already provides the capability
2. confirm compatibility with the installed Expo SDK
3. determine whether the requirement can be solved simply without another dependency
4. prefer maintained Expo-compatible libraries

Use `npx expo install <package>` for Expo/React Native dependencies as specified above.

### Secrets

Never commit:

- API keys
- passwords
- access tokens
- service-role keys
- signing credentials

Never place server secrets in client-visible Expo configuration.

If a secret is accidentally committed, treat it as compromised.

### Scope Control

When asked to complete a specific milestone:

- make only changes needed for that milestone
- do not begin the next milestone automatically
- do not silently implement future features
- do not refactor unrelated working code without a concrete reason

If an appealing feature falls outside the approved scope, mention it rather than implementing it.

### Completion Requirements

Before declaring coding work complete:

1. review the changed files
2. run `npx expo lint`
3. run `npx tsc --noEmit`
4. run any relevant tests
5. fix failures caused by the work
6. report what changed
7. report validation performed
8. report any unresolved risks or limitations

Do not hide failing checks.

### Git Safety

Preserve a working `main` branch.

Do not:

- force-push
- rewrite history
- delete branches
- reset destructively
- discard user changes

without explicit approval.

Prefer small, understandable commits representing meaningful milestones.

### Decision Rule

When several implementations are reasonable, prefer the one that is:

1. simpler
2. calmer for the user
3. more accessible
4. more private
5. easier for a solo founder to maintain
6. more compatible with current Expo conventions