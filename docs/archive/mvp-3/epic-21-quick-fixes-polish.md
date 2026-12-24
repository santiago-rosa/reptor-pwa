# Epic 21 — Quick Fixes & Polish

MVP 3 · Status: **Done (7/7, 2026-12-07)** · [Roadmap](../../roadmap.md) · [Architecture](../../architecture.md)

## Epic Goal
Remove the small frictions felt during every workout: a broken move, fiddly inputs, unreadable names, a weak search and missing context. These come from the user's own notes (2026-12-05).

## Definition of Done
- Every story's acceptance criteria are checked below.
- No database changes expected. If one turns up, it follows the CI migration workflow.
- Each fix has a regression test.

## Stories
- [x] **P21.1 — Fix: a second "Move to plan" does nothing**
- [x] **P21.2 — Tapping weight/reps selects the whole number**
- [x] **P21.3 — The selected RPE keeps its color in the set row**
- [x] **P21.4 — Long exercise names are readable**
- [x] **P21.5 — Flexible exercise search (keywords in any order)**
- [x] **P21.6 — "You don't have a coach yet" in the profile**
- [x] **P21.7 — Larger text option for workout input**

---

### P21.1 — Fix: a second "Move to plan" does nothing
**Status**: ✅ Done (2026-12-05)
**Cause (found 2026-12-05):** `AssignPlanModal` sets `isSubmitting = true` on a successful move and only calls `onClose()`. The component stays mounted (it renders `null` while closed), so the flag survives. On the next open, `handleSelectPlan`/`handleRemove` return early and nothing happens until a reload.

#### Acceptance Criteria
- [x] Moving several standalone routines into plans one after another works without reloading.
- [x] "Remove from plan" works repeatedly too, and an error from one attempt doesn't leak into the next open.

#### Implementation notes
- **Fix:** `AssignPlanModal` is now a thin wrapper that renders an inner `AssignPlanDialog` only while open, so its state (`isSubmitting`, `error`) starts fresh on every opening instead of surviving a successful move.
- **Same bug elsewhere, fixed too:** a scan of every modal found `SaveAsRoutineModal` with the same flaw. Its reset effect ran only when `session` changed, so on `/history/:id` a second "Save as routine" from the same workout did nothing. Same pattern now (inner `SaveAsRoutineDialog`, keyed by session, initial name from the session). This also removed that file's `set-state-in-effect` lint warning. The other modals reset correctly on open (`InviteClientModal` in its close handler; the rest in effects).
- **Tests:** two `AssignPlanModal` regressions (a second move without remounting; no error carried to the next opening) and one `SaveAsRoutineModal` regression (saving twice from the same workout). All three fail on the old code.

