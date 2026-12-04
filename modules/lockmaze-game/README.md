# AdModules.LockMazeGame — "Luku labürint (noolterada)"

Iseseisev 5×5 / 6×6 noolteraja minimäng lukuettevõtte teemal (`🔑 → 🔒/🔓`), skoori, ajakihi, võidu-/üldtabelivaate ja andmekogumisvooga.

```js
const lmz = AdModules.LockMazeGame.mount('#lockmaze-slot', {
  boardSize: 5, // 5 või 6
  onScoreChange: (e) => console.log(e.score),
  onComplete: (res) => console.log(res),
  onContinue: (res) => console.log(res)
});
lmz.reset();
lmz.destroy();
```
