// node tools/keel-test.mjs : keelekontroll ilma brauserita. Iga lause neljas keeles, kohatäited, tähestik, kirjavahemärgid, kasutamata kirjed.
import fs from 'node:fs'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const R = join(dirname(fileURLToPath(import.meta.url)), '..'), rd = f => fs.readFileSync(join(R, f), 'utf8'), window = {}; let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'VIGA ') + m); if (!c) fail++; };
const run = f => new Function('window', 'document', 'location', 'localStorage', 'navigator', rd(f))(window, { documentElement: {} }, { search: '' }, { getItem: () => null, setItem() {} }, { language: 'et' });
run('js/sling-i18n.js'); run('js/sling-jutt.js'); const D = window.SlingI18n.dict, E = Object.entries(D), show = a => a.slice(0, 8).join(' || ');
const bad = f => E.filter(([k, v]) => f([k, ...v])).map(([k, v]) => k + ' | ' + v.join(' | '));
let x = bad(a => a.length !== 4 || a.some(s => !s || !s.trim())); ok(!x.length, E.length + ' lauset, igaühel kolm tõlget ' + show(x));
x = bad(a => a.some(s => (s.match(/\{\w+\}/g) || []).sort().join() !== (a[0].match(/\{\w+\}/g) || []).sort().join())); ok(!x.length, 'kohatäited on igas keeles samad ' + show(x));
x = bad(a => a.some(s => /[—–…]| {2}|\s[,.!?]|[’`´]/.test(s))); ok(!x.length, 'mõttekriipse, kolme punkti märki ega topelttühikuid ei ole ' + show(x));
x = bad(a => /[Ѐ-ӿ]/.test(a[0] + a[1]) || /[іїєґІЇЄҐ]/.test(a[2]) || /[ыэъёЫЭЪЁ]/.test(a[3]) || /[A-Za-z][Ѐ-ӿ]|[Ѐ-ӿ][A-Za-z]/.test(a[2] + ' ' + a[3])); ok(!x.length, 'tähed on õigest tähestikust ' + show(x));
const end = s => (s.match(/[.!?]$/) || [''])[0]; x = bad(a => !/руб\.$/.test(a[2]) && a.some(s => !!end(s) !== !!end(a[0]) || (end(s) === '?') !== (end(a[0]) === '?'))); ok(!x.length, 'lauselõpumärk on keeltes sama ' + show(x));
x = bad(a => (a[2].match(/\[\[/g) || []).length !== (a[0].match(/\[\[/g) || []).length || (a[1].match(/\]\]/g) || []).length !== (a[0].match(/\]\]/g) || []).length || (a[3].match(/\]\]/g) || []).length !== (a[0].match(/\]\]/g) || []).length); ok(!x.length, 'tsensuuri märgid on igas keeles ' + show(x));
const num = s => (s.match(/\d+/g) || []).join(); x = bad(a => a.some(s => num(s) !== num(a[0]))); ok(!x.length, 'arvud on keeltes samad ' + show(x));
const src = fs.readdirSync(join(R, 'js')).filter(f => f !== 'sling-i18n.js').map(f => rd('js/' + f)).join('\n') + rd('index.html'), esc = k => k.replace(/'/g, "\\'");
x = E.filter(([k]) => !/täheks on puudu/.test(k) && !src.includes("'" + esc(k) + "'") && !src.includes('"' + k + '"') && !src.includes('>' + k)).map(e => e[0]); console.log('kasutamata kirjeid ' + x.length + (process.argv[2] ? '\n' + x.join('\n') : '')); if (!process.argv[2]) ok(x.length === 0, 'sõnastikus ei ole kasutamata kirjeid ' + show(x));
const T = new Set(); let n = 0; for (const f of ['sling-shell', 'sling-engine', 'sling-finale']) for (const m of rd('js/' + f + '.js').matchAll(/\bTR?\('((?:[^'\\]|\\.)*)'/g)) { n++; const k = m[1].replace(/\\'/g, "'"); if (!D[k]) T.add(k); }
ok(n > 100 && !T.size, `kõik ${n} koodis tõlgitavat teksti on sõnastikus ` + show([...T]));
process.exit(fail ? 1 : 0);
