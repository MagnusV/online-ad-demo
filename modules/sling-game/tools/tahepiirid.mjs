// node tools/tahepiirid.mjs <mangija.json,...> <robot.log,...> [kirjuta] : tähepiirid mudelmängija (tavamangija.mjs) ja roboti (tahed.mjs) tulemustest.
// 2 tähte = umbes pool võitudest, 3 tähte = parim viiendik, aga mitte üle 75% ja 92% parimast teadaolevast tulemusest.
import { createRequire } from 'module';
import { readFileSync, writeFileSync } from 'fs';
const require = createRequire(import.meta.url); globalThis.Matter = require('matter-js');
const T = require('../js/sling-engine.js').DEFAULTS.scoreTarget, L = require('../js/levels.js');
const G = Object.assign({}, ...process.argv[2].split(',').map(f => JSON.parse(readFileSync(f, 'utf8')))), R = {};
process.argv[3].split(',').forEach(f => readFileSync(f, 'utf8').trim().split('\n').forEach(l => { const j = JSON.parse(l); R[j.n] = j; }));
const file = new URL('../js/levels.js', import.meta.url), D = [0, 0, 0], round = v => Math.round(v / 500) * 500; let src = readFileSync(file, 'utf8');
L.forEach((l, i) => {
  const g = G[i], w = g.filter(x => x.win).map(x => x.score).sort((a, b) => a - b), q = p => w[Math.min(w.length - 1, Math.floor(p * w.length))];
  const top = Math.max(R[i + 1].score, q(0.95)), s2 = Math.max(l.targets.length * T + 1000, round(Math.min(top * 0.75, q(0.45)))), s3 = Math.max(s2 + 2000, round(Math.min(top * 0.92, q(0.82))));
  const st = w.map(v => 1 + (v >= s2) + (v >= s3)); st.forEach(s => D[s - 1]++);
  console.log(`${i + 1} ${l.name}: võit ${Math.round(100 * w.length / g.length)}%, robot ${R[i + 1].score}, piirid ${s2} / ${s3}, tähti võidul ${(st.reduce((a, b) => a + b, 0) / st.length).toFixed(2)}`);
  src = src.replace(new RegExp(`(name: '${l.name}',\\n[^\\n]*\\n\\s*stars: )\\[[^\\]]*\\]`), `$1[1, ${s2}, ${s3}]`);
});
const n = D[0] + D[1] + D[2]; console.log('võitudest 1 / 2 / 3 tähte:', D.map(d => Math.round(100 * d / n) + '%').join(' / '), 'keskmine', ((D[0] + 2 * D[1] + 3 * D[2]) / n).toFixed(2));
if (process.argv[4] === 'kirjuta') { writeFileSync(file, src); console.log('kirjutatud js/levels.js'); }
