# Implementation status · November 25, 2026

The resumed release uses username/password accounts and the frozen text-only 302-exercise catalog. These decisions supersede the email, SMTP and exercise-media sections of the original master specification. Physical iPhone and hosted production acceptance remain open.

| Phase | Implementation and verification |
| --- | --- |
| 0–1 · Foundation | Existing Git, React/Vite/TypeScript/Tailwind stack retained. Responsive navigation, system/light/dark themes, red and custom accents, original application icons and Workbox offline shell. |
| 2 · Accounts | Case-insensitive username signup, password confirmation, immediate login and persistent UUID sessions. Verified reserved synthetic identifiers on GoTrue before implementing. Database triggers enforce the identifier namespace and password signup. Account-partitioned IndexedDB and RLS preserved. |
| 3 · Sync | Atomic local outbox, expected revisions, idempotency receipts, tombstones, retries and explicit local/cloud/copy conflict resolution. Real HTTP tests and offline browser completion followed by fresh-device hydration passed. |
| 4 · Library | 302 frozen entries, alias search, muscle/equipment filters, favorites, private custom exercise editing and archival, textual instructions and attribution. Archived exercise media is excluded from the release build. |
| 5 · Planning | Routine creation, editing, duplication with fresh IDs, archival, ordered exercises, independent set targets and notes. Suggestions apply target/equipment filters and deterministic scores. Calendar supports single dates, weekly rules, exceptions, moving/cancelling occurrences, schedule editing and completed history. |
| 6 · Workouts | Start from quick action, routine or schedule. Local active sessions retain planned targets and independent actuals. Reordering, autosave, previous performance, per-set completion, recoverable rest timers, finish and confirmed discard are implemented. |
| 7 · Progress | Editable historical measurements, names and notes, confirmed deletion, charts with date ranges, weighted volume, assistance, timed measurements, kg/lb and consecutive-day streaks. |
| 8 · Release verification | Strict typecheck, lint, production build, 16 Vitest tests, two-account API suite, six mobile-viewport Playwright tests and frozen catalog check passed. Production npm audit returned zero advisories. |

## Remaining owner actions
The private highoncodeine/gymbunny repository contains the existing history and the verified release branch in PR #1. The release branch passed [GitHub CI](https://github.com/highoncodeine/gymbunny/actions/runs/45540514046). Eight local browser regressions passed, including the two-release PWA test on both engines. Hosted Supabase project tiwmwlbqpolnkxhndejx is active on Free with four migrations, 302 catalog IDs, RLS on all four app tables and anonymous private reads denied. Hosted registration, automatic login, password login, revision-checked writes, idempotent replay, owner reads and cross-account isolation passed using two independent accounts. Vercel Hobby project gymbunny was created with native GitHub integration, Node 24, and production-only public Supabase configuration. [GymBunny](https://gymbunny-rho.vercel.app) returned HTTP 200 for Home and /plan. A production browser test registered, signed in, synchronized a routine and restored it in a fresh context.

Usernames accept 3–24 ASCII letters, digits and underscores. Self-service password recovery is unavailable. Keep credentials in a password manager. Local API tests used GoTrue and PostgREST against PostgreSQL via PGlite, which serializes connections. Hosted deployment, native database concurrency, real iOS storage eviction and installed-iPhone update acceptance remain unverified.

[Testing](TESTING.md) · [Setup and deployment](DEPLOYMENT.md) · [Original specification](REQUIREMENTS.md)

## Gym Partner

Home links to the partner dashboard. Single-use invite codes expire after 15 minutes. A connection shares completed history, including earlier completed workouts. Shared streaks use UTC and count completions from the start of the partnership. The current streak remains active through the following day while both partners have time to train.

Partner details stay in memory while the dashboard is online and visible. The open dashboard rechecks membership every 15 seconds and expires its last response after 25 seconds if refresh stalls. Disconnect deletes membership and notification history on the server. The account database keeps an opaque connection ID and pending notification requests. After workout sync, delivery verifies the original connection and workout and deduplicates by sender, connection and workout.

Hosted additive migration 20261125041818 is applied. Local PostgreSQL integration checks, the existing two-account security suite and the two-account mobile browser flow in Chromium and WebKit passed, including offline completion, notification delivery and revocation.

### Production release verification · 2026-11-25

