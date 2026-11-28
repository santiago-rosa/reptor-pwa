# Reptor PWA — MVP 2: Trainer Side

Progress: **0 / 14 stories completed** (0%)

> **Context & Prerequisites**:
> - **MVP (`mvp.md`)**: 35 / 35 stories completed (100%) — athlete/client workout library, active session logging, history, and Supabase auth.
> - **MVP 1 (`mvp1.md`)**: Epics 13 (Offline Sync & Queue), 14 (AI JSON Import), and 15 (RPE, Rep Ranges, Previous Performance) are implemented. **Epic 9 (Progress Tracking UI — P9.1 & P9.2)**, Epic 11 (Custom Exercises), and Epic 12 (AI Progress Analysis) remain TODO.
> - **MVP 2 Goal**: Add the **Trainer** experience on top of the existing Clean Architecture (`domain` → `infrastructure` → `presentation`) and Supabase backend, while reusing and completing the shared Progress Tracking UI from MVP 1.

---

## Checklist

### Epic 16 — User Roles, Profiles & Trainer-Client Foundation
- [ ] **Story P16.1 — Profiles, Roles & Trainer-Client Schema Migration + RLS**
- [ ] **Story P16.2 — Profile & Trainer-Client Domain Layer + Auth Integration**
- [ ] **Story P16.3 — Role-Aware Navigation Shell (Client vs Trainer Mode)**

### Epic 17 — Client Roster & Onboarding
- [ ] **Story P17.1 — Trainer Client List Page (`/trainer/clients`)**
- [ ] **Story P17.2 — Invite & Link Client Flow (Email / Invite Code)**
- [ ] **Story P17.3 — Client Detail Hub (`/trainer/clients/:clientId`)**

### Epic 18 — Client Plan & Routine Management
- [ ] **Story P18.1 — Create, Edit & Assign Plans/Routines for a Client**
- [ ] **Story P18.2 — Trainer Template Library & Clone-to-Client**
- [ ] **Story P18.3 — AI JSON Routine Import for Clients**

### Epic 19 — Client Progress & Workout Monitoring (Completes MVP 1 Epic 9)
- [ ] **Story P19.1 — Shared Progress Page & Recharts Visualization (MVP 1 P9.1 & P9.2)**
- [ ] **Story P19.2 — Client Workout History & Session Detail Inspection**
- [ ] **Story P19.3 — Client Adherence & Activity Summary**

### Epic 20 — Coaching Notes & Session Feedback
- [ ] **Story P20.1 — Routine & Exercise Coaching Notes**
- [ ] **Story P20.2 — Trainer Session Review & Feedback Notes**

---

## Epic 16 — User Roles, Profiles & Trainer-Client Foundation

### Story P16.1 — Profiles, Roles & Trainer-Client Schema Migration + RLS
**Status**: 🔲 TODO  
**Goal**: Add user profiles with roles (`client` / `trainer`) and a `trainer_clients` relationship table in Supabase, with Row-Level Security (RLS) enabling trainers to manage plans/routines and view workout data for their active clients.

#### Scope
- Create `profiles` table (`id` PK referencing `auth.users(id)`, `email`, `full_name`, `role` `'client' | 'trainer'`, `created_at`, `updated_at`) with an auto-create trigger on `auth.users` insert.
- Create `trainer_clients` table (`id`, `trainer_id` → `profiles.id`, `client_id` → `profiles.id` nullable until accepted, `invite_email`, `invite_code`, `status` `'pending' | 'active' | 'archived'`, `created_at`, `updated_at`).
- Extend `plans` and `routines` with `created_by` (uuid referencing `auth.users(id)`, nullable for backwards compatibility) so trainer-authored plans/routines assigned to a `user_id` (client) are distinguishable from self-created ones.
- Update Supabase RLS policies:
  - `plans`, `routines`, `routine_exercises`: accessible by owner (`user_id = auth.uid()`) **or** by an active trainer (`EXISTS (SELECT 1 FROM trainer_clients WHERE trainer_id = auth.uid() AND client_id = user_id AND status = 'active')`).
  - `workout_sessions`, `session_exercises`, `session_sets`: readable by owner **or** by an active trainer of that `user_id` (write remains owner-only).

#### Acceptance Criteria
- [ ] Existing client accounts continue working seamlessly with default `'client'` role.
- [ ] Trainers can only read/manage data of clients with `status = 'active'` in `trainer_clients`.
- [ ] Unlinked users cannot access another user's plans, routines, or workout sessions.

