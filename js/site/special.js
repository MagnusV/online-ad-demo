/* Erilahenduste lehe käivitaja: valib mooduli lehel olevast märkest ja variandi aadressi ?o= järgi. */
document.addEventListener('DOMContentLoaded', function () {
  var host = document.querySelector('[data-sp]'), m = host.dataset.sp;
  var o = new URLSearchParams(location.search).get('o') || '';
  var A = window.AdModules;
  if (m === 'reveal') A.Reveal.mount(host, { scene: o || 'kook' });
  else if (m === 'calc') A.Calc.mount(host, { preset: o || 'liising' });
  else if (m === 'product3d') A.Product3D.mount(host, { product: o || 'bottle' });
  else if (m === 'arview') A.ArView.mount(host, { model: o || 'diivan', color: new URLSearchParams(location.search).get('c') || 0 });
  else if (m === 'cuebanner') {
    host.innerHTML = '<div class="sp-bg"></div>';
    var layer = document.createElement('div'); layer.style.cssText = 'position:absolute;inset:0'; host.appendChild(layer);
    A.CueBanner.mount(layer, { demo: !/[?&]tv=1/.test(location.search) });
  }
});
