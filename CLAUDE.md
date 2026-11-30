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

**Note on the DB schema**: there is no migrations history in `supabase/migrations/` (empty) — schema changes so far have been applied directly against the Supabase project rather than tracked as files in this repo. Don't assume `supabase/migrations/` reflects current schema; verify against the live project (via the Supabase MCP tools) before making assumptions about columns.

## Current status

**MVP (`mvp.md`) — 35/35 (100%) — done.** Full athlete flow: routine/plan library (with folders), exercise picker, live session logging, finish/save-as-routine, workout history + session detail, Google/email auth with per-user data scoping via `user_id`.

**MVP 1 (`mvp1.md`) — 7/17 done (41%):**
- ✅ Epic 13 — Offline sync: active-session persistence/resume, offline read cache, offline finish-workout queue (`offlineQueueStore`), auto-sync on reconnect with idempotent retries, sync status UI, PWA offline app-shell/navigation fallback.
- ✅ Epic 14 — AI-assisted JSON import: `ai-exercise-catalog` Supabase Edge Function (schema + exercise list for external AI prompts) and `ImportRoutineModal` + `ParseWorkoutImportJson` validator/importer.
- ✅ Epic 15 — RPE input (`RpePickerModal`, `SessionSet.rpe`), single/range rep targets (`repsMin`/`repsMax`), previous-performance hints on `SessionSetRow` (`previousPerformance.ts`).
- 🔲 **Epic 9 — Progress Tracking UI**: `ProgressPage.tsx` is currently just a placeholder div ("Progress tracking placeholder"). No exercise filter, no chart. Recharts not installed yet.
- 🔲 **Epic 11 — Custom Exercises**: no user-created exercises; `exercises` table has no `user_id` column yet.
- 🔲 **Epic 12 — AI Progress Analysis (Gemini)**: no edge function, no UI.

**MVP 2 (`mvp2.md`) — 0/14 (0%) — not started.** Full spec written (5 phases, Epics 16–20) for the trainer side: `profiles` + `trainer_clients` (N:M) tables, `TrainerLayout` (responsive desktop sidebar / mobile nav), client roster + invite flow, trainer-managed plans/routines with trainer badges, template library + clone-to-client, shared progress/history views for trainers, coaching notes + session review feedback. None of this exists in code yet — no `profiles` table, no `is_trainer`, no `/trainer/*` routes.

### Verified against code (not just docs)
- `App.tsx` routes: `/login`, `/routines`, `/routines/new`, `/routines/:id/edit`, `/history`, `/history/:id`, `/progress`, `/exercises/pick`, `/session`. No trainer or `/join/:code` routes exist.
- `WorkoutSession`/`Routine`/`RoutineExercise` entities already have `rpe`, `repsMin`/`repsMax` — but no `createdBy`, `trainerFeedback`, or `reviewedAt` fields (confirms MVP 2 domain work hasn't started).
- Full test suite passes: **43 files / 188 tests**, all green.

## Commands

```bash
npm run dev      # vite --host
npm run build    # tsc -b && vite build
npm test         # vitest run
npm run lint     # oxlint
```

## Suggested next step

The natural next step is finishing MVP 1's Epic 9 (Progress Tracking UI) since MVP 2's Epic 19 explicitly depends on it (shared `ProgressChart` component reused by both `/progress` and the trainer's client detail view) — building it now avoids rework later. Otherwise, Epic 16 (profiles + N:M trainer-client schema) is the correct entry point into MVP 2 since every later trainer epic depends on it.
