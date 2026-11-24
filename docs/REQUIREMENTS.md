# GymBunny — Master Implementation Specification

The original specification is preserved below. The resumed release uses username/password registration with automatic login, no email workflows, and the frozen text-only 302-exercise catalog. See [current implementation status](IMPLEMENTATION_STATUS.md).

## 1. Your role

Act as a senior full-stack software engineer, UI/UX developer, database architect, security engineer, and quality assurance engineer.

Your task is to implement GymBunny according to the following specification.

The project has already undergone requirements gathering and architectural planning. Treat the functional requirements as confirmed. The technology stack and technical approaches are selected architectural recommendations that should be followed unless a material incompatibility is discovered.

Prioritize:

1. Reliability
2. Simplicity
3. Data integrity
4. Maintainability
5. User experience
6. Performance
7. Extensibility

Do not introduce unnecessary features, dependencies, infrastructure, or abstractions.

Do not silently change requirements. Document significant deviations and explain why they are necessary.

## 2. Project overview

**Application name:** GymBunny

**Tagline:** Plan. Train. Progress.

GymBunny is a minimalist, offline-first workout planning and tracking application designed primarily for iPhone users.

It will be delivered as a Progressive Web App that users can access through Safari and install on their iPhone home screen.

The initial intended users are the project owner and their partner. However, users must be able to register independently, and the architecture must support additional users without requiring fundamental changes.

Each user must have a separate, private account.

The application should help users:

- Discover gym exercises.
- Create personalized workout routines.
- Schedule gym sessions.
- Receive relevant exercise suggestions.
- Track weights, repetitions, sets, and durations during workouts.
- Review their workout history and progression.
- Maintain gym attendance streaks.
- Customize the application appearance.
- Use the application without an internet connection after initial setup.

The application must feel like a polished personal fitness companion rather than a complicated enterprise fitness platform.

## 3. Mandatory constraints

- Mobile-first design.
- Prioritize iPhone Safari and installed iOS home-screen web apps.
- Support light mode and dark mode.
- Provide customizable accent colors, explicitly including red.
- Use Apple-inspired minimalism with subtle bunny branding.
- Support full offline core functionality after initial authentication and data download.
- Synchronize changes when internet access becomes available.
- Target zero recurring operating costs.
- Use free hosting and database tiers.
- Do not require paid APIs or paid subscriptions.
- Never activate paid infrastructure without explicit approval.
- Never distribute copyrighted exercise media without appropriate authorization.
- Do not expose private workout records between users.
- Do not use placeholder functionality or fabricated data in production.

## 4. Technology stack

Use the following stack:

| Responsibility | Technology |
|---|---|
| Frontend framework | React |
| Programming language | TypeScript |
| Build tool | Vite |
| Styling | Tailwind CSS |
| Dynamic theming | CSS custom properties |
| Routing | React Router |
| Local database | IndexedDB through Dexie.js |
| Cloud database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| Cloud data access | Supabase JavaScript SDK |
| Server-side atomic operations | PostgreSQL functions where necessary |
| PWA functionality | vite-plugin-pwa and Workbox |
| Icons | Lucide React |
| Data visualization | Recharts |
| Input validation | Zod |
| Unit and integration tests | Vitest |
| End-to-end tests | Playwright |
| Hosting | Vercel Hobby |
| Package manager | npm |
| Version control | Git |

Use stable, mutually compatible dependency versions. Verify current documentation before selecting versions and commit the package lockfile.

Use React state, context, and Dexie reactive queries for application state where appropriate.

Do not introduce Redux, microservices, a separate Express server, a monorepo, GraphQL, Kubernetes, or a paid synchronization service.

Use Docker only if needed for local Supabase development, not as a production deployment requirement.

## 5. Design system

### 5.1 Visual identity

Create an Apple-inspired minimalist interface with subtle GymBunny branding.

Use:

- Native Apple system font stack with appropriate fallbacks.
- Neutral backgrounds.
- Clear visual hierarchy.
- Generous whitespace.
- Rounded cards and controls.
- Consistent icons.
- Subtle transitions.
- Restrained shadows and borders.
- A simple original bunny-themed application icon.

Avoid:

- Excessive gradients.
- Excessive animations.
- Oversized decorative illustrations.
- Cluttered dashboards.
- Multiple competing accent colors.
- Unnecessary nested cards.
- Gamification that distracts from workout tracking.

### 5.2 Themes

Support:

- Light mode.
- Dark mode.
- Follow system appearance.

Implement themes through semantic CSS variables rather than hardcoded colors scattered across components.

Suggested variables:

- Background
- Surface
- Secondary surface
- Primary text
- Secondary text
- Border
- Accent
- Accent foreground
- Success
- Warning
- Destructive

### 5.3 Accent color customization

Provide the following presets:

| Color | Suggested value |
|---|---|
| Red | #C74750 |
| Pink | #CC6792 |
| Lavender | #9471C9 |
| Blue | #4D80CB |
| Green | #45976C |
| Orange | #D48145 |
| Teal | #339A9A |
| Graphite | #71717A |

Use muted lavender as the initial default accent.

Red must be included as a readily accessible preset.

Provide a custom color picker and hexadecimal input.

Validate custom colors and automatically select accessible foreground colors. Adjust interactive accent shades when necessary to maintain sufficient contrast.

Persist color and theme preferences locally and synchronize them to the user's account.

