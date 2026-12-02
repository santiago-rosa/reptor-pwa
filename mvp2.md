# Reptor PWA — MVP 2: Trainer Side

Progress: **6 / 14 stories completed** (43%)

> **Context & Prerequisites**:
> - **MVP (`mvp.md`)**: 35 / 35 stories completed (100%) — athlete/client workout library, active session logging, history, and Supabase auth.
> - **MVP 1 (`mvp1.md`)**: Epics 13 (Offline Sync & Queue), 14 (AI JSON Import), and 15 (RPE, Rep Ranges, Previous Performance) are implemented. **Epic 9 (Progress Tracking UI — P9.1 & P9.2)**, Epic 11 (Custom Exercises), and Epic 12 (AI Progress Analysis) remain TODO.
> - **MVP 2 Goal**: Add the **Trainer** experience on top of the existing Clean Architecture (`domain` → `infrastructure` → `presentation`) and Supabase backend, delivered progressively step by step.

---

## Key Requirements & Design Principles

1. **Trainers are also regular users (no hard role lock)**:
   - Every account is a normal Reptor user who can log their own workouts, AND can optionally enable **Trainer Mode** (`is_trainer = true`).
   - A trainer can also be a **client of another trainer** (e.g., a coach who has their own coach).
2. **Multiple trainers per client (N:M) with attribution badges**:
   - A user can connect with **multiple active trainers** at the same time (e.g., a Strength Coach and a Mobility/Running Coach).
   - On the client's `/routines` page, plans and routines created/assigned by a trainer display a clear **trainer badge** (e.g., `Coach Alex`, `Coach Maria`) so the user always knows who assigned each plan/routine.
3. **Desktop + Mobile Responsive Trainer UI**:
   - Currently `AppLayout` constrains content to `max-w-md` for mobile-first workout logging.
   - Trainer routes (`/trainer/*`) will use a dedicated **`TrainerLayout`** with a **desktop sidebar + wide multi-column workspace** (`max-w-6xl` / `max-w-7xl`) on `md:`/`lg:` screens, while collapsing cleanly to mobile navigation on small screens.
   - Athlete routes (`/routines`, `/history`, `/progress`, `/session`) retain their focused mobile-first layout.
4. **Progressive Execution Order**:
   - Build in 5 incremental phases (Epics 16 → 17 → 18 → 19 → 20) so every phase leaves the app working, tested, and deployable.

---

## DB Schema & Domain Entity Changes

