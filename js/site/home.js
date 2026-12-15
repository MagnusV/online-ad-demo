(function () {
  'use strict';
  document.addEventListener('DOMContentLoaded', function () {
    const t = document.querySelector('[data-hero-ticket]');
    if (t) {
      let g = null;
      const mount = function () {
        if (g) g.destroy();
        t.innerHTML = '';
        g = AdModules.ScratchCardGame.mount(t, Object.assign(window.scratchOptions(Brand.get()), { showFooterActions: false }));
      };
      Brand.onChange(mount); mount();
    }
  });
})();