---

### Story P16.2 — Profile & Trainer-Client Domain Layer + Auth Integration
**Status**: 🔲 TODO  
**Goal**: Model user profiles and trainer-client links in the domain layer and load the user's profile/role on authentication.

#### Scope
- Create domain entities:
  - `src/domain/entities/UserProfile.ts` (`id`, `email`, `fullName`, `role: 'client' | 'trainer'`).
  - `src/domain/entities/TrainerClient.ts` (`id`, `trainerId`, `clientId`, `clientEmail`, `clientName`, `status`, `inviteCode`, `createdAt`).
- Create repository interfaces & Supabase implementations:
  - `IProfileRepository` / `SupabaseProfileRepository` (`getCurrentProfile`, `updateRole`, `updateProfile`).
  - `ITrainerClientRepository` / `SupabaseTrainerClientRepository` (`getClientsForTrainer`, `getPendingInvitesForClient`, `inviteClient`, `acceptInvite`, `archiveClient`).
- Extend `authStore` (or add `profileStore`) to fetch and cache the authenticated user's `UserProfile` (offline-safe via `idbStorage`), and clear trainer state on sign-out.

#### Acceptance Criteria
- [ ] Domain entities and repository interfaces have zero external dependencies.
- [ ] `authStore` / `profileStore` exposes current user role and profile reliably online and offline.

---

### Story P16.3 — Role-Aware Navigation Shell (Client vs Trainer Mode)
**Status**: 🔲 TODO  
**Goal**: Provide dedicated Trainer navigation while preserving the existing Client workout experience (and allowing trainers who also work out to switch modes).

#### Scope
- Add trainer routes in `src/App.tsx`:
  - `/trainer/clients` — Client Roster
  - `/trainer/clients/:clientId` — Client Detail Hub
  - `/trainer/templates` — Trainer Plan & Routine Templates
- Update `BottomNav` / `AppLayout`:
  - When in **Trainer Mode**, show trainer tabs: `Clients` (`/trainer/clients`), `Templates` (`/trainer/templates`), plus a quick mode switcher (`Switch to Athlete` / `Trainer Mode`) in the profile/header menu for users with `role === 'trainer'`.
  - Users with `role === 'client'` can opt in to become a trainer from Settings/Profile if desired, or keep the standard `/routines`, `/history`, `/progress` navigation.

#### Acceptance Criteria
- [ ] Trainers land on `/trainer/clients` (or can toggle between Trainer Mode and Athlete Mode).
- [ ] Standard client navigation remains unchanged for non-trainer accounts.

---

## Epic 17 — Client Roster & Onboarding

### Story P17.1 — Trainer Client List Page (`/trainer/clients`)
**Status**: 🔲 TODO  
**Goal**: Give trainers a central dashboard listing all their active and pending clients with search and quick activity status.

#### Scope
- Create `useTrainerClientsStore` (Zustand) to fetch, cache, and manage the trainer's client list.
- Create `src/presentation/pages/trainer/ClientListPage.tsx`:
  - Search bar filtering clients by name or email.
  - Filter tabs/pills: `Active`, `Pending Invites`, `Archived`.
  - Client card (`ClientCard.tsx`) displaying client name/email, active plan name (if any), last workout date, and weekly sessions count.
  - Floating or header `+ Add Client` button.
  - Helpful `EmptyState` when the trainer has no clients yet.

#### Acceptance Criteria
- [ ] Trainer sees all active and pending clients with search and status filtering.
- [ ] Tapping an active client navigates to `/trainer/clients/:clientId`.

---

### Story P17.2 — Invite & Link Client Flow (Email / Invite Code)
**Status**: 🔲 TODO  
**Goal**: Allow trainers to invite existing or new clients and let clients accept the link cleanly.

#### Scope
- Create `InviteClientModal.tsx`:
  - Trainer enters client's email (or generates a unique 6–8 character invite code / shareable link `/join/:code`).
  - Creates a `pending` row in `trainer_clients`.
- Client acceptance flow:
  - If a signed-in client opens `/join/:code` or has a pending invite matching their email, show an in-app **"Trainer Invite"** banner/card with `Accept` and `Decline` actions.
  - Accepting updates `trainer_clients.client_id` and `status = 'active'`.

