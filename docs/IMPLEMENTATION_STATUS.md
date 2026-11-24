# Implementation status
## Phase 0
The project began in an empty directory. Git initialized. Node 24 and npm 11 are installed. Supabase CLI, Docker, Vercel CLI and native PostgreSQL were absent at preflight. The online registry and official Vite and Vite PWA guides were checked. npm will resolve peer dependencies and the lockfile will record the installed graph.

The free-exercise-db photograph provenance needs individual verification. The importer will use reviewed sources. Public email verification requires owner-controlled sender credentials. Hosting must stay on a free personal account. No external infrastructure was provisioned.

See REQUIREMENTS.md for the complete acceptance contract. Phase-specific test results below refer to executed local checks.


## Phase 1
Vite production build, strict TypeScript, ESLint and two contrast/input tests passed. Original app icons and a decorative home photograph are included. Physical home-screen installation and interactive browser checks are tracked in the release checklist.

## Phase 2
Auth flows, email callback, account-specific Dexie schema, server tables and restricted write RPC are implemented. The local account transaction and isolation test passed. Real service and cross-account checks are tracked below.

## Phase 3
Interrupted upload, revision conflict, dirty-pull preservation and explicit conflict resolution passed in IndexedDB integration tests. Real GoTrue and PostgREST local API checks passed for independent confirmed users, ownership constraints, duplicate UUID operations, tombstones, failed aggregate rollback, JWT expiry and token refresh. Local PostgreSQL ran through PGlite. Production capacity and native multi-connection concurrency remain unverified.

## Phase 4
The checked-in release contains 302 exercises. The library supports offline name and alias search, muscle and equipment filters, private favorites, custom exercise editing and archival, direct additions, per-exercise attribution and resumable, digest-verified media downloads. The local service accepted the catalog seed. See MEDIA_LICENSES.md for coverage.

## Resumed release scope, November 25
Initial strict typecheck passed with the unfinished routine and calendar files. The local GoTrue 2.198 service accepted reserved .invalid identifiers, issued a session on signup, rejected a case-insensitive duplicate and authenticated the same UUID. Implemented username signup with password confirmation and a database identifier guard. Frozen catalog now uses text-only details. Media archives remain as source assets. Production deployment instructions supersede the earlier SMTP preflight.

## Training features checkpoint
Routine CRUD and independent duplication, deterministic suggestions, recurring schedules and occurrence exceptions, active workout autosave, timestamp rest timers, snapshot-based history, measurement-specific charts and calendar-day streaks are wired to real routes. Strict TypeScript and production builds passed. The username-based real-service regression passed for two accounts, all six aggregate kinds, RLS, references, retries, rollback, conflict handling and token refresh. Browser workflow checks in progress.
