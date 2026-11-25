# GymBunny
An iPhone-first workout planner and training journal. Create private routines, schedule weekly sessions, log individual sets offline and review progression.

## Run locally
Use Node 22.12+ or 24, npm and a configured Supabase project or local stack. Run these commands from this directory.

```sh
npm ci
cp .env.example .env.local
```

Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local. Apply the SQL migrations and catalog ID seed and enable automatic confirmation as described in [deployment](docs/DEPLOYMENT.md). Run `npm run dev`. Public catalog browsing works with no account configuration. Username registration needs 3–24 ASCII letters, digits or underscores, a password and matching confirmation. Usernames are case-insensitive.

## Commands
| Command | Purpose |
| --- | --- |
| npm run dev | Local Vite server |
| npm run typecheck | Strict TypeScript checks |
| npm run lint | ESLint |
| npm test | Domain and IndexedDB regression suite |
| npm run build | Checked production bundle with Workbox precache |
| npm run preview | Serve dist locally for offline/PWA tests |
| npm run test:e2e | Playwright Chromium and WebKit, using the local test backend |
| npm run import:exercises -- --check | Verify frozen catalog against pinned source |

To reproduce the frozen catalog, run `npm run import:exercises`. Keep the input snapshot pinned. The app's default accent is lavender and weight unit is kilograms. Open Settings for appearance, rest timers and synchronization conflicts. On iPhone, use Safari’s Share menu and **Add to Home Screen** after visiting the HTTPS site. Open online and wait for initial synchronization before relying on offline use.

## Project layout
- src/app and src/components contain routes, identity-bound state and shared controls.
- src/features contains accounts, home, the text exercise library, routines, recommendations, calendar, live training, progress and settings.
- src/data contains Dexie transactions, the Supabase client and revision-based synchronization.
- public/catalog contains the frozen release and attribution. public/icons contains the bunny icons.
- supabase/migrations and supabase/tests contain schema, ownership guards and direct API regressions.
- scripts/import-exercises contains the pinned importer and database ID seed. tests contains unit, integration and browser checks.

[Architecture](docs/ARCHITECTURE.md) · [Database](docs/DATABASE.md) · [Sync protocol](docs/SYNC_PROTOCOL.md) · [Catalog provenance](docs/MEDIA_LICENSES.md) · [Deployment](docs/DEPLOYMENT.md) · [Test instructions](docs/TESTING.md) · [Implementation status](docs/IMPLEMENTATION_STATUS.md)

## Delivery
Private repository: [highoncodeine/gymbunny](https://github.com/highoncodeine/gymbunny). Production: [GymBunny](https://gymbunny-rho.vercel.app). Feature preview links appear on their pull requests. The GitHub workflow verifies pushes and pull requests. Vercel’s native Git integration builds feature previews and deploys verified main commits. Keep preview and production Supabase credentials scoped separately. See the [deployment, migration and rollback guide](docs/DEPLOYMENT.md) and [contributor instructions](AGENTS.md).
