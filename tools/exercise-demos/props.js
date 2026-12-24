// Gym equipment, assembled from the generic parts doll.js knows: 'box', 'cyl' (static, or
// `follow` an anchor), 'link' (a cable or lever between two points), 'barbell', 'latbar', 'dumbbells'.
// Anchors: gripL, gripR, grips, ankles, shinFront, shinBack, back, hips.
// Keep machines plain and in the same palette: the doll and the movement are the point.
{ // block scope: these helpers stay out of the page's globals
const X90 = [0, 0, 90]; // a cylinder lying along X
const pad = (size, pos, rot) => ({ type: 'box', size, pos, rot, c: 'pad' });
const frame = (size, pos, rot) => ({ type: 'box', size, pos, rot, c: 'frame' });
const post = (x, z, h, w = 0.07) => frame([w, h, w], [x, h / 2, z]);

window.PROPS = {
  // Flat bench along Z, head end at z0.
  flatBench: ({ z0 = -1.05, z1 = 0.2, top = 0.43 } = {}) => [
    pad([0.3, 0.07, z1 - z0], [0, top - 0.035, (z0 + z1) / 2]),
    post(0, z0 + 0.12, top - 0.07, 0.08), post(0, z1 - 0.12, top - 0.07, 0.08),
    frame([0.42, 0.04, 0.08], [0, 0.02, z0 + 0.12]), frame([0.42, 0.04, 0.08], [0, 0.02, z1 - 0.12]),
  ],
  // Seat from z=-0.05 to 0.3, back pad rising behind the hips at `angle` degrees above horizontal.
  inclineBench: (angle = 30) => {
    const a = (angle * Math.PI) / 180, dir = [Math.sin(a), -Math.cos(a)]; // (y, z) along the back pad
    const nrm = [Math.cos(a), Math.sin(a)]; // (y, z) out of the pad toward the doll
    const c = [0.55 + 0.45 * dir[0] - 0.155 * nrm[0], 0.45 * dir[1] - 0.155 * nrm[1]];
    return [
      pad([0.3, 0.07, 0.38], [0, 0.415, 0.12]),
      pad([0.3, 0.07, 0.95], [0, c[0], c[1]], [angle, 0, 0]),
      post(0, 0.12, 0.38, 0.08), frame([0.08, 0.08, 0.9], [0, 0.04, -0.3]),
      frame([0.07, c[0] - 0.05, 0.07], [0, (c[0] - 0.05) / 2, c[1] - 0.05]),
    ];
  },
  // Seat with an upright back pad (seated presses).
  uprightBench: () => [
    pad([0.32, 0.07, 0.4], [0, 0.415, 0.08]), pad([0.32, 0.75, 0.07], [0, 0.88, -0.2], [-6, 0, 0]),
    post(0, 0.05, 0.38, 0.08), frame([0.07, 0.6, 0.07], [0, 0.6, -0.26]), frame([0.42, 0.04, 0.5], [0, 0.02, -0.05]),
  ],
  // Smith machine: two guide rails the bar slides on.
  smith: ({ z = -0.1, h = 2.15 } = {}) => [
    { type: 'cyl', r: 0.02, len: h, pos: [0.6, h / 2, z] }, { type: 'cyl', r: 0.02, len: h, pos: [-0.6, h / 2, z] },
    post(0.82, z, h), post(-0.82, z, h), frame([1.72, 0.07, 0.07], [0, h, z]),
    frame([0.07, 0.05, 0.7], [0.82, 0.025, z]), frame([0.07, 0.05, 0.7], [-0.82, 0.025, z]),
  ],
  pullupBar: ({ y = 2.3, z = 0 } = {}) => [
    { type: 'cyl', r: 0.017, len: 1.5, pos: [0, y, z], rot: X90 },
    post(0.75, z, y + 0.05), post(-0.75, z, y + 0.05), frame([0.07, 0.05, 0.8], [0.75, 0.025, z]), frame([0.07, 0.05, 0.8], [-0.75, 0.025, z]),
  ],
  // A cable tower at (x, z) with its pulley at height y; the cable runs to `to` (an anchor).
  // `behind: true` puts the tower on the -Z side of the pulley (the doll faces away from it).
  cable: ({ x = 0, z = 0.6, y = 2.0, to = 'grips', toOffset, behind = false } = {}) => [
    frame([0.16, 2.2, 0.12], [x, 1.1, z + (behind ? -0.1 : 0.1)]),
    { type: 'cyl', r: 0.045, len: 0.03, pos: [x, y, z], rot: X90, c: 'metal' },
    { type: 'link', from: [x, y, z], to, toOffset },
  ],
  // Rope attachment: a knot above the hands and two strands to the grips.
  rope: (knot = 0.12) => { const k = Array.isArray(knot) ? knot : [0, knot, 0]; return [
    { type: 'link', from: 'grips', fromOffset: k, to: 'gripL', r: 0.012, c: 'pad' },
    { type: 'link', from: 'grips', fromOffset: k, to: 'gripR', r: 0.012, c: 'pad' },
  ]; },
  // Lat pulldown: seat, thigh pad, tower behind and a high pulley over the bar.
  pulldown: () => [
    pad([0.36, 0.08, 0.38], [0, 0.46, 0.05]), post(0, 0.08, 0.42, 0.08),
    { type: 'cyl', r: 0.055, len: 0.42, pos: [0, 0.71, 0.32], rot: X90, c: 'pad' },
    frame([0.16, 2.5, 0.14], [0, 1.25, -0.45]), frame([0.1, 0.1, 0.65], [0, 2.45, -0.15]),
    { type: 'cyl', r: 0.045, len: 0.03, pos: [0, 2.35, 0.12], rot: X90, c: 'metal' },
    { type: 'link', from: [0, 2.35, 0.12], to: 'grips' }, { type: 'latbar', len: 1.0 },
  ],
  // Seated cable row: low seat, foot plate, low pulley in front.
  row: () => [
    pad([0.34, 0.08, 0.5], [0, 0.41, 0.0]), frame([0.12, 0.08, 1.9], [0, 0.04, 0.3]), post(0, 0.0, 0.37, 0.08),
    frame([0.42, 0.34, 0.04], [0, 0.32, 0.78], [-15, 0, 0]),
    frame([0.18, 1.1, 0.14], [0, 0.55, 1.15]),
    { type: 'cyl', r: 0.045, len: 0.03, pos: [0, 0.5, 1.06], rot: X90, c: 'metal' },
    { type: 'link', from: [0, 0.5, 1.06], to: 'grips' },
    { type: 'box', size: [0.16, 0.03, 0.06], follow: 'grips', c: 'metal' }, // V-handle
  ],
  // 45-degree leg press: reclined seat, sled riding on rails, following the feet.
  legPress: () => [
    pad([0.4, 0.08, 0.45], [0, 0.38, 0.02], [-10, 0, 0]), pad([0.4, 0.08, 0.75], [0, 0.61, -0.36], [40, 0, 0]),
    frame([0.5, 0.3, 0.9], [0, 0.15, -0.2]),
    { type: 'cyl', r: 0.025, len: 1.6, pos: [0.36, 1.12, 0.71], rot: [45, 0, 0] }, { type: 'cyl', r: 0.025, len: 1.6, pos: [-0.36, 1.12, 0.71], rot: [45, 0, 0] },
    frame([0.08, 1.69, 0.08], [0.36, 0.845, 1.28]), frame([0.08, 1.69, 0.08], [-0.36, 0.845, 1.28]),
    { type: 'box', size: [0.7, 0.05, 0.55], follow: 'ankles', offset: [0, 0.11, 0.03], rot: [45, 0, 0], c: 'pad' },
  ],
  // Seated leg curl / extension: seat, back pad, a roller on the shins and its lever, pivoting on the
  // knee's axis (LEG_SEAT puts the knee at y 0.701, z 0.421), so the lever turns with the shin.
  legMachine: ({ roller = 'shinFront', thighPad = false, rollerX = 0, rollerLen = 0.44 } = {}) => [
    pad([0.42, 0.08, 0.48], [0, 0.46, 0.08]), pad([0.42, 0.75, 0.08], [0, 0.92, -0.18], [-10, 0, 0]),
    frame([0.5, 0.42, 0.5], [0, 0.21, 0.0]),
    { type: 'cyl', r: 0.055, len: rollerLen, follow: roller, rot: X90, c: 'pad' },
    { type: 'link', from: [0.3, 0.701, 0.421], to: roller, toOffset: [0.3 - rollerX, 0, 0], r: 0.022, c: 'frame', rigid: true },
    { type: 'cyl', r: 0.05, len: 0.1, pos: [0.3, 0.701, 0.421], rot: X90, c: 'frame' },
    ...(thighPad ? [{ type: 'cyl', r: 0.055, len: 0.44, pos: [0, 0.675, 0.33], rot: X90, c: 'pad' }, frame([0.06, 0.06, 0.3], [0.27, 0.675, 0.25])] : []),
  ],
  // Hack squat: the back pad and shoulder pads ride on rails with the doll (torso 35 degrees back).
  hackSquat: () => [
    { type: 'box', size: [0.45, 0.08, 0.9], follow: 'root', offset: [0, 0.154, -0.303], rot: [55, 0, 0], c: 'pad' },
    { type: 'cyl', r: 0.05, len: 0.22, follow: 'root', offset: [0.2, 0.53, -0.2], rot: [55, 0, 0], c: 'pad' },
    { type: 'cyl', r: 0.05, len: 0.22, follow: 'root', offset: [-0.2, 0.53, -0.2], rot: [55, 0, 0], c: 'pad' },
    { type: 'cyl', r: 0.03, len: 1.9, pos: [0.33, 0.95, -0.42], rot: [-35, 0, 0] }, { type: 'cyl', r: 0.03, len: 1.9, pos: [-0.33, 0.95, -0.42], rot: [-35, 0, 0] },
    frame([0.62, 0.05, 0.5], [0, 0.075, 0.28]), frame([0.8, 0.05, 1.6], [0, 0.025, -0.3]),
    frame([0.08, 1.7, 0.08], [0.33, 0.85, -0.95]), frame([0.08, 1.7, 0.08], [-0.33, 0.85, -0.95]),
  ],
  // Seated chest press: seat, reclined back pad, a lever and handle for each hand. Each lever hangs from
  // a pivot high above the middle of the handles' path (z 0.3), so the handle swings on its arc.
  chestPress: () => [
    pad([0.4, 0.08, 0.42], [0, 0.46, 0.05]), pad([0.42, 0.8, 0.08], [0, 0.95, -0.2], [-12, 0, 0]), frame([0.45, 0.42, 0.5], [0, 0.21, -0.02]),
    frame([0.08, 2.3, 0.1], [0.5, 1.15, 0.3]), frame([0.08, 2.3, 0.1], [-0.5, 1.15, 0.3]), frame([1.08, 0.08, 0.1], [0, 2.3, 0.3]),
    { type: 'link', from: [0.45, 2.25, 0.3], to: 'gripL', toOffset: [0.06, 0, 0], r: 0.025, c: 'frame', rigid: true },
    { type: 'link', from: [-0.45, 2.25, 0.3], to: 'gripR', toOffset: [-0.06, 0, 0], r: 0.025, c: 'frame', rigid: true },
    { type: 'cyl', r: 0.02, len: 0.16, follow: 'gripL' }, { type: 'cyl', r: 0.02, len: 0.16, follow: 'gripR' },
  ],
  dipBars: ({ y = 1.25 } = {}) => [
    { type: 'cyl', r: 0.02, len: 0.9, pos: [0.27, y, 0.1], rot: [90, 0, 0] }, { type: 'cyl', r: 0.02, len: 0.9, pos: [-0.27, y, 0.1], rot: [90, 0, 0] },
    ...[0.27, -0.27].flatMap((x) => [post(x, -0.3, y), post(x, 0.5, y)]), frame([0.7, 0.05, 0.07], [0, 0.025, -0.3]), frame([0.7, 0.05, 0.07], [0, 0.025, 0.5]),
  ],
  // Chest-supported T-bar row: an angled chest pad, a lever from a floor pivot behind the lifter running
  // forward between the feet, plates at the handle. The pivot is equidistant from both grips, so it stays rigid.
  tbarRow: () => [
    pad([0.36, 0.08, 0.6], [0, 1.075, 0.127], [-40, 0, 0]), frame([0.07, 0.95, 0.07], [0.2, 0.475, 0.2]), frame([0.07, 0.95, 0.07], [-0.2, 0.475, 0.2]), frame([0.6, 0.05, 0.6], [0, 0.025, 0.1]),
    { type: 'link', from: [0, 0.12, -0.656], to: 'grips', r: 0.025, c: 'metal', rigid: true }, frame([0.1, 0.1, 0.1], [0, 0.06, -0.656]),
    { type: 'cyl', r: 0.02, len: 0.34, follow: 'grips', rot: X90 },
    { type: 'cyl', r: 0.2, len: 0.05, follow: 'grips', offset: [0, -0.03, 0.18], rot: [90, 0, 0], c: 'plate' },
  ],
  // Lying leg curl: prone pad, a roller on the back of the ankles, its lever to the knee pivot.
  lyingLegCurl: () => [
    pad([0.36, 0.08, 1.3], [0, 0.4, 0.23]), frame([0.4, 0.36, 0.9], [0, 0.18, 0.3]),
    { type: 'cyl', r: 0.055, len: 0.44, follow: 'shinBack', rot: X90, c: 'pad' },
    { type: 'link', from: [0.3, 0.54, -0.49], to: 'shinBack', toOffset: [0.3, 0, 0], r: 0.022, c: 'frame', rigid: true },
    { type: 'cyl', r: 0.05, len: 0.1, pos: [0.3, 0.54, -0.49], rot: X90, c: 'frame' },
  ],
  // ---- Batch 3 (P26.3) ----
  // A cable handle (D-handle) in one hand.
  handle: (at) => ({ type: 'box', size: [0.1, 0.03, 0.03], follow: at, c: 'metal' }),
  // Standing calf machine: shoulder pads on a lever from the tower behind. The pivot sits level with
  // the middle of the pads' travel (`y`), so a 9 cm rise barely changes the lever's length.
  standingCalf: ({ y = 1.663 } = {}) => [
    frame([0.14, 2.2, 0.14], [0, 1.1, -0.8]), frame([0.5, 0.05, 0.8], [0, 0.025, -0.35]),
    { type: 'box', size: [0.5, 0.08, 0.14], pos: [0, 0.04, 0.14], c: 'metal' },
    { type: 'cyl', r: 0.05, len: 0.12, pos: [0, y, -0.75], rot: X90, c: 'frame' },
    { type: 'link', from: [0, y, -0.75], to: 'back', toOffset: [0, 0.07, 0], r: 0.03, c: 'frame', rigid: true },
    { type: 'box', size: [0.46, 0.05, 0.05], follow: 'back', offset: [0, 0.07, 0], c: 'frame' },
    { type: 'box', size: [0.12, 0.08, 0.22], follow: 'back', offset: [0.16, 0.07, 0.1], c: 'pad' },
    { type: 'box', size: [0.12, 0.08, 0.22], follow: 'back', offset: [-0.16, 0.07, 0.1], c: 'pad' },
  ],
  // Seated hip adduction on an upright seat: a pad inside each knee, on an arm that turns about a
  // vertical axis under the hip joint (x ±0.1, z 0), the same axis the thigh swings about.
  adduction: () => [
    pad([0.42, 0.08, 0.48], [0, 0.46, 0.1]), pad([0.42, 0.75, 0.08], [0, 0.93, -0.16], [-4, 0, 0]),
    frame([0.5, 0.42, 0.5], [0, 0.21, 0.02]),
    ...[['kneeL', 1], ['kneeR', -1]].flatMap(([k, s]) => [
      { type: 'cyl', r: 0.05, len: 0.22, follow: k, offset: [-s * 0.07, 0, 0], c: 'pad' },
      { type: 'cyl', r: 0.03, len: 0.16, pos: [s * 0.1, 0.42, 0], c: 'frame' },
      { type: 'link', from: [s * 0.1, 0.5, 0], to: k, toOffset: [0, -0.06, 0], r: 0.022, c: 'frame', rigid: true },
    ]),
  ],
  // Machine hip thrust: a back pad, and a hip pad on two levers pivoting where the hips' path is centred
  // (y 0.592, z -0.495: fitted with fit.mjs), so the levers stay rigid.
  hipThrustMachine: () => [
    pad([1.0, 0.07, 0.3], [0, 0.395, -0.62]), frame([0.9, 0.36, 0.2], [0, 0.18, -0.64]), frame([1.0, 0.05, 1.7], [0, 0.025, 0.1]),
    { type: 'box', size: [0.5, 0.08, 0.2], follow: 'hips', offset: [0, 0.07, 0], c: 'pad' },
    ...[1, -1].flatMap((s) => [
      frame([0.07, 0.592, 0.07], [s * 0.42, 0.296, -0.495]),
      { type: 'cyl', r: 0.045, len: 0.08, pos: [s * 0.42, 0.592, -0.495], rot: [0, 0, 90], c: 'frame' },
      { type: 'link', from: [s * 0.38, 0.592, -0.495], to: 'hips', toOffset: [s * 0.3, 0.07, 0], r: 0.025, c: 'frame', rigid: true },
    ]),
  ],
  mat: (z = 0.1, len = 1.6) => [{ type: 'box', size: [0.65, 0.02, len], pos: [0, 0.01, z], c: 'pad' }],
};
}
