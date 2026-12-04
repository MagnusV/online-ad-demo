# AdModules.TwinGame („Kaksikmärk“)

Iseseisev kiire rütmi- ja võrdlusmäng (**Samad** vs **Erinevad**) täpse `performance.now()` reaktsiooniajaga, klaviatuuri- (`←`/`A`, `→`/`D`, `Space`) ja pointer-toega, seeriakordaja (`×1–×4`), ajaboonuse (`+0.6 s`) ning kõrgema taseme *near-miss* paaridega.

## Failid eksportimiseks
- `modules/core/core.css` + `modules/core/core.js` *(valikuline — moodul töötab ka täiesti iseseisvalt)*
- `modules/twin-game/twin-game.css` + `modules/twin-game/twin-game.js`

## Kiirkäivitus (9 rida)
```html
<link rel="stylesheet" href="modules/twin-game/twin-game.css" />
<script src="modules/twin-game/twin-game.js"></script>
<script>
  const twin = AdModules.TwinGame.mount('#game-slot', {
    durationSec: 20,
    onScoreChange: (s) => console.log('Skoor:', s.score, 'Reaktsioon:', s.reactionMs + 'ms'),
    onComplete: (e) => console.log('Tulemus:', e.result),
    onContinue: (res) => console.log('Jätka vormile:', res)
  });
</script>
```

## API & sündmused
- Meetodid: `start()`, `reset()`, `destroy()`, `getState()`.
- Callbackid / `CustomEvent`-id: `onStateChange` (`ad-mod:statechange`), `onScoreChange` (`ad-mod:scorechange`), `onComplete` (`ad-mod:complete`), `onContinue` (`ad-mod:continue`), `onClose` (`ad-mod:close`).
