// node tools/tahed.mjs <plokikordaja> <kuul> [tasemed] : roboti parim tulemus antud punktisüsteemiga (tähepiiride võrdlemiseks, faile ei muuda)
import { createRequire } from 'module';
const require = createRequire(import.meta.url); globalThis.Matter = require('matter-js');
const Sling = require('../js/sling-engine.js'), R = require('../js/sling-robot.js'), L = require('../js/levels.js'), D = Sling.DEFAULTS, k = +process.argv[2], s = +process.argv[3], only = process.argv[4] ? process.argv[4].split(',').map(Number) : L.map((_, i) => i + 1);
Object.keys(D.scoreMat).forEach(m => D.scoreMat[m] *= k); D.scoreShotLeft = s;
for (const n of only) { const r = R.check(L[n - 1], { forgiveN: 0 }); console.log(JSON.stringify({ n, k, s, score: r.score, won: r.won, used: r.seq.length })); }
