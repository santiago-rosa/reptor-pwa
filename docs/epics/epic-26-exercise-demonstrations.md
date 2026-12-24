# Epic 26 — Exercise Demonstrations (GIFs)

MVP 3 · Status: **In progress** (2/3): P26.1 done 2026-12-20, P26.2 done 2026-12-22, P26.3 (the rest of the catalog) open · [Roadmap](../roadmap.md)

## Epic Goal
Users can see how an exercise is performed: a short looping demonstration in the picker and during the session.

## Definition of Done
- Every story's acceptance criteria are checked below.
- Media is served efficiently (CDN, lazy-loaded, small formats) and doesn't break offline logging.

## Stories
- [x] **P26.1 — Research and decide: sourcing, generation and storage**
- [x] **P26.2 — Show demonstrations in the picker and the session**
- [ ] **P26.3 — Demos for the rest of the catalog** (97 of 826 catalog exercises have one, after batch 3)

---

### P26.1 — Research and decide
**Scope:** compare licensed libraries vs. generating our own (and the licence and cost implications) for ~826 exercises. Storage and delivery: Supabase Storage + CDN vs. a dedicated media host; formats (animated WebP/MP4 over GIF for size); a naming scheme tied to exercise ids; custom exercises (Epic 23) without media. Record the decision as an ADR.
#### Acceptance Criteria
- [x] A written decision (source, format, storage, cost) with a proof of concept for a handful of exercises. ADR 56; 49 demos live on `media.reptor.app`.

### P26.2 — Show demonstrations in the picker and the session
**Scope:** a thumbnail and tap-to-play demo in the exercise picker and in `SessionExerciseCard`, lazy-loaded, with a graceful fallback when missing or offline.
#### Acceptance Criteria
- [x] The user can watch the demo for an exercise from the picker and mid-session; missing media doesn't break anything.

**Implementation notes (2026-12-22):**
- `ExerciseDemoButton` (`components/ExerciseDemo.tsx`): a small play button that renders nothing for exercises without a demo. It sits before the checkbox in each picker row (and in already-added rows) and next to the sets count on the workout card. Tapping it doesn't select the row. It opens a sheet, portalled to `<body>`, with the looping WebP on the demos' dark backdrop, a spinner until it loads, and a message instead of a broken image if the file fails ("You're offline…" or "couldn't load"). Escape closes it, and focus starts on Close.
- **A play button instead of a thumbnail:** the picker lists all 826 exercises, so thumbnails would mean up to 80 animated images of ~70 KB each, looping in a scrolling list on mobile data. Nothing downloads until the user taps.
- `utils/exerciseDemo.ts` builds `https://media.reptor.app/demos/<version>/<demo>.webp` from `utils/exerciseDemoMap.ts`. That file is **generated** by `npm run map` in `tools/exercise-demos` (from `catalog-map.js`). The version comes from the new `version.js`, which `upload.mjs` also reads, so the app and the upload can't disagree. A unit test checks that every mapped id is in `seed.sql`.
- **Plain `<img>`, no `crossOrigin`:** R2's CORS lists only reptor.app and localhost:5173, so a CORS request would fail on a phone testing over the LAN or on `vite preview`. The service worker caches the opaque responses instead (`CacheFirst`, cache `exercise-demos`, statuses 0 and 200, 120 entries, a year, purged on quota errors). A demo watched once plays offline afterwards. Nothing is precached.
- Tests: `ExerciseDemo.test.tsx` (picker and workout card: opens without selecting, closes, no button without a demo, failed load, offline, Escape) and `exerciseDemo.test.ts`.

### P26.3 — Demos for the rest of the catalog
**Scope:** render and publish demos for the catalog exercises that still have none, in batches with the existing pipeline (recipe → `npm run sheet` review → `npm run webp` → `npm run map` → `node upload.mjs --go` → commit the regenerated `exerciseDemoMap.ts`). New demos go into the current version folder as new files. Only a restyle of existing demos needs a new version. Variants share a demo only when they look the same to a learner (ADR 56).
**Order:** what people actually log first (re-check live usage, which was too thin to rank on 2026-12-19), then by movement family. New equipment goes into `props.js` as each batch needs it.
#### Acceptance Criteria
- [ ] Every catalog exercise that real users have logged has a demo, or a recorded reason it can't have one yet. *(After batch 3: all but the pendulum squat, V-squat and chain-resisted bench press, left out until their machines' motion is pinned down.)*
- [ ] Each batch is reviewed by the user before it's uploaded, and uploaded before the app change that maps it. *(Batch 3: done.)*
- [ ] Coverage is tracked here after each batch (exercises with a demo / catalog size). *(Batch 3: 97 / 826.)*

