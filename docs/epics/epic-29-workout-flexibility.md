# Epic 29 — Workout Flexibility

MVP 4 (Reptor 2.0) · Status: **In Progress** (1/4) · [Roadmap](../roadmap.md)

## Epic Goal
The live workout adapts to the gym floor: athletes can change what they're doing mid-session, see what they told themselves last time, tell supersets apart at a glance, and clean up their history.

## Definition of Done
- Every story's acceptance criteria are checked below.
- Every change keeps working offline and with workouts queued for days (expand, then contract).

## Stories
- [x] **P29.1 — Remove and replace exercises in an ongoing workout**
- [ ] **P29.2 — See last session's exercise note in the next session**
- [ ] **P29.3 — A distinct color for each superset**
- [ ] **P29.4 — Delete a logged workout**

---

### P29.1 — Remove and replace exercises in an ongoing workout
**Scope:** `workoutSessionStore` can already `addExercise` mid-session. Add **remove** (confirm first if sets are already logged) and **replace** (opens the exercise picker, swaps the exercise in place and keeps its position and superset group; logged sets are dropped after a confirmation, or kept if no set is logged yet). This works for library routines and quick routines alike, and the routine itself stays unchanged. Supersets must stay valid: removing one of two members ungroups the other. Replacing must also refresh the "previous performance" for the new exercise.
#### Acceptance Criteria
- [x] Mid-session, the athlete can remove an exercise and replace one with another from the picker. The saved workout reflects the change, including when it's synced offline.
- [x] The source routine is unchanged afterwards.
- [x] Supersets stay consistent after a remove or replace.

**Implementation notes (2026-12-14):** no schema change. The workout already saves whatever exercises it holds, so cached PWAs and queued workouts are unaffected.
- **Domain:** pure `SessionExerciseEdits.ts`.
  - `removeExerciseFrom` drops the exercise, renumbers `orderIndex` and settles supersets with `normalizeSupersetGroups`: a superset left with one member dissolves, and the gap never merges two supersets.
  - `replaceExerciseIn` swaps in place. It keeps the position, superset, rep or time target and the number of sets, and starts the sets over as unlogged `prefilled` suggestions (weight 0, the old reps or seconds and set type, fresh ids). It drops what belonged to the old exercise: logged values, RPE, the athlete's note and the coach's cue.
  - It doesn't act when the replacement is already in the workout.
- **Store:** `workoutSessionStore.removeExercise` / `replaceExercise`. The routine object is never touched.
- **UI:**
  - A "⋯" button on each exercise card opens `SessionExerciseActions` (Replace exercise / Remove from workout, "Your routine stays as it is"). It asks first only when sets are logged ("N logged sets will be lost").
  - Replace opens the picker with `?mode=session&replace=<exerciseId>`, which picks exactly one ("Replace with X"; exercises already in the workout stay disabled) and returns to the workout.
  - The prefill effect now keys on the exercise ids instead of their count, so a replaced exercise gets last time's numbers for the new exercise at once.
- **Tests:** domain (`SessionExerciseEdits.test.ts`), store (save, offline queue, prefill after replace, routine unchanged), picker replace mode, page sheet and confirms. Integration in `workoutFlexibility.int.test.ts`: the saved workout has the edits and a dissolved superset, the routine is unchanged in the database, and a coach sees the edited workout.

### P29.2 — See last session's exercise note in the next session
**Scope:** the athlete's own note per exercise is already saved (P24.3, `athleteNotes`). When an exercise starts, show the most recent saved note for that exercise next to "previous performance", read-only, with its date. It comes from the same history source as previous performance, so it also works offline from cached history.
#### Acceptance Criteria
- [ ] Logging an exercise shows the note left the last time it was done, if any. Exercises without a past note show nothing.

### P29.3 — A distinct color for each superset
**Scope:** today every superset uses purple (`Superset.tsx`, `ExerciseReorderList.tsx`). Purple also marks the trainer badge and custom exercises, so supersets currently blur with them. Add a fixed palette of about 5 dark-theme colors, picked by superset letter (A, B, C…). Use it in the session, the routine builder and the history detail, and keep the letter label so color isn't the only cue. If light mode (Epic 32) lands first, use its tokens.
#### Acceptance Criteria
- [ ] Each superset in a routine or workout has its own color. The same letter has the same color everywhere, and the letter is still shown.

### P29.4 — Delete a logged workout
**Scope:** the history repository has no delete today. Add a delete from session detail with a confirmation. Use the existing cascade (sets → exercises → session) via a `delete` RLS policy for the owner only, proven with pgTAP. Edge cases: a workout still in the offline queue is removed from the queue instead of the server, and progress charts and previous performance update. Decide what a coach sees: the workout disappears for them too, which is the simple and honest option, and any feedback on it goes with it.
#### Acceptance Criteria
- [ ] The athlete can delete their own logged workout. It disappears from history, progress and previous performance on every device after sync.
- [ ] A coach can't delete a client's workout. pgTAP proves it.
- [ ] Deleting a workout that hasn't synced yet removes it from the queue, and it never reaches the server.
