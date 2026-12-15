# Mängitav reklaam: müügidemo

| Kus | Mis |
|---|---|
| `js/site/config.js` | e-post, vaikebränd, oma taustavideo |
| `js/site/game-options.js` | auhinnad, küsimused, tooted, retseptid |
| `tools/games.mjs` | mängude nimed, tekstid, järjekord |
| `tools/build.mjs` | lehtede mallid. Pärast muutmist: `node tools/build.mjs` |
| `js/site/brand.js` | kliendi värvid, logo ja jagamislink |
| `js/site/formats.js` | videoreklaami formaadid |
| `modules/` | mängude ja formaatide moodulid |

HTML-faile `index.html`, `mangud.html`, `formaadid.html`, `uusarendus.html` ja `mangud/*.html` ära muuda käsitsi: ehitus kirjutab need üle.

Uus mäng: lisa moodul kausta `modules/`, rida faili `tools/games.mjs`, pilt `assets/mangud/<slug>.webp` ja käivita ehitus.
