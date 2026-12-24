# Epic 20 — Coaching Notes & Session Feedback

MVP 2, Phase 5 · Status: **Done (2/2)** · [Roadmap](../../roadmap.md) · [Architecture](../../architecture.md#trainer-data-model-mvp-2)

## Epic Goal
Trainers attach coaching cues to routines and exercises that clients see while training, and leave feedback on completed sessions.

## Definition of Done
- Every story's acceptance criteria are checked below.
- New columns are added via a migration mirrored to `supabase/migrations/` with a rollback in `supabase/rollbacks/`. RLS is proven with a self-rolling-back simulation.
- Trainers can update **only** the feedback/review fields on a client's sessions. Every other session write stays owner-only.
- Offline session logging still works with the new fields: queue, sync and resume.

## Stories
- [x] **P20.1 — Routine & Exercise Coaching Notes**
- [x] **P20.2 — Trainer Session Review & Feedback Notes**

---

### P20.1 — Routine & Exercise Coaching Notes
**Status**: ✅ Done (2026-12-07)
**Goal**: Trainers attach coaching cues to routines and individual exercises, and clients see them while training.

#### Scope
- Add `notes` (nullable text) to `routines` and `routine_exercises`, to the domain entities (`Routine.notes`, `RoutineExercise.notes`) and to the row mappers.
- Add an optional notes input to `CreateRoutinePage` / `EditRoutinePage`, `SelectedExerciseRow`, and the trainer builder routes from P18.1.
- Show exercise coaching notes inside `SessionExerciseCard` during `/session`.

#### Acceptance Criteria
- [x] Trainer can add/edit notes on a routine or specific exercise.
- [x] Client sees those coaching cues while logging sets on `/session`.

#### Implementation notes (2026-12-07)
- **Migration** `20261207230228_p20_1_coaching_notes`:
  - Adds nullable `notes text` to `routines` and `routine_exercises`, each capped at 2000 characters by a check constraint.
  - Replaces `clone_routine_to_client` and `clone_plan_to_client` so copies carry notes. They list their columns, so template cues would otherwise be lost.
  - Expand-only. Rollback in `supabase/rollbacks/p20_1_rollback.sql`, verified on the local stack.
  - No RLS change: notes follow the existing routine rules (ADR 14), so the client reads the coach's notes but can't change them.
- **Domain:**
  - `Routine.notes` and `RoutineExercise.notes`.
  - `normalizeRoutineNotes`: trim, blank → `null`, over 2000 characters → a clear error. It runs in `CreateRoutine` and `UpdateRoutine`.
  - `UpdateRoutine` leaves stored routine notes alone when `notes` is omitted (rename, move).
  - `StartSession` copies them into `WorkoutSession.routineNotes` and `SessionExercise.routineNotes`. They stay on the device only (the session repository maps columns explicitly), so cues work offline and survive a resume.
- **Builders:**
  - `RoutineNotesField` is used by the athlete's create/edit pages and by `RoutineBuilderForm` (trainer client routines and templates).
  - `SelectedExerciseRow` has a folded "+ Add note" cue box.
  - The draft store gained `notes`, `setNotes` and `updateExerciseNotes`, plus `draftExercisesToInput`, which replaces four copies of the save mapping.
  - The athlete can also note their own routines.
- **Workout screen:** `CoachingNote` (amber, `role="note"`, scales with the P21.7 text size) shows the routine's notes above the exercises and each cue inside its `SessionExerciseCard`.
- **Known limit:** an old cached app version that saves a routine rewrites its exercise rows without cues. It updates itself on the next open, and coach-authored routines are only editable by the coach.
- **Tests:**
  - pgTAP `07_coaching_notes_test.sql` (11): coach writes, client reads but can't change, stranger can't read, both clones copy, length cap.
  - Integration `coachingNotes.int.test.ts` (3).
  - Unit: `routineNotes.test.ts`, repository mapping, draft store, `SelectedExerciseRow`, the trainer builder save, `SessionExerciseCard` and `WorkoutSessionPage`.

---

### P20.2 — Trainer Session Review & Feedback Notes
**Status**: ✅ Done (2026-12-08)
**Goal**: Trainers leave post-session feedback on a client's completed workout and mark it as reviewed.

#### Scope
- Add `trainer_feedback` (nullable text) and `reviewed_at` (nullable timestamptz) to `workout_sessions`, with RLS (or a SECURITY DEFINER RPC) letting an active trainer update only those fields. Add `trainerFeedback` / `reviewedAt` to `WorkoutSession`.
- Add a feedback input and a `"Mark as Reviewed"` action on `/trainer/clients/:clientId/history/:sessionId` (from P19.2).
- Show a trainer feedback card on the client's `SessionDetailPage` (`/history/:id`) and a `"Reviewed"` badge on `SessionSummaryCard`.

#### Acceptance Criteria
- [x] Trainer can leave feedback and mark a client's workout session as reviewed.
- [x] Client sees the `"Reviewed"` badge and trainer feedback in their workout history.

#### Implementation notes (2026-12-08)
- **Migration** `20261208155915_p20_2_session_review` (expand-only):
  - Adds `trainer_feedback` (≤ 2000 characters), `reviewed_at` and `reviewed_by` (FK to `profiles`, `on delete set null`, indexed) to `workout_sessions`.
  - Adds the SECURITY DEFINER RPC `review_client_session(p_session_id, p_feedback, p_reviewed)`:
    - **Who:** an *active* coach of the owner only. "Not found" and "not your client" give the same answer.
    - **What:** finished workouts only; it changes the review fields and nothing else.
    - **Semantics:** blank feedback clears it. Marking keeps the first review time, and unmarking keeps the feedback.
  - The trigger `workout_sessions_guard_review` (`private.guard_session_review`) rejects any write to the review fields made through the API (roles `authenticated`/`anon`). Neither the athlete nor a coach can forge, clear or pre-set a review. The RPC runs as its owner, so it passes.
  - The session RLS policies are unchanged: everything else stays owner-only. Owner upserts, including offline re-syncs, never include the review columns, so they leave a review untouched.
  - Rollback in `supabase/rollbacks/p20_2_rollback.sql`, verified locally.
- **Domain:**
  - `WorkoutSession.trainerFeedback`, `reviewedAt`, `reviewedBy` and `reviewerName` (the coach's name from a `profiles` join, readable while linked).
  - `SessionReview`.
  - `ReviewClientSession`: trims, blank → `null`, 2000-character cap.
  - `IWorkoutSessionRepository.review`.
- **Trainer:**
  - `clientDetailStore.reviewSession` updates the loaded history in place.
  - On `/trainer/clients/:clientId/history/:sessionId`, `SessionReviewPanel` offers feedback, "Save & mark reviewed" / "Mark as reviewed", and "Unmark reviewed".
  - An ex-coach only reads the feedback (`TrainerFeedbackCard`).
  - The client's history list shows the badge.
- **Athlete:**
  - `SessionSummaryCard` and `SessionDetailPage` show the `ReviewBadge` ("Reviewed", or "Coach feedback" when there's feedback without the mark).
  - The detail page shows "Feedback from {coach}".
  - New reviews reach the cached history through the P22.2 refresh.
- **Known limit:** one feedback slot per workout. With two coaches, the last one to review wins and is the one shown. Per-coach feedback would need its own table.
- **Tests:**
  - pgTAP `08_session_review_test.sql` (20).
  - Integration `sessionReview.int.test.ts` (2), including the offline re-sync and the ex-coach.
  - Unit: `ReviewClientSession.test.ts`, repository mapping/RPC/"save never sends review fields", `clientDetailStore`, `SessionReview.test.tsx`, and the trainer and athlete detail pages.
