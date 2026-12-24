# Epic 27 — Import Any Coach's Plan

MVP 3 · Status: **Done** (4/4) · [Roadmap](../../roadmap.md) · [Architecture](../../architecture.md) · Builds on [Epic 14](../mvp-1/mvp-1-progress-offline-import.md) (AI import) and [Epic 23](epic-23-custom-exercises.md) (custom exercises)

## Epic Goal
A coach pastes the plan they already send by WhatsApp into their own AI chat, together with our prompt (or skill), and gets JSON that imports cleanly into Reptor. It keeps their circuits, their own exercises, timed work and every load cue. Coaches with "weird" plans are the ones who otherwise won't adopt the app.

**Guiding rule:** the coach's AI never throws information away. Whatever has no structured field goes into the exercise's coach cue (`notes`, P20.1), so the athlete still sees it.

## Why (the reference plan, 2026-12-09)
A typical plan, written in Spanish and sent by WhatsApp. It becomes this epic's golden test fixture:

> **Piernas fino: femorales y glúteos [Miércoles]**
> **Circuito 1 × 3:** sentadilla libre o en multi, pies sumo, 5–10 kg por lado sumando 2,5–5 kg por serie, 12 reps · abdomen 30″ crunch + 30″ codo cruzado con rodilla alternada + 30″ tijeras
> **Circuito 2 × 3:** peso muerto sumo barra corta 12 × 10 kg por lado · apertura lateral polea baja 3–5 lingotes, 12 por pierna
> **Circuito 3 × 3:** patada a una pierna (en la de ranita) 50–80 kg, 10 por lado · sillón/camilla femoral 5–8 lingotes, 12 reps
> **Circuito 4 × 3:** subidas al cajón con mancuerna 10–13 kg, 10 por lado · pantorrillas × 15

What breaks today:
- **Unknown exercises are a hard error.** "Patada a una pierna en la de ranita" blocks the whole import.
- **There's no timed set.** Every set is weight × reps, and `repsMin ≥ 1` is required.
- **The import drops load cues.** It doesn't accept `notes`, although `routine_exercises.notes` exists.
- **The prompt is weak.** There's no in-app "Copy prompt". The Edge Function's instructions say "ONLY catalog exercises" and don't mention supersets or notes. It reads the catalog as anon, so it never includes custom exercises.

## Decisions (agreed 2026-12-09)
- **Load prescription stays in coach cues.** "5–10 kg per side, +2.5–5 kg per set", "3–5 plates", "per leg" and "free or Smith machine" all go into the exercise's `notes`. There are no target-load, unit or per-side fields: that keeps it simple.
- **Circuits are supersets.** "Circuit N × 3" means its exercises share a `superset` label and get `sets: 3` (ADR 32). There's no new grouping concept, and the A/B labels stay.
- **Custom exercises belong to the coach, never to the catalog.** An exercise created by an import is a normal Epic 23 custom exercise: `created_by` is the importing user, and it's visible to that coach and their active clients (ADR 29). The catalog's 826 exercises stay curated and read-only. Nothing a coach imports is ever promoted into it.
- **The prompt carries the user's full exercise list** (catalog + their own custom exercises, compact, about 10k tokens), so the AI matches exactly instead of relying on our fuzzy matching.
- **Two ways to deliver it:** a "Copy prompt" button for one-off use, and a downloadable skill file a coach loads once into a Claude Project, ChatGPT GPT or Gemini Gem and reuses for every client.
- **Order:** this epic runs right after Epic 24, before Epic 25 (Spanish) and Epic 26 (demos).

## Definition of Done
- Every story's acceptance criteria are checked below.
- The reference plan above, converted by the prompt, imports without errors and with nothing lost (fixture test).
- Old JSON (Epic 14 / P24.2b shape) still imports unchanged. Every new field is optional.
- Data changes go through the CI migration workflow (expand-only), with pgTAP and integration coverage. Older apps and queued offline workouts keep working.

## Stories
- [x] **P27.1 — Prompt kit and schema v2 (notes)**
- [x] **P27.2 — Resolve unknown exercises at import (custom exercises)**
- [x] **P27.3 — Timed sets**
- [x] **P27.4 — Prefill sets from last time**

---

