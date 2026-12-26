// node tools/vead-test.mjs : auditi vead, mis ei tohi tagasi tulla: lõpukaardi taimer, mitu sõrme, pointercancel, heli peidetud vahekaardil, rikutud salvestus.
import { chromium } from 'playwright';
const URL = 'http://localhost:8125/index.html', b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'VIGA ') + m); if (!c) fail++; };
const errs = [];
async function page(q, w = 1180, h = 740, ls = {}) {
  const p = await b.newPage({ locale: 'et-EE', viewport: { width: w, height: h } });
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.addInitScript(o => { if (!sessionStorage.ls) { sessionStorage.ls = 1; for (const k in o) localStorage.setItem(k, o[k]); } }, ls);
  await p.goto(URL + (/pidu=/.test(q) ? q : q + (q ? '&' : '?') + 'pidu=0')); await p.waitForTimeout(500); return p;   // uue aasta teema ainult oma testis
}
const scr = p => p.evaluate(() => (document.querySelector('.screen.on') || {}).id || ''), state = p => p.evaluate(() => __api.game.state);
const win = p => p.evaluate(() => __api.winNow()), won = p => p.waitForFunction(() => /won|lost/.test(__api.game.state), null, { timeout: 15000 });
const lose = p => p.evaluate(() => { const g = __api.game; g.queue.length = 0; __api.launch(-30, 5); });

