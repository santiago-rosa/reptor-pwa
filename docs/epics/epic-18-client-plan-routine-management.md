# Epic 18 — Client Plan & Routine Management

MVP 2, Phase 3 · Status: **Not Started — next up: P18.1** · [Roadmap](../roadmap.md) · [Architecture](../architecture.md#trainer-data-model-mvp-2)

## Epic Goal
Trainers build, template and import plans and routines directly into a client's account, and the client sees who assigned each one through a trainer badge on `/routines`.

## Definition of Done
- Every story's acceptance criteria are checked below.
- Writes go through the existing trainer-aware RLS (owner **or** active trainer). Use a new RPC/policy only if RLS can't express the rule, mirrored to `supabase/migrations/` with a rollback.
- Athlete flows (`/routines`, `/session`, offline sync) still pass all tests. Tests stay network-free.
- The Overview quick actions in `TrainerClientDetailPage` (currently disabled "Coming soon") are enabled.

## Stories
- [ ] **P18.1 — Create, Edit & Assign Plans/Routines for a Client + Trainer Badges**
- [ ] **P18.2 — Trainer Template Library & Clone-to-Client**
- [ ] **P18.3 — AI JSON Routine Import for Clients**

---

### P18.1 — Create, Edit & Assign Plans/Routines for a Client + Trainer Badges
**Status**: 🔲 TODO
**Goal**: Trainers build plans and routines for a specific client, and the client's `/routines` page shows each trainer's badge.

#### Scope
- Update `CreatePlan`, `UpdatePlan`, `DeletePlan`, `CreateRoutine`, `UpdateRoutine`, `DeleteRoutine` and `AssignRoutineToPlan` to support `targetUserId` (client ID). `created_by` is forced server-side to `auth.uid()` by the `enforce_attribution` trigger, so don't pass it from the client.
- Add trainer-scoped routine builder routes (e.g. `/trainer/clients/:clientId/routines/new` and `/trainer/clients/:clientId/routines/:routineId/edit`) reusing `routineDraftStore`, `SelectedExerciseRow` and `ExercisePickerPage`.
- Enable the `+ Create Plan` / `+ Create Routine` quick actions on the client Overview tab, plus create/edit/delete in the Plans & Routines tab.
- Client side (`RoutineLibraryPage`, `PlanFolderCard`, `RoutineCard`): when `createdBy && createdBy !== userId`, show a trainer badge (e.g. `"Coach Alex"`) from `createdByName`. Several trainers' plans sit side by side, each with its own badge.

#### Acceptance Criteria
- [ ] Trainer can create/edit/delete Plans and Routines for any active client.
- [ ] Client sees plans/routines from multiple trainers on `/routines`, each clearly labeled with the assigning trainer's badge.
- [ ] Client can start and log workouts from any assigned routine normally.

---

### P18.2 — Trainer Template Library & Clone-to-Client
**Status**: 🔲 TODO
**Goal**: Trainers keep reusable plan and routine templates and clone them to any client in one action.

#### Scope
- Fill the placeholder `src/presentation/pages/trainer/TrainerTemplatesPage.tsx` (`/trainer/templates`) with the trainer's own library (or flagged templates), using `PlanFolderCard` and `RoutineCard`.
- `ClonePlanToClient` and `CloneRoutineToClient` use cases: deep-copy a Plan (with its Routines and `RoutineExercise` items), or a single Routine, to `userId = clientId`. Attribution comes from the trigger.
- `AssignToClientModal.tsx` to pick one or more active clients. Enable the Overview `Assign Template` quick action.

#### Acceptance Criteria
- [ ] Trainer can clone a template Plan or Routine to one or multiple clients.
- [ ] Editing a client's copy does not affect the trainer's template or other clients' copies.

---

### P18.3 — AI JSON Routine Import for Clients
**Status**: 🔲 TODO
**Goal**: Trainers use the existing AI JSON importer (`ImportRoutineModal` / `ParseWorkoutImportJson`) inside a client's Plans & Routines tab (or Templates).

#### Scope
- Wire `ImportRoutineModal` into `TrainerClientDetailPage` (Plans & Routines tab) so imported routines save with `userId = clientId`.

#### Acceptance Criteria
- [ ] Trainer can paste or upload an AI-generated JSON routine and save it directly to a client's account.
