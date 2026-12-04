/**
 * AdModules.Promobug — iseseisev nurga- ja Extended (hover) promobug moodul.
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core;

  const VARIANTS = Object.freeze([
    { id: 'br', label: '↘ All paremal' },
    { id: 'bl', label: '↙ All vasakul' },
    { id: 'tr', label: '↗ Ülal paremal' },
    { id: 'tl', label: '↖ Ülal vasakul' }
  ]);

  const EXTENDED_VARIANTS = Object.freeze([
    { id: 'br-ext', label: '↘ All paremal' },
    { id: 'bl-ext', label: '↙ All vasakul' },
    { id: 'tr-ext', label: '↗ Ülal paremal' },
    { id: 'tl-ext', label: '↖ Ülal vasakul' }
  ]);

  const VALID_CORNERS = Object.freeze({ br: true, bl: true, tr: true, tl: true });

  function parseVariant(variant) {
    if (typeof variant !== 'string' || !variant || variant === 'zero') return null;
    const isExtended = variant.slice(-4) === '-ext';
    const corner = isExtended ? variant.slice(0, -4) : variant;
    if (!VALID_CORNERS[corner]) return null;
    return { corner: corner, isExtended: isExtended };
  }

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
      const parsed = parseVariant(variant);
      activeVariant = parsed ? variant : 'zero';

      if (!parsed) {
        rootEl.innerHTML = '';
        Core.emit(container, 'statechange', { module: 'promobug', variant: 'zero' }, opts.onStateChange);
        return;
      }

      const discount = Core.escapeHtml(opts.discount || '-25%');
      const code = Core.escapeHtml(opts.code || 'OTSE25');
      const ctaText = Core.escapeHtml(opts.ctaText || 'Aktiveeri kood');

      if (parsed.isExtended) {
        const perks = Array.isArray(opts.perks) && opts.perks.length
          ? opts.perks
          : [
              '✓ Piiramatu ligipääs otseülekannetele ja järelvaatamisele',
              '✓ Kuni 4 seadet samaaegselt • reklaamivaba vaatamine'
            ];
        const perksHtml = perks.map(function (p) {
          return '<li>' + Core.escapeHtml(p) + '</li>';
        }).join('');

        rootEl.innerHTML =
          '<div class="ad-mod-pb ad-mod-pb--' + parsed.corner + ' ad-mod-pb--extended" data-pb-bug data-pb-extended tabindex="0">' +
            '<div class="ad-mod-pb__compact">' +
              '<span class="ad-mod-pb__mini-badge" aria-hidden="true">' + discount + '</span>' +
              '<div class="ad-mod-pb__compact-copy">' +
                '<span class="ad-mod-pb__compact-kicker"><i class="ad-mod-pb__dot"></i>' + Core.escapeHtml(opts.extKicker || 'EXTENDED BUG') + '</span>' +
                '<strong class="ad-mod-pb__compact-title">' + Core.escapeHtml(opts.extTitle || 'Aastatellimus + sport') + '</strong>' +
              '</div>' +
              '<span class="ad-mod-pb__hover-hint" aria-hidden="true">Hover ›</span>' +
            '</div>' +
            '<div class="ad-mod-pb__drawer">' +
              '<div class="ad-mod-pb__drawer-inner">' +
                '<div class="ad-mod-pb__ext-hero">' +
                  '<div class="ad-mod-pb__ext-visual">' + Core.buildVisualHtml(opts.imageUrl, opts.visualSvg || Core.CAR_SVG, opts.extTitle || 'Promobug') + '</div>' +
                  '<div class="ad-mod-pb__ext-copy">' +
                    '<span class="ad-mod-pb__ext-tag">Kood: ' + code + '</span>' +
                    '<p class="ad-mod-pb__desc">' + Core.escapeHtml(opts.extDesc || 'Soodustus kehtib täna südaööni kõigile tellijatele.') + '</p>' +
                  '</div>' +
                '</div>' +
                '<ul class="ad-mod-pb__ext-perks">' + perksHtml + '</ul>' +
                '<div class="ad-mod-pb__actions">' +
                  '<button type="button" class="ad-mod-pb__cta" data-pb-cta>' + ctaText + '</button>' +
                  '<button type="button" class="ad-mod-pb__close ad-mod-pb__close--text" data-pb-close title="Sulge promobug" aria-label="Sulge promobug">Sulge ×</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>';
      } else {
        rootEl.innerHTML =
          '<div class="ad-mod-pb ad-mod-pb--' + parsed.corner + '" data-pb-bug>' +
            '<div class="ad-mod-pb__top">' +
              '<span class="ad-mod-pb__badge"><i class="ad-mod-pb__dot"></i>' + Core.escapeHtml(opts.badge || 'OTSE-EETRI ERIPAKKUMINE') + '</span>' +
              '<button type="button" class="ad-mod-pb__close" data-pb-close title="Sulge promobug" aria-label="Sulge promobug">×</button>' +
            '</div>' +
            '<div class="ad-mod-pb__body">' +
              '<div class="ad-mod-pb__icon" aria-hidden="true">' + discount + '</div>' +
              '<div class="ad-mod-pb__copy">' +
                '<h3 class="ad-mod-pb__title">' + Core.escapeHtml(opts.title || 'Aastatellimus + spordipakett') + '</h3>' +
                '<p class="ad-mod-pb__desc">Koodiga <strong>' + code + '</strong> kehtib soodustus täna südaööni.</p>' +
              '</div>' +
            '</div>' +
            '<div class="ad-mod-pb__extra" data-pb-extra hidden>' +
              Core.escapeHtml(opts.extraInfo || 'Sisaldab piiramatut ligipääsu kõigile otseülekannetele ja järelvaatamisele kuni 4 seadmes.') +
            '</div>' +
            '<div class="ad-mod-pb__actions">' +
              '<button type="button" class="ad-mod-pb__cta" data-pb-cta>' + ctaText + '</button>' +
              '<button type="button" class="ad-mod-pb__more" data-pb-more aria-expanded="false">Lisainfo</button>' +
            '</div>' +
          '</div>';
      }

      Core.bindImageFallbacks(rootEl);

      const ctaBtn = rootEl.querySelector('[data-pb-cta]');
      if (ctaBtn) {
        const defaultText = ctaBtn.textContent;
        ctaBtn.addEventListener('click', function () {
          const confirmed = ctaBtn.classList.toggle('is-confirmed');
          ctaBtn.textContent = confirmed ? '✓ Kinnitatud' : defaultText;
          Core.emit(container, 'cta', { module: 'promobug', variant: activeVariant, confirmed: confirmed }, opts.onCtaClick);
        });
      }

      const closeBtn = rootEl.querySelector('[data-pb-close]');
      if (closeBtn) {
        closeBtn.addEventListener('click', function () {
          Core.emit(container, 'close', { module: 'promobug', reason: 'user-close' }, opts.onClose);
          if (opts.autoCloseOnAction !== false) {
            exit();
          }
        });
      }

      const moreBtn = rootEl.querySelector('[data-pb-more]');
      const extraEl = rootEl.querySelector('[data-pb-extra]');
      if (moreBtn && extraEl) {
        moreBtn.addEventListener('click', function () {
          const isHidden = extraEl.hasAttribute('hidden');
          if (isHidden) {
            extraEl.removeAttribute('hidden');
            moreBtn.textContent = 'Vähem';
            moreBtn.setAttribute('aria-expanded', 'true');
          } else {
            extraEl.setAttribute('hidden', '');
            moreBtn.textContent = 'Lisainfo';
            moreBtn.setAttribute('aria-expanded', 'false');
          }
        });
      }

      const extEl = rootEl.querySelector('[data-pb-extended]');
      if (extEl) {
        extEl.addEventListener('mouseenter', function () {
          Core.emit(container, 'hoverpause', { module: 'promobug', paused: true }, opts.onHoverPause);
        });
        extEl.addEventListener('mouseleave', function () {
          Core.emit(container, 'hoverpause', { module: 'promobug', paused: false }, opts.onHoverPause);
        });
      }

      Core.emit(container, 'statechange', {
        module: 'promobug',
        variant: activeVariant,
        isExtended: parsed.isExtended
      }, opts.onStateChange);
    }

    function exit(onFinished) {
      clearTimers();
      const bug = rootEl.querySelector('[data-pb-bug]');
      if (!bug) {
        setVariant('zero');
        if (typeof onFinished === 'function') onFinished();
        return;
      }
      exitRaf1 = requestAnimationFrame(function () {
        exitRaf1 = null;
        exitRaf2 = requestAnimationFrame(function () {
          exitRaf2 = null;
          bug.classList.add('is-exiting');
        });
      });
      exitTimer = setTimeout(function () {
        exitTimer = null;
        setVariant('zero');
        Core.emit(container, 'complete', { module: 'promobug' }, opts.onComplete);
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

  AdModules.Promobug = Object.freeze({
    VARIANTS: VARIANTS,
    EXTENDED_VARIANTS: EXTENDED_VARIANTS,
    mount: mount
  });
})(window);
