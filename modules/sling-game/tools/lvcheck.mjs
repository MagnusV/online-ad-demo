// node tools/lvcheck.mjs <json fail> <indeksid komaga> : robot + andestavus valitud tasemetele
import { createRequire } from 'module';
import { readFileSync } from 'fs';
const require = createRequire(import.meta.url);
globalThis.Matter = require('matter-js');
require('../js/sling-engine.js');
const R = require('../js/sling-robot.js');
const L = JSON.parse(readFileSync(process.argv[2], 'utf8'));
for (const i of process.argv[3].split(',').map(Number)) {
  const t0 = Date.now(), r = R.check(L[i], { forgiveN: 16 });
  console.log(`${i + 1}. ${L[i].name}: paigal=${r.stable} ${r.won ? r.seq.length + '/' + r.shots : 'EI LÄBI'} ${r.score}p andestavus ${Math.round((r.forgiving || 0) * 100)}% nõrk-kaotab=${r.weakLoses} (${Math.round((Date.now() - t0) / 1000)} s)`);
}