### P27.1 — Prompt kit and schema v2 (notes)
**Scope:**
- A pure domain builder (`buildAiImportPrompt(exercises)`) makes one self-contained prompt from the instructions, schema v2 and the user's pickable exercise list (`usePickableExercises`: catalog + own custom, plus the client's when importing for a client).
- The list is compact, one line per exercise (name · Spanish name · muscle group · equipment), using names rather than UUIDs to save tokens. Exact-name matching already prefers a custom exercise (P23.2).
- **The rules it gives the AI:**
  - Prefer a listed exercise and use its exact name.
  - Keep the coach's language for routine names and notes.
  - A circuit, superset or giant set becomes one shared `superset` label, with `sets` = rounds.
  - Load, progression, per-side, machine plates and alternatives go into `notes`.
  - Several days become `{ routines: [...] }`.
  - Output raw JSON only.
  - Never drop an instruction; when in doubt, put it in `notes`.
- **Schema v2 (all new fields optional):**
  - Per-exercise `notes`: the coach cue, ≤ 2000 characters (`ROUTINE_NOTES_MAX`).
  - Per-routine `notes`.
  - The `superset` label is now documented.
  - P27.2 and P27.3 extend the schema with their own fields.
- The parser carries `notes` into the routine (`CreateRoutine` → `routine_exercises.notes` / `routines.notes`), and the preview shows them.
- **UI:**
  - The import modal gets **"Copy prompt for your AI"**, which copies to the clipboard.
  - It also gets **"Download skill"**: a `.md` file with the same content plus a short "how to load this in Claude / ChatGPT / Gemini" header.
  - A note explains that the downloaded list is a snapshot; P27.2 resolves anything newer.
- The `ai-exercise-catalog` Edge Function keeps working (expand-only), with its instructions and schema aligned to v2.
- Golden fixture: the reference plan plus a hand-checked v2 JSON for it. Parser tests prove nothing is lost.
- No DB change.
#### Acceptance Criteria
- [x] A coach copies the prompt (or downloads the skill) from the import modal, and it contains their own custom exercises.
- [x] An exercise's `notes` and a routine's `notes` import as coach cues and show while logging (P20.1).
- [x] The reference plan's v2 JSON parses with 4 supersets of 3 rounds each and its load cues in `notes`. Old JSON still parses.

**Implementation notes (2026-12-10):**
- `buildAiImportPrompt` / `buildAiImportSkill` (`src/domain/usecases/BuildAiImportPrompt.ts`) are pure. They take the modal's `exercises` prop, which every caller already fills from `usePickableExercises`, so no page changed. The list is deduplicated by name (a custom exercise wins, as in the parser) and grouped by muscle slug. It's about 15k tokens for the real catalog, above the 10k estimate, and still fine for current AI chats (ADR 37).
- **Until P27.2 and P27.3:** the prompt says to use the closest listed exercise and start its notes with the coach's own name for it, and to write timed work as `repsMin: 1` with the time in notes. P27.2 replaces the first rule with `custom`, and P27.3 replaces the second with `durationSeconds`.
- The parser rejects notes that aren't text or are over 2000 characters, instead of cutting them. `toCreateRoutineInput` moved into the domain, and the integration flow (`aiImport.int.test.ts`) now saves through it and checks both kinds of notes.
- Golden fixture: `src/domain/usecases/__tests__/fixtures/referencePlan.ts`, using real catalog names. Its "ranita" kickback is a coach custom exercise, since the catalog lacks it (P27.2 adds `custom`). The test checks the 4 circuits (A–D, 3 rounds each) and every load cue.
- The `ai-exercise-catalog` Edge Function source now has v2 instructions and schema (`exerciseName` instead of `exerciseId`, `superset`, `notes`; payload `version: "2.0"`). CI doesn't deploy Edge Functions, and the app doesn't call it, so it still needs a manual deploy.

### P27.2 — Resolve unknown exercises at import (custom exercises)
**Scope:**
- **Unknown names stop being a hard error.** Each unmatched exercise appears in the preview as **unresolved**, with three choices:
  - **map** it to an existing exercise (a picker prefilled with the fuzzy suggestions);
  - **create** it as a custom exercise;
  - **skip** it.
- Saving is blocked until every row is resolved.
- **Schema v2 gains an optional `custom` object** per exercise: `{ muscleGroup, equipment }`, from the slugs in `MUSCLE_GROUP_OPTIONS` / `EQUIPMENT_OPTIONS`, which the prompt lists. The AI sends it when nothing in the list fits.
  - With a valid `custom`, the row defaults to "create" with those values.
  - Without one, the user picks them.
  - Invalid slugs are flagged, not fatal.
- **Fuzzy matches become reviewable.** Today they're silent warnings. Now they show as "matched to X" with a "change" action.
- **Saving:** custom exercises are created first, through the existing `CreateExercise` (owned by the importing user, ADR 29; a duplicate name reuses the existing one). Then the routine is saved with their ids.
  - Creating needs a connection (as in P23.2).
  - If the routine save fails after the exercises were created, they stay as harmless custom exercises, and a retry reuses them by name.
