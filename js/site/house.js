document.addEventListener('DOMContentLoaded', function () {
  document.querySelectorAll('[data-house]').forEach(function (el) {
    AdModules.HouseBanner.mount(el, { onCta: function () { const n = document.querySelector('[data-house-note]'); if (n) n.textContent = 'Siit viib nupp arendaja lehele, kus ootab täismahus 3D-maja korterite ja hindadega.'; } });
  });
});
