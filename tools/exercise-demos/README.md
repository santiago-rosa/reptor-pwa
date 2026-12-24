# Exercise demos (Epic 26, ADR 56)

Renders exercise demonstration WebPs from **one fixed mannequin**, so every exercise shows the same doll.
Everything here is the recipe (text, in git); the rendered files are build output, uploaded to Cloudflare R2.
Not part of the app bundle: own `package.json`, run from this folder.

```bash
npm install
node render.mjs check   # physics checks for every demo (or `check id1,id2`): must print ✓ before review
node render.mjs strip id1,id2   # out/<id>-strip.png: 8 frames across the whole loop, for review
npm run sheet   # key poses (start, middle, end) as PNGs + out/sheet.png, for review
npm run webp    # out/<id>.webp for every exercise: what the app serves (360 px, 15 fps, quality 75, ~70 KB)
npm run gif     # out/<id>.gif, only for comparison (~330 KB)
npm run map     # out/demo-map.json + the app's src/presentation/utils/exerciseDemoMap.ts, checked against the catalog
npm run upload  # dry run of the R2 upload; `node upload.mjs --go` uploads (after `npx wrangler@4 login`)
node render.mjs webp back-squat,rdl   # only these ids
node render.mjs sheet leg-press && node pair.mjs leg-press   # full-size start/end check
```

Needs Google Chrome installed (`/Applications/Google Chrome.app`); the renderer drives it headless.

## Files
- `doll.js`: **the base model** (approved 2026-12-19) and the posing code. Proportions and colours live in `DIM` and `COL`.
  Changing them restyles every demo on the next render; do it on purpose, not per exercise.
  `reference/base-model.png|gif` is what it looks like.
- `props.js`: the equipment kit (benches, Smith machine, pull-up bar, cable tower and rope, lat pulldown, seated row, leg press, leg curl/extension machine).
- `exercises.js` (batch 1), `exercises-2.js` (batch 2) and `exercises-3.js` (batch 3, P26.3; later batches appended to `window.EXERCISES`, sharing batch 1's helpers via `window.DEMO`): one entry per demo: `keys` (start and end pose), `props`, `view` ([azimuth from the front, elevation]) and `tempo` ([down, hold, up, hold] seconds).
- `catalog-map.js`: which catalog exercises (exact names) each demo serves. Variants share a demo only when they look the same to a learner.
- `render.html` + `render.mjs`: headless render to frames, then animated WebP via `sharp` (or GIF via `gifenc`).
- `version.js`: the published version (`VERSION`), shared by `upload.mjs` and the app's generated map. Versions are immutable: a restyle bumps it; new demos go into the current one.
- `upload.mjs`: uploads `out/*.webp` to `reptor-media/demos/<VERSION>/`.

## Releasing demos
Batches of about 10 (P26.3: a 25-demo batch reviewed only at its start and end poses had too many odd ones).
1. Edit the recipe, then `node render.mjs check <ids>` until every line is ✓, then `node render.mjs strip <ids>`
   and look at every frame, not only the ends.
2. `npm run webp`, watch the loops, `npm run map`.
3. `node upload.mjs --go`, **then** commit the regenerated `src/presentation/utils/exerciseDemoMap.ts` and merge it (upload first, like a migration).

## What `check` catches (P26.3)
Sampled 30 times a second over the whole loop:
- **Jumps:** a joint moving much more in one step than in the steps around it (an elbow or knee flipping sides).
- **Through the floor**, naming the part (`legL lower`, `torso/head`…), and **joints inside a static box** (bench, seat).
- **Can't reach:** a planted foot, or a hand on something fixed (`fixedHands: true`: a bar), stopping short of its target.
  Hands holding a barbell or dumbbell aren't checked: the weight follows the hands.
- **Levers stretching:** a `link` with `rigid: true` must keep its length within 2 cm. Put the pivot where the moving end's
  path is centred (`node fit.mjs <id> <link index>` fits it), e.g. a leg-curl lever on the knee's axis.
- **Cables through the body:** a link that isn't rigid (cable, band) passing through the torso. Elbows, hands, knees
  and feet inside the torso too.
- **Balance** (`support: 'legL' | 'legR' | 'feet'`): the centre of mass stays over the planted foot or feet.

## Writing a pose
- Doll faces +Z, its left is +X, Y is up, metres. The pelvis is the root: `root: { p: [x, y, z], r: [pitch, yaw, roll] }` (pitch > 0 leans forward).
- `spine: [flex, twist, side]`, `neck: [flex, twist]` in degrees.
- Limbs (`armL/armR/legL/legR`), either:
  - `fk: [flex, abduction, rotation, elbow-or-knee]` in degrees, or
  - `ik: [x, y, z]` for the hand grip / ankle, with a `pole` (the direction the elbow or knee points) and optionally `space: 'chest'` to move with the torso.
    A leg with `ik` keeps its foot flat (`toeOut`, `footPitch` adjust it).
- Both keys are blended field by field. A field left out of one key gets its default (since P26.3; before, it froze
  for half the loop and then snapped). A limb must be posed the same way (ik or fk, same `space`) in both keys.
- `pivot: [y, z]`: the pelvis travels on an arc around that point instead of a straight line, as a body does when it
  turns about planted knees (ab-wheel rollout) or a shoulder contact (hip thrust).
- Props: machines from `PROPS` in `props.js`, plus `barbell` (`attach: 'hands' | 'back' | 'hips'`), `latbar`, `dumbbells` (`axis`: the handle's world direction).
  Generic parts: `box`/`cyl` (static at `pos`, or `follow` an anchor with an `offset`) and `link` (a cable or lever between two points or anchors).
  Anchors: `gripL`, `gripR`, `grips`, `ankles`, `shinFront`, `shinBack`, `back`, `hips`.
- Camera: barbell lifts look best at a three-quarter `view` (~55–60°); in a pure side view the near plate hides the body.
  For a small movement, `fit: 'doll'` frames the doll only (props may be cropped), as in the calf raise.
- `props.js` and `exercises.js` keep their helpers inside a `{ }` block: a top-level `const` would shadow the renderer's globals.
