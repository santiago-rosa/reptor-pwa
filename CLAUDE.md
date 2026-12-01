# Reptor PWA

## What this is

Reptor is a mobile-first **offline-capable PWA for gym workout tracking**. A user builds routines (exercises with target sets/reps), starts a live logging session, records weight/reps/RPE per set in real time (including fully offline, with background sync when connectivity returns), and reviews history and progress over time.

The long-term shape of the product is **trainer + athlete**: every account is a normal athlete first, and can optionally switch on "Trainer Mode" to manage multiple clients' plans, routines, and progress — without ever losing the ability to log their own workouts. A client can have several trainers at once (e.g. a strength coach and a mobility coach), each clearly attributed via a badge on shared plans/routines. This trainer layer (MVP 2) has not been started yet — today the app is single-user/athlete-only.

## Architecture

Strict Clean Architecture, enforced directory-by-directory:

```
src/domain/            pure TypeScript, zero external deps
  entities/             Exercise, Routine, Plan, WorkoutSession
  repositories/         interfaces only (IExerciseRepository, IRoutineRepository, ...)
  usecases/             GetAllExercises, CreateRoutine, StartSession, FinishSession, ...

src/infrastructure/
  supabase/
    client.ts                   Supabase client (localStorage session persistence)
    types/*Row.ts                snake_case DB row shapes
    repositories/Supabase*.ts    implements domain repository interfaces, maps Row <-> entity
  data/exercises.json           seed exercise catalog (EN/ES names)

src/presentation/
  pages/        route-level screens
  components/   RoutineCard, SessionSetRow, modals, etc.
  stores/       Zustand stores — the composition root (wires use cases to Supabase repos)
  layouts/      AppLayout (mobile shell, max-w-md, bottom nav)
  hooks/        useOnlineStatus, useOfflineSync
  utils/        sessionMerge, previousPerformance, formatReps
```

Dependency rule: `domain` knows nothing about `infrastructure` or `presentation`. Stores are where wiring happens (e.g. `useExerciseStore` constructs `GetAllExercises` with `SupabaseExerciseRepository`).

**Stack**: Vite + React 19 + TypeScript (strict) + Tailwind v3 (dark theme, `#030712` base) + React Router v7 + Zustand v5 + Supabase (Postgres + Auth + Edge Functions) + `vite-plugin-pwa` (Workbox) + `idb-keyval` (IndexedDB persistence) + Vitest/RTL.

**Note on the DB schema**: migrations before MVP 2 were applied directly against the Supabase project (ref `chxafsotrojcurokygrl`) via the Supabase MCP tools and are **not** in the repo. Starting with P16.1, every migration is applied via MCP `apply_migration` **and** mirrored to `supabase/migrations/<version>_<name>.sql` (version = the one recorded in the live DB); rollback scripts live in `supabase/rollbacks/`. `supabase/migrations/` is therefore not a complete schema history — verify against the live project before assuming columns or RLS policies.

## Current status

**Security (`security.md`) — 5/5 done.** A live audit found a leftover dev policy (`mvp_allow_all`) granting unrestricted read/write/delete on every table to anyone holding the public anon key — no login required. Fixed: dropped the bypass policy, consolidated redundant/duplicate RLS policies, rewrote `auth.uid()` calls as `(select auth.uid())` for per-statement caching, locked `exercises` to read-only for authenticated users, added 7 missing FK indexes, and revoked public `EXECUTE` on the `rls_auto_enable()` helper. Verified via Supabase advisor re-scans and manual two-account testing. One item deliberately deferred: leaked-password protection (HaveIBeenPwned check) requires the Supabase Pro plan — not worth paying for pre-revenue.

**MVP (`mvp.md`) — 35/35 (100%) — done.** Full athlete flow: routine/plan library (with folders), exercise picker, live session logging, finish/save-as-routine, workout history + session detail, Google/email auth with per-user data scoping via `user_id`.

**MVP 1 (`mvp1.md`) — 9/17 done (53%):**
- ✅ Epic 9 — Progress Tracking UI: `ProgressPage.tsx` now has a real exercise filter (search + pills, only exercises with a completed set in a finished session) and a Recharts `LineChart` (`ProgressChart.tsx`) toggling between Max Weight and Total Volume. Data-shaping logic lives in `src/presentation/utils/exerciseProgress.ts`, deliberately store-decoupled (`sessions: WorkoutSession[]` in, not reading the store directly) so MVP 2's Epic 19 can reuse it for a trainer's client view without rework.
- ✅ Epic 13 — Offline sync: active-session persistence/resume, offline read cache, offline finish-workout queue (`offlineQueueStore`), auto-sync on reconnect with idempotent retries, sync status UI, PWA offline app-shell/navigation fallback.
- ✅ Epic 14 — AI-assisted JSON import: `ai-exercise-catalog` Supabase Edge Function (schema + exercise list for external AI prompts) and `ImportRoutineModal` + `ParseWorkoutImportJson` validator/importer.
- ✅ Epic 15 — RPE input (`RpePickerModal`, `SessionSet.rpe`), single/range rep targets (`repsMin`/`repsMax`), previous-performance hints on `SessionSetRow` (`previousPerformance.ts`).
- 🔲 **Epic 11 — Custom Exercises**: no user-created exercises; `exercises` table has no `user_id` column yet.
- 🔲 **Epic 12 — AI Progress Analysis (Gemini)**: no edge function, no UI.

**MVP 2 (`mvp2.md`) — 1/14 (7%).** Full spec written (5 phases, Epics 16–20) for the trainer side. ✅ **P16.1 done (DB only)**: `profiles` (auto-created on signup, `is_trainer`), N:M `trainer_clients` (read-only to clients; writes come as RPCs in P17.2), `created_by` on `plans`/`routines` (server-forced), and trainer-aware RLS (active trainer can manage a client's plans/routines and read — not write — their sessions) via `private.is_active_trainer_of()`. No app code uses any of this yet — no domain entities, no `/trainer/*` routes (P16.2 / P16.3 next).

### Verified against code (not just docs)
- `App.tsx` routes: `/login`, `/routines`, `/routines/new`, `/routines/:id/edit`, `/history`, `/history/:id`, `/progress`, `/exercises/pick`, `/session`. No trainer or `/join/:code` routes exist.
- `WorkoutSession`/`Routine`/`RoutineExercise` entities already have `rpe`, `repsMin`/`repsMax` — but no `createdBy`, `trainerFeedback`, or `reviewedAt` fields (confirms MVP 2 domain work hasn't started).
- Full test suite passes: **46 files / 204 tests**, all green.
- Production build now crosses the 500KB-chunk warning threshold (Recharts pulls in `d3`) — not addressed, lazy-loading the `/progress` route is the fix if it ever matters.

## Commands

```bash
npm run dev      # vite --host
npm run build    # tsc -b && vite build
npm test         # vitest run
npm run lint     # oxlint
```

## Suggested next step

Continue MVP 2 story by story: **P16.2** (UserProfile / TrainerClient domain layer, `createdBy` on Plan/Routine entities, optional `targetUserId` on repositories, profile store).
