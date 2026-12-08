# Epic 23 — Custom Exercises

MVP 3 · Status: **In Progress** (1/2) · [Roadmap](../roadmap.md) · [Architecture](../architecture.md#security--rls-model)

Reopens the parked [Epic 11](../archive/mvp-1-progress-offline-import.md#epic-11--custom-exercises-cancelled), now focused on trainers who can't find an exercise in the 826-exercise catalog.

## Epic Goal
A coach (or an athlete) can create an exercise that isn't in the catalog and use it in routines, sessions, history and progress like any other.

## Decisions
- **Visibility (agreed 2026-12-05):** a coach's custom exercise is visible to the **coach and their current (active) clients**, and private otherwise. An athlete's own custom exercise is visible only to them (and their active coaches, who see their routines).
- This replaces ADR 8 ("exercises are read-only for users") with a scoped write model.

## Definition of Done
- Every story's acceptance criteria are checked below.
- Migration through the CI pipeline (expand-only); rollback script; pgTAP file for the new access rules; integration flow.
- Catalog exercises stay read-only for everyone.

## Stories
- [x] **P23.1 — Database: user-created exercises and access rules**
- [ ] **P23.2 — Create and use custom exercises in the app**

---

### P23.1 — Database: user-created exercises and access rules
**Scope:** add `created_by` (null = catalog) to `exercises`. INSERT/UPDATE/DELETE only on your own custom exercises. SELECT allowed for the catalog, your own, your active coaches', and your active clients' (so a coach sees a client's custom exercise in their routines). Decide what happens to routines/sessions that reference a custom exercise after an unlink or a delete: history must keep its name, e.g. by preventing deletion of a used exercise or soft-deleting it.
#### Acceptance Criteria
- [x] pgTAP proves: catalog read-only; owner CRUD; coach → active clients can read; ex-clients and strangers can't; history keeps working for exercises that were used.

**Implementation notes (2026-12-08):** migration `20261208212946_p23_1_custom_exercises.sql`, rollback `supabase/rollbacks/p23_1_rollback.sql`, pgTAP `09_custom_exercises_test.sql` (35 checks), integration flow `customExercises.int.test.ts`. Decisions in [ADR 29](../architecture.md#key-decisions-adrs):
- `exercises` gains `created_by` (null = catalog, forced to `auth.uid()` by `exercises_enforce_owner`), `created_at` and `archived_at`. Custom rows need a trimmed name of 1–100 characters, and a live name is unique per owner (case-insensitive) so AI import's exact match is never ambiguous.
- **Read:** catalog, own, active coaches', active clients', plus any exercise used by a routine or workout the caller can read. That last rule keeps history (and an ex-coach's ADR 15 view) naming the exercise after an unlink.
- **No hard delete** (privilege revoked, even for the owner): owners archive. Deleting would break history, and offline workouts that arrive days later would fail on the foreign key. Archived exercises keep working everywhere; P23.2's picker must hide them.
- A trigger on `routine_exercises` / `session_exercises` refuses someone else's exercise unless you are or were linked with its owner, so knowing an id never grants access. Past links count, so late offline uploads still save.
- **For P23.2:** `getAllExercises` now also returns your own custom exercises, your coaches' and clients', and ones you've used (archived included). The picker should filter `archived_at`, and the mapper should read `created_by` (the domain's `userId` and `ExerciseRow.user_id` came from Epic 11 and don't match the column). A co-coach can't reuse another coach's exercise (by design).

### P23.2 — Create and use custom exercises in the app
**Scope:** a "Create exercise" action in the exercise picker and the builders when the search finds nothing (name, muscle group, equipment). Custom exercises show a small badge, appear in progress charts and history, and are matched by the AI JSON import (exact name).
#### Acceptance Criteria
- [ ] A coach creates an exercise, adds it to a client's routine, and the client logs it and sees it in history and progress.