**Batch 3 (2026-12-23/24), published as `v2`:**
- **Live usage re-checked (aggregates only):** 51 catalog exercises have been logged and ~35 more are in routines. 13 logged ones had no demo.
- **A first 25-demo batch was thrown away** after the user's review: too many odd-looking demos. Most of it came from a renderer bug, not the poses: a field set in one key only (head tilt, lean) stayed frozen for half the loop and then snapped in one frame. `doll.js` now fills every left-out field with its default before blending, and refuses a limb posed with IK in one key and FK in the other.
- **Physics checks before review** (`node render.mjs check`, every demo must print ✓): joint jumps; through the floor (naming the part); joints inside benches; planted feet and fixed grips (`fixedHands`) reaching their target; rigid levers (`rigid: true`) keeping their length within 2 cm; cables and bands not through the body; elbows, hands, knees and feet not inside the torso; balance over the feet (`support`). `node render.mjs strip` shows 8 frames across the loop for the review, and `node fit.mjs` fits a lever's pivot to the path of its moving end. `pivot: [y, z]` moves the pelvis on an arc (around planted knees or a shoulder contact). See the tool's README.
- **Ten new demos**, the most-logged exercises with none: machine hip thrust, barbell Bulgarian split squat, pistol squat, single-leg seated leg curl, seated hip adduction, standing calf machine, flat-bench cable fly, cable lateral raise behind the back (seen from behind), archer pull-up and band-assisted pull-up.
- **The checks found 17 faults in v1's demos, all fixed in v2:** levers stretching (leg curl, leg extension, single-leg extension 15–19 cm on a pivot off the knee; chest press 30 cm; T-bar row 34 cm with its pivot on the wrong side, now on the floor behind the lifter); the ab wheel's knees 9 cm into the mat (now planted, with `pivot`); the push-up's toes and the glute bridge's shoulders through the floor; hands floating under the bar (pull-up, hanging leg raise); both pushdowns ending with the rope or bar inside the body; the goblet squat's and lat pulldown's snapping heads; out-of-reach targets (deadlift, RDL, Smith incline press).
- **Mapping only:** the six original catalog rows with generic names ("Bench Press", "Incline Bench Press", "Pull-Up", "Lat Pulldown", "Seated Cable Row", "Barbell Curl") use the existing demos. `map.mjs` now gives a demo to **every** row with a name: "Ab Wheel Rollout" exists twice, and the logged one had none.
- **v2:** demos are cached for a year under their URL, so the fixes can't overwrite v1. All 59 demos were uploaded to `reptor-media/demos/v2/` and the app's map points there; v1 stays for older installs. 59 demos cover **97 / 826** catalog exercises, 35–115 KB each.
- **Not possible yet (two key poses only):** devil press, box jump, broad jump, treadmill running, stationary bike. **Next batches:** the pendulum squat, V-squat and chain bench once their motion is pinned down, then the exercises in routines (face pull, Pallof press, trap bar deadlift, walking and side lunges, Nordic curl, tibialis raise, side and Copenhagen planks, dead bug, bird-dog, mountain climbers), ten at a time.

---

