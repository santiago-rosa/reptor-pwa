// Resolves catalog-map.js against the catalog and writes out/demo-map.json ({ exerciseId: demoId }).
// Fails on any name that isn't in the catalog, so a typo can't silently drop a demo.
import fs from 'node:fs'; import map from './catalog-map.js';

const seed = fs.readFileSync(new URL('../../supabase/seed.sql', import.meta.url), 'utf8');
const ids = new Map([...seed.matchAll(/\('([0-9a-f-]{36})', '((?:[^']|'')*)'/g)].map((m) => [m[2].replace(/''/g, "'"), m[1]]));
const out = {}, missing = [];
for (const [demo, names] of Object.entries(map)) for (const n of names) {
  if (ids.has(n)) out[ids.get(n)] = demo; else missing.push(`${demo}: ${n}`);
}
if (missing.length) { console.error('Not in the catalog:\n  ' + missing.join('\n  ')); process.exit(1); }
fs.mkdirSync('out', { recursive: true }); fs.writeFileSync('out/demo-map.json', JSON.stringify(out, null, 1) + '\n');
console.log(`${Object.keys(out).length} catalog exercises -> ${Object.keys(map).length} demos (out/demo-map.json)`);
