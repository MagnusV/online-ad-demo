# AdModules.SudokuGame — "Brändi-sudoku" (4×4)

Iseseisev 4×4 sümbolisudoku moodul (`2×2` alaplokid, 4 brändisümbolit, skoor, ajaloendur, võidu-/üldtabelivaade).

```js
const sdk = AdModules.SudokuGame.mount('#sudoku-slot', {
  onScoreChange: (e) => console.log(e.score),
  onComplete: (res) => console.log(res),
  onContinue: (res) => console.log(res)
});
sdk.reset();
sdk.destroy();
```
