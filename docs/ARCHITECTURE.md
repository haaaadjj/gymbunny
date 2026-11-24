# Architecture
GymBunny is a static React and TypeScript PWA. Vite builds the shell, Tailwind and semantic CSS variables style the interface, React Router supplies deep links, Lucide supplies controls and Recharts renders local history. The public catalog ships with the shell. This release distributes text descriptions and attribution.

Private UI reads subscribe to Dexie. Each edit commits a complete versioned aggregate and an immutable operation to the same IndexedDB transaction. PostgreSQL checks the authenticated owner, expected revision, references and measurement constraints inside a single transactional RPC. Aggregates group ordered sets with their parent in JSONB to avoid partial hydration. Local calendar dates are stored independently from UTC timestamps. Service workers cache same-origin public assets only.

A signed-out visitor can view Home and browse the public catalog. Private actions require Supabase Auth. Offline reopening uses the last locally unlocked account after initial setup. Each account has its own IndexedDB database. Storage on a shared, unlocked browser is not encrypted.

Vercel Hobby and Supabase Free are the target deployment. Supabase receives a deterministic internal identifier and password. Email confirmation is disabled. The auth user UUID remains the owner key. Docker is optional for a local Supabase stack. No platform credentials or physical iPhone were supplied.
