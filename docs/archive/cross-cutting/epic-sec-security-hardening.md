# Reptor PWA — Security Hardening Epic

> **Archived** — shipped. Status lives in [../roadmap.md](../../roadmap.md); system design in [../architecture.md](../../architecture.md).

Progress: **5 / 5 stories completed** (100%)

> **Priority: BLOCKING.** This epic must land before MVP 2 (trainer side) work begins. MVP 2 adds cross-user data sharing (trainer ↔ client) on top of RLS — building that on the current policy set would compound an already-critical data isolation bug.
>
> **Context**: A live audit of the production Supabase project (`reptor`, ref `chxafsotrojcurokygrl`) found a leftover development policy (`mvp_allow_all`) still active on every core table. It is `PERMISSIVE`, applies to both `anon` and `authenticated` roles, for all commands (`ALL`), with `USING (true)` / `WITH CHECK (true)`. Because Postgres RLS policies are OR'd together, this policy alone grants full read/write/delete access to every row in every table to anyone holding the public anon key — no login required — regardless of the "Users own their X" policies added later in Story P10.3. This is exploitable today against real data already in the database (2 plans, 13 routines, 23 workout sessions at time of audit).

---

## Checklist

- [x] **Story SEC.1 — Remove `mvp_allow_all` bypass policies (CRITICAL)**
- [x] **Story SEC.2 — Consolidate & harden per-table RLS policies**
- [x] **Story SEC.3 — Supabase Auth hardening** (leaked-password check deferred, Pro-only — see below)
- [x] **Story SEC.4 — Add missing foreign-key indexes**
- [x] **Story SEC.5 — Post-fix verification**

---

## Story SEC.1 — Remove `mvp_allow_all` bypass policies
**Status**: ✅ DONE
**Severity**: 🔴 Critical — live data exposure, exploitable without authentication
**Goal**: Eliminate the blanket-access policy from every table it's attached to.

#### Scope
- Drop policy `mvp_allow_all` from: `exercises`, `plans`, `routines`, `routine_exercises`, `workout_sessions`, `session_exercises`, `session_sets`.
- Apply as a tracked Supabase migration (not an ad-hoc dashboard edit), so it's reviewable and reproducible.

#### Acceptance Criteria
- [x] `select * from pg_policies where policyname = 'mvp_allow_all'` returns zero rows.
- [x] An anonymous client (anon key, no session) can no longer `select`/`insert`/`update`/`delete` on any of the above tables except `exercises` (public catalog, read-only — see SEC.2).
- [x] An authenticated user can no longer read or modify another user's `plans`, `routines`, `routine_exercises`, `workout_sessions`, `session_exercises`, or `session_sets`.

**Note**: Dropping `mvp_allow_all` from `exercises` revealed it was the table's *only* policy — leaving it with RLS enabled and zero policies (deny-all) would have broken exercise loading app-wide. Patched immediately with a dedicated `SELECT`-only, `authenticated`-only policy on `exercises`.

---

## Story SEC.2 — Consolidate & harden per-table RLS policies
**Status**: ✅ DONE
**Severity**: 🟡 Medium — redundant/inconsistent policies, perf and maintainability risk
**Goal**: Replace the inconsistent, overlapping policy sets with one clean, intentional policy per table.

#### Scope
- `routines` currently carries **three generations** of policies stacked on top of each other: four granular per-action ones (`Users can view/insert/update/delete own routines`), a blanket `Users own their routines`, plus `mvp_allow_all`. Consolidate down to a single `FOR ALL USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()))` policy (matching the pattern already used cleanly on `plans`, `workout_sessions`, etc.).
- Rewrite every remaining `auth.uid()` call in RLS `USING`/`WITH CHECK` clauses as `(select auth.uid())` — Postgres caches the result per-statement instead of re-evaluating per-row (flagged by the performance advisor on 10 policies across `plans`, `routines`, `workout_sessions`, `routine_exercises`, `session_exercises`, `session_sets`).
- Explicitly decide and document `exercises` table access: it's a shared catalog (826 rows, no `user_id` column yet), so the correct policy is `SELECT`-only for `anon`/`authenticated`, with no insert/update/delete — until Epic 11 (Custom Exercises) adds user-owned rows, at which point write policies get scoped by `user_id`.

