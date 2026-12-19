// Contact sheet of every rendered exercise: start (a) and end (b) pose side by side, 3 per row.
import fs from 'node:fs'; import { PNG } from 'pngjs';
const ids = (process.argv[2] ? process.argv[2].split(',') : fs.readdirSync('out').filter((f) => f.endsWith('-a.png')).map((f) => f.slice(0, -6)).sort());
const N = 360, S = 2, C = N / S, PER = 3, rows = Math.ceil(ids.length / PER);
const W = C * 2 * PER + (PER - 1) * 8, H = rows * C + (rows - 1) * 8, out = new PNG({ width: W, height: H });
out.data.fill(255);
ids.forEach((id, i) => ['a', 'b'].forEach((t, j) => {
  const p = PNG.sync.read(fs.readFileSync(`out/${id}-${t}.png`)), ox = (i % PER) * (2 * C + 8) + j * C, oy = Math.floor(i / PER) * (C + 8);
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const si = (y * S * N + x * S) * 4, di = ((oy + y) * W + ox + x) * 4; for (let k = 0; k < 4; k++) out.data[di + k] = p.data[si + k]; }
}));
fs.writeFileSync('out/sheet.png', PNG.sync.write(out)); console.log('out/sheet.png', ids.join(' '));
