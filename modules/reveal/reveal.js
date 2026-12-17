(function (root) {
  'use strict';

  var AdModules = root.AdModules = root.AdModules || {};

  var SCENES = {
    kook: {
      id: 'kook',
      brand: 'Pagarikoda Kuldne Koorik',
      beforeLabel: 'Enne',
      afterLabel: 'Pärast',
      cta: { label: 'Telli värske kook', href: '#tellimus-kook' },
      renderBefore: function () {
        return (
          '<svg class="rv-svg" viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
            '<defs>' +
              '<linearGradient id="rv-kook-bg-b" x1="0" y1="0" x2="0" y2="1">' +
                '<stop offset="0%" stop-color="#c9bfb2"/>' +
                '<stop offset="100%" stop-color="#9e9283"/>' +
              '</linearGradient>' +
            '</defs>' +
            '<rect width="800" height="500" fill="url(#rv-kook-bg-b)"/>' +
            '<ellipse cx="400" cy="395" rx="230" ry="38" fill="#7c7266" opacity="0.45"/>' +
            '<ellipse cx="400" cy="385" rx="215" ry="32" fill="#d8d0c5" stroke="#aba092" stroke-width="4"/>' +
            '<path d="M235 270 L565 270 L550 375 C550 392 250 392 250 375 Z" fill="#a88c6c"/>' +
            '<ellipse cx="400" cy="270" rx="165" ry="34" fill="#bda385"/>' +
            '<path d="M275 268 L295 292 L315 275 M410 250 L432 276 L455 262 M495 274 L480 302" stroke="#7d6448" stroke-width="4" fill="none" stroke-linecap="round"/>' +
            '<path d="M320 320 L345 345 L335 365 M465 315 L490 342" stroke="#7d6448" stroke-width="3" fill="none" stroke-linecap="round"/>' +
            '<circle cx="290" cy="392" r="5" fill="#9a7f61"/>' +
            '<circle cx="315" cy="398" r="4" fill="#8b7053"/>' +
            '<circle cx="515" cy="394" r="6" fill="#9a7f61"/>' +
            '<circle cx="488" cy="401" r="3" fill="#8b7053"/>' +
          '</svg>'
        );
      },
      renderAfter: function () {
        return (
          '<svg class="rv-svg" viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
            '<defs>' +
              '<linearGradient id="rv-kook-bg-a" x1="0" y1="0" x2="0" y2="1">' +
                '<stop offset="0%" stop-color="#fff4e0"/>' +
                '<stop offset="100%" stop-color="#f6d5a3"/>' +
              '</linearGradient>' +
            '</defs>' +
            '<rect width="800" height="500" fill="url(#rv-kook-bg-a)"/>' +
            '<ellipse cx="400" cy="395" rx="235" ry="38" fill="#c98b49" opacity="0.3"/>' +
            '<ellipse cx="400" cy="385" rx="215" ry="32" fill="#ffffff" stroke="#e4c297" stroke-width="4"/>' +
            '<path d="M235 265 L565 265 L552 375 C552 394 248 394 248 375 Z" fill="#e5a95d"/>' +
            '<path d="M238 318 Q400 342 562 318 L559 336 Q400 360 241 336 Z" fill="#fff7ea"/>' +
            '<ellipse cx="400" cy="265" rx="165" ry="34" fill="#6b3421"/>' +
            '<path d="M245 270 Q260 315 278 282 Q295 330 318 288 Q345 318 370 290 Q400 335 430 292 Q465 322 492 288 Q522 325 552 272 Z" fill="#6b3421"/>' +
            '<circle cx="330" cy="255" r="16" fill="#d92b3a"/>' +
            '<circle cx="375" cy="246" r="18" fill="#e63946"/>' +
            '<circle cx="425" cy="248" r="17" fill="#d92b3a"/>' +
            '<circle cx="468" cy="256" r="15" fill="#e63946"/>' +
            '<circle cx="400" cy="266" r="15" fill="#c81d25"/>' +
            '<ellipse cx="395" cy="232" rx="18" ry="8" fill="#4f9d53" transform="rotate(-18 395 232)"/>' +
            '<ellipse cx="422" cy="233" rx="16" ry="7" fill="#63b567" transform="rotate(20 422 233)"/>' +
          '</svg>'
        );
      }
    },
    sein: {
      id: 'sein',
      brand: 'Viimistlusstuudio Põhjapind',
      beforeLabel: 'Enne',
      afterLabel: 'Pärast',
      cta: { label: 'Küsi värvipakkumist', href: '#tellimus-sein' },
      renderBefore: function () {
        return (
          '<svg class="rv-svg" viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
            '<rect width="800" height="500" fill="#8b8378"/>' +
            '<rect x="0" y="420" width="800" height="80" fill="#5e574e"/>' +
            '<path d="M80 60 L210 95 L180 230 L60 190 Z" fill="#766d62" opacity="0.8"/>' +
            '<path d="M460 120 L690 85 L720 280 L510 310 Z" fill="#72695e" opacity="0.75"/>' +
            '<path d="M190 0 L225 140 L175 260 L215 390" stroke="#4a433b" stroke-width="5" fill="none"/>' +
            '<path d="M540 30 L510 155 L565 240 L525 360" stroke="#4a433b" stroke-width="4" fill="none"/>' +
            '<path d="M310 160 L370 190 L345 250 L290 220 Z" fill="#9c9489"/>' +
            '<path d="M320 175 L358 195 L340 238 L302 215 Z" fill="#6b5848"/>' +
            '<rect x="0" y="405" width="800" height="16" fill="#6a6258"/>' +
          '</svg>'
        );
      },
      renderAfter: function () {
        return (
          '<svg class="rv-svg" viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
            '<defs>' +
              '<linearGradient id="rv-sein-bg-a" x1="0" y1="0" x2="1" y2="1">' +
                '<stop offset="0%" stop-color="#e7efe9"/>' +
                '<stop offset="100%" stop-color="#cadbd0"/>' +
              '</linearGradient>' +
            '</defs>' +
            '<rect width="800" height="500" fill="url(#rv-sein-bg-a)"/>' +
            '<rect x="0" y="420" width="800" height="80" fill="#d9c2a3"/>' +
            '<rect x="0" y="404" width="800" height="18" fill="#ffffff"/>' +
            '<rect x="160" y="105" width="160" height="210" rx="6" fill="#ffffff" stroke="#b5c7bc" stroke-width="4"/>' +
            '<rect x="182" y="128" width="116" height="164" fill="#4f7c6b"/>' +
            '<circle cx="240" cy="192" r="34" fill="#e9c46a"/>' +
            '<rect x="460" y="140" width="210" height="145" rx="6" fill="#ffffff" stroke="#b5c7bc" stroke-width="4"/>' +
            '<rect x="480" y="160" width="170" height="105" fill="#2f4f4f"/>' +
            '<path d="M480 265 L540 205 L585 245 L620 215 L650 265 Z" fill="#8bb19f"/>' +
          '</svg>'
        );
      }
    },
    maja: {
      id: 'maja',
      brand: 'Koduarendus Metsaveer',
      beforeLabel: 'Enne',
      afterLabel: 'Pärast',
      cta: { label: 'Tutvu projektiga', href: '#tellimus-maja' },
      renderBefore: function () {
        return (
          '<svg class="rv-svg" viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
            '<defs>' +
              '<linearGradient id="rv-maja-sky-b" x1="0" y1="0" x2="0" y2="1">' +
                '<stop offset="0%" stop-color="#cbd5df"/>' +
                '<stop offset="100%" stop-color="#e5ebf0"/>' +
              '</linearGradient>' +
            '</defs>' +
            '<rect width="800" height="310" fill="url(#rv-maja-sky-b)"/>' +
            '<rect y="310" width="800" height="190" fill="#a8b58a"/>' +
            '<polygon points="160,360 640,360 690,445 110,445" fill="#92826c"/>' +
            '<line x1="185" y1="350" x2="185" y2="385" stroke="#d9534f" stroke-width="6"/>' +
            '<line x1="615" y1="350" x2="615" y2="385" stroke="#d9534f" stroke-width="6"/>' +
            '<line x1="185" y1="360" x2="615" y2="360" stroke="#ffffff" stroke-width="3" stroke-dasharray="10 8"/>' +
            '<rect x="260" y="250" width="280" height="110" fill="none" stroke="#5c6c7c" stroke-width="3" stroke-dasharray="12 8"/>' +
            '<polygon points="245,250 400,170 555,250" fill="none" stroke="#5c6c7c" stroke-width="3" stroke-dasharray="12 8"/>' +
          '</svg>'
        );
      },
      renderAfter: function () {
        return (
          '<svg class="rv-svg" viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
            '<defs>' +
              '<linearGradient id="rv-maja-sky-a" x1="0" y1="0" x2="0" y2="1">' +
                '<stop offset="0%" stop-color="#87c5f0"/>' +
                '<stop offset="100%" stop-color="#d8eefc"/>' +
              '</linearGradient>' +
            '</defs>' +
            '<rect width="800" height="310" fill="url(#rv-maja-sky-a)"/>' +
            '<circle cx="670" cy="95" r="38" fill="#ffe17d"/>' +
            '<rect y="310" width="800" height="190" fill="#6ea65b"/>' +
            '<polygon points="340,365 460,365 495,500 305,500" fill="#d9d2c5"/>' +
            '<rect x="250" y="235" width="300" height="135" fill="#f7f4ee"/>' +
            '<polygon points="225,240 400,145 575,240" fill="#2d3e4f"/>' +
            '<rect x="372" y="290" width="56" height="80" rx="3" fill="#8b5e3c"/>' +
            '<rect x="282" y="268" width="60" height="52" rx="3" fill="#74a9c9" stroke="#2d3e4f" stroke-width="4"/>' +
            '<rect x="458" y="268" width="60" height="52" rx="3" fill="#74a9c9" stroke="#2d3e4f" stroke-width="4"/>' +
            '<circle cx="150" cy="275" r="46" fill="#467d41"/>' +
            '<rect x="143" y="315" width="14" height="45" fill="#6b4b32"/>' +
            '<circle cx="655" cy="285" r="38" fill="#518c4a"/>' +
            '<rect x="649" y="318" width="12" height="40" fill="#6b4b32"/>' +
          '</svg>'
        );
      }
    }
  };

  function clamp(val, min, max) {
    return val < min ? min : (val > max ? max : val);
  }

  function prefersReducedMotion() {
    return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function createEl(tag, className, text) {
    var el = document.createElement(tag);
    if (className) {
      el.className = className;
    }
    if (typeof text === 'string') {
      el.textContent = text;
    }
    return el;
  }

  function buildLayerContent(src, fallbackHtml, altText) {
    if (src) {
      var img = document.createElement('img');
      img.className = 'rv-img';
      img.src = src;
      img.alt = altText || '';
      img.draggable = false;
      return img;
    }
    var wrap = createEl('div', 'rv-art');
    wrap.innerHTML = fallbackHtml || '';
    return wrap;
  }

  function mount(container, options) {
    if (!container) {
      throw new Error('AdModules.Reveal: container on kohustuslik');
    }

    var opts = options || {};
    var sceneKey = opts.scene && SCENES[opts.scene] ? opts.scene : 'kook';
    var scene = SCENES[sceneKey];

    var initialPos = typeof opts.initialPosition === 'number' ? clamp(opts.initialPosition, 0, 1) : 0.5;
    var state = {
      position: initialPos,
      scene: sceneKey,
      interacted: false,
      autoplayActive: false,
      destroyed: false
    };

    var autoplayEnabled = opts.autoplay !== false && !prefersReducedMotion();
    var idleDelayMs = typeof opts.idleDelayMs === 'number' ? opts.idleDelayMs : 4000;
    // Pärast kasutaja tegevust jätkub iseliikumine selle aja pärast (0 = ei jätku). Teleris on see vajalik.
    var resumeAfterMs = typeof opts.resumeAfterMs === 'number' ? opts.resumeAfterMs : 15000;

    var dragging = false;
    var activePointerId = null;
    var rafId = null;
    var idleTimer = null;
    var attractStartTime = 0;
    var attractStartPos = initialPos;

    container.innerHTML = '';

    var rootEl = createEl('div', 'rv-root');
    rootEl.setAttribute('data-scene', sceneKey);

    var stageEl = createEl('div', 'rv-stage');

    var afterLayer = createEl('div', 'rv-layer rv-layer-after');
    afterLayer.appendChild(
      buildLayerContent(opts.afterSrc, scene.renderAfter(), opts.afterLabel || scene.afterLabel)
    );

    var beforeLayer = createEl('div', 'rv-layer rv-layer-before');
    beforeLayer.appendChild(
      buildLayerContent(opts.beforeSrc, scene.renderBefore(), opts.beforeLabel || scene.beforeLabel)
    );

    var badgeBefore = createEl('span', 'rv-badge rv-badge-before', opts.beforeLabel || scene.beforeLabel);
    var badgeAfter = createEl('span', 'rv-badge rv-badge-after', opts.afterLabel || scene.afterLabel);

    var brandText = typeof opts.brand === 'string' ? opts.brand : scene.brand;
    var brandEl = createEl('div', 'rv-brand', brandText);

    var dividerEl = createEl('div', 'rv-divider');
    var handleEl = createEl('button', 'rv-handle');
    handleEl.type = 'button';
    handleEl.setAttribute('role', 'slider');
    handleEl.setAttribute('aria-label', 'Võrdlusliugur enne ja pärast');
    handleEl.setAttribute('aria-valuemin', '0');
    handleEl.setAttribute('aria-valuemax', '100');
    handleEl.setAttribute('aria-valuenow', String(Math.round(initialPos * 100)));
    handleEl.innerHTML =
      '<span class="rv-arrows" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24" width="22" height="22">' +
          '<path d="M9 6l-6 6 6 6M15 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
        '</svg>' +
      '</span>';

    var hintEl = createEl('div', 'rv-hint', opts.hintText || 'Lohista');
    dividerEl.appendChild(handleEl);
    dividerEl.appendChild(hintEl);

    stageEl.appendChild(afterLayer);
    stageEl.appendChild(beforeLayer);
    stageEl.appendChild(badgeBefore);
    stageEl.appendChild(badgeAfter);
    stageEl.appendChild(brandEl);
    stageEl.appendChild(dividerEl);

    var ctaData = opts.cta !== undefined ? opts.cta : scene.cta;
    var ctaBar = null;
    var ctaLink = null;
    if (ctaData && ctaData.label) {
      ctaBar = createEl('div', 'rv-cta-bar');
      ctaLink = createEl('a', 'rv-cta', ctaData.label);
      ctaLink.href = ctaData.href || '#';
      if (ctaData.target) {
        ctaLink.target = ctaData.target;
        if (ctaData.target === '_blank') {
          ctaLink.rel = 'noopener noreferrer';
        }
      }
      ctaBar.appendChild(ctaLink);
      stageEl.appendChild(ctaBar);
    }

    rootEl.appendChild(stageEl);
    container.appendChild(rootEl);

    function applySizeClasses() {
      if (state.destroyed) {
        return;
      }
      var w = container.clientWidth || rootEl.clientWidth || 0;
      var h = container.clientHeight || rootEl.clientHeight || 0;
      rootEl.classList.remove('rv-size-sm', 'rv-size-md', 'rv-size-tv');
      if (w >= 1600 || h >= 950) {
        rootEl.classList.add('rv-size-tv');
      } else if (w <= 460) {
        rootEl.classList.add('rv-size-sm');
      } else {
        rootEl.classList.add('rv-size-md');
      }
    }

    function renderPosition(pos, notify) {
      var clamped = clamp(pos, 0, 1);
      state.position = clamped;
      var pct = clamped * 100;
      var rightInset = (100 - pct).toFixed(3) + '%';
      beforeLayer.style.clipPath = 'inset(0 ' + rightInset + ' 0 0)';
      beforeLayer.style.webkitClipPath = 'inset(0 ' + rightInset + ' 0 0)';
      dividerEl.style.left = pct.toFixed(3) + '%';
      handleEl.setAttribute('aria-valuenow', String(Math.round(pct)));

      if (notify && typeof opts.onChange === 'function') {
        opts.onChange({ position: clamped });
      }
    }

    function resumeLater() {
      if (resumeAfterMs > 0) {
        scheduleAttract(resumeAfterMs);
      }
    }

    function hideHint() {
      if (!state.interacted) {
        state.interacted = true;
        rootEl.classList.add('rv-interacted');
      }
    }

    function stopAttract() {
      state.autoplayActive = false;
      if (idleTimer) {
        clearTimeout(idleTimer);
        idleTimer = null;
      }
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function attractStep(now) {
      if (state.destroyed || !state.autoplayActive) {
        return;
      }
      var elapsed = now - attractStartTime;
      var cycleMs = 5200;
      var phase = (elapsed % cycleMs) / cycleMs;
      var wave = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
      var target = 0.2 + wave * 0.6;
      var blend = elapsed < 600 ? elapsed / 600 : 1;
      var pos = attractStartPos + (target - attractStartPos) * blend;
      renderPosition(pos, false);
      rafId = requestAnimationFrame(attractStep);
    }

    function scheduleAttract(delay) {
      if (!autoplayEnabled || state.destroyed) {
        return;
      }
      stopAttract();
      idleTimer = setTimeout(function () {
        if (state.destroyed) {
          return;
        }
        state.autoplayActive = true;
        attractStartTime = root.performance ? root.performance.now() : Date.now();
        attractStartPos = state.position;
        rafId = requestAnimationFrame(attractStep);
      }, typeof delay === 'number' ? delay : idleDelayMs);
    }

    function posFromClientX(clientX) {
      var rect = stageEl.getBoundingClientRect();
      if (!rect.width) {
        return state.position;
      }
      return clamp((clientX - rect.left) / rect.width, 0, 1);
    }

    function onUserInteractStart(clientX) {
      stopAttract();
      hideHint();
      renderPosition(posFromClientX(clientX), true);
    }

    function onPointerDown(e) {
      if (ctaLink && (e.target === ctaLink || ctaLink.contains(e.target))) {
        return;
      }
      if (e.button !== undefined && e.button !== 0) {
        return;
      }
      dragging = true;
      activePointerId = e.pointerId;
      rootEl.classList.add('rv-dragging');
      if (stageEl.setPointerCapture && e.pointerId !== undefined) {
        try {
          stageEl.setPointerCapture(e.pointerId);
        } catch (err) {}
      }
      onUserInteractStart(e.clientX);
    }

    function onPointerMove(e) {
      if (!dragging) {
        return;
      }
      if (activePointerId !== null && e.pointerId !== activePointerId) {
        return;
      }
      renderPosition(posFromClientX(e.clientX), true);
    }

    function onPointerUp(e) {
      if (!dragging) {
        return;
      }
      if (activePointerId !== null && e.pointerId !== activePointerId) {
        return;
      }
      dragging = false;
      activePointerId = null;
      rootEl.classList.remove('rv-dragging');
      resumeLater();
    }

    function onMouseDown(e) {
      if (ctaLink && (e.target === ctaLink || ctaLink.contains(e.target))) {
        return;
      }
      if (e.button !== 0) {
        return;
      }
      dragging = true;
      rootEl.classList.add('rv-dragging');
      onUserInteractStart(e.clientX);
    }

    function onMouseMove(e) {
      if (!dragging) {
        return;
      }
      renderPosition(posFromClientX(e.clientX), true);
    }

    function onMouseUp() {
      if (!dragging) {
        return;
      }
      dragging = false;
      rootEl.classList.remove('rv-dragging');
      resumeLater();
    }

    function onTouchStart(e) {
      if (ctaLink && (e.target === ctaLink || ctaLink.contains(e.target))) {
        return;
      }
      if (!e.touches || !e.touches.length) {
        return;
      }
      dragging = true;
      rootEl.classList.add('rv-dragging');
      onUserInteractStart(e.touches[0].clientX);
    }

    function onTouchMove(e) {
      if (!dragging || !e.touches || !e.touches.length) {
        return;
      }
      e.preventDefault();
      renderPosition(posFromClientX(e.touches[0].clientX), true);
    }

    function onTouchEnd() {
      dragging = false;
      rootEl.classList.remove('rv-dragging');
      resumeLater();
    }

    function onKeyDown(e) {
      var key = e.key || e.keyCode;
      var step = e.shiftKey ? 0.1 : 0.05;
      var next = null;

      if (key === 'ArrowLeft' || key === 'Left' || key === 37) {
        next = state.position - step;
      } else if (key === 'ArrowRight' || key === 'Right' || key === 39) {
        next = state.position + step;
      } else if (key === 'Home' || key === 36) {
        next = 0;
      } else if (key === 'End' || key === 35) {
        next = 1;
      }

      if (next !== null) {
        e.preventDefault();
        stopAttract();
        hideHint();
        renderPosition(next, true);
        resumeLater();
      }
    }

    function onCtaClick(e) {
      stopAttract();
      if (typeof opts.onCtaClick === 'function') {
        opts.onCtaClick(e, { scene: state.scene, position: state.position });
      }
    }

    var usePointer = !!root.PointerEvent;
    if (usePointer) {
      stageEl.addEventListener('pointerdown', onPointerDown);
      root.addEventListener('pointermove', onPointerMove);
      root.addEventListener('pointerup', onPointerUp);
      root.addEventListener('pointercancel', onPointerUp);
    } else {
      stageEl.addEventListener('mousedown', onMouseDown);
      root.addEventListener('mousemove', onMouseMove);
      root.addEventListener('mouseup', onMouseUp);
      stageEl.addEventListener('touchstart', onTouchStart, { passive: true });
      root.addEventListener('touchmove', onTouchMove, { passive: false });
      root.addEventListener('touchend', onTouchEnd);
    }

    handleEl.addEventListener('keydown', onKeyDown);
    if (ctaLink) {
      ctaLink.addEventListener('click', onCtaClick);
    }

    var resizeObserver = null;
    if (root.ResizeObserver) {
      resizeObserver = new root.ResizeObserver(applySizeClasses);
      resizeObserver.observe(container);
    } else {
      root.addEventListener('resize', applySizeClasses);
    }

    applySizeClasses();
    renderPosition(initialPos, false);
    scheduleAttract();

    return {
      setPosition: function (value) {
        if (state.destroyed || typeof value !== 'number') {
          return;
        }
        stopAttract();
        hideHint();
        renderPosition(value, true);
      },
      reset: function () {
        if (state.destroyed) {
          return;
        }
        stopAttract();
        state.interacted = false;
        rootEl.classList.remove('rv-interacted', 'rv-dragging');
        renderPosition(initialPos, false);
        scheduleAttract();
      },
      getState: function () {
        return {
          position: state.position,
          scene: state.scene,
          interacted: state.interacted,
          autoplayActive: state.autoplayActive
        };
      },
      destroy: function () {
        if (state.destroyed) {
          return;
        }
        state.destroyed = true;
        stopAttract();

        if (usePointer) {
          stageEl.removeEventListener('pointerdown', onPointerDown);
          root.removeEventListener('pointermove', onPointerMove);
          root.removeEventListener('pointerup', onPointerUp);
          root.removeEventListener('pointercancel', onPointerUp);
        } else {
          stageEl.removeEventListener('mousedown', onMouseDown);
          root.removeEventListener('mousemove', onMouseMove);
          root.removeEventListener('mouseup', onMouseUp);
          stageEl.removeEventListener('touchstart', onTouchStart);
          root.removeEventListener('touchmove', onTouchMove);
          root.removeEventListener('touchend', onTouchEnd);
        }

        handleEl.removeEventListener('keydown', onKeyDown);
        if (ctaLink) {
          ctaLink.removeEventListener('click', onCtaClick);
        }

        if (resizeObserver) {
          resizeObserver.disconnect();
          resizeObserver = null;
        } else {
          root.removeEventListener('resize', applySizeClasses);
        }

        container.innerHTML = '';
      }
    };
  }

  AdModules.Reveal = {
    mount: mount,
    scenes: SCENES
  };
})(window);
