# Epic 23 — Custom Exercises

MVP 3 · Status: **Not Started** · [Roadmap](../roadmap.md) · [Architecture](../architecture.md#security--rls-model)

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
- [ ] **P23.1 — Database: user-created exercises and access rules**
- [ ] **P23.2 — Create and use custom exercises in the app**

---

### P23.1 — Database: user-created exercises and access rules
**Scope:** add `created_by` (null = catalog) to `exercises`. INSERT/UPDATE/DELETE only on your own custom exercises. SELECT allowed for the catalog, your own, your active coaches', and your active clients' (so a coach sees a client's custom exercise in their routines). Decide what happens to routines/sessions that reference a custom exercise after an unlink or a delete: history must keep its name, e.g. by preventing deletion of a used exercise or soft-deleting it.
#### Acceptance Criteria
- [ ] pgTAP proves: catalog read-only; owner CRUD; coach → active clients can read; ex-clients and strangers can't; history keeps working for exercises that were used.

### P23.2 — Create and use custom exercises in the app
**Scope:** a "Create exercise" action in the exercise picker and the builders when the search finds nothing (name, muscle group, equipment). Custom exercises show a small badge, appear in progress charts and history, and are matched by the AI JSON import (exact name).
#### Acceptance Criteria
- [ ] A coach creates an exercise, adds it to a client's routine, and the client logs it and sees it in history and progress.
