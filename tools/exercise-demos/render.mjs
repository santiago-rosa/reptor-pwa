// Usage: node render.mjs sheet  -> key-pose PNGs for review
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
  if (mode === 'sheet') {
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