[PR #3](https://github.com/highoncodeine/gymbunny/pull/3) passed CI and preview checks and merged into main at `f5816a4`. Main CI passed and Vercel marked the production deployment ready. Supabase recorded the Gym Partner migration under version `20261125041818`, matching the committed filename. The release verification reused that migration.

A fresh Chromium test on [production](https://gymbunny-rho.vercel.app/) registered two isolated QA accounts, paired them by invitation, completed a workout offline, requested a notification, and verified delivery after reconnection. The recipient saw completed repetitions and could mark the notification read. Private notes stayed hidden. Disconnection removed the workout from the recipient’s open dashboard. The QA accounts were left disconnected.

## Profile and Daily Calorie Requirements · 2026-11-26

The profile icon opens body measurements, dated weight history, a progression chart, avatar controls, weight privacy and the existing account and appearance settings. Measurement edits and deletions use the account’s IndexedDB, revision checks, outbox and tombstones. Weight is stored in kg and displayed in the selected unit. Height is stored in cm. Current weight is the latest dated measurement, with recording time breaking same-day ties.

The hosted profile and private avatar migrations are 20261126071904 and 20261126071907. Existing clients retain their original training-record endpoint. Username changes require a distinct, newly password-authenticated session bound to a short-lived challenge. The login and provider identity change atomically. Private pictures are cropped to a 320-pixel square and compressed as JPEGs, with a 128 KiB bucket limit. Only the owner can manage the picture. The partner weight accessor checks current membership and explicit consent on every request and returns only the latest weight in kg.

Estimation is optional. Adult estimates use Mifflin–St Jeor resting energy, an activity multiplier, and a 10% adjustment for deficit and surplus. The calculator omits estimates outside its 1,500–4,500 kcal/day display range. Users can enter three manual targets or skip calculation. [Original equation](https://pubmed.ncbi.nlm.nih.gov/2305711/)

Local API checks verified rename collision rollback, password reauthentication, account isolation and partner revocation. The Chromium and WebKit suites verified offline weight entry, reload, editing, deletion and calorie recalculation. Hosted checks verified that renamed accounts retain their UUID and partner, and that owners can upload, replace, download and delete private pictures while another account cannot access them.

### Partner and training improvements · feature branch
- Implemented the partner dashboard, authenticated avatar downloads, opt-in weight display, shared timezone, weekly goal proposals, independent routine copies and workout reactions.
- The isolated PostgreSQL test passes for three accounts, including revocation, duplicate acceptance, private custom exercise data, distinct attendance days and timezone boundaries. Hosted migration and release verification are pending.
- Active workouts now suggest substitutions and replace pending sets only. Workout review can explicitly apply the replacement to a saved routine. Optional per-set progression considers up to two earlier performances within six weeks. Manual edits and keeping current targets remain available.
- Applied hosted migration 20261126152614_partner_training after the isolated database run. Verified the two new tables use RLS, anonymous users cannot call partner actions, and a download-only avatar policy exists.
- Typecheck, lint, production build, 25 unit/integration tests and the local two-account API suite passed. Chromium and WebKit passed the two-account routine, reaction, goal, disconnect, offline substitution, reload and sync flows. Release uses the existing branch preview and owner-approved main merge.

### Production verification after PR #9

Production reproduced a missing partner avatar. Hosted Storage checks the object metadata before responding to an authenticated image download. Migration 20261127085830 permits that single additional operation for the current partner's avatar. A live browser verified the photo download. The regression test covers unrelated and disconnected accounts and retains the restriction on signing URLs.

A production test account completed two sessions with the same eight-rep target. Review recommended maintaining the first target, then offered nine reps after the second completion. Accepting the suggestion and saving updated the routine to nine.

The live two-account workflow also passed for private-by-default weight, explicit weight sharing, offline workout notification delivery, reactions, routine acceptance, weekly goal agreement and disconnection. The disconnected dashboard cleared the avatar and workout history.

### Mobile usability and workout selection
Home resumes drafts, starts today's scheduled routine or opens a routine chooser. Routine deletion confirms linked schedules and preserves workout snapshots. Profile charts show dated measurements and changes in the selected unit. Partner goals display individual progress and forms share mobile input styling.

The production build, lint, typecheck and 25 unit/integration tests passed. Ten focused WebKit and Chromium browser cases passed, including the Chromium training case rerun after correcting a race in the test's confirmation handling.

### Interface styles · Phase 1 preview

Legacy is based on production commit 253c1ea. Light and dark iPhone-size Home captures were taken before editing. Modern Home and the Appearance style previews share the existing workout, account preference and partner data paths. Existing accounts without a style preference use Legacy. New registrations initialize Modern. The remaining screen redesigns and production promotion require separate owner approval after the Phase 1 preview.

Verified the production build, lint, 25 unit/integration checks and seven mobile WebKit workflows. Both Legacy screenshots match the baseline exactly. Offline switching and reload retained the active session, set status and timer. A fresh browser restored the account's selected style. The preview uses the existing Git integration.

### Phase 2 · Planning and exercises
Modern scheduling opens in a mobile dialog. Calendar controls, library filters, exercise instructions, routine editors and lists use the shared Modern presentation. Legacy retains inline scheduling. Typecheck passed.

Phase 2 is complete on PR #12. Modern opens saved routines in a compact overview with per-set targets and a dedicated Edit Routine action. Creating a routine or adding an exercise returns directly to editing. Modern scheduling uses a sheet, while Legacy retains inline scheduling and editing. Both styles use the existing catalog, calendar, favorites and routine records.

The production build, TypeScript, lint and nine catalog and training unit checks passed. The iPhone-size Chromium and WebKit planning workflow passed for creating, editing, duplicating and deleting routines, selecting an exercise, recording a favorite, scheduling, switching styles and saving a custom exercise. This checkpoint ends at Phase 2. Later local work is preserved separately.

### Phase 3 · Progress, Profile and Gym Partner

Modern workout history opens on actual results, including partial and skipped sets. Edit Workout opens the existing editor. Chart Settings groups the graph controls. Profile and settings use compact surfaces for measurements, weight history, calorie estimates and privacy controls. Gym Partner groups notifications with an unread count and retains individual weekly progress, shared streaks, routine sharing and reactions.

The production build, typecheck, lint and all 25 unit/integration tests passed. Six iPhone-size Chromium and WebKit cases passed against the local backend, including Modern and Legacy history editing, light and dark Profile, private weight restoration offline, two-account routine sharing, reactions, goal agreement, offline notifications and disconnect. This PR checkpoint ends at Phase 3.

### Phase 4 · Workout experience

Modern active training displays one exercise at a time, its planned targets, set outcomes, elapsed time and rest controls. Exercise navigation survives reloads. The shared workout editor still supports notes, weight corrections, substitutions and per-set changes. Post-workout review groups target adjustments under the actual results. Legacy uses the same session records and timers. The build, eight workout/substitution tests and the iPhone-size WebKit training flow passed.

### Phase 5 · Interface consistency

Modern registration, sign-in, form controls, secondary screens, empty states, notices and confirmations use the shared appearance settings. Destructive confirmations focus Cancel and dismiss safely when the route or account changes. Legacy retains native confirmations.

The production build, lint, 25 unit/integration tests and all 16 mobile browser cases passed across the final runs. The update test now observes the saved set and follows the workout Settings link before switching offline. Chromium and WebKit verified that the set, rest timer, session and preferences survive switching styles and a waiting release. Legacy Home matched the saved light and dark screenshots exactly. Modern registration fit a 320-pixel viewport with a custom accent in both themes.

Phases 4 and 5 are separate checkpoints on PR #12. Production promotion requires owner approval.

### Legacy and Modern · Production release

All five phases shipped through owner-approved PR #12 after all four existing checks passed. Vercel marked the production deployment of main commit `487fa13` ready and assigned [the production URL](https://gymbunny-rho.vercel.app). A public HTTPS request returned the GymBunny application title.

### Weekly Consistency · PR #13

Branch `feat/weekly-consistency` started from the verified main commit `bb1ae1e`. Personal workout streaks now count Monday–Sunday weeks against dated goals. Historical weeks default to three distinct completed days. First selection applies this week, subsequent changes next Monday. Home opens completed dates in Plan, and Progress reports current and longest weeks separately. Gym Partner continues using its own shared goals, streaks and timezone.

Routine colors are optional on existing records. Sessions snapshot their routine color when started. Older linked sessions use a stable routine-ID color and Quick Workouts use neutral graphite. Home, calendar and history share these rules.

Production recorded `20261213023254_weekly_consistency.sql` followed by `20261213023312_routine_icons.sql` on December 13, 2026. The weekly migration preserves fields omitted by older clients and rejects snapshot changes or dropped goal weeks. No bulk backfill is needed. Revision conflicts still require explicit resolution. Personal goals from different weeks are combined, accepted server values win overlapping current or historical weeks, and the user's conflict choice governs overlapping future weeks.

The production build, typecheck, lint and 46 unit/integration checks passed. The local PostgreSQL RPC test covers old-client updates, retry receipts, stale revisions, rollback and a fresh-device download. Migration testing used disposable local databases.

All 20 Chromium and WebKit cases passed across the initial run and targeted reruns. At 320 pixels the weekly activity test verified two differently colored routines counted as one day, day inspection and layout in both styles and themes. Goal selection, offline reload, deferred changes, resynchronization, and the PWA update workflow passed.

### Minimal weekly activity UI · Feature preview

Home and Plan share thin routine-colored date rings and segmented rings for multi-routine days. Routine lists use neutral icons and a small color dot beside each name. Linked partners appear as overlapping private avatars with initials fallbacks. The production build, typecheck, lint, 19 focused unit/integration cases and two mobile WebKit workflows passed, including both interface styles and themes.

### Modern active workout · Feature preview

The focused workout screen groups workout and exercise options into separate menus, shows measurement-specific targets and previous performance together, and lets users edit actual values directly from compact set rows. The rest timer and Previous, Next and Review actions use the existing workout state.

Build, typecheck, lint and eight focused unit/integration tests passed. The 320px layout and offline training workflows passed in Chromium and WebKit, covering both themes, corrections, substitution, timer restoration and post-workout review. WebKit also passed the pending draft, app update and partner workflows.

### Modern workout and partner activity simplification · Preview

Modern workout rows highlight the next pending set, collapse resolved controls and open actual-value corrections in a sheet. The countdown and exercise navigation share a bottom dock. Partner Activity shows collapsed workout details, reactions and a notification entry with unread counts. The partner dashboard RPC supplies elapsed seconds from session start to completion. It omits routine color snapshots, so partner history currently renders neutral dots.

Typecheck, lint, build and six targeted Chromium/WebKit workflows passed, including 320px light/dark, offline restoration and partner reactions. The final layout checks also exercised out-of-order completion, timer settings and set removal.
