// Uploads the rendered demos to Cloudflare R2, under an immutable versioned folder.
//   node upload.mjs          -> prints what would be uploaded (dry run)
//   node upload.mjs --go     -> uploads (needs `npx wrangler@4 login` once on this machine)
// Order: upload first, then merge the app change that points at this version.
// Never overwrite a published version: a restyle goes to a new VERSION.
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
import map from './catalog-map.js'; import { VERSION } from './version.js';
const BUCKET = 'reptor-media', go = process.argv.includes('--go');
const demos = Object.keys(map), missing = demos.filter((d) => !fs.existsSync(`out/${d}.webp`));
if (missing.length) { console.error('Render these first (npm run webp):', missing.join(', ')); process.exit(1); }
for (const d of demos) {
  const key = `${BUCKET}/demos/${VERSION}/${d}.webp`;
  const args = ['--yes', 'wrangler@4', 'r2', 'object', 'put', key, '--file', `out/${d}.webp`, '--remote',
    '--content-type', 'image/webp', '--cache-control', 'public, max-age=31536000, immutable'];
  if (!go) { console.log('would upload', key, `(${(fs.statSync(`out/${d}.webp`).size / 1024).toFixed(0)} KB)`); continue; }
  execFileSync('npx', args, { stdio: 'inherit', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
}
console.log(go ? `Uploaded ${demos.length} demos to ${BUCKET}/demos/${VERSION}` : `Dry run: ${demos.length} demos. Add --go to upload.`);
