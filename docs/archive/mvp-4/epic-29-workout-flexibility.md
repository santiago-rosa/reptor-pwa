# Epic 29 — Workout Flexibility

MVP 4 (Reptor 2.0) · Status: **Done** (4/4) · [Roadmap](../../roadmap.md)

## Epic Goal
The live workout adapts to the gym floor: athletes can change what they're doing mid-session, see what they told themselves last time, tell supersets apart at a glance, and clean up their history.

## Definition of Done
- Every story's acceptance criteria are checked below.
- Every change keeps working offline and with workouts queued for days (expand, then contract).

## Stories
- [x] **P29.1 — Remove and replace exercises in an ongoing workout**
- [x] **P29.2 — See last session's exercise note in the next session**
- [x] **P29.3 — A distinct color for each superset**
- [x] **P29.4 — Delete a logged workout**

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
- [x] Logging an exercise shows the note left the last time it was done, if any. Exercises without a past note show nothing.

**Implementation notes (2026-12-14):** no schema change. `previousExerciseNote` (domain, next to `previousExerciseSets`) returns the newest **finished** workout's non-blank `athleteNotes` for the exercise and that workout's date. It skips the workout in progress and unfinished ones. **Decision:** it's the most recent note, not strictly the last workout's: a workout without a note doesn't hide an older one ("Seat on 4" stays useful), and the date shows how old it is. It reads the same merged history as previous performance (cached history + offline queue), so it works offline and shows a note from a queued workout. The exercise card shows it read-only under the coach's cue, in a sky-blue box ("Your note from Dec 10, 2026"), distinct from the coach's amber cue. A replaced exercise (P29.1) shows the new exercise's note. Tests: domain, page (newest note incl. a queued workout, nothing when none), integration (`athleteNotes.int.test.ts`: the next workout finds the saved note in history).

### P29.3 — A distinct color for each superset
**Scope:** today every superset uses purple (`Superset.tsx`, `ExerciseReorderList.tsx`). Purple also marks the trainer badge and custom exercises, so supersets currently blur with them. Add a fixed palette of about 5 dark-theme colors, picked by superset letter (A, B, C…). Use it in the session, the routine builder and the history detail, and keep the letter label so color isn't the only cue. If light mode (Epic 32) lands first, use its tokens.
#### Acceptance Criteria
- [x] Each superset in a routine or workout has its own color. The same letter has the same color everywhere, and the letter is still shown.

**Implementation notes (2026-12-15):** UI only. `utils/supersetTone.ts` holds a fixed palette of 5 dark-theme tones (teal, fuchsia, orange, lime, indigo), picked by superset letter (A = teal, B = fuchsia…, cycling after E). It deliberately avoids the app's other color meanings: purple (trainer badge, custom exercise, drop set), blue (actions), red (danger), amber (coach cue), sky (your last note, P29.2) and emerald (done, paid). A test guards this. The tone follows the letter, so a member's badge ("B2") matches its group. It's applied in the shared `Superset.tsx` pieces (badge, group bracket and title, linked button), the reorder list's row border and the workout's "Up next" hint. So the workout, both builders, history detail, workout edit, save-as-routine and AI import all agree. Letters stay on every badge and group title, so color is never the only cue. Light mode (Epic 32) hasn't landed, so these are plain Tailwind classes, written out in full so the build keeps them (checked in the built CSS). Tests: palette (letters, members, cycling, no reserved colors) and component (same letter same tone, different letters differ, the link button takes its superset's color).

### P29.4 — Delete a logged workout
**Scope:** the history repository has no delete today. Add a delete from session detail with a confirmation. Use the existing cascade (sets → exercises → session) via a `delete` RLS policy for the owner only, proven with pgTAP. Edge cases: a workout still in the offline queue is removed from the queue instead of the server, and progress charts and previous performance update. Decide what a coach sees: the workout disappears for them too, which is the simple and honest option, and any feedback on it goes with it.
#### Acceptance Criteria
- [x] The athlete can delete their own logged workout. It disappears from history, progress and previous performance on every device after sync.
- [x] A coach can't delete a client's workout. pgTAP proves it.
- [x] Deleting a workout that hasn't synced yet removes it from the queue, and it never reaches the server.

**Implementation notes (2026-12-15):**
- **No migration:** the baseline already had the owner-only `workout_sessions_delete_own` policy and `on delete cascade` from sessions to exercises to sets. pgTAP `20_delete_workout` (12 checks) proves it:
  - the coach, another athlete and anon delete nothing (anon still has the default table grant, see P28.1);
  - the owner deletes a reviewed workout, and its exercises and sets go with it, leaving no orphans;
  - the other workout is untouched, and the coach no longer sees the deleted one, feedback included.
- **Decision:** a deleted workout disappears for coaches too, with their feedback (ADR 46).
- **App:**
  - `IWorkoutSessionRepository.delete` deletes by id and owner. It's a no-op if the workout is already gone, so a second device or a retry is harmless.
  - `DeleteWorkoutSession` use case, plus `workoutHistoryStore.deleteSession` / `forgetSession`, which drop it from the cache and the open workout.
  - `stores/deleteWorkout.ts` decides between the queue and the server. A workout in the offline queue is removed from the queue (offline too) and never uploaded, unless it's uploading right now (`workoutSyncing`, "try again in a moment"), so the upload can't bring it back. A synced workout needs a connection (`deleteNeedsConnection`). It's a separate helper because the queue store already imports the history store.
  - History, progress and previous performance all read the merged history and queue, so they update at once. Other devices drop it on their next history refresh, which replaces the cached list.
- **UI:** a red "Delete workout" on the workout detail page, for synced and queued workouts alike. A confirmation explains the result: "on all your devices… your coaches won't see it" for a synced workout, or "only on this device… never uploaded" for a queued one. It adds "Your coach's feedback on it is deleted too" when the workout was reviewed. Errors show in the dialog, and success returns to History.
- **Tests:** pgTAP `20_delete_workout`; unit tests for the delete helper (queue, uploading, offline, network error), the history store and the detail page (confirm, feedback line, queued workout, failure). Integration in `workoutFlexibility.int.test.ts`: the coach's delete changes nothing, the athlete's removes it for both, and deleting again is a no-op.
