// Least-squares circle through a link's moving end (y, z): where its pivot should be to stay rigid.
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal','--allow-file-access-from-files'] });
const p = await b.newPage(); await p.goto('file://' + process.cwd() + '/render.html'); await p.waitForFunction('window.ready');
const [id, li] = [process.argv[2], +process.argv[3]], len = await p.evaluate((id) => loop(id), id), pts = [];
for (let i = 0; i < 40; i++) pts.push((await p.evaluate((id, s) => probe(id, s), id, (len * i) / 40)).links[li].b);
// Solve y² + z² + D y + E z + F = 0
let S = Array.from({ length: 3 }, () => [0, 0, 0, 0]);
for (const [, y, z] of pts) { const r = [y, z, 1], rhs = -(y * y + z * z); for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) S[i][j] += r[i] * r[j]; S[i][3] += r[i] * rhs; } }
for (let i = 0; i < 3; i++) { const piv = S[i][i]; for (let j = i; j < 4; j++) S[i][j] /= piv; for (let k = 0; k < 3; k++) if (k !== i) { const f = S[k][i]; for (let j = i; j < 4; j++) S[k][j] -= f * S[i][j]; } }
const [D, E] = [S[0][3], S[1][3]], c = [-D / 2, -E / 2], rs = pts.map(([, y, z]) => Math.hypot(y - c[0], z - c[1]));
console.log('pivot y', c[0].toFixed(3), 'z', c[1].toFixed(3), 'radius', Math.min(...rs).toFixed(3), '-', Math.max(...rs).toFixed(3));
await b.close();
