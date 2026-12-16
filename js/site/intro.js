/* Avaleht: kirjuta nimi, näe mängu kohe oma värvides. */
(function () {
  'use strict';
  const $ = function (s) { return document.querySelector(s); };
  const frame = $('[data-frame]'), name = $('[data-name]'), sw = $('[data-sw]');
  let tm, seq = 0;
  function q() { const b = Brand.get(); return 'b=' + encodeURIComponent(b.name) + '&v=' + (b.c1 + '-' + b.c2).replace(/#/g, ''); }
  function fit() { const r = $('.stage').getBoundingClientRect(), k = Math.min(1, r.height / 780, r.width / 390); frame.style.cssText = 'width:390px;height:780px;border-radius:34px;transform:scale(' + k + ') translate(-50%,-50%)'; }
  function load() {
    const my = ++seq, old = Array.from(frame.children), f = document.createElement('iframe'), b = Brand.get();
    f.title = 'Võta või riski'; f.src = 'mangud/vota-voi-riski' + SITE.ext + '?' + q() + '&ainult=mang' + (b.logo ? '#l=' + encodeURIComponent(b.logo) : ''); frame.appendChild(f);
    f.onload = function () { setTimeout(function () { if (my !== seq) return; f.classList.add('on'); frame.classList.add('is-ready'); setTimeout(function () { old.forEach(function (c) { c.remove(); }); }, 320); }, 90); };
  }
  function paint() {
    const b = Brand.get(); if (document.activeElement !== name) name.value = Brand.isCustom() ? b.name : '';
    sw.innerHTML = Brand.swatches();
  }
  sw.addEventListener('click', function (e) { const b = e.target.closest('[data-p]'); if (b) { const p = b.dataset.p.split('-'); clearTimeout(tm); Brand.set({ c1: p[0], c2: p[1], name: name.value }); } });
  name.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(function () { Brand.set({ name: name.value }); }, 350); });
  $('[data-start]').addEventListener('submit', function (e) { e.preventDefault(); clearTimeout(tm); Brand.set({ name: name.value }); location.href = 'naidised' + SITE.ext; });
  $('[data-ask]').href = 'mailto:' + SITE.email + '?subject=' + encodeURIComponent('Pakkumise soov');
  addEventListener('resize', fit); Brand.onChange(function () { paint(); load(); }); paint(); fit(); load();
})();
