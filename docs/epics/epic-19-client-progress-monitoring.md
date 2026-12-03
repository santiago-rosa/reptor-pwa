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
- [ ] **P19.2 — Client Workout History & Session Detail Inspection**
- [ ] **P19.3 — Client Adherence & Activity Summary**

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
**Status**: 🔲 TODO
**Goal**: Trainers browse a client's completed sessions and inspect every logged set, weight, reps and RPE.

#### Scope
- The History tab already lists the client's finished sessions (P17.3) via `GetWorkoutHistory` with `targetUserId`. Make the cards clickable (`SessionSummaryCard` `onClick`).
- Add `/trainer/clients/:clientId/history/:sessionId`, using `GetWorkoutSession` with `targetUserId = clientId` and reusing the `SessionDetailPage` presentation in a read-only review mode.

#### Acceptance Criteria
- [ ] Trainer sees the client's completed sessions sorted newest-first.
- [ ] Trainer can open any session to inspect sets, weights, reps, RPE, duration, and total volume.

---

### P19.3 — Client Adherence & Activity Summary
**Status**: 🔲 TODO
**Goal**: Show consistency metrics so trainers can spot active and inactive clients quickly.

#### Scope
- Some of this already exists: `get_trainer_client_stats()` (P17.1) feeds `ClientCard` with last workout, 7-day workouts and plan count, and the Overview tab (P17.3) shows 7/30-day counts. The remaining gaps are:
  - weekly total volume;
  - relative last-workout labels (`"Today"`, `"2 days ago"`, `"No workouts yet"`), wherever they're missing;
  - showing the same metrics consistently on `ClientCard` and on the Overview tab.

#### Acceptance Criteria
- [ ] Trainer sees each client's last workout date and weekly session count at a glance.