### P21.2 — Tapping weight/reps selects the whole number
**Status**: ✅ Done (2026-12-05)
**Scope:** the weight, reps (and similar numeric) inputs in `SessionSetRow` and the routine builders select their content on focus, so typing replaces it.
#### Acceptance Criteria
- [x] Tapping a filled weight or reps field and typing a number replaces the old value entirely, on mobile Safari and Chrome. *(Unit-tested in jsdom; real-device behaviour is confirmed in the user's manual check.)*

#### Implementation notes
- **`utils/selectOnFocus.ts`:** props to spread on an input. Focus selects the value, then selects again on the next animation frame, because desktop Chrome/Safari and iOS place the caret on the mouseup/touchend that follows a tap. Only the **first** mouseup after focus is cancelled, so later clicks place the caret normally. Blur resets the guard (e.g. after Tab).
- **Applied to** every numeric input: weight and reps in `SessionSetRow`, min/max reps in `SelectedExerciseRow` (all routine builders: athlete, trainer, templates). Sets and RPE use steppers/pickers, not text inputs.
- **Tests:** the helper (select + next-frame reselect, no reselect after blur, first-mouseup-only, blur resets) and wiring tests on both components, which fail when the spread is removed.

### P21.3 — The selected RPE keeps its color in the set row
**Status**: ✅ Done (2026-12-05)
**Scope:** `RpePickerModal` colors each RPE value; once picked, `SessionSetRow` shows a generic blue/green. Reuse the picker's per-value color (one shared helper) in the row, keeping the logged/unlogged distinction readable.
#### Acceptance Criteria
- [x] After choosing an RPE, the set row shows that value in the same color as in the picker.

#### Implementation notes
- **`utils/rpe.ts`:** `RPE_OPTIONS` moved out of `RpePickerModal` (which now imports it) plus `rpeBadgeColor(rpe)`, the one source of each value's color. A value the picker doesn't offer (e.g. 6.5 from an import) takes the color of the nearest option at or below it; values under 6 use the lightest color, over 10 the hardest. Moving the constants also cleared `RpePickerModal`'s fast-refresh lint warning.
- **`SessionSetRow`:** a chosen RPE uses `rpeBadgeColor` whether the set is logged or not. The logged state stays readable through the green row and the filled check button, as before. No RPE stays neutral (`—`).
- **Out of scope, left as is:** the read-only history table (`SessionDetailView`) still shows RPE in neutral blue. It could reuse the helper later.
- **Tests:** helper unit tests (every option, distinct colors, in-between values, clamping) and row regressions (colors at 10/8/6 unlogged, color kept when logged, neutral when empty). The row tests fail on the old code.

### P21.4 — Long exercise names are readable
**Status**: ✅ Done (2026-12-05)
**Scope:** names are cut with `truncate` in `SessionExerciseCard`, `SelectedExerciseRow`, `ExerciseListItem` and `RoutineCard` previews. Let names wrap (up to two lines in lists, fully in the session card), or reveal the full name on tap where space is tight.
#### Acceptance Criteria
- [x] The full name of a long exercise can be read in the session, the builders and the picker without layout breakage on a phone. *(Wrapping is unit-tested; the phone layout is confirmed in the user's manual check.)*

#### Implementation notes
- **Wrap, don't clip:** the longest catalog names are about 60 characters (two lines at phone width), so exercise names wrap in full instead of being cut. The live session card (`SessionExerciseCard`), the builder row (`SelectedExerciseRow`, shared by the athlete, trainer and template builders) and the picker (`ExerciseListItem`, EN and ES names) all swap `truncate` for `break-words`. A long word that can't break still can't push the layout wider. Header rows switched to `items-start`, so the count badge and remove button stay at the top beside a two-line name, and those side elements are `shrink-0`.
- **History too:** `SessionDetailView` (`/history/:id` and the trainer's client session view) had the same cut, so it wraps now as well.
- **Routine card preview:** the comma-separated preview of the first three exercises now runs to two lines (`line-clamp-2`) instead of one. It's a summary, and the full names show when you open the routine.
- **Left as is:** routine, plan and client names keep `truncate`. They're out of this story's scope.
- **Tests:** `longExerciseNames.test.tsx` renders all five components with a real 60-character catalog name and checks the full text is present and wraps rather than clips. All five fail on the old markup.

### P21.5 — Flexible exercise search (keywords in any order)
**Status**: ✅ Done (2026-12-07)
**Scope:** today the picker matches a substring of the EN/ES name. Match when every typed word appears in the name in any order (e.g. "press bench incline" → "Incline Bench Press"), ignoring case and accents. Rank exact and prefix matches first. Keep it a pure, tested utility.
#### Acceptance Criteria
- [x] Words typed in any order find the exercise, in English or Spanish names.
- [x] Exact or prefix matches are listed before looser ones.

#### Implementation notes
- **`utils/exerciseSearch.ts`** (pure): `normalizeSearchText` drops case and accents and turns punctuation into spaces (so "elevacion" finds "Elevación" and "pull up" finds "Pull-Up"). `searchByName(items, query, namesOf)` keeps an item when **every** typed word appears in **one** of its names, in any order. Words still match partly typed (as before), so "inclin" works. Ranking, best first: exact → name starts with the query → phrase at a word start → every word at a word start → words anywhere. An item ranks by its best name (EN or ES), and ties keep the original order.
- **Picker (`ExercisePickerPage`):** while searching, results show as **one ranked list** ("N results") instead of muscle groups. Otherwise a loose match in an earlier group would sit above the exact match in a later one. Clearing the search brings the groups back.
- **Progress search too:** `ExerciseProgressView` (athlete Progress and the trainer's client Progress tab) uses the same utility, so both searches behave alike.
- **Tests:** utility unit tests (normalizing, any order, ES/accents, same-name rule, partial words, ranking, empty query) plus picker and Progress regressions (any order, accents, exact first across groups, groups back after clearing). Every picker/Progress search regression fails on the old substring filter.

### P21.6 — "You don't have a coach yet" in the profile
**Status**: ✅ Done (2026-12-07)
**Scope:** `MyTrainersSection` renders nothing when there are no trainers. Show a short empty state explaining how coaching works (a coach sends an invite link).
#### Acceptance Criteria
- [x] An athlete with no coach sees the message in the profile menu; with a coach, the list shows as before.

#### Implementation notes
- **`MyTrainersSection`:** with no active trainers it shows "You don't have a coach yet" and a short explanation (ask your coach for an invite link, open it and accept, and they can plan your routines and follow your progress; disconnect at any time).
- **No false message:** `trainerConnectionsStore` isn't persisted and starts empty, so the message only appears once this section's fetch has finished with no trainers. While loading, offline (no fetch) or after a failed load, the section stays hidden, as before.
- Every account sees it, trainers included, since a trainer can have their own coach (MVP 2 principle 1).
- **Tests:** empty state after the fetch (fails on the old code), no flash while loading, hidden on a load error, hidden offline, coach list unchanged.

### P21.7 — Larger text option for workout input
**Status**: ✅ Done (2026-12-07)
**Scope:** a text-size setting (e.g. Normal / Large / Extra large), stored per device, that scales the session screen (set rows, names, inputs) for readability mid-workout. It must not break the layout at the largest size.
#### Acceptance Criteria
- [x] The user can pick a larger text size and the workout screen honors it after reloads.

#### Implementation notes
- **Text scales, the layout doesn't:** the workout screen sets a `--ts` multiplier (Normal 1, Large 1.15, Extra large 1.3), and the session card and set row use `ts-2xs` / `ts-xs` / `ts-sm` (index.css), which are `calc(<size> * var(--ts, 1))` with matching line heights. Elsewhere `--ts` defaults to 1, so nothing else changes. Zooming the whole screen was rejected: it shrinks the grid, and the weight inputs would drop to ~29px at 1.3× on a 360px phone.
- **Room for the numbers:** the set-row grid went from `32px/50px` to `28px/46px` for the set and RPE columns, the weight and reps inputs from `px-2` to `px-1`, and they lost the desktop spinner arrows (`.no-spinner`), which took ~15px even when hidden. Checked with headless-Chrome screenshots of the real CSS at 320px and 360px: "102,5", RPE "9.5", a 60-character name and the "Prev" hint fit at every size, and the header columns stay aligned. At 320px, "102,5" was already clipped at Normal before this story.
- **Choosing it:** an "Aa" button in the workout header opens Normal / Large / Extra large (radio items, each shown at its own size). It closes on choosing, Escape or a tap outside. That's a document listener: an overlay can't work, because the header's `backdrop-blur` traps fixed children.
- **Per device:** `displayPrefsStore` (Zustand persist → localStorage `reptor:display-prefs`, read synchronously so the screen opens at the right size with no flash). Unknown stored values fall back to Normal. Deliberately not cleared in `resetUserStores()` (ADR 24).
- **Tests:** store (default, saved, restored after reload, bad value), `textScaleStyle`, and page tests (opens Normal, pick Extra large from the header, kept after a simulated reload, set-row/name use `ts-*` + `no-spinner`, menu closes on Escape/outside tap).
