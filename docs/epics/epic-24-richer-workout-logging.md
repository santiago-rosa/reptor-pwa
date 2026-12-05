# Epic 24 — Richer Workout Logging

MVP 3 · Status: **Not Started** · [Roadmap](../roadmap.md) · [Architecture](../architecture.md#offline--sync)

## Epic Goal
Log workouts the way people actually train: set types, supersets, personal notes, how the session felt, and fixing mistakes after finishing.

## Definition of Done
- Every story's acceptance criteria are checked below.
- Each data change goes through the CI migration workflow (expand-only), with pgTAP/integration coverage.
- The offline queue, resume and sync keep working with the new fields, including sessions queued by an older app version.

## Stories
- [ ] **P24.1 — Set types (normal, warm-up, failure, drop set)**
- [ ] **P24.2 — Supersets**
- [ ] **P24.3 — Athlete comments per exercise during a session**
- [ ] **P24.4 — "How did you feel?" at the end of a session**
- [ ] **P24.5 — Edit a finished workout**

---

### P24.1 — Set types
**Scope:** a `set_type` on `session_sets` (default `normal`), chosen per set during the session and shown in history. **Decide:** warm-up sets are excluded from volume and progress maxima (recommended).
#### Acceptance Criteria
- [ ] The user marks sets as warm-up/failure/drop and sees them in history; warm-ups don't inflate volume.

### P24.2 — Supersets
**Scope:** group two or more exercises in a routine (and in an ad-hoc session) so they're performed alternately. Model: a group id plus order on `routine_exercises` and `session_exercises`. The session UI shows grouped exercises together and guides the alternation. Templates, clone-to-client and AI import carry the grouping.
#### Acceptance Criteria
- [ ] A routine with a superset starts a session that shows the grouped exercises together, and history keeps the grouping.

### P24.3 — Athlete comments per exercise during a session
**Scope:** a free-text note per exercise in the session (the athlete's own, distinct from P20.1 coach cues). Saved with the session, shown in history, visible to coaches.
#### Acceptance Criteria
- [ ] The athlete writes a note on an exercise mid-session and sees it later in history; their coach sees it too.

### P24.4 — "How did you feel?" at the end of a session
**Scope:** a 5-face emoji rating (optionally with a short note) when finishing. Stored on `workout_sessions`, shown in history and in the coach's session view (pairs with P20.2 feedback).
#### Acceptance Criteria
- [ ] Finishing a session offers the rating; it appears in history and to the coach.

### P24.5 — Edit a finished workout
**Scope:** edit sets (weight, reps, RPE, completed) and the title of a finished session from `/history/:id`. Owner-only (ADR 4). Consider showing coaches an "edited" marker after they reviewed it (P20.2), and conflicts with a still-queued offline copy.
#### Acceptance Criteria
- [ ] The athlete corrects a logged set after finishing; history, progress and coach views reflect it.
