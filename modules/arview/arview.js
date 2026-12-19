/*
 * AdModules.ArView: toode vaataja enda toas (liitreaalsus) ja 3D-vaade.
 * Vajab lehel skripti js/vendor/model-viewer.min.js (type="module") ja soovi korral js/vendor/qrcode.js.
 *   AdModules.ArView.mount(el, { models: [...], model: 'diivan', brand, ctaText, shareUrl: function (id, colorIdx) {} })
 * Telefonis avab nupp kaamera ja paneb toote ruumi. Arvutis näitab QR-koodi, mille telefon avab samal mudelil.
 */
(function (root) {
  'use strict';
  var AdModules = root.AdModules = root.AdModules || {};

  var COLORS = [
    { n: 'Salvei', c: '#2f6b60' }, { n: 'Liiv', c: '#c9b79c' },
    { n: 'Grafiit', c: '#3a3f47' }, { n: 'Rooste', c: '#a8543a' }
  ];
  var MODELS = [
    { id: 'diivan', name: 'Kaldapuu diivan', price: '1 290 €', size: '200 × 90 × 80 cm', src: 'modules/arview/models/diivan.glb' },
    { id: 'tool', name: 'Soovik tool', price: '149 €', size: '46 × 46 × 94 cm', src: 'modules/arview/models/tool.glb' },
    { id: 'laud', name: 'Lainetus diivanilaud', price: '320 €', size: '110 × 60 × 42 cm', src: 'modules/arview/models/laud.glb' }
  ];

  function hexToRgba(hex) {
    var h = hex.replace('#', '');
    return [parseInt(h.substr(0, 2), 16) / 255, parseInt(h.substr(2, 2), 16) / 255, parseInt(h.substr(4, 2), 16) / 255, 1];
  }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pickModel(models, id) {
    for (var i = 0; i < models.length; i++) { if (models[i].id === id) { return i; } }
    return 0;
  }
  function isTouch() {
    return !!(root.matchMedia && root.matchMedia('(pointer: coarse)').matches);
  }

  function mount(container, options) {
    if (!container) { throw new Error('AdModules.ArView: container on kohustuslik'); }
    var o = options || {};
    var models = o.models && o.models.length ? o.models : MODELS;
    var colors = o.colors && o.colors.length ? o.colors : COLORS;
    var st = { m: pickModel(models, o.model), c: Math.min(colors.length - 1, Math.max(0, parseInt(o.color, 10) || 0)), ar: false, destroyed: false };
    var reduce = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var touch = isTouch();

    container.innerHTML = '';
    var rootEl = document.createElement('div');
    rootEl.className = 'ar-root';
    rootEl.innerHTML =
      '<div class="ar-stage"><div class="ar-view"></div><p class="ar-hint">Lohista pööramiseks</p></div>' +
      '<div class="ar-panel">' +
        '<p class="ar-brand">' + esc(o.brand || 'Kodukamin') + '</p>' +
        '<div class="ar-tabs" role="group" aria-label="Toode"></div>' +
        '<h2 class="ar-name"></h2><p class="ar-meta"></p><p class="ar-price"></p>' +
        '<div class="ar-sw" role="group" aria-label="Värv"></div>' +
        '<button type="button" class="ar-cta"></button>' +
        '<div class="ar-qr" hidden><div class="ar-qr-img"></div><p>Skaneeri telefoniga ja pane toode oma tuppa.</p></div>' +
        '<p class="ar-note" hidden></p>' +
      '</div>';
    container.appendChild(rootEl);

    var viewHost = rootEl.querySelector('.ar-view');
    var tabsEl = rootEl.querySelector('.ar-tabs');
    var nameEl = rootEl.querySelector('.ar-name');
    var metaEl = rootEl.querySelector('.ar-meta');
    var priceEl = rootEl.querySelector('.ar-price');
    var swEl = rootEl.querySelector('.ar-sw');
    var ctaEl = rootEl.querySelector('.ar-cta');
    var qrBox = rootEl.querySelector('.ar-qr');
    var qrImg = rootEl.querySelector('.ar-qr-img');
    var noteEl = rootEl.querySelector('.ar-note');
    var viewer = null;

    function applyColor() {
      if (!viewer || !viewer.model || !viewer.model.materials) { return; }
      var rgba = hexToRgba(colors[st.c].c);
      viewer.model.materials.forEach(function (m) {
        if (m.name === 'body') { m.pbrMetallicRoughness.setBaseColorFactor(rgba); }
      });
    }

    function shareUrl() {
      if (typeof o.shareUrl === 'function') { return o.shareUrl(models[st.m].id, st.c); }
      var base = root.location.origin + root.location.pathname;
      return base + '?o=' + encodeURIComponent(models[st.m].id) + '&c=' + st.c;
    }

    function paintQr() {
      qrImg.innerHTML = '';
      if (typeof root.qrcode !== 'function') { qrImg.textContent = shareUrl(); return; }
      try {
        var q = root.qrcode(0, 'M');
        q.addData(shareUrl());
        q.make();
        qrImg.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
      } catch (e) { qrImg.textContent = ''; }
    }

    function paint() {
      var m = models[st.m];
      nameEl.textContent = m.name;
      metaEl.textContent = m.size || '';
      priceEl.textContent = m.price || '';
      tabsEl.innerHTML = models.map(function (x, i) {
        return '<button type="button" data-m="' + i + '" aria-pressed="' + (i === st.m) + '">' + esc(x.name.split(' ').pop()) + '</button>';
      }).join('');
      swEl.innerHTML = colors.map(function (c, i) {
        return '<button type="button" data-c="' + i + '" aria-label="' + esc(c.n) + '" title="' + esc(c.n) + '" aria-pressed="' + (i === st.c) + '" style="--sw:' + c.c + '"></button>';
      }).join('');
      ctaEl.textContent = touch ? (o.ctaText || 'Vaata oma toas') : (o.ctaDesktop || 'Vaata oma toas (telefonis)');
      paintQr();
    }

    function buildViewer() {
      if (viewer && viewer.parentNode) { viewer.parentNode.removeChild(viewer); }
      viewer = document.createElement('model-viewer');
      viewer.setAttribute('src', models[st.m].src);
      viewer.setAttribute('alt', models[st.m].name + ', 3D-mudel');
      viewer.setAttribute('camera-controls', '');
      if (!reduce) { viewer.setAttribute('auto-rotate', ''); viewer.setAttribute('auto-rotate-delay', '1500'); }
      viewer.setAttribute('ar', '');
      viewer.setAttribute('ar-modes', 'webxr scene-viewer quick-look');
      viewer.setAttribute('ar-scale', 'fixed');
      viewer.setAttribute('shadow-intensity', '1.1');
      viewer.setAttribute('shadow-softness', '0.8');
      viewer.setAttribute('environment-image', 'neutral');
      viewer.setAttribute('exposure', '0.8');
      viewer.setAttribute('camera-orbit', '35deg 70deg auto');
      viewer.setAttribute('interaction-prompt', 'none');
      viewer.addEventListener('load', function () {
        applyColor();
        st.ar = !!viewer.canActivateAR;
        updateAr();
      });
      viewer.addEventListener('error', function () {
        noteEl.hidden = false;
        noteEl.textContent = 'Mudelit ei õnnestunud laadida.';
      });
      viewHost.appendChild(viewer);
    }

    function updateAr() {
      if (touch) {
        qrBox.hidden = true;
        noteEl.hidden = st.ar;
        if (!st.ar) { noteEl.textContent = 'Sellel seadmel liitreaalsust ei toetata. Ava leht Androidi Chrome\'is või iPhone\'i Safaris.'; }
        ctaEl.disabled = !st.ar;
      } else {
        qrBox.hidden = false;
        noteEl.hidden = true;
        ctaEl.disabled = false;
      }
    }

    function onClick(e) {
      var t = e.target.closest ? e.target.closest('button') : null;
      if (!t || !rootEl.contains(t)) { return; }
      if (t.hasAttribute('data-m')) {
        st.m = parseInt(t.getAttribute('data-m'), 10);
        buildViewer(); paint(); updateAr();
        if (typeof o.onChange === 'function') { o.onChange({ model: models[st.m].id, color: st.c }); }
      } else if (t.hasAttribute('data-c')) {
        st.c = parseInt(t.getAttribute('data-c'), 10);
        applyColor(); paint();
      } else if (t === ctaEl) {
        if (touch && viewer && viewer.canActivateAR) { viewer.activateAR(); }
        else { qrBox.hidden = false; qrBox.classList.add('ar-qr-pulse'); setTimeout(function () { qrBox.classList.remove('ar-qr-pulse'); }, 900); }
        if (typeof o.onCtaClick === 'function') { o.onCtaClick({ model: models[st.m].id, color: st.c }); }
      }
    }
    rootEl.addEventListener('click', onClick);

    function resize() {
      var w = container.clientWidth || root.innerWidth;
      var h = container.clientHeight || root.innerHeight;
      rootEl.classList.toggle('ar-size-sm', w < 720);
      rootEl.classList.toggle('ar-size-tv', w >= 1600 || h >= 950);
      rootEl.classList.toggle('ar-short', h < 520);
    }
    var ro = null;
    if (root.ResizeObserver) { ro = new root.ResizeObserver(resize); ro.observe(container); } else { root.addEventListener('resize', resize); }
    resize();

    function start() {
      if (st.destroyed) { return; }
      buildViewer(); paint(); updateAr();
    }
    if (root.customElements && !root.customElements.get('model-viewer')) {
      var done = false;
      root.customElements.whenDefined('model-viewer').then(function () { if (!done) { done = true; start(); } });
      setTimeout(function () {
        if (!done && !root.customElements.get('model-viewer')) {
          done = true; paint();
          noteEl.hidden = false; noteEl.textContent = 'Lisa lehele js/vendor/model-viewer.min.js.';
        }
      }, 6000);
    } else { start(); }

    return {
      reset: function () { st.m = pickModel(models, o.model); st.c = 0; buildViewer(); paint(); updateAr(); },
      select: function (id) { st.m = pickModel(models, id); buildViewer(); paint(); updateAr(); },
      getState: function () { return { model: models[st.m].id, color: st.c, arSupported: st.ar }; },
      destroy: function () {
        st.destroyed = true;
        rootEl.removeEventListener('click', onClick);
        if (ro) { ro.disconnect(); } else { root.removeEventListener('resize', resize); }
        container.innerHTML = '';
      }
    };
  }

  AdModules.ArView = { mount: mount, models: MODELS, colors: COLORS };
})(typeof window !== 'undefined' ? window : globalThis);