Color customization should affect interactive highlights, buttons, selected navigation items, and charts, but not compromise readability.

### 5.4 Mobile requirements

- Minimum touch target of approximately 44 × 44 CSS pixels.
- Support iPhone safe-area insets.
- Use appropriate numeric keyboards for weight, repetition, and duration inputs.
- Prevent unwanted zoom when focusing form inputs.
- Account for Safari's dynamic viewport and virtual keyboard.
- Respect reduced-motion preferences.
- Prevent horizontal overflow.
- Provide accessible labels for icon-only buttons.
- Make primary actions reachable and obvious during workouts.
- Use progressive disclosure to keep advanced controls out of the main interface.

Target WCAG 2.2 AA accessibility where applicable.

## 6. Application navigation

Use four main bottom navigation tabs:

1. Home
2. Plan
3. Exercises
4. Progress

Settings should be accessible through a profile icon.

The active workout interface may temporarily replace the standard tab layout to maximize available screen space.

### Home

Display:

- GymBunny branding.
- Today's scheduled workout, if any.
- Start or resume workout action.
- Quick-start empty workout action.
- Current attendance streak.
- Saved routines.
- Minimal synchronization status when relevant.

If there is no scheduled workout, show an appropriate empty state rather than misleading sample data.

### Plan

Contains:

- Workout calendar.
- Saved routines.
- Routine creation and editing.
- Recurring workout scheduling.
- Scheduled workout details.

### Exercises

Contains:

- Searchable exercise library.
- Muscle group filters.
- Equipment filters.
- Favorites.
- Custom exercises.
- Exercise details.
- Animated demonstrations when available.
- Offline media downloads.

### Progress

Contains:

- Workout history.
- Exercise progression graphs.
- Workout volume.
- Completed workout counts.
- Attendance streaks.
- Historical workout details.

### Settings

Contains:

- Account information.
- Theme selection.
- Accent color customization.
- Weight unit preferences.
- Default rest timer settings.
- Offline media management.
- Synchronization status.
- Sign-out action.

Do not add separate navigation tabs for every feature.

## 7. Authentication and account privacy

Implement email/password authentication through Supabase Auth.

Support:

- Self-service registration.
- Login.
- Email verification.
- Password reset.
- Session persistence.
- Sign-out.

Do not implement public user profiles, social features, or account discovery.

### Security requirements

- Use Supabase Row-Level Security on all private tables.
- Users must only access their own records.
- Never trust user ownership identifiers supplied by the frontend.
- Validate ownership through the authenticated user and database constraints.
- Prevent references to another user's custom exercises, routines, or sessions.
- Never expose service-role or secret API keys.
- Use HTTPS in production.
- Use allowlisted authentication redirect URLs.
- Use appropriate authentication rate limits and abuse protections.
- Avoid logging passwords, tokens, or private workout records.

Only the public Supabase project URL and publishable client key may be included in frontend environment variables.

### Public registration dependency

Supabase's default SMTP service is restricted and is not sufficient for unrestricted public registration with email verification.

Configure and document a verified free-tier SMTP solution that supports the intended account registration and password recovery workflows.

Do not disable email verification merely to bypass email configuration requirements.

If a suitable free solution cannot be configured without owner action, complete the local authentication implementation and report the production deployment blocker.

Do not purchase a domain or email subscription without approval.

Reference:

https://supabase.com/docs/guides/auth/auth-smtp

## 8. Exercise library

Provide an extensive, searchable library of gym exercises.

Target approximately 300–500 curated, distinct exercises for the initial release, subject to source quality and licensing.

Do not inflate the catalog with duplicate entries or fabricated exercise descriptions.

### Exercise metadata

Each exercise should support:

- Stable unique identifier.
- Name.
- Alternative names where available.
- Primary muscle groups.
- Secondary muscle groups.
- Equipment.
- Movement category.
- Measurement type.
- Step-by-step instructions.
- Source information.
- Media references.
- License and attribution information.

Support common muscle categories, including chest, back, shoulders, biceps, triceps, forearms, quadriceps, hamstrings, glutes, calves, core, and full-body exercises.

Use more specific muscles where appropriate.

Support equipment categories such as:

- Barbell.
- Dumbbell.
- Cable.
- Machine.
- Bodyweight.
- Kettlebell.
- Resistance band.
- Other.

### Search and filtering

Allow users to:

- Search exercises by name and aliases.
- Filter by primary or secondary muscle groups.
- Filter by equipment.
- View favorites.
- View custom exercises.
- Add exercises directly to routines and active workouts.

Search must operate locally without requiring internet access.

### Custom exercises

Users can create, rename, edit, and archive their own exercises.

Custom exercises must remain private.

Deleting or archiving a custom exercise must not corrupt previous workout history.

### Measurement types

Support:

| Type | Tracked values |
|---|---|
| Weighted | Weight and repetitions |
| Bodyweight | Repetitions |
| Timed | Duration |
| Weighted bodyweight | Added weight and repetitions |
| Assisted | Assistance weight and repetitions |

Do not treat assisted exercises as ordinary weighted exercises in progress calculations.

## 9. Animated exercise demonstrations

Use legally redistributable exercise animations or short looping exercise videos.

Investigate legitimate sources such as:

- https://github.com/wger-project/wger
- https://github.com/wger-project/docs
- https://github.com/yuhonas/free-exercise-db

