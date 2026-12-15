/*
 * AdModules.HouseBanner: kiire uusarenduse bänner.
 * Maja pöördub lohistades eelrenderdatud kaadritest (24 × webp), ilma Three.js-ita.
 *   AdModules.HouseBanner.mount('#koht', { title, place, frames: 'assets/maja/', count: 24, offers: [...], onCta })
 */
(function (window) {
  'use strict';
  const AdModules = (window.AdModules = window.AdModules || {});
  const DEFAULT_OFFERS = [
    { rooms: 2, free: 2, from: 184900, area: '52–53 m²' },
    { rooms: 3, free: 8, from: 229500, area: '69–78 m²' },
    { rooms: 4, free: 2, from: 299000, area: '89–99 m²' }
  ];
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function mount(target, options) {
    const host = typeof target === 'string' ? document.querySelector(target) : target;
    if (!host) return null;
    const o = options || {}, count = o.count || 24, base = o.frames || 'assets/maja/', offers = o.offers || DEFAULT_OFFERS;
    const src = function (i) { return base + String(i).padStart(2, '0') + '.webp'; };
    host.classList.add('hb-host');
    host.innerHTML =
      '<div class="hb">' +
        '<div class="hb__view" tabindex="0" role="slider" aria-label="Pööra maja" aria-valuemin="0" aria-valuemax="' + (count - 1) + '" aria-valuenow="0">' +
          '<img src="' + src(0) + '" alt="Viiekorruseline kortermaja" width="800" height="480" draggable="false"><span class="hb__hint">Lohista, et maja pöörata</span></div>' +
        '<div class="hb__info"><p class="hb__place">' + esc(o.place || 'Pargi Kodu, Tallinn') + '</p><p class="hb__title">' + esc(o.title || 'Leia kodu, mille aknast paistab park') + '</p>' +
          '<div class="hb__rooms" role="group" aria-label="Tubade arv">' + offers.map(function (f, i) { return '<button type="button" data-r="' + i + '">' + f.rooms + ' tuba</button>'; }).join('') + '</div>' +
          '<p class="hb__offer" aria-live="polite"></p><button type="button" class="hb__cta">' + esc(o.ctaText || 'Vaata kortereid') + '</button></div>' +
      '</div>';
    const view = host.querySelector('.hb__view'), img = host.querySelector('img'), offer = host.querySelector('.hb__offer');
    const frames = []; let pos = 0, loaded = false, drag = null, raf = 0, dead = false, vel = 0;

    function show() { const i = ((Math.round(pos) % count) + count) % count; if (frames[i] && frames[i].complete) img.src = frames[i].src; view.setAttribute('aria-valuenow', i); }
    function load() {
      if (loaded) return Promise.resolve(); loaded = true;
      return Promise.all(Array.from({ length: count }, function (_, i) { return new Promise(function (ok) { const im = new Image(); im.onload = im.onerror = ok; im.src = src(i); frames[i] = im; }); }));
    }
    function glide() { pos += vel; vel *= 0.93; show(); if (!dead && Math.abs(vel) > 0.02) raf = requestAnimationFrame(glide); }
    view.addEventListener('pointerdown', function (e) { load(); cancelAnimationFrame(raf); vel = 0; drag = { x: e.clientX, p: pos }; view.setPointerCapture(e.pointerId); host.classList.add('is-used'); });
    view.addEventListener('pointermove', function (e) { if (!drag) return; const n = drag.p - (e.clientX - drag.x) / view.clientWidth * count * 0.8; vel = n - pos; pos = n; show(); });
    function up() { if (drag) { drag = null; vel = Math.max(-1, Math.min(1, vel)); raf = requestAnimationFrame(glide); } }
    view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
    view.addEventListener('keydown', function (e) { const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (d) { e.preventDefault(); load(); pos += d; show(); host.classList.add('is-used'); } });

    function pick(i) {
      const f = offers[i];
      host.querySelectorAll('[data-r]').forEach(function (b) { b.setAttribute('aria-pressed', String(Number(b.dataset.r) === i)); });
      offer.innerHTML = '<strong>alates ' + f.from.toLocaleString('et-EE').replace(/\s/g, ' ') + ' €</strong> ' + f.free + ' vaba, ' + esc(f.area);
    }
    host.querySelector('.hb__rooms').addEventListener('click', function (e) { const b = e.target.closest('[data-r]'); if (b) pick(Number(b.dataset.r)); });
    host.querySelector('.hb__cta').addEventListener('click', function () { if (o.onCta) o.onCta(); });
    pick(1);

    /* Üks veerandpööre, kui bänner vaatevälja jõuab: näitab, et maja liigub. */
    const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const io = new IntersectionObserver(function (en) {
      if (!en[0].isIntersecting) return; io.disconnect();
      load().then(function () {
        if (dead || calm || drag || host.classList.contains('is-used')) return;
        const t0 = performance.now();
        (function spin(t) { if (dead || drag) return; const k = Math.min(1, (t - t0) / 1800); pos = 6 * (1 - Math.pow(1 - k, 3)); show(); if (k < 1) raf = requestAnimationFrame(spin); })(t0);
      });
    }, { threshold: 0.4 });
    io.observe(host);
    return { destroy: function () { dead = true; io.disconnect(); cancelAnimationFrame(raf); host.innerHTML = ''; host.classList.remove('hb-host', 'is-used'); } };
  }
  AdModules.HouseBanner = Object.freeze({ mount: mount });
})(window);
