# Suhkruvaba kabe

- `checkers-engine.js`: reeglid (vene kabe, võtmine kohustuslik) ja arvuti käigud, ilma ekraanita.
- `checkers-game.js`: laud, kaamera, nupud, puudutus ja lohistamine.
- Pildid: `assets/mangud/kabe*.webp`. `-d` on arvuti, `-m` telefoni vaatenurk. Topsi kaas ja vööt värvuvad kliendi värvi.

```js
AdModules.CheckersGame.mount('#koht', { title: 'Suhkruvaba kabe', boardSize: 8, opponent: 'ai', level: 'kerge', codePrefix: 'KABE', onComplete: console.log });
```
`boardSize`: 6 või 8. `opponent`: `ai` või `2p`. `level`: `kerge`, `tavaline`, `raske`. `color` kirjutab topsi värvi üle.