These are research candidates, not blanket authorization to redistribute their media.

Verify individual licenses, attribution requirements, redistribution permissions, and derivative-work restrictions.

Create an exercise importer that:

- Produces deterministic exercise identifiers.
- Normalizes inconsistent source data.
- Removes duplicates.
- Validates required metadata.
- Records source information.
- Records media licensing.
- Produces reproducible catalog releases.

Maintain a MEDIA_LICENSES.md document and machine-readable asset attribution metadata.

Do not hotlink third-party exercise assets without permission.

### Offline media packs

Allow users to download optional exercise media packs organized by muscle group or another understandable category.

Each pack must display:

- Name.
- Included exercise count.
- Estimated download size.
- Download status.
- Available update status.
- Remove download action.

Use versioned manifests and local caching.

Handle interrupted downloads, insufficient storage, failed downloads, and stale pack versions.

Do not download the entire animated library automatically during first launch.

Use compact Safari-compatible formats when permitted by the media license.

### Unavailable media

If verified animated media is unavailable for an exercise:

- Keep the exercise usable.
- Display its instructions.
- Use a licensed static illustration when available.
- Clearly indicate that an animated demonstration is unavailable.

Do not fabricate demonstrations or use unauthorized assets.

The complete media coverage requirement remains dependent on obtaining suitable free licensed assets. Report actual coverage and do not claim that the animation requirement is fully satisfied if it is not.

## 10. Workout routines

Users must be able to:

- Create routines.
- Name and rename routines.
- Edit routines.
- Duplicate routines.
- Archive or delete routines.
- Add and remove exercises.
- Reorder exercises.
- Add and remove sets.
- Configure target repetitions.
- Configure target weights.
- Configure target durations where applicable.
- Configure rest durations per exercise.
- Add routine and exercise notes.

Examples of routine names include Push Day, Pull Day, Leg Day, Upper Body, or any custom name.

Do not restrict users to predetermined routine names.

Each set must support independent target values.

Duplicating a routine must create a new independent routine with new identifiers.

Editing a duplicate must not affect its source routine.

Changes to routines must not silently modify historical workout records.

## 11. Exercise recommendation engine

Implement a local, deterministic, rule-based recommendation engine.

Do not use paid AI services, external language model APIs, or a remote recommendation endpoint.

### Recommendation behavior

When creating or editing a routine, provide a Suggested Exercises section.

Suggestions should consider:

- Primary muscles already targeted.
- Secondary muscles already targeted.
- Movement categories already present.
- Explicitly selected target muscle groups, when provided.
- Equipment filters selected by the user.
- Exercises already in the workout.
- Favorite exercises.

Infer relevant workout context from exercises already added.

Do not rely exclusively on the routine's name.

For empty routines, allow users to select desired muscle groups or browse exercises manually.

### Ranking

Use a straightforward, documented scoring algorithm that:

- Prioritizes exercises relevant to the intended workout.
- Rewards useful coverage of relevant underrepresented muscles or movements.
- Respects selected equipment filters.
- Excludes exercises already included.
- Uses favorites as a secondary ranking factor.
- Produces consistent results for identical inputs.

Return a small number of relevant suggestions, approximately three to five by default.

Each recommendation must include a short explanation, such as:

- Targets side deltoids.
- Adds direct triceps work.
- Complements your horizontal pulling exercises.
- Matches your selected equipment.

Users must be able to add suggested exercises directly to their routine.

Suggestions must remain optional and must not automatically modify workouts.

Do not make unsupported medical, injury prevention, or personalized training claims.

The recommendation engine must work offline.

## 12. Calendar and scheduling

Implement a mobile-friendly calendar with:

- Monthly calendar view.
- Selected-date workout list.
- Today's workout indicator.
- Upcoming workouts.
- Completed workout indicators.

Users must be able to:

- Schedule routines on individual dates.
- Schedule routines on recurring weekdays.
- Reschedule workouts.
- Cancel scheduled workouts.
- Edit recurring schedules.
- Start a workout from its calendar entry.

Use date-only values for local calendar dates rather than interpreting them as UTC timestamps.

Recurring schedules should use a simple weekly recurrence model with:

- Start date.
- Selected weekdays.
- Optional end date.
- Routine reference.
- Per-occurrence exceptions.

Support modifying or canceling an individual occurrence separately from the recurring schedule.

Do not generate an unlimited number of future database records.

Generate occurrences within the visible calendar range and retain completed occurrence references.

Completed occurrences must remain distinguishable from future scheduled workouts.

Use the current routine when starting a scheduled occurrence, then snapshot the actual workout data into the session.

## 13. Active workout tracking

Users can start workouts from:

- Saved routines.
- Scheduled workouts.
- An empty quick-start workout.

### Workout session controls

Support:

- Rename the active workout.
- Add exercises.
- Remove exercises.
- Reorder exercises.
- Add or remove sets.
- Record actual weight.
- Record actual repetitions.
- Record actual duration.
- Mark individual sets complete.
- Undo set completion.
- Add notes.
- View previous performance.
- Start or adjust a rest timer.
- Finish a workout.
- Discard a workout after confirmation.

Use one active workout per account as the normal application flow.

If multiple devices start different workouts while offline, preserve both drafts and ask the user which to resume rather than deleting either.

### Autosave

Persist every meaningful workout change locally.

An active workout must survive:

