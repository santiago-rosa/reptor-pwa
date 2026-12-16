# Reptor PWA — Architecture

System design and key technical decisions. Status lives in [roadmap.md](roadmap.md); story work lives in [epics/](epics/).

## Contents
- [Product shape](#product-shape)
- [Layers & folder structure](#layers--folder-structure)
- [Routes & layouts](#routes--layouts)
- [Data model](#data-model)
- [Trainer data model (MVP 2)](#trainer-data-model-mvp-2)
- [Security & RLS model](#security--rls-model)
- [Auth flow](#auth-flow)
- [Offline & sync](#offline--sync)
- [External integrations](#external-integrations)
- [Database change process](#database-change-process)
- [Key decisions (ADRs)](#key-decisions-adrs)

---

## Product shape
Reptor is a mobile-first, **offline-capable PWA for gym workout tracking**. A user builds routines (exercises with target sets/reps, organised into plans/folders), runs a live logging session that records weight/reps/RPE per set (fully offline, with background sync), and reviews history and progress.

**Trainer + athlete:** every account is an athlete first and can switch on **Trainer Mode** (`profiles.is_trainer`) to manage several clients' plans, routines and progress, while still logging their own workouts. A trainer can also be another trainer's client. A client can have several trainers at once (N:M, e.g. a strength coach and a mobility coach), and each one is attributed by a badge on the plans and routines they created.

## Layers & folder structure
Strict Clean Architecture, enforced directory by directory:

```
src/domain/            pure TypeScript, zero external deps
  entities/             Exercise, Routine, Plan, WorkoutSession, UserProfile, TrainerClient
  repositories/         interfaces only (IExerciseRepository, IRoutineRepository, IProfileRepository, ...)
  usecases/             GetAllExercises, CreateRoutine, StartSession, FinishSession, ...

src/infrastructure/
  supabase/
    client.ts                   Supabase client (localStorage session persistence)
    currentUser.ts              getCurrentUserId()
    types/*Row.ts                snake_case DB row shapes
    repositories/Supabase*.ts    implement domain interfaces, map Row <-> entity
  data/exercises.json           seed exercise catalog (EN/ES names)

src/presentation/
  pages/        route-level screens (pages/trainer/ for Trainer Mode)
  components/   RoutineCard, SessionSetRow, ExerciseProgressView, RequireAuth, RequireTrainer, modals...
  stores/       Zustand stores — the composition root (wires use cases to Supabase repos)
  layouts/      AppLayout (athlete), TrainerLayout (trainer)
  i18n/         languages, languageStore, messages/<area>.ts (en + es side by side), dictionaries/, useT / useLanguage /
                useExerciseName / useErrorText, errors (errorText, issueText), format (P25.1, P25.2)
  hooks/        useOnlineStatus, useOfflineSync, useProfileSync, useBackgroundRefresh, useInstallPrompt
  utils/        sessionMerge, previousPerformance, formatReps, exerciseProgress, clientRoster,
                clientDetail, trainerFormat, postLoginRedirect

supabase/
  functions/ai-exercise-catalog/   Edge Function (Deno.serve + npm: imports + explicit CORS)
  config.jsonc                     local stack config (Supabase CLI + Docker)
  migrations/                      baseline (full live schema, 2026-12-04) + every later migration
  migrations_archive/              pre-baseline history (P16.1 to P18.2), reference only
  seed.sql                         exercise catalog (826 rows) for local/CI
  rollbacks/                       one rollback script per migrated story
  tests/                           pgTAP suites (npm run test:db) + _helpers.psql fixtures

src/test/integration/             real-DB suites (npm run test:integration, local stack only)
  localStack.ts                    finds the stack (env or `supabase status`), refuses non-local URLs
  globalSetup.ts                   fail-fast health + seeded-catalog check
  harness.ts                       createUser (admin API + own client), use cases wired like the stores,
                                   linkByEmail/linkByCode, attempt(), logWorkout
  *.int.test.ts                    athlete, invites, coach-owned, unlink/re-link, templates, AI import

scripts/
  align-migration-history.sql      one-time live history alignment (TEST.4, applied 2026-12-05)
  local-env.sh                     writes .env.localdb for `npm run dev:local`
  schema-fingerprint.sql           local vs. live schema drift check
```

**Dependency rule:** `domain` knows nothing about `infrastructure` or `presentation`. Wiring happens only in stores (e.g. `useExerciseStore` constructs `GetAllExercises` with `SupabaseExerciseRepository`).

**Trainer-aware repositories:** plan/routine/session repositories take an optional trailing `targetUserId` (default: current user) on reads/deletes/`assignToPlan`, and an optional field on `UpdatePlanInput` / `UpdateRoutineInput`. RLS decides whether the caller may act on that user. Use cases gain the parameter only when a trainer screen needs it (reads: `GetAllPlans`, `GetAllRoutines`, `GetWorkoutHistory`; writes: `DeletePlan`, `DeleteRoutine`, `AssignRoutineToPlan`, with create/update carrying it in their inputs). Trainer writes go through `clientDetailStore`, which always targets the loaded client.

**Modals:** a modal that's kept mounted by its parent (rendering `null` while closed) puts its state in an inner component that's only mounted while open (`AssignPlanModal` → `AssignPlanDialog`, `SaveAsRoutineModal` → `SaveAsRoutineDialog`), so every opening starts fresh. State that survived a close once silently blocked repeat actions (P21.1).

**Routine draft scope:** `routineDraftStore.scope` is `null` for the athlete's own builder, a client id for the trainer builder, or `'templates'` for the template builder. `startNewDraft(scope)` keeps an in-progress new draft for the same scope (e.g. returning from `/exercises/pick`) and otherwise starts clean.

**Shared data-shaping:** utilities such as `exerciseProgress.ts` take `sessions: WorkoutSession[]` as input rather than reading a store, so athlete pages and trainer client views share one code path. The same goes for presentation: `SessionDetailView` renders one workout for both `/history/:id` and the trainer's read-only session page.

## Routes & layouts
| Route | Layout | Notes |
| :--- | :--- | :--- |
| `/login` | none | Google OAuth + email/password |
| `/` → `/routines`, `/routines/new`, `/routines/:id/edit` | `AppLayout` | routine/plan library |
| `/history`, `/history/:id` | `AppLayout` | merged with the offline queue |
| `/progress` | `AppLayout` | `ExerciseProgressView` + Recharts |
| `/join/:code` | `AppLayout` | accept a trainer invite; survives login |
| `/profile` | `AppLayout` | account, coaching (switch to / become a trainer), admin entry, language, My trainers, install, sign out (P31.1; was a pop-up). Trainer Mode links here from the sidebar account and the mobile avatar |
| `/exercises/pick`, `/session` | full-screen | picker (`?mode=routine\|session`), live logging |
| `/trainer` → `/trainer/clients`, `/trainer/clients/:clientId` (`?tab=plans\|history\|progress`), `/trainer/clients/:clientId/routines/new[?planId=]`, `/trainer/clients/:clientId/routines/:routineId/edit`, `/trainer/clients/:clientId/history/:sessionId` (read-only session), `/trainer/templates`, `/trainer/templates/routines/new[?planId=]`, `/trainer/templates/routines/:routineId/edit`; unknown `/trainer/*` → clients | `TrainerLayout` | gated by `RequireTrainer` |
| `/admin` (overview + coaches table), `/admin/coaches/:coachId` (coach detail); unknown `/admin/*` → `/admin` | `AdminLayout` | gated by `RequireAdmin`; the admin RPCs refuse anyone else (Epic 33) |

- `AppLayout`: mobile column (`max-w-md`), bottom nav (Routines, History, Progress, Profile → the `/profile` page, P31.1), resume-workout and offline/sync banners.
- `AdminLayout`: desktop top bar (Admin badge, back to the app) + `max-w-6xl` workspace. Online only, nothing persisted.
- `TrainerLayout`: desktop (`md:`) fixed 240px sidebar + `max-w-6xl` workspace; mobile sticky header + bottom nav (Clients, Templates). No offline banners.
- **Mode switch (P31.2):** `ModeSwitch` (Athlete | Trainer, current one highlighted) sits at the top of the trainer sidebar and mobile header, and at the top of `AppLayout` pages for accounts with Trainer Mode on. Trainer lands on `/trainer/clients`; Athlete returns to the last athlete page (`utils/modeMemory.ts`: Routines, History or Progress, kept per tab in sessionStorage and cleared in `resetUserStores()`), else `/routines`.

## Data model
Postgres tables (Supabase, project ref `chxafsotrojcurokygrl`):
- `exercises`: the shared catalog (~826 rows, `created_by` null, read-only for everyone) plus user-created exercises (P23.1): `created_by` is the owner (forced to `auth.uid()`), `archived_at` replaces deletion, and a live name is unique per owner (case-insensitive).
- `plans` → `routines` → `routine_exercises` (`sets`, `reps_min`, `reps_max`; a single target is stored as min = max and displayed as `8 reps`). `routines.notes` and `routine_exercises.notes` hold coaching notes (P20.1, ≤ 2000 characters, copied by the clone RPCs). `routine_exercises.superset_group` and `session_exercises.superset_group` (smallint 1..100, null = standalone) group adjacent exercises into supersets (P24.2, ADR 32). `session_exercises.notes` is the athlete's own note on an exercise (P24.3, ≤ 2000 characters, ADR 34). `routine_exercises.target_seconds` (1..86400, null = reps) makes an exercise timed, with `reps_min = 1` as a placeholder (P27.3, ADR 39).
- `workout_sessions` → `session_exercises` → `session_sets` (`set_number`, `weight_kg`, `reps`, `rpe`, `is_completed`, `set_type`: `normal` / `warmup` / `failure` / `drop`, default `normal`, P24.1; `duration_seconds` 0..86400 for a timed set, which keeps `reps = 0`, P27.3). `workout_sessions.trainer_feedback`, `reviewed_at` and `reviewed_by` hold a coach's review (P20.2).
- `profiles`, `trainer_clients`: see below.
- `app_admins` (P33.1) and `coach_subscriptions` (P33.4, one row per coach: `plan` ≤ 60, `status` `trial` / `active` / `past_due` / `cancelled`, `paid_until` date, admin `note` ≤ 500, `updated_at`, `updated_by`): admin mode, see Security & RLS.

All user-owned rows carry `user_id`. `plans`/`routines` also carry `created_by` (the author) and `is_template` (a trainer's reusable template, P18.2: always self-authored, immutable, never in a library read).

## Trainer data model (MVP 2)
```mermaid
erDiagram
    PROFILES {
        uuid id PK "auth.users.id"
        text email
        text full_name
        boolean is_trainer "default false"
        timestamptz created_at
    }
    TRAINER_CLIENTS {
        uuid id PK
        uuid trainer_id FK "-> profiles.id"
        uuid client_id FK "-> profiles.id (nullable until accepted)"
        text invite_email
        text invite_code UK
        text status "pending | active | archived"
        timestamptz ended_at "set on unlink, cleared on re-link"
        timestamptz created_at
    }
    PLANS {
        uuid id PK
        uuid user_id FK "owner / client"
        uuid created_by FK "author (self or trainer)"
        text name
    }
    ROUTINES {
        uuid id PK
        uuid user_id FK "owner / client"
        uuid plan_id FK "-> plans.id"
        uuid created_by FK "author (self or trainer)"
        text name
        text notes "coaching notes (Epic 20, planned)"
    }
    ROUTINE_EXERCISES {
        uuid id PK
        uuid routine_id FK
        uuid exercise_id FK
        int sets
        int reps_min
        int reps_max
        text notes "exercise cues (Epic 20, planned)"
    }
    WORKOUT_SESSIONS {
        uuid id PK
        uuid user_id FK "athlete who trained"
        uuid routine_id FK
        text routine_name
        text trainer_feedback "Epic 20, planned"
        timestamptz reviewed_at "Epic 20, planned"
    }

    PROFILES ||--o{ TRAINER_CLIENTS : "coaches (trainer_id)"
    PROFILES ||--o{ TRAINER_CLIENTS : "trains under (client_id)"
    PROFILES ||--o{ PLANS : "owns (user_id)"
    PROFILES ||--o{ ROUTINES : "owns (user_id)"
    PLANS ||--o{ ROUTINES : "contains"
    ROUTINES ||--o{ ROUTINE_EXERCISES : "has"
    PROFILES ||--o{ WORKOUT_SESSIONS : "logs (user_id)"
```

- `profiles` is created by a trigger on signup. Users may only update `full_name` and `is_trainer` (column grants). `email` is synced from `auth.users`.
- `created_by` is forced to `auth.uid()` on insert and is immutable (trigger `enforce_attribution`). `user_id` on plans/routines is immutable after insert.
- A routine's `plan_id` must reference a plan with the same `user_id` **and the same author** (trigger `routines_enforce_plan_owner`, P18.1 + P18.4).
- Templates are cloned to clients only through the SECURITY INVOKER RPCs `clone_plan_to_client` / `clone_routine_to_client` (ADR 17). A routine and its plan must also match on `is_template`.
- `trainer_clients.ended_at` is set by `archive_trainer_link` and cleared by `accept_trainer_invite` (re-link).
- `Plan`/`Routine` entities get `createdBy` + `createdByName` from a PostgREST embed (`creator:profiles!<table>_created_by_fkey(full_name, email)`), exported as `PLAN_SELECT` / `ROUTINE_SELECT`. The name falls back to the email.
- `trainer_clients` writes go **only** through SECURITY DEFINER RPCs: `create_trainer_invite`, `get_trainer_invite_by_code`, `get_my_pending_trainer_invites`, `accept_trainer_invite`, `decline_trainer_invite`, `archive_trainer_link`. Roster stats come from `get_trainer_client_stats()` (SECURITY INVOKER): last workout, workouts and volume in the last 7 days, and plans (templates excluded). A workout is a finished session dated by its start, and volume is Σ weight × reps of completed sets. `volumeSince` / `countWorkoutsSince` in `clientDetail.ts` apply the same rule client-side (P19.3).

## Security & RLS model
- One consolidated policy per table per access pattern, always using `(select auth.uid())` (cached per statement). No dev bypass policies. The old `mvp_allow_all` policy was removed: see [archive/epic-sec-security-hardening.md](archive/epic-sec-security-hardening.md).
- `plans`, `routines`: author-based (ADR 14). An item is *live* when `created_by` is null, is the owner, or is currently an active trainer of the owner. **Read:** the owner reads their live items; an active trainer reads only the client's self-made (and legacy, `created_by` null) items, never templates and never a co-coach's (P30.1, ADR 43); and the author reads their own items for any client they are or were linked to. **Insert:** owner or active trainer. **Update:** the owner on self-authored items, or the author while active. **Delete:** like update, but the author can also delete after unlink. `routine_exercises` reads through its routine and writes with the routine's update rule.
- `app_admins` (P33.1): no API access at all (RLS on, no policies, no `anon`/`authenticated` privileges). Rows are added by SQL on live only. Admin data comes from SECURITY DEFINER RPCs that start with `private.is_admin()` and return aggregates or metadata (`admin_get_overview`; `admin_list_coaches` for P33.2, `admin_get_coach` / `admin_list_coach_clients` for P33.3: names, emails, counts and dates, never workout or plan contents; the shared last-activity rule is `private.admin_coach_last_activity()`); `is_app_admin()` answers only for the caller.
- `coach_subscriptions` (P33.4): written only by `admin_set_coach_subscription` (SECURITY DEFINER, admin-only upsert); listed only by `admin_list_coach_subscriptions`. Otherwise no API access at all, like `app_admins` (RLS on, no policies, no `anon`/`authenticated` privileges): not even the coach it's about can read it. See ADR 45.
- `workout_sessions`, `session_exercises`, `session_sets`: read by the owner, an active trainer, or an archived trainer for sessions started before `trainer_clients.ended_at` (ADR 15). Children inherit through the parent subquery. **Writes are owner-only**, except the review fields: only `review_client_session` (SECURITY DEFINER, active coach, finished workouts) writes them, and the `workout_sessions_guard_review` trigger rejects any other API write to them (ADR 28).
- `exercises` (P23.1, ADR 29): **Read:** catalog rows; your own; your active coaches' and active clients'; and any exercise used by a routine or workout you can read (so history keeps its names after an unlink). **Insert/update:** owner only (`exercises_enforce_owner` forces `created_by` and keeps it, the id and `created_at` fixed). **No delete** (privilege revoked): owners archive. The `*_guard_exercise` triggers on `routine_exercises` / `session_exercises` only accept a catalog exercise, your own, or one by someone you are or were linked with, so an id alone never grants access.
- Helpers live in a non-exposed `private` schema (SECURITY DEFINER, `search_path=''`): `is_active_trainer_of(client)`, `is_active_link(trainer, client)`, `is_linked_trainer_of(client)`, `can_trainer_read_session(client, started_at)`, `is_linked_with(other)`, `confirmed_email_of(...)`.
- Linked users (any link status) can read each other's profile for badges. Two trainers of the same client **cannot** see each other's profile.
- `RequireTrainer` is UI-only. RLS is the real authorization.
- Foreign-key indexes cover every FK. `rls_auto_enable()` has `EXECUTE` revoked from `PUBLIC`.

## Auth flow
- Supabase Auth: Google OAuth and email/password. The session is persisted in localStorage by `client.ts`.
- `authStore` loads and refreshes the session. `RequireAuth` restores it on mount and **keeps the cached user while offline** instead of redirecting to `/login`.
- `useProfileSync()` (inside `RequireAuth`) loads `profileStore` (IndexedDB key `profile-cache`). A cached profile from another account is never shown.
- Signing out or switching user calls `resetUserStores()`, which clears the active session, history, routines, plans, routine draft, offline queue, profile and trainer stores (including templates), and the exercise cache, which holds custom exercises since P23.2.
- `/join/*` paths are remembered across login (`utils/postLoginRedirect.ts`, localStorage, 24h).

## Offline & sync
- `idbStorage` (idb-keyval with a localStorage fallback) persists `workoutSessionStore` (with an `_hasHydrated` gate so `/session` doesn't redirect before rehydration), `routineStore`, `planStore`, `exerciseStore`, `workoutHistoryStore` and `profileStore`. Failed fetches keep cached data. The exercise picker refreshes a cache older than 10 minutes (P23.2).
- **Cache first (P22.2, ADR 26):** routines, plans and history render from the cache immediately. Pages call `revalidate()`, which refetches only when `lastFetchedAt` is older than 2 minutes. `useBackgroundRefresh` refreshes loaded lists older than 30 s on focus, foreground and reconnect. Fetches wait for hydration (`whenHydrated`) and share in-flight requests (`singleFlight`). A workout saved online is inserted into History directly.
- Finishing a workout offline (or on a network error) puts it in `offlineQueueStore`. `mergeSessionsWithQueue` shows queued sessions immediately in History, Session Detail, Progress and the previous-performance hints.
- `useOfflineSync` flushes the queue sequentially on the `online` event, on startup and through "Sync now". Upserts are idempotent, so retries never duplicate rows. A save that fails partway is undone only if the workout is new. A re-sync of a workout already on the server never deletes it, and if `save` can't tell, it keeps the data (fixed 2026-12-16).
- **Deleting a workout (P29.4, ADR 46):** `stores/deleteWorkout.ts` takes a queued workout out of the queue (it never uploads; refused while that queue is uploading), and deletes a synced one on the server (online only). Other devices drop it when their history refetches.
- Workbox (`vite-plugin-pwa`, `autoUpdate`) precaches the app shell with a `navigateFallback` for SPA routes.
- Trainer stores (`trainerClientsStore`, `trainerConnectionsStore`, `clientDetailStore`, `templateStore`) are online-only and never persisted.

## External integrations
- **Supabase**: Postgres, Auth, Edge Functions. A local stack (Supabase CLI + Docker, `supabase/config.jsonc`) is the test/staging database. Live migrations deploy from CI (`supabase db push`); the Supabase MCP tools are for reads, advisors, Edge Functions and emergencies.
- **AI plan import (prompt kit, ADR 37)**: `ImportRoutineModal` offers "Copy prompt for your AI" and "Download skill", both built on the device by `buildAiImportPrompt` from the user's pickable exercises. The coach's own AI returns JSON, which `ParseWorkoutImportJson` validates. Fuzzy and unknown exercises are reviewed (map, create or skip) and saved by `CompleteRoutineImport` (ADR 38).
- **`ai-exercise-catalog` Edge Function**: an older public endpoint that returns instructions, the JSON schema (v2 since P27.1) and the catalog. It reads as anon, so it never lists custom exercises, and the app doesn't call it. It isn't deployed by CI: changes need a manual deploy.
- **Recharts**: progress charts. It pulls in d3, which pushes the build past the 500KB chunk warning.
- No email provider: trainer invites are shared as links.

## Database change process
- **Source of truth:** `supabase/migrations/`, starting with `20261204200000_baseline.sql`. The baseline was rebuilt from the live catalog through MCP (TEST.1) and verified identical to live with `scripts/schema-fingerprint.sql`: 12 category hashes covering columns, constraints, indexes, functions and their ACLs, triggers (including `auth.users`), policies, RLS flags, table/column/schema grants, and the seeded catalog. The partial pre-baseline files live in `supabase/migrations_archive/`.
- **Local stack:** `npm run db:start` (Docker), `npm run db:reset` (migrations + `seed.sql`), `npm run dev:local` (the app against local, via `.env.localdb`). Local auth has email confirmations off; Google OAuth isn't configured locally.
- **Workflow (TEST.4):** `supabase migration new <name>`, `npm run db:reset`, prove it locally (`test:db`, `test:integration`), add a rollback. Open a PR: CI runs every suite on a fresh local stack, and the `migration-plan` job prints `supabase db push --dry-run` against live. Merge and push `main`: the `deploy` job (GitHub `production` environment, optional approval) runs `supabase db push --remote=<ref>`, and only if that succeeds runs `vercel deploy --prod`: the code is uploaded and **built on Vercel's servers**, then `scripts/smoke-check-deploy.sh` checks the live bundle for a real Supabase URL and no placeholders. Production is never built on the CI runner: the `VITE_*` values are Sensitive in Vercel, so `vercel pull` returns `[SENSITIVE]` placeholders (incident 2026-12-05). `vite.config.ts` refuses to build without a parseable URL and real key, and Vercel production builds without `https://<project>.supabase.co`. `vercel.json` rewrites every path without a dot to `index.html`, so deep links work on devices without the service worker (ADR 23), and it turns off all of Vercel's own git deploys (`git.deploymentEnabled: false`): `main` so the app can't go live before its migration, and every other branch because preview deployments aren't used (turned off 2026-12-12). The only deploys are the CI `vercel deploy --prod` ones.
- **Expand, then contract:** the database changes before the app, and old app versions keep running for a while (the 1–2 minute deploy, cached PWAs until the service worker updates, offline-queued writes replayed later). So a migration must work with the app currently in production: additions ship in one release; renames and drops take two (add + move the app over, then drop in a later release).
- **Rollback:** the app rolls back instantly in Vercel. The database doesn't: fix forward with a new migration through the pipeline; `supabase/rollbacks/` scripts are emergency tools.
- **Migration history:** live's `supabase_migrations.schema_migrations` was aligned once (2026-12-05, `scripts/align-migration-history.sql`): the 19 pre-baseline rows were moved to `supabase_migrations.schema_migrations_pre_baseline` and the baseline recorded as applied, with no schema change (fingerprint identical before/after).
- **Emergencies:** MCP `apply_migration` is allowed only for a production emergency. Commit a file with the version live recorded right after, so `db push` treats it as applied.
- **Proving RLS changes (TEST.3):** every story that changes RLS, triggers or RPCs adds or updates a pgTAP file in `supabase/tests/NN_<topic>_test.sql`, run with `npm run test:db` (`supabase test db`), then re-runs the advisors. Recipe:
  - each file is `begin; \ir _helpers.psql; select plan(N); … select * from finish(); rollback;`, so nothing persists;
  - `_helpers.psql` creates a throwaway `tests` schema inside the transaction: `tests.create_user(label, trainer, confirmed)` (`label@test.local`, profile via the auth trigger), `tests.make_link(trainer, client, status)`, lookups by label/name (`tests.uid`, `tests.plan(name, owner?)`, `tests.routine(name, owner?)`, `tests.session`, `tests.link`, `tests.exercise(n)` (catalog only), `tests.custom_exercise(name)`) that only see the file's own users' rows and raise on an ambiguous name, and `tests.act_as(label)` / `act_as_anon()` / `act_as_postgres()`, which set `request.jwt.claims` + `role` as PostgREST does;
  - a refused INSERT or a trigger raises (`throws_ok(sql, '42501', …)`), but a refused UPDATE/DELETE matches 0 rows: assert it with `is_empty($$ update … returning id $$)`, and allowed writes with `isnt_empty`;
  - RPC results can be kept across statements in a temp table (`create temp table inv as select * from rpc(...)`, then `grant select … to authenticated`).
- **Current suites:** `01_trainer_aware_rls` (P16.1), `02_invite_rpcs` (P17.2), `03_routine_plan_owner` (P18.1), `04_coach_owned` (P18.4), `05_templates` (P18.2), `06_client_stats` (P19.3), `07_coaching_notes` (P20.1), `08_session_review` (P20.2), `09_custom_exercises` (P23.1): 210 checks.
- MCP `execute_sql` may need the user's confirmation, which expires after 10 minutes. If it does, retry once and tell the user.
- **Integration tests (TEST.2):** `npm run test:integration` runs `src/test/integration/*.int.test.ts` against the local stack (a fresh `db:reset` is not required: every test creates its own users). Each user is created through the admin API (confirmed email) and signs in with its own client; tests build the real use cases on the real repositories. A refused UPDATE/DELETE under RLS matches 0 rows without an error, so "can't edit" checks use `attempt()` and then assert on the stored state. The local `sign_in_sign_ups` rate limit is raised for this (local/CI only).
- **Node and supabase-js:** current `supabase-js` needs a native WebSocket in Node (Node 22+), or a `realtime.transport` for scripts and tests on Node 20. The integration harness passes a stub transport that throws if realtime is ever opened.

## Key decisions (ADRs)
| # | Decision | Why / consequence |
| :--- | :--- | :--- |
| 1 | Zustand stores are the composition root | Keeps `domain` pure; tests mock store actions via `setState`, never the network |
| 2 | `trainer_clients` writes only via SECURITY DEFINER RPCs | RLS can't express invite rules (pending email invites have no `client_id`). Advisor lint 0029 on these RPCs is intentional |
| 3 | `created_by` forced server-side (`enforce_attribution`) | The client can't spoof attribution, so don't send `createdBy` from the app |
| 4 | Trainers read client sessions but never write them | Athlete data integrity. Epic 20 feedback needs a field-scoped exception |
| 5 | No invite emails; trainers share `/join/:code` | Email invites are locked to the confirmed address. Link invites are single-use, first-come. Accepted by the user 2026-12-02; transactional email is a possible follow-up |
| 6 | ~~A co-trainer's plan is badged "Another trainer"~~ | Superseded by ADR 43 (P30.1): coaches no longer see each other's plans |
| 7 | Leaked-password protection deferred | Needs Supabase Pro; not worth paying for pre-revenue. Revisit on a paid plan |
| 8 | ~~`exercises` is read-only for users~~ | Superseded by ADR 29 (P23.1): the catalog stays read-only, users own their custom exercises |
| 9 | Progress data-shaping is store-decoupled | Lets trainer views reuse it (`ExerciseProgressView` takes `sessions`) |
| 10 | 500KB chunk warning accepted | Lazy-load `/progress` if bundle size ever matters |
| 11 | Trainer UI on a separate wide layout | Athlete logging stays mobile-first; trainers get a desktop workspace |
| 12 | Routine/plan same-owner trigger (`routines_enforce_plan_owner`) | The `plan_id` FK check bypasses RLS, so without it a trainer of several clients could file one client's routine into another user's plan |
| 13 | Athlete badge reads "Coach <name>" when `createdBy !== userId` | Store-free (`trainerBadgeLabel`); a routine inside a same-author plan isn't re-badged. Trainers reuse `/exercises/pick` (mobile full-screen) rather than a desktop picker |
| 14 | Coach owns what they wrote; client owns what they did (P18.4, agreed 2026-12-03) | Coach plans are read-only for the client, hidden after unlink, back on re-link. Only the author edits or deletes, and the author can delete after unlink. Coaches are read-only on client-made items and, since P30.1, can't see co-coach items (ADR 43). No duplicating a coach routine, but saving a past workout as a routine is allowed. An active coach sees only the client's *live* items, so an ex-coach's plans are hidden from new coaches too. A routine can only be filed in a plan by the same author |
| 15 | Coach keeps the client's history after unlink, like a medical history (P18.4) | `trainer_clients.ended_at`: an archived coach reads sessions up to the unlink date. Re-linking clears it, so the full history (including the gap) is visible again. Client-side "remove my history" is a follow-up |
| 16 | Templates are flagged rows in the trainer's own account (`is_template`), not their personal library (P18.2, chosen 2026-12-04) | Keeps personal training and client programming apart. Templates are hidden from every athlete library and from the trainer's own coach. The flag is immutable, and filing never mixes library and template items |
| 17 | Clone-to-client via SECURITY INVOKER RPCs | Needed for atomicity (plan → routines → exercises in one transaction), not authorization: RLS still decides (owner of the template + active trainer of the client). One call per client, so one failure doesn't block the others. Copies are coach-authored, so ADR 14 applies |
| 18 | Local Supabase is the test/staging DB; one MCP-rebuilt baseline replaces the partial history (TEST.1, 2026-12-04) | Isolated and free, rebuilt in seconds, CI-friendly. The baseline was rebuilt through MCP (no DB password needed) and proven identical with a fingerprint script. Migrations are written and tested locally first |
| 19 | Integration tests drive use cases with real per-user clients, no browser (TEST.2, 2026-12-04) | Proves RLS, triggers, RPCs and repository mapping together in seconds. UI stays covered by the mocked component tests. The harness only accepts a local URL, so a misconfigured env can never write test users to live |
| 20 | RLS is proven by permanent pgTAP suites, not throwaway `DO` blocks (TEST.3, 2026-12-05) | The proofs run on every change (and in CI from TEST.4) instead of living in chat history. Fixtures live in a `tests` schema created and rolled back inside each file, so nothing test-only reaches the live schema |
| 21 | Pushing `main` deploys: CI applies migrations to live, then deploys the app with the Vercel CLI (TEST.4, 2026-12-05) | One ordered pipeline: tests → `supabase db push` → Vercel production. Vercel's git deploys for `main` are off so the app never precedes its migration. CLI deploys were chosen over deploy hooks because Vercel doesn't document whether hooks still fire with git deploys disabled. Migrations must be expand-then-contract because old PWA versions and offline queues outlive a deploy |
| 22 | Production is built on Vercel, never on the CI runner; every deploy is smoke-checked (incident fix, 2026-12-05) | From TEST.4 until this fix, CI built with `vercel pull` + `vercel build --prebuilt`. The `VITE_*` values are Sensitive in Vercel and `vercel pull` writes `[SENSITIVE]` for them, so every pipeline deploy (P19.2 to P21.2) shipped `createClient("[SENSITIVE]", …)`: a black screen. It was hidden from the user for hours by the PWA cache, and missed because the deploy check only looked at job status and aliasing. Now: remote build (`vercel deploy --prod`), a build-time env guard in `vite.config.ts`, and a post-deploy bundle smoke check. The deploy order (DB first) is unchanged |
| 23 | The server answers every app route with `index.html` (`vercel.json` rewrite); the smoke check opens a deep link (incident fix, 2026-12-07) | Invite links opened on a client's phone showed Vercel's 404 "page not found": with no service worker yet, Safari asked the server for `/join/<code>`, and Vercel only had `/`. The trainer's own devices hid it, because the PWA's service worker answers any route. The rewrite only covers paths without a dot (`/([^.]*)`), and Vercel serves real files first, so assets, `sw.js` and the manifest are untouched and a missing asset is still a real 404, not HTML. `scripts/smoke-check-deploy.sh` now also requires `/join/smokecheck` to return the app, and `src/test/vercelRewrites.test.ts` pins the rule |
| 24 | Display preferences are per device, not per user (P21.7, 2026-12-07) | The workout text size describes the phone and the eyes using it, so it lives in localStorage (`displayPrefsStore`, key `reptor:display-prefs`) and survives sign-out. It's deliberately left out of `resetUserStores()` (as is the install prompt state, ADR 25), and it holds no account data. It's read synchronously, so the workout screen never flashes at the wrong size. It scales text only (`--ts` + `ts-*` classes), never the layout |
| 25 | The install prompt waits for a finished workout and its state is per device (P22.1, 2026-12-07) | Asking on first visit interrupts sign-up; after a finished workout the user knows the app is worth keeping. Chromium's `beforeinstallprompt` is captured in `main.tsx` before React mounts and replayed from our own button; other browsers get short manual steps, and browsers that can't install get nothing. Like ADR 24, the state (`reptor:install-prompt`: finished-workout flag, 14-day "Not now" snooze, installed) describes the browser, not the account, so it's in localStorage and left out of `resetUserStores()`. The Profile page (a pop-up until P31.1) keeps an always-available entry so a snooze never hides install for good |
| 26 | Cache-first lists with a staleness window instead of refetching on every visit (P22.2, 2026-12-07) | Routines and History refetched on every visit, which felt like a reload. Pages now render the persisted cache and call `revalidate()`: a refetch only when older than 2 minutes, plus a 30 s refresh on focus, foreground and reconnect for lists already loaded on the device. That keeps coach-assigned plans prompt without polling. Own writes update the stores directly, including a workout finished online. Fetches wait for IndexedDB hydration, because a fetch that finished first could be overwritten by the older cache. Forced refetches (`fetchX(true)`) remain for Retry, coach link changes and offline-queue sync. No library (e.g. TanStack Query) was added: three stores with one shared helper were enough |
| 27 | Coaching notes live on the routine and are copied into the workout on the device (P20.1, 2026-12-07) | Cues belong to what the coach planned, so they're columns on `routines` and `routine_exercises` and follow the routine's RLS: no new policy, and the client reads but can't edit a coach's notes. Starting a workout copies them into the session object (`routineNotes`) instead of looking them up live, so they work offline, survive a resume and don't change mid-workout. They are never written to `session_*` tables, because history records what was done, not the plan. Clone RPCs list their columns explicitly and were updated, or template cues would vanish on assignment. Blank means none, trimmed in the domain, and capped at 2000 characters in both the domain and the database |
| 28 | Coach reviews go through one SECURITY DEFINER RPC, guarded by a trigger, not an RLS update policy (P20.2, 2026-12-08) | Postgres RLS can't limit an UPDATE to some columns, and a column GRANT would apply to the owner too. A trainer update policy would therefore let a coach rewrite a client's sets. `review_client_session` checks the active link and the finished workout, then touches only `trainer_feedback`, `reviewed_at` and `reviewed_by`, so session writes stay owner-only (ADR 4). A `before insert or update` trigger rejects review-field changes from API roles (`authenticated`, `anon`), so an athlete can't forge praise or clear a review. The RPC runs as its owner, so it passes. Owner upserts never include those columns, so offline re-syncs keep the review. `reviewed_by` attributes it, because a client can have several coaches. There is one slot per workout (the last reviewer wins); per-coach feedback would need a table |
| 29 | Custom exercises: scoped reads, no hard deletes, a reference guard (P23.1, 2026-12-08) | `exercises.created_by` (null = catalog). Visibility follows the coaching link agreed for Epic 23: owner, active coaches, active clients. A fourth read rule, "used by a routine or workout you can read", keeps history showing names after an unlink, including an ex-coach's ADR 15 view, without copying names into sessions. Owners archive instead of deleting: a delete would break history, and an offline workout logged with the exercise could arrive days later and fail on the foreign key. Because "used by" grants access, a trigger on `routine_exercises` / `session_exercises` refuses references to someone else's exercise unless you are or were linked with its owner. Past links count, so late offline uploads and edits to old routines still save. Live names are unique per owner so AI import's exact-name match is never ambiguous. Open edges: a co-coach can't reuse another coach's exercise, and `created_by` cascades on profile deletion, so deleting an account whose exercises others used will need a decision (there is no account deletion yet) |
| 30 | The picker offers only exercises you can use for that routine (P23.2, 2026-12-08) | The exercise list (RLS) also holds exercises you can only read: a coach's, a co-coach's in a shared client's routine, one from an old routine. Offering them would invite saves the reference guard (ADR 29) refuses, and would fill a coach's own picker with every client's exercises. `pickableExercises(exercises, userId, scope)` keeps the catalog, your own live exercises and, in a client's builder, that client's. It is a plain utility shared by the picker and the AI import, and works offline, with no link lookups. Clients get a coach's exercises through the routines the coach assigns. Offering "my coaches' exercises" in the athlete's own picker would need the coach list offline, so it's left as a follow-up. On an exact name, AI import prefers the custom exercise, which was made on purpose |
| 31 | Set types live on the set; warm-ups are not working sets (P24.1, 2026-12-09) | `session_sets.set_type` is a text column with a check constraint (not a Postgres enum, so adding a type later is a plain constraint swap) and defaults to `normal`. That default is the compatibility rule: older cached PWAs and offline workouts they queued never send the column, so inserts get `normal` and upserts keep the stored type. In the domain `setType` is optional and `setTypeOf()` reads a missing or unknown value as `normal`, so sessions persisted on a device before P24.1 still load. One rule for volume and progress maxima, `isWorkingSet()` (completed and not a warm-up), is used by every app view (history, summary cards, progress chart, client detail). `get_trainer_client_stats()` applies the same rule on the server. Warm-ups still count as sets done. Failure and drop sets count fully. The previous-performance hint still matches by set number, whatever the type |
| 32 | Supersets are a group number on each exercise, made canonical in the domain (P24.2a, 2026-12-09) | `superset_group` on `routine_exercises` / `session_exercises`, not a separate groups table. A superset has no data of its own, and a column rides along with every existing write path (delete + re-insert of routine exercises, idempotent session upserts, clone RPCs) without new RLS. The database only bounds the value (1..100). "Adjacent rows that share a value" is a cross-row rule that would need a trigger, and a bad grouping can't leak or corrupt anything. The domain owns the rule: `normalizeSupersetGroups` turns any input into runs of 2+ adjacent exercises numbered 1..n and makes lone exercises standalone. `CreateRoutine`, `UpdateRoutine` and `FinishSession` apply it, so the UI can link and unlink freely and a removed partner can't leave a superset of one. Expand-only: older apps never send it (null = standalone) and session re-syncs keep it, but an older app editing a grouped routine drops the grouping. The UI (P24.2b) only ever edits through `toggleLinkWithNext` ("link with next" between neighbours), so groups are contiguous by construction, and builder, workout and history all draw from `supersetSegments` |
| 33 | Reordering uses dnd-kit in a separate compact "reorder mode" (P24.2c, 2026-12-09) | Workout and builder cards are tall and full of inputs, so dragging them in place fights scrolling and typing. A long press (`useLongPress`: 450 ms, cancelled by a 10 px move, ignored on controls) or the "Reorder" button switches to compact rows dragged by a `touch-none` handle. `@dnd-kit` (core/sortable/utilities, about 55 KiB raw) gives pointer and keyboard sorting with accessible announcements, and each row also has ↑/↓ buttons. A hand-written pointer implementation was rejected: touch edge cases and no keyboard support. Moves go through `moveWithSupersets`: between two members you join, within your own superset you stay, elsewhere you're standalone. So a drag can't leave a broken superset. No schema change: order is `order_index`, and re-syncs upsert it |
| 34 | The athlete's exercise note is saved on the workout, apart from the coach's cue (P24.3, 2026-12-09) | `session_exercises.notes` records what the athlete noticed doing it, so it belongs to history. The coach's cue (`routineNotes`, ADR 27) is the plan, copied to the device and never saved. Keeping them in separate fields means a coach's cue can't be mistaken for, or overwrite, the athlete's words. Save-as-routine doesn't turn athlete notes into cues. Writes stay owner-only (ADR 4): coaches read the note but can't edit it, and feedback goes in the session review (ADR 28). The 2000-character cap is enforced by the textarea and the database. The domain cuts instead of throwing, so an offline workout queued for days never fails over a note. Older apps don't send the column, and their re-syncs keep the stored note |
| 35 | "How did you feel?" is an optional rating on the workout, asked at Finish (P24.4, 2026-12-10) | `workout_sessions.feeling` (smallint 1–5, 1 = awful … 5 = great) plus a short `feeling_note` (≤ 500). It's one value per workout, so it's columns on the session, not a table. A number rather than an enum, so it can be averaged or charted later. Asked in a sheet right after Finish (and the incomplete-sets warning), never mid-workout. Skip is one tap, so it never blocks saving. The athlete writes it; coaches read it next to their review (ADR 28) through the existing session policy, and can't change it (owner-only writes, ADR 4). The domain's `normalizeFeeling` / `normalizeFeelingNote` turn bad input into "not rated" or a cut note instead of throwing, so an offline workout queued for days never fails. Expand-only: older apps don't send the columns, and their re-syncs keep the stored rating |
| 36 | A finished workout is edited through one all-or-nothing RPC, never the save path (P24.5, 2026-12-10) | `edit_finished_session` (SECURITY DEFINER, owner check, finished workouts only) changes the title, "How did you feel?", each listed exercise's note, and its sets (update kept ids, insert new ones, delete missing ones, renumber) in one transaction. `SupabaseWorkoutSessionRepository.save` is built for new workouts and offline re-syncs: when a step fails it deletes the workout to undo a half-saved upload. On a workout already in history that would lose it, and separate client-side updates could leave a half-applied edit. The RPC also stamps `workout_sessions.edited_at`, which a trigger keeps out of direct API writes (as with the review fields, ADR 28), so "Edited after review" can be trusted by the coach. Coaches never edit (ADR 4). A workout still in the device's offline queue can't be edited until it syncs. Exercises can't be added, removed or reordered in an edit |
| 37 | The AI import prompt is built on the device from the pickable list (P27.1, 2026-12-10) | `buildAiImportPrompt(exercises)` is a pure domain function fed by `usePickableExercises` (ADR 30), so the prompt lists exactly what that import may save: the catalog, your own custom exercises and, for a client, theirs. It works offline. The Edge Function couldn't do this: it reads as anon. The list uses names, not ids (one line per exercise: name · Spanish name · equipment, grouped by muscle), which costs about 15k tokens for the 819-exercise catalog, and the parser's exact-name match (English or Spanish) resolves them. The rules keep the coach's language and never drop an instruction: what has no field goes into `notes`, imported as the coach's cue (ADR 27). Notes over 2000 characters are an import error, not a silent cut, because nothing has been saved yet and the coach can fix it. The skill file is the same prompt with a how-to-load header and the date of its list, since it's a snapshot. `toCreateRoutineInput` lives in the domain, so the modal and the integration flow save imports the same way |
| 38 | Unknown exercises are resolved in the import, then created before the routine (P27.2, 2026-12-10) | An AI import no longer fails on a name the list lacks. The parser keeps it as unresolved, and the domain (`CompleteRoutineImport`) turns fuzzy and unresolved names into review items keyed by the requested name, so "ranita" in three routines is one decision: map, create or skip. Defaults keep imports one tap away: a fuzzy match stays mapped but visible, and the AI's optional `custom: { muscleGroup, equipment }` means "create". A `custom` hint also turns off fuzzy matching for that row, so a close but different movement isn't silently swapped in. Saving creates exercises first, one per name, through the normal `CreateExercise` (owned by the importer, ADR 29, never the catalog), then saves the routine with their ids. There's no transaction across the two: if the routine fails, the exercises stay as harmless custom exercises, and the retry matches them exactly by name instead of creating duplicates. A name already in the pickable list is reused rather than created. Creating needs a connection, like P23.2 |
| 39 | A timed exercise is a seconds target on the routine and seconds on the set (P27.3, 2026-12-10) | `routine_exercises.target_seconds` and `session_sets.duration_seconds`, both nullable (null = reps), rather than a new set kind or table. A timed set keeps `reps = 0` and may carry weight (weighted planks, carries), and it never adds volume: `workingVolume` skips it, and `get_trainer_client_stats()` filters `duration_seconds is null`, so a stray rep count can't count. **Older apps:** a timed routine exercise also stores `reps_min = 1` (`TIMED_PLACEHOLDER_REPS`), so an app from before P27.3 shows "1 rep" and still saves. `normalizeExerciseTarget` in `CreateRoutine` / `UpdateRoutine` writes it, and the builder never offers it back (switching to reps restores 8–12). Editing a timed routine in such an app re-inserts its rows without the column, so the exercise turns back into reps: accepted, as with supersets (ADR 32). Re-sync upserts that don't send `duration_seconds` keep it, and `edit_finished_session` only writes the seconds when a set sends the key. **Target on the device:** the target is copied to the device at start, like the rep target, so `session_exercises` has no column, and a set's own seconds are what history and coaches see. `normalizeSetForSave` (finish and edit) rounds the seconds and zeroes the reps. **UI:** the workout card swaps reps for seconds and adds a wall-clock countdown that fills the seconds and vibrates, but never marks the set done. Ad-hoc exercises can switch between reps and time, and progress charts the longest time instead of volume |
| 40 | Sets start as suggestions, filled from last time and muted until the athlete owns them (P27.4, 2026-12-10) | Prefill instead of "tap the hint to copy": one tap per set (confirm) logs last time's numbers. A device-only `SessionSet.prefilled` flag separates suggestions from the athlete's own values, so a number they didn't do can't be logged without a tap, and the UI shows suggestions muted. The fill (`prefillFromHistory`) is idempotent and only touches flagged, not-done sets, so it runs whenever history is at hand instead of only at start. History is often fetched after a workout starts (and includes the offline queue), and exercises can be added mid-workout. Typing or confirming clears the flag for good. Finished and queued workouts are never touched. The flag is stripped before saving, so no schema change, and older apps are unaffected. It matches by set number, like the "Prev" hint (P15.3). Load cues stay in coach notes: there is no target-load field to prefill from |
| 41 | Translations are a typed dictionary per language, chosen per device (P25.1, 2026-12-10) | No i18n library: two languages and one plural rule don't justify i18next's weight, and plain objects work offline with no loading step. `dictionaries/en.ts` is the source and `es.ts` is typed `Dictionary`, so `tsc` fails on a missing or extra key. Components read `const t = useT(); t.nav.routines`. Text that needs data is a function in the dictionary, so each language owns its plurals and word order. The language is the user's choice, else the browser's (`detectLanguage`, any `es-*` counts). The choice is stored per device in localStorage (`languageStore`, key `reptor:language`) and left out of `resetUserStores()`, like the display prefs (ADR 24). It's read synchronously, so the first paint is already in the right language, and `<html lang>` follows it. Dates and numbers use `Intl` via `format.ts` (`en-US` / `es`). **Exercise names** are swapped at display time, not fetched per language: the routine and session queries also embed `exercises.name_es` (`exerciseNameEs` on routine and session exercises, copied into the device workout and the routine draft), and `useExerciseName` / `localizedExerciseName` show it in Spanish. Custom exercises and data cached before P25.1 have no Spanish name and show `name`. No schema change. Saving the choice on the profile, to follow the user across devices, is left for later |
| 42 | Errors and import messages carry codes; the AI prompt body stays English (P25.2, 2026-12-10) | Domain messages were English strings, so the UI couldn't translate them. User-reachable validation now throws `AppError` (`src/domain/errors.ts`: `code`, `params`, English `message`), and checks that collect problems instead of throwing (import parser, AI hint, import blockers) return `Issue`s next to their old string lists, so domain tests and older callers keep working. The UI (`i18n/errors.ts`) translates codes, maps the server's and Supabase Auth's known English messages to codes, and wraps unknown errors in a localized sentence so a Spanish screen never shows bare English. Programmer errors ("ID is required") stay plain `Error`s. The import prompt's body is written for the AI: it already reads plans in any language and keeps the coach's wording, and its rules must stay in step with the parser, so it isn't translated. The coach-facing parts (the modal, the skill's how-to-load header) are. The PWA manifest can't follow a per-user setting, so it's language-neutral ("Reptor", bilingual description) and the tab title follows the app language. `noHardcodedStrings.test.ts` keeps new English out of components, pages and layouts |
| 43 | A coach sees only their own plans and the client's, never a co-coach's (P30.1, decided 2026-12-11) | With coaches arriving from outside, a coach's programming is their work, so a co-coach of the same client can't read it, through the UI or the API. Only the read policies of `plans` and `routines` changed (`routine_exercises` reads through `routines`): an active trainer's branch now requires `created_by` null or the client. The client still sees every coach's plans. Client-made items stay visible to all their coaches, read-only (ADR 14). Workout history is unchanged: every active coach reads every workout, including one logged from a co-coach's routine (its exercises and names, ADR 29), just not the routine itself. Narrowing a read only returns fewer rows, so cached PWAs keep working; trainer stores aren't persisted. The trainer UI no longer has an "Another trainer" badge |
| 44 | "Needs your feedback" is one client-side query over the active roster, no RPC (P30.2, 2026-12-11) | The coach can already read their clients' workouts and review fields (ADR 15, 28), so a filtered read (`in(user_id, active client ids)`, finished, `reviewed_at` null, last 14 days, light columns) answers it in one round trip without a migration or a new SECURITY DEFINER surface. The ids come from the roster the store just loaded, and only **active** links count: RLS also lets an ex-coach read pre-unlink history, which must not show as work to do. The reviewed mark is the "done" signal; feedback alone stays pending. One review slot per workout means a co-coach's review clears it for all coaches. If rosters grow large, the same query can move into an RPC without changing the use case |
| 45 | Coach payments are tracked by hand, in one admin-only record per coach, with nothing enforced yet (P33.4, 2026-12-14) | No billing provider yet: the admin records each payment after a transfer or Mercado Pago payment in `coach_subscriptions` (plan, status, paid until, private note). A provider can later write the same row from a webhook. "Expired or unpaid" means no record, `past_due` / `cancelled`, or a `paid_until` before today; it's computed in the app from plain data (`paymentStanding`, the admin's local date) rather than stored, so it never goes stale. The record is private to the admin (decided 2026-12-14): the coach can't read it, isn't notified, and nothing is blocked on expiry. Showing coaches their status (a SELECT policy + column grants, never the note) and limits for expired coaches are product decisions to make later |
| 46 | Deleting a workout removes it for coaches too, feedback included; a queued one never uploads (P29.4, 2026-12-15) | The simple, honest option: the athlete's history is theirs, so a deleted workout disappears everywhere, and the coach's review on it (columns on the row) goes with it. The confirmation says so. No migration: the owner-only delete policy and the session → exercise → set cascade were already in the baseline, and pgTAP now proves them. Deletion isn't queued offline: a synced workout needs a connection (a queued delete would need tombstones to beat other devices' caches and re-uploads). A workout still in the offline queue is simply removed from it, unless the queue is uploading right now, so a half-finished upload can't resurrect it. Deleting is idempotent (no error when it's already gone) |
