// Ehitab lehed ja näidiste nimekirja. Käivita projekti kaustas: node tools/build.mjs (sõltuvusi pole)
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GAMES, VIDEOS, BANNERS, SPECIALS } from './games.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const V = new Date().toISOString().slice(0, 16).replace(/\D/g, '');
const NAME = 'Mängitav reklaam';
const css = f => `<link rel="stylesheet" href="${f}?v=${V}">`, js = f => `<script src="${f}?v=${V}" defer></script>`;
const modCss = m => css(`modules/${m}/${m}.css`), modJs = m => js(`modules/${m}/${m}.js`);
const out = (f, s) => { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), s); };
const page = ({ title, desc, sub, first = '', styles, scripts, cls = '', body, hide }) => `<!DOCTYPE html>
<html lang="et">
<head>
<meta charset="UTF-8">
${first}${sub ? '<base href="../">\n' : ''}<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${desc}"><meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:type" content="website">
${hide ? '<meta name="robots" content="noindex">\n' : ''}${[css('css/fonts.css'), ...styles].join('\n')}
${[js('js/site/config.js'), js('js/site/brand.js'), ...scripts].join('\n')}
</head>
<body${cls ? ` class="${cls}"` : ''}>
${body}
</body>
</html>
`;

// Kõik näidised ühes nimekirjas: kest liigub nende vahel ühtemoodi.
const items = [
  ...GAMES.map(g => ({ k: 'mang', s: g.slug, n: g.name, t: g.short, w: g.wide ? 1 : 0, time: g.time, fit: g.fit, sees: g.sees, b: g.brand ? 1 : 0, ...(g.o ? { o: g.o } : {}), ...(g.own ? { own: 1 } : {}) })),
  ...VIDEOS.map(x => ({ k: 'video', w: 1, b: 1, ...x })),
  ...BANNERS.map(x => ({ k: 'banner', w: 1, ...x })),
  ...SPECIALS.map(({ mod, ...x }) => ({ k: 'special', w: 1, b: 1, ...x }))
];
out('js/site/items.js', `/* Loodud: tools/build.mjs. Muuda faili tools/games.mjs. */\nwindow.ITEMS = ${JSON.stringify(items, null, 1)};\n`);

const svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const I = {
  prev: svg('<path d="m14.5 6-6 6 6 6"/>'), next: svg('<path d="m9.5 6 6 6-6 6"/>'),
  info: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.1"/>'),
  share: svg('<path d="M12 15V4M8 7.5 12 4l4 3.5M5 13v5.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.500-1.500V13"/>'),
  full: svg('<path d="M4.5 9V4.500H9M15 4.500h4.500V9M19.500 15v4.500H15M9 19.500H4.500V15"/>')
};
const seg = c => `<nav class="seg${c}" aria-label="Näidised"><button data-k="mang">Mängud</button><button data-k="video">Video</button><button data-k="banner">Bänner</button><button data-k="special">Erilahendused</button></nav>`;

