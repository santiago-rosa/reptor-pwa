# Epic 18 — Client Plan & Routine Management

MVP 2, Phase 3 · Status: **Done (4/4, 2026-12-04)** · [Roadmap](../../roadmap.md) · [Architecture](../../architecture.md#trainer-data-model-mvp-2)

## Epic Goal
Trainers build, template and import plans and routines directly into a client's account, and the client sees who assigned each one through a trainer badge on `/routines`.

## Definition of Done
- Every story's acceptance criteria are checked below.
- Writes go through the existing trainer-aware RLS (owner **or** active trainer). Use a new RPC/policy only if RLS can't express the rule, mirrored to `supabase/migrations/` with a rollback.
- Athlete flows (`/routines`, `/session`, offline sync) still pass all tests. Tests stay network-free.
- The Overview quick actions in `TrainerClientDetailPage` (currently disabled "Coming soon") are enabled.

## Stories
- [x] **P18.1 — Create, Edit & Assign Plans/Routines for a Client + Trainer Badges**
- [x] **P18.4 — Coach-Owned Plans & Retained History** (added 2026-12-03 after reviewing P18.1)
- [x] **P18.2 — Trainer Template Library & Clone-to-Client**
- [x] **P18.3 — AI JSON Routine Import for Clients**

---

### P18.1 — Create, Edit & Assign Plans/Routines for a Client + Trainer Badges
**Status**: ✅ Done (2026-12-03)
**Goal**: Trainers build plans and routines for a specific client, and the client's `/routines` page shows each trainer's badge.

#### Scope
- Update `CreatePlan`, `UpdatePlan`, `DeletePlan`, `CreateRoutine`, `UpdateRoutine`, `DeleteRoutine` and `AssignRoutineToPlan` to support `targetUserId` (client ID). `created_by` is forced server-side to `auth.uid()` by the `enforce_attribution` trigger, so don't pass it from the client.
- Add trainer-scoped routine builder routes (e.g. `/trainer/clients/:clientId/routines/new` and `/trainer/clients/:clientId/routines/:routineId/edit`) reusing `routineDraftStore`, `SelectedExerciseRow` and `ExercisePickerPage`.
- Enable the `+ Create Plan` / `+ Create Routine` quick actions on the client Overview tab, plus create/edit/delete in the Plans & Routines tab.
- Client side (`RoutineLibraryPage`, `PlanFolderCard`, `RoutineCard`): when `createdBy && createdBy !== userId`, show a trainer badge (e.g. `"Coach Alex"`) from `createdByName`. Several trainers' plans sit side by side, each with its own badge.

#### Acceptance Criteria
- [x] Trainer can create/edit/delete Plans and Routines for any active client.
- [x] Client sees plans/routines from multiple trainers on `/routines`, each clearly labeled with the assigning trainer's badge.
- [x] Client can start and log workouts from any assigned routine normally.

#### Implementation notes
- **Use cases:** `DeletePlan`, `DeleteRoutine`, `AssignRoutineToPlan` take a trailing optional `targetUserId`. Create/Update already carried `userId` / `targetUserId` in their inputs. Nothing sends `created_by`.
- **Store:** `clientDetailStore` gained `createPlan`, `renamePlan`, `deletePlan`, `createRoutine`, `updateRoutine`, `deleteRoutine`, `assignRoutineToPlan`. Each one targets the loaded `clientId`, throws without one, and drops its result if the trainer switched clients mid-request. `deletePlan` mirrors `ON DELETE SET NULL` locally.
- **Builder:** `pages/trainer/TrainerRoutineBuilderPage.tsx` at `/trainer/clients/:clientId/routines/new[?planId=]` and `.../routines/:routineId/edit`. It reuses `routineDraftStore`, `SelectedExerciseRow` and `/exercises/pick`. The draft now has a `scope` (`null` = own, client id = trainer) plus `startNewDraft(scope)`, so drafts never leak between the athlete builder and a client's builder (this also stops a half-finished athlete edit from carrying into "New Routine"). Only the client's own plans are offered or saved.
- **Superseded by P18.4:** P18.1 lets coaches edit/delete client-made routines and lets clients edit/delete coach-made ones. P18.4 makes each side read-only on the other's items.
- **Client detail:** the Overview `+ Create Plan` / `+ Create Routine` quick actions are enabled (`Assign Template` stays disabled for P18.2). The Plans & Routines tab adds `+ New plan` / `+ New routine`, per-plan `+ Routine` / Rename / Delete, per-routine Edit / Delete, and confirm dialogs. Moving a routine between plans happens in the builder's plan select.
- **Badges:** `TrainerBadge` + `trainerBadgeLabel()` (store-free: `createdBy !== userId`) show "Coach <name>" on `PlanFolderCard` and `RoutineCard`. A routine inside a plan by the same author isn't re-badged.
- **DB:** migration `20261203163549_p18_1_routine_plan_same_owner` adds the trigger `routines_enforce_plan_owner`, so a routine's `plan_id` must belong to the same `user_id` (the FK check bypasses RLS). Proved with a rolled-back `DO` block (15 checks: trainer CRUD on an active client, `created_by` stamped, blocked on unlinked/archived users, cross-owner plan blocked). Advisors: nothing new. Rollback: `supabase/rollbacks/p18_1_rollback.sql`.

---

### P18.4 — Coach-Owned Plans & Retained History
**Status**: ✅ Done (2026-12-03; ships before P18.2, whose cloned templates build on these rules)
**Goal**: The coach owns what they wrote and the client owns what they did. Coach plans are read-only for the client and leave with the coach. Logged history stays with the client, and the coach keeps it like a medical history.

#### Rules (agreed 2026-12-03)
| | Linked | Unlinked | Re-linked |
| :--- | :--- | :--- | :--- |
| Coach's plans/routines, client view | Read-only; can start and log | Hidden | Visible again, with badge |
| Coach's plans/routines, that coach's view | Full control | Kept; can delete them | Full control |
| Client's own plans/routines, client view | Full control | Full control | Full control |
| Client's own plans, or a co-coach's, for a coach | Read-only | n/a | Read-only |
| Client's logged history, client view | Always theirs | Always theirs | Always theirs |
| Client's logged history, coach view | Read | Read, **up to the unlink date** | Read **everything**, including the gap |
| Save a past workout as the client's own routine | ✅ | ✅ | ✅ |

Not allowed by design: a client duplicating a coach's routine (copying from logged history is allowed). Coaches never write or delete logged sessions (ADR 4).

#### Scope
- **DB, link end date:** add `trainer_clients.ended_at`. `archive_trainer_link` sets it, and `accept_trainer_invite` clears it when it reactivates an existing link. Backfill existing archived rows (`ended_at = updated_at`).
- **DB, plans/routines policies:** replace `*_owner_or_trainer` with one policy per access pattern:
  - *read:* the owner reads what they authored (or `created_by is null`), plus items whose author is currently their active trainer. An active trainer reads all of the client's items. An author also reads their own items for any linked client (active or archived).
  - *insert:* the owner, or an active trainer (`created_by` is still forced by `enforce_attribution`).
  - *update:* the owner only on items they authored (or `created_by is null`). A trainer only on items they authored, while active.
  - *delete:* the owner only on items they authored (or `created_by is null`). The author on their own items for any linked client, so a coach can still clean up after unlink.
- **DB, `routine_exercises`:** mirror the parent routine's read/write rules.
- **DB, plan filing:** extend `routines_enforce_plan_owner` so a routine's plan also has the same author. This stops a client filing their own routine into a coach's plan, which would orphan it when the coach's plan is hidden.
- **DB, sessions read:** owner, or active trainer, or a trainer on an archived link for sessions started before `ended_at`. Re-linking clears `ended_at`, so the full history becomes visible again. Writes stay owner-only.
- **Athlete UI:** coach-authored plans/routines show Start only (no edit/rename/move/delete in `RoutineCard`, `PlanFolderCard` or `RoutineContextMenu`), plus an "Assigned by Coach X" note. `/routines/:id/edit` on a coach routine shows a read-only notice. The library handles coach items disappearing after a refetch.
- **Athlete UI, copy from history:** add "Save as routine" (reuse `SaveAsRoutineModal`) to `SessionDetailPage` (`/history/:id`), creating a self-authored routine.
- **Trainer UI:** in the client detail Plans tab and the builder, Edit/Rename/Delete appear only on items the coach authored. Client-made and co-coach items are read-only (this reverses the P18.1 behaviour). The roster's Archived tab opens a read-only client detail (History, Progress, the coach's own plans with Delete). Update the unlink dialog text, which today says the coach loses access and the client keeps the coach's plans.