### Entity-Relationship Overview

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
        text notes "coaching notes"
    }
    ROUTINE_EXERCISES {
        uuid id PK
        uuid routine_id FK
        uuid exercise_id FK
        int sets
        int reps_min
        int reps_max
        text notes "exercise cues"
    }
    WORKOUT_SESSIONS {
        uuid id PK
        uuid user_id FK "athlete who trained"
        uuid routine_id FK
        text routine_name
        text trainer_feedback "post-session note"
        timestamptz reviewed_at
    }

    PROFILES ||--o{ TRAINER_CLIENTS : "coaches (trainer_id)"
    PROFILES ||--o{ TRAINER_CLIENTS : "trains under (client_id)"
    PROFILES ||--o{ PLANS : "owns (user_id)"
    PROFILES ||--o{ ROUTINES : "owns (user_id)"
    PLANS ||--o{ ROUTINES : "contains"
    ROUTINES ||--o{ ROUTINE_EXERCISES : "has"
    PROFILES ||--o{ WORKOUT_SESSIONS : "logs (user_id)"
```

### Existing Codebase Files to Review & Update
- **Domain Entities**:
  - `src/domain/entities/Plan.ts` → add `createdBy?: string | null` and optional `createdByName?: string | null` (for trainer badge display).
  - `src/domain/entities/Routine.ts` → add `createdBy?: string | null`, `createdByName?: string | null`, and `notes?: string | null` (Epic 20); `RoutineExercise` → add `notes?: string | null`.
  - `src/domain/entities/WorkoutSession.ts` → add `trainerFeedback?: string | null` and `reviewedAt?: string | Date | null` (Epic 20).
- **Supabase Row Types & Repositories** (updating Story P10.3's `auth.uid()`-only scoping):
  - `PlanRow.ts`, `RoutineRow.ts`, `WorkoutSessionRow.ts` → mirror new columns.
  - `SupabasePlanRepository`, `SupabaseRoutineRepository`, `SupabaseWorkoutSessionRepository` → allow passing an optional `targetUserId` (defaulting to current `auth.uid()`) so trainers can read/manage a linked client's plans, routines, and workout history, with Supabase RLS enforcing authorization.

---

## Checklist

### Phase 1: Epic 16 — Profiles, Multi-Trainer Foundation & Responsive Shell
- [x] **Story P16.1 — Profiles, N:M Trainer-Client Schema Migration & RLS**
- [x] **Story P16.2 — Entity Updates, Profile/TrainerClient Domain Layer & Auth Integration**
- [x] **Story P16.3 — Responsive `TrainerLayout` (Desktop + Mobile) & Mode Switcher**

### Phase 2: Epic 17 — Client Roster & Onboarding
- [x] **Story P17.1 — Trainer Client List Page (`/trainer/clients`)**
- [x] **Story P17.2 — Multi-Trainer Invite & Accept Flow (Email / Invite Code)**
- [x] **Story P17.3 — Client Detail Hub (`/trainer/clients/:clientId`)**

### Phase 3: Epic 18 — Client Plan & Routine Management
- [ ] **Story P18.1 — Create, Edit & Assign Plans/Routines for a Client + Trainer Badges**
- [ ] **Story P18.2 — Trainer Template Library & Clone-to-Client**
- [ ] **Story P18.3 — AI JSON Routine Import for Clients**

### Phase 4: Epic 19 — Client Progress & Workout Monitoring (Completes MVP 1 Epic 9)
- [ ] **Story P19.1 — Shared Progress Page & Recharts Visualization (MVP 1 P9.1 & P9.2)**
- [ ] **Story P19.2 — Client Workout History & Session Detail Inspection**
- [ ] **Story P19.3 — Client Adherence & Activity Summary**

### Phase 5: Epic 20 — Coaching Notes & Session Feedback
- [ ] **Story P20.1 — Routine & Exercise Coaching Notes**
- [ ] **Story P20.2 — Trainer Session Review & Feedback Notes**

---

## Phase 1: Epic 16 — Profiles, Multi-Trainer Foundation & Responsive Shell

### Story P16.1 — Profiles, N:M Trainer-Client Schema Migration & RLS
**Status**: ✅ DONE (2026-12-01) — migrations `supabase/migrations/20261201*_p16_1_*.sql`, rollback `supabase/rollbacks/p16_1_rollback.sql`  
**Goal**: Create `profiles` and `trainer_clients` (N:M) tables in Supabase, add `created_by` to `plans`/`routines`, and update RLS policies so trainers can manage plans/routines and read workout history for active clients—while trainers themselves remain regular users who can also have trainers.

#### Scope
- Create `profiles` table (`id` PK → `auth.users(id)`, `email`, `full_name`, `is_trainer` boolean default `false`, `created_at`, `updated_at`) with an auto-insert trigger on `auth.users` signup and backfill for existing users.
- Create `trainer_clients` table (`id`, `trainer_id` → `profiles.id`, `client_id` → `profiles.id` nullable until accepted, `invite_email`, `invite_code` unique, `status` `'pending' | 'active' | 'archived'`, `created_at`, `updated_at`), with a constraint preventing `trainer_id = client_id` and allowing multiple trainers per `client_id`.
- Add `created_by` (`uuid REFERENCES profiles(id)`) to `plans` and `routines` (backfilled to `user_id` for existing rows).
- Update RLS policies — **note**: as of the security epic (`security.md`), every table already has exactly **one** consolidated policy (e.g. `plans` → `Users own their plans`, `routines` → `Users own their routines`, etc.), each using `(select auth.uid())` not bare `auth.uid()`. Don't recreate the old multi-policy pattern — `DROP` and replace each table's single existing policy with the trainer-aware version below, keeping the `(select auth.uid())` form for perf:
  - `plans`, `routines`, `routine_exercises`: read/write by `user_id = (select auth.uid())` **or** by an active trainer (`EXISTS (SELECT 1 FROM trainer_clients WHERE trainer_id = (select auth.uid()) AND client_id = user_id AND status = 'active')`).
  - `workout_sessions`, `session_exercises`, `session_sets`: read by owner (`user_id = (select auth.uid())`) **or** by an active trainer of that `user_id` (writes remain owner-only — this likely means splitting the current single `FOR ALL` policy into a separate read policy and a stricter owner-only write policy).

#### Acceptance Criteria
- [x] Existing accounts work seamlessly without data loss (`is_trainer = false` by default).
- [x] A client can have multiple active trainers, and a trainer can also be a client of another trainer.
- [x] Unlinked users cannot read or modify another user's data.

#### Implementation notes
- Helper/trigger functions live in a non-exposed `private` schema: `is_active_trainer_of(client)` and `is_linked_with(other)` (SECURITY DEFINER, `search_path=''`) are what the RLS policies call.
- `trainer_clients` is **read-only** to clients (SELECT for either participant). Invite / accept / decline / archive must be implemented in P17.2 as SECURITY DEFINER RPCs — there are deliberately no INSERT/UPDATE/DELETE policies.
- `profiles`: users can only `UPDATE (full_name, is_trainer)` (column grants); `email` is synced from `auth.users` by trigger. Linked users (any link status) can read each other's profile for badges.
- `created_by` is forced to `auth.uid()` on insert and immutable on update (trigger `enforce_attribution`); `plans.user_id` / `routines.user_id` are immutable after insert.
- Verified with a self-rolling-back RLS simulation (trainer, trainer-who-is-a-client, client with 2 trainers, pending, archived, unlinked, anon) and clean advisor scans.

---

### Story P16.2 — Entity Updates, Profile/TrainerClient Domain Layer & Auth Integration
**Status**: ✅ DONE (2026-12-01)  
**Goal**: Review and update existing domain entities/repositories for trainer attribution (`createdBy`, `targetUserId`) and add `UserProfile` & `TrainerClient` domain models.

#### Scope
- Create new domain entities & repository interfaces:
  - `src/domain/entities/UserProfile.ts` (`id`, `email`, `fullName`, `isTrainer`, `createdAt`).
  - `src/domain/entities/TrainerClient.ts` (`id`, `trainerId`, `trainerName`, `trainerEmail`, `clientId`, `clientName`, `clientEmail`, `inviteEmail`, `inviteCode`, `status`, `createdAt`).
  - `IProfileRepository` / `SupabaseProfileRepository` (`getCurrentProfile`, `updateProfile`, `enableTrainerMode`).
  - `ITrainerClientRepository` / `SupabaseTrainerClientRepository` (`getClientsForTrainer`, `getTrainersForClient`, `getPendingInvitesForClient`, `inviteClient`, `acceptInvite`, `declineInvite`, `archiveLink`).
- Update existing entities & repositories:
  - Add `createdBy?: string | null` and `createdByName?: string | null` to `Plan` and `Routine` (and `PlanRow` / `RoutineRow`).
  - Update `IPlanRepository`, `IRoutineRepository`, `IWorkoutSessionRepository` and their Supabase implementations to accept an optional `targetUserId` (defaulting to `auth.uid()`) instead of hardcoding `auth.uid()` everywhere.
- Load and cache current `UserProfile` in `authStore` / `profileStore` (offline-safe via `idbStorage`).

#### Acceptance Criteria
- [x] Domain layer remains pure TypeScript with zero external dependencies.
- [x] Existing athlete flows (`useRoutineStore`, `usePlanStore`, `useWorkoutSessionStore`, `useWorkoutHistoryStore`) continue passing all tests with default `auth.uid()` behavior.

#### Implementation notes
- **Deviation — `ITrainerClientRepository` is read-only for now** (`getClientsForTrainer`, `getTrainersForClient`). `inviteClient` / `acceptInvite` / `declineInvite` / `archiveLink` / `getPendingInvitesForClient` move to **P17.2**: P16.1 deliberately has no write policies on `trainer_clients`, and pending email invites (no `client_id` yet) aren't visible to the invitee under RLS, so they need the P17.2 RPCs.
- `targetUserId` is an optional trailing argument on repository reads/deletes/`assignToPlan`, and an optional field on `UpdatePlanInput` / `UpdateRoutineInput`; creation already took `userId`. Use cases were **not** changed yet — they'll gain the parameter when a trainer screen needs it (P17.3 / P18).
- `Plan` / `Routine` get `createdBy` + `createdByName` via a PostgREST embed (`creator:profiles!<table>_created_by_fkey(full_name, email)`); the name falls back to the email. Selects are exported as `PLAN_SELECT` / `ROUTINE_SELECT`.
- The duplicated `getUserId()` in the three repositories was extracted to `src/infrastructure/supabase/currentUser.ts` (`getCurrentUserId`), same behavior.
- `profileStore` (persisted to IndexedDB as `profile-cache`) is loaded by `useProfileSync()` inside `RequireAuth`, not from `authStore`, which keeps auth tests network-free. It never shows a cached profile belonging to another account, keeps the cached one when offline, and is cleared by `resetUserStores()`. Exposes `fetchProfile`, `enableTrainerMode`, `updateFullName`.

---

### Story P16.3 — Responsive `TrainerLayout` (Desktop + Mobile) & Mode Switcher
**Status**: ✅ DONE (2026-12-01)  
**Goal**: Build a responsive layout for Trainer Mode that shines on desktop screens while remaining usable on mobile, plus an easy toggle between **Athlete Mode** and **Trainer Mode**.

#### Scope
- Create `src/presentation/layouts/TrainerLayout.tsx`:
  - **Desktop (`md:` / `lg:`)**: Left sidebar navigation (`Clients`, `Templates`, `Switch to Athlete Mode`, user profile & sign out) + wide content area (`max-w-6xl` / `max-w-7xl` with responsive grids).
  - **Mobile (`< md`)**: Compact top header + bottom navigation bar (`Clients`, `Templates`, `Athlete`).
- Add trainer routes in `src/App.tsx` under `RequireAuth` + `TrainerLayout`:
  - `/trainer` → redirects to `/trainer/clients`
  - `/trainer/clients` — Client Roster
  - `/trainer/clients/:clientId` — Client Detail Hub
  - `/trainer/templates` — Trainer Plan & Routine Templates
- Add a **"Trainer Mode"** entry point. **Note**: `BottomNav.tsx` currently has no profile menu to extend — it's just inline `{user.email}` text plus a bare sign-out button alongside the 3 nav icons (`Routines`, `History`, `Progress`). This story needs to actually build that UI surface, not just add an item to an existing one. Reasonable options: (a) turn the inline email/sign-out block into a tappable profile menu that also holds "Become a Trainer"/"Switch to Trainer Mode", or (b) add it as a distinct 4th nav icon. Pick one when implementing.
  - If `profile.isTrainer` is `true`, shows `"Switch to Trainer Mode"`.
  - If `profile.isTrainer` is `false`, shows `"Become a Trainer"` (one-click opt-in via `enableTrainerMode()`, keeping all existing athlete data intact).

#### Acceptance Criteria
- [x] On desktop viewports, `/trainer/*` renders a sidebar + wide workspace instead of the `max-w-md` mobile column.
- [x] On mobile viewports, `/trainer/*` adapts cleanly with touch-friendly navigation.
- [x] Any user can switch smoothly between Athlete Mode (`/routines`) and Trainer Mode (`/trainer/clients`).

#### Implementation notes
- **Entry point — option (a)+(b) hybrid**: the inline email + sign-out in `BottomNav` was replaced by a 4th **Profile** tab that opens `ProfileMenu` (bottom sheet): name/email, `Become a Trainer` (calls `profileStore.enableTrainerMode()`, then lands on `/trainer/clients`) or `Switch to Trainer Mode`, and Sign out.
- `RequireTrainer` gates `/trainer/*` (UI only — RLS is the real authorization): trainers pass (including from the offline cache), non-trainers are redirected to `/routines`, a spinner shows while the profile loads for the first time.
- `TrainerLayout`: desktop (`md:`) fixed 240px sidebar (Clients, Templates, Switch to Athlete Mode, user, Sign out) + `max-w-6xl` workspace; mobile sticky header + bottom nav (Clients, Templates, Athlete).
- `/trainer/clients`, `/trainer/clients/:clientId`, `/trainer/templates` are placeholder pages (empty states) to be filled by P17.1, P17.3 and P18.2. Unknown `/trainer/*` paths redirect to `/trainer/clients`.
- Offline-sync / resume-workout banners are only in `AppLayout` (athlete); not shown in Trainer Mode.

---

## Phase 2: Epic 17 — Client Roster & Onboarding

### Story P17.1 — Trainer Client List Page (`/trainer/clients`)
**Status**: ✅ DONE (2026-12-01) — migration `supabase/migrations/20261201202237_p17_1_trainer_client_stats.sql`  
**Goal**: Give trainers a responsive dashboard listing all active, pending, and archived clients with search and quick activity status.

#### Scope
- Create `useTrainerClientsStore` (Zustand) to manage the trainer's client roster and pending invites.
- Create `src/presentation/pages/trainer/ClientListPage.tsx` and `ClientCard.tsx`:
  - Search input filtering by client name or email.
  - Status tabs: `Active`, `Pending Invites`, `Archived`.
  - Responsive grid (`1 col` mobile, `2–3 cols` desktop) of client cards showing name/email, last workout date, weekly workout count, and active plans count.
  - `+ Add Client` button and empty state.

#### Acceptance Criteria
- [x] Trainer can search and filter clients across `Active`, `Pending Invites`, and `Archived`.
- [x] Layout adapts cleanly from mobile single-column list to desktop multi-column grid.

#### Implementation notes
- Built in the existing `TrainerClientsPage.tsx` (not a new `ClientListPage.tsx`) + `components/ClientCard.tsx`; filtering/search/date formatting in `utils/clientRoster.ts`.
- Stats come from one RPC, `get_trainer_client_stats()` — **SECURITY INVOKER**, so RLS decides what's visible (active clients only). "Weekly workouts" = finished sessions in the **last 7 days**; "plans" = all plans the client owns (plans have no active flag). A stats failure never blocks the roster.
- Pending cards: Copy link + Cancel (confirm) → `archive_trainer_link`. Archived cards distinguish "No longer connected" from "Invite closed" (declined/cancelled).
- Active cards link to `/trainer/clients/:clientId` (still a placeholder until P17.3). Unlinking a client lives in P17.3's detail hub.
- The roster re-fetches on every visit so newly accepted invites appear.

---

### Story P17.2 — Multi-Trainer Invite & Accept Flow (Email / Invite Code)
**Status**: ✅ DONE (2026-12-01) — migration `supabase/migrations/20261201200746_p17_2_trainer_invite_rpcs.sql`  
**Goal**: Allow trainers to invite clients by email or shareable link/code, and allow clients to accept multiple trainers.

#### Scope
- Create `InviteClientModal.tsx`:
  - Trainer enters client email or generates a shareable invite link (`/join/:code`).
  - Creates a `pending` row in `trainer_clients`.
- Client acceptance UI:
  - Add `/join/:code` route (works for both logged-in users and new users after login/signup).
  - Show a **"Pending Trainer Invites"** banner/section on `/routines` (or Profile) when the user has pending invites matching their email, with `Accept` / `Decline` buttons.
  - Also list currently connected trainers (with an option to disconnect if desired).

#### Acceptance Criteria
- [x] A user can accept invites from multiple trainers without overwriting previous trainer links.
- [x] Accepting an invite immediately activates the relationship in `trainer_clients`.

#### Implementation notes
- **DB (all writes via SECURITY DEFINER RPCs, `search_path=''`, `authenticated` only)**: `create_trainer_invite(p_email?)` (trainers only; normalizes email, idempotent per pending email, blocks self-invites and re-inviting an active client, max 100 pending), `get_trainer_invite_by_code`, `get_my_pending_trainer_invites`, `accept_trainer_invite(p_invite_id? | p_code?)`, `decline_trainer_invite`, `archive_trainer_link` (either side; revokes access immediately).
- **Email invites** can only be accepted by the account whose **confirmed** email matches (`private.confirmed_email_of`); they show in the app banner and via link. **Link invites** (no email) are single-use and can only be accepted with the code. Accepting from a trainer you were previously linked with reactivates the old link instead of creating a duplicate.
- The Supabase advisor flags these 6 functions with lint 0029 ("authenticated can execute SECURITY DEFINER"). Intentional: they're the app's API and authorize internally.
- **No email is sent** — the trainer copies the `/join/:code` link from `InviteClientModal` (Add Client on `/trainer/clients`). Transactional email is a possible follow-up.
- `/join/:code` (`JoinTrainerPage`) works when signed out: `RequireAuth` remembers the path (`utils/postLoginRedirect.ts`, localStorage, 24h, `/join/*` only) and returns there after email or Google login.
- Client UI: `PendingTrainerInvites` banner at the top of `/routines`; `MyTrainersSection` (with confirm-to-disconnect) in the Profile menu; both explain what access a trainer gets (`TrainerAccessNote`).
- Stores: `trainerConnectionsStore` (athlete side) and `trainerClientsStore` (trainer side, extended by P17.1); both online-only and cleared by `resetUserStores()`.
- Verified with a self-rolling-back SQL simulation (non-trainer, trainer, second trainer, client, unconfirmed user, unrelated user, anon).

---

### Story P17.3 — Client Detail Hub (`/trainer/clients/:clientId`)
**Status**: ✅ DONE (2026-12-02) — no DB changes  
**Goal**: Provide a unified workspace for managing a single client across desktop and mobile.

#### Scope
- Create `src/presentation/pages/trainer/ClientDetailPage.tsx`:
  - Header with client name, email, last workout badge, and `Archive / Unlink` action (with confirmation modal).
  - Tabbed workspace (responsive layout—wider two-column cards/charts on desktop):
    1. **Overview**: Activity stats, recent sessions, quick actions (`+ Create Plan`, `+ Create Routine`, `Assign Template`).
    2. **Plans & Routines**: Client's plans and routines (highlighting those created by this trainer vs self-created/other trainers).
    3. **History**: Client's completed `WorkoutSession` list.
    4. **Progress**: Client's exercise progress charts.

#### Acceptance Criteria
- [x] Trainer can switch between Overview, Plans & Routines, History, and Progress for the selected client.
- [x] Archiving a client revokes trainer access while preserving the client's own data.

#### Implementation notes
- The page kept its existing name, `pages/trainer/TrainerClientDetailPage.tsx`. The active tab lives in the URL (`?tab=plans|history|progress`) so it survives reloads and back navigation.
- `GetAllPlans` / `GetAllRoutines` / `GetWorkoutHistory` take an optional `targetUserId`. `clientDetailStore` loads one client's plans, routines and sessions. It is never persisted, clears itself when switching clients (stale responses are ignored), and is reset on sign-out and on unlink.
- The page only renders for an **active** link from `trainerClientsStore` (the roster is refreshed on visit). Otherwise it shows "Client not available" and loads nothing.
- Unlink uses the P17.2 `archive_trainer_link` RPC behind a confirmation dialog. RLS stops access immediately, and the client keeps all their data, including what the trainer created.
- **Overview**: 7/30-day workout counts, plan and routine counts, the 3 most recent sessions. The quick actions (`+ Create Plan`, `+ Create Routine`, `Assign Template`) are shown **disabled ("coming soon")** until P18.1 / P18.2.
- **Plans & Routines**: read-only, grouped by plan, with author badges (`By you` / `Self-created` / `By <name>`; routines are badged only when their author differs from the plan's). A plan written by *another* trainer shows "Another trainer": profile RLS doesn't let trainers of the same client see each other's profile.
- **History**: finished sessions only, newest first. The cards are static until P19.2 adds session detail (`SessionSummaryCard` is non-interactive without `onClick`).
- **Progress**: P19.1's main task is done early. `components/ExerciseProgressView.tsx` was extracted from `ProgressPage` (takes `sessions`), and `/progress` behaves the same.

---

## Phase 3: Epic 18 — Client Plan & Routine Management

### Story P18.1 — Create, Edit & Assign Plans/Routines for a Client + Trainer Badges
**Status**: 🔲 TODO  
**Goal**: Allow trainers to build plans and routines for a specific client, and display each trainer's badge on the client's `/routines` page.

#### Scope
- Update `CreatePlan`, `UpdatePlan`, `DeletePlan`, `CreateRoutine`, `UpdateRoutine`, `DeleteRoutine`, and `AssignRoutineToPlan` use cases to support `targetUserId` (client ID) and `createdBy` (trainer ID).
- Add trainer-scoped routine builder routes (e.g., `/trainer/clients/:clientId/routines/new` and `/trainer/clients/:clientId/routines/:routineId/edit`) reusing `routineDraftStore`, `SelectedExerciseRow`, and `ExercisePickerPage`.
- Update `RoutineLibraryPage`, `PlanFolderCard`, and `RoutineCard` on the client side:
  - When `createdBy && createdBy !== userId`, display a distinct **trainer badge** (e.g., `"Coach Alex"`) resolved from `createdByName` / `profiles`.
  - Multiple trainers' plans appear side-by-side cleanly, each tagged with its respective trainer's badge.

#### Acceptance Criteria
- [ ] Trainer can create/edit/delete Plans and Routines for any active client.
- [ ] Client sees plans/routines from multiple trainers on `/routines`, each clearly labeled with the assigning trainer's badge.
- [ ] Client can start and log workouts from any assigned routine normally.

---

### Story P18.2 — Trainer Template Library & Clone-to-Client
**Status**: 🔲 TODO  
**Goal**: Let trainers maintain reusable Plan and Routine templates and clone them to any client in one action.

#### Scope
- Create `src/presentation/pages/trainer/TrainerTemplatesPage.tsx` (`/trainer/templates`) using the trainer's own library (or flagged templates) with `PlanFolderCard` and `RoutineCard`.
- Implement `ClonePlanToClient` and `CloneRoutineToClient` use cases that deep-copy a Plan (with its Routines + `RoutineExercise` items) or a single Routine to `userId = clientId`, `createdBy = trainerId`.
- Create `AssignToClientModal.tsx` to pick one or more active clients to receive a copy.

#### Acceptance Criteria
- [ ] Trainer can clone a template Plan or Routine to one or multiple clients.
- [ ] Editing a client's copy does not affect the trainer's template or other clients' copies.

---

### Story P18.3 — AI JSON Routine Import for Clients
**Status**: 🔲 TODO  
**Goal**: Allow trainers to use the existing AI JSON importer (`ImportRoutineModal` / `ParseWorkoutImportJson`) directly inside a client's Plans & Routines tab (or Templates).

#### Scope
- Wire `ImportRoutineModal` into `ClientDetailPage` (Plans & Routines tab) so imported routines save with `userId = clientId` and `createdBy = trainerId`.

#### Acceptance Criteria
- [ ] Trainer can paste or upload an AI-generated JSON routine and save it directly to a client's account.

---

## Phase 4: Epic 19 — Client Progress & Workout Monitoring (Completes MVP 1 Epic 9)

### Story P19.1 — Shared Progress Page & Recharts Visualization (MVP 1 P9.1 & P9.2)
**Status**: 🟡 MOSTLY DONE — `ExerciseProgressView` was extracted and wired into the client Progress tab in P17.3; only verify / polish remains (see note below)
**Goal**: Reuse the client's Progress Tracking UI (built in MVP 1 Epic 9) inside the trainer's `ClientDetailPage` → Progress tab.

**Note — this story's original scope is stale, don't follow it literally.** Epic 9 is already done: `recharts` is installed, `src/presentation/components/ProgressChart.tsx` already exists (takes `data: ExerciseProgressPoint[]` + `metric` as props — reusable as-is, don't recreate it), and the data-shaping logic (`getLoggedExercises`, `getExerciseProgressData`) already lives in `src/presentation/utils/exerciseProgress.ts`, taking `sessions: WorkoutSession[]` as a plain argument rather than reading a store — also reusable as-is. What does **not** exist yet: a standalone `ExerciseProgressView.tsx`. The exercise-search-and-pills UI currently lives inline inside `src/presentation/pages/ProgressPage.tsx`, coupled to `workoutHistoryStore`/`offlineQueueStore` directly. The real remaining work for this story is extracting that inline UI into a reusable component that takes `sessions: WorkoutSession[]` as a prop (mirroring how the util functions already work), so `ProgressPage` can pass its own merged sessions and `ClientDetailPage` can pass a selected client's sessions.

#### Scope
- Extract the exercise-search/pills/metric-toggle/chart UI currently inline in `ProgressPage.tsx` into `src/presentation/components/ExerciseProgressView.tsx`, accepting `sessions: WorkoutSession[]`.
- Update `ProgressPage.tsx` to merge its sessions (existing `mergeSessionsWithQueue` logic) and pass them into `ExerciseProgressView` — no behavior change for the athlete-facing `/progress` route.
- Wire `ExerciseProgressView` into `ClientDetailPage` → Progress tab, passing the selected client's sessions (via `targetUserId`-aware fetches from Epic 16/19.2), benefiting from the wider desktop layout for free since it's just a component drop-in.

#### Acceptance Criteria
- [x] Clients can track exercise Max Weight & Total Volume over time at `/progress` — done in MVP 1 Epic 9.
- [ ] Trainers can inspect the same interactive charts for each client inside `/trainer/clients/:clientId`.

---

### Story P19.2 — Client Workout History & Session Detail Inspection
**Status**: 🔲 TODO  
**Goal**: Let trainers browse a client's completed workout sessions and inspect every logged set, weight, reps, and RPE.

#### Scope
- Wire `GetWorkoutHistory` and `GetWorkoutSession` (with `targetUserId = clientId`) into `ClientDetailPage` → History tab.
- Reuse `SessionSummaryCard` and add `/trainer/clients/:clientId/history/:sessionId` (reusing `SessionDetailPage` presentation in read-only/review mode).

#### Acceptance Criteria
- [ ] Trainer sees the client's completed sessions sorted newest-first.
- [ ] Trainer can open any session to inspect sets, weights, reps, RPE, duration, and total volume.

---

### Story P19.3 — Client Adherence & Activity Summary
**Status**: 🔲 TODO  
**Goal**: Surface high-level consistency metrics so trainers can quickly spot active vs. inactive clients.

#### Scope
- Derive summary stats from `WorkoutSession[]`:
  - Workouts completed in last 7 days & last 30 days.
  - Last workout date (`"Today"`, `"2 days ago"`, `"No workouts yet"`).
  - Weekly total volume.
- Display on `ClientCard` (in `/trainer/clients`) and on `ClientDetailPage` → Overview tab.

#### Acceptance Criteria
- [ ] Trainer sees each client's last workout date and weekly session count at a glance.

---

## Phase 5: Epic 20 — Coaching Notes & Session Feedback

### Story P20.1 — Routine & Exercise Coaching Notes
**Status**: 🔲 TODO  
**Goal**: Allow trainers to attach coaching cues to routines and individual exercises that clients see while training.

#### Scope
- Add `notes` (nullable text) to `routines` and `routine_exercises` tables, domain entities (`Routine.notes`, `RoutineExercise.notes`), and row mappers.
- Add optional notes input in `CreateRoutinePage` / `EditRoutinePage` and `SelectedExerciseRow`.
- Display exercise coaching notes inside `SessionExerciseCard` during `/session`.

#### Acceptance Criteria
- [ ] Trainer can add/edit notes on a routine or specific exercise.
- [ ] Client sees those coaching cues while logging sets on `/session`.

---

### Story P20.2 — Trainer Session Review & Feedback Notes
**Status**: 🔲 TODO  
**Goal**: Allow trainers to leave post-session feedback on a client's completed workout and mark it as reviewed.

#### Scope
- Add `trainer_feedback` (nullable text) and `reviewed_at` (nullable timestamptz) to `workout_sessions` (with RLS permitting an active trainer to update only feedback/review fields on their client's sessions).
- Add feedback input & `"Mark as Reviewed"` action on `/trainer/clients/:clientId/history/:sessionId`.
- Display trainer feedback card on the client's `SessionDetailPage` (`/history/:id`) and a `"Reviewed"` badge on `SessionSummaryCard`.

#### Acceptance Criteria
- [ ] Trainer can leave feedback and mark a client's workout session as reviewed.
- [ ] Client sees the `"Reviewed"` badge and trainer feedback in their workout history.