#### Acceptance Criteria
- [ ] Trainer can create an invite by email or shareable code/link.
- [ ] Client can accept or decline the invite, immediately activating the trainer-client relationship.

---

### Story P17.3 — Client Detail Hub (`/trainer/clients/:clientId`)
**Status**: 🔲 TODO  
**Goal**: Provide a single workspace for everything related to one client.

#### Scope
- Create `src/presentation/pages/trainer/ClientDetailPage.tsx` with header (client name, email, last workout badge, archive/unlink menu) and 4 tabs:
  1. **Overview**: Recent activity summary, adherence stats, and quick actions (`+ Assign Routine`, `Create Plan`).
  2. **Plans & Routines**: Client's plans and routines, with ability to create, edit, reorder/assign to plan, or delete.
  3. **History**: Client's completed `WorkoutSession` list.
  4. **Progress**: Client's exercise progress charts.

#### Acceptance Criteria
- [ ] Trainer can navigate between Overview, Plans & Routines, History, and Progress without losing client context.
- [ ] Trainer can archive/unlink a client with a confirmation modal.

---

## Epic 18 — Client Plan & Routine Management

### Story P18.1 — Create, Edit & Assign Plans/Routines for a Client
**Status**: 🔲 TODO  
**Goal**: Allow trainers to build workout plans (folders) and routines directly for a selected client, and show them in the client's `/routines` library.

#### Scope
- Extend `CreatePlan`, `UpdatePlan`, `DeletePlan`, `CreateRoutine`, `UpdateRoutine`, `DeleteRoutine`, and `AssignRoutineToPlan` use cases (and corresponding Supabase repositories) to accept an optional `targetUserId` (defaulting to current user, or `clientId` when called by an active trainer).
- Add trainer-scoped routine builder routes or query context (e.g., `/trainer/clients/:clientId/routines/new` and `/trainer/clients/:clientId/routines/:routineId/edit`) reusing `routineDraftStore`, `SelectedExerciseRow`, and `ExercisePickerPage`.
- Update `RoutineLibraryPage` and `RoutineCard` on the client side to display a subtle `"Assigned by Trainer"` badge when `createdBy && createdBy !== userId`.

#### Acceptance Criteria
- [ ] Trainer can create/rename/delete Plans and create/edit/delete Routines for a specific client.
- [ ] Assigned plans and routines appear in the client's `/routines` page on next sync/load.
- [ ] Client can start and log a workout from a trainer-assigned routine normally.

---

### Story P18.2 — Trainer Template Library & Clone-to-Client
**Status**: 🔲 TODO  
**Goal**: Let trainers save reusable Plans and Routines in their own library and assign/copy them to any client in one action.

#### Scope
- Create `src/presentation/pages/trainer/TrainerTemplatesPage.tsx` (`/trainer/templates`) where trainers manage their own template Plans & Routines (reusing `PlanFolderCard` and `RoutineCard`).
- Add `ClonePlanToClient` / `CloneRoutineToClient` use cases that deep-copy a template Plan (and its Routines + `RoutineExercise` items) or a single Routine into a target client's account (`user_id = clientId`, `created_by = trainerId`).
- Create `AssignToClientModal.tsx` allowing the trainer to pick one or more active clients to receive a copy of a template.

#### Acceptance Criteria
- [ ] Trainer can create reusable routine/plan templates and copy them to any active client.
- [ ] Editing a client's copy does not mutate the trainer's master template (and vice versa).

---

### Story P18.3 — AI JSON Routine Import for Clients
**Status**: 🔲 TODO  
**Goal**: Let trainers use the existing AI JSON importer (`ImportRoutineModal` / `ParseWorkoutImportJson`) to import AI-generated routines directly into a client's plan.

#### Scope
- Wire `ImportRoutineModal` into `ClientDetailPage` (Plans & Routines tab) so imported routines are saved with `userId = clientId` and `createdBy = trainerId`.

#### Acceptance Criteria
- [ ] Trainer can paste or upload a JSON routine on a client's page and save it directly to that client.

---

## Epic 19 — Client Progress & Workout Monitoring (Completes MVP 1 Epic 9)

### Story P19.1 — Shared Progress Page & Recharts Visualization (MVP 1 P9.1 & P9.2)
**Status**: 🔲 TODO  
**Goal**: Implement the Progress Tracking UI from MVP 1 as a reusable module so both clients (`/progress`) and trainers (`ClientDetailPage` → Progress tab) can visualize exercise progression over time.

