# AdModules.ScratchCardGame — „Kraabi ja ava“

Iseseisev HTML5 `<canvas>` (`destination-out`) kraapimiskaardi moodul (`.ad-scratch-*`) hiire- ja puuteekraanitoega (`pointerCapture`, `touch-action: none`) ning 60 fps katvuse arvutusega.

## Failid eksportimiseks
- `modules/core/core.css` + `modules/core/core.js`
- `modules/scratch-game/scratch-game.css` + `modules/scratch-game/scratch-game.js`

## Kiirkäivitus (10 rida)
```html
<link rel="stylesheet" href="modules/core/core.css" />
<link rel="stylesheet" href="modules/scratch-game/scratch-game.css" />
<div id="scratch-slot"></div>
<script src="modules/core/core.js"></script>
<script src="modules/scratch-game/scratch-game.js"></script>
<script>
  const card = AdModules.ScratchCardGame.mount('#scratch-slot', {
    brushRadius: 26,
    revealThreshold: 0.55,
    onComplete: (res) => console.log('Avatud auhind:', res),
    onContinue: (res) => console.log('Edasi vormile:', res)
  });
</script>
```

## Seaded & API
- `options`: `brushRadius` (26), `revealThreshold` (0.55), `prizes`, `coverTitle`, `coverPrompt`, `ctaText`, `theme`, `onProgress`, `onComplete`, `onContinue`, `onClose`.
- Meetodid: `reveal()`, `reset()`, `destroy()`, `getState()`.
