# AdModules.CatchGame — „Püüa brändimärk“

Iseseisev refleksi- ja kombo-minimäng GPU-kiirendatud DOM-kihiga (`.ad-catch-*`), kombo-kordajaga (`x1` → `x4`) ja seadistatavate sihtmärkidega.

## Failid eksportimiseks
- `modules/core/core.css` + `modules/core/core.js`
- `modules/catch-game/catch-game.css` + `modules/catch-game/catch-game.js`

## Kiirkäivitus (9 rida)
```html
<link rel="stylesheet" href="modules/core/core.css" />
<link rel="stylesheet" href="modules/catch-game/catch-game.css" />
<div id="catch-slot"></div>
<script src="modules/core/core.js"></script>
<script src="modules/catch-game/catch-game.js"></script>
<script>
  const game = AdModules.CatchGame.mount('#catch-slot', {
    durationSec: 15,
    onComplete: (res) => console.log('Tulemus:', res),
    onContinue: (res) => console.log('Edasi andmekogumisele:', res)
  });
</script>
```

## Seaded & API
- `options`: `durationSec` (15), `targets`, `spawnMinMs` (550), `spawnMaxMs` (850), `lifetimeMinMs` (1100), `lifetimeMaxMs` (1600), `autoStart`, `theme`, `onScoreChange`, `onComplete`, `onContinue`, `onClose`.
- Meetodid: `start()`, `reset()`, `destroy()`, `getState()`.
