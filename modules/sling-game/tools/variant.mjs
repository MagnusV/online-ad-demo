// node tools/variant.mjs '<json seaded>' : andestavus kõigil tasemetel antud füüsikaga
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
globalThis.Matter = require('matter-js');
const Sling = require('../js/sling-engine.js');
const L = require('../js/levels.js'), R = require('../js/sling-robot.js');
const o = JSON.parse(process.argv[2] || '{}');
for (const k in o) { if (k === 'glassHp') Sling.DEFAULTS.materials.glass.hp = o[k]; else Sling.DEFAULTS[k] = o[k]; }
const out = L.map((l, i) => { const r = R.check(l, { forgiveN: 24 }); return `${i + 1}:${r.won ? r.seq.length + '/' + r.shots : 'X'} ${Math.round(r.forgiving * 100)}%`; });
console.log(process.argv[2].padEnd(48), out.join('  '));
