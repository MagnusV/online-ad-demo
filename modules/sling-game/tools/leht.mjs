// Pakib mängu eraldi leheks kausta leht/ (ainult mängimiseks vajalikud failid, ilma lähtepiltide ja testideta).
// Käivita: node tools/leht.mjs    Cloudflare Pages: juurkaust modules/sling-game, käsk node tools/leht.mjs, väljund leht
// KATSE=1 teeb varjatud proovilehe: otsingumootorid seda ei näita (robots, _headers).
// Seaded keskkonnamuutujatena: SITE (lehe täisaadress jagamispildi jaoks; Cloudflare annab CF_PAGES_URL ise), KONTAKT (avalik kontaktaadress, tühjana kontakti ei näidata)
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'leht');
const site = (process.env.SITE || process.env.CF_PAGES_URL || '').replace(/\/$/, ''), contact = (process.env.KONTAKT || '').trim();
if (contact && !/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(contact)) { console.error('KONTAKT ei ole e-posti aadress'); process.exit(1); }
rmSync(out, { recursive: true, force: true }); mkdirSync(out);
for (const d of ['css', 'js', 'vendor', 'fonts', 'img', 'film', 'snd']) cpSync(join(root, d), join(out, d), { recursive: true });

const v = Date.now().toString(36), title = 'Angry Kremlins 2';
const text = 'Satiiriline ragulkamäng Ukraina armee toetuseks. 26 taset, eesti, inglise, vene ja ukraina keeles.';
const meta = [
  `<meta name="description" content="${text}">`, `<meta property="og:title" content="${title}">`, `<meta property="og:description" content="${text}">`,
  '<meta property="og:type" content="website">', site && `<meta property="og:url" content="${site}/">`, site && `<meta property="og:image" content="${site}/img/jagamine.jpg">`, '<meta name="twitter:card" content="summary_large_image">',
  process.env.KATSE && '<meta name="robots" content="noindex, nofollow">',
].filter(Boolean).join('\n');
const html = readFileSync(join(root, 'index.html'), 'utf8').replace('</title>', `</title>\n${meta}`).replace("contact: ''", `contact: '${contact}'`).replace(/((?:src|href)="(?:js|css|vendor)\/[^"?]+)"/g, `$1?v=${v}"`);
writeFileSync(join(out, 'index.html'), html);
writeFileSync(join(out, '_headers'), '/*\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n' + (process.env.KATSE ? '  X-Robots-Tag: noindex, nofollow\n' : ''));

const files = readdirSync(out, { recursive: true }).map(f => [f, statSync(join(out, f))]).filter(f => f[1].isFile());
// Valve: autor on anonüümne, tema nime ega repo aadressi pakis olla ei tohi. Muud keelatud sõnad: muutuja KEELATUD (komadega)
const bad = new RegExp(['magnus', 'vulp', 'online-ad', 'online_ad', 'github\\.com/(?!liabru)', ...(process.env.KEELATUD || '').split(',').map(x => x.trim()).filter(Boolean)].join('|'), 'i');
const leak = files.filter(f => /\.(js|css|html|json|txt|svg)$/.test(f[0]) && bad.test(readFileSync(join(out, f[0]), 'utf8'))).map(f => f[0]);
if (leak.length) { rmSync(out, { recursive: true, force: true }); console.error('Autorile viitav tekst: ' + leak.join(', ')); process.exit(1); }
const big = files.filter(f => f[1].size > 25 * 1024 * 1024);
console.log(`leht/: ${files.length} faili, ${(files.reduce((a, f) => a + f[1].size, 0) / 1e6).toFixed(1)} MB, kontakt ${contact ? 'olemas' : 'puudub'}${site ? ', ' + site : ''}`);
if (big.length) { console.error('Üle 25 MiB (Cloudflare Pages ei võta): ' + big.map(f => f[0]).join(', ')); process.exit(1); }
