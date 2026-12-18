// node tools/shots.mjs <taseme nr> '<kuulid json>' : andestavus teise kuulide järjekorraga
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
globalThis.Matter = require('matter-js');
require('../js/sling-engine.js');
const L = require('../js/levels.js'), R = require('../js/sling-robot.js');
const lvl = JSON.parse(JSON.stringify(L[+process.argv[2] - 1])); lvl.shots = JSON.parse(process.argv[3]);
const r = R.check(lvl, { forgiveN: 24 });
console.log(`tase ${process.argv[2]} ${process.argv[3].padEnd(40)} ${r.won ? r.seq.length + '/' + r.shots : 'X'} ${r.stars}★ andestavus ${Math.round(r.forgiving * 100)}%`);
