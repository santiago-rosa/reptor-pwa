# Epic 30 — Coaching Workflow

MVP 4 (Reptor 2.0) · Status: **In Progress** (1/2) · [Roadmap](../roadmap.md)

## Epic Goal
Coaches see only their own work for a client and know at a glance which workouts still need feedback. With coaches arriving from outside, each coach's plans are their own.

## Definition of Done
- Every story's acceptance criteria are checked below.
- RLS changes are proven with pgTAP and an integration flow.

## Stories
- [x] **P30.1 — Hide other coaches' plans from a client's trainer**
- [ ] **P30.2 — Pending feedback: finished workouts awaiting review**

---

### P30.1 — Hide other coaches' plans from a client's trainer
**Scope:** decided 2026-12-11. Today a coach sees a co-coach's plans for a shared client read-only, labelled "Another trainer". Change `plans_select` / `routines_select` (and `routine_exercises`) so a coach sees only the client's plans and routines **they authored**. The client still sees all of them. Workout history stays visible to every active coach (P18.4 decision): a session logged from another coach's routine shows its exercises, but not a link to the hidden routine. Narrowing a policy only reduces what's returned, so cached PWAs keep working. Remove the "Another trainer" UI branch once it can't appear.
#### Acceptance Criteria
- [x] Coach A can't read Coach B's plans or routines for a shared client, through the UI or the API. pgTAP proves it.
- [x] The client still sees plans from all their coaches.

**Implementation notes (2026-12-11):** migration `20261211175525_p30_1_hide_co_coach_plans` rewrites `plans_select` and `routines_select` as three access patterns: the owner's live items; an active coach's view of the client's **self-made** (and legacy) items, no templates; the author's own items for a client they are or were linked to. Client-made plans stay visible to every coach, read-only: the story's goal is protecting each coach's work, and coaches rely on seeing what the client built. `routine_exercises` narrows through `routines`. Workout history is unchanged, including workouts logged from a co-coach's routine. Rollback in `supabase/rollbacks/p30_1_rollback.sql`. pgTAP: `04_coach_owned` T2a–f (co-coach can't read plans, routines or their exercises; client sees all coaches' plans), plus updated expectations in `01_trainer_aware_rls` and `09_custom_exercises` U1. Integration: `coachOwned.int.test.ts` (hidden through the API; workout from a co-coach's routine still visible). UI: the "Another trainer" badge, its purple style and the "<coach> created it" read-only text are gone; `authorOf` returns you / client / unknown. ADR 43 (supersedes ADR 6).

### P30.2 — Pending feedback: finished workouts awaiting review
**Scope:** P20.2 already lets a coach leave feedback or mark a workout reviewed. Add a "Pending feedback" list to Trainer Mode: finished workouts from active clients in the last ~14 days that aren't reviewed, newest first, each linking to the session detail review. Show a count on the clients page or sidebar. It's built from reviewed-state data the coach can already read. Check whether a single query or RPC is needed so it doesn't fetch every client's history.
#### Acceptance Criteria
- [ ] A coach sees which recent client workouts still need feedback, and opens each one in a tap.
- [ ] Reviewing a workout removes it from the list.
