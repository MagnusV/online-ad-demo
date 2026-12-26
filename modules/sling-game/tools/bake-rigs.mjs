// Eelküpsetab tegelaste kaadrid: node tools/bake-rigs.mjs  (server: python3 -m http.server 8125 moodulikaustas)
// Kirjutab img/bake/<id>.webp ja andmeploki BAKED faili js/sling-rig.js. Käivita uuesti, kui tegelase leht (art/) muutub.
import { chromium } from 'playwright'; import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
const DIR = path.dirname(new URL(import.meta.url).pathname), MOD = path.join(DIR, '..'), OUT = path.join(MOD, 'img/bake'), J = path.join(MOD, 'js/sling-rig.js');
fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch(), p = await b.newPage();
await p.goto('http://localhost:8125/index.html?rig=nobake'); await p.waitForFunction(() => window.SlingRig);
const jobs = [];
for (let i = 1; i <= 10; i++) jobs.push(['target:foe-' + i, i === 9 ? [0, 1, 2, 3, 4] : [0], 36]);
for (const k of ['basic', 'heavy', 'bomb']) jobs.push(['projectile:' + k, [0], 40]);
const data = {};
for (const [key, hats, rr] of jobs) {
  await p.evaluate(k => SlingRig.rigs[k].lv, key); await p.waitForFunction(k => SlingRig.rigs[k].lv, key);
  for (const hat of hats) {
    const r = await p.evaluate(([key, hat, rr]) => new Promise(done => SlingRig.bakeNow(key, hat, rr, B => {
      // uus paigutus: iga lahter 4 piksli piiril, vahe 4 px, et poolitused ei segaks naabreid
      const G = 4, cw = B.cw, ch = B.ch, names = Object.keys(B.cells), tot = names.reduce((s, n) => s + B.cells[n].length, 0), cols = Math.max(1, Math.floor(1024 / (Math.ceil(cw / G) * G + G)));
      const sx = Math.ceil(cw / G) * G + G, sy = Math.ceil(ch / G) * G + G, rows = Math.ceil(tot / cols), k = B.fxLs, fx = B.fxR.s, small = Object.keys(fx).filter(n => Object.prototype.hasOwnProperty.call(fx, n));
      let X = 0, Y = rows * sy, hh = 0; const place = {};
      const R = SlingRig.rigs[key], whole = Object.keys(R.s).filter(n => /^(cheer_|last_|bald_ko|mitre_hurt)/.test(n));   // terviknäod samasse atlasesse: suurt lehte pole vaja
      const sizeOf = n => { const q = small.includes(n) ? fx[n] : R.s[n]; return [Math.ceil(q[2] * k) + 2 + G, Math.ceil(q[3] * k) + 2 + G]; };
      small.concat(whole).forEach(n => { const [w, h] = sizeOf(n); if (X + w > cols * sx) { X = 0; Y += hh; hh = 0; } place[n] = [X, Y]; X += w; hh = Math.max(hh, h); });
      const c = document.createElement('canvas'); c.width = cols * sx; c.height = Math.ceil((Y + hh) / G) * G + G; const g = c.getContext('2d');
      const cells = {}; let i = 0;
      names.forEach(n => { cells[n] = B.cells[n].map(([x0, y0]) => { const x = (i % cols) * sx, y = Math.floor(i / cols) * sy; i++; g.drawImage(B.atlas, x0, y0, cw, ch, x, y, cw, ch); return [x, y]; }); });
      const fx2 = {}; g.imageSmoothingQuality = 'high';
      whole.forEach(n => { const q = R.s[n], [x, y] = place[n]; g.drawImage(R.lv[0], q[0], q[1], q[2], q[3], x + 1, y + 1, q[2] * k, q[3] * k); fx2[n] = [(x + 1) / k, (y + 1) / k, q[2], q[3], q[4], q[5]]; });
      small.forEach(n => { const q = fx[n], [x, y] = place[n], w = Math.ceil(q[2] * k) + 2, h = Math.ceil(q[3] * k) + 2; g.drawImage(B.atlas, q[0] * k - 1, q[1] * k - 1, w, h, x, y, w, h); fx2[n] = [(x + 1) / k, (y + 1) / k, q[2], q[3], q[4], q[5]]; });
      done({ id: B.id, rr: B.rr, cw, ch, ex: B.ex, ey: B.ey, ed: B.ed, cells, fx: fx2, fxLs: k, png: c.toDataURL('image/png') });
    })), [key, hat, rr]);
    const f = r.id.replace('target:', '').replace('projectile:', 'char-').replace('#', '-h') , png = path.join(OUT, f + '.png'), webp = path.join(OUT, f + '.webp');
    fs.writeFileSync(png, Buffer.from(r.png.split(',')[1], 'base64'));
    execFileSync('python3', ['-c', `from PIL import Image; Image.open('${png}').save('${webp}', quality=86, alpha_quality=90, method=6)`]); fs.unlinkSync(png);
    delete r.png; r.img = 'bake/' + f + '.webp'; data[r.id] = r; const id = r.id; delete r.id;
    console.log(id, Math.round(fs.statSync(webp).size / 1024) + ' kB');
  }
}
let T = fs.readFileSync(J, 'utf8'); const js = JSON.stringify(data, (k, v) => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
T = T.replace(/\/\*<BAKED>\*\/[\s\S]*?\/\*<\/BAKED>\*\//, () => '/*<BAKED>*/' + js + '/*</BAKED>*/'); fs.writeFileSync(J, T);
await b.close();