- The prompt says: "If no listed exercise fits, write the coach's own name for it and add `custom`."
- No DB change.
#### Acceptance Criteria
- [x] Importing the reference plan for a client creates the missing exercises as the coach's custom exercises (Custom badge) and saves the routine. The client can log it. The catalog is unchanged.
- [x] A user can map an unknown exercise to a catalog one, or skip it, instead of creating it.
- [x] Re-importing the same plan reuses the coach's existing custom exercises instead of duplicating them.
- [x] Integration flow: a coach imports with new custom exercises for a client, the client sees and logs them, and a stranger can't read them.

**Implementation notes (2026-12-10):**
- **Parser:** an unmatched name is now **unresolved** (`exerciseId: null`, `matchKind: null`) instead of an error. Each exercise carries a `reviewKey` (normalized requested name), up to 3 `suggestions`, and the parsed `custom` hint (bad slugs become null, with a `problems` message). A valid `custom` turns off fuzzy auto-matching for that row, because the AI said nothing fits. An exact name still wins. Fuzzy matches are no longer warnings. Only an unknown `exerciseId` with no name is still an error. Name matching now ignores accents.
- **`CompleteRoutineImport`** (domain): `importReviewItems` lists fuzzy and unresolved names once each across the whole import (one decision covers every use). `defaultDecision` keeps a fuzzy match mapped, turns a `custom` hint into "create", and leaves the rest undecided. `importBlockers` blocks saving until every item is ready, or when skipping would leave a routine empty. `execute` creates each new name once through the injected `createExercise`, reusing an exercise that already has the name in the pickable list, then returns the `CreateRoutineInput`s.
- **UI:** `ImportExerciseReview` in the modal offers "Use existing" (suggestions plus a search), "Create" (name, muscle group, equipment) and "Skip" for each item. A fuzzy match shows collapsed, as "requested → match", with **Change**. Preview rows show Matched / New / Skipped / Needs a choice. The three import pages pass `onCreateExercise` (the exercise store's action, so new exercises join the cached list). Without it, "Create" is hidden.
- **Retry:** if the routine save fails after creating, the created exercises are already in the store. The re-parse then matches them exactly, so a retry reuses them. Offline shows "Importing needs a connection".
- The prompt's stopgap from P27.1 ("closest listed exercise") is replaced by the `custom` rule with the slug lists, and the fixture's "ranita" kickback now carries `custom`. The Edge Function schema gains `custom` (still a manual deploy). Integration: `importCustomExercises.int.test.ts`. No DB change.

### P27.3 — Timed sets
**Scope:**
- A routine exercise can target **seconds instead of reps** ("30″ crunch", planks, mobility), and the athlete logs the seconds done.
- **Data (expand-only):**
  - Nullable `routine_exercises.target_seconds`.
  - Nullable `session_exercises.target_seconds`, copied at start like the rep target.
  - Nullable `session_sets.duration_seconds`.
  - The clone RPCs copy the new columns.
  - **Decide:** what older apps see for a timed routine exercise. Recommended: keep `reps_min` filled with a placeholder (1) so they still render and save, and treat `target_seconds` as the source of truth.
- **Domain:** a routine exercise is either reps-based or time-based.
  - A timed set has no weight × reps volume, so it's excluded from volume (like warm-ups, ADR 31).
  - Progress shows the longest duration.
  - `normalize`/validation rules are pure and shared.
- **UI:**
  - The builder gets a reps / time toggle per exercise.
  - The workout card shows seconds and a simple countdown that, when it ends, fills the done seconds and can vibrate. Manual entry is always allowed.
  - Ad-hoc workouts can switch an exercise to time.
  - History and the coach's view show "30 s".
  - Supersets work as before ("Up next").
- **Import:** an optional `durationSeconds` per exercise, used instead of `repsMin`. The prompt maps 30″ / 1′ / "1 min" to seconds.
#### Acceptance Criteria
- [x] A coach builds or imports a routine with timed exercises. The athlete runs the countdown, logs the seconds and sees them in history. The coach sees them too.
- [x] Timed sets don't inflate volume. Progress for a timed exercise shows duration.
- [x] A workout queued offline by an older app (no duration column) still saves. An older app opening a timed routine doesn't crash.
- [x] pgTAP covers the new columns and clone RPCs. An integration flow covers a timed workout end to end.

**Implementation notes (2026-12-10):**
- **Decision (older apps):** as recommended, a timed routine exercise keeps `reps_min = 1` as a placeholder, and `target_seconds` is the source of truth (ADR 39). An older app shows "1 rep", and editing the routine there turns it back into reps (as with supersets).
- **Deviation from the scope:** no `session_exercises.target_seconds`. The rep target isn't a column either (it's copied to the device at start), so the timed target is copied the same way (`SessionExercise.targetSeconds`). The set's `duration_seconds` is what history and coaches read.
- **Migration** `20261210145142_p27_3_timed_sets.sql` (rollback `p27_3_rollback.sql`):
  - `routine_exercises.target_seconds` (1..86400) and `session_sets.duration_seconds` (0..86400);
  - both clone RPCs copy the target;
  - `edit_finished_session` writes `duration_seconds` only when a set sends the key, so an older app's edit keeps it;
  - `get_trainer_client_stats()` leaves timed sets out of volume.
  - pgTAP: `15_timed_sets_test.sql` (16 checks).
