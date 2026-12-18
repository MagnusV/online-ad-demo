// Arendusserver: node tools/dev.mjs  ->  http://localhost:5173/naidised.html
// Muudad faili, server ehitab ise uuesti ja brauser laeb lehe ise uuesti. Ei vaja midagi paigaldada.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 5173;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4' };
const WATCH = ['modules', 'js', 'css', 'assets', 'tools/games.mjs', 'tools/build.mjs'];
const IGNORE = [/js[\\/]site[\\/]items\.js$/, /\.(tmp|swp)$/];
const clients = new Set();
let building = false, quietUntil = 0, timer = null;

const RELOAD = '<script>new EventSource("/__reload").onmessage=function(){location.reload()}</script>';

http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/__reload') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write('\n'); clients.add(res); req.on('close', () => clients.delete(res)); return;
  }
  let f = path.join(ROOT, url === '/' ? '/naidised.html' : url);
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end('404'); }
  const ext = path.extname(f);
  const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' };
  if (ext === '.html') { res.writeHead(200, headers); return res.end(fs.readFileSync(f, 'utf8').replace('</body>', RELOAD + '</body>')); }
  res.writeHead(200, headers); fs.createReadStream(f).pipe(res);
}).listen(PORT, () => console.log(`Dev: http://localhost:${PORT}/naidised.html?n=palliralli  (Ctrl+C lõpetab)`));

function build() {
  if (building) return; building = true;
  const t = Date.now();
  const p = spawn(process.execPath, ['tools/build.mjs'], { cwd: ROOT, stdio: 'inherit' });
  p.on('close', code => {
    building = false; quietUntil = Date.now() + 1500;
    console.log(code ? `Ehitus ebaõnnestus (${code})` : `Ehitatud ${Date.now() - t} ms, laen lehe uuesti`);
    if (!code) clients.forEach(c => c.write('data: r\n\n'));
  });
}
function changed(name) {
  if (Date.now() < quietUntil || building || IGNORE.some(r => r.test(String(name)))) return;
  clearTimeout(timer); timer = setTimeout(build, 250);
}
for (const w of WATCH) {
  const p = path.join(ROOT, w);
  if (fs.existsSync(p)) fs.watch(p, { recursive: true }, (_, n) => changed(n || w));
}
build();
