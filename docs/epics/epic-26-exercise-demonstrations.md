# Epic 26 — Exercise Demonstrations (GIFs)

MVP 3 · Status: **Not Started** · [Roadmap](../roadmap.md)

## Epic Goal
Users can see how an exercise is performed: a short looping demonstration in the picker and during the session.

## Definition of Done
- Every story's acceptance criteria are checked below.
- Media is served efficiently (CDN, lazy-loaded, small formats) and doesn't break offline logging.

## Stories
- [ ] **P26.1 — Research and decide: sourcing, generation and storage**
- [ ] **P26.2 — Show demonstrations in the picker and the session**

---

### P26.1 — Research and decide
**Scope:** compare licensed libraries vs. generating our own (and the licence and cost implications) for ~826 exercises. Storage and delivery: Supabase Storage + CDN vs. a dedicated media host; formats (animated WebP/MP4 over GIF for size); a naming scheme tied to exercise ids; custom exercises (Epic 23) without media. Record the decision as an ADR.
#### Acceptance Criteria
- [ ] A written decision (source, format, storage, cost) with a proof of concept for a handful of exercises.

### P26.2 — Show demonstrations in the picker and the session
**Scope:** a thumbnail and tap-to-play demo in the exercise picker and in `SessionExerciseCard`, lazy-loaded, with a graceful fallback when missing or offline.
#### Acceptance Criteria
- [ ] The user can watch the demo for an exercise from the picker and mid-session; missing media doesn't break anything.
