# Epic 16 — Profiles, Multi-Trainer Foundation & Responsive Shell

> **Archived** — shipped 2026-12-01 (MVP 2, Phase 1). Status: [../roadmap.md](../../roadmap.md). Trainer data model & RLS: [../architecture.md](../../architecture.md#trainer-data-model-mvp-2).

## Epic Goal
Lay the trainer foundation without breaking the athlete app: `profiles` + N:M `trainer_clients` schema with trainer-aware RLS, the matching domain/repository layer, and a responsive Trainer Mode shell any user can switch into.

## Definition of Done
- Existing accounts keep working with `is_trainer = false`; no data loss.
- Domain stays pure TypeScript; athlete stores pass all tests with default `auth.uid()` behaviour.
- `/trainer/*` renders a desktop sidebar workspace and a mobile layout; users can switch modes freely.

## Stories
- [x] **P16.1 — Profiles, N:M Trainer-Client Schema Migration & RLS**
- [x] **P16.2 — Entity Updates, Profile/TrainerClient Domain Layer & Auth Integration**
- [x] **P16.3 — Responsive `TrainerLayout` (Desktop + Mobile) & Mode Switcher**

---

### P16.1 — Profiles, N:M Trainer-Client Schema Migration & RLS
**Status**: ✅ DONE (2026-12-01) — migrations `supabase/migrations/20261201*_p16_1_*.sql`, rollback `supabase/rollbacks/p16_1_rollback.sql`
**Goal**: Create `profiles` and `trainer_clients` (N:M), add `created_by` to `plans`/`routines`, and make RLS trainer-aware — trainers manage plans/routines and read workout history of active clients, while remaining regular users who can also have trainers.

#### Scope
- `profiles` (`id` PK → `auth.users(id)`, `email`, `full_name`, `is_trainer` default `false`, `created_at`, `updated_at`) with an auto-insert trigger on signup and a backfill for existing users.
- `trainer_clients` (`id`, `trainer_id`, `client_id` nullable until accepted, `invite_email`, `invite_code` unique, `status` `pending | active | archived`, timestamps); `trainer_id <> client_id`; many trainers per client.
- `created_by uuid REFERENCES profiles(id)` on `plans` and `routines`, backfilled to `user_id`.
- Replace each table's single consolidated policy (from the security epic) with a trainer-aware version, keeping `(select auth.uid())`:
  - `plans`, `routines`, `routine_exercises`: owner **or** active trainer.
  - `workout_sessions`, `session_exercises`, `session_sets`: read by owner or active trainer; writes owner-only.

#### Acceptance Criteria
- [x] Existing accounts work seamlessly without data loss (`is_trainer = false` by default).
- [x] A client can have multiple active trainers, and a trainer can also be a client of another trainer.
- [x] Unlinked users cannot read or modify another user's data.

#### Implementation notes
- Helper/trigger functions live in a non-exposed `private` schema: `is_active_trainer_of(client)` and `is_linked_with(other)` (SECURITY DEFINER, `search_path=''`) are what the RLS policies call.
- `trainer_clients` is **read-only** to clients (SELECT for either participant). Writes are SECURITY DEFINER RPCs (P17.2) — deliberately no INSERT/UPDATE/DELETE policies.
- `profiles`: users can only `UPDATE (full_name, is_trainer)` (column grants); `email` is synced from `auth.users` by trigger. Linked users (any link status) can read each other's profile for badges.
- `created_by` is forced to `auth.uid()` on insert and immutable on update (trigger `enforce_attribution`); `plans.user_id` / `routines.user_id` are immutable after insert.
- Verified with a self-rolling-back RLS simulation (trainer, trainer-who-is-a-client, client with 2 trainers, pending, archived, unlinked, anon) and clean advisor scans.

---

### P16.2 — Entity Updates, Profile/TrainerClient Domain Layer & Auth Integration
**Status**: ✅ DONE (2026-12-01)
**Goal**: Add `UserProfile` & `TrainerClient` domain models and trainer attribution (`createdBy`, `targetUserId`) to existing entities/repositories.

#### Scope
- New entities & repositories: `UserProfile` (`id`, `email`, `fullName`, `isTrainer`, `createdAt`); `TrainerClient` (`id`, `trainerId`, `trainerName`, `trainerEmail`, `clientId`, `clientName`, `clientEmail`, `inviteEmail`, `inviteCode`, `status`, `createdAt`); `IProfileRepository` / `SupabaseProfileRepository` (`getCurrentProfile`, `updateProfile`, `enableTrainerMode`); `ITrainerClientRepository` / `SupabaseTrainerClientRepository`.
- `createdBy` / `createdByName` on `Plan` and `Routine` (and rows); optional `targetUserId` on plan/routine/session repositories.
- Load and cache the current `UserProfile` offline-safely.

#### Acceptance Criteria
- [x] Domain layer remains pure TypeScript with zero external dependencies.
- [x] Existing athlete flows (`useRoutineStore`, `usePlanStore`, `useWorkoutSessionStore`, `useWorkoutHistoryStore`) continue passing all tests with default `auth.uid()` behavior.

#### Implementation notes
- **Deviation — `ITrainerClientRepository` is read-only** (`getClientsForTrainer`, `getTrainersForClient`). Invite/accept/decline/archive/pending-invites moved to P17.2 RPCs: pending email invites have no `client_id`, so RLS hides them from the invitee.
- `targetUserId` is an optional trailing argument on repository reads/deletes/`assignToPlan`, and an optional field on `UpdatePlanInput` / `UpdateRoutineInput`; creation already took `userId`. Use cases gain the parameter only when a trainer screen needs it.
- `Plan` / `Routine` get `createdBy` + `createdByName` via a PostgREST embed (`creator:profiles!<table>_created_by_fkey(full_name, email)`); name falls back to email. Selects are exported as `PLAN_SELECT` / `ROUTINE_SELECT`.
- The duplicated `getUserId()` was extracted to `src/infrastructure/supabase/currentUser.ts` (`getCurrentUserId`).
- `profileStore` (IndexedDB key `profile-cache`) is loaded by `useProfileSync()` inside `RequireAuth`, not from `authStore`, keeping auth tests network-free. Never shows another account's cached profile, keeps the cache offline, cleared by `resetUserStores()`. Exposes `fetchProfile`, `enableTrainerMode`, `updateFullName`.

---

### P16.3 — Responsive `TrainerLayout` (Desktop + Mobile) & Mode Switcher
**Status**: ✅ DONE (2026-12-01)
**Goal**: A Trainer Mode layout that shines on desktop and stays usable on mobile, plus an easy Athlete ↔ Trainer toggle.

#### Scope
- `TrainerLayout.tsx`: desktop sidebar (`Clients`, `Templates`, `Switch to Athlete Mode`, profile, sign out) + `max-w-6xl` workspace; mobile header + bottom nav (`Clients`, `Templates`, `Athlete`).
- Routes under `RequireAuth` + `TrainerLayout`: `/trainer` → `/trainer/clients`, `/trainer/clients`, `/trainer/clients/:clientId`, `/trainer/templates`.
- "Become a Trainer" (one-click `enableTrainerMode()`) / "Switch to Trainer Mode" entry point.

#### Acceptance Criteria
- [x] On desktop viewports, `/trainer/*` renders a sidebar + wide workspace instead of the `max-w-md` mobile column.
- [x] On mobile viewports, `/trainer/*` adapts cleanly with touch-friendly navigation.
- [x] Any user can switch smoothly between Athlete Mode (`/routines`) and Trainer Mode (`/trainer/clients`).

#### Implementation notes
- The inline email + sign-out in `BottomNav` became a 4th **Profile** tab opening `ProfileMenu` (bottom sheet): name/email, `Become a Trainer` (→ `/trainer/clients`) or `Switch to Trainer Mode`, Sign out.
- `RequireTrainer` gates `/trainer/*` (UI only — RLS is the real authorization): trainers pass (including from offline cache), non-trainers go to `/routines`, spinner on first profile load.
- Desktop (`md:`) fixed 240px sidebar; unknown `/trainer/*` paths redirect to `/trainer/clients`.
- Offline-sync / resume-workout banners exist only in `AppLayout` (athlete), not in Trainer Mode.
