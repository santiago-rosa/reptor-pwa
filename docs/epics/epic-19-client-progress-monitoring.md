# Epic 19 — Client Progress & Workout Monitoring

MVP 2, Phase 4 · Status: **In Progress** (P19.1 mostly done early in P17.3) · [Roadmap](../roadmap.md) · [Architecture](../architecture.md)

## Epic Goal
Trainers inspect a client's progress charts, full workout history with set-level detail, and adherence at a glance.

## Definition of Done
- Every story's acceptance criteria are checked below.
- Trainer views are read-only over client sessions (RLS already allows trainers to read sessions, not write them).
- Data-shaping stays store-decoupled (`sessions: WorkoutSession[]` in), so athlete and trainer views share one code path.

## Stories
- [ ] **P19.1 — Shared Progress View in the Client Hub** (mostly done: verify & polish)
- [x] **P19.2 — Client Workout History & Session Detail Inspection**
- [x] **P19.3 — Client Adherence & Activity Summary**

---

### P19.1 — Shared Progress View in the Client Hub
**Status**: 🟡 MOSTLY DONE. The main work shipped in P17.3, so only verifying and polishing remain.
**Goal**: Reuse the athlete Progress UI (MVP 1 Epic 9) in the trainer's client hub → Progress tab.

#### Already in place (don't recreate)
- `recharts`, `components/ProgressChart.tsx` (`data: ExerciseProgressPoint[]` + `metric` props).
- `utils/exerciseProgress.ts` (`getLoggedExercises`, `getExerciseProgressData`), taking `sessions: WorkoutSession[]`.
- `components/ExerciseProgressView.tsx` (extracted in P17.3), used by `ProgressPage.tsx` (merged with the offline queue via `mergeSessionsWithQueue`) and by `TrainerClientDetailPage.tsx` (client sessions from `clientDetailStore`).

#### Remaining scope
- Check the Progress tab with a real client account on desktop and mobile widths, and polish layout on the wide workspace if needed.

#### Acceptance Criteria
- [x] Clients can track exercise Max Weight & Total Volume over time at `/progress` (done in MVP 1 Epic 9).
- [ ] Trainers can inspect the same interactive charts for each client inside `/trainer/clients/:clientId` (wired in P17.3, not yet confirmed manually).

---

### P19.2 — Client Workout History & Session Detail Inspection
**Status**: ✅ Done (2026-12-05)
**Goal**: Trainers browse a client's completed sessions and inspect every logged set, weight, reps and RPE.

#### Scope
- The History tab already lists the client's finished sessions (P17.3) via `GetWorkoutHistory` with `targetUserId`. Make the cards clickable (`SessionSummaryCard` `onClick`).
- Add `/trainer/clients/:clientId/history/:sessionId`, using `GetWorkoutSession` with `targetUserId = clientId` and reusing the `SessionDetailPage` presentation in a read-only review mode.

#### Acceptance Criteria
- [x] Trainer sees the client's completed sessions sorted newest-first.
- [x] Trainer can open any session to inspect sets, weights, reps, RPE, duration, and total volume.

#### Implementation notes
- **Route:** `/trainer/clients/:clientId/history/:sessionId` → `pages/trainer/TrainerSessionDetailPage.tsx` (inside `TrainerLayout`, `max-w-3xl` column). Session cards in the History tab and in Overview's "Recent sessions" link there (`clientSessionPath`). "Back" returns to `?tab=history` (`clientHistoryPath`).
- **One presentation:** the athlete page's body was extracted into `components/SessionDetailView.tsx` (header, Duration/Total Sets/Volume, per-exercise set table with weight, reps, RPE, Done/Skipped). `SessionDetailPage` passes its pending-sync badge and "Save as routine" as slots; the trainer page passes a "Logged by <name> · read-only" badge and no actions (ADR 4).
- **Data:** `GetWorkoutSession.execute(id, targetUserId?)`. `clientDetailStore.fetchSession(clientId, sessionId)` serves the session from the loaded history (no request) and otherwise fetches it with `targetUserId` (deep link/refresh). It doesn't change the store, and never serves another client's session. No DB change: RLS already allows the read (ADR 15), so an archived coach gets "Workout not available" for sessions logged after the unlink.
- **Tests:** use case (`targetUserId` passed through), store (cache hit, deep-link fetch, no cross-client cache), `TrainerSessionDetailPage` (breakdown with RPE/duration/volume, nothing editable, back link, not available, error, before the roster loads), card clicks from History and Overview, and the athlete page's existing tests unchanged. Integration (`clientMonitoring.int.test.ts`): a coach opens the client's session with every set, a stranger gets nothing, and an archived coach opens pre-unlink sessions only.

---

### P19.3 — Client Adherence & Activity Summary
**Status**: ✅ Done (2026-12-05)
**Goal**: Show consistency metrics so trainers can spot active and inactive clients quickly.

#### Scope
- Some of this already exists: `get_trainer_client_stats()` (P17.1) feeds `ClientCard` with last workout, 7-day workouts and plan count, and the Overview tab (P17.3) shows 7/30-day counts. The remaining gaps are:
  - weekly total volume;
  - relative last-workout labels (`"Today"`, `"2 days ago"`, `"No workouts yet"`), wherever they're missing;
  - showing the same metrics consistently on `ClientCard` and on the Overview tab.

#### Acceptance Criteria
- [x] Trainer sees each client's last workout date and weekly session count at a glance.

#### Implementation notes
- **What was already there:** relative "Today / Yesterday / N days ago / No workouts yet" labels (`formatLastWorkout`) on both the roster card and the client header, plus 7-day counts. The gaps were weekly volume, a "1 workouts" plural bug on the card, and two different definitions (the DB dated workouts by finish time, the client page by start time).
- **DB (first migration through the CI pipeline):** `20261205163515_p19_3_client_stats_volume` drops and recreates `get_trainer_client_stats()` (the return type changes) with `volume_last_7_days` (Σ weight × reps, completed sets only). One shared rule: a workout is a finished session dated by its **start**. Plans exclude templates. Still SECURITY INVOKER with the same grants (authenticated + service_role, not anon). Expand-only: the app in production ignores the new column. Rollback: `supabase/rollbacks/p19_3_rollback.sql` (verified locally).
- **pgTAP `06_client_stats_test.sql` (13 checks):** active clients only, the date and 7-day window rules, volume over completed sets only, templates not counted, the co-coach sees the same numbers, an unlinked client drops out, non-coach/anon refused, grants narrow after the recreate. It fails against the old function (verified by applying the rollback locally).
- **App:** `ClientActivityStats.volumeLast7Days` (numeric mapped with `Number`, `0` for older rows). Shared formatters `formatWorkoutCount` and `formatVolume` (`clientRoster.ts`), and `volumeSince` (`clientDetail.ts`, same rule as the SQL). The roster card has a 2×2 grid: Last workout, Last 7 days, Volume (7 days), Plans. The Overview has Last 7 days, Volume (7 days), Last 30 days, Plans, Routines (5 columns on desktop).
- **Tests:** formatters and `volumeSince`, repository mapping (string numeric, missing column), card and Overview values, and an integration flow where the roster stats match what the client logged (a week-old workout is excluded).
