# Epic 24 — Richer Workout Logging

MVP 3 · Status: **Done** (7/7, 2026-12-10) · [Roadmap](../../roadmap.md) · [Architecture](../../architecture.md#offline--sync)

## Epic Goal
Log workouts the way people actually train: set types, supersets, personal notes, how the session felt, and fixing mistakes after finishing.

## Definition of Done
- Every story's acceptance criteria are checked below.
- Each data change goes through the CI migration workflow (expand-only), with pgTAP/integration coverage.
- The offline queue, resume and sync keep working with the new fields, including sessions queued by an older app version.

## Stories
- [x] **P24.1 — Set types (normal, warm-up, failure, drop set)**
- [x] **P24.2a — Supersets: data layer**
- [x] **P24.2b — Supersets: builder, workout and history UI**
- [x] **P24.2c — Reorder exercises (long press)**
- [x] **P24.3 — Athlete comments per exercise during a session**
- [x] **P24.4 — "How did you feel?" at the end of a session**
- [x] **P24.5 — Edit a finished workout**

---

### P24.1 — Set types
**Scope:** a `set_type` on `session_sets` (default `normal`), chosen per set during the session and shown in history. **Decide:** warm-up sets are excluded from volume and progress maxima (recommended).
#### Acceptance Criteria
- [x] The user marks sets as warm-up/failure/drop and sees them in history; warm-ups don't inflate volume.

**Implementation notes (2026-12-09):** migration `20261209025703_p24_1_set_types` adds `session_sets.set_type` (`normal` / `warmup` / `failure` / `drop`, default `normal`, check constraint). It also replaces `get_trainer_client_stats()` in place so weekly volume leaves warm-ups out. Rollback in `supabase/rollbacks/p24_1_rollback.sql`. **Decided:** warm-ups are excluded from volume and progress maxima but still count as sets done (ADR 31). Domain: optional `SessionSet.setType`, with `setTypeOf` / `isWorkingSet` / `workingVolume` shared by history, summary cards, progress and client detail. UI: tap the set number in a live session to open `SetTypePickerModal`. The set shows W / F / D. History (athlete and coach) labels typed sets. Older queued or persisted sessions without a type save as `normal`. Tests: pgTAP `10_set_types_test.sql`, integration `setTypes.int.test.ts`, plus unit tests for the domain helpers, repository mapping, store, set row, detail view and volume utilities.

### P24.2 — Supersets
**Scope:** group two or more exercises in a routine (and in an ad-hoc session) so they're performed alternately. Model: a group id plus order on `routine_exercises` and `session_exercises`. The session UI shows grouped exercises together and guides the alternation. Templates, clone-to-client and AI import carry the grouping.

**Agreed 2026-12-09:** shipped as two PRs, like P23.1/P23.2. In the builder, a **"link with next"** button between two adjacent exercises joins them (chain 3+ for a giant set; tap again to unlink), so groups are always contiguous. In the workout, a superset is **one bracketed card labelled A1/A2…**, and after a set is logged an **"Up next: Row, set 2"** hint points to the next exercise. There's no auto-scrolling.

#### P24.2a — Data layer
- [x] `superset_group` on `routine_exercises` and `session_exercises`. It's saved and read by the repositories, copied by the clone-to-client RPCs and by starting a workout, and kept by offline re-syncs and routine edits.

**Implementation notes (2026-12-09):** migration `20261209215124_p24_2a_supersets` adds nullable `superset_group smallint` (check 1..100) to both tables and replaces `clone_routine_to_client` / `clone_plan_to_client` to copy it. Rollback in `supabase/rollbacks/p24_2a_rollback.sql`. Domain: `normalizeSupersetGroups` (`entities/Superset.ts`) is the one canonical rule (ADR 32). `CreateRoutine`, `UpdateRoutine` and `FinishSession` apply it, and `StartSession` copies the routine's groups. The routine draft carries `supersetGroup`, so editing never drops it. Nothing is visible yet. Known edge: an **older app** editing a grouped routine re-inserts its exercises without the column, so the grouping is lost (acceptable; the coach can re-link). Tests: pgTAP `11_supersets_test.sql`, integration `supersets.int.test.ts`, plus unit tests for the rule, the use cases, both repositories and the draft store.

#### P24.2b — Builder, workout and history UI
- [x] A routine with a superset starts a session that shows the grouped exercises together, and history keeps the grouping.
- [x] The builder links and unlinks adjacent exercises. An ad-hoc session can group its exercises. The workout card guides the alternation with an "Up next" hint. History and the coach's view show the groups. Save-as-routine and AI import carry the grouping.

**Implementation notes (2026-12-09):** pure helpers in `entities/Superset.ts`: `toggleLinkWithNext`, `isLinkedToNext`, `supersetSegments` / `supersetLabels` (A, B… with A1/A2 member labels) and `nextSupersetSet` (round by round, the first set not logged). Shared components in `components/Superset.tsx` (`SupersetGroup` bracket, `SupersetLinkButton`, `SupersetBadge`). The three builders (athlete create/edit, trainer client routine, template) now share `RoutineExerciseList`. The draft store and the workout store each gained `toggleSupersetWithNext`, so ad-hoc workouts can group too. The workout card shows "Up next: <exercise> · set N" until every set in the superset is logged. `SessionDetailView` (athlete history + coach view) brackets supersets. Save-as-routine copies the workout's groups. AI import accepts an optional `"superset"` label per exercise (adjacent exercises with the same label are grouped; same label after a gap = a new group; non-label values are rejected), previews it, and has a one-line hint under the JSON box. Tests: helpers, parser, both stores, builder list, workout page, detail view, both modals, plus an AI-import flow in `supersets.int.test.ts`.

#### P24.2c — Reorder exercises (added 2026-12-09)
Supersets only join neighbours, and until now exercises kept the order they were added in, so you had to remove and re-add one to move it.
- [x] Long-press an exercise (or tap "Reorder") in any routine builder or the live workout to reorder. The list collapses to compact rows you drag by a handle, or move with ↑/↓ (keyboard and screen readers too). "Done" returns to the full cards.
- [x] Dropping between two members of a superset joins it. Moving within your own superset keeps you in it (A1↔A2). Anywhere else you become standalone, and the superset you left keeps its other members or dissolves.

**Implementation notes (2026-12-09):** agreed with the user: `@dnd-kit/core` + `sortable` + `utilities` (ADR 33). The rule is `moveWithSupersets` in `entities/Superset.ts`. Both stores gained `moveExercise` (the draft renumbers `order`, the workout renumbers `orderIndex`, which is what gets saved). New `useLongPress` hook: 450 ms, cancelled by moving more than 10 px (scrolling), ignored on inputs and buttons, short vibration. New `ExerciseReorderList` + `ReorderHint` components. No database change: order is already stored, and re-syncs upsert `order_index`. Bundle +55 KiB raw. Tests: the move rule, the hook, the reorder list, both stores, the builder list, the workout page, and a reordered-workout flow in `supersets.int.test.ts`. Dragging itself (pointer and keyboard) can't be exercised in jsdom; it's covered by the manual check.

### P24.3 — Athlete comments per exercise during a session
**Scope:** a free-text note per exercise in the session (the athlete's own, distinct from P20.1 coach cues). Saved with the session, shown in history, visible to coaches.
#### Acceptance Criteria
- [x] The athlete writes a note on an exercise mid-session and sees it later in history; their coach sees it too.

**Implementation notes (2026-12-09):** migration `20261209232815_p24_3_session_exercise_notes` adds nullable `session_exercises.notes` (≤ 2000 characters). No policy change: writes stay owner-only and coaches read through the existing policy, including ex-coaches for workouts from before the unlink (ADR 15). Rollback in `supabase/rollbacks/p24_3_rollback.sql`. Domain: `SessionExercise.athleteNotes`, kept separate from the coach's device-only `routineNotes` (ADR 34). `normalizeAthleteNotes` trims, makes blank mean none and *cuts* to 2000 instead of throwing, so a queued offline workout never fails over a note. `FinishSession` applies it. UI: "+ Add note" on each workout card opens a textarea (scales with the workout text size), and `SessionDetailView` shows the note in a blue "Athlete note" box for the athlete and the coach. Save-as-routine doesn't copy it into coach cues, because they mean different things. Tests: pgTAP `12_session_exercise_notes_test.sql`, integration `athleteNotes.int.test.ts`, plus unit tests for the rule, `FinishSession`, the repository, the store, the card and the detail view.

### P24.4 — "How did you feel?" at the end of a session
**Scope:** a 5-face emoji rating (optionally with a short note) when finishing. Stored on `workout_sessions`, shown in history and in the coach's session view (pairs with P20.2 feedback).
#### Acceptance Criteria
- [x] Finishing a session offers the rating; it appears in history and to the coach.

**Implementation notes (2026-12-10):** migration `20261210020702_p24_4_session_feeling` adds nullable `workout_sessions.feeling` (smallint, 1–5: 1 = awful … 5 = great) and `feeling_note` (≤ 500 characters). No policy change: writes stay owner-only and coaches read through the existing policy, including ex-coaches for pre-unlink workouts. The P20.2 review guard only covers the review fields. Rollback in `supabase/rollbacks/p24_4_rollback.sql`. Domain: `WorkoutSession.feeling` / `feelingNote`, with `normalizeFeeling` (anything but 1–5 means not rated) and `normalizeFeelingNote` (trim, blank = none, *cut* to 500). Neither throws, so a queued offline workout never fails over them. `FinishSession` and the repository apply them (ADR 35). UI: Finish (after the incomplete-sets warning, if any) opens a **"How did you feel?"** bottom sheet with five faces (😫 Awful, 🙁 Bad, 😐 Okay, 🙂 Good, 😄 Great), an optional note, and **Back** / **Skip** / **Save**. Tapping the selected face again clears it. The store's `setFeeling` puts the rating on the workout right before it's saved or queued. History cards (athlete and coach) show the face, and `SessionDetailView` shows a "How it felt" box next to the coach's review. Tests: pgTAP `13_session_feeling_test.sql`, integration `sessionFeeling.int.test.ts`, plus unit tests for the rules, `FinishSession`, the repository, the store, the sheet, the history card, the detail view and the finish flow.

### P24.5 — Edit a finished workout
**Scope:** edit sets (weight, reps, RPE, completed) and the title of a finished session from `/history/:id`. Owner-only (ADR 4). Consider showing coaches an "edited" marker after they reviewed it (P20.2), and conflicts with a still-queued offline copy.
#### Acceptance Criteria
- [x] The athlete corrects a logged set after finishing; history, progress and coach views reflect it.

**Implementation notes (2026-12-10):** migration `20261210022249_p24_5_edit_finished_session` adds `workout_sessions.edited_at` and the RPC `edit_finished_session(session, title, feeling, feeling_note, exercises jsonb)`. Rollback in `supabase/rollbacks/p24_5_rollback.sql`. Decisions in ADR 36:
- **One transaction, all or nothing.** The normal save path upserts and, when a step fails, deletes the workout to undo a half-saved new one. On a workout already in history, that could lose it, so edits never use it. The RPC is SECURITY DEFINER with its own owner check (coaches and strangers get "Workout not found"), and works only on finished workouts. Per listed exercise, the sets become exactly the given ones: kept ids are updated, new ids inserted, missing ones deleted, and all renumbered in order. A set id from another workout fails on the primary key. Unlisted exercises are untouched. Bad values (blank or over-200-character title, negative weight or reps, RPE outside 1–10, an exercise with no sets) refuse the whole edit.
- **Edited marker.** The RPC stamps `edited_at`, and a trigger refuses any direct API write to it (like the P20.2 review fields). Older apps never send it, so their re-syncs keep it. Under the title, both the athlete and the coach see **"Edited · date"**, or **"Edited after review"** (amber) when the coach had already reviewed it. `reviewed_at` keeps the first review time (P20.2), so the amber marker stays until the coach unmarks and re-marks the review.
- **Scope:** the title, each set (weight, reps, RPE, type, done; add or remove sets, at least one stays), each exercise's athlete note, and "How did you feel?". Exercises themselves can't be added, removed or reordered.
- **Offline:** a workout still in this device's queue shows no Edit button until it syncs, so an edit can't race its own upload. Saving needs a connection and says so. A queued copy of the same workout on *another* device would still overwrite an edit when it syncs (rare; accepted).
- **Code:** the live workout's set rules moved into pure `entities/SessionSets.ts` (`updateSetIn`, `toggleSetLoggedIn`, `addSetTo`, `removeLastSetFrom`, `updateNotesIn`), used by the workout store and the new `SessionEditForm`. The form reuses `SessionExerciseCard` (with superset labels), `FeelingFaces` (pulled out of P24.4's sheet) and a title field. `EditFinishedSession` validates with readable messages before calling `repository.editFinished` (the RPC, then a re-read). `workoutHistoryStore.editSession` updates the cached list and the open workout. Progress and the coach's stats read the edited sets with no extra work.
- **Tests:** pgTAP `14_edit_finished_session_test.sql` (19 checks), integration `editFinishedSession.int.test.ts` (edit + history/volume/coach view, a refused edit changes nothing, a coach can't edit), plus unit tests for the set rules, the use case, the repository, the history store, the form, the marker and the page.
