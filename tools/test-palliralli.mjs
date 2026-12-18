// Palliralli regressioonitest: node tools/test-palliralli.mjs
// Vajab: npm i -D playwright (üks kord) ja npx playwright install chromium
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const port = server.address().port;

const SIZES = [[1180, 740], [390, 780], [360, 640]];
const SKINS = ['', 'joulu', 'puuvili'];
const DROPS = 40;
let failed = 0;
const browser = await chromium.launch();
for (const skin of SKINS) for (const [w, h] of SIZES) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
  await page.goto(`http://localhost:${port}/mangud/palliralli.html?ainult=mang${skin ? '&skin=' + skin : ''}`);
  const cart = page.locator('[data-mg-cart]');
  await cart.waitFor({ timeout: 8000 }).catch(() => errs.push('cart puudub'));
  const box = await cart.boundingBox().catch(() => null);
  if (box) {
    for (let i = 0; i < DROPS; i += 1) {
      await page.mouse.click(box.x + box.width * (0.15 + Math.random() * 0.7), box.y + box.height * 0.3);
      await page.waitForTimeout(260);
    }
    const score = await page.locator('[data-mg-score]').textContent();
    if (!(Number(score) > 0)) errs.push('punkte ei tulnud: ' + score);
  }
  const bad = errs.length;
  console.log(`${bad ? 'VIGA' : 'OK  '} ${skin || 'pallid'} ${w}x${h}${bad ? ' ' + errs.join(' | ') : ''}`);
  failed += bad ? 1 : 0;
  await page.close();
}
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