- Page refresh.
- Navigation.
- Browser termination.
- Internet loss.
- Temporary application suspension.
- Device restart, provided browser data has not been cleared or evicted.

Do not depend solely on React component state or localStorage for workout persistence.

### Planned versus actual values

Maintain a clear distinction between planned targets and actual workout results.

Changing actual repetitions or weights must not automatically modify the source routine.

### Previous performance

Display the most recent completed performance for the same exercise.

Show previous set values where applicable.

Do not use incomplete workouts as previous completed performance.

### Rest timer

Automatically start the rest timer after a set is marked complete when the feature is enabled.

Allow:

- Configurable duration per exercise.
- Default rest duration in settings.
- Pause.
- Resume.
- Skip.
- Reset.
- Duration adjustment.
- Disabling automatic timers.

Store timer state using timestamps and remaining duration instead of depending on uninterrupted JavaScript intervals.

Recalculate remaining time when the application resumes.

Provide optional sound or vibration only where supported and permitted by the browser.

Do not promise background alarms or notifications that iPhone Safari cannot reliably deliver.

### Finishing a workout

Save:

- Workout name.
- Start timestamp.
- End timestamp.
- Workout duration.
- Local completion date.
- Completed exercises.
- Completed sets.
- Actual measurements.
- Notes.
- Source routine reference when available.
- Scheduled occurrence reference when available.

Prevent accidental duplicate completion.

If no meaningful sets have been completed, do not count the session toward completed workouts or attendance streaks.

## 14. Workout history and progress

### Workout history

Users must be able to:

- Browse completed workouts.
- Open workout details.
- Rename previous workouts.
- Edit historical measurements.
- Edit notes.
- Delete previous workouts with confirmation.

Historical sessions must be independent of routine changes.

Preserve historical exercise names and measurement metadata even if an exercise is later renamed or archived.

### Graphs

Implement exercise-specific progression charts for appropriate measurements.

Include:

- Heaviest completed weighted set.
- Repetition progression.
- Exercise workout volume.
- Completed workout counts.
- Timed exercise duration.
- Assistance weight progression where applicable.

Provide simple date-range filters.

Use a minimal presentation with understandable axis labels and units.

For weighted exercises, volume is the sum of actual weight multiplied by completed repetitions.

Do not combine incompatible exercise types into a misleading universal strength or volume score.

Recalculate statistics when historical workouts are edited or deleted.

### Daily attendance streaks

The confirmed streak model is consecutive calendar days with completed workouts.

Rules:

- Multiple workouts on the same day count as one training day.
- An incomplete workout does not count.
- A discarded workout does not count.
- Deleted workouts no longer contribute.
- A missed calendar day breaks the streak.
- A streak remains active during the current day if the user trained yesterday but has not yet trained today.
- Display current streak and longest streak.

Use the session's stored local completion date for attendance calculations.

Do not use guilt-inducing messaging or encourage exercising through injury or necessary recovery periods.

## 15. Weight units

Support kilograms and pounds.

Store a canonical weight representation in kilograms using sufficient decimal precision.

Retain original input unit and value where useful to preserve historical display fidelity.

Use the exact conversion factor:

1 lb = 0.45359237 kg.

Requirements:

- Convert units for display.
- Never reinterpret existing weights when preferences change.
- Avoid repeated conversion and rounding drift.
- Accept fractional weights.
- Preserve entered precision where practical.
- Use consistent unit labels throughout forms and charts.
- Treat zero weight as valid where applicable.
- Reject negative or invalid weight values.

Default to kilograms as an implementation default, while allowing users to switch to pounds.

## 16. System architecture

Use a modular, feature-based monolithic frontend.

Architecture:

iPhone Safari / installed PWA
→ React feature components
→ Domain logic and repositories
→ Local IndexedDB database
→ Persistent synchronization outbox
→ Supabase Data API and PostgreSQL functions
→ Supabase PostgreSQL

The service worker handles application assets and approved downloadable exercise media.

Supabase Auth handles online identity verification.

### Architectural principles

- Local-first writes.
- Local-first reads for workout functionality.
- Cloud synchronization as a separate responsibility.
- UI components do not directly orchestrate multi-table database writes.
- Business logic must be testable without rendering React components.
- Repositories provide a consistent data-access boundary.
- Avoid generic abstractions without real reuse.
- Keep database migrations reproducible.
- Keep domain types consistent with storage models.

## 17. Database architecture

Use PostgreSQL as the authoritative cloud persistence layer.

Use IndexedDB as the operational local data store.

Suggested relational schema:

| Entity | Main responsibility |
|---|---|
| profiles | User preferences and settings |
| exercises | Shared read-only exercise catalog |
| muscles | Normalized muscle definitions |
| exercise_muscles | Primary and secondary muscle relationships |
| favorites | Private favorite exercise relationships |
| routines | Reusable workout templates |
| routine_exercises | Ordered exercises within routines |
| routine_sets | Planned set measurements |
| scheduled_workouts | Individual scheduled workouts |
| recurring_schedules | Weekly recurrence definitions |
| schedule_exceptions | Modified or canceled occurrences |
| workout_sessions | Active and completed workouts |
| workout_exercises | Historical session exercises |
| workout_sets | Actual completed and incomplete sets |

Custom exercises may use the shared exercises table with an explicit private owner identifier instead of a separate custom_exercises table.

