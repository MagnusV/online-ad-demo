/* Ühe mängu leht: mäng sinu brändis, jagamislink ja QR-kood. */
(function () {
  'use strict';
  document.addEventListener('DOMContentLoaded', function () {
    const stage = document.querySelector('[data-game]');
    if (!stage) return;
    const type = stage.getAttribute('data-game');
    const solo = /[?&]ainult=mang/.test(location.search);
    if (solo) document.body.classList.add('is-solo');
    let game = null;
    function mount() {
      if (game) game.destroy();
      stage.innerHTML = '';
      const slot = document.createElement('div');
      slot.className = 'game__slot';
      stage.appendChild(slot);
      game = AdModules.Game.mount(slot, window.gameOptions(type, Brand.get()));
      if (game && game.setVariant) game.setVariant('overlay16x9', false);
      share();
    }

    const copy = document.querySelector('[data-copy]'), msg = document.querySelector('[data-copy-msg]'), qr = document.querySelector('[data-qr]');
    function share() {
      if (!qr) return;
      const pub = /^https?:$/.test(location.protocol) && !/^(localhost|127\.|192\.168\.|10\.)/.test(location.hostname);
      if (!pub) { qr.innerHTML = '<p>QR-kood ilmub siia, kui leht on internetis.</p>'; return; }
      window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs['UTF-8'] || window.qrcode.stringToBytes;
      const q = window.qrcode(0, 'M');
      q.addData(Brand.shareUrl({ play: true })); q.make();
      qr.innerHTML = q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }) + '<p>Skaneeri ja mängi telefonis.' + (Brand.get().logo ? ' Logo QR-koodi ei mahu, link kannab seda kaasa.' : '') + '</p>';
    }
    if (copy) copy.addEventListener('click', function () {
      const url = Brand.shareUrl({ logo: true });
      const ok = function () { msg.textContent = 'Link kopeeritud. Selle avaja näeb mängu samas brändis.'; };
      const no = function () { window.prompt('Kopeeri link siit:', url); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok, no); else no();
    });
    Brand.onChange(mount);
    mount();
  });
})();
