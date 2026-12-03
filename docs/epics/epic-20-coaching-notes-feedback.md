# Epic 20 — Coaching Notes & Session Feedback

MVP 2, Phase 5 · Status: **Not Started** · [Roadmap](../roadmap.md) · [Architecture](../architecture.md#trainer-data-model-mvp-2)

## Epic Goal
Trainers attach coaching cues to routines and exercises that clients see while training, and leave feedback on completed sessions.

## Definition of Done
- Every story's acceptance criteria are checked below.
- New columns are added via a migration mirrored to `supabase/migrations/` with a rollback in `supabase/rollbacks/`. RLS is proven with a self-rolling-back simulation.
- Trainers can update **only** the feedback/review fields on a client's sessions. Every other session write stays owner-only.
- Offline session logging still works with the new fields: queue, sync and resume.

## Stories
- [ ] **P20.1 — Routine & Exercise Coaching Notes**
- [ ] **P20.2 — Trainer Session Review & Feedback Notes**

---

### P20.1 — Routine & Exercise Coaching Notes
**Status**: 🔲 TODO
**Goal**: Trainers attach coaching cues to routines and individual exercises, and clients see them while training.

#### Scope
- Add `notes` (nullable text) to `routines` and `routine_exercises`, to the domain entities (`Routine.notes`, `RoutineExercise.notes`) and to the row mappers.
- Add an optional notes input to `CreateRoutinePage` / `EditRoutinePage`, `SelectedExerciseRow`, and the trainer builder routes from P18.1.
- Show exercise coaching notes inside `SessionExerciseCard` during `/session`.

#### Acceptance Criteria
- [ ] Trainer can add/edit notes on a routine or specific exercise.
- [ ] Client sees those coaching cues while logging sets on `/session`.

---

### P20.2 — Trainer Session Review & Feedback Notes
**Status**: 🔲 TODO
**Goal**: Trainers leave post-session feedback on a client's completed workout and mark it as reviewed.

#### Scope
- Add `trainer_feedback` (nullable text) and `reviewed_at` (nullable timestamptz) to `workout_sessions`, with RLS (or a SECURITY DEFINER RPC) letting an active trainer update only those fields. Add `trainerFeedback` / `reviewedAt` to `WorkoutSession`.
- Add a feedback input and a `"Mark as Reviewed"` action on `/trainer/clients/:clientId/history/:sessionId` (from P19.2).
- Show a trainer feedback card on the client's `SessionDetailPage` (`/history/:id`) and a `"Reviewed"` badge on `SessionSummaryCard`.

#### Acceptance Criteria
- [ ] Trainer can leave feedback and mark a client's workout session as reviewed.
- [ ] Client sees the `"Reviewed"` badge and trainer feedback in their workout history.
