/**
 * AdModules.Squeezeback — iseseisev 16:9 Squeezeback reklaamimoodul (4 serva + 4 nurka).
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core;

  const EDGE_VARIANTS = Object.freeze([
    { id: 'bottom-up', label: 'Alt üles' },
    { id: 'top-down', label: 'Ülevalt alla' },
    { id: 'right-left', label: 'Paremalt' },
    { id: 'left-right', label: 'Vasakult' }
  ]);

  const CORNER_VARIANTS = Object.freeze([
    { id: 'corner-tl', label: '↖ Üles vasakule' },
    { id: 'corner-tr', label: '↗ Üles paremale' },
    { id: 'corner-bl', label: '↙ Alla vasakule' },
    { id: 'corner-br', label: '↘ Alla paremale' }
  ]);

  function buildFullBarHtml(barClass, opts) {
    return (
      '<div class="ad-mod-sq-panel ad-mod-sq-bar ' + barClass + '" data-sq-panel>' +
        '<div class="ad-mod-sq__bar-left">' +
          '<div class="ad-mod-sq__visual ad-mod-sq__visual--compact">' + Core.buildVisualHtml(opts.imageUrl, opts.visualSvg || Core.CAR_SVG, opts.brand || 'Squeezeback') + '</div>' +
          '<div class="ad-mod-sq__copy ad-mod-sq__copy--row">' +
            '<div class="ad-mod-sq__brand-row">' +
              '<span class="ad-mod-sq__brand"><i class="ad-mod-sq__brand-dot"></i>' + Core.escapeHtml(opts.brand || 'NORDVOLT E-GT') + '</span>' +
              '<span class="ad-mod-sq__tag">Squeezeback</span>' +
            '</div>' +
            '<h3 class="ad-mod-sq__title">' + Core.escapeHtml(opts.barTitle || 'Sõiduulatus 540 km • Kuumakse alates 399 €') + '</h3>' +
            '<p class="ad-mod-sq__desc">' + Core.escapeHtml(opts.barDesc || 'Kiirlaadimine 18 minutiga ja 5-aastane täisgarantii hinnas.') + '</p>' +
          '</div>' +
        '</div>' +
        '<button type="button" class="ad-mod-sq__cta" data-sq-cta>' + Core.escapeHtml(opts.ctaText || 'Broneeri proovisõit') + '</button>' +
      '</div>'
    );
  }

  function buildSidePanelHtml(sideClass, showCta, opts) {
    return (
      '<aside class="ad-mod-sq-panel ad-mod-sq-side ' + sideClass + '" data-sq-panel>' +
        '<div class="ad-mod-sq__brand-row">' +
          '<span class="ad-mod-sq__brand"><i class="ad-mod-sq__brand-dot"></i>' + Core.escapeHtml(opts.sideBrand || 'NORDVOLT') + '</span>' +
          '<span class="ad-mod-sq__tag">Esitleb</span>' +
        '</div>' +
        '<div class="ad-mod-sq__visual">' + Core.buildVisualHtml(opts.imageUrl, opts.visualSvg || Core.CAR_SVG, opts.sideBrand || 'Squeezeback') + '</div>' +
        '<div class="ad-mod-sq__copy">' +
          '<h3 class="ad-mod-sq__title">' + Core.escapeHtml(opts.sideTitle || 'Uus Nordvolt E-GT') + '</h3>' +
          '<p class="ad-mod-sq__desc">' + Core.escapeHtml(opts.sideDesc || '100% elektriline nelikvedu, 11 kW kodulaadija tasuta kaasa.') + '</p>' +
        '</div>' +
        (showCta
          ? '<button type="button" class="ad-mod-sq__cta" data-sq-cta>' + Core.escapeHtml(opts.ctaText || 'Broneeri proovisõit') + '</button>'
          : '') +
      '</aside>'
    );
  }

  function buildCornerBarHtml(barClass, opts) {
    return (
      '<div class="ad-mod-sq-panel ad-mod-sq-bar ' + barClass + '" data-sq-panel>' +
        '<div class="ad-mod-sq__copy ad-mod-sq__copy--row">' +
          '<span class="ad-mod-sq__brand"><i class="ad-mod-sq__brand-dot"></i>' + Core.escapeHtml(opts.cornerBrand || 'KAMPAANIAPAKKUMINE') + '</span>' +
          '<h3 class="ad-mod-sq__title">' + Core.escapeHtml(opts.cornerTitle || '0% sissemakse ja talvepakett hinnas') + '</h3>' +
          '<p class="ad-mod-sq__desc">' + Core.escapeHtml(opts.cornerDesc || 'Proovisõit Tallinnas, Tartus ja Pärnus.') + '</p>' +
        '</div>' +
        '<button type="button" class="ad-mod-sq__cta" data-sq-cta>' + Core.escapeHtml(opts.cornerCta || 'Küsi pakkumist') + '</button>' +
      '</div>'
    );
  }

  function buildPanelsHtml(variant, opts) {
    switch (variant) {
      case 'bottom-up': return buildFullBarHtml('ad-mod-sq-bar--bottom-full', opts);
      case 'top-down': return buildFullBarHtml('ad-mod-sq-bar--top-full', opts);
      case 'right-left': return buildSidePanelHtml('ad-mod-sq-side--right', true, opts);
      case 'left-right': return buildSidePanelHtml('ad-mod-sq-side--left', true, opts);
      case 'corner-tl': return buildSidePanelHtml('ad-mod-sq-side--right', false, opts) + buildCornerBarHtml('ad-mod-sq-bar--bottom-left', opts);
      case 'corner-tr': return buildSidePanelHtml('ad-mod-sq-side--left', false, opts) + buildCornerBarHtml('ad-mod-sq-bar--bottom-right', opts);
      case 'corner-bl': return buildSidePanelHtml('ad-mod-sq-side--right', false, opts) + buildCornerBarHtml('ad-mod-sq-bar--top-left', opts);
      case 'corner-br': return buildSidePanelHtml('ad-mod-sq-side--left', false, opts) + buildCornerBarHtml('ad-mod-sq-bar--top-right', opts);
      default: return '';
    }
  }

  function mount(target, options) {
    const container = Core.resolveContainer(target);
    if (!container) return null;

    const opts = options || {};
    const stageEl = Core.resolveContainer(opts.stageElement);
    const videoWrapEl = Core.resolveContainer(opts.videoWrapElement);
    const rootEl = document.createElement('div');
    rootEl.className = 'ad-mod-root ad-mod-layer';

    if (stageEl) stageEl.classList.add('ad-mod-sq-host');
    if (videoWrapEl) videoWrapEl.classList.add('ad-mod-sq-video');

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

    function syncHostAttr(v) {
      if (stageEl) {
        stageEl.setAttribute('data-ad-squeeze-variant', v);
      }
    }

    function setVariant(variant) {
      clearTimers();
      activeVariant = variant || 'zero';
      syncHostAttr(activeVariant);

      const html = activeVariant === 'zero' ? '' : buildPanelsHtml(activeVariant, opts);
      rootEl.innerHTML = html;
      Core.bindImageFallbacks(rootEl);

      rootEl.querySelectorAll('[data-sq-cta]').forEach(function (ctaBtn) {
        const defaultText = ctaBtn.textContent;
        ctaBtn.addEventListener('click', function () {
          const confirmed = ctaBtn.classList.toggle('is-confirmed');
          ctaBtn.textContent = confirmed ? '✓ Kinnitatud' : defaultText;
          Core.emit(container, 'cta', { module: 'squeezeback', variant: activeVariant, confirmed: confirmed }, opts.onCtaClick);
        });
      });

      Core.emit(container, 'statechange', { module: 'squeezeback', variant: activeVariant }, opts.onStateChange);
    }

    function exit(onFinished) {
      clearTimers();
      const panels = Array.prototype.slice.call(rootEl.querySelectorAll('[data-sq-panel]'));
      if (!panels.length) {
        setVariant('zero');
        if (typeof onFinished === 'function') onFinished();
        return;
      }
      exitRaf1 = requestAnimationFrame(function () {
        exitRaf1 = null;
        exitRaf2 = requestAnimationFrame(function () {
          exitRaf2 = null;
          panels.forEach(function (el) { el.classList.add('is-exiting'); });
          syncHostAttr('zero');
        });
      });
      exitTimer = setTimeout(function () {
        exitTimer = null;
        setVariant('zero');
        Core.emit(container, 'complete', { module: 'squeezeback' }, opts.onComplete);
        if (typeof onFinished === 'function') onFinished();
      }, Core.EXIT_MS);
    }

    function reset() {
      setVariant('zero');
    }

    function destroy() {
      clearTimers();
      if (stageEl) {
        stageEl.classList.remove('ad-mod-sq-host');
        stageEl.removeAttribute('data-ad-squeeze-variant');
      }
      if (videoWrapEl) videoWrapEl.classList.remove('ad-mod-sq-video');
      if (rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
    }

    container.innerHTML = '';
    container.appendChild(rootEl);
    syncHostAttr('zero');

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

  AdModules.Squeezeback = Object.freeze({
    EDGE_VARIANTS: EDGE_VARIANTS,
    CORNER_VARIANTS: CORNER_VARIANTS,
    mount: mount
  });
})(window);
