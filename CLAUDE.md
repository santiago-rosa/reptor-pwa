# Reptor PWA

Mobile-first, **offline-capable PWA for gym workout tracking** (routines, live set logging with weight/reps/RPE, history, progress), growing into a **trainer + athlete** product: any account can be granted Trainer Mode (requested and approved by the admin, ADR 50) to manage several clients, and a client can have several trainers.

## Docs map
- [docs/roadmap.md](docs/roadmap.md): MVP/epic status and the current focus.
- [docs/epics/](docs/epics/): active epics, with stories, acceptance criteria and checkboxes.
- [docs/architecture.md](docs/architecture.md): layers, routes, data model, RLS, auth, offline sync, ADRs.
- [docs/archive/](docs/archive/): shipped MVPs and finished epics, grouped by MVP (`mvp-0` … `mvp-4`, `cross-cutting`), with implementation notes.

## Tech stack
Vite + React 19 + TypeScript (strict, `@/*` alias) + Tailwind v3 (dark theme, `#030712` base) + React Router v7 + Zustand v5 + Supabase (Postgres, Auth, Edge Functions) + `vite-plugin-pwa` (Workbox) + `idb-keyval` (IndexedDB) + Recharts + `@dnd-kit` (sortable lists) + Vitest/RTL + oxlint.

## Commands
```bash
npm run dev      # vite --host (against LIVE Supabase, via .env.local)
npm run dev:local # app against the LOCAL Supabase stack (writes .env.localdb)
npm run db:start  # start local Supabase (Docker); db:stop to stop
npm run db:reset  # rebuild local DB from supabase/migrations + seed.sql
npm run build    # tsc -b && vite build
npm test         # vitest run (unit, network-free)
npm run test:integration # real-DB flows against the LOCAL stack (needs db:start)
npm run test:db  # pgTAP RLS/RPC tests in supabase/tests (LOCAL stack)
npm run lint     # oxlint
npx tsc -b       # type-check only
```

## Code conventions
- **Clean Architecture, strictly:** `src/domain` is pure TypeScript with zero external deps. `src/infrastructure/supabase` implements the domain repository interfaces and maps snake_case `*Row` types to entities. `src/presentation` holds the UI.
- **Zustand stores are the composition root:** only stores wire use cases to Supabase repositories. Pages and components never import infrastructure.
- **Trainer access:** pass an optional `targetUserId` to repositories and use cases. Never send `created_by`: the DB forces it to `auth.uid()`. RLS is the real authorization, and `RequireTrainer` only gates UI.
- **Reusable data-shaping:** utilities take plain inputs (e.g. `sessions: WorkoutSession[]`), not store reads, so athlete and trainer views share them.
- **Tests stay network-free:** mock store actions via `setState`. After `npm test`, the output must contain 0 `supabase.co` hits.
- **Integration tests** (`src/test/integration/*.int.test.ts`) drive use cases with one real client per `@test.local` user against the local stack only (the harness refuses non-local URLs). A story that changes RLS, triggers, RPCs or repository mapping adds or updates a flow there.
- **UI text:** every user-facing string comes from the i18n dictionaries (`src/presentation/i18n/messages/<area>.ts`, English and Spanish side by side), via `useT()`; utils take a `language` param. Errors users can cause are `AppError`s with a code, shown with `useErrorText()`. `noHardcodedStrings.test.ts` enforces it.
- **User-scoped state:** any new per-user store must be cleared in `resetUserStores()` (`authStore.ts`). Trainer/client-detail stores are never persisted.
- **Colors:** neutrals come from the semantic tokens (`bg-canvas/surface/raised/strong/tint`, `border-line*`, `text-fg/muted/subtle…`; ADR 47), never raw `gray-*` (`colorTokens.test.ts` enforces it). `text-white` only on a solid accent background.
- **UI:** athlete pages live in `AppLayout` (mobile, `max-w-md`); trainer pages live under `pages/trainer/` in `TrainerLayout` and gym pages under `pages/gym/` in `GymLayout`, both on the shared `WorkspaceLayout` shell (desktop sidebar, `max-w-6xl`).

## Database changes
- Supabase project ref `chxafsotrojcurokygrl`. Local stack: Supabase CLI + Docker (`supabase/config.jsonc`). Live schema changes reach production **only through CI** (`.github/workflows/ci.yml`); the Supabase MCP is for reads, advisors and emergencies.
- `supabase/migrations/` starts from `20261204200000_baseline.sql` (the full live schema, verified identical with `scripts/schema-fingerprint.sql`) and is the source of truth. Older files are history only, in `supabase/migrations_archive/`. `supabase/seed.sql` seeds the exercise catalog only.
- **New migration:** `supabase migration new <name>` (timestamped file in `supabase/migrations/`), `npm run db:reset`, prove it with `npm run test:db` + `npm run test:integration`, add a rollback to `supabase/rollbacks/`. The PR's `migration-plan` job shows what will run on live; on push to `main` the `deploy` job runs `supabase db push`, and only then deploys the app to Cloudflare (reptor.app).
- **Expand, then contract:** every migration must keep working with the app already in production, including cached PWAs and queued offline writes that may arrive days later. Add freely; split renames and drops over two releases (add + switch the app, then drop later).
- **Emergency only:** MCP `apply_migration` on live, then immediately commit a file named with the version live recorded, so `db push` treats it as applied. After any live change, the fingerprint must still match between local and live.
- RLS: one policy per access pattern, using `(select auth.uid())`. Prove every RLS/trigger/RPC change with a pgTAP file in `supabase/tests/` (add or update one; fixtures in `_helpers.psql`), run `npm run test:db`, then re-run the advisors. No throwaway `DO` blocks.

## Git & delivery workflow
- One branch per story: `feat/<story>-<slug>`. Commit when the story is done. **Don't push unless asked.** Merging into `main` deploys to production (migrations, then the app); `main` is protected and requires the CI **Test** check.
- Before handing off, all of these must pass: `npm test`, `npm run test:integration` and `npm run test:db` (local stack running), `npx tsc -b`, `npm run lint`, `npm run build`.
- Hand off with a concise summary and a **manual test plan**. When asked, push the branch and open a PR (`gh pr create`); CI runs every suite (there are no preview deployments). The user does the manual regression locally and merges the PR on GitHub. Afterwards, sync local `main` and delete the branch.
- Commit style: `feat: <what> (P18.1)` / `docs: ...`.

## Workflow & Tracking
1. **Before starting work:** read [docs/roadmap.md](docs/roadmap.md) and the active `docs/epics/epic-XX-*.md` to confirm the current story and its acceptance criteria.
2. **During implementation:** keep changes scoped to the active story. Follow [docs/architecture.md](docs/architecture.md) for system patterns, and record new key decisions in its ADR table.
3. **After completing a story:** run the tests and linters, mark the story and its criteria `[x]` in its epic file (with short implementation notes), and update [docs/roadmap.md](docs/roadmap.md) (status, story count, current focus, test count) if anything changed. When an epic is fully shipped, move its file to `docs/archive/<mvp>/` (e.g. `docs/archive/mvp-4/`) and fix the links; an epic with any story left, even parked, stays in `docs/epics/`.
4. **Memory hygiene:** keep `MEMORY.md` under 150 lines as an index. Detailed notes go in topic files (`memory/<topic>.md`). Don't duplicate what these docs already record.
