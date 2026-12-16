// Kontrollib, mida haru võrreldes main haruga muudab. Käivita projekti kaustas: node tools/kontroll.mjs [võrdlusharu]
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const base = process.argv[2] || 'main';
const git = (...a) => execFileSync('git', ['-c', 'core.quotepath=off', ...a], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
const lines = b => b.toString().split('\n').map(s => s.trim()).filter(Boolean);
const OK = [/^js\/site\/(game-options|config)\.js$/, /^tools\/games\.mjs$/, /^assets\/mangud\//, /^modules\/.+\.css$/];
const BUILT = [/^(index|naidised)\.html$/, /^(mangud|vaade)\/[^/]+\.html$/, /^js\/site\/items\.js$/];

// WebP mõõdud ja läbipaistvus failipäisest
function webp(b) {
  if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WEBP') return null;
  const t = b.toString('latin1', 12, 16);
  if (t === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3), a: !!(b[20] & 16) };
  if (t === 'VP8L') { const n = b.readUInt32LE(21); return { w: 1 + (n & 16383), h: 1 + ((n >>> 14) & 16383), a: !!((n >>> 28) & 1) }; }
  return { w: b.readUInt16LE(26) & 16383, h: b.readUInt16LE(28) & 16383, a: false };
}

const from = lines(git('merge-base', base, 'HEAD'))[0];
const files = [...new Set([...lines(git('diff', '--name-only', '--no-renames', from)), ...lines(git('ls-files', '--others', '--exclude-standard'))])].sort();
const old = f => { try { return git('show', `${from}:${f}`); } catch { return null; } };
const bad = [], good = []; let built = 0;
for (const f of files) {
  if (BUILT.some(r => r.test(f))) { built += 1; continue; }
  if (!OK.some(r => r.test(f))) { bad.push(`${f}: seda faili ei tohi muuta`); continue; }
  if (!existsSync(f)) { bad.push(`${f}: kustutatud`); continue; }
  const now = readFileSync(f), was = old(f), kb = n => Math.round(n / 1024) + ' KB';
  if (/\.m?js$/.test(f)) { try { execFileSync(process.execPath, ['--check', f], { stdio: 'ignore' }); } catch { bad.push(`${f}: süntaksiviga`); continue; } }
  if (/\.webp$/.test(f) && was) {
    const a = webp(was), b = webp(now);
    if (!b) { bad.push(`${f}: pole WebP`); continue; }
    if (a.w !== b.w || a.h !== b.h) { bad.push(`${f}: mõõdud muutusid ${a.w}x${a.h} -> ${b.w}x${b.h}`); continue; }
    if (a.a !== b.a) { bad.push(`${f}: läbipaistvus muutus`); continue; }
  }
  good.push(`${f}: ${was ? `${kb(was.length)} -> ${kb(now.length)}` : `uus, ${kb(now.length)}`}`);
}
console.log(`Muudetud ${files.length} faili, neist ehituse kirjutatud ${built}.`);
good.forEach(s => console.log('  ok    ' + s)); bad.forEach(s => console.log('  VIGA  ' + s));
console.log(bad.length ? `\n${bad.length} viga. Võta need muudatused tagasi.` : '\nKõik korras.');
process.exit(bad.length ? 1 : 0);
