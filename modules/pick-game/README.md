# See või teine (pick-game)

Kaks toodet, üks küsimus: kumb on kallim või raskem? 10 paari, vale vastus lõpetab mängu. Seeria määrab auhinna.

Failid: `pick-engine.js` (loogika, seemnega, ilma DOM-ita), `pick-game.js` (UI), `pick-game.css` (prefiks `pk-`), `test.mjs`, `proovi.html`.

API: `AdModules.PickGame.mount(container, options)` → `{reset, destroy, forceWin, getState}`.
Valikud: `title`, `seed`, `prizes`, `closable`, `onComplete`, `onContinue`, `onScoreChange`, `onClose`.
Sündmused: `scorechange`, `complete`, `continue`, `close`. `onContinue` saab tulemuse otse.
Tulemus: `{module, score, streak, label, prize, code, rewardCode, completed}`.

Test: `node modules/pick-game/test.mjs`
