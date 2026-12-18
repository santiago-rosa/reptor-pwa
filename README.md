# Reptor

A mobile-first, offline-capable PWA for gym workout tracking (routines, live set logging with weight/reps/RPE, history, progress), with a **Trainer Mode** where a coach manages several clients and a client can have several coaches.

**Production:** https://reptor-pwa.vercel.app (moving to **https://reptor.app** on Cloudflare, Epic 37; during the move CI deploys to both)

This README is the operating manual: how to run it, test it, change the database and ship. Design and product docs live in [`docs/`](#docs-map).

---

## Contents
- [Stack](#stack)
- [One-time setup](#one-time-setup)
- [Command cheat sheet](#command-cheat-sheet)
- [Running the app](#running-the-app)
- [Tests](#tests)
- [Changing the database](#changing-the-database)
- [Shipping a change](#shipping-a-change)
- [How deploys work](#how-deploys-work)
- [Secrets, tokens and environment variables](#secrets-tokens-and-environment-variables)
- [Troubleshooting](#troubleshooting)
- [Working with Claude Code](#working-with-claude-code)
- [Docs map](#docs-map)

---

## Stack
Vite + React 19 + TypeScript (strict) + Tailwind v3 + React Router v7 + Zustand v5 + Supabase (Postgres, Auth, Edge Functions) + vite-plugin-pwa + IndexedDB (`idb-keyval`) + Recharts. Tests: Vitest + React Testing Library, pgTAP. Lint: oxlint. Hosting: Vercel. CI/CD: GitHub Actions.

Architecture in one line: `src/domain` (pure TS) ← `src/infrastructure/supabase` (repositories) ← `src/presentation` (UI, Zustand stores wire everything). Details in [docs/architecture.md](docs/architecture.md).

---

## One-time setup

**Tools** (macOS):
```bash
brew install node                      # Node 22+ recommended (Node 20 works)
brew install supabase/tap/supabase     # Supabase CLI (local database, migrations, pgTAP)
brew install gh                        # GitHub CLI (PRs, secrets, CI status)
# Docker Desktop: https://www.docker.com/products/docker-desktop/ (the local Supabase runs in it)
```

**Project:**
```bash
npm ci                                 # install dependencies
cp .env.example .env.local             # then fill in the LIVE project URL + publishable key
npm run db:start                       # first run downloads the Supabase images (a few minutes)
npm run db:reset                       # build the local database from supabase/migrations + seed.sql
```

**Logins** (only needed for the things that use them):
```bash
gh auth login                          # GitHub CLI: browser login
npx vercel link                        # Vercel CLI: login + link this folder to the reptor-pwa project
# Cloudflare needs no local login: CI deploys with a token. To try the Worker locally (Node 22+):
#   npm run build && npx wrangler@4 dev
```

---

## Command cheat sheet

| Command | What it does |
| :--- | :--- |
| `npm run dev` | App at http://localhost:5173 against the **LIVE** Supabase (`.env.local`) |
| `npm run dev:local` | App against the **LOCAL** Supabase (writes `.env.localdb`, needs `db:start`) |
| `npm run db:start` / `db:stop` | Start / stop the local Supabase stack (Docker) |
| `npm run db:reset` | Rebuild the local DB from scratch: all migrations + exercise catalog. **Wipes local data** |
| `supabase migration new <name>` | Create a new, timestamped migration file in `supabase/migrations/` |
| `supabase migration up` | Apply only the pending migrations to the local DB (keeps local data) |
| `supabase migration list` | Which migrations the local DB has applied |
| `supabase status` | Local stack URLs and keys; Studio (DB UI) is at http://127.0.0.1:54323 |
| `npm test` | Unit/component tests (network-free, no database needed) |
| `npm run test:integration` | Multi-user flows against the local DB (needs `db:start`) |
| `npm run test:db` | pgTAP security tests (RLS, triggers, RPCs) against the local DB |
| `npm run test:watch` | Unit tests in watch mode |
| `npx tsc -b` | Type-check only |
| `npm run lint` | oxlint |
| `npm run build` | Type-check + production build into `dist/` |
| `gh pr create` / `gh pr checks <n>` | Open a PR / see its CI status |
| `gh run list --branch main` | Recent CI runs on `main` (deploys) |

**Before opening a PR**, all of these should pass (CI runs them anyway):
```bash
npm test && npx tsc -b && npm run lint && npm run build && npm run test:db && npm run test:integration
```

---

## Running the app

| Mode | Command | Database | Use it for |
| :--- | :--- | :--- | :--- |
| Live | `npm run dev` | Production Supabase | UI work with your real account. Careful: writes are real |
| Local | `npm run dev:local` | Local Docker Supabase | Anything touching the schema, and safe experiments |

**Local mode notes:**
- Register test users at `/register` with any address (e.g. `coach@test.local`). Email confirmation is off locally, so you're signed in immediately.
- Google login isn't configured locally.
- `npm run db:reset` gives you a clean database again at any time.
- Local database UI (Supabase Studio): http://127.0.0.1:54323

---

## Tests

| Suite | Command | Needs | Covers |
| :--- | :--- | :--- | :--- |
| Unit & component | `npm test` | nothing | Domain use cases, stores, utils, pages (network mocked). Must never contact Supabase: CI fails if the output mentions `supabase.co` |
| Integration | `npm run test:integration` | local stack | Real multi-user flows through the real use cases and repositories: athlete, invites, coach-owned items, unlink/re-link, templates, AI import, client session detail. Files: `src/test/integration/*.int.test.ts` |
| Database security (pgTAP) | `npm run test:db` | local stack | Every access rule tested directly in SQL, one check per rule. Files: `supabase/tests/*_test.sql` |

- **Integration tests** create their own `@test.local` users on every run, so no reset is needed between runs. The harness refuses to run against anything but localhost, so it can't touch live.
- **pgTAP files** run inside a transaction that's rolled back, so nothing persists. Shared fixtures are in `supabase/tests/_helpers.psql` (`tests.create_user`, `tests.act_as`, …).
- **Rule:** any change to RLS, triggers or RPCs adds or updates a pgTAP file. Any change to repositories or multi-user behaviour adds or updates an integration flow.

---

## Changing the database

The source of truth is `supabase/migrations/`, starting with `20261204200000_baseline.sql`. **Live is only changed by CI** when a PR is merged; never by hand.

### 1. Write the migration
```bash
git switch -c feat/<story>-<slug>
supabase migration new add_something     # creates supabase/migrations/<timestamp>_add_something.sql
# write the SQL, then:
npm run db:reset                         # apply it (with everything else) to a fresh local DB
npm run test:db && npm run test:integration
```
Also add a rollback script to `supabase/rollbacks/` (an emergency tool; normally you fix forward).

### 2. Regression-test it locally
**There are no preview deployments**, so regression-test every change locally. With a migration, use the local stack: the live database doesn't have it until you merge.
```bash
gh pr checkout <PR number>    # or: git switch <branch>
npm run db:start              # if not running
npm run db:reset              # local DB = all migrations, including the new one
supabase migration list       # optional: the new version shows in the "Local" column
npm run dev:local             # test in the browser at http://localhost:5173
```
To keep your local test data instead of wiping it: `supabase migration up`. `db:reset` is the more faithful test, because CI builds the database from scratch the same way.

**Optional backwards-compatibility check:** keep the migrated local DB and run the *current production* code against it. If the old app still works, the migration is safe to deploy before the new app:
```bash
git switch main && npm run dev:local
```

### 3. The rule that keeps deploys safe: expand, then contract
The database changes **before** the app, and old app versions keep running for a while (the deploy itself, cached PWAs, offline-queued workouts replayed later). So every migration must work with the app that's currently in production:

| Change | One release? | How |
| :--- | :--- | :--- |
| New table, new nullable/defaulted column, new policy or function | ✅ | Just ship it |
| Rename a column | ❌ | Release 1: add the new column, copy data, app uses the new one. Release 2 (days later): drop the old |
| Drop a column or table | ❌ | Release 1: app stops using it. Release 2: drop it |
| Tighten a rule old clients rely on | ⚠️ | Check what the old app and the offline queue still send |

### 4. On the PR
The **"Migrations that would run on live (dry run)"** job lists exactly which migration files will be applied on merge. Check it matches what you expect.

### Emergencies only
If production is broken and can't wait for the pipeline: apply the fix on live via the Supabase MCP (`apply_migration`) or the dashboard SQL editor, then **immediately** commit a migration file named with the version live recorded, so CI treats it as already applied. Afterwards check for drift: run `scripts/schema-fingerprint.sql` locally (`docker exec -i supabase_db_reptor-pwa psql -U postgres -At -F ' ' < scripts/schema-fingerprint.sql`) and in the live SQL editor. Every hash must match.

---

## Shipping a change

```
branch ──► code + tests ──► PR ──► CI green ──► your local regression ──► merge on GitHub ──► CI deploys
```

1. **Branch:** `feat/<story>-<slug>` (e.g. `feat/p19.3-adherence`).
2. **Code + tests**, run the checks above.
3. **Push and open a PR:** `git push -u origin <branch>` then `gh pr create`.
4. **CI on the PR:**
   - **Test**: lint, types, unit, build, pgTAP and integration on a fresh database. **Required**: `main` is protected, so a red Test blocks the merge.
   - **Dry run**: the migrations live would get.
5. **Regression:** locally (see above); there are no preview deployments.
6. **Merge on GitHub.** That's the deploy. Then sync locally:
   ```bash
   git switch main && git pull && git branch -d <branch>
   ```

---

## How deploys work

Merging to `main` runs `.github/workflows/ci.yml`:

1. **Test** job, again on the merged code.
2. **Deploy** job, only if Test passed:
   1. `supabase db push` applies the migrations live hasn't run yet. The history is tracked in live's `supabase_migrations.schema_migrations` table, so each one runs exactly once. No new migrations means nothing happens.
   2. **Only if that succeeded:** `vercel deploy --prod` uploads the code and Vercel **builds it on its servers** (where the Sensitive env values are readable), then publishes it to production (`reptor-pwa.vercel.app`).
   3. **Smoke check:** `scripts/smoke-check-deploy.sh` loads the live app's JavaScript and fails the run if the Supabase URL is missing or a `[SENSITIVE]` placeholder slipped in, and checks that a deep link (`/join/…`) serves the app. It retries for up to 90 s, because right after a deploy the domain can briefly serve the previous `index.html`. You can run it yourself: `sh scripts/smoke-check-deploy.sh https://reptor-pwa.vercel.app`.
   4. **Cloudflare (Epic 37):** CI builds the app itself (`PRODUCTION_BUILD=1`, the Supabase values from the `production` environment's variables, the support number from its secrets), uploads `dist/` to the `reptor` Worker with `npx wrangler@4 deploy` (`wrangler.jsonc`: static assets only, every app route answered with `index.html`), and smoke-checks its `*.workers.dev` address the same way.

- Vercel's own automatic deploys are **off** for every branch (`vercel.json`), so the app can never go live before its migration, and there are no previews.
- If a migration fails, the app isn't deployed, and users stay on the previous working version.
- A build can't even start without a real Supabase URL: `vite.config.ts` refuses to build when `VITE_SUPABASE_URL` / the key are missing or placeholders, and production builds (`PRODUCTION_BUILD=1` in CI, `VERCEL_ENV=production` on Vercel) must use `https://<project>.supabase.co`.
- **For Vercel, never build on the CI runner with `vercel pull` + `vercel build --prebuilt`**: the `VITE_*` values are Sensitive in Vercel, `vercel pull` can't read them, and the app ships with `[SENSITIVE]` baked in. That's what caused the black screen of 2026-12-05. The Cloudflare build doesn't use `vercel pull`: it reads its values from GitHub.
- **Rolling back the app:** Vercel dashboard → Deployments → previous production deployment → "Instant Rollback". Cloudflare dashboard → Workers & Pages → `reptor` → Deployments → pick the previous version → "Rollback".
- **Rolling back the database:** there's no undo. Ship a fixing migration through the pipeline. `supabase/rollbacks/` scripts are for emergencies.
- **Watching a deploy:** `gh run list --branch main`, then `gh run watch <id>`.
- **Cost:** the repo is public, so GitHub Actions minutes are free.

---

## Secrets, tokens and environment variables

### GitHub secrets (used by CI)
| Secret | Where | What it's for | Where it comes from |
| :--- | :--- | :--- | :--- |
| `SUPABASE_ACCESS_TOKEN` | repo | CLI looks up the project | supabase.com/dashboard/account/tokens, scoped to this project: Project settings, Database config, Migrations, all **read-only** |
| `SUPABASE_DB_PASSWORD` | repo | `db push` connects to Postgres (the powerful one) | Supabase → Project Settings → Database → Reset database password |
| `VERCEL_TOKEN` | `production` environment | Deploys to Vercel | vercel.com/account/tokens |
| `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | `production` environment | Which Vercel project | `.vercel/project.json` after `npx vercel link` |
| `CLOUDFLARE_API_TOKEN` | `production` environment | Uploads the app to the `reptor` Worker | Cloudflare → Account API Tokens → custom token, account policy: **Workers Scripts: Edit**, **Account Settings: Read**, this account only, no IP filter |
| `CLOUDFLARE_ACCOUNT_ID` | `production` environment | Which Cloudflare account | Cloudflare account home, right column |
| `VITE_SUPPORT_WHATSAPP` | `production` environment | The support number in the Cloudflare build (kept out of the public repo) | The same number as in Vercel's settings |

GitHub **variables** (not secret, they ship in the app anyway), `production` environment: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`. List them with `gh variable list --env production`.

- List them (names only): `gh secret list` and `gh secret list --env production`.
- Replace one: `gh secret set <NAME>` (add `--env production` for the Vercel and Cloudflare ones), then paste the value at the prompt. Run it in a real terminal.
- **Tokens expire.** When one does, the PR dry run or the deploy fails with an auth error. Create a new token and `gh secret set` it again.
- The `production` environment only accepts deployments from `main`. GitHub hides secret values in logs (`***`) and never gives them to fork PRs.

### App environment variables
Only `VITE_*` variables reach the browser: Vite inlines them into the JavaScript at build time. They're public by design, and data is protected by RLS.

| File / place | Used by | Contents |
| :--- | :--- | :--- |
| `.env.local` (gitignored) | `npm run dev` | Live `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (template: `.env.example`). Sign-in returns to whatever address the app is open on, so there's no redirect setting any more (P37.1) |
| `.env.localdb` (gitignored, generated) | `npm run dev:local` | Local stack URL + key, written by `scripts/local-env.sh` |
| Vercel → Settings → Environment Variables | Vercel's production build | The `VITE_*` variables with production values, stored as **Sensitive** (unreadable outside Vercel's builders, so the Vercel build runs on Vercel). `VITE_AUTH_REDIRECT_URL` there is no longer read |
| GitHub `production` environment (variables + `VITE_SUPPORT_WHATSAPP` secret) | The Cloudflare build in CI | See the table above |

The Vercel–Supabase integration also added server-side variables (`POSTGRES_*`, `SUPABASE_SERVICE_ROLE_KEY`, …). The app doesn't use them. **Never give a secret key a `VITE_` prefix**: it would be published in the JavaScript bundle.

---

## Troubleshooting

| Symptom | Fix |
| :--- | :--- |
| "Local Supabase is not running" | Start Docker Desktop, then `npm run db:start` |
| "The local database has no exercise catalog" | `npm run db:reset` |
| Changed `supabase/config.jsonc` but nothing changed | Restart the stack: `npm run db:stop && npm run db:start` |
| Integration tests hit an auth rate limit | Make sure the stack was restarted after config changes (the local limit is raised in `config.jsonc`) |
| Supabase CLI error about Node and WebSocket | Use Node 22+ (the test harness already handles Node 20) |
| CI dry run/deploy: "password authentication failed" | The DB password changed: reset it in Supabase and `gh secret set SUPABASE_DB_PASSWORD` |
| CI: permission error from the Supabase API | The access token lacks a permission (the log names it) or expired: edit/recreate it and `gh secret set SUPABASE_ACCESS_TOKEN` |
| CI deploy failed at the Vercel step | Usually an expired `VERCEL_TOKEN`. Recreate it and `gh secret set VERCEL_TOKEN --env production`, then re-run the job on GitHub |
| CI deploy failed at the Cloudflare step | An expired or too-narrow `CLOUDFLARE_API_TOKEN` (the log names the missing permission): recreate it and `gh secret set CLOUDFLARE_API_TOKEN --env production`. "Refusing to build" means a missing `VITE_SUPABASE_*` variable in the `production` environment |
| Migration failed in the deploy | Nothing went live (the app deploy was skipped). Reproduce with `npm run db:reset` locally, fix in a new PR |
| Merge button blocked | The required **Test** check is red or still running: `gh pr checks <n>` |

---

## Working with Claude Code

This repo is set up for Claude Code (`CLAUDE.md` holds the project rules it follows). Things it can do for you, and example requests:

| Task | Example request |
| :--- | :--- |
| Implement the next story end to end (code, tests, docs, epic/roadmap updates) | "Continue with the next story" / "Start P19.3" |
| Pick what to do next | "Which story should we do next?" |
| Write a migration the safe way (local first, pgTAP + integration tests, rollback, expand/contract) | "Add a `notes` column to sessions for P20.1" |
| Run every check | "Run all the checks" |
| Push a branch and open a PR | "Push it and open the PR" (it always asks first) |
| Watch CI and report | "Watch the PR checks" / "Did the deploy succeed?" |
| Merge housekeeping after you merge on GitHub | "I merged the PR" (syncs `main`, deletes the branch, confirms the deploy) |
| Investigate a CI failure | "The deploy failed, look at it" |
| Read live data or check for drift (read-only, via the Supabase MCP) | "Run the schema fingerprint on live and local" / "Check the Supabase advisors" |
| Explain a part of the system | "Explain how the offline sync works" |

Things it won't do on its own:
- push without you asking;
- change live except through the pipeline (or in a declared emergency);
- handle secret values: you paste them into `gh secret set` yourself.

---

## Docs map
- [docs/roadmap.md](docs/roadmap.md): MVP/epic status and the current focus.
- [docs/epics/](docs/epics/): active epics with stories, acceptance criteria and implementation notes.
- [docs/architecture.md](docs/architecture.md): layers, routes, data model, RLS, auth, offline sync, database change process, ADRs.
- [docs/archive/](docs/archive/): shipped MVPs and finished epics.
- [CLAUDE.md](CLAUDE.md): the project rules (conventions, delivery workflow, database rules).