## Research notes (P26.1, 2026-12-10, parked before a decision)
- **Free datasets are out.** free-exercise-db's images have unknown provenance (maintainer: "usage would be at your own risk", yuhonas/free-exercise-db#2). Re-hosting clips cut from YouTube videos is copyright infringement and breaks YouTube's terms.
- **Paid, one-time, self-hostable:** MoveKit (697 3D MP4 clips, ~$159 complete or $2.99 per clip, gym-heavy) and RepDB (571 animated + 157 stills, $499, leans yoga/bodyweight, MP4 ~89 KB median). ExerciseDB.io sells GIFs only and allows them only "in conjunction with the exercise data". KinePacks has only 25 exercises so far.
- **Coverage:** an automated name match gives each library about 33% of our 819 exercises (~160 exact + ~110 close). Many of our entries are variants (grip, 1.5 reps, pin squat), so map **exercise → shared demo** (many-to-one) rather than one file per id. Expect ~60–75% coverage of the exercises people actually log after a manual mapping.
- **Gradual options:** YouTube embeds of a timestamped segment (free, allowed, needs network), buying clips one at a time for the most-logged exercises, or filming our own.
- **Storage:** a public Supabase Storage bucket on the CDN (~75 MB for ~800 MP4s), cached at runtime by the service worker and not precached. Both vendors forbid making the whole catalog bulk-downloadable, and our exercise ids are public, so confirm with the vendor before buying.

## Progress (P26.1, 2026-12-19): generate our own with one fixed doll
- **Direction:** we render our own demos instead of licensing. One 3D mannequin defined in code (`tools/exercise-demos/doll.js`). Each exercise is data: a start and end pose, props, a view angle and a tempo. A headless Chrome renders it with Three.js and encodes a GIF. Every demo shows the same doll by construction, which an AI image generator can't guarantee even with a reference picture.
- **Base model approved** by the user on 2026-12-19 (`tools/exercise-demos/reference/base-model.png`). Changing `DIM`/`COL` restyles every demo on the next render.
- **Proof of concept:** squat, bench press, dumbbell curl, Romanian deadlift and push-up. That took 33 s for all six, about 5 s per exercise. Each GIF is 250–400 KB at 360 px and 15 fps. Cost per GIF is $0; the work is writing the poses.
- **Batch 1 (2026-12-19): 24 demos** plus the base model, with an equipment kit in `props.js`: benches (flat, incline, upright), Smith machine, pull-up bar, cable tower + rope, lat pulldown, seated row, leg press, and the leg curl/extension machine. Rollers, sleds and cables follow the doll. All 25 render in 13 s (~0.5 s each, so ~5 min for 500), at 260–420 KB per GIF. Live usage was too thin to rank exercises (top one: 6 sessions), so the batch is chosen by movement family. About half of what's logged is machines or cables.
- **Decided (ADR 56):** animated WebP at quality 75, ~70 KB per demo, 5× smaller than GIF. Quality 60 left faint trails in the background, and lossless (383 KB) was bigger than GIF. The files are stored in Cloudflare R2 (`reptor-media/demos/v1/`, immutable, no egress fees), rendered locally after a review, and uploaded before the app change that uses them. The catalog → demo map (`catalog-map.js`, checked against the catalog by `npm run map`) covers **45 catalog exercises with 24 demos**.
- **Batch 2 (2026-12-19): 25 demos** in `exercises-2.js`. They cover single-leg and machine variants people log (single-leg extension, hack squat, machine chest press, lying leg curl), arms (hammer, alternating, barbell, incline and Bayesian curls; skullcrusher, dips, overhead and straight-bar triceps), pulls (chest-supported T-bar, single-arm dumbbell row, straight-arm pulldown) and core (hanging leg raise, ab wheel). The new machines are hack squat, chest press, dip bars, T-bar row and lying leg curl, plus a single dumbbell and adjustable bars. The user had reviewed batch 1: all good, and the calf raise was redone on a block with a doll close-up (`fit: 'doll'`). **Total: 49 demos covering 80 catalog exercises.**
- **Live (2026-12-20):** the user reviewed batch 2 (all good). R2 was enabled in the dashboard by the user (it asks for a card even within the free tier). Everything else was done with `wrangler` from a local OAuth login: the bucket `reptor-media`, CORS (GET/HEAD from `https://reptor.app` and `http://localhost:5173`), the custom domain `media.reptor.app` (TLS 1.2 minimum) and the upload of 49 demos to `demos/v1/`. Checked: 200 with `image/webp`, bytes identical to the local render, `cache-control: public, max-age=31536000, immutable`, CDN `HIT` on the second request, CORS only for reptor.app, and 404 for a missing demo.
- **Done in P26.2 (2026-12-22):** the demos show in the picker and the workout, served from `https://media.reptor.app/demos/v1/<demo>.webp` and cached by the service worker at runtime. They load as plain images, without the `crossOrigin` planned here; see the P26.2 notes.
