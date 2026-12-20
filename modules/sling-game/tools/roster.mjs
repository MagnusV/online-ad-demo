// node tools/roster.mjs <sisend.json> <väljund.json> : vastaste jaotus tasemetele.
// Igal tasemel 1 kuni 2 nimega tegelast ja 2 kuni 4 sõdurit (type 'soldier', who 'foe-9'). Uus tegelane iga 3 kuni 4 taseme järel,
// Putin (foe-5) ainult tasemetel 10, 20, 26, kindral (tough) on alati Gerassimov (foe-3). Puuduvad sõdurid pannakse vabale pinnale.
// Sisend peab olema sõduriteta seis (kõik vastased tavalise raadiusega), sest sõduriks muutmine langetab y-d 6 px võrra.
import { readFileSync, writeFileSync } from 'fs';
const L = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const INTRO = { 1: 'foe-1', 4: 'foe-6', 7: 'foe-3', 11: 'foe-2', 14: 'foe-4', 17: 'foe-7', 21: 'foe-8' };
const PUTIN = [10, 20, 26], R_T = 26, R_S = 20;
let pool = [], rot = 0;
// vaba koht: ristkülikud plokkidest ja ringid vastastest, kontroll kattuvuse vastu
function boxes(l) { return l.blocks.map(b => ({ x0: b.x - b.w / 2, x1: b.x + b.w / 2, y0: b.y - b.h / 2, y1: b.y + b.h / 2 })).concat(l.targets.map(t => ({ x0: t.x - 28, x1: t.x + 28, y0: t.y - 28, y1: t.y + 28 }))); }
function free(l, x, y) { return boxes(l).every(q => x + R_S + 3 < q.x0 || x - R_S - 3 > q.x1 || y + R_S + 2 < q.y0 || y - R_S >= q.y1 - 0.5); }
function supportAt(l, x) {   // pinnad, millele saab seista: maa, platoo pealmine külg, horisontaalse ploki pealmine külg
  const s = [0];
  (l.terrain || []).forEach(t => { const p = t.pts; if (p.length === 4 && p[1][1] === p[2][1] && x > p[1][0] + R_S && x < p[2][0] - R_S && p[0][1] === 0) s.push(p[1][1]); });
  l.blocks.forEach(b => { if (b.w > b.h && !b.shape && x > b.x - b.w / 2 + R_S * 0.6 && x < b.x + b.w / 2 - R_S * 0.6) s.push(b.y + b.h / 2); });
  return s;
}
function placeSoldier(l) {
  const xs = l.blocks.map(b => b.x).concat(l.targets.map(t => t.x)), x0 = Math.min(...xs) - 120, x1 = Math.min(1560, Math.max(...xs) + 120);
  const cand = [];
  for (let x = x0; x <= x1; x += 10) for (const h of supportAt(l, x)) {
    const y = h + R_S;
    // maapinnal ainult siis, kui seal pole platood (muidu oleks platoo sees)
    const inTerrain = (l.terrain || []).some(t => { const p = t.pts; return x > p[0][0] - R_S && x < p[3][0] + R_S && h < p[1][1]; });
    if (!inTerrain && free(l, x, y)) cand.push({ x, y, h });
  }
  if (!cand.length) return null;
  cand.sort((a, b) => b.h - a.h || Math.abs(a.x - 1250) - Math.abs(b.x - 1250));   // eelistab kõrgemaid pindu (ehitise sees/peal)
  const c = cand[0]; const t = { x: c.x, y: Math.round(c.y * 10) / 10, type: 'soldier', who: 'foe-9' }; l.targets.push(t); return t;
}
L.forEach((l, i) => {
  const lv = i + 1, fresh = INTRO[lv];
  if (fresh && fresh !== 'foe-3') pool.push(fresh);
  l.targets.forEach(t => { delete t.who; delete t.slot; if (t.type === 'soldier') delete t.type; });
  const tough = l.targets.filter(t => t.type === 'tough'), rest = l.targets.filter(t => t.type !== 'tough').sort((a, b) => b.y - a.y);
  tough.forEach(t => { t.who = 'foe-3'; });
  const nNamed = Math.max(1, Math.min(2, (l.targets.length >= 4 ? 2 : 1))) - tough.length;
  const head = PUTIN.includes(lv) ? 'foe-5' : (fresh && fresh !== 'foe-3' ? fresh : null);
  let named = 0;
  rest.forEach(t => {
    if (named < Math.max(0, nNamed) || (tough.length === 0 && named === 0)) { t.who = named === 0 && head ? head : pool[rot++ % pool.length]; named++; }
    else { t.type = 'soldier'; t.who = 'foe-9'; t.y = Math.round((t.y - (R_T - R_S)) * 10) / 10; }   // väiksem raadius: seisab samal pinnal
  });
  if (PUTIN.includes(lv) && !l.targets.some(t => t.who === 'foe-5')) { const s0 = rest.find(t => t.type === 'soldier'); if (s0) { delete s0.type; s0.who = 'foe-5'; s0.y += R_T - R_S; } }
  let sol = l.targets.filter(t => t.type === 'soldier');
  while (sol.length > 4) { const low = sol.sort((a, b) => a.y - b.y)[0]; l.targets.splice(l.targets.indexOf(low), 1); sol = l.targets.filter(t => t.type === 'soldier'); }
  while (sol.length < 2) { if (!placeSoldier(l)) break; sol = l.targets.filter(t => t.type === 'soldier'); }
});
writeFileSync(process.argv[3], JSON.stringify(L));
L.forEach((l, i) => console.log(i + 1, l.targets.map(t => t.who === 'foe-9' ? 's' : t.who).join(' ')));
