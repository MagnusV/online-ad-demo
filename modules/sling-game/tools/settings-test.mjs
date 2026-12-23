// node tools/settings-test.mjs : seaded (s=), jagatav link, turvalisus, statistika ja sündmused
import { chromium } from 'playwright';
const b = await chromium.launch();
let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'VIGA ') + m); if (!c) fail++; };
const base = 'http://localhost:8125/index.html';
for (const [w, h] of [[1180, 740], [390, 780], [360, 640]]) {
  const p = await b.newPage({ locale: 'et-EE', viewport: { width: w, height: h } });
  const errs = []; let dialog = false;
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  p.on('dialog', d => { dialog = true; d.dismiss(); });
  await p.goto(base); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  // seadete aken: muuda pealkirja ja gravitatsiooni
  await p.click('#setB');
  const fits = await p.evaluate(() => { const c = document.querySelector('#settings .card').getBoundingClientRect(); return c.top >= 0 && c.bottom <= innerHeight + 1 && c.right <= innerWidth + 1; });
  ok(fits, `${w}x${h}: seadete aken mahub`);
  await p.fill('#setFields input[type=text] >> nth=0', 'Proov <img src=x onerror=alert(1)>');
  await p.evaluate(() => { const r = document.querySelector('#setFields input[type=range]'); r.value = 1.1; r.dispatchEvent(new Event('change')); });
  await p.waitForTimeout(600);
  const url = p.url();
  ok(/[?&]s=/.test(url) && decodeURIComponent(url).includes('gravity~1.1'), `${w}x${h}: seaded läksid linki`);
  await p.click('#setDone');
  const t1 = await p.evaluate(() => ({ txt: document.getElementById('ttl').textContent, img: !!document.querySelector('#ttl img'), g: window.__api.game.cfg.gravity }));
  ok(t1.txt.startsWith('Proov <img') && !t1.img && !dialog, `${w}x${h}: tekst kuvatakse tekstina, ei käivitu`);
  ok(Math.abs(t1.g - 1.1) < 1e-9, `${w}x${h}: gravitatsioon rakendus (${t1.g})`);
  // ring: sama link uues lehes annab sama seisu
  const p2 = await b.newPage({ locale: 'et-EE', viewport: { width: w, height: h } });
  await p2.goto(url); await p2.waitForTimeout(300);
  const t2 = await p2.evaluate(() => ({ txt: document.getElementById('ttl').textContent, g: window.__api.game.cfg.gravity }));
  ok(t2.txt === t1.txt && Math.abs(t2.g - 1.1) < 1e-9, `${w}x${h}: link avab sama seisu`);
  await p2.close();
  // piirid ja tundmatu võti
  await p.goto(base + '?s=' + encodeURIComponent('gravity~99;extraShots~9;jama~1;aim~vale') + '&tase=1&intro=0'); await p.waitForTimeout(300);
  const t3 = await p.evaluate(() => ({ g: window.__api.game.cfg.gravity, shots: window.__api.getState().shotsLeft, dots: window.__api.game.cfg.aimDots }));
  ok(t3.g === 1.2 && t3.shots === 3 + 3 && t3.dots === 12, `${w}x${h}: piirid kehtivad (g ${t3.g}, kuule ${t3.shots}, täppe ${t3.dots})`);
  // statistika ja sündmused
  // oota, kuni leht on oma alustuse salvestanud, alles siis tühjenda (muidu kirjutab leht vana loenduri tagasi)
  await p.goto(base + '?tase=1&intro=0'); await p.waitForTimeout(500); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__sev = []; addEventListener('sling:event', e => window.__sev.push(e.detail.type)); window.__api.launch(-100, 50); window.__api.game.targets.length = 0; });
  await p.waitForFunction(() => document.getElementById('end').classList.contains('on'), null, { timeout: 15000 });
  const tally = await p.evaluate(() => document.getElementById('tally').innerText);
  ok(/Kuulid alles/.test(tally), `${w}x${h}: lõpuaknas on punktide jaotus`);
  const st = await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('angry-kremlins:stats')); return { shots: s.shots, wins: s.wins, ev: window.__sev }; });
  ok(st.shots === 1 && st.wins === 1 && st.ev.includes('shot') && st.ev.includes('win'), `${w}x${h}: statistika ja sündmused (viskeid ${st.shots}, võite ${st.wins}, sündmused ${st.ev.join(',')})`);
  await p.goto(base); await p.waitForTimeout(300); await p.click('#statB');
  const sv = await p.evaluate(() => document.getElementById('statSum').innerText + '|' + document.querySelectorAll('#statLv tbody tr').length);
  ok(/Tasemeid alustatud\s*1\b/.test(sv) && /Viskeid\s*1\b/.test(sv), `${w}x${h}: statistika aken (${sv.replace(/\n/g, ' ').slice(0, 80)})`);
  ok(errs.length === 0, `${w}x${h}: konsoolivead ${errs.length} ${errs.join(' | ')}`);
  await p.close();
}
await b.close();
process.exit(fail ? 1 : 0);
