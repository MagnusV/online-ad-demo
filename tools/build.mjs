// Ehitab avalikud lehed ühistest osadest. Käivita projekti kaustas: node tools/build.mjs
// Sõltuvusi ei ole. Tulemus on tavaline HTML, mis töötab igas majutuses.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GAMES, GOALS } from './games.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const V = new Date().toISOString().slice(0, 16).replace(/\D/g, '');
const NAME = 'Mängitav reklaam';
const css = f => `<link rel="stylesheet" href="${f}?v=${V}">`;
const js = f => `<script src="${f}?v=${V}" defer></script>`;
const modCss = m => css(`modules/${m}/${m}.css`), modJs = m => js(`modules/${m}/${m}.js`);

const page = ({ file, title, desc, nav, styles = [], scripts = [], body, sub }) => {
  const cur = k => (nav === k ? ' aria-current="page"' : '');
  const html = `<!DOCTYPE html>
<html lang="et">
<head>
<meta charset="UTF-8">
${sub ? '<base href="../">\n' : ''}<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${desc}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:type" content="website">
<meta name="theme-color" content="#2540D9">
${[css('css/fonts.css'), css('modules/core/core.css'), ...styles, css('css/site.css')].join('\n')}
${[js('js/site/config.js'), js('js/site/brand.js'), js('modules/core/core.js'), ...scripts].join('\n')}
</head>
<body>
<header class="top">
<a class="top__logo" href="index.html">${NAME}</a>
<nav class="top__nav" aria-label="Peamenüü"><a href="mangud.html"${cur('mangud')}>Mängud</a><a href="formaadid.html"${cur('formaadid')}>Formaadid</a><a href="uusarendus.html"${cur('uusarendus')}>Uusarendus</a></nav>
<button type="button" class="top__brand" data-brand-open aria-haspopup="dialog" title="Muuda brändi"><i></i><span data-brand-name>Sinu bränd</span></button>
</header>
<main>
${body}
</main>
<footer class="foot"><span>Auhinnad, tooted ja hinnad on näidised. Vormidesse kirjutatut ei saadeta kuhugi.</span><span><a href="uusarendus.html">Uusarenduse bänner</a> &nbsp; <a href="mailto:" data-offer="mängitav reklaam">Küsi pakkumist</a></span></footer>
<dialog class="dlg" id="brand-dialog" aria-labelledby="dlg-t"><h2 id="dlg-t">Proovi oma brändiga</h2><p>Kõik näited lähevad kohe sinu värvidesse. Andmed jäävad sinu brauserisse.</p><div data-brand-form></div><button type="button" class="btn" data-close>Valmis</button></dialog>
</body>
</html>
`;
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), html);
};

const card = g => `<li><a class="game-card" href="mangud/${g.slug}.html"><span class="game-card__pic"><img src="assets/mangud/${g.slug}.webp" alt="" width="800" height="600" loading="lazy"></span><strong>${g.name}</strong><span>${g.short}</span></a></li>`;
const end = (what, h, p) => `<section class="end"><h2>${h}</h2><p>${p}</p><a class="btn" href="mailto:" data-offer="${what}">Küsi pakkumist</a></section>`;
const FM = ['preroll', 'top-bottom', 'sidebar', 'squeezeback', 'promobug', 'shoppable'];
const fmtStyles = FM.map(modCss), fmtScripts = [...FM.map(modJs), js('js/site/scene.js'), js('js/site/formats.js')];
const stage = first => `<div class="fmt" data-formats data-first="${first}"><div class="chips" data-tabs role="group" aria-label="Formaat"></div><div class="stage" data-stage></div><div class="time"><i data-time></i></div><div class="fmt__row"><p data-lead aria-live="polite"></p><div class="chips chips--small" data-vars role="group" aria-label="Variant"></div></div></div>`;
const houseS = [modCss('house-banner')], houseJ = [modJs('house-banner'), js('js/site/house.js')];