out('naidised.html', page({
  title: `Näidised | ${NAME}`, desc: `${GAMES.length} mängu, videoreklaam ja uusarenduse bänner sinu brändi värvides.`,
  first: '<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">\n',
  styles: [css('css/ui.css')], scripts: [js('js/vendor/qrcode.js'), js('js/site/items.js'), js('js/site/ui.js')],
  body: `<header class="top"><a class="logo" href="index.html">${NAME}</a>${seg('')}<button class="ask" data-ask>Küsi pakkumist</button></header>
<main class="stage"><div class="cap"><h1 data-n></h1><p data-t></p></div><div class="frame" data-frame></div></main>
<div class="dock" role="toolbar" aria-label="Näidise juhtimine">
<div class="dock__nav"><button class="ic" data-go="-1" data-tip="Eelmine" aria-label="Eelmine">${I.prev}</button><button class="pick" data-open="list" data-tip="Kõik näidised" aria-expanded="false"><b data-n></b><span data-c></span></button><button class="ic" data-go="1" data-tip="Järgmine" aria-label="Järgmine">${I.next}</button></div>
<div class="vars" data-vars role="group" aria-label="Variant"></div>
<button class="brandb" data-open="brand" data-tip="Nimi, värvid ja logo" aria-expanded="false"><i></i><span data-bn></span></button>
<button class="srcb" data-open="src" data-tip="Mis video all jookseb" aria-label="Ülekanne" aria-expanded="false" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="12.500" rx="2.500"/><path d="m8 3 4 4 4-4"/></svg><span data-fn></span></button>
<div class="dock__r"><button class="ic" data-view data-tip="Telefon või ekraan" aria-label="Vaheta telefoni ja ekraani vaadet"><svg viewBox="0 0 24 24" data-vi aria-hidden="true"></svg></button><button class="ic" data-open="info" data-tip="Info" aria-expanded="false" aria-label="Info">${I.info}</button><button class="ic" data-open="share" data-tip="Jaga" aria-expanded="false" aria-label="Jaga">${I.share}</button><button class="ic" data-present data-tip="Esitle" aria-label="Esitle ilma nuppudeta" aria-pressed="false">${I.full}</button></div>
</div>
<section class="pop pop--brand" data-pop="brand" hidden aria-label="Bränd"><label class="nm"><span>Ettevõtte nimi</span><input type="text" maxlength="26" autocomplete="organization" placeholder="nt Kohvik Kaja" data-name></label><div class="sw" data-sw role="group" aria-label="Värvipaarid"></div><div class="row"><label class="col">Põhivärv<input type="color" data-c1></label><label class="col">Lisavärv<input type="color" data-c2></label></div><div class="row row--logo"><label class="lg"><span data-lt>Lisa logo</span><input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" data-logo></label><button class="rs" data-reset>Taasta algne</button></div><p class="lm" data-lm role="status"></p></section>
<section class="pop pop--src" data-pop="src" hidden aria-label="Ülekanne"><p class="srch">Mis video all jookseb?</p><div class="srcs" data-srcs role="group" aria-label="Ülekanded"></div><div class="own"><form data-url><input type="url" name="u" aria-label="Voo aadress" placeholder="Oma voog: .m3u8 või .mp4"><button>Näita</button></form><label class="lg"><span>Vali videofail</span><input type="file" accept="video/*" data-file></label><button class="lg" data-cap>Näita teist akent</button><button class="lg" data-snd aria-pressed="false"></button></div><p class="lm" data-sm role="status"></p></section>
<section class="pop pop--info" data-pop="info" hidden aria-label="Info"><div class="vars" data-vars role="group" aria-label="Variant"></div><dl data-info></dl><button class="ask only-m" data-ask>Küsi pakkumist</button></section>
<section class="pop pop--share" data-pop="share" hidden aria-label="Jaga"><div data-qr></div><div><p>Skaneeri ja proovi telefonis</p><button class="ask" data-copy>Kopeeri link</button></div></section>
<section class="pop pop--list" data-pop="list" hidden aria-label="Kõik näidised">${seg(' only-m')}<div data-list></div></section>`
}));

out('index.html', page({
  title: `${NAME}: mängud ja interaktiivsed reklaamid`, desc: `Kirjuta oma ettevõtte nimi ja proovi ${GAMES.length} mängu, videoreklaami ja uusarenduse bännerit oma värvides.`,
  styles: [css('css/ui.css')], scripts: [js('js/site/intro.js')], cls: 'home',
  body: `<header class="top"><span class="logo">${NAME}</span><div class="top__l"><a href="naidised.html">Näidised</a><a class="ask" data-ask href="mailto:" style="display:inline-flex;align-items:center;color:#fff;text-decoration:none">Küsi pakkumist</a></div></header>
<main><div class="intro"><h1>Reklaam, mida saab mängida</h1><p>Kirjuta oma ettevõtte nimi ja vaata ${GAMES.length} mängu, videoreklaami ja bännerit oma värvides.</p>
<form data-start><input type="text" maxlength="26" autocomplete="organization" aria-label="Ettevõtte nimi" placeholder="Ettevõtte nimi" data-name><button class="ask">Vaata näidiseid</button></form><div class="sw" data-sw role="group" aria-label="Värvipaarid"></div></div>
<div class="stage"><div class="frame" data-frame></div></div></main>`
}));

const FM = ['preroll', 'top-bottom', 'sidebar', 'squeezeback', 'promobug', 'shoppable'];
out('vaade/video.html', page({ title: 'Videoformaat', desc: 'Videoreklaami näidis', sub: true, hide: true,
  styles: [css('modules/core/core.css'), ...FM.map(modCss), css('css/site.css')], scripts: [js('modules/core/core.js'), ...FM.map(modJs), js('js/site/scene.js'), js('js/site/live.js'), js('js/site/formats.js')], body: '<div class="stage" data-stage></div>' }));
out('vaade/banner.html', page({ title: 'Uusarenduse bänner', desc: 'Pööratava majaga bänner', sub: true, hide: true,
  styles: [modCss('house-banner')], scripts: [modJs('house-banner'), js('js/site/house.js')], body: '<div data-house style="position:fixed;inset:0"></div>' }));

