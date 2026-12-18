// Ava lukk: loogika test ilma brauserita. Käivita: node modules/lockmaze-game/test.mjs
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const win = { AdModules: { Core: { escapeHtml: s => s } } };
new Function('window', readFileSync(join(here, 'lockmaze-game.js'), 'utf8'))(win);
const E = win.AdModules.LockMazeGame.engine;
let fails = 0;
const ok = (c, m) => { if (!c) { fails += 1; console.log('  VIGA  ' + m); } };

for (const [name, L] of Object.entries(E.LOCKS)) {
  const map = E.solveMap(L);
  const reach = map.dist.reduce((n, d) => n + (d >= 0), 0);
  let max = 0;
  map.dist.forEach(d => { if (d > max) max = d; });
  const pars = {};
  for (let t = 0; t < 2000; t += 1) {
    const s = E.scramble(L);
    pars[s.par] = (pars[s.par] || 0) + 1;
    ok(s.turn[0] !== 0, name + ': välimine ketas on algul paigas');
    ok(s.par >= L.par[0] && s.par <= L.par[1], name + ': par vahemikust väljas');
    // Vihjeid järgides peab lukk avanema täpselt par käiguga
    let st = s.turn, n = 0, m;
    while ((m = E.bestMove(L, st)) && n < 20) { st = E.applyMove(L, st, m.ring, m.steps); n += 1; }
    ok(n === s.par && st.every(v => ((v % 8) + 8) % 8 === 0), name + ': vihjed ei lahenda par käiguga');
  }
  console.log(name.padEnd(8), 'lahendatavaid seise', reach, 'raskeim', max, 'algseisude par', JSON.stringify(pars));
}
for (const [name, lv] of Object.entries(E.LEVELS)) ok(lv.locks.length === 4 && lv.locks.every(k => E.LOCKS[k]), name + ': tase viitab puuduvale lukule');
console.log(fails ? fails + ' viga' : 'Kõik korras.');
process.exit(fails ? 1 : 0);