page({
  file: 'index.html', title: `${NAME}: mängud ja interaktiivsed reklaamid`, desc: 'Kirjuta oma ettevõtte nimi ja proovi 18 mängu, videoreklaami ja uusarenduse bännerit oma värvides.',
  styles: [modCss('scratch-game'), ...fmtStyles, ...houseS], scripts: [modJs('scratch-game'), js('js/site/game-options.js'), js('js/site/home.js'), ...fmtScripts, ...houseJ],
  body: `<section class="hero"><div><h1>Reklaam, mida saab mängida</h1><p class="hero__lead">Kirjuta siia oma ettevõtte nimi. Pilet, mängud ja videoreklaamid lähevad kohe sinu värvidesse.</p><div data-brand-form></div></div><div class="hero__ticket" data-hero-ticket></div></section>
<section class="sec"><div class="sec__head"><h2>Vali mäng oma eesmärgi järgi</h2><p>Igal mängul on oma leht ja link. Saada see kolleegile või ava telefonis, sinu bränd tuleb kaasa.</p></div><ul class="games games--home">${GAMES.filter(g => g.home).sort((a, b) => a.home - b.home).slice(0, 5).map(card).join('')}</ul><p class="sec__more"><a class="btn btn--main" href="mangud.html">Vaata kõiki ${GAMES.length} mängu</a></p></section>
<section class="sec sec--wash"><div class="sec__head"><h2>Reklaam video sees, kõrval ja ümber</h2><p>Vali formaat ja vaata, kuidas see saate ajal välja näeb.</p></div>${stage('squeeze')}</section>
<section class="sec"><div class="sec__head"><h2>Uusarenduse bänner, kus maja pöörab vaataja ise</h2><p>Kerge bänner uudisteportaali: pööra maja, vali tubade arv ja näe kohe hinda.</p></div><div class="house" data-house></div><p class="house-note" data-house-note role="status"></p><p><a class="btn btn--line" href="uusarendus.html">Vaata bänneri suurusi</a></p></section>
<section class="sec sec--wash"><div class="sec__head"><h2>Ideest leheni</h2></div><ol class="steps"><li><h3>Valid mängu</h3><p>Proovid siin läbi ja ütled, mida kampaania peab tooma.</p></li><li><h3>Kujundame</h3><p>Sinu tooted, värvid, auhinnad ja tekstid lähevad mängu sisse.</p></li><li><h3>Paneme üles</h3><p>Mäng läheb bännerisse, sinu lehele või oma lingile koos QR-koodiga.</p></li><li><h3>Saad tulemused</h3><p>Nõusoleku andnud mängijate kontaktid jõuavad sinu süsteemi.</p></li></ol></section>
${end('mängitav reklaam', 'Näitame sinu kampaaniat enne, kui otsustad', 'Saada soov koos oma brändiga. Link sinu värvides läheb kirjaga kaasa.')}`
});

page({
  file: 'mangud.html', nav: 'mangud', title: `Mängud | ${NAME}`, desc: `${GAMES.length} brändimängu kontaktide kogumiseks, toodete tutvustamiseks ja püsimänguks.`,
  body: `<section class="page-head"><h1>${GAMES.length} mängu, mille saab sinu brändi panna</h1><p>Ava mäng ja mängi. Kui midagi sobib, saada link edasi.</p></section>
<section class="sec">${GOALS.map(o => `<div class="goal"><h2>${o.title}</h2><p>${o.text}</p><ul class="games">${GAMES.filter(g => g.goal === o.id).map(card).join('')}</ul></div>`).join('')}</section>
${end('brändimäng', 'Ei leidnud õiget?', 'Teeme mängu ka nullist. Kirjuta, mida inimene peaks pärast mängu meeles pidama.')}`
});