For built-in exercises, ownership is null and clients have read-only access.

For custom exercises, ownership must reference the authenticated user.

Enforce correct public/private visibility using RLS and database constraints.

This avoids polymorphic references and duplicate exercise schemas.

### Schema requirements

Use:

- Client-generated UUIDs.
- Explicit ordering fields.
- Foreign keys.
- Appropriate ownership constraints.
- Check constraints for invalid measurements.
- Indexed ownership and date fields.
- Created and updated timestamps.
- Server-managed revision numbers for synchronized aggregates.
- Deletion markers where required for synchronization.

Store timestamps in UTC.

Store calendar dates separately as date-only values.

Use decimal-compatible database fields for weight measurements.

Use integer values for repetitions and durations.

### Aggregate boundaries

Treat these as independent synchronization aggregates:

- User preferences.
- Individual custom exercises.
- Favorite relationships.
- Workout routines with their exercises and sets.
- Scheduled entries and recurring schedule definitions.
- Workout sessions with their exercises and sets.

Use atomic server-side operations when updating an aggregate containing multiple relational records.

Routine and workout session edits must not partially succeed.

Use database functions where needed to enforce ownership, validate expected revisions, and apply aggregate updates transactionally.

Do not use a privileged client to bypass RLS.

Document the finalized schema, relationships, constraints, and migration strategy.

## 18. Offline-first synchronization

Offline functionality is a core requirement, not an optional enhancement.

### Initial setup

First-time authentication and initial catalog/account downloads require internet connectivity.

After initial setup, previously authenticated users should be able to open their locally cached account and perform core functionality offline.

Do not attempt to authenticate new accounts or validate passwords entirely offline.

Distinguish offline access to existing local data from an active server-authenticated session.

When the connection returns, refresh the session before transmitting private data.

If reauthentication is required, preserve unsynchronized changes and prompt the user to sign in again.

### Offline data

Cache:

- Application shell.
- Core styles and scripts.
- Exercise catalog.
- User preferences.
- Custom exercises.
- Favorites.
- Saved routines.
- Scheduled workouts.
- Workout history.
- Active workout state.
- Downloaded exercise media.

### Persistent outbox

Whenever a synchronized record changes:

1. Validate the operation.
2. Save the change to IndexedDB.
3. Write its corresponding synchronization operation in the same local transaction.
4. Update the interface immediately.
5. Attempt synchronization when connected.

Each outbox operation should include:

- Operation identifier.
- Owner identifier.
- Aggregate type.
- Aggregate identifier.
- Expected server revision.
- Operation payload.
- Queue ordering information.
- Retry information.

Implement retry-safe, idempotent server operations.

Retried operations must not create duplicate sessions or duplicate sets.

### Synchronization triggers

Attempt synchronization:

- On application startup.
- On application resume.
- When connectivity returns.
- After meaningful local changes while online.
- Through a manual retry action.

Do not depend on unsupported background synchronization APIs.

Use actual request outcomes rather than relying exclusively on navigator.onLine.

### Synchronization strategy

Use a simple push/pull strategy suitable for the initial small user base.

Push pending changes using expected revisions.

Pull the user's updated server records, including deletion markers.

A paginated full-account refresh is acceptable initially if it remains efficient. Introduce incremental server cursors only if necessary.

Do not overwrite dirty local aggregates during a pull.

Use an acknowledged server revision and operation identity to handle interrupted requests.

### Conflict resolution

If the server revision differs from the expected revision:

- Detect the conflict.
- Preserve the unsynchronized local version.
- Obtain the server version.
- Offer understandable resolution options.
- Never silently overwrite completed workout records.

For workout routines and sessions, allow keeping the local version, keeping the remote version, or preserving a separate copy where appropriate.

Provide a simple conflict-resolution interface rather than building an unnecessarily elaborate merge system.

### Deletion handling

Use synchronization-aware deletion markers.

Deleted records must not reappear when an older device reconnects.

Document a safe retention policy before physically removing synchronization tombstones.

### Account isolation

Partition local private data by user identity.

Do not expose one account's cached records when another user signs in.

Service-worker caches should only contain public application assets and appropriately licensed catalog media. Do not cache private authenticated API responses indiscriminately.

When signing out:

- Detect pending unsynchronized changes.
- Attempt synchronization if possible.
- Warn the user before discarding any changes.
- Clear or securely isolate private local records and credentials.
- Never allow a subsequent account to access the previous account's data.

Document that browser-local storage is not an independently encrypted personal vault.

### Storage reliability

Request persistent storage where supported.

Monitor available storage when downloading media.

Handle quota failures gracefully.

Do not claim local data is immune to browser eviction.

### Synchronization UI

Display discreet states such as:

- Synced.
- Offline — saved on this device.
- Synchronizing.
- Changes pending.
- Sync failed — retry.
- Sign in to synchronize.
- Conflict requires attention.

Keep status indicators unobtrusive unless action is required.

## 19. Progressive Web App requirements

Provide:

- Web application manifest.
- Original GymBunny application icons.
- Appropriate Apple touch icon.
- Standalone display configuration.
- Theme and background colors.
- Service worker.
- HTTPS deployment.
- Offline application shell.
- Versioned asset caching.
- Appropriate navigation fallback.
- SPA route support on the hosting platform.

Support Safari's Add to Home Screen workflow.

Provide concise installation instructions if needed.