#### Acceptance Criteria
- [x] While linked, a client can start and log a coach's routine but can't edit, rename, move or delete the coach's plans or routines. This is enforced by RLS, not only hidden in the UI.
- [x] A coach can edit and delete only the plans and routines they authored. Client-made and co-coach items are read-only to them.
- [x] After unlink, the coach's plans disappear from the client's `/routines`, the client's logged history stays intact, and the coach can still delete their own plans for that client.
- [x] After unlink, the coach can read the client's history and progress up to the unlink date, and never later workouts.
- [x] After re-link, the coach's plans reappear for the client with their badge, and the coach sees the full history, including the gap.
- [x] A client can save any past workout from `/history/:id` as their own routine.
- [x] A self-rolling-back `DO` block covers every row of the rules table, and the advisors are re-run.

#### Implementation notes
- **DB:** migration `20261203215533_p18_4_coach_owned_plans`. It adds `trainer_clients.ended_at` (backfilled from `updated_at` for archived rows). `archive_trainer_link` sets it and `accept_trainer_invite` clears it, both when reactivating an existing link and when using a fresh invite. New `private` helpers (SECURITY DEFINER, `search_path=''`, execute for `authenticated` only): `is_active_link(trainer, client)`, `is_linked_trainer_of(client)` (active or archived) and `can_trainer_read_session(client, started_at)`.
- **Plans/routines RLS:** `*_owner_or_trainer` was replaced by `*_select/insert/update/delete`. An item is *live* when `created_by` is null, equals `user_id`, or is currently an active trainer of the owner. **Read:** live items for the owner or any active trainer, plus the author's own items for any client they are or were linked to. **Insert:** owner or active trainer. **Update:** the owner on self-authored (or legacy null) items, or the author while active. **Delete:** the same as update, except the author can delete after unlink too.
- **Decision (narrower than the scope text):** an active coach reads the client's *live* items, not every row. An ex-coach's plans "leave with the coach", so a new coach doesn't see them either.
- **`routine_exercises`:** read goes through the parent routine (the subquery is RLS-filtered). Writes repeat the parent's update rule. Deleting a routine cascades through the FK.
- **Plan filing:** `enforce_routine_plan_owner` now also requires the same author (`coalesce(created_by, user_id)` on both sides). There were 0 mismatched rows live before the change.
- **Sessions read:** `workout_sessions_select` = owner or `can_trainer_read_session`. Archived links see sessions with `started_at < ended_at`. `session_exercises`/`session_sets` select now inherit through the RLS-filtered parent subquery. Writes are unchanged (owner-only).
- **Proof:** a rolled-back `DO` block with 30 checks, all PASS. It covers the client (C1–C11), active coach (T1a–h), co-coach (T2a), archived coach (TAa–d, history only before `ended_at`), unlink/re-link through the real RPCs (R1–R4: `ended_at` set/cleared, plans hidden/back, the gap visible after re-link) and a stranger (S1–S2). Advisors show nothing new (only the intentional RPC lint 0029 from ADR 2 and the deferred leaked-password check). Rollback: `supabase/rollbacks/p18_4_rollback.sql`.
- **Athlete UI:** `isAssignedByCoach()` (store-free, in `trainerFormat.ts`) drives the rule. `RoutineCard`/`PlanFolderCard` hide the ⋮ menus on coach items and show a `ViewOnlyChip` ("View only", title "Assigned by Coach X. Only they can change it."). `/routines/:id/edit` on a coach routine shows a read-only notice. Plan pickers (create/edit page, Move to Plan, Save as routine) only list self-authored plans. The library now force-refetches on every visit (cache kept on failure), and loose routines include any routine whose plan isn't visible. Disconnecting a trainer and accepting an invite also refetch routines and plans.
- **Save as routine:** `SessionDetailPage` has a "Save as routine" card that opens `SaveAsRoutineModal` with `context="history"`. `onSaved` now receives the routine name.
- **Trainer UI:** `isAuthoredBy()` (in `clientDetail.ts`) gates Edit/Rename/+Routine/Delete in the Plans tab. The builder only offers the coach's own plans and shows "Read-only routine" for anyone else's routine. `TrainerClient.endedAt` is mapped from `ended_at`. Archived roster cards with a `clientId` link to the detail page, which runs in archived mode: an amber notice with the unlink date, no Unlink button, no quick actions or create buttons, and Delete only on the coach's own plans and routines. The detail page reloads when the link's status changes. The unlink dialog, the client's Disconnect confirmation and `TrainerAccessNote` copy were rewritten for the new rules.
- **Tests:** 387 → 402. P18.1 tests that expected coaches to edit client-made routines were rewritten to assert read-only behaviour instead.

