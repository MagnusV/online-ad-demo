/**
 * AdModules.Preroll — iseseisev Pre-roll videoreklaami moodul (5 s / 10 s / 15 s).
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core;

  const VARIANTS = Object.freeze([
    { id: '5s', label: '5 sek', durationMs: 5000, skippable: false },
    { id: '10s', label: '10 sek', durationMs: 10000, skippable: true },
    { id: '15s', label: '15 sek', durationMs: 15000, skippable: true }
  ]);

  const TRANSITIONS = Object.freeze([
    { id: 'matte-wipe', label: 'Matte (külg)' },
    { id: 'matte-split', label: 'Matte (kardin)' },
    { id: 'matte-iris', label: 'Matte (ring)' },
    { id: 'fade', label: 'Tavaline' }
  ]);

  const VALID_TRANSITIONS = Object.freeze({
    'matte-wipe': true,
    'matte-split': true,
    'matte-iris': true,
    fade: true
  });

  const SKIP_DELAY_MS = 5000;

  function normalizeTransition(value) {
    return (typeof value === 'string' && VALID_TRANSITIONS[value]) ? value : 'matte-wipe';
  }

  function getSpec(variant) {
    for (let i = 0; i < VARIANTS.length; i += 1) {
      if (VARIANTS[i].id === variant) return VARIANTS[i];
    }
    return VARIANTS[1];
  }

  function mount(target, options) {
    const container = Core.resolveContainer(target);
    if (!container) return null;

    const opts = options || {};
    const rootEl = document.createElement('div');
    rootEl.className = 'ad-mod-root ad-mod-layer';

    let activeVariant = 'zero';
    let activeTransition = normalizeTransition(opts.transition);
    let exitTimer = null;
    let exitRaf1 = null;
    let exitRaf2 = null;
    let cachedSecEl = null;
    let cachedFillEl = null;
    let cachedSkipEl = null;
    let lastSecText = '';
    let lastSkipText = '';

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
      activeVariant = variant || 'zero';
      lastSecText = '';
      lastSkipText = '';

      if (activeVariant === 'zero') {
        rootEl.innerHTML = '';
        cachedSecEl = cachedFillEl = cachedSkipEl = null;
        Core.emit(container, 'statechange', { module: 'preroll', variant: 'zero' }, opts.onStateChange);
        return null;
      }

      const spec = getSpec(activeVariant);
      const totalSec = Math.round(spec.durationMs / 1000);
      const brand = opts.brand || 'NORDVOLT E-GT';
      const title = opts.title || 'Tuleviku jõudlus. 540 km ühe laadimisega.';
      const desc = opts.desc || '100% elektriline nelikvedu, kiirlaadimine 18 minutiga ja 11 kW kodulaadija tasuta kaasa.';
      const ctaText = opts.ctaText || 'Broneeri proovisõit';
      const note = opts.note || 'Kuumakse alates 399 € • 5 a garantii';
      const skipText = spec.skippable ? 'Jäta vahele 5 s pärast' : 'Reklaam • ' + totalSec + ' s';

      const transitionClass = activeTransition !== 'fade' ? (' ad-mod-pr--' + activeTransition) : '';

      rootEl.innerHTML =
        '<div class="ad-mod-pr' + transitionClass + '" data-pr-overlay>' +
          '<div class="ad-mod-pr__top">' +
            '<div class="ad-mod-pr__meta">' +
              '<span class="ad-mod-pr__badge">REKLAAM • ' + totalSec + ' S</span>' +
              '<span class="ad-mod-pr__countdown">Põhivideo algab <strong data-pr-sec>' + totalSec.toFixed(1) + ' s</strong> pärast</span>' +
            '</div>' +
            '<span class="ad-mod-pr__channel">Pre-roll spot</span>' +
          '</div>' +
          '<div class="ad-mod-pr__stage">' +
            '<div class="ad-mod-pr__copy">' +
              '<span class="ad-mod-pr__brand"><i class="ad-mod-pr__brand-dot"></i>' + Core.escapeHtml(brand) + '</span>' +
              '<h3 class="ad-mod-pr__title">' + Core.escapeHtml(title) + '</h3>' +
              '<p class="ad-mod-pr__desc">' + Core.escapeHtml(desc) + '</p>' +
              '<div class="ad-mod-pr__actions">' +
                '<button type="button" class="ad-mod-pr__cta" data-pr-cta>' + Core.escapeHtml(ctaText) + '</button>' +
                '<span class="ad-mod-pr__note">' + Core.escapeHtml(note) + '</span>' +
              '</div>' +
            '</div>' +
            '<div class="ad-mod-pr__visual">' + Core.buildVisualHtml(opts.imageUrl, opts.visualSvg || Core.CAR_SVG, brand) + '</div>' +
          '</div>' +
          '<div class="ad-mod-pr__bottom">' +
            '<button type="button" class="ad-mod-pr__skip" data-pr-skip disabled>' + skipText + '</button>' +
          '</div>' +
          '<div class="ad-mod-pr__progress" aria-hidden="true">' +
            '<div class="ad-mod-pr__progress-fill" data-pr-fill style="transform:scaleX(0)"></div>' +
          '</div>' +
        '</div>';

      cachedSecEl = rootEl.querySelector('[data-pr-sec]');
      Core.bindImageFallbacks(rootEl);
      cachedFillEl = rootEl.querySelector('[data-pr-fill]');
      cachedSkipEl = rootEl.querySelector('[data-pr-skip]');

      const ctaBtn = rootEl.querySelector('[data-pr-cta]');
      if (ctaBtn) {
        const defaultLabel = ctaBtn.textContent;
        ctaBtn.addEventListener('click', function () {
          const confirmed = ctaBtn.classList.toggle('is-confirmed');
          ctaBtn.textContent = confirmed ? '✓ Kinnitatud' : defaultLabel;
          Core.emit(container, 'cta', { module: 'preroll', variant: activeVariant, confirmed: confirmed }, opts.onCtaClick);
        });
      }

      if (cachedSkipEl) {
        cachedSkipEl.addEventListener('click', function () {
          if (cachedSkipEl.disabled) return;
          const detail = { module: 'preroll', reason: 'skip', variant: activeVariant };
          if (typeof opts.onSkip === 'function') {
            opts.onSkip(detail);
          }
          Core.emit(container, 'close', detail, opts.onClose);
          if (opts.autoCloseOnSkip !== false) {
            exit();
          }
        });
      }

      Core.emit(container, 'statechange', {
        module: 'preroll',
        variant: activeVariant,
        transition: activeTransition,
        durationMs: spec.durationMs
      }, opts.onStateChange);
      return spec;
    }

    function setTransition(transition, replayIfActive) {
      activeTransition = normalizeTransition(transition);
      if (activeVariant !== 'zero' && replayIfActive !== false) {
        setVariant(activeVariant);
      } else {
        Core.emit(container, 'statechange', {
          module: 'preroll',
          variant: activeVariant,
          transition: activeTransition
        }, opts.onStateChange);
      }
    }

    function setProgress(elapsedMs, durationMs) {
      if (activeVariant === 'zero') return;
      const spec = getSpec(activeVariant);
      const total = durationMs || spec.durationMs;
      const clampedEl = Core.clamp(elapsedMs, 0, total);
      const remMs = Math.max(0, total - clampedEl);
      const ratio = clampedEl / total;
      const secText = (remMs / 1000).toFixed(1) + ' s';

      if (cachedFillEl) {
        cachedFillEl.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
      }
      if (secText !== lastSecText) {
        lastSecText = secText;
        if (cachedSecEl) cachedSecEl.textContent = secText;
      }
      if (cachedSkipEl) {
        let nextSkip = '';
        let canSkip = false;
        if (spec.skippable) {
          const waitMs = Math.max(0, SKIP_DELAY_MS - clampedEl);
          if (waitMs <= 0) {
            canSkip = true;
            nextSkip = 'Jäta reklaam vahele ›';
          } else {
            nextSkip = 'Jäta vahele ' + Math.ceil(waitMs / 1000) + ' s pärast';
          }
        } else {
          nextSkip = 'Reklaam lõpeb ' + secText;
        }
        if (nextSkip !== lastSkipText) {
          lastSkipText = nextSkip;
          cachedSkipEl.textContent = nextSkip;
        }
        cachedSkipEl.disabled = !canSkip;
        cachedSkipEl.classList.toggle('is-ready', canSkip);
      }
    }

    function exit(onFinished) {
      clearTimers();
      const overlay = rootEl.querySelector('[data-pr-overlay]');
      if (!overlay) {
        setVariant('zero');
        if (typeof onFinished === 'function') onFinished();
        return;
      }
      exitRaf1 = requestAnimationFrame(function () {
        exitRaf1 = null;
        exitRaf2 = requestAnimationFrame(function () {
          exitRaf2 = null;
          overlay.classList.add('is-exiting');
        });
      });
      exitTimer = setTimeout(function () {
        exitTimer = null;
        setVariant('zero');
        Core.emit(container, 'complete', { module: 'preroll' }, opts.onComplete);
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
      setTransition: setTransition,
      getTransition: function () { return activeTransition; },
      setProgress: setProgress,
      getVariant: function () { return activeVariant; },
      getDurationMs: function (v) { return getSpec(v || activeVariant).durationMs; },
      exit: exit,
      reset: reset,
      destroy: destroy
    };
  }

  AdModules.Preroll = Object.freeze({
    VARIANTS: VARIANTS,
    TRANSITIONS: TRANSITIONS,
    getSpec: getSpec,
    mount: mount
  });
})(window);