Do not rely on a browser-specific installation prompt being available on iOS.

Handle application updates carefully.

An application update must not interrupt an active workout or remove unsynchronized data.

Ensure IndexedDB schema migrations preserve user records.

Prompt for reload when appropriate after an update becomes available.

## 20. Project structure

Use the following feature-based project structure as a baseline. Adjust individual filenames where necessary without introducing unnecessary layers.

    gymbunny/
    ├── public/
    │   ├── icons/
    │   └── exercise-media/
    ├── src/
    │   ├── app/
    │   │   ├── App.tsx
    │   │   ├── router.tsx
    │   │   └── providers.tsx
    │   ├── components/
    │   │   ├── ui/
    │   │   └── layout/
    │   ├── features/
    │   │   ├── auth/
    │   │   ├── home/
    │   │   ├── exercises/
    │   │   ├── routines/
    │   │   ├── recommendations/
    │   │   ├── calendar/
    │   │   ├── workouts/
    │   │   ├── progress/
    │   │   └── settings/
    │   ├── data/
    │   │   ├── local/
    │   │   ├── remote/
    │   │   ├── repositories/
    │   │   └── sync/
    │   ├── hooks/
    │   ├── lib/
    │   ├── types/
    │   ├── styles/
    │   ├── pwa/
    │   └── main.tsx
    ├── supabase/
    │   ├── migrations/
    │   ├── tests/
    │   └── seed.sql
    ├── scripts/
    │   └── import-exercises/
    ├── tests/
    │   ├── unit/
    │   ├── integration/
    │   └── e2e/
    ├── docs/
    │   ├── REQUIREMENTS.md
    │   ├── ARCHITECTURE.md
    │   ├── DATABASE.md
    │   ├── SYNC_PROTOCOL.md
    │   ├── MEDIA_LICENSES.md
    │   ├── DEPLOYMENT.md
    │   ├── TESTING.md
    │   └── IMPLEMENTATION_STATUS.md
    ├── .env.example
    ├── .gitignore
    ├── package.json
    ├── package-lock.json
    ├── vite.config.ts
    ├── tsconfig.json
    ├── vercel.json
    └── README.md

Each feature should contain its related pages, components, hooks, validation, and domain logic as needed.

Avoid creating empty directories or placeholder abstractions merely to match the proposed structure.

## 21. Coding standards

- Enable TypeScript strict mode.
- Avoid implicit any and unnecessary explicit any.
- Use descriptive names.
- Use PascalCase for React components and types.
- Use camelCase for variables and functions.
- Use snake_case for PostgreSQL table and column names.
- Prefer small, cohesive functions.
- Prefer composition over unnecessary inheritance.
- Avoid giant React components.
- Avoid duplicating business logic.
- Validate data at application and database boundaries.
- Use explicit loading, empty, success, and error states.
- Use TSDoc/JSDoc-style documentation for important exported functions and complex interfaces.
- Comment non-obvious logic, not trivial statements.
- Remove unused code.
- Never commit secrets.
- Do not suppress errors solely to make builds or tests pass.
- Do not introduce dependencies when native platform functionality is sufficient.

Configure ESLint and Prettier.

Provide npm commands for development, building, linting, type checking, testing, and end-to-end testing.

Use Git commits at meaningful implementation milestones when repository access is available.

## 22. Implementation phases

Implement sequentially. Verify acceptance criteria before considering each phase complete.

### Phase 0 — Project preflight

Tasks:

- Inspect the existing project directory.
- Initialize or inspect Git.
- Verify available tooling.
- Validate dependency compatibility.
- Confirm free-tier service suitability.
- Investigate exercise datasets and media licenses.
- Identify authentication email requirements.
- Record architectural decisions and blockers.

Acceptance criteria:

- Architecture and requirements documentation exists.
- Dependencies are justified.
- External requirements are documented.
- No paid services are activated.
- No unauthorized media is imported.

### Phase 1 — Foundation and design system

Tasks:

- Initialize React, TypeScript, and Vite.
- Configure Tailwind CSS.
- Implement routing.
- Implement reusable UI primitives.
- Implement mobile navigation.
- Implement light, dark, and system themes.
- Implement accent presets and custom color picker.
- Create the app manifest and icon assets.
- Establish initial PWA support.

Acceptance criteria:

- Project builds successfully.
- All main routes render.
- Red accent selection works.
- Custom colors persist.
- Dark and light modes are readable.
- Mobile layouts do not overflow.
- Initial PWA installation works.

Testing:

- Theme persistence.
- Custom color validation.
- Contrast handling.
- Navigation.
- Mobile viewport behavior.

### Phase 2 — Authentication and persistence foundation

Tasks:

- Configure Supabase client.
- Implement registration and login.
- Implement email verification and password reset flows.
- Create database migrations.
- Configure RLS.
- Implement IndexedDB schema.
- Implement repositories.
- Implement local account isolation.

Acceptance criteria:

- Two independent test users can register and authenticate in the configured environment.
- Users cannot read or modify one another's records.
- Local account data remains isolated.
- Private data persists across normal reloads.
- No administrative secrets are exposed.

Testing:

- Registration.
- Invalid credentials.
- Expired sessions.
- Password reset.
- Cross-account read, insert, update, and delete attempts.
- Ownership validation for related records.

### Phase 3 — Offline synchronization foundation

Tasks:

- Implement persistent outbox.
- Implement revision-based server updates.
- Implement transactional aggregate writes.
- Implement retries and idempotency.
- Implement conflict detection.
- Implement deletion handling.
- Implement synchronization status.
- Implement initial account hydration.

Acceptance criteria:

- Representative records can be created offline.
- Changes survive reloads.
- Reconnection synchronizes changes.
- Repeated requests do not duplicate records.
- Conflicts preserve unsynchronized data.
- Deletions do not reappear.

Testing:

- Airplane mode.
- Interrupted requests.
- Duplicate requests.
- Authentication expiration.
- Conflicting device changes.
- Failed transactions.
- Account switching.
- IndexedDB migration.

### Phase 4 — Exercise library

Tasks:

- Implement reproducible catalog import.
- Populate verified exercise metadata.
- Implement search and filters.
- Implement exercise details.
- Implement favorites.
- Implement custom exercises.
- Implement media attribution.
- Implement downloadable media packs.

Acceptance criteria:

- Catalog is substantial and deduplicated.
- Search and filters work offline.
- Custom exercises and favorites remain private.
- Licensed media displays correctly.
- Downloaded media is available offline.
- Missing media is clearly identified.

Testing:

- Catalog import validation.
- Muscle and equipment filtering.
- Search aliases.
- Custom exercise ownership.
- Media download interruption.
- Storage quota errors.

### Phase 5 — Routine planner, suggestions, and calendar

Tasks:

- Implement routine creation and editing.
- Implement renaming.
- Implement routine duplication.
- Implement ordered exercises and sets.
- Implement recommendation engine.
- Implement calendar.
- Implement recurring weekly scheduling.
- Implement occurrence exceptions.

Acceptance criteria:

- Users can create and rename routines.
- Duplicates are independent.
- Individual set targets are supported.
- Suggestions are relevant and explainable.
- Existing exercises are excluded from suggestions.
- Recurring schedules generate correct occurrences.
- Planning functionality works offline.

Testing:

- Routine CRUD.
- Routine duplication.
- Recommendation ranking and filters.
- Empty routine suggestions.
- Recurrence calculations.
- Month boundaries.
- Date and timezone behavior.
- Canceling individual recurring occurrences.

### Phase 6 — Live workout experience

Tasks:

- Implement quick-start workouts.
- Implement starting workouts from routines.
- Implement starting scheduled workouts.
- Implement active workout editor.
- Implement workout renaming.
- Implement actual set tracking.
- Implement autosave.
- Implement previous performance.
- Implement automatic rest timers.
- Implement finishing and discarding workouts.

Acceptance criteria:

- Users can perform a complete workout offline.
- Active workouts survive page reloads and ordinary application interruptions.
- Each set can have different measurements.
- Previous performance is accurate.
- Rest timer recovery works after suspension.
- Finishing a workout cannot create duplicate sessions.
- Historical sessions are independent of routine changes.

Testing:

- All measurement types.
- Set completion and undo.
- Timer pause and resume.
- Interrupted workouts.
- Offline completion.
- Duplicate finish requests.
- Concurrent active workouts.
- Planned versus actual values.

### Phase 7 — History and progression

Tasks:

- Implement workout history.
- Implement historical workout editing.
- Implement historical workout renaming.
- Implement deletion.
- Implement exercise charts.
- Implement workout volume calculations.
- Implement daily attendance streaks.
- Implement weight-unit switching.

Acceptance criteria:

- Completed sessions display accurate results.
- Historical records can be edited and deleted.
- Graphs reflect modified history.
- Unit changes do not alter actual recorded weights.
- Current and longest streaks are correct.
- Progress features work offline.

Testing:

- Conversion precision.
- Weighted exercise volume.
- Assisted exercise progression.
- Timed exercise measurements.
- Multiple workouts on the same day.
- Missing training days.
- Historical deletion.
- Historical editing.
- Local calendar date calculations.

### Phase 8 — Production readiness

Tasks:

- Perform full regression testing.
- Verify RLS security.
- Verify authentication email configuration.
- Verify accessibility.
- Optimize application loading.
- Verify PWA update behavior.
- Test offline media downloads.
- Verify storage and bandwidth usage.
- Prepare Vercel deployment configuration.
- Prepare setup and deployment documentation.

Acceptance criteria:

- Production build succeeds.
- Type checking succeeds.
- Linting succeeds.
- Automated tests pass.
- No known critical or high-severity security defects remain.
- Free-tier deployment requirements are documented.
- Physical iPhone acceptance checklist is prepared and executed where device access is available.

Do not claim physical iPhone tests were performed if no physical device was available.

## 23. Testing requirements

Maintain meaningful automated coverage of critical behavior rather than targeting an arbitrary coverage percentage.

### Unit tests

Cover:

- Weight conversion.
- Input validation.
- Recommendation scoring.
- Streak calculation.
- Workout volume.
- Recurrence logic.
- Timer calculations.
- Measurement-specific progress calculations.
- Synchronization operation construction.

### Integration tests

Cover:

- IndexedDB repositories.
- Atomic local writes and outbox creation.
- Synchronization retries.
- Server aggregate updates.
- Conflict resolution.
- Account isolation.
- Database migrations.
- Historical snapshots.
- Offline media metadata.

Use appropriate IndexedDB testing support when needed.

### Database security tests

Test using anonymous access and at least two authenticated identities.

