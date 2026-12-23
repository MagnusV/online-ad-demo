// node tools/design.mjs <json> <indeksid> : taseme disaini kontroll robotiga.
// 1) raskus: vähim visete arv ja andestavus; 2) mõistatus: võtmetegelane asendatakse NAFO-ga (basic), robot proovib uuesti.
// Mõistatus kehtib, kui ilma võtmetegelaseta robot ei võida või vajab rohkem viskeid või andestavus langeb vähemalt poole võrra.
import { createRequire } from 'module';
import { readFileSync } from 'fs';
const require = createRequire(import.meta.url);
globalThis.Matter = require('matter-js');
require('../js/sling-engine.js');
const R = require('../js/sling-robot.js');
const L = JSON.parse(readFileSync(process.argv[2], 'utf8'));
// võtmetegelane tasemel (1-põhine): see tegelane peab olema vajalik
export const KEY = { 3: 'split', 4: 'boost', 5: 'heavy', 6: 'bomb', 12: 'basic', 20: 'heavy', 22: 'heavy', 24: 'heavy' };
// eesmärk peatüki kaupa: vähim visete arv
const GOAL = i => i === 16 ? 1 : i < 7 ? 1 : i < 13 ? (i === 9 ? 2 : 1) : 2;
for (const i of process.argv[3].split(',').map(Number)) {
  const t0 = Date.now(), r = R.check(L[i], { forgiveN: 12 }), lv = i + 1, key = KEY[lv];
  let out = `${lv}. ${L[i].name}: ${r.won ? r.seq.length + '/' + r.shots : 'EI LÄBI'} andestavus ${Math.round((r.forgiving || 0) * 100)}% (eesmärk vähemalt ${GOAL(i)} viset${r.won && r.seq.length < GOAL(i) ? ', LIIGA KERGE' : ''})`;
  if (key && L[i].shots.includes(key) && key !== 'basic') {
    const l2 = JSON.parse(JSON.stringify(L[i])); l2.shots = l2.shots.map(s => s === key ? 'basic' : s);
    const r2 = R.check(l2, { forgiveN: 12 });
    const need = !r2.won || r2.seq.length > r.seq.length || (r2.forgiving || 0) <= (r.forgiving || 0) / 2;
    out += ` | ilma ${key}: ${r2.won ? r2.seq.length + '/' + r2.shots + ' andestavus ' + Math.round((r2.forgiving || 0) * 100) + '%' : 'EI LÄBI'} -> mõistatus ${need ? 'OK' : 'EI'}`;
  }
  console.log(out + ` (${Math.round((Date.now() - t0) / 1000)} s)`);
}