// Erilahendused: iga moodul oma lehel, kest laeb need iframe'i
const SPECIAL_MODS = { reveal: [], calc: [], product3d: ['js/vendor/three-r128.min.js'], cuebanner: ['js/vendor/qrcode.js'], arview: ['<script type="module" src="js/vendor/model-viewer.min.js"></script>', js('js/vendor/qrcode.js')] };
for (const s of SPECIALS) out(`vaade/${s.s}.html`, page({ title: `${s.n} | ${NAME}`, desc: s.t, sub: true, hide: true,
  styles: [modCss(s.mod), css('css/special.css')], scripts: [...SPECIAL_MODS[s.mod].map(x => x.startsWith('<') ? x : js(x)), modJs(s.mod), js('js/site/special.js')],
  body: `<div class="sp" data-sp="${s.mod}"></div>` }));

// Telerirežiim: kõik näidised ise läbi, ilma klaviatuurita
const tvItems = [
  ...SPECIALS.map(s => ({ id: s.s, title: s.n, url: `vaade/${s.s}.html?tv=1&o=${s.o ? s.o[0][0] : ''}`, durationMs: 18000, interactive: s.mod !== 'cuebanner' })),
  ...VIDEOS.filter(v => v.s !== 'ostetav').map(v => ({ id: v.s, title: v.n, url: `vaade/video.html?f=${v.s}&o=${v.o[0][0]}`, durationMs: 14000 })),
  ...GAMES.slice(0, 6).map(g => ({ id: g.slug, title: g.name, url: `mangud/${g.slug}.html?ainult=mang`, durationMs: 25000, interactive: true }))
];
out('tv.html', page({ title: `Telerirežiim | ${NAME}`, desc: 'Näidised mängivad ise läbi. Sobib teleriekraanile.', hide: true,
  styles: [modCss('tvmode'), css('css/special.css')], scripts: [modJs('tvmode')],
  body: `<div id="tv-host" style="position:fixed;inset:0"></div>
<script>document.addEventListener('DOMContentLoaded',function(){AdModules.TvMode.mount(document.getElementById('tv-host'),{title:'${NAME}',items:${JSON.stringify(tvItems)}});});</script>` }));

// Jagatud link avab kesta; ?ainult=mang (QR-kood ja raam) näitab ainult mängu.
const toShell = slug => `<script>if(!/[?&]ainult=mang/.test(location.search)&&top===self)location.replace('../naidised'+(/\\.html$/.test(location.pathname)?'.html':'')+'?n=${slug}'+location.search.replace('?','&')+location.hash)</script>\n`;
// Oma kestaga mängud (standalone = mooduli kaust): leht laeb mooduli enda kesta, mitte modules/game raami.
for (const g of GAMES.filter(x => x.standalone)) {
  const f = p => `${g.standalone}/${p}?v=${V}`;
  out(`mangud/${g.slug}.html`, `<!DOCTYPE html>
<html lang="et">
<head>
<meta charset="UTF-8">
${toShell(g.slug)}<base href="../">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<title>${g.name} | ${NAME}</title>
<meta name="description" content="${g.short}"><meta property="og:title" content="${g.name} | ${NAME}"><meta property="og:description" content="${g.short}"><meta property="og:type" content="website">
<link rel="stylesheet" href="${f('css/sling-shell.css')}">
</head>
<body>
${['vendor/matter.min.js', 'js/sling-engine.js', 'js/sling-audio.js', 'js/levels.js'].map(p => `<script src="${f(p)}"></script>`).join('\n')}
<script>window.SLING_SHELL = { sprites: {}, sounds: {}, characters: {} };</script>
<script src="${f('js/sling-shell.js')}"></script>
</body>
</html>
`);
}
for (const g of GAMES.filter(x => !x.standalone)) out(`mangud/${g.slug}.html`, page({
  title: `${g.name} | ${NAME}`, desc: g.short, sub: true, first: toShell(g.slug),
  // Mälumängu stiilifailis on ka teiste mängude ühine võidukaart (pm-memo-end-*).
  styles: [css('modules/core/core.css'), ...(['block', 'bubble', 'match'].includes(g.id) ? [modCss('challenge')] : []), ...(g.endCard ? [modCss('memory-game')] : []), ...(g.card ? [modCss('quick-games')] : []), ...(g.mod ? [modCss(g.mod)] : []), css('modules/game/game-theme.css'), css('modules/game/game.css'), css('css/site.css'), css('css/game-ui.css'), ...(g.extraCss ? [css(g.extraCss)] : [])],
  scripts: [js('modules/core/core.js'), ...(['block', 'bubble', 'match'].includes(g.id) ? [modJs('challenge')] : []), ...(g.three ? [js('js/vendor/three-r128.min.js')] : []), ...[].concat(g.extra || []).map(js), ...(g.mod ? [modJs(g.mod)] : []), js('modules/game/game.js'), js('js/site/game-options.js'), js('js/site/game-page.js')],
  body: `<div class="game game--${g.id}" data-game="${g.id}"></div>`
}));
console.log(`Valmis: ${5 + GAMES.length + SPECIALS.length} lehte, ${items.length} näidist, versioon ${V}`);