Verify that users cannot access, mutate, delete, or create references to another user's private records.

Test direct API access, not merely frontend route protection.

### End-to-end tests

Cover the main workflow:

Register → Log in → Create routine → Add exercises → Schedule workout → Start workout → Complete sets → Finish workout → View progress.

Also cover:

- Offline workout completion followed by reconnect.
- Renaming workouts.
- Editing previous sessions.
- Routine duplication.
- Favorite exercises.
- Exercise suggestions.
- Theme switching.
- Accent customization.
- Unit switching.
- Signing out with pending changes.
- Authentication expiration.
- Calendar recurrence.

Run Playwright tests using WebKit and an additional mainstream browser engine.

### Physical iPhone testing

Verify on actual hardware when available:

- Safari compatibility.
- Add to Home Screen.
- Standalone launch.
- Safe-area handling.
- Numeric keyboard behavior.
- Airplane-mode operation.
- Workout restoration after app termination.
- Rest timer restoration after suspension.
- Reconnection synchronization.
- Downloaded animated media.
- Theme changes.
- PWA update behavior.

Playwright WebKit is not a complete substitute for real iPhone testing.

## 24. Deployment and cost requirements

Deploy the frontend to Vercel Hobby or an equivalent verified free personal hosting service.

Use Supabase Free for authentication and cloud persistence.

Use the provided hosting subdomain unless the owner explicitly requests a custom domain.

Do not assume free-tier quotas will remain unchanged.

Verify current limits before deployment and document:

- Database capacity.
- File storage.
- Bandwidth.
- Authentication limits.
- Email delivery requirements.
- Hosting restrictions.
- Potential service inactivity policies.

Ensure exercise media does not exhaust free hosting or storage quotas.

If a required service cannot be operated for free, report the limitation and propose a free alternative without automatically changing the project's scope.

Do not claim production deployment has occurred unless it has actually been completed.

## 25. Explicitly out of scope

Do not implement:

- AI chat or AI workout coaching.
- Paid recommendation APIs.
- Nutrition tracking.
- Calorie tracking.
- Apple Health integration.
- Wearable integrations.
- Social networking.
- Shared private workouts between accounts.
- Public workout profiles.
- Leaderboards.
- Payments.
- Subscriptions.
- Push notification infrastructure.
- Native iOS or Android applications.
- Administrative dashboards.

Do not add these features unless explicitly requested later.

## 26. Documentation deliverables

Provide a README containing:

- Project overview.
- Technology stack.
- Prerequisites.
- Installation instructions.
- Development commands.
- Environment variable setup.
- Supabase setup.
- Database migration instructions.
- Exercise catalog import instructions.
- Authentication email configuration.
- Testing commands.
- Production build instructions.
- Deployment instructions.
- iPhone installation instructions.

Provide separate documentation for:

- System architecture.
- Database design.
- Offline synchronization protocol.
- Media sources and licenses.
- Testing results.
- Known limitations.
- Implementation status.

Maintain IMPLEMENTATION_STATUS.md throughout development.

Record completed phases, test results, unresolved issues, assumptions, and remaining owner actions.

## 27. Definition of done

GymBunny is considered functionally complete when:

- Users can independently register and log in.
- User data remains private.
- Exercise metadata is extensive, accurate, and searchable.
- Verified animated demonstrations and downloadable media packs work.
- Users can create and rename workout routines.
- Users can duplicate routines.
- Users receive relevant offline exercise suggestions.
- Individual and recurring workouts can be scheduled.
- Users can start saved routines or empty workouts.
- Sets, weights, repetitions, and durations can be recorded.
- Active workouts are automatically saved.
- Previous performance is displayed.
- Automatic rest timers work.
- Historical workouts can be renamed, edited, and deleted.
- Progress graphs are accurate.
- Daily streaks are accurate.
- Kilograms and pounds are supported.
- Light, dark, and system themes work.
- Red and other accent colors are selectable.
- Custom colors are supported.
- Core functionality works offline after initial setup.
- Cloud synchronization preserves data and handles conflicts.
- PWA installation works on the target platform.
- Production builds and automated tests pass.
- Security policies have been tested.
- Documentation is complete.
- Required external dependencies are resolved or explicitly identified as deployment blockers.
- No paid services have been activated without authorization.

Do not mark the entire project as production-ready while mandatory requirements remain incomplete.

## 28. Execution instructions

Begin by inspecting the project directory and completing Phase 0.

Do not generate the entire application as one unverified implementation.

Proceed phase by phase:

1. Identify the phase objectives.
2. Implement the relevant functionality.
3. Run applicable tests and checks.
4. Correct discovered defects.
5. Verify acceptance criteria.
6. Update IMPLEMENTATION_STATUS.md.
7. Continue to the next phase.

Preserve existing working functionality throughout implementation.

If an external dependency requires credentials, account configuration, physical hardware, or owner intervention, continue with independent tasks where possible and clearly document the blocker.

Never fabricate successful tests, deployment results, media licenses, or implemented functionality.

When implementation is complete, provide:

- Summary of implemented features.
- Final project structure.
- Architecture summary.
- Test results.
- Deployment status.
- Known limitations.
- Remaining setup instructions.
- Any unresolved requirements.

The final result should be a functional, polished, maintainable GymBunny application that is enjoyable and straightforward to use on an iPhone.

Begin implementation according to this specification.
