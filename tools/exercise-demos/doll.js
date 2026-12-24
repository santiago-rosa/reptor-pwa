// Reptor demo doll: ONE mannequin rig, posed from data. Every GIF is rendered from this
// file, so the doll can never drift between exercises. Units: metres. Y up, the doll faces +Z,
// its left side is +X.
(function () {
  const T = THREE, D = Math.PI / 180;
  T.ColorManagement.legacyMode = false; // hex colours are sRGB

  // ---- The base model: proportions and look. Change here and re-render everything. ----
  const DIM = { hipX: 0.1, hipY: -0.05, thigh: 0.44, shin: 0.43, spineY: 0.05, shX: 0.19, shY: 0.45,
    upper: 0.29, fore: 0.26, grip: 0.07, neckY: 0.5 };
  const COL = { near: 0xe8e3da, far: 0xb7b0a4, torso: 0xd9d3c8, joint: 0x7b8490, visor: 0x111827,
    metal: 0x6b7280, plate: 0x2563eb, frame: 0x374151, pad: 0x1e293b, floor: 0x1b2433, bg: 0x0f1623 };

  const mat = (c, r = 0.75) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.05 });
  function mesh(geo, m, parent) { const o = new T.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o; }
  // A limb segment hanging down (-Y) from its joint.
  function seg(parent, len, r0, m) {
    const g = new T.CapsuleGeometry(r0, Math.max(len - 2 * r0, 0.001), 6, 14); g.translate(0, -len / 2, 0);
    return mesh(g, m, parent);
  }
  function ball(parent, r, m, y = 0) { const o = mesh(new T.SphereGeometry(r, 18, 12), m, parent); o.position.y = y; return o; }
  function group(parent, x, y, z, order) { const g = new T.Group(); g.position.set(x, y, z); if (order) g.rotation.order = order; parent.add(g); return g; }

  function buildDoll() {
    const M = { torso: mat(COL.torso), joint: mat(COL.joint, 0.5), visor: mat(COL.visor, 0.3) };
    const root = new T.Group();
    const pel = mesh(new T.SphereGeometry(1, 20, 14), M.torso, root); pel.scale.set(0.15, 0.1, 0.11);
    const spine = group(root, 0, DIM.spineY, 0, 'YXZ');
    const ab = mesh(new T.CapsuleGeometry(0.1, 0.12, 6, 14), M.torso, spine); ab.position.y = 0.13; ab.scale.set(1.2, 1, 0.85);
    const chest = mesh(new T.CapsuleGeometry(0.13, 0.16, 6, 16), M.torso, spine); chest.position.y = 0.36; chest.scale.set(1.3, 1, 0.82);
    const neck = group(spine, 0, DIM.neckY, 0, 'YXZ');
    mesh(new T.CylinderGeometry(0.04, 0.045, 0.1, 12), M.joint, neck).position.y = 0.04;
    const head = ball(neck, 0.105, M.torso, 0.16); head.scale.set(0.92, 1.08, 1);
    // The visor shows which way the doll faces.
    const vis = mesh(new T.CapsuleGeometry(0.03, 0.1, 4, 10), M.visor, neck); vis.rotation.z = Math.PI / 2; vis.position.set(0, 0.18, 0.095);

    const limbs = {};
    for (const [side, s] of [['L', 1], ['R', -1]]) {
      const m = mat(s > 0 ? COL.near : COL.far);
      const sh = group(spine, s * DIM.shX, DIM.shY, 0, 'XZY'); ball(sh, 0.06, M.joint);
      seg(sh, DIM.upper, 0.048, m);
      const el = group(sh, 0, -DIM.upper, 0); ball(el, 0.045, M.joint);
      seg(el, DIM.fore, 0.04, m);
      const wr = group(el, 0, -DIM.fore, 0);
      const hand = mesh(new T.BoxGeometry(0.055, 0.09, 0.035), m, wr); hand.position.y = -0.045;
      const grip = group(wr, 0, -DIM.grip, 0);
      const hip = group(root, s * DIM.hipX, DIM.hipY, 0, 'XZY'); ball(hip, 0.07, M.joint);
      seg(hip, DIM.thigh, 0.065, m);
      const kn = group(hip, 0, -DIM.thigh, 0); ball(kn, 0.055, M.joint);
      seg(kn, DIM.shin, 0.05, m);
      const an = group(kn, 0, -DIM.shin, 0, 'YXZ'); ball(an, 0.042, M.joint);
      const foot = mesh(new T.BoxGeometry(0.09, 0.06, 0.24), m, an); foot.position.set(0, -0.045, 0.06);
      limbs['arm' + side] = { a: sh, b: el, end: grip, la: DIM.upper, lb: DIM.fore + DIM.grip, bend: 1, s };
      limbs['leg' + side] = { a: hip, b: kn, end: an, foot: an, la: DIM.thigh, lb: DIM.shin, bend: -1, s };
    }
    return { root, spine, neck, limbs };
  }

  // ---- Posing: forward kinematics (angles) or 2-bone IK (a target for the hand/foot). ----
  const v = (a) => new T.Vector3(a[0], a[1], a[2]);
  function solveIK(doll, L, target, pole) {
    doll.root.updateMatrixWorld(true);
    const S = L.a.getWorldPosition(new T.Vector3());
    const dv = target.clone().sub(S); const dir = dv.clone().normalize();
    const dist = Math.min(Math.max(dv.length(), 1e-4), (L.la + L.lb) * 0.999);
    const x = (L.la * L.la - L.lb * L.lb + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(L.la * L.la - x * x, 0));
    let perp = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir)));
    if (perp.lengthSq() < 1e-8) perp.set(0, 0, 1); perp.normalize();
    const E = S.clone().add(dir.clone().multiplyScalar(x)).add(perp.clone().multiplyScalar(h));
    const Tc = S.clone().add(dir.clone().multiplyScalar(dist));
    const u = E.clone().sub(S).normalize(), f = Tc.clone().sub(E).normalize();
    let w = f.clone().sub(u.clone().multiplyScalar(f.dot(u)));
    if (w.lengthSq() < 1e-8) w = perp.clone().negate(); w.normalize();
    const Y = u.clone().negate(), Z = w.multiplyScalar(L.bend), X = new T.Vector3().crossVectors(Y, Z);
    const qW = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, Z));
    const qP = L.a.parent.getWorldQuaternion(new T.Quaternion());
    L.a.quaternion.copy(qP.invert().multiply(qW));
    const ang = Math.acos(Math.min(1, Math.max(-1, u.dot(f))));
    L.b.rotation.set(L.bend > 0 ? -ang : ang, 0, 0);
  }

  function applyPose(doll, P) {
    doll.reach = {};
    const r = P.root || {};
    doll.root.position.copy(v(r.p || [0, 0.985, 0]));
    doll.root.rotation.set(...(r.r || [0, 0, 0]).map((a) => a * D), 'YXZ');
    const sp = P.spine || [0, 0, 0]; doll.spine.rotation.set(sp[0] * D, (sp[1] || 0) * D, (sp[2] || 0) * D);
    const nk = P.neck || [0, 0]; doll.neck.rotation.set(nk[0] * D, (nk[1] || 0) * D, 0);
    // FK first so IK sees the final parent transforms.
    for (const k of ['armL', 'armR', 'legL', 'legR']) {
      const L = doll.limbs[k], spec = P[k] || {}, s = L.s;
      const fk = spec.fk || (k.startsWith('arm') ? [0, 7, 0, 8] : [0, 0, 0, 0]);
      L.a.rotation.set(-fk[0] * D, (fk[2] || 0) * s * D, (fk[1] || 0) * s * D);
      L.b.rotation.set((L.bend > 0 ? -fk[3] : fk[3]) * D, 0, 0);
      if (L.foot) L.foot.rotation.set(-(spec.ankle || 0) * D, 0, 0);
    }
    doll.root.updateMatrixWorld(true);
    for (const k of ['armL', 'armR', 'legL', 'legR']) {
      const L = doll.limbs[k], spec = P[k];
      if (!spec || !spec.ik) continue;
      let t = v(spec.ik), pole = v(spec.pole || (k.startsWith('arm') ? [L.s, -1, -0.3] : [0.2 * L.s, 0, 1]));
      const frame = spec.space === 'chest' ? doll.spine : spec.space === 'root' ? doll.root : null;
      if (frame) { t = frame.localToWorld(t); pole.applyQuaternion(frame.getWorldQuaternion(new T.Quaternion())); }
      solveIK(doll, L, t, pole);
      doll.root.updateMatrixWorld(true); (doll.reach || (doll.reach = {}))[k] = L.end.getWorldPosition(new T.Vector3()).distanceTo(t);
      if (L.foot) { // planted foot: flat on the floor, facing the doll's heading (+ optional toe-out and pitch)
        doll.root.updateMatrixWorld(true);
        const want = new T.Quaternion().setFromEuler(new T.Euler((spec.footPitch || 0) * D, doll.root.rotation.y + (spec.toeOut || 0) * L.s * D, 0, 'YXZ'));
        const qS = L.b.getWorldQuaternion(new T.Quaternion());
        L.foot.quaternion.copy(qS.invert().multiply(want));
      }
    }
    doll.root.updateMatrixWorld(true);
  }

  // Every field a pose can leave out, with the value applyPose uses for it. Both keys are filled in
  // before blending: a field set in one key only used to stay frozen for half the loop and then
  // snap in one frame (found in P26.3: the goblet squat's head, batch 3's leans).
  const LIMB_DEFAULT = { arm: { fk: [0, 7, 0, 8] }, leg: { fk: [0, 0, 0, 0] } };
  function fullPose(P, id) {
    const pad = (a, n) => [...(a || []), 0, 0, 0].slice(0, n);
    const out = { root: { p: (P.root && P.root.p) || [0, 0.985, 0], r: pad(P.root && P.root.r, 3) }, spine: pad(P.spine, 3), neck: pad(P.neck, 2) };
    for (const k of ['armL', 'armR', 'legL', 'legR']) {
      const s = P[k] || LIMB_DEFAULT[k.slice(0, 3)];
      out[k] = s.ik ? { ...s, ik: s.ik, pole: s.pole || (k.startsWith('arm') ? [k.endsWith('L') ? 1 : -1, -1, -0.3] : [k.endsWith('L') ? 0.2 : -0.2, 0, 1]),
        footPitch: s.footPitch || 0, toeOut: s.toeOut || 0, ankle: s.ankle || 0 }
        : { ...s, fk: pad(s.fk, 4), ankle: s.ankle || 0 };
    }
    return out;
  }
  const FULL = new WeakMap();
  function keysOf(ex) {
    if (!FULL.has(ex)) {
      const [A, B] = ex.keys.map((k) => fullPose(k));
      for (const k of ['armL', 'armR', 'legL', 'legR']) if (!!A[k].ik !== !!B[k].ik || A[k].space !== B[k].space)
        throw new Error(`${ex.id}: ${k} must be posed the same way (ik or fk, same space) in both keys`);
      FULL.set(ex, [A, B]);
    }
    return FULL.get(ex);
  }

  // Interpolate two poses with the same shape.
  function lerpPose(a, b, t) {
    if (typeof a === 'number') return a + (b - a) * t;
    if (Array.isArray(a)) return a.map((x, i) => lerpPose(x, b[i], t));
    if (a && typeof a === 'object') { const o = {}; for (const k in a) o[k] = k in b ? lerpPose(a[k], b[k], t) : a[k]; return o; }
    return a;
  }
  const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);
  // `pivot: [y, z]` (optional): the pelvis travels on an arc around this point instead of a straight
  // line, as a body does when it rotates around planted knees or feet (an ab-wheel rollout pivots on
  // the knees). Angle and distance are blended, so a key-to-key distance that matches stays constant.
  function blend(ex, A, B, u) {
    const P = lerpPose(A, B, u);
    if (ex.pivot) {
      const [py, pz] = ex.pivot, polar = (p) => [Math.atan2(p[1] - py, p[2] - pz), Math.hypot(p[1] - py, p[2] - pz)];
      const [a0, r0] = polar(A.root.p), [a1, r1] = polar(B.root.p), a = a0 + (a1 - a0) * u, r = r0 + (r1 - r0) * u;
      P.root = { ...P.root, p: [P.root.p[0], py + r * Math.sin(a), pz + r * Math.cos(a)] };
    }
    return P;
  }
  // Loop: A -> B (down), hold, B -> A (up), hold. Returns the pose at time `sec`.
  function poseAt(ex, sec) {
    const [dn, hb, up, ha] = ex.tempo || [1.0, 0.25, 0.9, 0.4];
    const tot = dn + hb + up + ha; let t = ((sec % tot) + tot) % tot;
    const [A, B] = keysOf(ex);
    if (t < dn) return blend(ex, A, B, ease(t / dn)); t -= dn;
    if (t < hb) return B; t -= hb;
    if (t < up) return blend(ex, B, A, ease(t / up));
    return A;
  }
  const loopLength = (ex) => (ex.tempo || [1.0, 0.25, 0.9, 0.4]).reduce((a, b) => a + b, 0);

  // ---- Equipment. Props are data (see props.js): static parts, parts that follow the doll,
  //      and links (cables, levers) stretched between two points every frame. ----
  const PMAT = {};
  const pm = (c) => PMAT[c] || (PMAT[c] = c === 'metal' ? mat(COL.metal, 0.35) : c === 'plate' ? mat(COL.plate, 0.6)
    : c === 'cable' ? mat(0xb6bdc8, 0.5) : c === 'pad' ? mat(COL.pad, 0.9) : mat(COL.frame, 0.55));
  // A bar along X. Olympic by default; `plateR`/`len` make a curl or skullcrusher bar,
  // `plates: false` a cable bar (`ends: true` bends its tips like a lat bar).
  function barbell({ len = 2.0, plates = true, plateR = 0.225, ends = true } = {}) {
    const g = new T.Group(), px = len / 2 - 0.28 * (len / 2) / 1.0;
    const bar = mesh(new T.CylinderGeometry(0.014, 0.014, len, 10), pm('metal'), g); bar.rotation.z = Math.PI / 2;
    if (plates) for (const s of [1, -1]) {
      const at = len >= 2 ? 0.72 : px;
      const pl = mesh(new T.CylinderGeometry(plateR, plateR, 0.05, 32), pm('plate'), g); pl.rotation.z = Math.PI / 2; pl.position.x = s * at;
      const c = mesh(new T.CylinderGeometry(0.03, 0.03, 0.03, 12), pm('metal'), g); c.rotation.z = Math.PI / 2; c.position.x = s * (at - 0.04);
    } else if (ends) for (const s of [1, -1]) { // lat bar: angled ends
      const e = mesh(new T.CylinderGeometry(0.016, 0.016, 0.16, 8), pm('metal'), g); e.position.set(s * (len / 2 + 0.05), -0.04, 0); e.rotation.z = s * 1.0;
    }
    return g;
  }
  function dumbbell() {
    const g = new T.Group();
    const h = mesh(new T.CylinderGeometry(0.016, 0.016, 0.16, 10), pm('metal'), g); h.rotation.z = Math.PI / 2;
    for (const s of [1, -1]) { const e = mesh(new T.CylinderGeometry(0.055, 0.055, 0.06, 6), pm('plate'), g); e.rotation.z = Math.PI / 2; e.position.x = s * 0.1; }
    return g;
  }
  function anchor(doll, name) {
    const W = (o, x = 0, y = 0, z = 0) => o.localToWorld(new T.Vector3(x, y, z)), mid = (a, b) => a.add(b).multiplyScalar(0.5), L = doll.limbs;
    switch (name) {
      case 'gripL': return W(L.armL.end);
      case 'gripR': return W(L.armR.end);
      case 'grips': return mid(W(L.armL.end), W(L.armR.end));
      case 'ankles': return mid(W(L.legL.end), W(L.legR.end));
      case 'shinFront': return mid(W(L.legL.b, 0, -0.35, 0.09), W(L.legR.b, 0, -0.35, 0.09));
      case 'shinFrontL': return W(L.legL.b, 0, -0.35, 0.09);
      case 'root': return W(doll.root);
      case 'shinBack': return mid(W(L.legL.b, 0, -0.37, -0.085), W(L.legR.b, 0, -0.37, -0.085));
      case 'shinBackL': return W(L.legL.b, 0, -0.37, -0.085);
      case 'kneeL': return W(L.legL.b);
      case 'kneeR': return W(L.legR.b);
      case 'knees': return mid(W(L.legL.b), W(L.legR.b));
      case 'back': return W(doll.spine, 0, 0.47, -0.12);
      case 'hips': return W(doll.root, 0, -0.03, 0.17);
      default: throw new Error('unknown anchor ' + name);
    }
  }
  const at = (doll, p, off) => (typeof p === 'string' ? anchor(doll, p) : v(p)).add(v(off || [0, 0, 0]));
  const rot = (o, r) => o.rotation.set(...(r || [0, 0, 0]).map((a) => a * D));

  function addProp(scene, doll, pr) { // returns an update(), or null for a static part
    if (pr.type === 'box' || pr.type === 'cyl') {
      const geo = pr.type === 'box' ? new T.BoxGeometry(...pr.size) : new T.CylinderGeometry(pr.r, pr.r, pr.len, 20);
      const o = mesh(geo, pm(pr.c || (pr.type === 'box' ? 'frame' : 'metal')), scene); rot(o, pr.rot);
      if (!pr.follow) { o.position.copy(v(pr.pos)); return null; }
      return () => o.position.copy(at(doll, pr.follow, pr.offset));
    }
    if (pr.type === 'link') { // a cable or lever between two points (fixed or anchors)
      const o = mesh(new T.CylinderGeometry(pr.r || 0.007, pr.r || 0.007, 1, 8), pm(pr.c || 'cable'), scene);
      const rec = { rigid: !!pr.rigid, a: null, b: null }; (doll.links || (doll.links = [])).push(rec);
      return () => { const a = at(doll, pr.from, pr.fromOffset), b = at(doll, pr.to, pr.toOffset), d = b.clone().sub(a); rec.a = a.toArray(); rec.b = b.toArray();
        o.position.copy(a).addScaledVector(d, 0.5); o.scale.set(1, d.length(), 1); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); };
    }
    if (pr.type === 'barbell' || pr.type === 'latbar') {
      const b = barbell(pr.type === 'latbar' ? { len: pr.len || 1.1, plates: false, ends: pr.ends !== false } : { len: pr.len, plateR: pr.plateR }); scene.add(b);
      return () => {
        if (pr.attach === 'back') { b.position.copy(anchor(doll, 'back')); b.quaternion.copy(doll.spine.getWorldQuaternion(new T.Quaternion())); }
        else if (pr.attach === 'hips') { b.position.copy(anchor(doll, 'hips')); b.quaternion.identity(); }
        else { // in the hands: the bar always spans the two grips
          const l = anchor(doll, 'gripL'), r = anchor(doll, 'gripR');
          b.position.copy(l.clone().add(r).multiplyScalar(0.5)); b.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), l.sub(r).normalize());
        }
      };
    }
    if (pr.type === 'dumbbells' || pr.type === 'dumbbell') { // a pair, or one held `at` gripL, gripR or grips (goblet)
      const ds = (pr.type === 'dumbbell' ? [pr.at || 'gripR'] : ['gripL', 'gripR']).map((g) => { const d = dumbbell(); scene.add(d); return [g, d]; });
      const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), v(pr.axis || [1, 0, 0]).normalize());
      return () => ds.forEach(([g, d]) => { d.position.copy(anchor(doll, g)); d.quaternion.copy(q); });
    }
    throw new Error('unknown prop ' + pr.type);
  }

  // A scene for one exercise: the doll, its props, lights and camera.
  function makeStage(ex) {
    const scene = new T.Scene(); scene.background = new T.Color(COL.bg);
    scene.add(new T.HemisphereLight(0xdfe7f5, 0x2a3242, 0.9));
    const sun = new T.DirectionalLight(0xffffff, 1.15); sun.position.set(2.5, 5, 3.5); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5 }); sun.shadow.bias = -0.0005; sun.shadow.radius = 4;
    scene.add(sun);
    const floor = new T.Mesh(new T.CircleGeometry(2.4, 48), mat(COL.floor, 1)); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const doll = buildDoll(); scene.add(doll.root);
    const updates = (ex.props || []).flat().map((pr) => addProp(scene, doll, pr)).filter(Boolean);
    const cam = new T.PerspectiveCamera(30, 1, 0.1, 30);
    function setTime(sec) { applyPose(doll, poseAt(ex, sec)); updates.forEach((u) => u()); }
    // Auto-framing: the exercise only names a view angle (azimuth from the front, elevation);
    // the camera is fitted to everything the loop ever covers, so nothing is cropped.
    const box = new T.Box3(), len = loopLength(ex);
    for (let i = 0; i <= 12; i++) { setTime((len * i) / 12); doll.root.updateMatrixWorld(true); scene.updateMatrixWorld(true);
      // fit: 'doll' frames the doll only (props may be cropped) when a small movement needs a close-up.
      (ex.fit === 'doll' ? doll.root : scene).traverse((o) => { if (o.isMesh && o !== floor) box.expandByObject(o); }); }
    const view = ex.view || [45, 15], az = view[0] * D, el = view[1] * D;
    const dir = new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const c = box.getCenter(new T.Vector3()), corners = [];
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new T.Vector3(x, y, z));
    const fit = (d) => { cam.position.copy(c).addScaledVector(dir, d); cam.lookAt(c); cam.updateMatrixWorld(true);
      return Math.max(...corners.map((p) => { const q = p.clone().project(cam); return Math.max(Math.abs(q.x), Math.abs(q.y)); })); };
    let lo = 0.5, hi = 20; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (fit(m) > 0.86) lo = m; else hi = m; } fit(hi);
    // For the checker (render.mjs check): every joint's world position, the lowest point of the doll,
    // and the static unrotated boxes (benches, steps, seats) a joint must never be inside.
    const J = doll.limbs, wp = (o) => o.getWorldPosition(new T.Vector3()).toArray();
    const probe = (sec) => { setTime(sec); doll.root.updateMatrixWorld(true);
      const b = new T.Box3(); doll.root.traverse((o) => { if (o.isMesh) b.expandByObject(o); });
      const top = doll.spine.localToWorld(new T.Vector3(0, 0.46, 0)).toArray();
      // Centre of mass from segment midpoints and rough adult mass fractions (pelvis, torso, head, limbs).
      const midOf = (a, b) => a.map((v, i) => (v + b[i]) / 2), parts = [[wp(doll.root), 0.14], [midOf(wp(doll.spine), top), 0.3], [wp(doll.neck), 0.08]];
      for (const k of ['armL', 'armR', 'legL', 'legR']) { const L = J[k], arm = k.startsWith('arm'), a = wp(L.a), b = wp(L.b), e = wp(L.end);
        parts.push([midOf(a, b), arm ? 0.028 : 0.1], [midOf(b, e), arm ? 0.022 : 0.06]); }
      const tot = parts.reduce((s, [, m]) => s + m, 0), com = [0, 1, 2].map((i) => parts.reduce((s, [p, m]) => s + p[i] * m, 0) / tot);
      return { reach: { ...doll.reach }, links: (doll.links || []).map((l) => ({ ...l })), torso: [wp(doll.root), top], com,
        joints: { pelvis: wp(doll.root), chest: wp(doll.spine), head: wp(doll.neck),
        ...Object.fromEntries(['armL', 'armR', 'legL', 'legR'].flatMap((k) => [[k + '1', wp(J[k].a)], [k + '2', wp(J[k].b)], [k + '3', wp(J[k].end)]])) },
        low: b.min.y, lowPart: lowestPart() }; };
    // Which part is lowest: a limb's upper/lower segment, its hand or foot, or the torso and head.
    function lowestPart() {
      let best = { y: Infinity }; const seen = new Set();
      const test = (name, o, deep) => { const b = new T.Box3(); (deep ? o.traverse.bind(o) : (f) => o.children.forEach(f))((m) => { if (m.isMesh && !seen.has(m)) { seen.add(m); b.expandByObject(m); } });
        if (b.min.y < best.y) best = { y: b.min.y, name }; };
      for (const k of ['armL', 'armR', 'legL', 'legR']) { const L = J[k]; test(k + (k.startsWith('leg') ? ' foot' : ' hand'), k.startsWith('leg') ? L.end : L.end.parent, true); test(k + ' lower', L.b, true); test(k + ' upper', L.a, true); }
      test('torso/head', doll.root, true);
      return `${best.name} ${(best.y * 100).toFixed(1)} cm`;
    }
    const statics = (ex.props || []).flat().filter((p) => p.type === 'box' && !p.follow && !p.rot)
      .map((p) => ({ min: p.pos.map((c, i) => c - p.size[i] / 2), max: p.pos.map((c, i) => c + p.size[i] / 2) }));
    return { scene, cam, setTime, probe, statics, support: ex.support || null, fixedHands: !!ex.fixedHands };
  }

  window.Doll = { makeStage, loopLength, COL };
})();
