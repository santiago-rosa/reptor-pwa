# Epic TEST — Test Infrastructure & Safe Deploys

Cross-cutting (before Epic 19) · Status: **Done (4/4)** · [Roadmap](../../roadmap.md) · [Architecture](../../architecture.md#database-change-process)

## Epic Goal
A local Supabase and a test suite you can run during development: integration tests against a real database plus repeatable RLS tests. Pushing to `main` runs every suite and only then applies new migrations to live, so a merge is a safe deploy.

## Why now
- The app is large (trainer + athlete, N:M links, coach-owned items, retained history, templates). The full regression is a 20-step manual plan.
- The 439 Vitest tests mock the network on purpose. Nothing automated checks RLS, triggers, RPCs or repository mapping against a real database together.
- RLS proofs are hand-run `DO` blocks that live only in chat history.
- Migrations are applied to live by hand through MCP before merge, and `supabase/migrations/` is not a full history (pre-MVP 2 changes were applied live). A fresh database can't be built from the repo.

## Decisions (agreed 2026-12-04)
- **No browser tests for now.** Integration tests call repositories and use cases with real Supabase clients, one per test user. UI stays covered by the existing mocked component tests. Headless Playwright smoke tests can be added later if needed.
- **Local Supabase (CLI + Docker) is the test and staging database.** Fresh state per run with `supabase db reset`, free, no risk to live, works in CI. A cloud staging project is optional later, only for trying preview builds on a phone.
- **One schema baseline** captured from live replaces the partial migration history. New migrations go on top of it.
- **Migrations deploy from CI after the tests pass** (`supabase db push`), not by hand. MCP stays for reading, advisors and emergencies.
- `npm test` stays network-free (0 `supabase.co` hits). Real-database suites have their own scripts.

## Definition of Done
- A fresh clone plus `supabase start && supabase db reset` gives a database equal to live's schema (verified by diff), with the exercise catalog seeded.
- `npm run test:integration` and `npm run test:db` pass locally against that database.
- Pushing to `main` runs all suites in GitHub Actions and applies pending migrations to live only when they pass.
- `CLAUDE.md` and `docs/architecture.md` (database change process, ADRs) describe the new workflow.

## Stories
- [x] **TEST.1 — Schema Baseline & Local Supabase**
- [x] **TEST.2 — Integration Test Harness & Core Flows**
- [x] **TEST.3 — Repeatable RLS Tests (pgTAP)**
- [x] **TEST.4 — CI Pipeline & Migration Deploy on Push to `main`**

---

### TEST.1 — Schema Baseline & Local Supabase
**Status**: ✅ Done (2026-12-04)
**Goal**: Build the exact live schema from the repo on a local Supabase.

#### Scope
- Install prerequisites: Docker Desktop and the Supabase CLI (`brew install supabase/tap/supabase`). `supabase init` creates `supabase/config.toml`.
- Dump the live schema once into `supabase/migrations/<ts>_baseline.sql`:
  - `public` and `private` schemas: tables, constraints, indexes, functions, triggers, RLS policies, grants.
  - The `auth.users` triggers (`handle_new_user`, email sync), which a dump of `public` alone misses.
  - Preferred method: the user runs `supabase db dump --db-url <connection string>` locally, so the password never leaves their machine. Fallback: rebuild it from catalog queries through MCP.
- `supabase/seed.sql`: the exercise catalog only (about 826 rows). No user data.
- Move the existing mirrored migrations (P16.1 to P18.2) to `supabase/migrations_archive/`; the baseline contains them. Keep `supabase/rollbacks/`.
- Verify: diff the local schema against live (`supabase db diff` or catalog comparison) and get no differences.
- Run the `ai-exercise-catalog` Edge Function locally (`supabase functions serve`), if the import flow needs it in tests.
- `.env.local.example` for pointing the app at the local stack (`VITE_SUPABASE_URL=http://127.0.0.1:54321`, local anon key), so the app can run against local staging.

#### Acceptance Criteria
- [x] `supabase start && supabase db reset` builds the database from the repo with no errors.
- [x] A schema diff against live shows no differences (tables, policies, functions, triggers, grants).
- [x] The app runs against the local stack (`npm run dev:local`): sign up, create a routine, log a workout. *(API-level smoke checks pass; browser check is in the manual test plan.)*
- [x] Docs describe the local setup. `CLAUDE.md` says new migrations are applied and tested locally first.

#### Implementation notes
- **Tooling:** Supabase CLI v3.5.0 (Homebrew) and Docker Desktop. `supabase init` created `supabase/config.jsonc` (this CLI version uses JSONC): Postgres 17, matching live 17.6. `site_url` and redirect URLs point to `http://localhost:5173`. The standard stack is kept; the CLI's experimental stack is optional and unused.
- **Baseline via MCP (user's choice, no DB password):** `supabase/migrations/20261204200000_baseline.sql` is built from catalog queries. It covers:
  - the `private` schema and grant, 9 tables, 28 constraints, 15 explicit indexes, RLS on all tables
  - 21 functions (with live ACLs: `private` helpers execute for `authenticated` only, RPCs for `authenticated`/`service_role`, nothing for `anon`/`PUBLIC`)
  - 5 table triggers plus the 2 `auth.users` triggers, and 28 policies
  - the narrowed grants: `profiles` (select + column update on `full_name`/`is_trainer`) and `trainer_clients` (select only)
  - the `ensure_rls` event trigger, created locally as well
- **Verified identical:** `scripts/schema-fingerprint.sql` gives the same 12 category hashes on local and live (columns, constraints, indexes, functions, function ACLs, triggers, policies, RLS, table/column/schema ACLs, catalog rows).
- **Seed:** `supabase/seed.sql` holds all 826 live exercises: the 819 from `src/infrastructure/data/exercises.json` plus 7 legacy rows only in live (old workouts may reference them). Row checksum matches live.
- **History:** the P16.1 to P18.2 files moved to `supabase/migrations_archive/`. Live's migration history isn't touched yet; TEST.4 aligns it with `supabase migration repair`.
- **Local app:** `npm run db:start | db:stop | db:reset`, and `npm run dev:local` (`scripts/local-env.sh` writes the gitignored `.env.localdb` from `supabase status`; Vite mode `localdb` overrides `.env.local`). A `--mode localdb` build contains only the local URL, no live project ref.
- **Smoke test (API, real local stack), 12/12 PASS:** sign up; profile created by the auth trigger; Trainer Mode toggle allowed; email column update refused; catalog seeded; routine created with `created_by` stamped; another user can't see it; direct `trainer_clients` insert refused; invite RPC; accept; trainer creates a client plan; client can't edit it.
- **Finding for TEST.2:** `supabase-js` on Node 20 needs a WebSocket transport (no native WebSocket). Use Node 22+ or pass `ws`/a stub as `realtime.transport` in the integration harness.

---

### TEST.2 — Integration Test Harness & Core Flows
**Status**: ✅ Done (2026-12-04)
**Goal**: Automated multi-user flows against the real local database, run with one command.

#### Scope
- `vitest.integration.config.ts`, files `**/*.int.test.ts`, script `npm run test:integration`. Excluded from `npm test`.
- Harness:
  - Fixtures create users through the local service-role admin API, one Supabase client per user (athlete, T1, T2, stranger).
  - Helpers to link and unlink through the real RPCs.
  - Tests build use cases with those clients, the same way the stores do.
  - Each test creates its own users, so tests are isolated.
  - Fail fast with a clear message if the local stack isn't running.
- Core flows (mirroring the manual regression plan):
  - Athlete: create a plan and routine, start/finish a session, history and progress data, save a past workout as a routine.
  - Invites: email and link invite, accept, decline, re-link reuses the link.
  - Coach-owned items (P18.4): the client can't edit, rename, move or delete coach items. A coach edits only their own. Co-coach and client items are read-only.
  - Unlink/re-link: coach items hidden for the client, archived coach reads history only before `ended_at`, the gap is visible after re-link, the archived coach can delete their own plans.
  - Templates (P18.2): create, clone to several clients, a copy edit doesn't change the template, templates hidden from libraries and from the trainer's own coach.
  - AI import for a client (P18.3): routines saved coach-authored in the client's account.
- Make sure `npm test` still has 0 `supabase.co` hits.

#### Acceptance Criteria
- [x] `npm run test:integration` runs all flows green against a freshly reset local database in under 2 minutes. *(6 files, 24 tests, about 9s.)*
- [x] A broken RLS policy or trigger (tried by temporarily reverting one) makes a test fail. *(3 mutations tried, see notes.)*
- [x] `npm test` is unchanged and network-free. *(75 files / 446 tests, 0 `supabase.co` hits, no `*.int.test.ts` picked up.)*

#### Implementation notes
- **Config:** `vitest.integration.config.ts` (Node environment, `src/**/*.int.test.ts`, 30s timeouts) and `npm run test:integration`. `vite.config.ts` excludes `**/*.int.test.ts` from `npm test`.
- **Stack discovery (`localStack.ts`):** `SUPABASE_URL` / `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` when set (for CI in TEST.4), otherwise `supabase status -o json`. Any host other than localhost/127.0.0.1 is refused, so the suites can't touch live. `globalSetup.ts` checks auth health and that the catalog is seeded, failing fast with "Local Supabase is not running…" or "run `npm run db:reset`", and passes the stack to tests through Vitest `provide`/`inject`.
- **Harness (`harness.ts`):** `createUser(label, { trainer })` creates a confirmed `@test.local` user through the admin API (`full_name` metadata, so the auth trigger fills the profile), signs in with its own client and builds the real use cases on the real repositories, wired like the stores. Also `linkByEmail`, `linkByCode`, `ownRoutine`, `logWorkout` (StartSession → complete sets → FinishSession) and `attempt()`. Every test creates its own users, so a reset between runs isn't needed.
- **RLS gotcha, built into the tests:** a refused UPDATE/DELETE matches 0 rows without an error. So "can't edit" checks call `attempt()` and then assert the stored state didn't change, rather than expecting a throw.
- **Node 20:** supabase-js gets a stub `realtime.transport` that throws if a socket is ever opened (no `ws` dependency added).
- **Rate limit:** local `auth.rate_limit.sign_in_sign_ups` raised from 30 to 10000 in `supabase/config.jsonc` (each run signs in about 50 users). Local/CI stack only; needs a stack restart to apply.
- **Flows (24 tests):** athlete (profile trigger and column grants, plan/routine CRUD and filing, session logging → history → progress utils, save past workout as routine, stranger isolation, `created_by` stamping and `user_id` immutability); invites (email invite with idempotent re-invite, wrong-email refusal, link invite lookup/accept/single use, decline, re-link reuses the row, Trainer Mode/self/already-linked guards, no direct `trainer_clients` writes); coach-owned P18.4 (badge, client can't edit/rename/move/delete, same-author filing, coach edits only own items, co-coach read-only); unlink/re-link (coach plans hidden, archived coach reads only pre-`ended_at` history and can only delete own plans, re-link restores plans and shows the gap, either side can unlink); templates P18.2 (separate library, immutable flag, clone plan to two clients as independent copies, clone routine with non-client refusal, other trainer can't clone, hidden from the trainer's own coach); AI import P18.3 (parse → coach-authored routines in the client's account, read-only to the client, refused after unlink).
- **Mutation check (local, then `db:reset`):** pre-P18.4 `routines_update` (no `created_by` check) → 4 failures; dropping `plans_enforce_attribution` → 2 failures; `can_trainer_read_session` ignoring `ended_at` → 1 failure. Restored → 24/24.

---

### TEST.3 — Repeatable RLS Tests (pgTAP)
**Status**: ✅ Done (2026-12-05)
**Goal**: Turn the hand-run `DO` proofs into permanent SQL tests.

#### Scope
- `supabase/tests/*.sql` with pgTAP, run by `supabase test db` (script `npm run test:db`).
- Port the proofs: trainer-aware RLS and attribution (P16.1), invite RPCs (P17.2), same-owner filing (P18.1), coach-owned items and retained history (P18.4, 30 checks), templates and clone RPCs (P18.2, 17 checks).
- Recipe: fake users in `auth.users`, `set local role authenticated` + `request.jwt.claims`, `throws_ok` / `is` / `results_eq` assertions, each file in a rolled-back transaction.
- From now on, every story with an RLS change adds or updates a pgTAP file. This replaces pasting `DO` blocks into chat.

#### Acceptance Criteria
- [x] `npm run test:db` passes locally, covering every check from the P16.1 to P18.2 proofs. *(5 files, 131 checks, about 1s. Rebuilt from the documented proof scopes, see notes.)*
- [x] `CLAUDE.md` and architecture docs say RLS changes are proven with pgTAP tests, not throwaway `DO` blocks.

#### Implementation notes
- **Layout:** `supabase/tests/NN_<topic>_test.sql`, run by `npm run test:db` (`supabase test db`, pg_prove in Docker, local stack by default). Each file is one transaction ending in `rollback`.
- **Fixtures (`_helpers.psql`, included with `\ir`):** creates a `tests` schema inside the transaction (rolled back with it, so it never reaches live): `create_user` (`label@test.local`, confirmed or not, optional Trainer Mode; profile via the auth trigger), `make_link` (active/archived setup shortcut; the RPCs themselves are tested in 02/04), lookups by label/name, and `act_as` / `act_as_anon` / `act_as_postgres`, which set `request.jwt.claims` + `role` like PostgREST.
- **Coverage, rebuilt:** the original `DO` blocks were never saved to the repo (only their scopes, in the archived epics), so each suite was rebuilt from those scopes:
  - `01_trainer_aware_rls` (P16.1, 32): RLS on every table, attribution forced and immutable, `user_id` immutable, profile visibility and column grants, catalog read-only, no direct `trainer_clients` writes, two trainers read the client, trainer-who-is-a-client, trainers never write sessions, pending/archived/unrelated/anon get nothing.
  - `02_invite_rpcs` (P17.2, 32): Trainer Mode, invalid/self invites, normalized and idempotent email invites, pending list and code lookup, unconfirmed and wrong-account refusals, link invites single-use and code-only, own-invite refusal, already-a-client, decline, archive by either side only, re-accept reactivates the original row, anon can't execute.
  - `03_routine_plan_owner` (P18.1, 16; originally 15): trainer CRUD on an active client, attribution, cross-owner filing blocked by the trigger (insert and move), unlinked/archived/pending trainers blocked.
  - `04_coach_owned` (P18.4, 33; originally 30): C1–C11, T1a–h, T2a–b, unlink and re-link through the real RPCs (R1–R5), archived coach TAa–e (own plans read/delete only, history before `ended_at`), stranger S1–S2.
  - `05_templates` (P18.2, 18; originally 17): authoring, template only in own account (CHECK), immutable flag, no mixed filing, exact deep copy, copy edits leave the template intact, independent copies, loose routine copy, archived/non-client/non-template/foreign-template denials, client sees only the copy, the trainer's own coach sees no templates (or their exercises) but still sees library plans.
- **Fix (2026-12-05, found while running TEST.4's checks):** `05_templates` failed intermittently (3 of 12 runs). A clone keeps the template's name, so `tests.routine('Tpl day')` sometimes returned the copy. Lookups now only see rows owned by the file's own users (`tests.users`), take an optional owner label, and raise on an ambiguous name. Then 0 failures in 16 runs interleaved with integration runs.
- **Mutation check (local, then `db:reset`):** pre-P18.4 `routines_update` → 2 failures (04); dropping `plans_enforce_attribution` → 01 and 05 fail; `can_trainer_read_session` ignoring `ended_at` → TAc fails; dropping `routines_enforce_plan_owner` → 6 failures across 03/04/05. Restored → 131/131.

---

### TEST.4 — CI Pipeline & Migration Deploy on Push to `main`
**Status**: ✅ Done (2026-12-05)
**Goal**: Pushing to `main` tests everything and then applies pending migrations to live.

#### Scope
- `.github/workflows/ci.yml`:
  - **test** job (every push and PR): `npm ci`, `npm run lint`, `npx tsc -b`, `npm test`, `npm run build`, then `supabase start`, `supabase db reset`, `npm run test:integration` and `npm run test:db`.
  - **deploy-db** job (push to `main` only, after `test` passes): `supabase link` + `supabase db push` to live. Uses repo secrets `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD` and the project ref. Runs in a GitHub `production` environment, with an optional required-approval click.
- One-time history alignment: `supabase migration repair` so live's migration history matches the repo. Mark the baseline as applied, and mark pre-baseline versions as reverted in the history table only (no schema change).
- Rules (documented in architecture and `CLAUDE.md`):
  - Migrations must stay compatible with the frontend currently deployed (expand then contract). Drops and renames are split over two releases.
  - Live schema changes go through the pipeline. MCP `apply_migration` is for emergencies only, followed by a matching migration file.
  - Rollback scripts stay as manual emergency tools.
- Open question: how the frontend deploys today (host connected to GitHub?), and whether it should wait for the `deploy-db` job.

#### Acceptance Criteria
- [x] A PR runs all suites, and a failing test blocks the merge (branch protection on `main`). *(PR #1: Test 2m22s green. `main` requires the Test check.)*
- [x] A push to `main` with a new migration applies it to live only after the suites pass, and `supabase migration list` shows local and remote in sync. *(Proven by P19.3, PR #3: the merge's deploy job ran after Test, logged "Applying migration 20261205163515_p19_3_client_stats_volume.sql… Finished supabase db push", `migration list` showed the version on both sides, and only then deployed the app. The fingerprint was identical on live and local afterwards.)*
- [x] A push with no new migrations is a no-op for the database. *(First deploy: "Remote database is up to date.")*
- [x] Secrets live only in GitHub. Nothing sensitive is committed. *(Five secrets: Supabase token and password as repo secrets, Vercel token/org/project in the `production` environment. Logs show `***`.)*

#### Implementation notes
- **Decision (2026-12-05):** Vercel auto-deployed `main`. Option A chosen: the database deploys first, then the app, from one CI job. Vercel's git deploys for `main` are off (`vercel.json`); previews for other branches stay automatic. The app is deployed with the Vercel CLI (Vercel's documented GitHub Actions recipe), not a deploy hook: the docs say the deprecated `github.enabled=false` blocks hooks and don't say whether `git.deploymentEnabled` does.
- **`.github/workflows/ci.yml`:**
  - `test` (every PR and push): `npm ci`, lint, `tsc -b`, `npm test` (fails if the output mentions `supabase.co`), build, then a trimmed local stack (`supabase start -x …`, Postgres/Auth/Kong/PostgREST only, CLI pinned to 3.5.0), `test:db`, `test:integration`. Node 22; unit tests get a placeholder local `VITE_SUPABASE_URL`.
  - `migration-plan` (PRs): `supabase db push --dry-run` against live, so the PR shows exactly what will run.
  - `deploy` (push to `main`, after `test`): GitHub `production` environment, `concurrency: deploy-production` (never cancelled midway). `supabase db push --remote=<ref> --skip-vault --yes`, `migration list`, then `vercel pull` / `vercel build --prod` / `vercel deploy --prebuilt --prod`. A failed migration stops the job before the app deploys.
- **History alignment (done on live 2026-12-05 via MCP):** `scripts/align-migration-history.sql`, guarded to run only on the exact 19 pre-baseline versions. It copied them (statements included) to `supabase_migrations.schema_migrations_pre_baseline`, then left only `20261204200000 baseline` in the history. Fingerprint after: all 12 hashes identical to local, so no schema change. Undo steps are at the bottom of the script.
- **Verified locally:** the YAML parses; both DB suites pass on the trimmed stack; unit tests and build pass in a clean worktree with no `.env.local` and only the CI placeholders (446 tests, 0 `supabase.co`).
- **Not verifiable until pushed:** the GitHub run itself, `db push` against live (should report nothing to apply), the Vercel CLI deploy and branch protection. The user setup checklist is in the handoff: secrets, `production` environment, branch protection, Vercel project ids.
- **Setup (2026-12-05):** `gh` installed and logged in; `production` environment (deployments from `main` only); Vercel project linked (`.vercel/` ignored; the `.env*` rule Vercel appended was removed so `.env.example` stays tracked); Supabase token scoped to the project with Project settings / Database config / Migrations read-only; the database password was reset (the Vercel integration's `POSTGRES_PASSWORD` is write-only and unused by the app).
- **First runs:** PR #1 green (Test 2m22s; dry run "Remote database is up to date"). The merge commit `56b04b6` deployed through the pipeline: `db push` no-op, `migration list` in sync, Vercel CLI production deploy aliased to `reptor-pwa.vercel.app`. Vercel's git integration did not deploy `main` (only the CLI deployment appeared). Then branch protection on `main`: required check "Test (…)", no force pushes or deletion, admins may bypass deliberately, no required reviews (single maintainer).
- **Incident and fix (2026-12-05, ADR 22):** the original deploy step built the app on the runner (`vercel pull` / `vercel build --prod` / `vercel deploy --prebuilt --prod`). The `VITE_*` values are Sensitive in Vercel, so `vercel pull` returned `[SENSITIVE]` and every pipeline deploy until the fix shipped a black screen (masked for the user by the PWA cache). Fixed by building on Vercel (`vercel deploy --prod`), a build-time env guard in `vite.config.ts` and a post-deploy smoke check (`scripts/smoke-check-deploy.sh`). The earlier "first runs" checks only confirmed job success and aliasing, which is why it was missed.
- **Rules documented** (CLAUDE.md, architecture, ADR 21): live changes only via the pipeline, expand-then-contract (PWA caches and offline queues outlive a deploy), MCP `apply_migration` for emergencies only plus a matching file, and pushing `main` now deploys to production.

---

## Out of scope
- Browser end-to-end tests (Playwright). Revisit if UI wiring regressions appear.
- A cloud staging project and preview deployments.
- Load or performance testing.
