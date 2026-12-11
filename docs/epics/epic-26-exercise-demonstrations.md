# Epic 26 — Exercise Demonstrations (GIFs)

MVP 3 · Status: **Parked** (2026-12-11) · [Roadmap](../roadmap.md)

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

---

## Research notes (P26.1, 2026-12-10, parked before a decision)
- **Free datasets are out.** free-exercise-db's images have unknown provenance (maintainer: "usage would be at your own risk", yuhonas/free-exercise-db#2). Re-hosting clips cut from YouTube videos is copyright infringement and breaks YouTube's terms.
- **Paid, one-time, self-hostable:** MoveKit (697 3D MP4 clips, ~$159 complete or $2.99 per clip, gym-heavy) and RepDB (571 animated + 157 stills, $499, leans yoga/bodyweight, MP4 ~89 KB median). ExerciseDB.io sells GIFs only and allows them only "in conjunction with the exercise data". KinePacks has only 25 exercises so far.
- **Coverage:** an automated name match gives each library about 33% of our 819 exercises (~160 exact + ~110 close). Many of our entries are variants (grip, 1.5 reps, pin squat), so map **exercise → shared demo** (many-to-one) rather than one file per id. Expect ~60–75% coverage of the exercises people actually log after a manual mapping.
- **Gradual options:** YouTube embeds of a timestamped segment (free, allowed, needs network), buying clips one at a time for the most-logged exercises, or filming our own.
- **Storage:** a public Supabase Storage bucket on the CDN (~75 MB for ~800 MP4s), cached at runtime by the service worker and not precached. Both vendors forbid making the whole catalog bulk-downloadable, and our exercise ids are public, so confirm with the vendor before buying.
