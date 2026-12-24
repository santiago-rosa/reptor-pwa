# Epic 33 — Admin Mode

MVP 4 (Reptor 2.0) · Status: **Done** (5/5) · [Roadmap](../../roadmap.md)

## Epic Goal
Before the app is offered publicly (Instagram and elsewhere), the owner has an admin area: which coaches use the app, which clients each one has, how active they are, and whether they've paid. The owner can also act on an account.

## Definition of Done
- Every story's acceptance criteria are checked below.
- Admin access is enforced in the database (RLS / security-definer RPCs), never only in the UI. pgTAP proves a non-admin gets nothing.
- Admins see account and coaching **metadata** (names, emails, counts, dates, payment status), not clients' workout contents. The privacy policy (P28.2) says so.

## Stories
- [x] **P33.1 — Admin role and access foundation**
- [x] **P33.2 — Coaches overview**
- [x] **P33.3 — Coach detail: their clients and activity**
- [x] **P33.4 — Payment status (manual tracking first)**
- [x] **P33.5 — Account actions: revoke Trainer Mode, block, and undo both**

---

### P33.1 — Admin role and access foundation
**Scope:** an `app_admins` table (user id) that no client can write. Seed it by migration or SQL, never from the app. Add an `is_admin()` security-definer helper, admin-only RPCs that return aggregated data, a `RequireAdmin` guard, and an `/admin` area in the desktop `TrainerLayout`-style shell. Show the entry point only to admins. Admin views aren't persisted and are cleared in `resetUserStores()`.
#### Acceptance Criteria
- [x] The owner's account can open `/admin`. Any other account gets nothing, through the UI or by calling the RPCs directly (pgTAP).

**Implementation notes (2026-12-12):** migration `20261212140947_p33_1_admin_foundation`. `public.app_admins` (user id) has RLS on, no policies and no privileges for `anon`/`authenticated`, so nobody reads or writes it through the API, not even an admin. **Seeding:** never in a migration (no account id in the public repo) and never from the app: the owner's row is added by SQL on live after the deploy. `private.is_admin()` (SECURITY DEFINER) is the check every admin RPC starts with; `public.is_app_admin()` (invoker) only answers for the caller. `public.admin_get_overview()` (SECURITY DEFINER, `42501 Not allowed` for non-admins) returns counts only: users, coaches, active links, pending invites, sign-ups / workouts / training athletes in the last 7 days. App: `IAdminRepository` + `CheckAdminAccess` / `GetAdminOverview`, `adminStore` (not persisted, cleared in `resetUserStores()`, one check per session, a failed check counts as "not admin"), `RequireAdmin`, `AdminLayout` (desktop top bar, `max-w-6xl`), `/admin` overview page, and an "Open admin mode" entry in the profile menu shown only to admins (the check runs when the menu opens, not for every user at startup). Unit tests start as "not admin" (`src/test/setup.ts`) so they stay network-free. Tests: pgTAP `16_admin` (14 checks), integration `admin.int.test.ts`, unit tests for the store, guard, page and menu entry. Rollback `supabase/rollbacks/p33_1_rollback.sql`.

### P33.2 — Coaches overview
**Scope:** a table of every account with Trainer Mode on. Name, email, sign-up date, active clients, pending invites, last activity (last plan edit or feedback), and payment status once P33.4 exists. Search, sort and a few headline numbers: total coaches, total clients, sign-ups this week.
#### Acceptance Criteria
- [x] The admin sees every coach with their client count and last activity, and can search and sort the list.

**Implementation notes (2026-12-12):** migration `20261212165032_p33_2_admin_coaches` adds `public.admin_list_coaches()` (SECURITY DEFINER, `42501 Not allowed` unless `private.is_admin()`), one row per `profiles.is_trainer` account: id, email, name, sign-up date, active clients, pending invites, last activity. **Last activity** is coaching work only: the latest `updated_at` of plans and routines the coach wrote for a client or as a template, or `reviewed_at` of feedback they left. Their own training doesn't count, and a coach with none shows "No activity yet". No table or policy changes. App: `IAdminRepository.listCoaches` + `ListAdminCoaches`, `adminStore.fetchCoaches` (its own loading/error), `AdminCoachesTable` under the headline numbers on `/admin` (search by name or email, sortable columns with `aria-sort`, most recently active first, no-activity rows always last). Pure helpers in `utils/adminCoaches.ts`. The headline numbers asked for (coaches, coached clients, sign-ups this week) are P33.1's overview cards; "Coached clients" counts active links, so a client with two coaches counts twice. Payment status joins the table with P33.4. Tests: pgTAP `17_admin_coaches` (13 checks), integration flow in `admin.int.test.ts`, unit tests for the helpers, store and table. Rollback `supabase/rollbacks/p33_2_rollback.sql`.