- **Domain:** `normalizeExerciseTarget` (placeholder reps), `normalizeSetForSave` (whole seconds, reps 0) in finish and edit, `isTimedSet` / `isTimedExercise`, `workingVolume` skipping timed sets, `formatDuration`, `setExerciseTimedIn` (ad-hoc switch). `addSetTo` copies the seconds. `StartSession` starts timed sets at the target.
- **UI:**
  - The builder has a Reps / Time switch per exercise. Loading a timed routine offers 8–12 if switched back.
  - The workout card shows "Target: 45 s" and a Sec column, with `SetTimer` under each unlogged set. The timer uses the wall clock and fills the seconds when it ends (or the time so far on Stop). It vibrates, and never marks the set done.
  - Ad-hoc exercises get "Switch to time / reps".
  - History and the coach's view show "45 s" / "1:30". The previous-set hint shows seconds.
  - Save-as-routine keeps an exercise timed, targeting its longest set.
  - Progress charts "Longest Time" (and weight) for timed exercises; the default metric is now chosen per exercise.
- **Import:** an optional `durationSeconds` replaces `repsMin`. The prompt maps 30″ / 1 min to seconds, and the fixture's abs are `durationSeconds: 30`. The Edge Function schema gains it (still a manual deploy).
- Integration: `timedSets.int.test.ts` (coach → client → history → coach → edit, stats volume, and an older app's queued workout).

### P27.4 — Prefill sets from last time
**Scope:**
- When a workout starts, each set's weight and reps are **prefilled** from the same set number of the last finished session with that exercise.
  - The data already exists: P15.3 shows it as a muted hint.
  - There's no previous session for a set? Reps fall back to the routine's rep target, and weight stays empty.
  - Timed sets prefill seconds the same way.
- Prefilled values look different from typed ones (muted until touched or confirmed), so the athlete never logs a number they didn't do by accident.
- **Decide:** prefill on start versus "tap the hint to copy it". Prefill is recommended, as one tap-to-confirm per set.
- Load cues stay in coach notes (agreed). There's no target-load field to prefill from.
- No DB change.
#### Acceptance Criteria
- [x] Starting a routine the athlete did before shows last time's weight and reps in each set, and confirming a set logs them unchanged.
- [x] A first-time exercise prefills reps from the routine's target, and the weight stays empty.
- [x] Resumed and offline-queued workouts keep what the athlete actually entered.

**Implementation notes (2026-12-10):**
- **Decision:** prefill, as recommended, with muted values until typed over or confirmed (one tap per set), rather than tap-the-hint-to-copy (ADR 40).
- **One mechanism, not a start-time copy:** every new set (start, add set, exercise added mid-workout) carries a device-only `prefilled` flag. `prefillFromHistory` (domain, `PreviousPerformance.ts`) fills only flagged, not-done sets from the same set number of the last finished session: weight, plus reps, or seconds for a timed exercise. A previous set of the other kind gives only its weight. The workout page runs it through `workoutSessionStore.applyPrefill` whenever history (cached + offline queue) or the exercise count changes. So a late history fetch, a resumed workout and an added exercise all fill in, and it returns the same array when nothing changes.
- **Never overwrites the athlete:** `updateSetIn` and confirming a set (`toggleSetLoggedIn`) clear the flag. Un-ticking doesn't bring it back. Finished and queued workouts aren't touched (only the active one). `normalizeSetForSave` strips the flag, so it is never saved.
- `getPreviousExerciseSets` moved into the domain (`previousExerciseSets`). The presentation util re-exports it for the "Prev" hint.
- **UI:** a suggested set's inputs show in gray (`data-suggested`, with a tooltip) and turn white when focused, typed in or logged.
- No DB change, so no integration flow. Unit and page tests cover the late fetch, typed values surviving, and confirm-unchanged.
