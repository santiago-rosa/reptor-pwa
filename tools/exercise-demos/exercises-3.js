// Batch 3 (P26.3, 2026-12-23): ten logged exercises that had no demo. Same format as exercises.js;
// appended to window.EXERCISES. Each one passes `node render.mjs check` (no jumps, nothing through
// the floor, a bench or the body, rigid levers, hands and feet on what they hold, balance) before review.
{ // block scope: these helpers stay out of the page's globals
const P = window.PROPS;
const { sym, fkPair, STAND, UP, BAR_ON_BACK, FLAT } = window.DEMO;
const LEG_SEAT = { root: { p: [0, 0.6, 0], r: [-10, 0, 0] }, ...sym('arm', [0.27, 0.55, 0.15], [1, -0.5, -0.3]) };
// Bulgarian split squat (batch 1): front foot planted, rear instep on the bench behind.
const SPLIT = (y, z, r, pole) => ({ root: { p: [0, y, z], r: [r, 0, 0] }, spine: [2, 0, 0],
  legL: { ik: [0.13, 0.075, 0.38], pole: [0.15, 0, 1] }, legR: { ik: [-0.13, 0.48, -0.56], pole, footPitch: 162 } });
// Calf raise on a block (batch 1's Smith calf raise): the foot pivots on the ball, 0.12 m ahead of the ankle.
const CALF_DOWN = { ik: [0.13, 0.121, -0.015], pole: [0.25, 0, 1], footPitch: -15 };
const CALF_UP = { ik: [0.13, 0.215, 0.076], pole: [0.25, 0, 1], footPitch: 40 };
const mirror = (l) => ({ ...l, ik: [-l.ik[0], l.ik[1], l.ik[2]], pole: [-l.pole[0], l.pole[1], l.pole[2]] });
const PAD_GRIP = sym('arm', [0.25, 0.5, 0.14], [1, -1, 0], { space: 'chest' }); // hands on the front of the shoulder pads
const HIP_THRUST = (y, z, r, neck) => ({ root: { p: [0, y, z], r: [r, 0, 0] }, neck: [neck],
  ...sym('leg', [0.2, 0.075, 0.48], [0.2, 1, 0.6]), ...sym('arm', [0.4, -0.03, 0.17], [1, 0.3, 0.6], { space: 'root' }) });
const ADD_SEAT = { root: { p: [0, 0.6, 0.02], r: [-4, 0, 0] }, ...sym('arm', [0.27, 0.56, 0.2], [1, -0.5, -0.3]) };

window.EXERCISES.push(
  // ---------- Legs ----------
  // Upper back on the pad: the body turns about the shoulders' contact point, and so does the lever.
  { id: 'machine-hip-thrust', name: 'Machine Hip Thrust', es: 'Hip thrust en máquina', view: [45, 20], pivot: [0.545, -0.495], tempo: [1.0, 0.4, 1.1, 0.3],
    props: [P.hipThrustMachine()],
    keys: [HIP_THRUST(0.2, -0.12, -47.4, 25), HIP_THRUST(0.55, -0.005, -90, 40)] },
  { id: 'barbell-bulgarian-split-squat', name: 'Barbell Bulgarian Split Squat', es: 'Sentadilla búlgara con barra', view: [58, 10], tempo: [1.2, 0.2, 1.0, 0.4],
    props: [P.flatBench({ z0: -1.0, z1: -0.42 }), { type: 'barbell', attach: 'back' }],
    keys: [
      { ...SPLIT(0.92, 0.12, 6, [0, -1, 0.1]), ...BAR_ON_BACK },
      { ...SPLIT(0.56, 0.05, 14, [-0.1, -1, 0.3]), ...BAR_ON_BACK },
    ] },
  // On one leg the pelvis sits over the standing foot; at the bottom the arms and trunk reach forward to
  // balance the free leg held out in front.
  { id: 'pistol-squat', name: 'Pistol Squat (Single-Leg Squat)', es: 'Sentadilla pistol a una pierna', view: [60, 16], support: 'legL', tempo: [1.4, 0.2, 1.2, 0.5],
    keys: [
      { root: { p: [0.07, UP - 0.005, 0] }, legL: { ik: [0.1, 0.075, 0.02], pole: [0.15, 0, 1] }, legR: { fk: [42, 0, 0, 6] }, ...fkPair('arm', [70, 5, 0, 5]) },
      { root: { p: [0.07, 0.47, -0.1], r: [30, 0, 0] }, spine: [12, 0, 0], neck: [-12], legL: { ik: [0.1, 0.075, 0.02], pole: [0.15, 0, 1] }, legR: { fk: [112, 0, 0, 2] }, ...fkPair('arm', [118, 5, 0, 5]) },
    ] },
  { id: 'single-leg-seated-leg-curl', name: 'Single-Leg Seated Leg Curl', es: 'Curl femoral sentado a una pierna', view: [60, 12], tempo: [0.9, 0.3, 1.2, 0.4],
    props: [P.legMachine({ roller: 'shinBackL', thighPad: true, rollerX: 0.1, rollerLen: 0.24 })],
    keys: [
      { ...LEG_SEAT, legL: { fk: [100, 4, 0, 8] }, legR: { ik: [-0.14, 0.075, 0.5], pole: [-0.2, 0.3, 1] } },
      { ...LEG_SEAT, legL: { fk: [100, 4, 0, 105] }, legR: { ik: [-0.14, 0.075, 0.5], pole: [-0.2, 0.3, 1] } },
    ] },
  // The thighs swing about the hips in a horizontal arc (flexion first, then abduction about the thigh).
  { id: 'hip-adduction', name: 'Seated Hip Adduction Machine', es: 'Aductores en máquina sentado', view: [15, 28], tempo: [0.9, 0.3, 1.2, 0.4],
    props: [P.adduction()],
    keys: [
      { ...ADD_SEAT, ...fkPair('leg', [88, 38, 0, 92]) },
      { ...ADD_SEAT, ...fkPair('leg', [88, 5, 0, 92]) },
    ] },
  { id: 'standing-calf-machine', name: 'Standing Calf Raise Machine', es: 'Elevación de talones de pie en máquina', view: [50, 4], fit: 'doll', support: 'feet', tempo: [0.8, 0.5, 1.0, 0.4],
    props: [P.standingCalf()],
    keys: [
      { root: { p: [0, 1.026, 0.03] }, spine: [2, 0, 0], ...PAD_GRIP, legL: CALF_DOWN, legR: mirror(CALF_DOWN) },
      { root: { p: [0, 1.12, 0.03] }, spine: [2, 0, 0], ...PAD_GRIP, legL: CALF_UP, legR: mirror(CALF_UP) },
    ] },

  // ---------- Push ----------
  { id: 'cable-fly-bench', name: 'Flat Bench Cable Fly', es: 'Aperturas en banco plano con poleas', view: [55, 24], tempo: [1.2, 0.2, 1.0, 0.3],
    props: [P.flatBench(), P.cable({ x: 0.95, z: -0.48, y: 0.15, to: 'gripL' }), P.cable({ x: -0.95, z: -0.48, y: 0.15, to: 'gripR' }), P.handle('gripL'), P.handle('gripR')],
    keys: [
      { ...FLAT, ...fkPair('arm', [90, 0, 0, 15]) },
      { ...FLAT, ...fkPair('arm', [10, 80, 0, 25]) },
    ] },

  // ---------- Shoulders ----------
  // Side-on to a low pulley on the right: the left hand starts behind the back and raises out to the side;
  // the right hand steadies on the tower. Seen from behind, so the cable behind the back shows.
  { id: 'cable-lateral-raise-behind', name: 'Cable Lateral Raise (Behind the Back)', es: 'Elevación lateral en polea por detrás', view: [155, 12], support: 'feet', tempo: [1.0, 0.3, 1.3, 0.3],
    props: [P.cable({ x: -0.5, z: -0.25, y: 0.12, to: 'gripL', behind: true }), P.handle('gripL')],
    keys: [
      { root: { p: [0, UP, 0], r: [0, 0, 3] }, ...STAND(0.14, 8), armL: { fk: [-30, -28, 0, 14] }, armR: { ik: [-0.45, 1.12, -0.28], pole: [-1, -1, 0] } },
      { root: { p: [0, UP, 0], r: [0, 0, 3] }, ...STAND(0.14, 8), armL: { fk: [4, 82, 0, 14] }, armR: { ik: [-0.45, 1.12, -0.28], pole: [-1, -1, 0] } },
    ] },

  // ---------- Pull ----------
  // Pull up toward the left hand: the right arm straightens along the bar as the body shifts left.
  { id: 'archer-pull-up', name: 'Archer Pull-Up', es: 'Dominada arquero', view: [12, 8], fixedHands: true, tempo: [1.2, 0.3, 1.3, 0.4],
    props: [P.pullupBar({ y: 2.3 })],
    keys: [
      { root: { p: [0, 1.275, -0.04], r: [-3, 0, 0] }, armL: { ik: [0.5, 2.3, 0], pole: [1, -1, 0.2] }, armR: { ik: [-0.5, 2.3, 0], pole: [-1, -1, 0.2] }, ...fkPair('leg', [8, 3, 0, 30], { ankle: -20 }) },
      { root: { p: [0.25, 1.68, -0.06], r: [-5, 0, -4] }, armL: { ik: [0.5, 2.3, 0], pole: [1, -1, 0.2] }, armR: { ik: [-0.5, 2.3, 0], pole: [-1, -1, 0.2] }, ...fkPair('leg', [8, 3, 0, 30], { ankle: -20 }) },
    ] },
  // A band looped over the bar and under the knees, kept in front of the body.
  { id: 'band-assisted-pull-up', name: 'Band-Assisted Pull-Up', es: 'Dominada asistida con banda', view: [60, 8], fixedHands: true, tempo: [1.1, 0.3, 1.2, 0.3],
    props: [P.pullupBar({ y: 2.3 }),
      { type: 'link', from: [0.07, 2.3, 0.01], to: 'knees', toOffset: [0.12, -0.02, 0.06], r: 0.011, c: 'plate' },
      { type: 'link', from: [-0.07, 2.3, 0.01], to: 'knees', toOffset: [-0.12, -0.02, 0.06], r: 0.011, c: 'plate' },
      { type: 'cyl', r: 0.012, len: 0.26, follow: 'knees', offset: [0, -0.02, 0.06], rot: [0, 0, 90], c: 'plate' }],
    keys: [
      { root: { p: [0, 1.22, -0.08], r: [-5, 0, 0] }, ...sym('arm', [0.38, 2.3, 0], [1, -1, 0.2]), ...fkPair('leg', [40, 3, 0, 95], { ankle: -20 }) },
      { root: { p: [0, 1.62, -0.1], r: [-8, 0, 0] }, ...sym('arm', [0.38, 2.3, 0], [1, -1, 0.2]), ...fkPair('leg', [40, 3, 0, 95], { ankle: -20 }) },
    ] },
);
}
