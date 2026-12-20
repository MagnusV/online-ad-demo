// node tools/plateau.mjs <sisend.json> <väljund.json> : paneb maastikuta tasemetel ehitiste alla lumise mullaplatoo (kumer trapets)
// Ehitised rühmitatakse x järgi (vahe alla 160 = sama platoo), igale rühmale oma kõrgus. Kõik rühma plokid ja vastased tõusevad platoo kõrguse võrra.
import { readFileSync, writeFileSync } from 'fs';
const L = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const HS = [60, 110, 80, 140], GAP = +(process.argv[4] || 70);
L.forEach((l, li) => {
  if ((l.terrain && l.terrain.length) || l.water) return;
  const items = l.blocks.map(b => ({ o: b, a: b.x - b.w / 2, b: b.x + b.w / 2 })).concat(l.targets.map(t => ({ o: t, a: t.x - 30, b: t.x + 30 })));
  items.sort((p, q) => p.a - q.a);
  const groups = [];
  for (const it of items) { const g = groups[groups.length - 1]; if (g && it.a - g.b < GAP) { g.b = Math.max(g.b, it.b); g.items.push(it); } else groups.push({ a: it.a, b: it.b, items: [it] }); }
  l.terrain = [];
  groups.forEach((g, gi) => {
    const top = Math.max(...g.items.map(it => it.o.h ? it.o.y + it.o.h / 2 : it.o.y + 30));
    let H = li === 0 ? 40 : HS[(li + gi) % HS.length];
    H = Math.min(H, Math.max(30, 520 - top));
    const side = Math.round(H * 0.7 + 20), a = Math.round(g.a - 20), b = Math.round(g.b + 20);
    l.terrain.push({ pts: [[a - side, 0], [a, H], [b, H], [b + side, 0]] });
    g.items.forEach(it => { it.o.y = Math.round((it.o.y + H) * 10) / 10; });
  });
});
writeFileSync(process.argv[3], JSON.stringify(L));
console.log('valmis');
