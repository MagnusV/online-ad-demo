# Juhend AI-abilistele

Staatiline leht: HTML, CSS ja puhas JavaScript. Raamistikku, pakette ega bundlerit pole ja neid ei lisata.
Failide kaart on `README.md` failis. Suhtle omanikuga eesti keeles, lühidalt.

## Kord
1. Tööta harus `antigravity`, mis on tehtud värskest `main` harust. Ära tee `main` harusse commit'i, merge'i ega push'i.
2. Tee ainult küsitud töö. Muid leide ära paranda, pane need lõppraportisse.
3. Pärast muutust: `node tools/build.mjs`, seejärel `node tools/kontroll.mjs`. Kui kontroll annab vea, võta lubamatu muudatus tagasi. Ära muuda kontrolli ennast.
4. Commit ja push ainult harusse `antigravity`. Harud ühendab omanik pärast ülevaatust.

## Tohib muuta
- `js/site/game-options.js`, `js/site/config.js`, `tools/games.mjs`: tekstid, auhinnad, küsimused
- `assets/mangud/**`: olemasolevate piltide pakkimine. Failinimi, mõõdud pikslites ja läbipaistvus jäävad samaks.
- `modules/**/*.css`: ainult siis, kui ülesanne nimetab selle mängu

## Ei tohi muuta
- `modules/**/*.js`, `js/site/ui.js`, `js/site/brand.js`, `js/site/formats.js`, `js/vendor/`
- `css/`, `fonts/`, `tools/build.mjs`, `tools/kontroll.mjs`, `AGENTS.md`, `vercel.json`
- `mangud/*.html`, `vaade/*.html`, `index.html`, `naidised.html`, `js/site/items.js` käsitsi: need kirjutab ehitus

Kui töö vajab keelatud faili, peatu ja kirjuta, mida oleks vaja muuta ja miks.

## Sisu reeglid
- Leht ja kood on avalikud. Päris ettevõtete nimesid, logosid, tegelasi ega linke ei lisata. Kõik brändid on väljamõeldud.
- Tekst on lihtne ja korrektne eesti keel. Mõttekriipsu ja hüüdlauseid väldi.
- Litsentsid: iga uus väline materjal kirja faili `assets/mangud/LITSENTSID.md`.

## Testimine
`python -m http.server 8125`, siis `http://localhost:8125/mangud/<aadress>.html?ainult=mang`.
Kontrolli kolme suurust: 1180x740, 390x780 ja 360x640. Konsoolis ei tohi olla vigu, tekst peab mahtuma.
Kliendi nime ja värve saab proovida nii: `&b=Nimi&v=0B6E4F-FFC93C`.

## Uue mängu lisamine
1. Loo mooduli kaust `modules/<nimi>-game/` (`<nimi>-engine.js`, `<nimi>-game.js`, `<nimi>-game.css`, `test.mjs`) ja registreeri `AdModules.<Nimi>Game.mount(container, options)`.
2. Lisa rida tabelisse `MODULE_GAMES` ja nimekirja `GAME_TYPES` failis `modules/game/game.js`:
   `id`, `label`, `module`, `optionsKey`, `resultKey`, `defaultResult`, `panelClass`, `leaderboard`, `badge`, `rightStat`, `captureHeading`, `doneSummary`, `backLabel`.
   Mängupõhised erisused pane sama rea funktsioonidesse (`extraOptions`, `overrideOptions`, `scoreDetail`, `unwrapResult`, `resolveModule`, `showSubLb`), mitte uude `if`-harusse.
3. Lisa mängu seaded faili `js/site/game-options.js` (võti vastab `optionsKey` väärtusele).
4. Lisa mängu kirje massiivi `GAMES` failis `tools/games.mjs` (`slug`, `id`, `mod`, vajadusel `extra` ja `extraCss`).
5. Käivita `node tools/build.mjs` ja `node tools/kontroll.mjs` ning testi brauseris aadressil `/mangud/<slug>.html?ainult=mang`.