#### Scope
- Install `recharts` (`npm install recharts`).
- Create `src/presentation/components/ProgressChart.tsx`:
  - Computes per-session **Max Weight** and **Total Volume** (`sum(weight * reps)` for completed sets) for a selected exercise.
  - Renders a responsive dark-mode `LineChart` with interactive tooltip.
- Create `src/presentation/components/ExerciseProgressView.tsx`:
  - Accepts `sessions: WorkoutSession[]` as props.
  - Extracts unique exercises with logged data, provides search/filter pills, and a `Max Weight` vs `Total Volume` metric toggle.
- Wire `ExerciseProgressView` into:
  - `src/presentation/pages/ProgressPage.tsx` (using `workoutHistoryStore.sessions`) — **completes MVP 1 Stories P9.1 & P9.2**.
  - `ClientDetailPage` → Progress tab (using the selected client's fetched sessions).

#### Acceptance Criteria
- [ ] Clients can view their own exercise progress charts at `/progress`.
- [ ] Trainers can view each client's exercise progress charts inside `/trainer/clients/:clientId`.
- [ ] Switching exercises or toggling `Max Weight` / `Total Volume` updates the chart reactively.

---

### Story P19.2 — Client Workout History & Session Detail Inspection
**Status**: 🔲 TODO  
**Goal**: Allow trainers to browse a client's completed workout sessions and inspect individual sets, weights, reps, and RPE.

#### Scope
- Extend `IWorkoutSessionRepository` / `GetWorkoutHistory` / `GetWorkoutSession` to accept an optional `userId` parameter (used by trainer views to load a client's sessions).
- Reuse `SessionSummaryCard` in `ClientDetailPage` → History tab.
- Add `/trainer/clients/:clientId/history/:sessionId` (reusing `SessionDetailPage` presentation) so trainers can inspect every exercise and set (including RPE and skipped sets) without modifying the client's session.

#### Acceptance Criteria
- [ ] Trainer sees the client's completed workouts sorted newest-first.
- [ ] Trainer can open any session to inspect sets, weights, reps, RPE, duration, and total volume.

---

### Story P19.3 — Client Adherence & Activity Summary
**Status**: 🔲 TODO  
**Goal**: Surface high-level consistency metrics so trainers can quickly see who is training and who needs a check-in.

#### Scope
- Compute client activity summary from fetched `WorkoutSession[]`:
  - Workouts completed in the last 7 days & last 30 days.
  - Last workout date (e.g., `"2 days ago"`, `"Today"`, `"No workouts yet"`).
  - Total volume this week.
- Display summary badges on `ClientCard` (in `ClientListPage`) and a metrics header on `ClientDetailPage` → Overview tab.

#### Acceptance Criteria
- [ ] Trainer can immediately see each client's last workout date and weekly session count on the client list.

---

## Epic 20 — Coaching Notes & Session Feedback

### Story P20.1 — Routine & Exercise Coaching Notes
**Status**: 🔲 TODO  
**Goal**: Let trainers attach coaching cues to routines and individual exercises that clients see while training.

#### Scope
- Add `notes` (nullable text) to `routines` and `routine_exercises` tables and domain entities (`Routine.notes`, `RoutineExercise.notes`).
- Add optional notes input in `CreateRoutinePage` / `EditRoutinePage` and `SelectedExerciseRow`.
- Display exercise coaching notes in `SessionExerciseCard` during an active workout on `/session`.

#### Acceptance Criteria
- [ ] Trainer can add/edit notes on a routine or specific exercise.
- [ ] Client sees the coaching note inside the active workout card while logging sets.

---

### Story P20.2 — Trainer Session Review & Feedback Notes
**Status**: 🔲 TODO  
**Goal**: Allow trainers to leave feedback on a client's completed workout and mark it as reviewed.

#### Scope
- Add `trainer_feedback` (nullable text) and `reviewed_at` (nullable timestamptz) to `workout_sessions` (with RLS allowing active trainer to update only those feedback columns, or via a dedicated `session_feedback` table).
- Add feedback input & `"Mark as Reviewed"` action on the trainer's session detail view.
- Display trainer feedback card on the client's `SessionDetailPage` (`/history/:id`) and a `"Reviewed"` badge on `SessionSummaryCard`.

#### Acceptance Criteria
- [ ] Trainer can write feedback and mark a client's session as reviewed.
- [ ] Client sees the trainer's feedback on that session in their workout history.
