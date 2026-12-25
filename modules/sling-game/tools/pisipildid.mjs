// node tools/pisipildid.mjs : tasememenüü pisipildid img/tasemed.webp ja laiad pildid img/tasemed-lai.webp (peatüki viimane tase ja kuuese peatüki esimene). Pildistab mänguga ise iga taseme kindluse (server pordil 8125). Käivita uuesti, kui tasemeid muudad.
import { chromium } from 'playwright'; import { execFileSync } from 'child_process'; import fs from 'fs'; import path from 'path'; import os from 'os';
const W = 240, H = 168, COLS = 5, D = fs.mkdtempSync(path.join(os.tmpdir(), 'pisi-')), OUT = process.argv[2] || 'img/tasemed.webp', LAI = [6, 7, 12, 19, 20, 25], WL = W * 2 + 12;
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1180, height: 740 }, deviceScaleFactor: 2, locale: 'et-EE' }); let n = 26;
for (let i = 0; i < n; i++) {
  await p.goto(`http://localhost:8125/index.html?intro=0&test=1&tase=${i + 1}`); await p.waitForFunction(() => window.__api && __api.game.state === 'aim'); await p.waitForTimeout(3600); n = await p.evaluate(() => SLING_LEVELS.length);
  for (const [w, pre] of LAI.includes(i) ? [[W, ''], [WL, 'L']] : [[W, '']]) {
  const s = await p.evaluate(([w, h]) => { const c = document.createElement('canvas'); c.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px`; document.body.appendChild(c); const k = __api.photo(c); return k ? c.toDataURL() : ''; }, [w, H]);
  if (!s) throw new Error('foto ei õnnestunud: ' + (i + 1)); fs.writeFileSync(path.join(D, pre + String(pre ? LAI.indexOf(i) : i).padStart(2, '0') + '.png'), Buffer.from(s.split(',')[1], 'base64'));
  }
}
await b.close();
for (const [src, w, c, r, out] of [['%02d.png', W, COLS, Math.ceil(n / COLS), OUT], ['L%02d.png', WL, 1, LAI.length, OUT.replace('.webp', '-lai.webp')]]) { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(D, src), '-vf', `scale=${w}:${H}:flags=lanczos,tile=${c}x${r}`, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '82', '-compression_level', '6', out]); console.log(out, Math.round(fs.statSync(out).size / 1024), 'kB'); }
