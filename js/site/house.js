/* Bänneri näidis: nupp ütleb, kuhu see päris kampaanias viib. */
document.addEventListener('DOMContentLoaded', function () {
  const el = document.querySelector('[data-house]');
  AdModules.HouseBanner.mount(el, { onCta: function () {
    const b = el.querySelector('.hb__cta'), t = b.dataset.t || (b.dataset.t = b.textContent);
    b.textContent = 'Avab arendaja lehe'; clearTimeout(b._t); b._t = setTimeout(function () { b.textContent = t; }, 2200);
  } });
});
