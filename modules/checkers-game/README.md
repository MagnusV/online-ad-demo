# AdModules.CheckersGame („3D Kabe: Kohvitopsid vs. Kommid“)

Iseseisev ruumilise 3D-vaatega kabemäng (**Kohvitopsid** vs. **Kommid**): skaleeritav laud (`boardSize: 5 | 6 | 8`), Z-teljel tõusvad 3D SVG-nupud koos varjuga, kohustuslikud võtmised ja topelthüpped, kroonimine („kuningas“), AI-vastane ja 2 mängija režiim.

## Failid eksportimiseks
- `modules/core/core.css` + `modules/core/core.js` *(valikuline — töötab ka iseseisvalt)*
- `modules/checkers-game/checkers-game.css` + `modules/checkers-game/checkers-game.js`

## Kiirkäivitus (10 rida)
```html
<link rel="stylesheet" href="modules/checkers-game/checkers-game.css" />
<script src="modules/checkers-game/checkers-game.js"></script>
<script>
  const kabe = AdModules.CheckersGame.mount('#game-slot', {
    boardSize: 6,     // 5 | 6 | 8
    opponent: 'ai',   // 'ai' | '2p'
    onScoreChange: (s) => console.log('Skoor:', s.score),
    onComplete: (res) => console.log('Võitja:', res.winner, 'Skoor:', res.score),
    onContinue: (res) => console.log('Andmekogumisele:', res)
  });
</script>
```

## API & sündmused
- Meetodid: `setBoardSize(5 | 6 | 8)`, `setOpponent('ai' | '2p')`, `reset()`, `destroy()`, `getState()`.
- Callbackid / `CustomEvent`-id: `onStateChange` (`ad-mod:statechange`), `onScoreChange` (`ad-mod:scorechange`), `onComplete` (`ad-mod:complete`), `onContinue` (`ad-mod:continue`), `onClose` (`ad-mod:close`).
