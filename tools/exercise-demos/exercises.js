// Each demo is data: two key poses (A, B), the props and a view angle. The loop plays
// A -> B, holds, B -> A, holds, with `tempo` = [A->B, hold B, B->A, hold A] in seconds.
// The doll itself (doll.js) never changes. Coordinates: metres, doll faces +Z, its left is +X.
{ // block scope: these helpers stay out of the page's globals
const P = window.PROPS;
const sym = (k, ik, pole, extra = {}) => ({ // a mirrored pair of limb targets: ik/pole given for the left side
  [k + 'L']: { ik, pole, ...extra },
  [k + 'R']: { ik: [-ik[0], ik[1], ik[2]], pole: [-pole[0], pole[1], pole[2]], ...extra },
});
const fkPair = (k, fk, extra = {}) => ({ [k + 'L']: { fk, ...extra }, [k + 'R']: { fk, ...extra } });
const STAND = (w = 0.15, toe = 8) => sym('leg', [w, 0.075, 0], [0.25, 0, 1], { toeOut: toe });
const SEATED = (w = 0.22, z = 0.45) => sym('leg', [w, 0.075, z], [0.25, 0.4, 1], { toeOut: 8 });
const UP = 0.985; // pelvis height standing
const BAR_ON_BACK = sym('arm', [0.34, 0.45, -0.1], [0.3, -1, -0.6], { space: 'chest' });

// Incline bench at 30 degrees: pelvis on the seat, torso along the back pad.
const INCLINE = { root: { p: [0, 0.55, 0], r: [-60, 0, 0] }, spine: [-5, 0, 0], neck: [10], ...sym('leg', [0.25, 0.075, 0.5], [0.3, 1, 1], { toeOut: 10 }) };
const FLAT = { root: { p: [0, 0.53, 0], r: [-90, 0, 0] }, spine: [-6, 0, 0], neck: [6], ...sym('leg', [0.26, 0.075, 0.45], [0.3, 1, 1], { toeOut: 10 }) };
const BENCH_POLE = [1, -0.8, 0.3], INCLINE_POLE = [1, -0.84, -0.14];

window.EXERCISES = [
  { id: 'base', name: 'Base model', es: 'Modelo base', view: [30, 12], tempo: [1.4, 0.3, 1.4, 0.3],
    keys: [
      { root: { p: [0, UP, 0], r: [0, -20, 0] }, ...STAND(0.13, 6), ...fkPair('arm', [0, 10, 0, 8]) },
      { root: { p: [0, UP, 0], r: [0, 25, 0] }, ...STAND(0.13, 6), ...fkPair('arm', [0, 80, 0, 5]) },
    ] },

  // ---------- Legs ----------
  { id: 'back-squat', name: 'Barbell Back Squat', es: 'Sentadilla trasera con barra', view: [58, 10], tempo: [1.2, 0.2, 1.0, 0.4],
    props: [{ type: 'barbell', attach: 'back' }],
    keys: [
      { root: { p: [0, UP, 0], r: [0, 0, 0] }, spine: [3, 0, 0], neck: [-3], ...BAR_ON_BACK, ...STAND(0.17, 15) },
      { root: { p: [0, 0.56, -0.2], r: [26, 0, 0] }, spine: [10, 0, 0], neck: [-28], ...BAR_ON_BACK, ...STAND(0.17, 15) },
    ] },
  { id: 'leg-press', name: '45-Degree Leg Press', es: 'Prensa de piernas a 45°', view: [80, 14], tempo: [1.2, 0.2, 1.0, 0.4],
    props: [P.legPress()],
    keys: [
      { root: { p: [0, 0.5, 0], r: [-50, 0, 0] }, neck: [25], ...sym('leg', [0.15, 1.01, 0.68], [0.3, 1, -0.5], { footPitch: -135 }), ...sym('arm', [0.3, 0.45, 0.0], [1, 0.2, 0]) },
      { root: { p: [0, 0.5, 0], r: [-50, 0, 0] }, neck: [25], ...sym('leg', [0.15, 0.727, 0.397], [0.3, 1, -0.5], { footPitch: -135 }), ...sym('arm', [0.3, 0.45, 0.0], [1, 0.2, 0]) },
    ] },
  { id: 'leg-curl', name: 'Seated Leg Curl Machine', es: 'Curl femoral sentado en máquina', view: [85, 12], tempo: [0.9, 0.3, 1.2, 0.4],
    props: [P.legMachine({ roller: 'shinBack', thighPad: true })],
    keys: [
      { root: { p: [0, 0.6, 0], r: [-10, 0, 0] }, ...fkPair('leg', [100, 4, 0, 8]), ...sym('arm', [0.27, 0.55, 0.15], [1, -0.5, -0.3]) },
      { root: { p: [0, 0.6, 0], r: [-10, 0, 0] }, ...fkPair('leg', [100, 4, 0, 105]), ...sym('arm', [0.27, 0.55, 0.15], [1, -0.5, -0.3]) },
    ] },
  { id: 'leg-extension', name: 'Seated Leg Extension Machine', es: 'Extensión de cuádriceps en máquina', view: [85, 12], tempo: [0.9, 0.3, 1.2, 0.4],
    props: [P.legMachine({ roller: 'shinFront' })],
    keys: [
      { root: { p: [0, 0.6, 0], r: [-10, 0, 0] }, ...fkPair('leg', [100, 4, 0, 88]), ...sym('arm', [0.27, 0.55, 0.15], [1, -0.5, -0.3]) },
      { root: { p: [0, 0.6, 0], r: [-10, 0, 0] }, ...fkPair('leg', [100, 4, 0, 4]), ...sym('arm', [0.27, 0.55, 0.15], [1, -0.5, -0.3]) },
    ] },
  { id: 'bulgarian-split-squat', name: 'Bulgarian Split Squat (Dumbbells)', es: 'Sentadilla búlgara con mancuernas', view: [80, 10], tempo: [1.2, 0.2, 1.0, 0.4],
    props: [P.flatBench({ z0: -1.0, z1: -0.42 }), { type: 'dumbbells', axis: [0, 0, 1] }],
    keys: [
      { root: { p: [0, 0.92, 0.12], r: [6, 0, 0] }, spine: [2, 0, 0], ...fkPair('arm', [0, 6, 0, 5]),
        legL: { ik: [0.13, 0.075, 0.38], pole: [0.15, 0, 1] }, legR: { ik: [-0.13, 0.48, -0.56], pole: [0, -1, 0.1], footPitch: 162 } },
      { root: { p: [0, 0.56, 0.05], r: [14, 0, 0] }, spine: [4, 0, 0], ...fkPair('arm', [0, 6, 0, 5]),
        legL: { ik: [0.13, 0.075, 0.38], pole: [0.15, 0, 1] }, legR: { ik: [-0.13, 0.48, -0.56], pole: [-0.1, -1, 0.3], footPitch: 162 } },
    ] },
  { id: 'hip-thrust', name: 'Barbell Hip Thrust', es: 'Hip thrust con barra', view: [45, 20], tempo: [1.0, 0.4, 1.1, 0.3],
    props: [{ type: 'box', size: [1.2, 0.07, 0.3], pos: [0, 0.395, -0.62], c: 'pad' }, { type: 'box', size: [1.0, 0.36, 0.2], pos: [0, 0.18, -0.64] },
      { type: 'barbell', attach: 'hips' }],
    keys: [
      { root: { p: [0, 0.2, -0.12], r: [-47.4, 0, 0] }, neck: [25], ...sym('leg', [0.2, 0.075, 0.48], [0.2, 1, 0.6]), ...sym('arm', [0.4, -0.03, 0.17], [1, 0.3, 0.6], { space: 'root' }) },
      { root: { p: [0, 0.55, 0], r: [-90, 0, 0] }, neck: [40], ...sym('leg', [0.2, 0.075, 0.48], [0.2, 1, 0.6]), ...sym('arm', [0.4, -0.03, 0.17], [1, 0.3, 0.6], { space: 'root' }) },
    ] },
  // Calf raise on a block: the foot pivots on the ball of the foot (ankle targets solved for a
  // pivot 0.12 m ahead of the ankle, on a 0.08 m block), so the heels drop below it and rise high.
  { id: 'smith-calf-raise', name: 'Smith Machine Standing Calf Raise', es: 'Elevación de talones de pie en Smith', view: [50, 4], fit: 'doll', tempo: [0.8, 0.5, 1.0, 0.4],
    props: [P.smith({ z: -0.09 }), { type: 'box', size: [0.5, 0.08, 0.14], pos: [0, 0.04, 0.14], c: 'metal' }, { type: 'barbell', attach: 'back' }],
    keys: [
      { root: { p: [0, 1.026, 0.03] }, spine: [2, 0, 0], ...BAR_ON_BACK, ...sym('leg', [0.13, 0.121, -0.015], [0.25, 0, 1], { footPitch: -15 }) },
      { root: { p: [0, 1.12, 0.03] }, spine: [2, 0, 0], ...BAR_ON_BACK, ...sym('leg', [0.13, 0.215, 0.076], [0.25, 0, 1], { footPitch: 40 }) },
    ] },

  // ---------- Hinge ----------
  { id: 'deadlift', name: 'Conventional Deadlift', es: 'Peso muerto convencional', view: [58, 10], tempo: [1.1, 0.4, 1.2, 0.5],
    props: [{ type: 'barbell', attach: 'hands' }],
    keys: [
      { root: { p: [0, 0.6, -0.28], r: [62, 0, 0] }, spine: [5, 0, 0], neck: [-30], ...sym('arm', [0.24, 0.225, 0.09], [0, 0, -1]), ...sym('leg', [0.13, 0.075, 0], [0.4, 0, 1], { toeOut: 8 }) },
      { root: { p: [0, UP, 0], r: [0, 0, 0] }, spine: [0, 0, 0], neck: [0], ...sym('arm', [0.24, 0.9, 0.08], [0, 0, -1]), ...sym('leg', [0.13, 0.075, 0], [0.4, 0, 1], { toeOut: 8 }) },
    ] },
  { id: 'rdl', name: 'Romanian Deadlift (Barbell)', es: 'Peso muerto rumano con barra', view: [58, 10], tempo: [1.3, 0.2, 1.0, 0.4],
    props: [{ type: 'barbell', attach: 'hands' }],
    keys: [
      { root: { p: [0, UP, 0], r: [0, 0, 0] }, spine: [0, 0, 0], neck: [0], ...sym('arm', [0.24, 0.9, 0.08], [0, 0, -1]), ...STAND(0.13, 6) },
      { root: { p: [0, 0.93, -0.18], r: [72, 0, 0] }, spine: [5, 0, 0], neck: [-18], ...sym('arm', [0.24, 0.47, 0.07], [0, 0, -1]), ...STAND(0.13, 6) },
    ] },

  // ---------- Push ----------
  { id: 'bench-press', name: 'Flat Barbell Bench Press', es: 'Press de banca plano con barra', view: [70, 26], tempo: [1.1, 0.25, 0.9, 0.35],
    props: [P.flatBench(), { type: 'barbell', attach: 'hands' }],
    keys: [
      { ...FLAT, ...sym('arm', [0.38, 1.08, -0.5], BENCH_POLE) },
      { ...FLAT, ...sym('arm', [0.38, 0.69, -0.4], BENCH_POLE) },
    ] },
  { id: 'db-bench-press', name: 'Flat Dumbbell Bench Press', es: 'Press plano con mancuernas', view: [70, 26], tempo: [1.1, 0.25, 0.9, 0.35],
    props: [P.flatBench(), { type: 'dumbbells', axis: [1, 0, 0] }],
    keys: [
      { ...FLAT, ...sym('arm', [0.26, 1.1, -0.48], BENCH_POLE) },
      { ...FLAT, ...sym('arm', [0.37, 0.7, -0.42], BENCH_POLE) },
    ] },
  { id: 'incline-bench-press', name: 'Incline Barbell Bench Press', es: 'Press de banca inclinado con barra', view: [70, 22], tempo: [1.1, 0.25, 0.9, 0.35],
    props: [P.inclineBench(30), { type: 'barbell', attach: 'hands' }],
    keys: [
      { ...INCLINE, ...sym('arm', [0.38, 1.37, -0.43], INCLINE_POLE) },
      { ...INCLINE, ...sym('arm', [0.38, 0.89, -0.29], INCLINE_POLE) },
    ] },
  { id: 'incline-db-press', name: 'Incline Dumbbell Bench Press', es: 'Press inclinado con mancuernas', view: [70, 22], tempo: [1.1, 0.25, 0.9, 0.35],
    props: [P.inclineBench(30), { type: 'dumbbells', axis: [1, 0, 0] }],
    keys: [
      { ...INCLINE, ...sym('arm', [0.25, 1.38, -0.42], INCLINE_POLE) },
      { ...INCLINE, ...sym('arm', [0.37, 0.88, -0.32], INCLINE_POLE) },
    ] },
  { id: 'smith-incline-press', name: 'Smith Machine Incline Bench Press', es: 'Press inclinado en máquina Smith', view: [70, 22], tempo: [1.1, 0.25, 0.9, 0.35],
    props: [P.inclineBench(30), P.smith({ z: -0.29 }), { type: 'barbell', attach: 'hands' }],
    keys: [
      { ...INCLINE, ...sym('arm', [0.38, 1.33, -0.29], INCLINE_POLE) },
      { ...INCLINE, ...sym('arm', [0.38, 0.89, -0.29], INCLINE_POLE) },
    ] },
  { id: 'overhead-press', name: 'Standing Barbell Overhead Press', es: 'Press militar de pie con barra', view: [35, 8], tempo: [1.0, 0.3, 1.1, 0.4],
    props: [{ type: 'barbell', attach: 'hands' }],
    keys: [
      { root: { p: [0, UP, 0] }, neck: [-12], ...sym('arm', [0.25, 1.5, 0.13], [0.2, -1, 0.8]), ...STAND(0.14, 8) },
      { root: { p: [0, UP, 0] }, neck: [4], ...sym('arm', [0.27, 2.05, -0.02], [1, -0.2, 0.2]), ...STAND(0.14, 8) },
    ] },
  { id: 'seated-db-press', name: 'Seated Dumbbell Shoulder Press', es: 'Press de hombros sentado con mancuernas', view: [40, 12], tempo: [1.0, 0.3, 1.1, 0.4],
    props: [P.uprightBench(), { type: 'dumbbells', axis: [1, 0, 0] }],
    keys: [
      { root: { p: [0, 0.55, 0], r: [-6, 0, 0] }, ...SEATED(), ...sym('arm', [0.33, 1.1, 0.0], [1, -1, 0.1]) },
      { root: { p: [0, 0.55, 0], r: [-6, 0, 0] }, ...SEATED(), ...sym('arm', [0.2, 1.63, -0.02], [1, -0.3, 0.1]) },
    ] },
  { id: 'push-up', name: 'Push-Up', es: 'Flexión de brazos', view: [90, 14], tempo: [1.0, 0.2, 0.9, 0.4],
    keys: [
      { root: { p: [0, 0.471, 0.866], r: [70.2, 0, 0] }, spine: [0, 0, 0], neck: [-8], ...sym('arm', [0.27, 0.04, 1.37], [0.7, 0.6, -1]), ...fkPair('leg', [0, 2, 0, 0], { ankle: -55 }) },
      { root: { p: [0, 0.251, 0.915], r: [84.3, 0, 0] }, spine: [0, 0, 0], neck: [-8], ...sym('arm', [0.27, 0.04, 1.37], [0.7, 0.6, -1]), ...fkPair('leg', [0, 2, 0, 0], { ankle: -55 }) },
    ] },
  { id: 'triceps-pushdown', name: 'Cable Tricep Pushdown (Rope)', es: 'Extensión de tríceps en polea con cuerda', view: [70, 10], tempo: [0.8, 0.3, 1.1, 0.3],
    props: [P.cable({ z: 0.6, y: 2.0, toOffset: [0, 0.12, 0] }), P.rope(0.12)],
    keys: [
      { root: { p: [0, UP - 0.01, 0], r: [8, 0, 0] }, spine: [4, 0, 0], ...fkPair('arm', [-4, 8, 0, 105]), ...STAND(0.14, 8) },
      { root: { p: [0, UP - 0.01, 0], r: [8, 0, 0] }, spine: [4, 0, 0], ...fkPair('arm', [10, 6, 0, 8]), ...STAND(0.14, 8) },
    ] },
  { id: 'lateral-raise', name: 'Standing Dumbbell Lateral Raise', es: 'Elevaciones laterales con mancuernas', view: [25, 10], tempo: [0.9, 0.3, 1.2, 0.3],
    props: [{ type: 'dumbbells', axis: [0, 0, 1] }],
    keys: [
      { root: { p: [0, UP, 0] }, spine: [3, 0, 0], ...fkPair('arm', [5, 12, 0, 15]), ...STAND(0.13, 6) },
      { root: { p: [0, UP, 0] }, spine: [3, 0, 0], ...fkPair('arm', [10, 85, 0, 18]), ...STAND(0.13, 6) },
    ] },

  // ---------- Pull ----------
  { id: 'pull-up', name: 'Pull-Up', es: 'Dominadas', view: [60, 8], fixedHands: true, tempo: [1.0, 0.3, 1.2, 0.3],
    props: [P.pullupBar({ y: 2.3 })],
    keys: [
      { root: { p: [0, 1.22, -0.06], r: [-5, 0, 0] }, ...sym('arm', [0.38, 2.3, 0], [1, -1, 0.2]), ...fkPair('leg', [12, 3, 0, 60], { ankle: -25 }) },
      { root: { p: [0, 1.62, -0.08], r: [-8, 0, 0] }, ...sym('arm', [0.38, 2.3, 0], [1, -1, 0.2]), ...fkPair('leg', [12, 3, 0, 60], { ankle: -25 }) },
    ] },
  { id: 'lat-pulldown', name: 'Lat Pulldown (Wide Overhand Grip)', es: 'Jalón al pecho agarre ancho', view: [60, 10], tempo: [0.9, 0.3, 1.2, 0.3],
    props: [P.pulldown()],
    keys: [
      { root: { p: [0, 0.6, 0.05], r: [-8, 0, 0] }, ...sym('arm', [0.42, 1.655, 0.12], [1, -1, -0.3]), ...sym('leg', [0.2, 0.075, 0.52], [0.2, 0.3, 1]) },
      { root: { p: [0, 0.6, 0.05], r: [-18, 0, 0] }, neck: [-8], ...sym('arm', [0.42, 1.15, 0.12], [1, -1, -0.3]), ...sym('leg', [0.2, 0.075, 0.52], [0.2, 0.3, 1]) },
    ] },
  { id: 'seated-cable-row', name: 'Seated Cable Row (Neutral Close Grip)', es: 'Remo sentado en polea agarre neutro', view: [85, 12], tempo: [0.9, 0.3, 1.2, 0.3],
    props: [P.row()],
    keys: [
      { root: { p: [0, 0.55, 0], r: [20, 0, 0] }, ...sym('arm', [0.065, 0.78, 0.58], [0.3, -0.2, -1]), ...sym('leg', [0.14, 0.34, 0.66], [0.2, 1, 0.3], { footPitch: -75 }) },
      { root: { p: [0, 0.55, 0], r: [-5, 0, 0] }, ...sym('arm', [0.07, 0.82, 0.18], [0.3, -0.2, -1]), ...sym('leg', [0.14, 0.34, 0.66], [0.2, 1, 0.3], { footPitch: -75 }) },
    ] },
  { id: 'bent-over-row', name: 'Bent-Over Barbell Row', es: 'Remo con barra inclinado', view: [55, 10], tempo: [0.8, 0.3, 1.1, 0.3],
    props: [{ type: 'barbell', attach: 'hands' }],
    keys: [
      { root: { p: [0, 0.93, -0.2], r: [55, 0, 0] }, spine: [4, 0, 0], neck: [-25], ...sym('arm', [0.25, 0.6, 0.23], [0.4, 1, -1]), ...STAND(0.15, 8) },
      { root: { p: [0, 0.93, -0.2], r: [55, 0, 0] }, spine: [4, 0, 0], neck: [-25], ...sym('arm', [0.25, 0.86, 0.1], [0.4, 1, -1]), ...STAND(0.15, 8) },
    ] },
  { id: 'db-curl', name: 'Dumbbell Biceps Curl', es: 'Curl de bíceps con mancuernas', view: [60, 10], tempo: [0.9, 0.25, 1.1, 0.35],
    props: [{ type: 'dumbbells', axis: [1, 0, 0] }],
    keys: [
      { root: { p: [0, UP, 0] }, ...STAND(0.13, 6), ...fkPair('arm', [0, 8, 0, 6]) },
      { root: { p: [0, UP, 0] }, ...STAND(0.13, 6), ...fkPair('arm', [12, 8, 0, 140]) },
    ] },
];
// Shared with the later batch files.
window.DEMO = { sym, fkPair, STAND, SEATED, UP, BAR_ON_BACK, FLAT, INCLINE, BENCH_POLE, INCLINE_POLE };
}