page({
  file: 'formaadid.html', nav: 'formaadid', title: `Videoreklaami formaadid | ${NAME}`, desc: 'Pre-roll, squeezeback, ribad, promobug ja ostetav video sinu brändi värvides.',
  styles: fmtStyles, scripts: fmtScripts,
  body: `<section class="page-head"><h1>Videoreklaami formaadid</h1><p>Vali formaat ja see hakkab kohe mängima. Sinu nimi ja värvid on juba sees.</p></section><section class="sec">${stage('preroll')}</section>
${end('videoreklaam', 'Milline formaat sobib sinu kanalile?', 'Kirjuta, kus reklaam jookseb, ja pakume sobiva lahenduse.')}`
});

page({
  file: 'uusarendus.html', nav: 'uusarendus', title: `Uusarenduse bänner | ${NAME}`, desc: 'Kerge bänner, kus vaataja pöörab maja ise ja näeb vabade korterite hindu.',
  styles: houseS, scripts: houseJ,
  body: `<section class="page-head"><h1>Bänner, kus maja pöörab vaataja ise</h1><p>Üks maja, üks küsimus: mitu tuba? Vastus ja hind tulevad kohe ning nupp viib arendaja lehele.</p></section>
<section class="sec"><div class="sizes"><figure><div class="h1" data-house></div><figcaption>Püstine 300 × 600</figcaption></figure><div><figure><div class="h2" data-house></div><figcaption>Lai 970 × 250, telefonis kõrgem</figcaption></figure><figure><div class="h3" data-house></div><figcaption>Ruut 300 × 250</figcaption></figure></div></div><p class="house-note" data-house-note role="status"></p></section>
${end('uusarenduse bänner', 'Sul on arendus müügis?', 'Vajame ainult maja 3D-mudelit või jooniseid ja korterite hinnatabelit.')}`
});

for (const g of GAMES) {
  const others = GAMES.filter(x => x.goal === g.goal && x !== g), i = GAMES.indexOf(g);
  const next = [0, 1, 2].map(k => others[(i + k) % others.length]);
  page({
    file: `mangud/${g.slug}.html`, sub: true, nav: 'mangud', title: `${g.name} | ${NAME}`, desc: g.short,
    // Mälumängu stiilifailis on ka teiste mängude ühine võidukaart (pm-memo-end-*).
    styles: [...(g.endCard ? [modCss('memory-game')] : []), ...(g.mod ? [modCss(g.mod)] : []), css('modules/game/game-theme.css'), css('modules/game/game.css')],
    scripts: [...(g.three ? [js('js/vendor/three-r128.min.js')] : []), ...(g.mod ? [modJs(g.mod)] : []), js('modules/game/game.js'), js('js/vendor/qrcode.js'), js('js/site/game-options.js'), js('js/site/game-page.js')],
    body: `<div class="game-page${g.wide ? ' game-page--wide' : ''}"><div class="game game--${g.id}" data-game="${g.id}"></div>
<aside class="side"><h1>${g.name}</h1><p class="side__lead">${g.long}</p>
<dl class="facts"><div><dt>Kestus</dt><dd>${g.time}</dd></div><div><dt>Sobib</dt><dd>${g.fit}</dd></div><div><dt>Muudetav</dt><dd>${g.sees}</dd></div></dl>
${g.brand ? '' : '<small>Selle mängu kujundus on näidis. Sinu tooted ja värvid joonistame sisse tellimuse käigus.</small>'}
<div class="side__acts"><button type="button" class="btn btn--main" data-brand-open>Pane oma bränd</button><a class="btn btn--line" href="mailto:" data-offer="${g.name}">Küsi pakkumist</a></div>
<div class="share"><button type="button" class="btn" data-copy>Kopeeri mängu link</button><p class="share__msg" data-copy-msg role="status"></p></div><div class="qr" data-qr></div><small>See on demo. Vormi kirjutatud nime ja e-posti ei saadeta kuhugi.</small></aside></div>
<section class="next"><h2>Sama eesmärk, teine mäng</h2><ul class="games">${next.map(card).join('')}</ul></section>`
  });
}
console.log(`Valmis: ${4 + GAMES.length} lehte, versioon ${V}`);