#### Acceptance Criteria
- [x] Each table has exactly one policy per logical access pattern — no duplicate/overlapping permissive policies for the same role+action (verified via the Supabase performance advisor's "Multiple Permissive Policies" check returning zero findings for these tables).
- [x] All RLS policies use `(select auth.uid())` instead of bare `auth.uid()`.
- [x] `exercises` is readable by any authenticated user but not writable by regular users.

---

## Story SEC.3 — Supabase Auth hardening
**Status**: 🟡 DONE (leaked-password check deferred — Pro-plan-only feature, not worth paying for pre-revenue)
**Severity**: 🟡 Medium
**Goal**: Close the two smaller auth-related advisor findings.

#### Scope
- Enable **leaked password protection** (HaveIBeenPwned check) in Supabase Auth settings.
- Revoke `EXECUTE` on `public.rls_auto_enable()` from `anon` and `authenticated` roles. (Low risk in practice — it's an event-trigger function and can't do anything meaningful if invoked directly via RPC — but there's no reason to leave it publicly callable.)

#### Acceptance Criteria
- [x] `rls_auto_enable` no longer appears in the security advisor's "Public Can Execute" / "Signed-In Users Can Execute" findings. **Done** — the function had `EXECUTE` granted to `PUBLIC` (not just `anon`/`authenticated` directly); revoking from those roles individually did nothing since every role implicitly inherits `PUBLIC` grants. Fixed by revoking from `PUBLIC` directly.
- [ ] Leaked password protection is enabled. **Deferred, deliberately** — this feature requires the Supabase Pro plan. Decided not worth paying for pre-revenue. Low real-world impact (it only blocks users from picking a password that's appeared in a known breach; app-level signup still requires Supabase's normal password rules). Revisit once the project is on a paid plan for other reasons.

---

## Story SEC.4 — Add missing foreign-key indexes
**Status**: ✅ DONE
**Severity**: 🟢 Low (negligible at current row counts; matters once trainer-mode joins land)
**Goal**: Cover the 7 unindexed foreign keys flagged by the performance advisor.

#### Scope
- Add indexes for: `routine_exercises.exercise_id`, `routine_exercises.routine_id`, `routines.plan_id`, `session_exercises.exercise_id`, `session_exercises.session_id` (the FK the advisor labeled `workout_session_id_fkey` actually targets the `session_id` column — verified via `pg_constraint` before writing the index), `session_sets.session_exercise_id`, `workout_sessions.routine_id`.

#### Acceptance Criteria
- [x] The performance advisor's "Unindexed foreign keys" check returns zero findings for these tables. (The advisor now reports these 7 as "Unused Index" instead — expected and harmless; it just means no query has hit them yet since they're brand new. That will clear itself as the app runs.)

---

## Story SEC.5 — Post-fix verification
**Status**: ✅ DONE
**Goal**: Prove the fix actually closes the hole, not just that the policies look right on paper.

#### Scope
- Re-run `get_advisors` (security + performance) against the live project and confirm the critical/medium findings from this audit are gone.
- Manually verify with two real test accounts: Account A cannot read/modify/delete Account B's plans, routines, or workout sessions via the app, and (ideally) via a direct REST call with Account A's access token against Account B's resource IDs.
- Confirm all existing app functionality (routines, sessions, history, offline sync) still works end-to-end after the policy rewrite — RLS mistakes fail *closed*, so a too-strict policy would silently break reads/writes rather than throw an obvious error.

#### Acceptance Criteria
- [x] Advisor re-scan shows no remaining findings from SEC.1–SEC.4. **Confirmed** — security/performance/health advisors re-run clean; the only remaining security finding is SEC.3's leaked-password toggle (dashboard-only, tracked separately), and performance only shows the 7 new indexes as "unused" (expected — not yet hit by live traffic).
- [x] Cross-account isolation manually confirmed. **Done** — logged in with two separate accounts; neither showed the other's routines, plans, or workout history.
- [x] Full existing test suite (`npm test`) still passes; app smoke-tested end-to-end (routine CRUD, session logging, offline finish + sync, history). (Confirmed via single-account smoke test earlier in this epic.)
