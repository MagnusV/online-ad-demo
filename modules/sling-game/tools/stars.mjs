// node tools/stars.mjs <json> [indeksid komaga] : tähtede piirid roboti parima tulemuse järgi, kirjutab js/levels.js.
// Indeksitega arvutab ainult need tasemed, teised jäävad oma tähtedega.
import { createRequire } from 'module';
import { readFileSync, writeFileSync } from 'fs';
const require = createRequire(import.meta.url);
globalThis.Matter = require('matter-js');
const Sling = require('../js/sling-engine.js');
const R = require('../js/sling-robot.js');
const L = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const D = Sling.DEFAULTS;
const only = process.argv[3] ? process.argv[3].split(',').map(Number) : null;
for (const [li, l] of L.entries()) {
  if (only && !only.includes(li)) continue;
  delete l.stars;
  const r = R.check(l, { forgiveN: 0 });
  const win = l.targets.length * D.scoreTarget;
  const s2 = Math.max(win + 2000, Math.floor(r.score * 0.75 / 1000) * 1000), s3 = Math.max(s2 + 3000, Math.floor(r.score * 0.92 / 1000) * 1000);
  l.stars = [1, s2, s3];
  console.log(`${l.name}: robot ${r.score} -> tähed ${l.stars.join(' / ')}`);
}
const val = (v) => typeof v === 'string' ? `'${v}'` : Array.isArray(v) ? '[' + v.map(val).join(', ') + ']' : v && typeof v === 'object' ? '{ ' + Object.entries(v).map(([k, x]) => `${k}: ${val(x)}`).join(', ') + ' }' : String(v);
const f = (o) => '{ ' + Object.entries(o).map(([k, v]) => `${k}: ${val(v)}`).join(', ') + ' }';
let out = `/* Tasemed. Kõik on andmed, mootorit muutma ei pea.
 * x = kaugus vasakult (maailm on 1600 lai), y = keha keskpunkti kõrgus maast.
 * mat: wood | glass | stone | fixed | tnt (lõhkekast, plahvatab purunedes, ahelas) | barrel (tünn, väike plahvatus) | fuel (kütusetünn, suur plahvatus).
 * fence (elektriaed, tasemed 22, 24, 25: kuul kaotab kiirust, raske kuul ja pomm lähevad läbi).
 * hang: { x, y } rippuv plokk, köis kinnitub punkti (x, y) ja plokk kiigub (tase 15 kivi, tase 20 ja 25 tünn).
 * shape: rect (vaikimisi) | tri (kolmnurk) | wedge (kiil, flip: true peegeldab) | onion (sibulkuppel) | circle (ratas/rahn, läbimõõt w) | frame (õõnes raam, t = seina paksus).
 * angle: kalle kraadides. terrain: maastik, kumerad hulknurgad pts: [[x, kõrgus], ...] (künkad, astmed, õhus saared).
 * shots: kuulide järjekord. basic, heavy (tugev kivi vastu), split (jaguneb, tugev klaasi vastu),
 *   boost (flamingo: muneb, muna plahvatab all, lind sööstab edasi; tugev puidu vastu), bomb (plahvatab puudutusest või löögist).
 * stars: punktid 1, 2 ja 3 tähe jaoks (tools/stars.mjs arvutab roboti parima tulemuse järgi).
 * Õppimiskõver: 1 sihtimine, 2 torni ümberlükkamine, 3 split, 4 boost, 5 heavy, 6 bomb, 7 kuni 10 segud,
 *   10 tünnid, 11 maastik, 12 lõhkekast, 13 rahn, 14 kolmnurgad ja kiilud, 15 raamid ja rippuv kivi, 16 saar, 17 kuni 19 segud, 20 kütusetünn, 21 kuni 24 segud, 25 rippuv kütusetünn, 26 boss.
 */
(function (root) {
  var LEVELS = [
`;
out += L.map(l => `    {
      name: '${l.name}',
      shots: [${l.shots.map(s => `'${s}'`).join(', ')}],
      stars: [${l.stars.join(', ')}],${l.water ? `
      water: ${val(l.water)},` : ''}${l.news ? `
      news: { won: ${val(l.news.won)}, lost: ${val(l.news.lost)} },` : ''}${l.terrain ? `
      terrain: [
${l.terrain.map(t => '        ' + f(t)).join(',\n')}
      ],` : ''}
      blocks: [
${l.blocks.map(b => '        ' + f(b)).join(',\n')}
      ],
      targets: [
${l.targets.map(t => '        ' + f(t)).join(',\n')}
      ]
    }`).join(',\n');
out += `
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;
  root.SLING_LEVELS = LEVELS;
})(typeof window !== 'undefined' ? window : globalThis);
`;
writeFileSync(new URL('../js/levels.js', import.meta.url), out);
console.log('kirjutatud js/levels.js,', L.length, 'taset');