#### Implementation pitfalls
- `accept_trainer_invite` reactivates an existing archived link for the same coach/client pair instead of creating a new row, so that's where `ended_at` must be cleared.
- `RoutineLibraryPage` treats a routine as loose only when `!r.planId`. If a routine's plan becomes invisible to the client, the routine would disappear. Make sure nothing ends up hidden.
- `routineStore` / `planStore` are persisted offline. Coach items should disappear at the next successful fetch.
- Some tests assert P18.1 behaviour that this story reverses (a coach editing/deleting client-made routines, a client editing coach routines). Update them deliberately, keeping the coverage.
- Prove the rules with one `DO` block covering: client, active coach, archived coach (sessions before vs after `ended_at`), re-linked coach (sees the gap), co-coach, and an unlinked stranger.

#### Out of scope
- The client removing their history from an ex-coach (roadmap follow-up).

---

### P18.2 — Trainer Template Library & Clone-to-Client
**Status**: ✅ Done (2026-12-04)
**Goal**: Trainers keep reusable plan and routine templates and clone them to any client in one action.

#### Scope
- Fill the placeholder `src/presentation/pages/trainer/TrainerTemplatesPage.tsx` (`/trainer/templates`) with the trainer's own library (or flagged templates), using `PlanFolderCard` and `RoutineCard`.
- `ClonePlanToClient` and `CloneRoutineToClient` use cases: deep-copy a Plan (with its Routines and `RoutineExercise` items), or a single Routine, to `userId = clientId`. Attribution comes from the trigger.
- `AssignToClientModal.tsx` to pick one or more active clients. Enable the Overview `Assign Template` quick action.