### P33.3 — Coach detail: their clients and activity
**Scope:** open a coach to see their clients (name, email, linked since, workouts logged in the last 30 days, last workout date), their plans and templates count, and recent coaching activity. It shows counts and dates only, no workout contents.
#### Acceptance Criteria
- [x] For any coach, the admin sees who their clients are and how active each one is.

**Implementation notes (2026-12-14):** migration `20261214150035_p33_3_admin_coach_detail`. Two SECURITY DEFINER RPCs, both refused with `42501 Not allowed` unless `private.is_admin()`. `admin_get_coach(p_coach_id)` returns the coach (email, name, Trainer Mode on/off, sign-up date), active clients and pending invites, plans for clients (current or former), templates (template plans plus template routines outside a plan, as the Templates page shows them), plan/routine edits and feedback in the last 30 days, and last activity. No row for an unknown id; an account that turned Trainer Mode off still opens. `admin_list_coach_clients(p_coach_id)` returns the active clients: email, name, coached since (`trainer_clients.updated_at`: accepting is the last change an active link gets), finished workouts in the last 30 days and last finished workout. The P33.2 last-activity rule moved into `private.admin_coach_last_activity()` (invoker, no API access), used by the list and the detail; `admin_list_coaches` keeps its signature and results. App: `IAdminRepository.getCoach` / `listCoachClients`, `GetAdminCoachDetail` (both in parallel, null when the account doesn't exist), `adminStore.fetchCoachDetail` (never shows another coach while loading, drops a slower answer for a coach already left), `/admin/coaches/:coachId` (`AdminCoachDetailPage`: header, 7 stat cards, clients table, most recent trainer first). Coach names in the coaches table link there. Tests: pgTAP `18_admin_coach_detail` (21 checks), integration flow in `admin.int.test.ts`, unit tests for the store, page and sort helper. Rollback `supabase/rollbacks/p33_3_rollback.sql` (restores the P33.2 body of `admin_list_coaches`).

### P33.4 — Payment status (manual tracking first)
**Scope:** the app has no billing today. Start with a `coach_subscriptions` record per coach (plan, status: trial/active/past_due/cancelled, paid until, note) that **only the admin can edit**, set by hand after a bank transfer or Mercado Pago payment. It's shown in the overview and detail, with a filter for "expired". The coach only sees their own status. Payment-provider integration (Stripe, Mercado Pago subscriptions with webhooks updating the same record) is a later epic. Decide whether an expired coach gets limits, and which ones, before enforcing any.
#### Acceptance Criteria
- [x] The admin can set and see each coach's payment status and paid-until date, and list everyone who's expired or unpaid.
- [x] A coach can't change their own payment status (pgTAP).

**Implementation notes (2026-12-14):** migration `20261214153005_p33_4_coach_subscriptions` adds `public.coach_subscriptions` (one row per coach: `plan` ≤ 60, `status` trial/active/past_due/cancelled, `paid_until` date, admin `note` ≤ 500, `updated_at`, `updated_by`). It's written only by `admin_set_coach_subscription` (SECURITY DEFINER upsert, `42501` unless admin, `P0002 Coach not found`, blank plan/note → null) and listed only by `admin_list_coach_subscriptions`. Nobody else has any API access to the table, not even the coach it's about (RLS on, no policies, no privileges): the owner keeps it private until deciding otherwise (2026-12-14). **Expired or unpaid** = no record, past due, cancelled, or paid-until before today (`paymentStanding`, the admin's local date). App: `ListCoachSubscriptions` / `SetCoachSubscription` (trims, `paymentPlanTooLong` / `notesTooLong` codes), `adminStore.subscriptions` (by coach id) with `fetchSubscriptions` / `saveSubscription`. The coaches table gets a sortable Payment column (soonest paid-until first) and an "All / Expired or unpaid (n)" filter. The coach page gets a Payment panel with the record and an edit form. **Decisions:** the record is for the admin only: coaches can't read it and aren't notified, and nothing is enforced on expiry (the panel says so). Whether coaches see their status, and what an expired coach can't do, are open product decisions (ADR 45). Tests: pgTAP `19_coach_subscriptions` (24 checks), integration flow in `admin.int.test.ts`, unit tests for the standing rule, use case, store, helpers, table and form. Rollback `supabase/rollbacks/p33_4_rollback.sql` (drops the records).

### P33.5 — Account actions: revoke Trainer Mode, block, and undo both
**Scope:** let the admin suspend a coach, which turns off their Trainer Mode access and hides their entry point, and reactivate them. Their clients' own data and athlete access stay untouched. Record who did what and when in a small audit log. **Extended 2026-12-16:** the admin can also block an account (no sign-in) and unblock it.
#### Acceptance Criteria
- [x] A suspended coach can't use Trainer Mode (enforced by RLS), their clients keep using the app, and reactivating restores everything.
- [x] Every admin action is recorded with time and admin.
- [x] A blocked account can't sign in or refresh its session until unblocked. Admin accounts can't be blocked.

**Implementation notes (2026-12-16):**
- Migration `20261216204702_p33_5_account_actions`, rollback `supabase/rollbacks/p33_5_rollback.sql`. It builds on P35.1 (`coach_access_requests`), so it merges after #59.
- **Revoke = pause.** The coach-side helpers `is_active_trainer_of`, `is_linked_trainer_of` and `can_trainer_read_session` now also require `private.caller_is_trainer()`. Every policy and coaching RPC built on them refuses a revoked coach, even through the API: client workouts, plans and routines, notes, feedback, custom exercises and stats.
- `is_active_link` is unchanged, so clients keep seeing the coach's plans, and links stay as they are. `accept_trainer_invite` refuses a revoked coach's invites. Restoring brings everything back.
- The request row becomes `revoked`: `my_coach_access()` returns it, and `request_coach_access()` won't reopen it. A declined request can still be reopened.
- **Block** sets `auth.users.banned_until` to 2999-12-31 (Supabase Auth refuses sign-in and refresh with "User is banned") and deletes the user's `auth.sessions` (refresh tokens cascade). An access token already issued lives out its hour. Admins can't be blocked (`22023`). Live allows the migration's `postgres` role to update `auth.users` and delete `auth.sessions` (checked 2026-12-16).
- RPCs: `admin_set_trainer_mode(user, on)` (also grants Trainer Mode directly, without a request) and `admin_set_account_blocked(user, blocked)`. Every call is written to `admin_actions` (admin, target, action, time; private, no UI yet).
- `admin_list_coaches` keeps revoked coaches and gains `is_trainer` and `blocked`. `admin_get_coach` gains `blocked` and `is_admin`. Both were dropped and recreated: only admin mode reads them.
- App: `SetTrainerMode` / `SetAccountBlocked`. `adminStore.setTrainerMode` / `setAccountBlocked` patch the open detail and the list in place. `AdminAccountActions` sits on the coach page: revoke and block ask for confirmation with the consequences spelled out, and restore and unblock take one tap. The coaches table and coach header get "Trainer Mode off" and "Blocked" badges. Profile shows a revoked coach "Trainer Mode is off" with WhatsApp. A blocked sign-in reads "This account is blocked".
- A revoked coach whose app is already open keeps the cached profile until the next launch, but every data request is refused meanwhile.
- **Not covered:** blocking an athlete who isn't (or wasn't) a coach needs an accounts page in admin. For now it's `select public.admin_set_account_blocked('<id>', true)` in SQL as the admin, or a later story.
- Tests: pgTAP `22_account_actions_test.sql` (43 checks), `accountActions.int.test.ts` (2 flows, including a real banned sign-in), and unit tests for the panel, the store, the Profile state and the error text.

## Later additions
- **Gyms page (Epic 36, P36.1, 2026-12-17):** admin mode gained `/admin/gyms`, linked from the admin header. Only the admin creates gyms there, links or changes their owners by email, and sees every gym with its owner, coaches and members. See [Epic 36](../../epics/epic-36-training-centers.md).
