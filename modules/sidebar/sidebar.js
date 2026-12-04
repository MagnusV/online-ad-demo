/**
 * AdModules.Sidebar — iseseisev küljeriba moodul (vasak/parem, tavaline / kitsas / ekstra).
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core;

  const LEFT_VARIANTS = Object.freeze([
    { id: 'left', label: 'Vasak' },
    { id: 'left-narrow', label: 'Vasak kitsas' },
    { id: 'left-extra', label: 'Vasak ekstra' }
  ]);

  const RIGHT_VARIANTS = Object.freeze([
    { id: 'right', label: 'Parem' },
    { id: 'right-narrow', label: 'Parem kitsas' },
    { id: 'right-extra', label: 'Parem ekstra' }
  ]);

  const DEFAULT_PRODUCTS = Object.freeze([
    {
      title: 'Nordvolt E-GT AWD',
      desc: 'Kiirlaadimine 18 min ja nelikvedu põhivarustuses.',
      price: 'alates 44 900 €'
    },
    {
      title: 'Kodu- ja äripakett 11 kW',
      desc: 'Paigaldus ja garantii kogu Eestis.',
      price: '0 € kampaaniakuul'
    },
    {
      title: 'Talvine hooldus ja rehvid',
      desc: 'Täisvarustus kohe kättesaadavaks.',
      price: '399 € / kuus'
    }
  ]);

  function parseVariant(variant) {
    switch (variant) {
      case 'left': return { side: 'left', styleType: 'default' };
      case 'left-narrow': return { side: 'left', styleType: 'narrow' };
      case 'left-extra': return { side: 'left', styleType: 'extra' };
      case 'right': return { side: 'right', styleType: 'default' };
      case 'right-narrow': return { side: 'right', styleType: 'narrow' };
      case 'right-extra': return { side: 'right', styleType: 'extra' };
      default: return null;
    }
  }

  function buildBreakoutHtml(side, opts) {
    return (
      '<div class="ad-mod-sb-breakout ad-mod-sb-breakout--' + side + '" aria-hidden="true">' +
        '<span class="ad-mod-sb-breakout__beam"></span>' +
        '<span class="ad-mod-sb-breakout__ring"></span>' +
        '<div class="ad-mod-sb-breakout__wing">' +
          '<span class="ad-mod-sb-breakout__pill">' + Core.escapeHtml(opts.extraPill || 'EKSTRA • -25%') + '</span>' +
          '<div class="ad-mod-sb-breakout__car">' + (opts.visualSvg || Core.CAR_SVG) + '</div>' +
          '<span class="ad-mod-sb-breakout__caption">' + Core.escapeHtml(opts.extraCaption || '11 kW laadija tasuta kaasa') + '</span>' +
        '</div>' +
      '</div>'
    );
  }

  function mount(target, options) {
    const container = Core.resolveContainer(target);
    if (!container) return null;

    const opts = options || {};
    const products = Array.isArray(opts.products) && opts.products.length ? opts.products : DEFAULT_PRODUCTS;
    const rootEl = document.createElement('div');
    rootEl.className = 'ad-mod-root ad-mod-layer';

    let activeVariant = 'zero';
    let productIndex = 0;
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

    function updateCardsInPlace() {
      const idx = ((productIndex % products.length) + products.length) % products.length;
      const prod = products[idx];
      const rail = rootEl.querySelector('[data-sb-rail]');
      if (!rail) return;
      const counterEl = rail.querySelector('[data-sb-counter]');
      const titleEl = rail.querySelector('[data-sb-title]');
      const descEl = rail.querySelector('[data-sb-desc]');
      const priceEl = rail.querySelector('[data-sb-price]');
      if (counterEl) counterEl.textContent = (idx + 1) + '/' + products.length;
      if (titleEl) titleEl.textContent = prod.title;
      if (descEl) descEl.textContent = prod.desc;
      if (priceEl) priceEl.textContent = prod.price;

      Core.emit(container, 'statechange', {
        module: 'sidebar',
        variant: activeVariant,
        productIndex: idx,
        product: prod
      }, opts.onStateChange);
    }

    function setVariant(variant) {
      clearTimers();
      const parsed = parseVariant(variant);
      activeVariant = parsed ? variant : 'zero';

      if (!parsed) {
        rootEl.innerHTML = '';
        Core.emit(container, 'statechange', { module: 'sidebar', variant: 'zero' }, opts.onStateChange);
        return;
      }

      const idx = ((productIndex % products.length) + products.length) % products.length;
      const prod = products[idx];
      const isNarrow = parsed.styleType === 'narrow';
      const isExtra = parsed.styleType === 'extra';
      const modifierClass = isNarrow
        ? ' ad-mod-sb--narrow'
        : (isExtra ? ' ad-mod-sb--extra' : '');
      const brandLabel = isNarrow
        ? (opts.narrowBrand || 'KITSAS')
        : (isExtra ? (opts.extraBrand || 'EKSTRA') : (opts.brand || 'KÜLJERIBA'));
      const prevLabel = isNarrow ? '‹' : '‹ Eelmine';
      const nextLabel = isNarrow ? '›' : 'Järgmine ›';
      const ctaLabel = isNarrow ? (opts.narrowCta || 'Vaata') : (opts.ctaText || 'Vaata pakkumist');

      rootEl.innerHTML =
        '<aside class="ad-mod-sb ad-mod-sb--' + parsed.side + modifierClass + '" data-sb-rail>' +
          (isExtra ? buildBreakoutHtml(parsed.side, opts) : '') +
          '<div class="ad-mod-sb__head">' +
            '<span class="ad-mod-sb__brand"><i class="ad-mod-sb__dot"></i>' + Core.escapeHtml(brandLabel) + '</span>' +
            '<span class="ad-mod-sb__tag" data-sb-counter>' + (idx + 1) + '/' + products.length + '</span>' +
          '</div>' +
          '<div class="ad-mod-sb__card">' +
            '<div class="ad-mod-sb__visual">' + Core.buildVisualHtml(prod.imageUrl || opts.imageUrl, opts.visualSvg || Core.CAR_SVG, prod.title) + '</div>' +
            '<h3 class="ad-mod-sb__title" data-sb-title>' + Core.escapeHtml(prod.title) + '</h3>' +
            '<p class="ad-mod-sb__desc" data-sb-desc>' + Core.escapeHtml(prod.desc) + '</p>' +
            '<div class="ad-mod-sb__price" data-sb-price>' + Core.escapeHtml(prod.price) + '</div>' +
          '</div>' +
          '<div class="ad-mod-sb__nav">' +
            '<button type="button" data-sb-prev aria-label="Eelmine toode">' + prevLabel + '</button>' +
            '<button type="button" data-sb-next aria-label="Järgmine toode">' + nextLabel + '</button>' +
          '</div>' +
          '<button type="button" class="ad-mod-sb__cta" data-sb-cta>' + Core.escapeHtml(ctaLabel) + '</button>' +
        '</aside>';

      const prevBtn = rootEl.querySelector('[data-sb-prev]');
      Core.bindImageFallbacks(rootEl);
      const nextBtn = rootEl.querySelector('[data-sb-next]');
      const ctaBtn = rootEl.querySelector('[data-sb-cta]');

      if (prevBtn) {
        prevBtn.addEventListener('click', function () {
          productIndex = (productIndex - 1 + products.length) % products.length;
          updateCardsInPlace();
        });
      }
      if (nextBtn) {
        nextBtn.addEventListener('click', function () {
          productIndex = (productIndex + 1) % products.length;
          updateCardsInPlace();
        });
      }
      if (ctaBtn) {
        const defaultText = ctaBtn.textContent;
        ctaBtn.addEventListener('click', function () {
          const confirmed = ctaBtn.classList.toggle('is-confirmed');
          ctaBtn.textContent = confirmed ? '✓ Kinnitatud' : defaultText;
          Core.emit(container, 'cta', {
            module: 'sidebar',
            variant: activeVariant,
            product: products[((productIndex % products.length) + products.length) % products.length],
            confirmed: confirmed
          }, opts.onCtaClick);
        });
      }

      Core.emit(container, 'statechange', {
        module: 'sidebar',
        variant: activeVariant,
        productIndex: idx
      }, opts.onStateChange);
    }

    function exit(onFinished) {
      clearTimers();
      const rail = rootEl.querySelector('[data-sb-rail]');
      if (!rail) {
        setVariant('zero');
        if (typeof onFinished === 'function') onFinished();
        return;
      }
      exitRaf1 = requestAnimationFrame(function () {
        exitRaf1 = null;
        exitRaf2 = requestAnimationFrame(function () {
          exitRaf2 = null;
          rail.classList.add('is-exiting');
        });
      });
      exitTimer = setTimeout(function () {
        exitTimer = null;
        setVariant('zero');
        Core.emit(container, 'complete', { module: 'sidebar' }, opts.onComplete);
        if (typeof onFinished === 'function') onFinished();
      }, Core.EXIT_MS);
    }

    function reset() {
      productIndex = 0;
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

  AdModules.Sidebar = Object.freeze({
    LEFT_VARIANTS: LEFT_VARIANTS,
    RIGHT_VARIANTS: RIGHT_VARIANTS,
    DEFAULT_PRODUCTS: DEFAULT_PRODUCTS,
    mount: mount
  });
})(window);
