// Usage: node render.mjs check   -> per-frame checks: joint jumps, through the floor, through a bench or box
//        node render.mjs strip   -> out/<id>-strip.png: 8 frames across the whole loop, for review
//        node render.mjs sheet  -> key-pose PNGs for review
//        node render.mjs webp    -> out/<id>.webp for every exercise (what the app serves)
//        node render.mjs gif     -> out/<id>.gif (for comparison)
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import gifenc from 'gifenc'; import sharp from 'sharp'; const { GIFEncoder, quantize, applyPalette } = gifenc;
const mode = process.argv[2] || 'sheet', N = 360, FPS = 15;
fs.mkdirSync('out', { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true, args: ['--use-angle=metal', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
const page = await browser.newPage();
page.on('console', (m) => console.log('page:', m.text())); page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto('file://' + process.cwd() + '/render.html'); await page.waitForFunction('window.ready');
await page.evaluate((n) => size(n), N);
const ids = process.argv[3] ? process.argv[3].split(',') : await page.evaluate(() => ids);
for (const id of ids) {
  const len = await page.evaluate((id) => loop(id), id);
  if (mode === 'check') {
    // 30 samples a second. A joint moving > 6 cm between two samples (1.8 m/s) is a jump: an IK
    // elbow or knee flipping sides, or a pose that can't be reached. Real lifts stay well under it.
    const S = 30, n = Math.round(len * S), probes = [];
    for (let i = 0; i <= n; i++) probes.push(await page.evaluate((id, s) => probe(id, s), id, i / S));
    const boxes = await page.evaluate((id) => statics(id), id), problems = [];
    // A jump is a step much larger than the steps around it (a smooth fast swing has neighbours as big).
    const step = (i, j) => { const p = probes[i % probes.length].joints[j], q = probes[(i - 1 + probes.length) % probes.length].joints[j];
      return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
    let worst = { d: 0 }, jump = null;
    for (let i = 1; i < probes.length; i++) for (const j of Object.keys(probes[i].joints)) {
      const d = step(i, j), around = Math.max(step(i - 1, j), step(i + 1, j));
      if (d > worst.d) worst = { d, j, t: i / S };
      if (d > 0.025 && d > 2.5 * around && (!jump || d > jump.d)) jump = { d, j, t: i / S };
    }
    if (jump) problems.push(`jump: ${jump.j} moves ${(jump.d * 100).toFixed(1)} cm at ${jump.t.toFixed(2)} s`);
    const low = Math.min(...probes.map((p) => p.low));
    if (low < -0.015) problems.push(`through the floor: ${probes.find((p) => p.low === low).lowPart}`);
    const inside = new Set();
    for (const [i, p] of probes.entries()) for (const [j, c] of Object.entries(p.joints))
      for (const b of boxes) if (c.every((v, k) => v > b.min[k] + 0.01 && v < b.max[k] - 0.01)) inside.add(`${j}@${(i / S).toFixed(2)}s`);
    if (inside.size) problems.push(`inside a box: ${[...inside].slice(0, 4).join(', ')}${inside.size > 4 ? ` (+${inside.size - 4})` : ''}`);
    // Hands and feet reach what they hold: an IK target out of reach leaves the hand floating off it.
    // Feet are always planted; hands only count when they hold something fixed (`fixedHands`: a bar,
    // machine handles). A barbell or dumbbell moves with the hands, so straight arms stopping short is right.
    let far = { d: 0 }; const fixed = await page.evaluate((id) => fixedHands(id), id);
    for (const [i, p] of probes.entries()) for (const [k, d] of Object.entries(p.reach))
      if ((fixed || k.startsWith('leg')) && d > far.d) far = { d, k, t: i / S };
    if (far.d > 0.015) problems.push(`can't reach: ${far.k} ${(far.d * 100).toFixed(1)} cm short at ${far.t.toFixed(2)} s`);
    // Levers (links marked rigid) keep their length; cables and bands never pass through the torso.
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const toSeg = (p, [a, b]) => { const ab = b.map((v, i) => v - a[i]), t = Math.max(0, Math.min(1, ab.reduce((s, v, i) => s + v * (p[i] - a[i]), 0) / ab.reduce((s, v) => s + v * v, 0)));
      return dist(p, a.map((v, i) => v + ab[i] * t)); };
    (probes[0].links || []).forEach((_, li) => {
      const lens = probes.map((p) => dist(p.links[li].a, p.links[li].b));
      if (probes[0].links[li].rigid && Math.max(...lens) - Math.min(...lens) > 0.02) problems.push(`lever ${li} stretches ${((Math.max(...lens) - Math.min(...lens)) * 100).toFixed(1)} cm`);
      if (!probes[0].links[li].rigid) for (const [i, p] of probes.entries()) {
        const { a, b } = p.links[li], hit = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9].some((f) => toSeg(a.map((v, k) => v + (b[k] - v) * f), p.torso) < 0.085);
        if (hit) { problems.push(`cable ${li} through the body at ${(i / S).toFixed(2)} s`); break; }
      }
    });
    // Elbows, hands, knees and feet stay out of the torso.
    const through = new Set();
    for (const [i, p] of probes.entries()) for (const j of ['armL2', 'armL3', 'armR2', 'armR3', 'legL2', 'legR2', 'legL3', 'legR3'])
      if (toSeg(p.joints[j], [p.torso[0].map((v, k) => v + (p.torso[1][k] - v) * 0.25), p.torso[1]]) < 0.09) through.add(j);
    if (through.size) problems.push(`through the torso: ${[...through].join(', ')}`);
    // Balance (support: 'legL' | 'legR' | 'feet'): the centre of mass stays over the planted foot or feet.
    const support = await page.evaluate((id) => support(id), id);
    if (support) {
      let off = { d: 0 };
      for (const [i, p] of probes.entries()) {
        const feet = (support === 'feet' ? ['legL3', 'legR3'] : [support + '3']).map((j) => p.joints[j]);
        const [x0, x1] = [Math.min(...feet.map((f) => f[0])) - 0.07, Math.max(...feet.map((f) => f[0])) + 0.07];
        const [z0, z1] = [Math.min(...feet.map((f) => f[2])) - 0.06, Math.max(...feet.map((f) => f[2])) + 0.18];
        const d = Math.max(x0 - p.com[0], p.com[0] - x1, z0 - p.com[2], p.com[2] - z1, 0);
        if (d > off.d) off = { d, t: i / S };
      }
      if (off.d > 0.01) problems.push(`off balance: centre of mass ${(off.d * 100).toFixed(1)} cm outside the feet at ${off.t.toFixed(2)} s`);
    }
    console.log(problems.length ? `✗ ${id}: ${problems.join('; ')}` : `✓ ${id} (largest step ${(worst.d * 100).toFixed(1)} cm)`);
  } else if (mode === 'strip') {
    const { PNG } = await import('pngjs'), K = 8, out = new PNG({ width: N * K, height: N });
    for (let k = 0; k < K; k++) {
      const p = PNG.sync.read(Buffer.from((await page.evaluate((id, s) => frame(id, s), id, (len * k) / K)).split(',')[1], 'base64'));
      for (let y = 0; y < N; y++) p.data.copy(out.data, (y * N * K + k * N) * 4, y * N * 4, (y + 1) * N * 4);
    }
    fs.writeFileSync(`out/${id}-strip.png`, PNG.sync.write(out));
  } else if (mode === 'sheet') {
    for (const tag of ['a', 'mid', 'b']) { // start, halfway down, end
      const sec = await page.evaluate((id, tag) => { const e = EXERCISES.find((x) => x.id === id); const [dn, hb] = e.tempo || [1, 0.25];
        return tag === 'a' ? 0.001 : tag === 'mid' ? dn / 2 : dn + hb / 2; }, id, tag);
      const url = await page.evaluate((id, s) => frame(id, s), id, sec);
      fs.writeFileSync(`out/${id}-${tag}.png`, Buffer.from(url.split(',')[1], 'base64'));
    }
  } else {
    const n = Math.round(len * FPS), frames = [];
    for (let i = 0; i < n; i++) frames.push(new Uint8Array(Buffer.from(await page.evaluate((id, s, N) => raw(id, s, N), id, i / FPS, N), 'base64')));
    let bytes;
    if (mode === 'webp') {
      const pngs = await Promise.all(frames.map((f) => sharp(Buffer.from(f), { raw: { width: N, height: N, channels: 4 } }).png({ compressionLevel: 0 }).toBuffer()));
      bytes = await sharp(pngs, { join: { animated: true } })
        .webp({ quality: 75, effort: 6, loop: 0, delay: frames.map(() => Math.round(1000 / FPS)) }).toBuffer();
    } else {
      // One shared palette for the whole loop: no colour flicker between frames.
      const kept = frames.filter((_, i) => i % 4 === 0), sample = new Uint8Array(kept.reduce((a, f) => a + f.length, 0)); let o = 0;
      for (const f of kept) { sample.set(f, o); o += f.length; }
      const palette = quantize(sample, 128), gif = GIFEncoder();
      for (const f of frames) gif.writeFrame(applyPalette(f, palette), N, N, { palette, delay: 1000 / FPS });
      gif.finish(); bytes = gif.bytes();
    }
    fs.writeFileSync(`out/${id}.${mode}`, bytes);
    console.log(id, n, 'frames', (bytes.length / 1024).toFixed(0) + ' KB');
  }
}
await browser.close();
