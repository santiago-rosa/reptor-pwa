// Full-size start/end pairs for a few ids: node pair.mjs id1,id2 -> out/pair.png
import fs from 'node:fs'; import { PNG } from 'pngjs';
const ids = process.argv[2].split(','), N = 360, W = N * 2, out = new PNG({ width: W, height: N * ids.length });
ids.forEach((id, r) => ['a', 'b'].forEach((t, c) => { const p = PNG.sync.read(fs.readFileSync(`out/${id}-${t}.png`));
  for (let y = 0; y < N; y++) p.data.copy(out.data, ((r * N + y) * W + c * N) * 4, y * N * 4, (y + 1) * N * 4); }));
fs.writeFileSync('out/pair.png', PNG.sync.write(out));
