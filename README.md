# Mängitav reklaam: müügidemo

| Kus | Mis |
|---|---|
| `js/site/config.js` | e-post, vaikebränd, oma taustavideo |
| `tools/games.mjs` | kõigi näidiste nimed, tekstid, järjekord ja variandid |
| `js/site/game-options.js` | auhinnad, küsimused, tooted, retseptid |
| `tools/build.mjs` | lehtede mallid. Pärast muutmist: `node tools/build.mjs` |
| `js/site/ui.js`, `css/ui.css` | kasutajaliides: riba, aknad, esitlusrežiim (alati neutraalne) |
| `css/site.css`, `js/site/brand.js` | näidiste välimus kliendi värvides |
| `js/site/formats.js` | videoreklaami formaadid |
| `modules/` | mängude ja formaatide moodulid |

`naidised.html` on kest. Iga näidis jookseb selle raamis eraldi lehena (`mangud/*.html?ainult=mang`, `vaade/*.html`).
HTML-faile ja `js/site/items.js` ära muuda käsitsi: ehitus kirjutab need üle.

Uus mäng: lisa moodul kausta `modules/`, rida faili `tools/games.mjs`, pilt `assets/mangud/<aadress>.webp` ja käivita ehitus.
