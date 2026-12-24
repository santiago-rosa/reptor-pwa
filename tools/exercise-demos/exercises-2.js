// Batch 2 (2026-12-19): single-leg and machine variants people log, arms, core and the
// movements batch 1 left out. Same format as exercises.js; appended to window.EXERCISES.
{ // block scope: these helpers stay out of the page's globals
const P = window.PROPS;
const { sym, fkPair, STAND, SEATED, UP, FLAT, BENCH_POLE } = window.DEMO;
const LEG_SEAT = { root: { p: [0, 0.6, 0], r: [-10, 0, 0] }, ...sym('arm', [0.27, 0.55, 0.15], [1, -0.5, -0.3]) };
const INCLINE50 = { root: { p: [0, 0.55, 0], r: [-40, 0, 0] }, spine: [-3, 0, 0], neck: [10], ...sym('leg', [0.25, 0.075, 0.5], [0.3, 1, 1], { toeOut: 10 }) };
const CURL_DOWN = [0, 8, 0, 6], CURL_UP = [12, 8, 0, 140];

window.EXERCISES.push(
  // ---------- Legs ----------
  { id: 'single-leg-extension', name: 'Single-Leg Extension Machine', es: 'Extensión de cuádriceps a una pierna', view: [60, 12], tempo: [0.9, 0.3, 1.2, 0.4],
    props: [P.legMachine({ roller: 'shinFrontL', rollerX: 0.1, rollerLen: 0.24 })],
    keys: [
      { ...LEG_SEAT, legL: { fk: [100, 4, 0, 88] }, legR: { fk: [100, 4, 0, 88] } },
      { ...LEG_SEAT, legL: { fk: [100, 4, 0, 4] }, legR: { fk: [100, 4, 0, 88] } },
    ] },
  { id: 'hack-squat', name: 'Hack Squat Machine', es: 'Sentadilla hack en máquina', view: [80, 10], tempo: [1.2, 0.2, 1.0, 0.4],
    props: [P.hackSquat()],
    keys: [
      { root: { p: [0, 1.0, -0.15], r: [-35, 0, 0] }, neck: [15], ...sym('leg', [0.15, 0.175, 0.25], [0.25, 0.3, 1], { toeOut: 10 }), ...sym('arm', [0.28, 0.45, 0.12], [1, -1, 0], { space: 'chest' }) },
      { root: { p: [0, 0.59, 0.137], r: [-35, 0, 0] }, neck: [15], ...sym('leg', [0.15, 0.175, 0.25], [0.25, 0.3, 1], { toeOut: 10 }), ...sym('arm', [0.28, 0.45, 0.12], [1, -1, 0], { space: 'chest' }) },
    ] },
  { id: 'goblet-squat', name: 'Goblet Squat (Dumbbell)', es: 'Sentadilla goblet con mancuerna', view: [55, 10], tempo: [1.2, 0.2, 1.0, 0.4],
    props: [{ type: 'dumbbell', at: 'grips', axis: [0, 1, 0] }],
    keys: [
      { root: { p: [0, UP, 0] }, spine: [3, 0, 0], ...sym('arm', [0.07, 0.28, 0.21], [0.5, -1, 0.2], { space: 'chest' }), ...STAND(0.2, 20) },
      { root: { p: [0, 0.53, -0.13], r: [12, 0, 0] }, spine: [8, 0, 0], neck: [-15], ...sym('arm', [0.07, 0.28, 0.21], [0.5, -1, 0.2], { space: 'chest' }), ...STAND(0.2, 20) },
    ] },
  { id: 'static-split-squat', name: 'Static Split Squat (Dumbbells)', es: 'Sentadilla dividida estática con mancuernas', view: [80, 10], tempo: [1.2, 0.2, 1.0, 0.4],
    props: [{ type: 'dumbbells', axis: [0, 0, 1] }],
    keys: [
      { root: { p: [0, 0.88, -0.05], r: [3, 0, 0] }, ...fkPair('arm', [0, 6, 0, 5]),
        legL: { ik: [0.13, 0.075, 0.35], pole: [0.15, 0, 1] }, legR: { ik: [-0.13, 0.18, -0.5], pole: [0, -1, 0.2], footPitch: 45 } },
      { root: { p: [0, 0.55, -0.05], r: [5, 0, 0] }, ...fkPair('arm', [0, 6, 0, 5]),
        legL: { ik: [0.13, 0.075, 0.35], pole: [0.15, 0, 1] }, legR: { ik: [-0.13, 0.18, -0.5], pole: [0, -1, 0.2], footPitch: 45 } },
    ] },
  { id: 'lying-leg-curl', name: 'Lying Leg Curl Machine', es: 'Curl femoral tumbado en máquina', view: [70, 18], tempo: [0.9, 0.3, 1.2, 0.4],
    props: [P.lyingLegCurl()],
    keys: [
      { root: { p: [0, 0.54, 0], r: [90, 0, 0] }, neck: [-25], ...fkPair('leg', [0, 4, 0, 5]), ...sym('arm', [0.22, 0.42, 0.78], [1, 0.5, -0.2]) },
      { root: { p: [0, 0.54, 0], r: [90, 0, 0] }, neck: [-25], ...fkPair('leg', [0, 4, 0, 110]), ...sym('arm', [0.22, 0.42, 0.78], [1, 0.5, -0.2]) },
    ] },
  { id: 'glute-bridge', name: 'Barbell Glute Bridge (Floor)', es: 'Puente de glúteos con barra en el suelo', view: [50, 18], tempo: [1.0, 0.4, 1.1, 0.3],
    props: [P.mat(-0.1, 1.7), { type: 'barbell', attach: 'hips' }],
    keys: [
      { root: { p: [0, 0.145, 0], r: [-90, 0, 0] }, neck: [0], ...sym('leg', [0.15, 0.075, 0.42], [0.2, 1, 0.6]), ...sym('arm', [0.4, -0.03, 0.17], [1, 0.3, 0.6], { space: 'root' }) },
      { root: { p: [0, 0.4, -0.067], r: [-120, 0, 0] }, neck: [30], ...sym('leg', [0.15, 0.075, 0.42], [0.2, 1, 0.6]), ...sym('arm', [0.4, -0.03, 0.17], [1, 0.3, 0.6], { space: 'root' }) },
    ] },

  // ---------- Push ----------
  { id: 'neutral-db-bench-press', name: 'Neutral-Grip Dumbbell Bench Press', es: 'Press plano con mancuernas agarre neutro', view: [70, 26], tempo: [1.1, 0.25, 0.9, 0.35],
    props: [P.flatBench(), { type: 'dumbbells', axis: [0, 0, 1] }],
    keys: [
      { ...FLAT, ...sym('arm', [0.26, 1.1, -0.48], BENCH_POLE) },
      { ...FLAT, ...sym('arm', [0.33, 0.7, -0.4], [1, -0.8, 0.8]) },
    ] },
  { id: 'alt-db-bench-press', name: 'Alternating Dumbbell Bench Press', es: 'Press plano alterno con mancuernas', view: [70, 26], tempo: [1.0, 0.2, 1.0, 0.2],
    props: [P.flatBench(), { type: 'dumbbells', axis: [1, 0, 0] }],
    keys: [
      { ...FLAT, armL: { ik: [0.26, 1.1, -0.48], pole: BENCH_POLE }, armR: { ik: [-0.37, 0.7, -0.42], pole: [-1, -0.8, 0.3] } },
      { ...FLAT, armL: { ik: [0.37, 0.7, -0.42], pole: BENCH_POLE }, armR: { ik: [-0.26, 1.1, -0.48], pole: [-1, -0.8, 0.3] } },
    ] },
  { id: 'machine-chest-press', name: 'Seated Machine Chest Press', es: 'Press de pecho sentado en máquina', view: [55, 12], tempo: [0.9, 0.3, 1.2, 0.3],
    props: [P.chestPress()],
    keys: [
      { root: { p: [0, 0.56, 0], r: [-12, 0, 0] }, ...SEATED(), ...sym('arm', [0.3, 1.02, 0.1], [1, -0.5, -0.3]) },
      { root: { p: [0, 0.56, 0], r: [-12, 0, 0] }, ...SEATED(), ...sym('arm', [0.24, 1.02, 0.5], [1, -0.5, -0.3]) },
    ] },
  { id: 'db-fly', name: 'Flat Dumbbell Fly', es: 'Aperturas planas con mancuernas', view: [30, 35], tempo: [1.2, 0.2, 1.0, 0.3],
    props: [P.flatBench(), { type: 'dumbbells', axis: [0, 0, 1] }],
    keys: [
      { ...FLAT, ...fkPair('arm', [90, 0, 0, 15]) },
      { ...FLAT, ...fkPair('arm', [10, 80, 0, 25]) },
    ] },
  { id: 'dips', name: 'Parallel Bar Tricep Dips', es: 'Fondos en paralelas', view: [70, 10], fixedHands: true, tempo: [1.1, 0.2, 0.9, 0.4],
    props: [P.dipBars()],
    keys: [
      { root: { p: [0, 1.35, -0.03], r: [5, 0, 0] }, ...sym('arm', [0.27, 1.27, 0.05], [0.2, 0, -1]), ...fkPair('leg', [10, 3, 0, 70], { ankle: -20 }) },
      { root: { p: [0, 0.94, -0.1], r: [14, 0, 0] }, ...sym('arm', [0.27, 1.27, 0.05], [0.2, 0, -1]), ...fkPair('leg', [10, 3, 0, 70], { ankle: -20 }) },
    ] },
  { id: 'overhead-cable-triceps', name: 'Standing Overhead Cable Tricep Extension (Rope)', es: 'Extensión de tríceps sobre la cabeza en polea con cuerda', view: [80, 10], tempo: [0.9, 0.3, 1.1, 0.3],
    props: [P.cable({ z: -0.55, y: 1.0, behind: true, toOffset: [0, -0.04, -0.1] }), P.rope([0, -0.04, -0.1])],
    keys: [
      { root: { p: [0, 0.92, 0.02], r: [25, 0, 0] }, spine: [5, 0, 0], ...fkPair('arm', [170, 10, 0, 125]),
        legL: { ik: [0.13, 0.075, 0.32], pole: [0.2, 0, 1] }, legR: { ik: [-0.13, 0.075, -0.3], pole: [-0.2, 0, 1] } },
      { root: { p: [0, 0.92, 0.02], r: [25, 0, 0] }, spine: [5, 0, 0], ...fkPair('arm', [170, 10, 0, 8]),
        legL: { ik: [0.13, 0.075, 0.32], pole: [0.2, 0, 1] }, legR: { ik: [-0.13, 0.075, -0.3], pole: [-0.2, 0, 1] } },
    ] },
  { id: 'straight-bar-pushdown', name: 'Cable Tricep Pushdown (Straight Bar)', es: 'Extensión de tríceps en polea con barra recta', view: [70, 10], tempo: [0.8, 0.3, 1.1, 0.3],
    props: [P.cable({ z: 0.6, y: 2.0 }), { type: 'latbar', len: 0.6, ends: false }],
    keys: [
      { root: { p: [0, UP - 0.01, 0], r: [8, 0, 0] }, spine: [4, 0, 0], ...fkPair('arm', [-4, 6, 0, 105]), ...STAND(0.14, 8) },
      { root: { p: [0, UP - 0.01, 0], r: [8, 0, 0] }, spine: [4, 0, 0], ...fkPair('arm', [10, 4, 0, 8]), ...STAND(0.14, 8) },
    ] },
  { id: 'skullcrusher', name: 'Lying EZ-Bar Tricep Extension (Skullcrusher)', es: 'Press francés tumbado con barra Z', view: [70, 26], tempo: [1.1, 0.25, 0.9, 0.35],
    props: [P.flatBench(), { type: 'barbell', attach: 'hands', len: 1.3, plateR: 0.13 }],
    keys: [
      { ...FLAT, ...fkPair('arm', [95, 6, 0, 5]) },
      { ...FLAT, ...fkPair('arm', [108, 6, 0, 92]) },
    ] },
  { id: 'standing-db-press', name: 'Standing Dumbbell Shoulder Press', es: 'Press de hombros de pie con mancuernas', view: [30, 8], tempo: [1.0, 0.3, 1.1, 0.4],
    props: [{ type: 'dumbbells', axis: [1, 0, 0] }],
    keys: [
      { root: { p: [0, UP, 0] }, ...STAND(0.14, 8), ...sym('arm', [0.33, 1.55, 0.03], [1, -1, 0.1]) },
      { root: { p: [0, UP, 0] }, ...STAND(0.14, 8), ...sym('arm', [0.2, 2.08, 0], [1, -0.3, 0.1]) },
    ] },

  // ---------- Pull ----------
  { id: 'tbar-row', name: 'Chest-Supported T-Bar Row', es: 'Remo en T con apoyo en el pecho', view: [80, 12], tempo: [0.8, 0.3, 1.1, 0.3],
    props: [P.tbarRow()],
    keys: [
      { root: { p: [0, 0.965, -0.25], r: [50, 0, 0] }, neck: [-10], ...sym('leg', [0.15, 0.075, -0.15], [0.2, 0, 1]), ...sym('arm', [0.12, 0.72, 0.22], [0.3, 1, -1]) },
      { root: { p: [0, 0.965, -0.25], r: [50, 0, 0] }, neck: [-10], ...sym('leg', [0.15, 0.075, -0.15], [0.2, 0, 1]), ...sym('arm', [0.14, 0.97, -0.02], [0.3, 1, -1]) },
    ] },
  { id: 'single-arm-db-row', name: 'Single-Arm Dumbbell Row', es: 'Remo a una mano con mancuerna', view: [-60, 15], tempo: [0.8, 0.3, 1.1, 0.3],
    props: [{ type: 'box', size: [0.32, 0.07, 1.3], pos: [0.12, 0.395, 0.15], c: 'pad' },
      { type: 'box', size: [0.08, 0.36, 0.08], pos: [0.12, 0.18, -0.35] }, { type: 'box', size: [0.08, 0.36, 0.08], pos: [0.12, 0.18, 0.65] },
      { type: 'dumbbell', at: 'gripR', axis: [0, 0, 1] }],
    keys: [
      { root: { p: [0, 0.93, 0.05], r: [80, 0, 0] }, neck: [-10],
        legL: { ik: [0.1, 0.5, -0.42], pole: [0, -1, 0.3], footPitch: 170 }, legR: { ik: [-0.25, 0.075, -0.05], pole: [-0.2, 0, 1] },
        armL: { ik: [0.15, 0.47, 0.62], pole: [0.3, 0, -1] }, armR: { ik: [-0.2, 0.42, 0.5], pole: [-0.3, 1, -0.5] } },
      { root: { p: [0, 0.93, 0.05], r: [80, 0, 0] }, neck: [-10],
        legL: { ik: [0.1, 0.5, -0.42], pole: [0, -1, 0.3], footPitch: 170 }, legR: { ik: [-0.25, 0.075, -0.05], pole: [-0.2, 0, 1] },
        armL: { ik: [0.15, 0.47, 0.62], pole: [0.3, 0, -1] }, armR: { ik: [-0.22, 0.85, 0.22], pole: [-0.3, 1, -0.5] } },
    ] },
  { id: 'straight-arm-pulldown', name: 'Straight-Arm Cable Pulldown', es: 'Pullover en polea con brazos rectos', view: [75, 10], tempo: [0.9, 0.3, 1.1, 0.3],
    props: [P.cable({ z: 0.6, y: 2.1 }), { type: 'latbar', len: 0.6, ends: false }],
    keys: [
      { root: { p: [0, 0.96, -0.08], r: [25, 0, 0] }, spine: [3, 0, 0], ...fkPair('arm', [115, 8, 0, 12]), ...STAND(0.15, 8) },
      { root: { p: [0, 0.96, -0.08], r: [25, 0, 0] }, spine: [3, 0, 0], ...fkPair('arm', [5, 8, 0, 12]), ...STAND(0.15, 8) },
    ] },

  // ---------- Arms ----------
  { id: 'hammer-curl', name: 'Hammer Curl (Dumbbells)', es: 'Curl martillo con mancuernas', view: [60, 10], tempo: [0.9, 0.25, 1.1, 0.35],
    props: [{ type: 'dumbbells', axis: [0, 0, 1] }],
    keys: [
      { root: { p: [0, UP, 0] }, ...STAND(0.13, 6), ...fkPair('arm', CURL_DOWN) },
      { root: { p: [0, UP, 0] }, ...STAND(0.13, 6), ...fkPair('arm', CURL_UP) },
    ] },
  { id: 'alt-db-curl', name: 'Alternating Dumbbell Bicep Curl', es: 'Curl de bíceps alterno con mancuernas', view: [40, 10], tempo: [0.9, 0.2, 0.9, 0.2],
    props: [{ type: 'dumbbells', axis: [1, 0, 0] }],
    keys: [
      { root: { p: [0, UP, 0] }, ...STAND(0.13, 6), armL: { fk: CURL_UP }, armR: { fk: CURL_DOWN } },
      { root: { p: [0, UP, 0] }, ...STAND(0.13, 6), armL: { fk: CURL_DOWN }, armR: { fk: CURL_UP } },
    ] },
  { id: 'barbell-curl', name: 'Standing Barbell Curl', es: 'Curl de bíceps con barra de pie', view: [55, 10], tempo: [0.9, 0.25, 1.1, 0.35],
    props: [{ type: 'barbell', attach: 'hands', len: 1.6, plateR: 0.17 }],
    keys: [
      { root: { p: [0, UP, 0] }, ...STAND(0.13, 6), ...fkPair('arm', [0, 10, 0, 6]) },
      { root: { p: [0, UP, 0] }, ...STAND(0.13, 6), ...fkPair('arm', [12, 10, 0, 140]) },
    ] },
  { id: 'incline-db-curl', name: 'Incline Dumbbell Curl', es: 'Curl inclinado con mancuernas', view: [75, 12], tempo: [0.9, 0.25, 1.1, 0.35],
    props: [P.inclineBench(50), { type: 'dumbbells', axis: [1, 0, 0] }],
    keys: [
      { ...INCLINE50, ...fkPair('arm', [-40, 6, 0, 5]) },
      { ...INCLINE50, ...fkPair('arm', [-40, 6, 0, 135]) },
    ] },
  { id: 'bayesian-curl', name: 'Behind-the-Back Cable Curl (Bayesian Curl)', es: 'Curl bayesiano en polea', view: [-80, 10], tempo: [0.9, 0.25, 1.1, 0.35],
    props: [P.cable({ x: -0.2, z: -0.65, y: 0.55, to: 'gripR', behind: true }), { type: 'box', size: [0.1, 0.03, 0.03], follow: 'gripR', c: 'metal' }],
    keys: [
      { root: { p: [0, 0.94, 0.1], r: [8, 0, 0] }, legL: { ik: [0.13, 0.075, 0.4], pole: [0.2, 0, 1] }, legR: { ik: [-0.13, 0.075, -0.2], pole: [-0.2, 0, 1] },
        armL: { fk: [0, 7, 0, 8] }, armR: { fk: [-35, 5, 0, 5] } },
      { root: { p: [0, 0.94, 0.1], r: [8, 0, 0] }, legL: { ik: [0.13, 0.075, 0.4], pole: [0.2, 0, 1] }, legR: { ik: [-0.13, 0.075, -0.2], pole: [-0.2, 0, 1] },
        armL: { fk: [0, 7, 0, 8] }, armR: { fk: [-25, 5, 0, 130] } },
    ] },

  // ---------- Core ----------
  { id: 'hanging-leg-raise', name: 'Hanging Leg Raise', es: 'Elevación de piernas colgado', view: [70, 8], fixedHands: true, tempo: [1.0, 0.3, 1.2, 0.4],
    props: [P.pullupBar({ y: 2.3 })],
    keys: [
      { root: { p: [0, 1.195, -0.02], r: [0, 0, 0] }, ...sym('arm', [0.3, 2.3, 0], [1, -1, 0]), ...fkPair('leg', [0, 3, 0, 3]) },
      { root: { p: [0, 1.2, -0.05], r: [-10, 0, 0] }, ...sym('arm', [0.3, 2.3, 0], [1, -1, 0]), ...fkPair('leg', [95, 3, 0, 5]) },
    ] },
  { id: 'ab-wheel', name: 'Ab Wheel Rollout', es: 'Rueda abdominal', view: [80, 12], pivot: [0.075, -0.47], tempo: [1.3, 0.3, 1.1, 0.4],
    props: [P.mat(0.1, 2.2), { type: 'cyl', r: 0.09, len: 0.07, follow: 'grips', rot: [0, 0, 90], c: 'plate' }, { type: 'cyl', r: 0.015, len: 0.32, follow: 'grips', rot: [0, 0, 90] }],
    keys: [
      { root: { p: [0, 0.516, -0.31], r: [71, 0, 0] }, neck: [-10], ...sym('arm', [0.12, 0.09, 0.12], [0.3, 1, -0.3]), ...sym('leg', [0.1, 0.08, -0.9], [0, -1, 0.2], { footPitch: 170 }) },
      { root: { p: [0, 0.227, -0.004], r: [72, 0, 0] }, neck: [-10], ...sym('arm', [0.12, 0.09, 1.0], [0.3, 1, -0.3]), ...sym('leg', [0.1, 0.08, -0.9], [0, -1, 0.2], { footPitch: 170 }) },
    ] },
);
}