/* 1. lõpukaart */
{
  let p = await page('?tase=2&intro=0'); await win(p); await won(p); await p.keyboard.press('r'); await p.waitForTimeout(2300);
  ok(await scr(p) === '' && await state(p) === 'aim', '1: võit ja kohe R: kaarti ei tule, tase on värske');
  await lose(p); await p.waitForFunction(() => __api.game.state === 'lost', null, { timeout: 20000 }); await p.keyboard.press('r'); await p.waitForTimeout(2300);
  ok(await scr(p) === '' && await state(p) === 'aim', '1: kaotus ja kohe R: kaarti ei tule');
  await win(p); await won(p); await p.click('#pauseB'); await p.click('#toSelect1'); await p.waitForTimeout(2300);
  ok(await scr(p) === 'select', '1: võit, paus, Tasemed: valik jääb ette'); await p.close();
  p = await page('?tase=2&intro=0'); await win(p); await won(p); await p.click('#pauseB'); await p.waitForTimeout(2300);
  ok(await scr(p) === 'pause', '1: võit ja paus: kaart ootab'); await p.click('#resumeB'); await p.waitForTimeout(1200);
  ok(await scr(p) === 'end', '1: pärast jätkamist tuleb kaart'); await p.close();
  p = await page('?tase=26&intro=0'); await win(p); await won(p); await p.click('#pauseB'); await p.click('#toSelect1'); await p.waitForTimeout(3000);
  ok(await scr(p) === 'select', '1: tase 26 võidetud ja menüüsse: finaal ei käivitu'); await p.close();
  p = await page('?tase=26&intro=0'); await win(p); await won(p); await p.waitForTimeout(3000);
  ok(await scr(p) === 'finale', '1: tase 26 võidetud: finaal tuleb'); await p.close();
}
/* 2. mitu sõrme, 3. pointercancel */
{
  const p = await page('?tase=1&intro=0', 844, 390);
  const ev = (type, id, x, y) => p.evaluate(([type, id, x, y]) => document.querySelector('#game canvas').dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: id === 5 })), [type, id, x, y]);
  const pull = () => p.evaluate(() => __api.pull ? [Math.round(__api.pull.x), Math.round(__api.pull.y)] : null);
  await p.waitForFunction(() => __api.game.state === 'aim' && !__api.loading, null, { timeout: 5000 }); await p.waitForTimeout(600);
  await ev('pointerdown', 5, 400, 200); await ev('pointermove', 5, 360, 215); const a = await pull();
  ok(a && a[0] < -20, `2: tõmme algab (${a})`);
  await ev('pointerdown', 6, 700, 100); await ev('pointermove', 6, 500, 300); ok(String(await pull()) === String(a), '2: teine sõrm ei nihuta tõmmet');
  await ev('pointerup', 6, 500, 300); ok(await state(p) === 'aim' && String(await pull()) === String(a), '2: teise sõrme tõstmine ei lase');
  await ev('pointercancel', 5, 360, 215); await p.waitForTimeout(200);
  ok(await state(p) === 'aim' && await p.evaluate(() => __api.game.shotsUsed) === 0 && await pull() === null, '3: pointercancel ei lase, tõmme kaob');
  await ev('pointerdown', 7, 400, 200); await ev('pointermove', 7, 340, 220); await ev('pointerup', 7, 340, 220); await p.waitForTimeout(100);
  ok(await p.evaluate(() => __api.game.shotsUsed) === 1, '2: pärast seda laseb üks sõrm tavaliselt'); await p.close();
}
/* 4. heli peidetud vahekaardil */
{
  const hide = (p, h) => p.evaluate(h => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, h);
  const p = await page('?test=1'), au = () => p.evaluate(() => [__audio.state(), __audio.time()]);
  await p.click('#startB'); await p.waitForFunction(() => __audio.state() === 'running', null, { timeout: 5000 });
  await hide(p, true); await p.waitForTimeout(300); const h1 = await au(); await p.waitForTimeout(500); const h2 = await au();
  ok(h1[0] === 'suspended' && h1[1] === h2[1], `4: peidetuna heli seisab (${h1[0]})`);
  await hide(p, false); await p.waitForTimeout(400); ok((await au())[0] === 'running', '4: tagasi tulles heli jätkub');
  await p.evaluate(() => __audio.setMuted(true)); await hide(p, true); await p.waitForTimeout(200); await hide(p, false); await p.waitForTimeout(300);
  ok((await au())[0] === 'suspended', '4: vaigistatuna heli ei ärka'); await p.evaluate(() => __audio.setMuted(false)); await p.waitForTimeout(300); ok((await au())[0] === 'running', '4: heli sisse lülitades jätkub');
  // finaal: pilt ja muusika koos ka pärast pausi
  await p.evaluate(() => document.getElementById('finaleB').click()); await p.waitForFunction(() => window.__fin && __fin.time > 1.5, null, { timeout: 15000 });
  const d = async () => { const v = []; for (let i = 0; i < 5; i++) { v.push(await p.evaluate(() => __fin.time - __audio.time())); await p.waitForTimeout(260); } return v.sort((a, b) => a - b)[2]; }, d0 = await d(); await hide(p, true); await p.waitForTimeout(2500); await hide(p, false); await p.waitForTimeout(900); const d1 = await d();
  ok(Math.abs(d1 - d0) < 0.09, `4: finaalis pilt ja muusika koos (nihe ${(d1 - d0).toFixed(3)} s)`); await p.close();
}
/* 5. rikutud salvestus */
for (const [n, ls] of [['best = {}', { 'angry-kremlins:best': '{}' }], ['best = 5', { 'angry-kremlins:best': '5' }], ['best sees prügi', { 'angry-kremlins:best': '["x",null,99]' }], ['seen = {}', { 'angry-kremlins:seen': '{"a":1}' }], ['stats = {}', { 'angry-kremlins:stats': '{}' }], ['stats = []', { 'angry-kremlins:stats': '[1]' }], ['stats.lv vigane', { 'angry-kremlins:stats': '{"starts":3,"lv":{"0":null,"1":7}}' }], ['mitte JSON', { 'angry-kremlins:best': '{{', 'angry-kremlins:seen': '{{', 'angry-kremlins:stats': '{{' }]]) {
  const k = errs.length, p = await page('', 1180, 740, ls); await p.click('#startB'); const s = await scr(p); await p.click('#levels button:nth-of-type(1)'); await p.waitForTimeout(700);
  ok(s === 'select' && await scr(p) === '' && errs.length === k, `5: ${n}: mäng käivitub ${errs.slice(k).join(' | ')}`); await p.close();
}
/* B: raskus ja punktid */
{
  const p = await page('?tase=26', 1180, 740, { 'angry-kremlins:stats': '{"starts":9,"wins":4,"lv":{"0":{"starts":3,"wins":2,"losses":1,"best":55000}}}' });
  const q = await p.evaluate(() => ({ sl: Sling.DEFAULTS.scoreShotLeft, rb: Sling.DEFAULTS.bossRebuild.length, lives: SLING_LEVELS[25].targets.find(t => t.type === 'boss').lives, bad: SLING_LEVELS.filter(l => !(l.stars[1] > l.targets.length * Sling.DEFAULTS.scoreTarget && l.stars[2] > l.stars[1])).map(l => l.name) }));
  ok(q.sl === 5000 && !q.bad.length, `7: kuul 5000, piirid kasvavad ja pelgast võidust ei piisa (${q.bad.join(',')})`);
  ok(q.lives === 4 && q.rb === q.lives - 1, `6: bossil ${q.lives} elu, ümberehitusi ${q.rb}`);
  await p.waitForTimeout(500); await p.evaluate(() => window.__api.launch(-60, 10)); await p.waitForTimeout(700);
  const v = await p.evaluate(() => JSON.parse(localStorage.getItem('angry-kremlins:stats')));
  ok(v.sc === 2 && v.lv[0].wins === 2 && v.lv[0].best === 0, '7: vana punktisüsteemi rekord läheb nulli, võidud jäävad'); await p.close();
}
/* nimi ja välimus */
for (const [w, h] of [[1180, 740], [390, 780], [360, 640], [844, 390]]) {
  const p = await page('', w, h); await p.waitForFunction(() => document.querySelector('.lg.done'), null, { timeout: 9000 });
  const r = await p.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(), l = q('.lg'), s = q('#startB'), t = q('#langs'); return { ti: document.title, two: !!document.querySelector('.lp.two'), l: [l.left, l.top, l.right], bot: t.bottom, sub: q('#sub').bottom, s: s.top, sn: getComputedStyle(document.querySelector('#startB'), '::before').borderImageSource }; });
  ok(r.ti === 'Angry Kremlins 2' && r.two && /lumi-nupp/.test(r.sn), `${w}x${h}: nimi, number 2 logos ja lumi nupul`);
  ok(r.l[0] >= 0 && r.l[1] >= 0 && r.l[2] <= w && r.bot <= h && r.s >= r.sub, `${w}x${h}: avakuva mahub (logo ${r.l.map(Math.round)}, all ${Math.round(r.bot)})`); await p.close();
}
// kaardi hang: kaardi laiune, istub ülaservas, mahub ekraanile ega kao kerides
for (const [w, h] of [[1180, 740], [390, 780], [360, 640], [844, 390]]) {
  const p = await page('?test=1', w, h); await p.click('#startB'); await p.waitForTimeout(700); await p.evaluate(() => { document.querySelector('#select .card').scrollTop = 200; });
  const r = await p.evaluate(() => { const c = document.querySelector('#select .card').getBoundingClientRect(), q = document.querySelector('#select .cap').getBoundingClientRect(); return [q.width - c.width, q.left - c.left, q.top - c.top, c.top, c.bottom].map(Math.round); });
  ok(r[0] === -2 && r[1] === 1 && r[2] === 0 && r[3] >= 14 && r[4] <= h, `${w}x${h}: kaardi hang on paigas (${r})`); await p.close();
}
// pilti ei peegeldata ega keerata lamedalt ümber: tagasi lendav kuul on sama pidi, rahatäht ei lähe kitsaks
{
  const p = await page('?tase=1'); await p.waitForTimeout(1500); const r = await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = c.height = 400; const g = c.getContext('2d'), D = g.drawImage; let neg = 0, n = 0; g.drawImage = function (...a) { const m = g.getTransform(); n++; if (m.a * m.d - m.b * m.c < 0) neg++; return D.apply(g, a); };
    const out = {}; for (const k of ['boost', 'egg', 'basic', 'heavy', 'split', 'bomb']) { const cnt = []; for (const dir of [1, -1]) { neg = n = 0; for (let t = 0; t < 40; t++) { SlingRig.draw(g, 'projectile:' + k, { state: 'fly', t, hp: 1, r: 40, tension: 0, look: { x: dir, y: 0.2 }, id: 'peegel' + k + dir }, 200, 200, 0, t); if (t % 10 === 0) await new Promise(r => setTimeout(r, 30)); } cnt.push(neg); } out[k] = cnt; } return out; });
  ok(Object.values(r).every(v => v[1] <= v[0]), 'kuuli pilti ei peegeldata ' + JSON.stringify(r)); await p.close();
}
// avalogo: müüritüki stiil ei tohi minna logo läike peale (punane siluett üle logo), mahajäävad tellised on enne lööki peidus
{
  const p = await page(''); await p.waitForTimeout(700); const v = await p.evaluate(() => { const s = document.querySelector('.lg .shine'), w = document.querySelector('.lp.b0'); return [s ? getComputedStyle(s).boxShadow : 'none', getComputedStyle(w).opacity]; }); const du = await p.evaluate(async () => { const L = document.querySelector('.lg'), H = L.offsetHeight, k = [...L.querySelectorAll('.lp')].map(e => (e.offsetTop + e.offsetHeight) / H); const seen = new Set(), t0 = performance.now(); while (performance.now() - t0 < 1400) { L.querySelectorAll('u').forEach(u => { if (!seen.has(u.style.top)) seen.add(u.style.top); }); await new Promise(requestAnimationFrame); } return { y: [...seen].map(v => parseFloat(v) / H), k }; }); ok(du.y.length > 0 && du.y.every(y => du.k.some(b => Math.abs(b - y) < 0.02)), 'avalogo: tolm tuleb maanduva tüki alt (' + du.y.map(y => y.toFixed(2)) + ')');
  ok(v[0] === 'none' && v[1] === '0', 'avalogo: läige ja tellised on peidus (' + v + ')');
  await p.waitForFunction(() => document.querySelector('.lg .br'), null, { timeout: 9000, polling: 'raf' }); const z = await p.evaluate(() => { const L = document.querySelector('.lg'), k = [...L.children], t = k.indexOf(L.querySelector('.two:not(.gh)')); return [[...L.querySelectorAll('.br')].every(b => b.parentNode.className === 'lw'), k.every((e, i) => !/^[US]$/.test(e.tagName) || i < t)]; }); ok(z[0] && z[1], 'avalogo: müüritükid ja tolm on number 2 taga (' + z + ')');
  const tm = await p.evaluate(() => { const d = e => Math.min(...e.getAnimations().map(a => a.effect.getTiming().delay)), hit = d(document.querySelector('.lg .lw')); return [...document.querySelectorAll('.lg .br, .lg .lp.b0, .lg .lp.b1, .lg .lp.b2, .lg .lp.b3')].map(e => Math.round(d(e) - hit)); }); ok(tm.length === 20 && tm.every(v => v <= 0 && v >= -40), 'avalogo: müür puruneb löögi hetkel (' + [...new Set(tm)] + ' ms)');
  await p.waitForFunction(() => document.querySelector('.lg.done'), null, { timeout: 9000 });
  const idl = await p.evaluate(async () => { const o = {}; for (let i = 0; i < 26; i++) { document.querySelectorAll('.lg .lp').forEach(e => { const c = getComputedStyle(e), k = e.className.split(' ')[1], q = o[k] = o[k] || { r: [], s: [], o: c.opacity }; q.r.push(parseFloat(c.rotate) || 0); q.s.push(parseFloat(c.scale) || 1); }); await new Promise(r => setTimeout(r, 120)); } return o; });
  const lt = Object.keys(idl).filter(k => /^([ak]\d|two)$/.test(k)), am = k => Math.max(...idl[k].r.map(Math.abs)); ok(lt.length === 14 && lt.every(k => am(k) > 0.2 && am(k) <= 1.05 && Math.max(...idl[k].s) > 1.002 && Math.max(...idl[k].s) <= 1.02) && Object.values(idl).every(q => q.o === '1'), 'avalogo: tähed õõtsuvad minimaalselt (kuni ' + Math.max(...lt.map(am)).toFixed(2) + ' kraadi, suurus kuni ' + Math.max(...lt.map(k => Math.max(...idl[k].s))).toFixed(3) + ')'); await p.close();
}
// finaali film: mängib heli kellaga koos, jutumull tuleb, lõpukaader on iga keele jaoks olemas; peatükkide taustad laevad
{
  const p = await page('?test=1'), bad = []; p.on('response', r => { if (r.status() >= 400 && /film|bg\//.test(r.url())) bad.push(r.url()); }); await p.click('#startB'); await p.waitForTimeout(300); await p.click('#finaleB'); await p.waitForFunction(() => window.__fin && __fin.time > 3, null, { timeout: 25000 });
  const v = await p.evaluate(() => [__fin.time, __fin.film.a.currentTime, __fin.film.a.videoWidth, __fin.film.b.loop]); ok(Math.abs(v[0] - v[1]) < 0.35 && v[2] >= 960 && v[3], 'finaal: film käib kella järgi (' + v.map(String) + ')');
  await p.waitForFunction(() => __fin.time > 6.4, null, { timeout: 15000 }); ok(await p.evaluate(() => { const c = document.getElementById('finC'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 40) if (d[i]) return true; return false; }), 'finaal: jutumull on filmi peal');
  ok(await p.evaluate(() => fetch('js/sling-finale.js').then(r => r.text()).then(t => { const L = [...t.split('/*<LINES>*/')[1].split('/*</LINES>*/')[0].matchAll(/', '(.+?)', ([\d.]+), ([\d.]+),/g)].map(m => [m[1], +m[2], +m[3]]); return L.length === 12 && L.every((q, i) => q[2] > q[1] && (!i || q[1] >= L[i - 1][2])); })), 'finaal: repliigid ei kattu ajas');
  const f = await p.evaluate(() => Promise.all(['et', 'en', 'ru', 'uk'].flatMap(l => ['mp4', 'webm'].map(e => 'film/lopp-' + l + '.' + e)).concat('film/lopp.webp', 'film/taust.webp', 'film/finaal.webm', ...['ohtu', 'virmalised', 'torm'].flatMap(n => ['img/bg/taevas-' + n + '.webp', 'img/bg/linn-' + n + '.webp'])).map(u => fetch(u, { method: 'HEAD' }).then(r => r.ok ? '' : u)))); ok(!f.join('') && !bad.length, 'finaal ja taustad: failid olemas ' + f.join('') + bad); await p.close();
}
// finaal: kõik tegelased mahuvad ekraanile, mull on terve ekraanil, selle ots on rääkija juures ja rada on kaadri sees
for (const [w, h] of [[1180, 740], [390, 780], [360, 640], [844, 390]]) {
  const p = await page('?test=1', w, h); await p.click('#startB'); await p.waitForTimeout(300); await p.click('#finaleB'); await p.waitForFunction(() => window.__fin && __fin.time > 0.5, null, { timeout: 25000 });
  const L = await p.evaluate(() => fetch('js/sling-finale.js').then(r => r.text()).then(t => (0, eval)(t.split('/*<LINES>*/')[1].split('/*</LINES>*/')[0]))), bad = [];
  for (const i of [0, 1, 3, 6, 7, 8, 9, 10, 11]) {
    const q = L[i], b = (q[2] + q[3]) / 2; await p.evaluate(b => __fin.seek(b), b - 0.12); await p.waitForTimeout(330);
    const r = await p.evaluate(() => ({ f: { ...__fin.kaader }, m: __fin.mull && { ...__fin.mull }, b: (__fin.time - 3.2) / 2.08 })), a = b < 9.9 ? 0.02 : 0.223, c = b < 9.9 ? 0.93 : 0.875;
    if (r.f.x + a * r.f.w < -1 || r.f.x + c * r.f.w > w + 1) bad.push(`tegelane väljas (${i})`);
    if (!r.m) { bad.push(`mull puudub (${i})`); continue; }
    if (r.m.x < 0 || r.m.y < 0 || r.m.x + r.m.w > w || r.m.y + r.m.h > h) bad.push(`mull üle serva (${i})`);
    const tv = q[0] === 'tv';   // teleris näitab ots Putini peale ekraanil, katki teleril ekraani servale (rada ise on teleri peal)
    const X = (r.m.tx - r.f.x) / r.f.w * 1000 - (tv ? q[4] ? 26 : 68 : 0), Y = (r.m.ty - r.f.y) / r.f.h * 1000 - (tv ? q[4] ? 12 : 98 : 0), d = Math.min(...q[5].map((v, j) => j % 2 ? 1e9 : Math.hypot(X - v, Y - q[5][j + 1]))); if (d > 25) bad.push(`ots rääkijast eemal (${i}: ${d | 0})`);
    const gx = q[4] ? r.m.tx - r.m.x - r.m.w : Math.max(r.m.x - r.m.tx, r.m.tx - r.m.x - r.m.w, 0), gy = q[4] ? 0 : r.m.ty - r.m.y - r.m.h; if (gx > 60 || gy > 60 + (tv ? r.f.h * 0.098 : 0) || gy < 0) bad.push(`mull rääkijast kaugel (${i}: ${gx | 0}, ${gy | 0})`);
  }
  await p.evaluate(() => __fin.skip()); await p.waitForFunction(() => document.querySelector('#finale').classList.contains('over'), null, { timeout: 12000 }); await p.waitForTimeout(1900);
  const e = { f: await p.evaluate(() => ({ ...__fin.kaader })) }; if (e.f.x + 0.223 * e.f.w < -1 || e.f.x + 0.875 * e.f.w > w + 1) bad.push('lõpus tegelane väljas');
  ok(!bad.length, `finaal ${w}x${h}: tegelased ekraanil, mullid rääkija juures ${bad.join('; ')}`); await p.close();
}

// avalogo läige: valgus joonistatakse tükkide kuju järgi, liigub vasakult paremale ja lõuend kaob pärast ära; nupu läige on serval
{
  const p = await page(''); await p.waitForFunction(() => document.querySelector('.lg canvas.shine'), null, { timeout: 12000, polling: 'raf' });
  const v = await p.evaluate(() => new Promise(done => { const X = []; (function f() { const c = document.querySelector('.lg canvas.shine'); if (!c) return done(X); const o = document.createElement('canvas'); o.width = 64; o.height = 56; const x = o.getContext('2d', { willReadFrequently: true }); requestAnimationFrame(() => { if (c.isConnected) { x.drawImage(c, 0, 0, 64, 56); const d = x.getImageData(0, 0, 64, 56).data; let s = 0, m = 0; for (let i = 0; i < d.length; i += 4) { s += d[i + 3]; m += d[i + 3] * (i / 4 % 64); } if (s > 3000) X.push(m / s); } f(); }); })(); }));
  ok(v.length > 4 && v[0] < 28 && v[v.length - 1] > 36, `avalogo läige: valgus liigub vasakult paremale (${v.length} kaadrit, ${v.length ? v[0].toFixed(0) + ' > ' + v[v.length - 1].toFixed(0) : ''})`);
  await p.waitForTimeout(1200); ok(await p.evaluate(() => !document.querySelector('.lg canvas.shine, .lg .tw')), 'avalogo läige: lõuend ja sädemed kaovad'); await p.close();
}

// tasememenüü: neli peatükki oma taustaga, igal tasemel pilt, järgmine tase on märgitud; õpetuse saab uuesti (paus ja seaded), tähed jäävad alles
for (const [w, h] of [[1180, 740], [390, 780], [360, 640], [844, 390]]) {
  const p = await page('?intro=0', w, h, { 'angry-kremlins:stats': JSON.stringify({ sc: 2, shots: 9, lv: {} }) }); await p.click('#startB'); await p.waitForTimeout(500);
  const r = await p.evaluate(async () => { const S = [...document.querySelectorAll('.peat')], bg = new Set(S.map(e => getComputedStyle(e).backgroundImage)), T = [...document.querySelectorAll('.pg button')], im = await Promise.all(['tasemed', 'tasemed-lai', 'tasemed-finaal'].map(n => fetch('img/' + n + '.webp').then(r => r.ok))), c = document.querySelector('#select .card'); return [S.length, bg.size, T.length, new Set(T.map(e => e.querySelector('.pilt').style.cssText)).size, document.querySelectorAll('.pg .nyyd').length, im.every(Boolean), c.scrollWidth <= c.clientWidth, T.every(e => { const s = e.querySelector('small'); return s.scrollWidth <= s.clientWidth + 1; }), T.length === SLING_LEVELS.length]; });
  ok(r[0] === 4 && r[1] === 4 && r[3] === r[2] && r[4] === 1 && r.slice(5).every(Boolean), `${w}x${h}: tasememenüü pildid ja peatükkide taustad (${r})`); await p.close();
}
{
  const p = await page('?tase=5'); await p.evaluate(() => localStorage.setItem('angry-kremlins:seen', JSON.stringify(['shot:heavy', 'shot:basic', 'stone', 'terrain', 'tough', 'soldier']))); await p.waitForTimeout(300); await p.evaluate(() => { document.getElementById('pauseB').click(); document.getElementById('tutB').click(); }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.getElementById('tip').classList.contains('on')), 'õpetus: pausi alt tuleb taseme õpetus uuesti ka siis, kui see on nähtud');
  await p.evaluate(() => { localStorage.setItem('angry-kremlins:stats', '{"sc":2,"shots":7,"lv":{}}'); document.getElementById('setB').click(); document.getElementById('setTut').click(); });
  ok(await p.evaluate(() => !localStorage.getItem('angry-kremlins:seen') && localStorage.getItem('angry-kremlins:tut') === '1' && document.getElementById('setMsg').textContent.length > 5), 'õpetus: seadetest saab kogu õpetuse tagasi'); await p.close();
}

// lõbusad tükid (level.fun): sama lask annab koos tükkidega ja ilma täpselt sama tulemuse; tükid lähevad katki, punkte ei tule ja maailm jääb magama
{
  const p = await page('?intro=0&tase=5&lang=et'); const r = await p.evaluate(() => {
    const E = window.SlingGame || window.Sling, out = [];
    SLING_LEVELS.forEach((l, i) => { if (!l.fun) return; const run = L => { const g = E.createGame(L, {}, () => {}), o = []; let got = 0; for (let k = 0; k < 40; k++) g.step(); [[-140, 6], [-120, 40], [-100, 70]].forEach(q => { if (g.state !== 'aim') return; g.launch(q[0], q[1]); for (let k = 0; k < 900 && g.state !== 'aim'; k++) g.step(); o.push(g.score, g.steps, ...g.blocks.concat(g.targets).map(b => b.position.x + ',' + b.position.y)); }); for (let k = 0; k < 400; k++) g.step(); return [o.join(), g.fun.got, g.fun.awake, l.fun.length]; };
      const a = run(l), b = run({ ...l, fun: null }); out.push([i + 1, a[0] === b[0], a[1], a[2], a[3]]); }); return out; });
  ok(r.length >= 4 && r.every(v => v[1] && v[4] <= 4), 'lõbusad tükid ei muuda füüsikat ega punkte ' + JSON.stringify(r)); ok(r.some(v => v[2] > 0) && r.every(v => v[3] === 0), 'lõbusad tükid lähevad katki ja maailm jääb magama'); await p.close();
}

// matrjoška avaneb kolm korda, loeb ühe tükina; kõigi piltidega tükkide osad on atlases
{
  const p = await page('?intro=0&tase=5&lang=et'); const r = await p.evaluate(() => { const L = { ...SLING_LEVELS[4], fun: [{ x: 800, y: 31, w: 40, h: 62, mat: 'matr' }] }, ev = [], g = Sling.createGame(L, {}, (t, d) => t === 'fun' && ev.push([d.gen, d.got, d.total])); for (let i = 0; i < 40; i++) g.step(); const hit = () => { g.fun.awake = 60; if (g.fun.items[0]) g.fun.items[0].sl.hit = true; for (let i = 0; i < 90; i++) g.step(); }; hit(); hit(); hit(); hit(); return [JSON.stringify(ev), g.fun.items.length]; });
  ok(r[0] === '[[0,1,1],[1,1,1],[2,1,1]]' && r[1] === 0, 'matrjoška avaneb kolm korda ja loeb ühe tükina ' + r); ok(await p.evaluate(() => fetch('img/lobu.webp').then(r => r.ok)), 'lõbusate tükkide atlas on olemas'); await p.close();
}
// satiiritükid: maja laguneb kahe löögiga ja loeb ühe tükina, valimiskast ja trollide laud ühega; osade pildid on atlases, naljatekstid tõlgitud, sõdur istub vineeri taga
{
  const p = await page('?intro=0&tase=5&lang=et'); const r = await p.evaluate(() => { const kat = m => { const ev = [], pics = new Set(), g = Sling.createGame({ ...SLING_LEVELS[4], fun: [{ x: 850, y: 62, w: 118, h: 124, mat: m }] }, {}, (t, d) => t === 'fun' && ev.push([d.mat, d.got, d.total])); for (let i = 0; i < 40; i++) g.step();
    for (let q = 0; q < 3; q++) { g.fun.awake = 60; if (g.fun.items[0]) g.fun.items[0].sl.hit = true; for (let i = 0; i < 90; i++) { g.step(); g.fun.bits.forEach(b => b.sl.pic && pics.add(b.sl.pic)); } } return JSON.stringify([ev, [...pics].sort(), g.score]); }; return [kat('maja'), kat('valik'), kat('troll')]; });
  ok(r[0] === '[[["maja",1,1],["majaT",1,1]],["majaL","majaR","majaTL","majaTR","sodur"],0]', 'Potjomkini maja: fassaad, siis vineer ja sõdur, loeb ühe tükina ' + r[0]);
  ok(r[1] === '[[["valik",1,1]],["valikA"],0]' && r[2] === '[[["troll",1,1]],["tool1","tool2","tool3","trollA"],0]', 'valimiskast ja trollide laud ' + r[1] + r[2]);
  const src = await p.evaluate(() => fetch('js/sling-engine.js').then(r => r.text())), at = JSON.parse(src.match(/\/\*<LOBU>\*\/(\{.*?\})\/\*/)[1]);
  ok(['valik', 'valikA', 'maja', 'majaL', 'majaR', 'majaT', 'majaTL', 'majaTR', 'troll', 'trollA', 'tool1', 'tool2', 'tool3'].every(k => at[k]), 'satiiritükkide pildid on atlases');
  ok(await p.evaluate(() => ['kõik poolt', 'Olen tavaline kodanik!', 'Meid pole siin!'].every(k => (SlingI18n.dict[k] || []).filter(Boolean).length === 3)), 'naljatekstid on tõlgitud');
  ok(/if \(t\.fix\) \{[^\n]*\n\s*var fw/.test(src), 'naljatekst hoitakse igal kaadril pildi sees'); await p.close();
}
// lõbusad tükid on igal tasemel: 2 kuni 4, vabal tasasel maal (ei künka, kindluse, ragulka ega üksteise sees), seisavad paigal, sildid tõlgitud
{
  const p = await page('?intro=0&lang=et'); const bad = await p.evaluate(() => { const bad = []; SLING_LEVELS.forEach((l, i) => { const F = l.fun || [], B = f => [f.x - f.w / 2, f.x + f.w / 2, f.y - f.h / 2, f.y + f.h / 2], hit = (a, b) => a[0] < b[1] - 1 && a[1] > b[0] + 1 && a[2] < b[3] - 1 && a[3] > b[2] + 1, no = t => bad.push((i + 1) + ': ' + t);
    if (F.length < 2 || F.length > 4) no('tükke ' + F.length); F.forEach((f, k) => { const a = B(f); if (a[0] < 540 || a[1] > 1615) no('serv ' + f.mat); F.slice(k + 1).forEach(q => hit(a, B(q)) && no(f.mat + ' ja ' + q.mat)); (l.blocks || []).forEach(q => hit(a, B({ w: 40, h: 40, ...q })) && no(f.mat + ' ploki sees'));
      (l.terrain || []).forEach(t => { const X = t.pts.map(z => z[0]), Y = t.pts.map(z => z[1]); if (hit(a, [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)])) no(f.mat + ' künka sees'); }); if (f.text && (SlingI18n.dict[f.text] || []).filter(Boolean).length !== 3) no('silt tõlkimata ' + f.text); });
    const g = Sling.createGame(l, {}, () => {}); g.fun.awake = 400; for (let k = 0; k < 200; k++) g.step(); g.fun.items.forEach((b, k) => { if (Math.abs(b.position.x - F[k].x) > 3 || Math.abs(b.angle) > 0.03) no(F[k].mat + ' ei seisa'); }); }); return bad; });
  ok(!bad.length, 'lõbusad tükid igal tasemel vabal maal ' + bad.join('; ')); await p.close();
}
// avaekraani märkus (heategevus, Angry Birds): neljas keeles nähtav, pildi sees ega kata nuppe
{
  const bad = []; for (const [w, h] of [[1180, 740], [390, 780], [360, 640], [844, 390]]) for (const l of ['et', 'en', 'ru', 'uk']) { const p = await page('?intro=0&lang=' + l, w, h); await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(200);
    const r = await p.evaluate(() => { const e = document.querySelector('#title .info'), a = e.getBoundingClientRect(), hit = [...document.querySelectorAll('#title button')].some(b => { const q = b.getBoundingClientRect(); return q.width && a.left < q.right && a.right > q.left && a.top < q.bottom && a.bottom > q.top; }); return [a.height > 8 && a.left >= 0 && a.bottom <= innerHeight && a.right <= innerWidth, hit, /Angry Birds/.test(e.textContent) && e.textContent.length > 90]; });
    if (!r[0] || r[1] || !r[2]) bad.push(w + l + r); await p.close(); }
  ok(!bad.length, 'avaekraani märkus mahub ega kata nuppe ' + bad);
  // annetusnupp: avaekraanil ja võidukaardil, kaotuse järel mitte; viib fondi enda lehele uues aknas, sõrme jaoks piisavalt suur, kaart ei lähe kerimiseks
  const bg = []; for (const [w, h] of [[1180, 740], [390, 780], [360, 640], [844, 390]]) for (const l of ['et', 'ru']) { const p = await page('?test=1&intro=0&tase=2&lang=' + l, w, h); await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(600);
    const r = await p.evaluate(async () => { const all = [...document.querySelectorAll('a.give')], okL = all.length === 3 && all.every(a => a.href === 'https://savelife.in.ua/en/donate-en/' && a.target === '_blank' && a.rel === 'noopener' && /savelife\.in\.ua/.test(a.textContent)); document.getElementById('testWin').click(); for (let i = 0; i < 100 && !document.getElementById('end').classList.contains('on'); i++) await new Promise(r => setTimeout(r, 100)); await new Promise(r => setTimeout(r, 1500));
      const e = document.getElementById('giveE'), q = e.getBoundingClientRect(), c = document.querySelector('#end .card'); return [okL, document.getElementById('end').classList.contains('on'), q.height >= 44, q.bottom <= innerHeight && q.right <= innerWidth && q.left >= 0, e.scrollWidth <= e.clientWidth + 1, c.scrollHeight - c.clientHeight]; });
    if (r.slice(0, 5).includes(false) || r[5] > 60) bg.push(w + l + JSON.stringify(r)); await p.close(); }
  ok(!bg.length, 'annetusnupp avaekraanil ja võidukaardil ' + bg.join(' '));
}
// kontakt: ilma aadressita nuppu ei ole; näidisaadressiga avaneb aken, viib mailto lingini ja tagasi; repos aadressi ei ole
{
  const p = await page('?intro=0&lang=et'); ok(await p.evaluate(() => !document.getElementById('aboutB')), 'ilma aadressita kontaktinuppu ei näidata');
  await p.route('**/index.html*', async r => { const x = await r.fetch(); r.fulfill({ response: x, body: (await x.text()).replace("contact: ''", "contact: 'kontakt@example.com'") }); }); await p.goto('http://localhost:8125/index.html?intro=0&lang=et'); await p.waitForTimeout(1200);
  const r = await p.evaluate(() => { document.getElementById('aboutB').click(); const on = document.getElementById('about').classList.contains('on'), h = document.querySelector('#about .post').href; document.getElementById('aboutDone').click(); return [on, /^mailto:kontakt@example\.com/.test(h), document.getElementById('title').classList.contains('on')]; }); ok(r.every(Boolean), 'kontaktiaken avaneb ja sulgub ' + r);
  // autor on anonüümne: mänguga kaasa minevas koodis ei ole tema nime ega repo aadressi
  const who = await p.evaluate(async () => { const out = []; for (const f of ['index.html', 'css/sling-shell.css', 'js/sling-shell.js', 'js/sling-engine.js', 'js/sling-i18n.js', 'js/sling-audio.js', 'js/sling-finale.js', 'js/sling-rig.js', 'js/sling-laige.js', 'js/sling-jutt.js', 'js/levels.js']) { const r = await fetch(f, { cache: 'no-store' }); if (r.ok && /ma[g]nus|vu[l]p|online[-_]ad/i.test(await r.text())) out.push(f); } return out; }); ok(!who.length, 'koodis ei ole autorile viitavat teksti ' + who);
  // annetusnupu drooni tiivikud pöörlevad (laba laius muutub) ega lähe kunagi peegelpilti
  const rot = await p.evaluate(async () => { const e = document.querySelectorAll('#title .give .dr s'), v = []; for (let i = 0; i < 24; i++) { await new Promise(requestAnimationFrame); v.push(new DOMMatrix(getComputedStyle(e[0], '::before').transform).a); } return [e.length, Math.min(...v), Math.max(...v)]; }); ok(rot[0] === 2 && rot[1] > 0 && rot[2] - rot[1] > 0.4, 'annetusnupu tiivikud pöörlevad ' + rot.map(x => +x.toFixed(2)));
  // annetuse järel tagasi tulles toob droon paki kohale ja tänab, siis taastub tavaline tekst
  const g = await p.evaluate(async () => { const a = document.querySelector('#title .give'); a.addEventListener('click', e => e.preventDefault()); a.click(); document.dispatchEvent(new Event('visibilitychange')); const x = [a.classList.contains('tuli'), a.querySelector('b').textContent]; await new Promise(r => setTimeout(r, 5300)); return JSON.stringify([...x, a.classList.contains('tuli'), a.querySelector('b').textContent]); });
  ok(g === '[true,"Aitäh!",false,"Toeta Ukraina armeed"]', 'droon toob paki tagasi ' + g); await p.close();
}
// vastase hukkumine ei tohi kõlada nagu elektrisärin: õhupalli susinat ega saehammast ei ole, teleri purunemine on lühike. Tekstides ühed mõisted ja ei ühtki vana sõnastust
{
  const p = await page('?intro=0&lang=et'); const r = await p.evaluate(async () => { const a = await (await fetch('js/sling-audio.js', { cache: 'no-store' })).text(), S = JSON.parse(a.match(/\/\*<SPRITE>\*\/(\{.*?\})\/\*/)[1]);
    return [!S['target:down'] && !S['target:down:boss'], S['target:down:soldier'].length === 4 && a.includes("'target:down': ['target:down:soldier'") && a.includes("'target:down:boss': ['target:down:soldier'"), !/'target:down[^\n]*sawtooth/.test(a), S['break:tv'].every(v => v[1] < 0.8), Object.keys(SlingI18n.dict).filter(k => /pahala|vaenlas(t|e )|kijev|excel|pidage vastu/i.test(k)).join('|')]; });
  ok(r.slice(0, 4).every(Boolean), 'hukkumise heli ilma särinata ' + r.slice(0, 4)); ok(!r[4], 'tekstides ühtsed mõisted ' + r[4]); await p.close();
}
// lõpukaardi naljad: aruanne käib neljast ametnikust läbi, tsenseeritud uudis avaneb puudutusest, kaardi kõrgus ei muutu, tõlked on olemas
for (const [w, h, l] of [[1180, 740, 'et'], [390, 780, 'en'], [360, 640, 'ru'], [844, 390, 'uk']]) {
  const r = []; for (const n of [0, 1]) {
    const p = await page('?intro=0&test=1&tase=2&lang=' + l, w, h, { 'angry-kremlins:nali': String(n) }); await win(p); await p.waitForFunction(() => document.getElementById('end').classList.contains('on'), null, { timeout: 20000 }); await p.waitForTimeout(300);
    const H = () => p.evaluate(() => [document.getElementById('endN').offsetHeight, document.querySelector('#endN .on, #endN .tsens').getBoundingClientRect().right <= innerWidth].join()), h0 = await H();
    if (n) { const C = () => p.evaluate(() => { const c = document.querySelector('.tsens'); return [c.classList.contains('lahti'), getComputedStyle(c.firstElementChild).clipPath, c.firstElementChild.textContent.length > 5, c.getClientRects().length].join(); }), c0 = await C(); if (w > 400) await p.click('.tsens'); else await p.waitForFunction(() => document.querySelector('.tsens.lahti'), null, { timeout: 6000 }); await p.waitForTimeout(1000); const c1 = await C(); r.push(c0 === 'false,inset(0px),true,1' && c1 === 'true,inset(0px 0px 0px 100%),true,1');
      r.push(await p.evaluate(() => { const g = document.querySelector('#giveE .pakk').getBoundingClientRect(), t = document.getElementById('tally').getBoundingClientRect(); const B = ['toSelect2', 'againB', 'nextB'].map(i => document.getElementById(i).getBoundingClientRect()), row = innerWidth > 480, line = B.every(q => (!row && q === B[2]) || (Math.abs(q.top - B[0].top) < 1 && Math.abs(q.height - B[0].height) < 1)); return line && (innerWidth > innerHeight && innerHeight < 500 || [g.left - t.left, g.right - t.right, B[0].left - t.left, B[2].right - t.right].every(v => Math.abs(v) <= 3)); })); }
    else { await p.waitForTimeout(5600); r.push(await p.evaluate(() => document.querySelectorAll('#endN span').length === 4 && document.querySelector('#endN .on').classList.contains('tele'))); }
    r.push(h0 === await H()); await p.close();
  }
  ok(r.every(Boolean), `${w}x${h} ${l}: aruanne ja tsenseeritud uudis (${r})`);
}
{
  const p = await page('?lang=en'); const m = await p.evaluate(async () => { const s = await (await fetch('js/sling-shell.js')).text(), q = []; ['REPORTS', 'RANKS', 'CENSORED'].forEach(k => { const i = s.indexOf('var ' + k + ' = '); (s.slice(i, s.indexOf('];', i)).match(/'([^']+)'/g) || []).forEach(t => q.push(t.slice(1, -1))); }); return [q.length, q.filter(t => SlingI18n.t(t) === t)]; }); ok(m[0] >= 38 && !m[1].length, 'uutel naljadel on tõlked (' + m[0] + ') ' + m[1]); await p.close();
}

// lumi: hang ei ulatu nupu ega kaardi servast üle; teise ploki all olevale ploki otsale lund ei joonistata
{
  const p = await page('?test=1'); const over = sel => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetWidth).map(e => { const c = getComputedStyle(e, '::before'), b = getComputedStyle(e); return Math.min(parseFloat(c.left) + parseFloat(b.borderLeftWidth), parseFloat(c.right) + parseFloat(b.borderRightWidth)); }).filter(v => !(v >= 0)), sel);
  const a = await over('button.main'); await p.click('#startB'); await p.waitForTimeout(400); const k = await p.evaluate(() => { const c = document.querySelector('#select .cap').getBoundingClientRect(), r = document.querySelector('#select .card').getBoundingClientRect(); return c.left >= r.left && c.right <= r.right; }); await p.close();
  const g = await page('?test=1&tase=1'); await g.waitForTimeout(1500); const h = await g.evaluate(() => [...document.querySelectorAll('#hud button, #hud .box')].filter(e => e.offsetWidth).every(e => { const c = getComputedStyle(e, '::before'); return parseFloat(c.left) >= -3 && parseFloat(c.right) >= -3; })); const L = await g.evaluate(() => __api.game.blocks.map(b => [b.bounds.min.y, b.sl.cov])), top = Math.min(...L.map(q => q[0]));
  ok(L.some(q => q[1]) && L.filter(q => q[0] === top).every(q => !q[1]), 'lumi: post tala all on lumeta, pealmine tala lumega ' + JSON.stringify(L.map(q => !!q[1]))); await g.close();
  ok(!a.length && k && h, `lumi: hanged jäävad nuppude ja kaartide servade vahele (${a} ${k} ${h})`);
}

// finaal: kokkuvõte pildi kõrval, mitte plakati peal; sildi kiri mahub laudadele igas keeles
for (const [w, h] of [[1180, 740], [390, 780], [360, 640], [844, 390]]) {
  const p = await page('?test=1', w, h); await p.click('#startB'); await p.waitForTimeout(300); await p.click('#finaleB'); await p.waitForFunction(() => window.__fin && window.__fin.time > 1, null, { timeout: 15000 });
  await p.evaluate(() => window.__fin.skip()); await p.waitForFunction(() => document.querySelector('#finale').classList.contains('over'), null, { timeout: 9000 }); await p.waitForTimeout(500);
  const r = await p.evaluate(() => { const c = document.querySelector('#finEnd').getBoundingClientRect(); return [c.left / innerWidth, c.top / innerHeight, c.right / innerWidth, c.bottom / innerHeight].map(v => +v.toFixed(2)); });
  ok((w > h ? r[0] >= 0.5 : r[1] >= 0.5) && r[2] <= 1 && r[3] <= 1, `${w}x${h}: finaali kaart jätab pildi vabaks (${r})`); await p.close();
}
{
  const p = await page('?tase=12'); await p.waitForTimeout(500);
  const bad = await p.evaluate(() => { const out = [], rows = [[140, 82, 655, 164], [140, 184, 655, 292], [140, 312, 655, 396]]; ['KÕIK ON PLAANIPÄRANE!', '3 PÄEVA KIJEVIS?', 'SILD ON TERVE!', 'EVERYTHING IS GOING ACCORDING TO PLAN!', 'ВСЁ ИДЁТ ПО ПЛАНУ!', 'ВСЕ ЗА ПЛАНОМ!'].forEach(t => {
    const c = document.createElement('canvas'); c.width = 795; c.height = 635; const g = c.getContext('2d'); Sling.paintSign(g, t, rows, 3, '#000'); const d = g.getImageData(0, 0, 795, 635).data; let x0 = 999, x1 = 0, y0 = 999, y1 = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) { const x = (i >> 2) % 795, y = Math.floor((i >> 2) / 795); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x0 < 114 || x1 > 681 || y0 < 68 || y1 > 411 || x1 - x0 < 300) out.push([t, x0, y0, x1, y1]); }); return out; });
  ok(!bad.length, 'sildi kiri mahub laudadele ' + JSON.stringify(bad)); await p.close();
}
/* C: lihv */
{
  let p = await page('', 1180, 740, { 'angry-kremlins:best': '[3,2]', 'angry-kremlins:stats': '{"starts":9,"wins":4,"lv":{}}' });
  await p.click('#statB'); await p.click('#statReset'); const st = () => p.evaluate(() => JSON.parse(localStorage.getItem('angry-kremlins:stats')).starts);
  ok(await st() === 9 && /Tähed|tähed/.test(await p.innerText('#statMsg')), '8: Nulli küsib enne kinnitust ja ütleb, et tähed jäävad');
  await p.click('#statReset'); await p.waitForTimeout(500); ok(await st() === 0 && await p.evaluate(() => localStorage.getItem('angry-kremlins:best')) === '[3,2]', '8: teine vajutus nullib, tähed alles'); await p.close();
  p = await page('?tase=26'); let n = 0; for (let i = 0; i < 12; i++) { await p.waitForTimeout(i ? 250 : 1200); if (!await p.evaluate(() => document.getElementById('tip').classList.contains('on'))) break; n++; await p.click('#tipB'); }
  ok(n === 2, `11: puhtas brauseris tasemel 26 kaks kaarti (${n})`); await p.keyboard.press('r'); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => document.getElementById('tip').classList.contains('on')), '11: ülejäänud tulevad järgmisel korral'); await p.close();
  p = await page('?tase=1'); await p.waitForTimeout(1200); for (let i = 0; i < 3 && await p.evaluate(() => document.getElementById('tip').classList.contains('on')); i++) { await p.click('#tipB'); await p.waitForTimeout(250); }
  ok(await p.evaluate(() => { const h = document.getElementById('hint'); return h.offsetHeight > 0 && h.textContent.length > 20; }), '12: tasemel 1 on lauaarvutis tekstijuhis näha'); await p.click('#pauseB'); await p.click('#resumeB');
  ok(await p.evaluate(() => document.getElementById('hint').offsetHeight > 0), '12: juhis tuleb pärast pausi tagasi');
  const s0 = await p.evaluate(() => JSON.parse(localStorage.getItem('angry-kremlins:stats')).starts); await p.keyboard.press('r'); await p.waitForFunction(s0 => JSON.parse(localStorage.getItem('angry-kremlins:stats')).starts > s0, s0, { timeout: 5000 }).catch(() => {});
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('angry-kremlins:stats')).starts) === s0 + 1, '15: R läheb statistikasse'); await p.close();
  p = await page('', 390, 780); const small = await p.evaluate(() => [...document.querySelectorAll('#langs button, #title button')].filter(e => e.offsetHeight && e.offsetHeight < 44).map(e => e.textContent)); await p.click('#setB');
  const sm2 = await p.evaluate(() => [...document.querySelectorAll('#setFields input, #setFields select, #settings button')].filter(e => e.offsetHeight && e.offsetHeight < 44).length); ok(!small.length && !sm2, `13: puutealad vähemalt 44 px (${small.join(',')} ${sm2})`);
  ok(await p.evaluate(() => getComputedStyle(document.getElementById('startB')).touchAction) === 'manipulation', '17: touch-action manipulation'); await p.close();
  // 9: vajutus kuuli hüppe ajal jääb meelde
  p = await page('?tase=5&intro=0', 844, 390); await p.waitForTimeout(800); const ev = (type, x, y) => p.evaluate(([type, x, y]) => document.querySelector('#game canvas').dispatchEvent(new PointerEvent(type, { pointerId: 3, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true })), [type, x, y]);
  await p.evaluate(() => __api.launch(-60, 10)); await p.waitForFunction(() => __api.loading, null, { timeout: 15000, polling: 'raf' }); await ev('pointerdown', 400, 200); await ev('pointermove', 350, 215);
  ok(await p.evaluate(() => !__api.pull), '9: kuul veel hüppab, tõmmet pole'); await p.waitForFunction(() => __api.pull && __api.pull.x < -40, null, { timeout: 4000 }).catch(() => {});
  ok(await p.evaluate(() => !!__api.pull && __api.pull.x < -40), '9: tõmme algab ise, kui kuul on ragulkas'); await ev('pointerup', 350, 215); await p.waitForTimeout(80); ok(await p.evaluate(() => __api.game.shotsUsed) === 2, '9: lahti lastes läheb lend käima'); await p.close();
}
/* D: hiirega vaatlemine, haaramisala, rahn, seemned, vastase lahkumine */
{
  const p = await page('?tase=15&intro=0'); await p.waitForTimeout(3000);
  const V = () => p.evaluate(() => { const v = __api.view, a = v.toScreen(__api.game.anchor.x, __api.game.anchor.y); return { s: v.s, x: v.camX, ax: a.x, ay: a.y, used: __api.game.shotsUsed, pull: !!__api.pull }; });
  const v0 = await V(); await p.mouse.move(850, 400); for (let i = 0; i < 5; i++) { await p.mouse.wheel(0, -120); await p.waitForTimeout(60); } await p.waitForTimeout(600);
  const v1 = await V(); ok(v1.s > v0.s * 1.4, `hiireratas suumib (${v0.s.toFixed(2)} -> ${v1.s.toFixed(2)})`);
  await p.mouse.move(700, 300); await p.mouse.down(); await p.mouse.move(500, 340, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(400);
  const v2 = await V(); ok(v2.x > v1.x + 60 && v2.used === 0 && !v2.pull, `lohistamine liigutab vaadet, aga ei lase (${v1.x | 0} -> ${v2.x | 0}, laske ${v2.used})`);
  await p.keyboard.press('Escape'); await p.waitForTimeout(1600); const v3 = await V();
  ok(Math.abs(v3.s - v0.s) < 0.05 && await p.evaluate(() => !document.getElementById('pause').classList.contains('on')), 'Esc toob vaate tagasi, paus ei avane');
  await p.mouse.move(v3.ax - 130, v3.ay + 60); await p.mouse.down(); await p.mouse.move(v3.ax - 250, v3.ay + 100, { steps: 6 }); ok((await V()).pull, 'hiirega saab ragulkast kinni ka 130 px kaugemalt'); await p.mouse.up(); await p.waitForTimeout(300); ok((await V()).used === 1, 'ja lask läheb teele');
  const r = await p.evaluate(() => {
    const M = Matter, mk = (n, o) => { const g = Sling.createGame(SLING_LEVELS[n], o || {}, () => {}); for (let i = 0; i < 70; i++) g.step(); return g; };
    const roll = o => { const g = mk(12, o), k = g.blocks.find(b => b.sl.shape === 'circle'), n = g.blocks.length; M.Body.setVelocity(k, { x: 6, y: 0 }); let m = 0; for (let i = 0; i < 300; i++) { g.step(); const v = M.Body.getVelocity(k); if (k.position.x > 1000) m = Math.max(m, Math.hypot(v.x, v.y)); } return [m, n - g.blocks.filter(b => !b.sl.dead).length]; };
    const still = [12, 14, 17, 19].map(n => { const g = mk(n), k = g.blocks.filter(b => b.sl.shape === 'circle'), x = k.map(b => b.position.x); for (let i = 0; i < 300; i++) g.step(); return Math.max(...k.map((b, i) => Math.abs(b.position.x - x[i]))); });
    return { roll: roll(), still };
  });
  ok(r.roll[0] > 5 && r.roll[1] >= 1, `rahn kogub nõlval hoogu ja murrab tala (${r.roll[0].toFixed(1)}, plokke katki ${r.roll[1]})`); ok(Math.max(...r.still) < 2, `puutumata rahnud seisavad paigal (${r.still.map(x => x.toFixed(1))})`);
  await p.close();
}
/* G: punkri telefon, reaktsioonid ja vastaste oma naljad */
{
  const p = await page('?intro=0&lang=uk'); await p.evaluate(() => localStorage.setItem('angry-kremlins:best', JSON.stringify(Array(26).fill(1))));
  await p.goto(URL + '?intro=0&kone=1&lang=uk&pidu=0'); await p.waitForTimeout(900); await p.evaluate(() => { document.getElementById('startB').click(); }); await p.waitForTimeout(300); await p.evaluate(() => document.querySelectorAll('#levels .pg button')[2].click());
  const on = v => p.waitForFunction(v => document.getElementById('call').classList.contains('on') === v, v, { timeout: 15000 }).then(() => true, () => false);
  const a = await on(true); await p.waitForTimeout(1900); const tx = await p.evaluate(() => [document.getElementById('callX').textContent, document.getElementById('call').getBoundingClientRect().right <= innerWidth]);
  ok(a && tx[0] === 'Чому фортеця скляна?' && tx[1], 'punkri telefon heliseb ja räägib valitud keeles (' + tx + ')');
  const v = await p.evaluate(() => { const v = __api.view, q = v.toScreen(__api.game.anchor.x, __api.game.anchor.y); return [q.x, q.y]; }); await p.mouse.move(v[0], v[1]); await p.mouse.down(); await p.mouse.move(v[0] - 60, v[1] + 20, { steps: 4 }); ok(await on(false), 'ragulka tõmbamine lõpetab kõne'); await p.mouse.move(v[0], v[1]); await p.mouse.up();
  await p.evaluate(() => { document.getElementById('pauseB').click(); document.getElementById('restartB').click(); }); await p.waitForTimeout(2500); ok(await p.evaluate(() => !document.getElementById('call').classList.contains('on')), 'sama kõne teist korda ei tule');
  await p.evaluate(() => { window.__bb = []; const f = __audioTalk = __audio.talk; __audio.talk = (id, who, mood, s, t) => { __bb.push(t); return f(id, who, mood, s, t); }; __api.note('uusaasta'); });
  const re = await p.waitForFunction(() => SlingJutt.reakt.uusaasta.some(d => d.every(l => __bb.some(b => b && b.length > 3 && SlingI18n.t(l).startsWith(b.trim())))), null, { timeout: 15000 }).then(() => true, () => false); ok(re, 'reaktsioon: küsimus ja vastus tulevad mõlemad');
  const j = await p.evaluate(() => { const D = SlingI18n.dict, J = SlingJutt, all = []; (function w(o) { if (typeof o === 'string') all.push(o); else if (o && typeof o === 'object') Object.values(o).forEach(w); })([J.koned.map(k => k.map(l => l[1])), J.lopp.map(l => l[1]), J.nimed, J.pealkiri, J.pealkiri2, J.uks, J.reakt, J.paarid.map(p => p.slice(1)), J.oma, J.lisa, J.markus, J.etapid, J.uudised, J.koos.map(p => p.slice(2)), J.pidu.kone.map(l => l[1]), J.pidu.paarid.map(p => p.slice(2)), J.pidu.uudised]);
    const bad = all.filter(s => !D[s] || D[s].length !== 3 || D[s].some(x => !x) || /[—–…]/.test(s + D[s].join(''))); const who = Object.entries(J.oma).filter(([k, o]) => ['basic', 'heavy', 'split', 'boost', 'bomb'].some(b => !o['by:' + b])).map(x => x[0]); return [all.length, bad, J.koned.length, who, new Set(all).size]; });
  const vv = await p.evaluate(() => { const J = SlingJutt, lv = [...new Set(SLING_LEVELS.flatMap(l => (l.fun || []).map(f => f.mat)))].filter(m => !J.markus['fun:' + m]); return [lv.join(), SlingI18n.dict[J.lopp[1][1]][0]]; }); ok(!vv[0] && /three days/.test(vv[1]), 'igal lõbusal tükil on vastase märkus, automaatvastaja lubab kolme päeva ' + vv[0]);
  const us = await p.evaluate(() => [SlingJutt.koned.filter(k => k.some(l => l[0] === 'S')).map(k => k.every(l => l[0] === 'S' || l[0] === 'T')), /trump|biden|usa\b|америк|вашингтон/i.test(JSON.stringify([SlingJutt, Object.values(SlingI18n.dict)]))]); ok(us[0].length === 3 && us[0].every(Boolean) && !us[1], 'Suur Sõber helistab kolmel tasemel, päris isikuid ega riiki ei nimetata ' + us);
  ok(j[0] > 250 && !j[1].length && j[2] === 26 && !j[3].length && j[0] === j[4], `jutt: ${j[0]} lauset neljas keeles, 26 kõnet, ükski ei kordu ${j[1]} ${j[3]}`); await p.close();
}
/* H: nalja ajastus: paus enne puänti, langenu pott naabri silmadel, viimane vaatab enne lauset vaikides */
{
  const p = await page('?intro=0&test=1&tase=2&lang=et'); await p.waitForTimeout(2500);
  const r = await p.evaluate(async () => {
    const say = [], f = __audio.talk, g = __api.game; __audio.talk = (i, w, m, s, t) => { say.push([g.steps, w, m, t]); return f(i, w, m, s, t); }; const wait = ms => new Promise(r => setTimeout(r, ms)), until = async (q, ms) => { for (let t = 0; t < ms; t += 60) { if (q()) return true; await wait(60); } return false; };
    __api.launch(-30, 5); await wait(400); const s = g.targets.filter(t => t.sl.who === 'foe-9'); s[0].sl.hp = 0.1; M0(s[0]); function M0(t) { Matter.Body.setVelocity(t, { x: 0, y: -14 }); }
    const pott = await until(() => say.some(x => x[2] === 'pott'), 9000), alive = g.targets.filter(t => !t.sl.dead).length, hp = g.targets.filter(t => !t.sl.dead && t !== s[0]).every(t => t.sl.hp > 0);
    return { pott, alive, hp };
  });
  ok(r.pott && r.alive === 2 && r.hp, `langenu pott kukub naabrile silmadele, aga ei tee viga (${JSON.stringify(r)})`); await p.close();
  const q = await page('?intro=0&test=1&tase=1&lang=et'); await q.waitForTimeout(2500);
  const v = await q.evaluate(async () => {
    const say = [], f = __audio.talk, g = __api.game; __audio.talk = (i, w, m, s, t) => { say.push([g.steps, w, m, t]); return f(i, w, m, s, t); }; const wait = ms => new Promise(r => setTimeout(r, ms)); __api.launch(-30, 5); await wait(400);
    const T = g.targets.slice(); let d = 0; for (const t of T.slice(0, 2)) { t.sl.hp = 0.1; Matter.Body.setVelocity(t, { x: 0, y: -16 }); for (let i = 0; i < 60 && !t.sl.dead; i++) await wait(60); if (t.sl.dead) d = g.steps; } for (let i = 0; i < 80 && !say.some(x => x[2] === 'last'); i++) await wait(60); const l = say.find(x => x[2] === 'last'); return [T.filter(t => !t.sl.dead).length, l ? l[0] - d : -1, l && l[1]]; });
  ok(v[0] === 1 && v[1] >= 40 && v[1] < 160, `viimane vaatab enne lauset vaikides (${v})`); await q.close();
}
/* F: rippuv kivi lööb, boss ei sure platsilt välja veeredes */
{
  const p = await page('?tase=26&intro=0'); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    const M = Matter, g = Sling.createGame(SLING_LEVELS[25], {}, () => {}); for (let i = 0; i < 70; i++) g.step(); const t = g.targets.find(t => t.sl.type === 'boss'); g.launch(-30, 5); const seen = []; let lands = 0;
    for (let k = 0; k < 2; k++) { M.Body.setPosition(t, { x: 1200, y: 1200 }); g.step(); seen.push(t.sl.lives); for (let i = 0; i < 200; i++) g.step(); if (!t.sl.dead && Math.abs(t.position.x - 1200) < 250) lands++; }
    // serva lumi: ükski vastane ei veere pildist välja, tugev tõuge paremale ei tapa kedagi servas, boss jääb silla juurde
    const serv = SLING_LEVELS.map((L, n) => { const g = Sling.createGame(L, {}, () => {}); for (let i = 0; i < 60; i++) g.step(); g.launch(-30, 5); let mx = 0, bx = 0; g.targets.forEach(t => M.Body.setVelocity(t, { x: 24, y: -7 })); for (let i = 0; i < 260; i++) { g.step(); g.targets.forEach(t => { if (t.sl.dead) return; if (t.sl.maxLives > 1) bx = Math.max(bx, t.position.x - t.sl.home); mx = Math.max(mx, t.position.x); }); } return [n + 1, Math.round(mx), Math.round(bx)]; });
    const sw = [14, 19].map(n => { const g = Sling.createGame(SLING_LEVELS[n], {}, () => {}); for (let i = 0; i < 70; i++) g.step(); const h = g.blocks.find(b => b.sl.rope); g.launch(-140, 40); const q = g.current.body, y = h.position.y, x = h.position.x; M.Body.setPosition(q, { x: x - 60, y: y - 6 }); M.Body.setVelocity(q, { x: 18, y: 0 }); const n0 = g.blocks.filter(b => !b.sl.dead).length; let a = 0; for (let i = 0; i < 160; i++) { g.step(); if (h.sl.rope) a = Math.max(a, Math.abs(Math.atan2(h.position.x - h.sl.rope.ax, h.position.y - h.sl.rope.ay)) * 57); } return [Math.round(a), n0 - g.blocks.filter(b => !b.sl.dead).length, !h.sl.dead]; });
    return { seen, lands, sw, serv };
  });
  ok(r.seen[0] === 3 && r.seen[1] <= 2 && r.lands === 2, `boss maailmast välja kukkudes kaotab ühe elu ja tuleb tagasi (${JSON.stringify(r.seen)}, ${r.lands})`);
  ok(r.serv.every(s => s[1] <= 1625 && s[2] <= 165), `vastased ei veere pildist välja (kaugeim ${Math.max(...r.serv.map(s => s[1]))}, boss ${Math.max(...r.serv.map(s => s[2]))} oma kohast) ${JSON.stringify(r.serv.filter(s => s[1] > 1625 || s[2] > 165))}`);
  ok(r.sw.every(s => s[0] > 25 && s[1] >= 1), `rippuv kivi kiigub hooga ja lõhub (${JSON.stringify(r.sw)})`); await p.close();
}
/* E: valgus käib üle logo kohe pärast 2 maandumist */
{
  const p = await b.newPage({ viewport: { width: 1180, height: 740 } }); await p.addInitScript(() => { const o = window.__sh = {}; let v; Object.defineProperty(window, 'SlingShine', { configurable: true, get: () => v, set: x => { v = x; const r = x.run; x.run = (...a) => { o.at = a[4]; return r(...a); }; } });
    new MutationObserver(() => { if (!o.two && document.querySelector('.lg[data-two]')) o.two = performance.now(); }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-two'] }); });
  await p.goto(URL + '?lang=et'); await p.waitForFunction(() => __sh.two && __sh.at, null, { timeout: 20000 }); const d = await p.evaluate(() => __sh.at - __sh.two); ok(d > -150 && d < 400, `valgus algab kohe, kui 2 on maas (${d | 0} ms)`); await p.close();
}
/* I: kosmonaut, ookeanitagused esemed ja uue aasta teema */
{
  let p = await page('?intro=0&tase=16&lang=et&kone=0'); await p.waitForTimeout(1200);
  const k = await p.evaluate(async () => {
    const R = SlingRig.rigs['target:foe-10'], S = R.s, need = ['base', 'dmg_hurt', 'lid_0', 'lid_1', 'iris', 'dot', 'star', 'drop', 'puff'].concat(...['idle', 'wide', 'smug', 'hit', 'hurt', 'ko', 'scared', 'fear', 'angry', 'rage'].map(e => ['eye_' + e, 'brow_' + e + '_0', 'brow_' + e + '_1']), ['idle', 'smile', 'smug', 'laugh', 'hit', 'hurt', 'ko', 'scared', 'fear', 'angry', 'clench', 'shout', 'M', 'S', 'A', 'O', 'E', 'U'].map(m => 'mouth_' + m)).filter(n => !S[n]);
    const lv = SLING_LEVELS.map((l, i) => l.targets.some(t => t.who === 'foe-10') ? i + 1 : 0).filter(Boolean), ctx = ['start', 'near', 'hit', 'fall', 'last', 'idle', 'aim', 'down', 'miss', 'hurt', 'gloat'].filter(c => !(SlingJutt.oma['foe-10'][c] || []).length);
    const files = await Promise.all(['img/foe-10-rig.webp', 'img/foe-10.webp', 'img/bake/foe-10.webp', 'img/sober.webp'].map(f => fetch(f).then(r => r.ok))); return { need, lv, ctx, baked: SlingRig.bakedIds().includes('target:foe-10'), files };
  });
  ok(!k.need.length && k.lv.join() === '16,19,22' && !k.ctx.length && k.baked && k.files.every(Boolean), 'kosmonaut: kõik kihid, küpsetatud, laused igaks olukorraks, tasemed 16, 19, 22 ' + JSON.stringify(k));
  const u = await p.evaluate(async () => {
    const at = JSON.parse((await fetch('js/sling-engine.js').then(r => r.text())).match(/\/\*<LOBU>\*\/(\{.*?\})\/\*/)[1]), D = SlingI18n.dict;
    const M = ['tel', 'kohvrid', 'taldrik', 'myyk', 'leping', 'abi', 'vabadus'], used = new Set(SLING_LEVELS.flatMap(l => l.fun.map(f => f.mat)));
    return M.map(m => { const pics = new Set(), g = Sling.createGame({ ...SLING_LEVELS[4], fun: [{ x: 850, y: 45, w: 70, h: 90, mat: m }] }, {}, () => {}); for (let i = 0; i < 30; i++) g.step(); g.fun.awake = 60; g.fun.items[0].sl.hit = true; for (let i = 0; i < 60; i++) { g.step(); g.fun.bits.forEach(b => pics.add(b.sl.pic)); } const P = [...pics];
      return [m, P.length >= 2 && !!at[m] && P.every(x => at[x]) && used.has(m) && g.score === 0 && !!SlingJutt.markus['fun:' + m]]; }).concat([['tekstid', ['Sõda on läbi! Jälle!', 'Ühendus katkes', 'Hind langes!', 'Rahu jäi pooleli', 'Sees oli arve!', 'Vabadus: küsi hinda', 'MÜÜA', 'RAHU'].every(x => (D[x] || []).filter(Boolean).length === 3)], ['lipp', !!at.lipp && !!at.lippV && SLING_LEVELS.some(l => l.lipp)]]);
  });
  ok(u.every(x => x[1]), 'ookeanitagused esemed lagunevad tükkideks, on tasemetel, tõlgitud ja vastasel on märkus ' + JSON.stringify(u.filter(x => !x[1]))); await p.close();
  // kotkas räägib: noka avanemine muudab pilti
  p = await page('?intro=0&tase=12&lang=et&kone=1'); await p.waitForFunction(() => document.getElementById('call').classList.contains('P'), null, { timeout: 15000 });
  const e = await p.evaluate(async () => { const c = document.getElementById('callP'), x = c.getContext('2d'), v = []; for (let i = 0; i < 24; i++) { await new Promise(r => setTimeout(r, 40)); const d = x.getImageData(c.width * .5 | 0, c.height * .62 | 0, c.width * .4 | 0, c.height * .3 | 0).data; let s = 0, y = 0; for (let j = 0; j < d.length; j += 4) { s += d[j]; if (d[j] > 200 && d[j + 1] > 130 && d[j + 2] < 110) y++; } v.push([s, y]); } return [Math.max(...v.map(q => q[0])) - Math.min(...v.map(q => q[0])), Math.max(...v.map(q => q[1]))]; });
  ok(e[0] > 3000 && e[1] > 20, 'Suur Sõber on kotkas ja nokk liigub ' + e); await p.close();
  // uus aasta: kõne üks kord, siis taseme enda kõne
  p = await page('?intro=0&tase=3&lang=et&kone=1&pidu=1'); const first = await p.waitForFunction(() => /^Head uut aastat/.test(document.getElementById('callX').textContent), null, { timeout: 9000 }).then(() => true, () => false);
  await p.reload(); const second = await p.waitForFunction(() => /^Miks kindlus klaasist/.test(document.getElementById('callX').textContent), null, { timeout: 9000 }).then(() => true, () => false); ok(first && second, `uusaastakõne tuleb üks kord, siis taseme kõne (${first}, ${second})`);
await p.close();
}
/* J: logo ragulkade riie on elav kangas: kaks lõuendit puu taga, liigub, jääb harude külge, on terve (otsad mähise all, auke ei ole) ja peatub, kui avakuva kinni pannakse */
{
  const p = await page('?lang=et'); await p.waitForFunction(() => document.querySelector('.lg.done'), null, { timeout: 9000 }); await p.waitForTimeout(1500);
  const r = await p.evaluate(async () => {
    const C = [...document.querySelectorAll('.lg canvas.riie')], sum = c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let b = 0, y = 0, h = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 200) { if (d[i + 2] > 150 && d[i] < 120) b++; if (d[i] > 190 && d[i + 2] < 110) y++; } h = (h * 31 + d[i + 3] * (i % 997)) | 0; } return [b, y, h]; }, wait = ms => new Promise(q => setTimeout(q, ms));
    // riba on terve: iga lüli kohal on riie olemas ja otsad on mähise all (puu tükk katab neid), ka hiirega sikutades
    const L = document.querySelector('.lg'), W = L.riie, lp = ['l', 'r'].map(k => document.querySelector('.lp.' + k + ':not(.gh)')), holes = []; let open = 0;
    const seen = () => C.forEach((c, k) => { const s = W()[k], d = c.getContext('2d'), kx = c.width / c.offsetWidth, U = c.parentNode.offsetWidth / 1139; for (let i = 0; i < 18; i++) { const x = (s[i][0] * U - c.offsetLeft) * kx, y = (s[i][1] * U - c.offsetTop) * kx; if (x > 0 && y > 0 && x < c.width && y < c.height && d.getImageData(x, y, 1, 1).data[3] < 200) holes.push([k, i]); }
      const r = lp[k].getBoundingClientRect(), o = L.getBoundingClientRect(); [0, 17].forEach(i => { const u = (o.left + s[i][0] * U - r.left) / r.width, v = (o.top + s[i][1] * U - r.top) / r.height, X = k ? 1 - u : u, near = (a, b) => Math.hypot((X - a) * 256, (v - b) * 315) < 26; if (!(i ? near(0.65, 0.17) : near(0.16, 0.36))) open++; }); });
    const box = lp[0].getBoundingClientRect(); for (let i = 0; i < 30; i++) { document.getElementById('title').dispatchEvent(new PointerEvent('pointermove', { clientX: box.left + (i % 2 ? 0.1 : 0.7) * box.width, clientY: box.top + box.height * 0.55, bubbles: true })); await wait(30); seen(); }
    const a = C.map(sum); await wait(500); const b = C.map(sum), z = C.every(c => c.compareDocumentPosition(document.querySelector('.lp.l')) & 4); document.getElementById('startB').click(); await wait(400); const c1 = C.map(sum); await wait(400); const c2 = C.map(sum); const R = document.querySelector('.lg').riie(), low = R.every(q => q[9][1] > Math.max(q[0][1], q[17][1])); return { low, holes: holes.length, open, n: C.length, a, moved: a.every((q, i) => q[2] !== b[i][2]), z: !!z, stop: c1.every((q, i) => q[2] === c2[i][2]) };
  });
  ok(r.n === 2 && r.low && !r.holes && !r.open && r.a.every(q => q[0] > 60 && q[1] > 60) && r.moved && r.z && r.stop, 'logo riie: sinine ja kollane, puu taga, liigub ja peatub menüüst lahkudes ' + JSON.stringify(r)); await p.close();
}
/* K: juhise kast on teksti laiune ja keskel; helisev telefon väriseb oma keskkoha ümber */
for (const [w, h] of [[1180, 740], [844, 390], [700, 500]]) for (const g of ['et', 'en', 'ru', 'uk']) {
  const p = await page('?tase=9&intro=0&kone=0&lang=' + g, w, h);
  const r = await p.evaluate(async () => {
    const e = document.getElementById('hint'), out = []; document.body.classList.remove('watch', 'kone');
    for (const s of ['bomb', 'pikk']) { __hint(s === 'bomb' ? __T('Plahvatab ise pärast tabamust. Puuduta ainult siis, kui pomm on vastase kõrval.') : __T('Pane sõrm ekraanile, tõmba taha ja lase lahti. Mida rohkem tõmbad, seda kaugemale kuul lendab.')); await new Promise(q => setTimeout(q, 60));
      const b = e.getBoundingClientRect(), n = document.createRange(); n.selectNodeContents(e); const L = [...n.getClientRects()], l = Math.min(...L.map(q => q.left)), R = Math.max(...L.map(q => q.right)); out.push([Math.round(l - b.left), Math.round(b.right - R), Math.round(b.left + b.width / 2 - innerWidth / 2), b.left >= 11 && b.right <= innerWidth - 11, L.length]); }
    __hint(''); const c = document.getElementById('call'); c.classList.add('on', 'heli'); let off = 0, turn = 0; c.style.transition = 'none'; for (const a of c.getAnimations()) { a.pause(); for (let t = 0; t < 1000; t += 25) { a.currentTime = t; const b = c.getBoundingClientRect(); off = Math.max(off, Math.abs(b.left + b.width / 2 - innerWidth / 2)); turn = Math.max(turn, Math.abs(parseFloat(getComputedStyle(c).rotate) || 0)); } } return { out, off, turn };
  });
  ok(r.out.every(q => q[0] < 30 && Math.abs(q[0] - q[1]) <= 3 && Math.abs(q[2]) <= 1 && q[3]) && r.off < 3 && r.turn > 0.8, `K: juhise kast ja helin ${w}x${h} ${g} ` + JSON.stringify(r)); await p.close();
}
/* L: langenud vastane ei vilgu: joonistaja mälu jätkub elusast (sama peakate), kukkumise ajal uut ei teki, ka aeglasel masinal */
for (const thr of [1, 6]) {
  const p = await page('?tase=20&intro=0&kone=0'); await p.waitForTimeout(3000); const c = await p.context().newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: thr });
  const r = await p.evaluate(async () => {
    const R = SlingRig, d0 = R.draw, old = new Map(R.list().map(m => [m, m.hat])), ko = new Set(); let calls = 0, uus = 0, hat = 0, noId = 0;
    R.draw = function (x, key, st) { const o = d0.apply(this, arguments); if (st.state === 'ko' && /^target/.test(key)) { calls++; if (st.id == null) noId++; for (const m of R.list()) if (m.state === 'ko') { if (!ko.has(m)) { ko.add(m); if (!old.has(m)) uus++; } if (old.has(m) && old.get(m) !== m.hat) hat++; } } return o; };
    const n = __api.game.targets.length; __api.winNow(); await new Promise(q => setTimeout(q, 3000)); R.draw = d0; return { n, calls, ko: ko.size, uus, hat, noId };
  });
  ok(r.calls > 20 && r.ko === r.n && !r.uus && !r.hat && !r.noId, `L: langenu ei vilgu (${thr}x aeglasem) ` + JSON.stringify(r)); await p.close();
}
ok(!errs.length, 'konsoolivead ' + errs.length + ' ' + errs.slice(0, 3).join(' | '));
await b.close(); process.exit(fail ? 1 : 0);
