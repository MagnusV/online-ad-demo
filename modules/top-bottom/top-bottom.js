/**
 * AdModules.TopBottom — iseseisev üla- või alariba reklaamimoodul.
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core;

  const VARIANTS = Object.freeze([
    { id: 'bottom', label: 'Alt (alaserv)' },
    { id: 'top', label: 'Ülalt (ülaserv)' }
  ]);

  function mount(target, options) {
    const container = Core.resolveContainer(target);
    if (!container) return null;

    const opts = options || {};
    const rootEl = document.createElement('div');
    rootEl.className = 'ad-mod-root ad-mod-layer';

    let activeVariant = 'zero';
    let exitTimer = null;
    let exitRaf1 = null;
    let exitRaf2 = null;

    function clearTimers() {
      if (exitRaf1) {
        cancelAnimationFrame(exitRaf1);
        exitRaf1 = null;
      }
      if (exitRaf2) {
        cancelAnimationFrame(exitRaf2);
        exitRaf2 = null;
      }
      if (exitTimer) {
        clearTimeout(exitTimer);
        exitTimer = null;
      }
    }

    function setVariant(variant) {
      clearTimers();
      activeVariant = (variant === 'top' || variant === 'bottom') ? variant : 'zero';

      if (activeVariant === 'zero') {
        rootEl.innerHTML = '';
        Core.emit(container, 'statechange', { module: 'top-bottom', variant: 'zero' }, opts.onStateChange);
        return;
      }

      const isTop = activeVariant === 'top';
      const badge = isTop ? (opts.topBadge || 'ÜLARIBA • 100%') : (opts.bottomBadge || 'ALARIBA • OVERLAY');
      const title = isTop
        ? (opts.topTitle || 'Roheenergia pakett kodule • Fikseeritud hind 12 kuuks')
        : (opts.bottomTitle || 'Säästa kuni 240 € aastas nutika tarbimisjuhtimisega');
      const desc = isTop
        ? (opts.topDesc || 'Liitumine 0 € ja tasuta nutiarvesti paigaldus üle Eesti.')
        : (opts.bottomDesc || 'Arvuta oma kuuvõit 15 sekundiga ilma lepingukohustuseta.');
      const ctaLabel = isTop ? (opts.topCta || 'Vaata paketti') : (opts.bottomCta || 'Arvuta võit');

      rootEl.innerHTML =
        '<div class="ad-mod-tb ad-mod-tb--' + activeVariant + '" data-tb-bar>' +
          '<div class="ad-mod-tb__left">' +
            '<span class="ad-mod-tb__badge"><i class="ad-mod-tb__dot"></i>' + Core.escapeHtml(badge) + '</span>' +
            '<div class="ad-mod-tb__copy">' +
              '<h3 class="ad-mod-tb__title">' + Core.escapeHtml(title) + '</h3>' +
              '<p class="ad-mod-tb__desc">' + Core.escapeHtml(desc) + '</p>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="ad-mod-tb__cta" data-tb-cta>' + Core.escapeHtml(ctaLabel) + '</button>' +
        '</div>';

      const ctaBtn = rootEl.querySelector('[data-tb-cta]');
      if (ctaBtn) {
        const defaultText = ctaBtn.textContent;
        ctaBtn.addEventListener('click', function () {
          const confirmed = ctaBtn.classList.toggle('is-confirmed');
          ctaBtn.textContent = confirmed ? '✓ Kinnitatud' : defaultText;
          Core.emit(container, 'cta', { module: 'top-bottom', variant: activeVariant, confirmed: confirmed }, opts.onCtaClick);
        });
      }

      Core.emit(container, 'statechange', { module: 'top-bottom', variant: activeVariant }, opts.onStateChange);
    }

    function exit(onFinished) {
      clearTimers();
      const bar = rootEl.querySelector('[data-tb-bar]');
      if (!bar) {
        setVariant('zero');
        if (typeof onFinished === 'function') onFinished();
        return;
      }
      exitRaf1 = requestAnimationFrame(function () {
        exitRaf1 = null;
        exitRaf2 = requestAnimationFrame(function () {
          exitRaf2 = null;
          bar.classList.add('is-exiting');
        });
      });
      exitTimer = setTimeout(function () {
        exitTimer = null;
        setVariant('zero');
        Core.emit(container, 'complete', { module: 'top-bottom' }, opts.onComplete);
        if (typeof onFinished === 'function') onFinished();
      }, Core.EXIT_MS);
    }

    function reset() {
      setVariant('zero');
    }

    function destroy() {
      clearTimers();
      if (rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
    }

    container.innerHTML = '';
    container.appendChild(rootEl);

    if (opts.variant && opts.variant !== 'zero') {
      setVariant(opts.variant);
    }

    return {
      setVariant: setVariant,
      getVariant: function () { return activeVariant; },
      exit: exit,
      reset: reset,
      destroy: destroy
    };
  }

  AdModules.TopBottom = Object.freeze({
    VARIANTS: VARIANTS,
    mount: mount
  });
})(window);
