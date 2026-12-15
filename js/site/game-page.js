/* Üks mäng täisekraanil. Bränd tuleb lingist, kest (js/site/ui.js) laeb lehe uuesti, kui see muutub. */
document.addEventListener('DOMContentLoaded', function () {
  const stage = document.querySelector('[data-game]'), slot = document.createElement('div');
  slot.className = 'game__slot';
  stage.appendChild(slot);
  const game = AdModules.Game.mount(slot, window.gameOptions(stage.getAttribute('data-game'), Brand.get()));
  game.setVariant('overlay16x9', false);
});