#### Acceptance Criteria
- [x] Trainer can clone a template Plan or Routine to one or multiple clients.
- [x] Editing a client's copy does not affect the trainer's template or other clients' copies.

#### Implementation notes
- **Decision (2026-12-04): separate templates**, not the trainer's own library. Templates are plans/routines in the trainer's account with `is_template = true`. They never show in any athlete library (including the trainer's own `/routines`) and are authored on `/trainer/templates` with the desktop builder.
- **DB:** migration `20261204175736_p18_2_templates`:
  - `is_template` on `plans`/`routines`, plus a `*_template_self_authored` CHECK (`created_by = user_id`).
  - `enforce_attribution` makes `is_template` immutable.
  - `routines_enforce_plan_owner` also requires the same `is_template`, so library and template items never mix.
  - The `*_select` policies exclude templates from the active-trainer read path, so a trainer who is also someone's client keeps their templates private from their own coach.
- **Clone:** SECURITY INVOKER RPCs `clone_plan_to_client` / `clone_routine_to_client` (ADR 17). Each is one atomic deep copy (plan → routines → exercises with sets/reps), and RLS stays the authorization. Copies are ordinary coach-authored items, so P18.4 makes them read-only for the client and editable by the coach. A routine cloned on its own arrives as a loose routine.
- **Proof:** a rolled-back `DO` block with 17 checks, all PASS. It covers template authoring, the cross-account template block, immutability, no mixed filing, the deep copy with exact targets, copy edits leaving the template intact, the loose routine copy, archived/non-client/non-template/foreign-template denials, the client seeing only the copy, and the trainer's own coach not seeing templates. Advisors show nothing new. Rollback: `supabase/rollbacks/p18_2_rollback.sql`.
- **Domain/infra:** `findAll` reads only library rows (`is_template = false`). New `findTemplates()` and `cloneToClient()` on both repositories, `isTemplate` on create inputs and entities (a template is always saved under the signed-in user). New use cases `GetTemplates`, `ClonePlanToClients` and `CloneRoutineToClients`. The clone use cases dedupe clients, make one independent copy per client, and return a result per client, so one failure doesn't block the rest.
- **UI:**
  - `templateStore` is online-only and cleared in `resetUserStores()`.
  - `TrainerTemplatesPage` lists template plans and loose routines, with New plan/routine, Rename, Delete, + Routine, Edit and Assign.
  - `TemplateRoutineBuilderPage` lives at `/trainer/templates/routines/new[?planId=]` and `.../:routineId/edit`, with draft scope `'templates'`.
  - `RoutineBuilderForm` was extracted from `TrainerRoutineBuilderPage` and is shared by both builders.
  - `AssignToClientsModal` (Templates page) assigns to several active clients and reports per-client results.
  - `AssignTemplateModal` (client detail) backs the now-enabled **Assign Template** quick action and a Plans-tab button. It's hidden for archived clients, and the client reloads after a copy.
- **Tests:** 402 → 435.

---

### P18.3 — AI JSON Routine Import for Clients
**Status**: ✅ Done (2026-12-04)
**Goal**: Trainers use the existing AI JSON importer (`ImportRoutineModal` / `ParseWorkoutImportJson`) inside a client's Plans & Routines tab (or Templates).

#### Scope
- Wire `ImportRoutineModal` into `TrainerClientDetailPage` (Plans & Routines tab) so imported routines save with `userId = clientId`.

#### Acceptance Criteria
- [x] Trainer can paste or upload an AI-generated JSON routine and save it directly to a client's account.

#### Implementation notes
- The client detail Plans & Routines tab has an **Import JSON** button (hidden for archived clients). It opens `ImportRoutineModal` and saves each parsed routine through `clientDetailStore.createRoutine`, so it targets the loaded client and is coach-authored (read-only for the client under P18.4). Imported routines arrive loose (no plan), as in the athlete import.
- There's no "Save & Start" on trainer screens (the prop is omitted): a trainer doesn't log a client's workout.
- `ImportRoutineModal` gained an optional `destination` line ("Saved to Maria's account" / "Saved as template routines").
- The same import is on `/trainer/templates`, saving through `templateStore.createRoutine` (the epic's "or Templates").
- No DB change: existing RLS (active trainer inserts) and attribution cover it. The exercise catalog comes from the shared, cached `exerciseStore`.
- **Known limitation (unchanged from the athlete import):** a multi-routine import saves routines one by one, so if a later one fails, the earlier ones stay.
- **Tests:** 435 → 439.
