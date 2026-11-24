# Regression results
Executed November 25, 2026 using Node 24, macOS, GoTrue 2.198, PostgREST 16.6 and the PostgreSQL 19 PGlite socket fixture. The same four SQL migrations and frozen catalog ID seed used by the application were applied locally.

| Check | Observed result |
| --- | --- |
| Strict TypeScript, ESLint, Vite production build | Passed |
| Vitest | 16 tests passed, including transactional writes, revision conflicts, owner partitions, duplicate starts and finishes, independent snapshots, weekly exceptions, weights, streaks, deterministic suggestions and the 302-entry release |
| Real HTTP authentication and database regression | Passed for separate username accounts, immediate login, wrong passwords, duplicate usernames, six aggregate kinds, cross-owner references, anonymous access, direct-write denial, idempotency, rollback, stale revisions, tombstones and token refresh |
| Playwright Chromium and WebKit | Six tests passed, three per engine at a 390 × 844 viewport |
| Production npm dependency audit | Zero reported vulnerabilities |
| Frozen import comparison | Byte-for-byte reproducible from the pinned snapshot |
| Release media boundary | Offline exercise instructions render. Browser caches and production build exclude exercise videos, illustrations and pack downloads |

The browser workflow creates and duplicates a routine, favorites an exercise, schedules a workout, records actual reps with a visible target, starts a rest timer, reloads offline, finishes, edits history and verifies the synchronized result from an independent browser context. Other browser cases check theme and custom hex persistence, offline text-only browsing and signing out with an unsynchronized draft before switching identities. The sealed-off local PostgreSQL fixture serializes connections. Native multi-connection stress and hosted service behavior still need acceptance on the deployment target.

## Reproduce
1. Use a dedicated local Supabase test stack. With Docker and the Supabase CLI installed, run `supabase start` from the checkout. The supplied config enables password signup with automatic confirmation and configures the catalog seed. On an existing stack apply new migrations and seed IDs. Use a disposable database for reset operations.
2. Set the stack's API URL and public key in .env.local. Run `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:security` and `npm run import:exercises -- --check`.
3. Run `npx playwright install chromium webkit`, `npm run build` and `npm run test:e2e`. The browser suite starts the Vite production preview on 127.0.0.1:4173 and creates disposable accounts. Build against the local stack before running it. For dependency advisories run `npm audit --omit=dev`.

## Physical iPhone acceptance
Hardware was unavailable. On the deployed HTTPS origin, check Safari and home-screen launch, safe-area insets, numeric keyboard and focus, theme contrast, airplane-mode relaunch, force-quit restoration, timer recovery after suspension and synchronization after reconnecting. Install an updated build during an active workout and confirm the reload prompt appears only after finishing and uploading the workout. Verify manual conflict resolution using two devices. Browser-local data remains subject to storage eviction.
