# Epic 17 — Client Roster & Onboarding

> **Archived** — shipped 2026-12-02 (MVP 2, Phase 2). Status: [../roadmap.md](../../roadmap.md). Design decisions: [../architecture.md](../../architecture.md#key-decisions-adrs).

## Epic Goal
Let a trainer invite clients, see their roster with activity at a glance, and open a per-client hub; let a client accept several trainers and disconnect from them.

## Definition of Done
- Invite → accept works signed in or signed out, for several trainers per client, with writes only through authorizing RPCs.
- Roster and client hub are responsive and only show data RLS allows.
- Unlinking revokes access immediately and keeps the client's data.

## Stories
- [x] **P17.1 — Trainer Client List Page (`/trainer/clients`)**
- [x] **P17.2 — Multi-Trainer Invite & Accept Flow (Email / Invite Code)**
- [x] **P17.3 — Client Detail Hub (`/trainer/clients/:clientId`)**

---

### P17.1 — Trainer Client List Page (`/trainer/clients`)
**Status**: ✅ DONE (2026-12-01) — migration `supabase/migrations/20261201202237_p17_1_trainer_client_stats.sql`, rollback `supabase/rollbacks/p17_1_rollback.sql`
**Goal**: Responsive dashboard of active, pending and archived clients with search and quick activity status.

#### Scope
- Trainer roster store; client list page + `ClientCard`: search by name/email, tabs `Active` / `Pending Invites` / `Archived`, responsive grid (1 col mobile, 2–3 desktop) showing last workout, weekly workouts, active plans; `+ Add Client` and empty state.

#### Acceptance Criteria
- [x] Trainer can search and filter clients across `Active`, `Pending Invites`, and `Archived`.
- [x] Layout adapts cleanly from mobile single-column list to desktop multi-column grid.

#### Implementation notes
- Built in the existing `TrainerClientsPage.tsx` (not a new `ClientListPage.tsx`) + `components/ClientCard.tsx`; filtering/search/date formatting in `utils/clientRoster.ts`.
- Stats come from one RPC, `get_trainer_client_stats()` — **SECURITY INVOKER**, so RLS decides visibility (active clients only). "Weekly workouts" = finished sessions in the **last 7 days**; "plans" = all plans the client owns (plans have no active flag). A stats failure never blocks the roster.
- Pending cards: Copy link + Cancel (confirm) → `archive_trainer_link`. Archived cards distinguish "No longer connected" from "Invite closed" (declined/cancelled).
- The roster re-fetches on every visit so newly accepted invites appear.

---

### P17.2 — Multi-Trainer Invite & Accept Flow (Email / Invite Code)
**Status**: ✅ DONE (2026-12-01) — migration `supabase/migrations/20261201200746_p17_2_trainer_invite_rpcs.sql`, rollback `supabase/rollbacks/p17_2_rollback.sql`
**Goal**: Trainers invite clients by email or shareable link/code; clients accept multiple trainers.

#### Scope
- `InviteClientModal` (email or shareable `/join/:code` link) creating a `pending` link.
- `/join/:code` route for logged-in and new users; "Pending Trainer Invites" banner with Accept/Decline; list of connected trainers with disconnect.

#### Acceptance Criteria
- [x] A user can accept invites from multiple trainers without overwriting previous trainer links.
- [x] Accepting an invite immediately activates the relationship in `trainer_clients`.

#### Implementation notes
- **DB (all writes via SECURITY DEFINER RPCs, `search_path=''`, `authenticated` only)**: `create_trainer_invite(p_email?)` (trainers only; normalizes email, idempotent per pending email, blocks self-invites and re-inviting an active client, max 100 pending), `get_trainer_invite_by_code`, `get_my_pending_trainer_invites`, `accept_trainer_invite(p_invite_id? | p_code?)`, `decline_trainer_invite`, `archive_trainer_link` (either side; revokes access immediately).
- **Email invites** can only be accepted by the account whose **confirmed** email matches (`private.confirmed_email_of`); they show in the banner and via link. **Link invites** (no email) are single-use, code-only. Re-accepting from a previously linked trainer reactivates the old link instead of duplicating.
- Advisor lint 0029 ("authenticated can execute SECURITY DEFINER") on these 6 functions is intentional: they are the app's API and authorize internally.
- **No email is sent** — the trainer copies the `/join/:code` link from `InviteClientModal`. Transactional email is a possible follow-up.
- `/join/:code` (`JoinTrainerPage`) works signed out: `RequireAuth` remembers the path (`utils/postLoginRedirect.ts`, localStorage, 24h, `/join/*` only) and returns there after email or Google login.
- Client UI: `PendingTrainerInvites` banner on `/routines`; `MyTrainersSection` (confirm-to-disconnect) in the Profile menu; both explain trainer access (`TrainerAccessNote`).
- Stores: `trainerConnectionsStore` (athlete side) and `trainerClientsStore` (trainer side); both online-only, cleared by `resetUserStores()`.
- Verified with a self-rolling-back SQL simulation (non-trainer, trainer, second trainer, client, unconfirmed user, unrelated user, anon).

---

### P17.3 — Client Detail Hub (`/trainer/clients/:clientId`)
**Status**: ✅ DONE (2026-12-02) — no DB changes
**Goal**: One workspace for managing a single client on desktop and mobile.

#### Scope
- Header (name, email, last workout, Archive/Unlink with confirmation) and tabs: Overview, Plans & Routines, History, Progress.

#### Acceptance Criteria
- [x] Trainer can switch between Overview, Plans & Routines, History, and Progress for the selected client.
- [x] Archiving a client revokes trainer access while preserving the client's own data.

#### Implementation notes
- The page kept its name, `pages/trainer/TrainerClientDetailPage.tsx`. Active tab lives in the URL (`?tab=plans|history|progress`).
- `GetAllPlans` / `GetAllRoutines` / `GetWorkoutHistory` take an optional `targetUserId`. `clientDetailStore` loads one client's plans, routines and sessions; never persisted, clears when switching clients (stale responses ignored), reset on sign-out and unlink.
- Renders only for an **active** link from `trainerClientsStore` (roster refreshed on visit); otherwise "Client not available".
- Unlink uses `archive_trainer_link` behind a confirmation; the client keeps all data, including what the trainer created.
- **Overview**: 7/30-day workout counts, plan and routine counts, 3 most recent sessions. Quick actions (`+ Create Plan`, `+ Create Routine`, `Assign Template`) are **disabled ("coming soon")** until P18.1 / P18.2.
- **Plans & Routines**: read-only, grouped by plan, author badges (`By you` / `Self-created` / `By <name>`; routines badged only when author differs from the plan's). A plan by *another* trainer shows "Another trainer" (profile RLS hides co-trainers).
- **History**: finished sessions, newest first; cards static until P19.2 (`SessionSummaryCard` is non-interactive without `onClick`).
- **Progress**: `components/ExerciseProgressView.tsx` extracted from `ProgressPage` (takes `sessions`) — P19.1's main task done early; `/progress` unchanged.
