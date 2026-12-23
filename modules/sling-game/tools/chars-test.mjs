// node tools/chars-test.mjs : tegelaste olekud ja liidesed (oma joonistus, spriteleht)
import { chromium } from 'playwright';
const b = await chromium.launch();
let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'VIGA ') + m); if (!c) fail++; };
const p = await b.newPage({ locale: 'et-EE', viewport: { width: 1180, height: 740 } });
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
await p.goto('http://localhost:8125/index.html?tase=1&intro=0'); await p.waitForTimeout(400);
const res = await p.evaluate(async () => {
  window.__api.destroy(); document.querySelectorAll('.screen,#hud').forEach(e => e.style.visibility = 'hidden');
  const host = document.getElementById('game');
  // spriteleht: rida 0 punane (idle), rida 1 roheline (scared)
  const sh = document.createElement('canvas'); sh.width = 128; sh.height = 256;
  const x = sh.getContext('2d'); x.fillStyle = '#ff0000'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#00ff00'; x.fillRect(0, 128, 128, 128);
  const seen = { target: {}, projectile: {} };
  const api = Sling.mount(host, { levels: SLING_LEVELS, intro: false, characters: {
    'target:basic': { sheet: sh.toDataURL(), size: 128, anims: { idle: { row: 0, frames: 1 }, scared: { row: 1, frames: 1 } } },
    'projectile:basic': { draw: (ctx, info) => { seen.projectile[info.state] = 1; ctx.fillStyle = '#0000ff'; ctx.fillRect(-info.r, -info.r, info.r * 2, info.r * 2); } }
  } });
  await new Promise(r => setTimeout(r, 400));
  const pix = () => { const c = host.querySelector('canvas'), g = api.game, v = api.view, t = g.targets[1] || g.targets[0];
    const q = v.toScreen(t.position.x, t.position.y);
    const d = c.getContext('2d').getImageData(Math.round(q.x * (c.width / v.cw)), Math.round(q.y * (c.width / v.cw)), 1, 1).data; return [d[0], d[1], d[2]].join(','); };
  const idlePix = pix();
  // jälgime olekuid: ühendame target:basic jaoks ajutiselt draw-i, et olekuid lugeda
  const saveSheet = null;
  api.launch(-118, 70);
  let scaredPix = null, frames = 0, near = 0;
  await new Promise(res => { (function f() { frames++; const g = api.game; if (!scaredPix && g.state === 'fly') { const pr = g.current.body; const t = g.targets[1]; if (t && Math.hypot(t.position.x - pr.position.x, t.position.y - pr.position.y) < 300 && ++near >= 8) scaredPix = pix(); }   // 8 kaadrit lähedal: kaadrivahetuse haihtumine (90 ms) on läbi
    if (g.state === 'aim' || g.state === 'won' || g.state === 'lost' || frames > 600) res(); else requestAnimationFrame(f); })(); });
  return { idlePix, scaredPix, seen: Object.keys(seen.projectile), state: api.getState().state };
});
ok(res.idlePix === '255,0,0', `spriteleht: sihtmärk ootab -> rida 0 (${res.idlePix})`);
// kaadrivahetusel haihtub eelmine kaader 90 ms jooksul: lubame vähese punase segunemise
const sp = (res.scaredPix || '0,0,0').split(',').map(Number);
ok(sp[1] > 200 && sp[0] < 60 && sp[2] < 40, `spriteleht: kuul läheneb -> kardab, rida 1 (${res.scaredPix})`);
ok(['idle', 'fly', 'hit'].every(s => res.seen.includes(s)), `oma joonistus sai kuuli olekud: ${res.seen.join(', ')}`);
// sisseehitatud näod: sihtmärkide olekud ühe viske jooksul
const st = await p.evaluate(async () => {
  document.getElementById('game').innerHTML = '';
  const seen = {}; const host = document.getElementById('game');
  const api = Sling.mount(host, { levels: SLING_LEVELS, intro: false, characters: { 'target:basic': { draw: (ctx, info) => { seen[info.state] = 1; } }, 'target:soldier': { draw: (ctx, info) => { seen[info.state] = 1; } } } });
  await new Promise(r => setTimeout(r, 300));
  api.launch(-118, 70);
  await new Promise(res => { let n = 0; (function f() { n++; const s = api.game.state; if ((s === 'aim' || s === 'won' || s === 'lost') && n > 60 || n > 900) res(); else requestAnimationFrame(f); })(); });
  return Object.keys(seen);
});
ok(['idle', 'scared', 'ko'].every(s => st.includes(s)), `sihtmärgi olekud ühe viskega: ${st.join(', ')}`);
ok(errs.length === 0, `konsoolivead ${errs.length} ${errs.join(' | ')}`);
await b.close();
process.exit(fail ? 1 : 0);
