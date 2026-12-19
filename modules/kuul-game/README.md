# Kolm kuuli (kuul-game)

Plinko: sihi kukutuskohta, kolm kuuli, parim lahter määrab auhinna.

Failid: `kuul-engine.js` (füüsika, seemnega, ilma DOM-ita), `kuul-game.js` (Canvas UI), `kuul-game.css` (prefiks `kuul-game`), `test.mjs`, `proovi.html`.

API: `AdModules.KuulGame.mount(container, options)` -> `{drop, setAim, forceWin, reset, getState, destroy}`.
Valikud: `title`, `subtitle`, `seed`, `prizes`, `fill` (täidab paneeli), `onComplete`, `onContinue`, `ctaUrl`.
Kukutusvahemik 0,26-0,74. Auhinnad: 0 / 3 / 6 / 9 punkti. Juhuslik sihtimine annab peaauhinna umbes 6%-l mängudest.
Test: `node modules/kuul-game/test.mjs`
