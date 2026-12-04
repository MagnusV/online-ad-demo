# AdModules.MemoryGame — "Mälu / Brändikaardid"

Iseseisev 60 fps mälumängu moodul (3 või 4 brändikaardi paari, 3D kaardipööre, skoor + seeriaboonus).

## Kasutamine
```html
<link rel="stylesheet" href="modules/memory-game/memory-game.css" />
<div id="memory-slot"></div>
<script src="modules/core/core.js" defer></script>
<script src="modules/memory-game/memory-game.js" defer></script>
```

```js
const mem = AdModules.MemoryGame.mount('#memory-slot', {
  pairCount: 4, // 3 või 4
  onScoreChange: (e) => console.log('Skoor:', e.score),
  onComplete: (res) => console.log('Lõpetatud:', res),
  onContinue: (res) => console.log('Edasi andmekogumisele:', res)
});

mem.reset();
mem.destroy();
```
