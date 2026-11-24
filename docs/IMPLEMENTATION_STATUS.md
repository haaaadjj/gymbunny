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
Configure a dedicated Supabase Free project with password signup and automatic confirmation. Apply four SQL migrations and seed the catalog IDs. Connect the Vercel Hobby project, set its two public environment variables and deploy over HTTPS. Run hosted two-account checks and the physical iPhone checklist. No cloud resources were activated here.

Usernames accept 3–24 ASCII letters, digits and underscores. Self-service password recovery is unavailable. Keep credentials in a password manager. No credentials for an existing hosted project were provided. Local API tests used GoTrue and PostgREST against PostgreSQL via PGlite, which serializes connections. Hosted deployment, native database concurrency, real iOS storage eviction and cross-version update acceptance remain unverified.

[Testing](TESTING.md) · [Setup and deployment](DEPLOYMENT.md) · [Original specification](REQUIREMENTS.md)
