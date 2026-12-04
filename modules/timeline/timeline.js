/**
 * AdModules.Timeline — iseseisev taimeri (SVG joone-ring) ja scrubbitava ajatelje moodul.
 *
 * Kasutus:
 *   const tl = AdModules.Timeline.mount('#my-timeline', {
 *     durationMs: 10000,
 *     autoPlay: true,
 *     onTick: ({ elapsedMs, remainingMs, elapsedRatio, remainingRatio }) => {},
 *     onScrub: ({ ratio, elapsedMs, finalize }) => {},
 *     onComplete: () => {}
 *   });
 *   tl.play(0); tl.pause(); tl.reset(); tl.destroy();
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core;
  const RING_RADIUS = 18;
  const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
  const KEYBOARD_STEP_MS = 500;
  const TICKS_CACHE = {};

  function getTicksHtml(totalSec) {
    const key = Math.max(1, Math.round(totalSec));
    if (!TICKS_CACHE[key]) {
      const steps = key * 2;
      let html = '';
      for (let i = 0; i <= steps; i += 1) {
        const cls = i % 2 === 0 ? 'ad-mod-tl__tick--major' : 'ad-mod-tl__tick--minor';
        html += '<span class="ad-mod-tl__tick ' + cls + '"></span>';
      }
      TICKS_CACHE[key] = '<div class="ad-mod-tl__ticks" aria-hidden="true">' + html + '</div>';
    }
    return TICKS_CACHE[key];
  }

  function mount(target, options) {
    const container = Core.resolveContainer(target);
    if (!container) return null;

    const opts = options || {};
    let durationMs = typeof opts.durationMs === 'number' && opts.durationMs > 0
      ? opts.durationMs
      : Core.DEFAULT_DURATION_MS;
    let isZero = Boolean(opts.isZero);
    let currentElapsedMs = isZero ? durationMs : Core.clamp(Number(opts.startElapsedMs) || 0, 0, durationMs);
    let isPlaying = false;
    let isScrubbing = false;
    let destroyed = false;
    let rafId = null;
    let endTimer = null;
    let runStart = 0;
    let lastSecText = '';

    const rootEl = document.createElement('div');
    rootEl.className = 'ad-mod-root ad-mod-tl';

    let ringEl = null;
    let secEl = null;
    let subEl = null;
    let trackEl = null;
    let valEl = null;
    let fillEl = null;
    let thumbEl = null;

    function stopTimers() {
      isPlaying = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (endTimer) {
        clearTimeout(endTimer);
        endTimer = null;
      }
    }

    function renderDom() {
      const totalSec = Math.round(durationMs / 1000);
      const remainingMs = isZero ? 0 : Math.max(0, durationMs - currentElapsedMs);
      const remRatio = isZero ? 0 : remainingMs / durationMs;
      const elRatio = isZero ? 1 : currentElapsedMs / durationMs;
      const secText = (remainingMs / 1000).toFixed(1) + ' s';
      const subLabel = isZero ? 'Null-olek' : 'Kestus ' + totalSec + ' s';
      const dashOffset = RING_CIRCUMFERENCE * (1 - Core.clamp(remRatio, 0, 1));

      rootEl.innerHTML =
        '<div class="ad-mod-tl__timer" aria-live="off">' +
          '<svg class="ad-mod-tl__ring" viewBox="0 0 44 44" aria-hidden="true">' +
            '<circle class="ad-mod-tl__ring-track" cx="22" cy="22" r="' + RING_RADIUS + '"></circle>' +
            '<circle class="ad-mod-tl__ring-progress" data-tl-ring cx="22" cy="22" r="' + RING_RADIUS + '" ' +
              'stroke-dasharray="' + RING_CIRCUMFERENCE.toFixed(2) + '" ' +
              'stroke-dashoffset="' + dashOffset.toFixed(2) + '"></circle>' +
          '</svg>' +
          '<span class="ad-mod-tl__sec" data-tl-sec>' + Core.escapeHtml(secText) + '</span>' +
          '<span class="ad-mod-tl__sub" data-tl-sub>' + Core.escapeHtml(subLabel) + '</span>' +
        '</div>' +
        '<div class="ad-mod-tl__bar">' +
          '<div class="ad-mod-tl__head">' +
            '<span>' + Core.escapeHtml(opts.label || 'Timeline') + '</span>' +
            '<span class="ad-mod-tl__val" data-tl-val>' + Core.escapeHtml(secText) + '</span>' +
          '</div>' +
          '<div class="ad-mod-tl__track" data-tl-track role="slider" tabindex="0" ' +
            'aria-label="Ajatelg (0 kuni ' + totalSec + ' sekundit)" aria-valuemin="0" aria-valuemax="' + totalSec + '" ' +
            'aria-valuenow="' + (elRatio * totalSec).toFixed(1) + '" aria-valuetext="' + Core.escapeHtml(secText) + ' jäänud">' +
            '<div class="ad-mod-tl__rail">' +
              '<div class="ad-mod-tl__fill" data-tl-fill style="transform:scaleX(' + elRatio.toFixed(4) + ')"></div>' +
              '<div class="ad-mod-tl__thumb" data-tl-thumb style="left:' + (elRatio * 100).toFixed(2) + '%"></div>' +
            '</div>' +
            getTicksHtml(totalSec) +
          '</div>' +
        '</div>';

      ringEl = rootEl.querySelector('[data-tl-ring]');
      secEl = rootEl.querySelector('[data-tl-sec]');
      subEl = rootEl.querySelector('[data-tl-sub]');
      trackEl = rootEl.querySelector('[data-tl-track]');
      valEl = rootEl.querySelector('[data-tl-val]');
      fillEl = rootEl.querySelector('[data-tl-fill]');
      thumbEl = rootEl.querySelector('[data-tl-thumb]');
      lastSecText = secText;

      bindTrackEvents();
    }

    function updateVisuals(elapsedMs, zeroFlag) {
      const zero = typeof zeroFlag === 'boolean' ? zeroFlag : isZero;
      const clampedEl = Core.clamp(elapsedMs, 0, durationMs);
      const remMs = zero ? 0 : Math.max(0, durationMs - clampedEl);
      const remRatio = zero ? 0 : remMs / durationMs;
      const elRatio = zero ? 1 : clampedEl / durationMs;
      const secText = (remMs / 1000).toFixed(1) + ' s';
      const totalSec = durationMs / 1000;

      if (ringEl) {
        ringEl.setAttribute('stroke-dashoffset', (RING_CIRCUMFERENCE * (1 - remRatio)).toFixed(2));
      }
      if (fillEl) {
        fillEl.style.transform = 'scaleX(' + elRatio.toFixed(4) + ')';
      }
      if (thumbEl) {
        thumbEl.style.left = (elRatio * 100).toFixed(2) + '%';
      }
      if (subEl) {
        subEl.textContent = zero ? 'Null-olek' : 'Kestus ' + Math.round(totalSec) + ' s';
      }
      if (secText !== lastSecText) {
        lastSecText = secText;
        if (secEl) secEl.textContent = secText;
        if (valEl) valEl.textContent = secText;
        if (trackEl) {
          trackEl.setAttribute('aria-valuenow', (elRatio * totalSec).toFixed(1));
          trackEl.setAttribute('aria-valuetext', secText + ' jäänud');
        }
      }

      return {
        elapsedMs: clampedEl,
        remainingMs: remMs,
        elapsedRatio: elRatio,
        remainingRatio: remRatio,
        durationMs: durationMs,
        secText: secText,
        isZero: zero
      };
    }

    function emitScrub(ratio, finalize) {
      if (destroyed) return;
      const r = Core.clamp(ratio, 0, 1);
      const elapsed = r * durationMs;
      currentElapsedMs = elapsed;
      isZero = false;
      stopTimers();
      const snapshot = updateVisuals(elapsed, false);
      const detail = {
        ratio: r,
        elapsedMs: snapshot.elapsedMs,
        remainingMs: snapshot.remainingMs,
        durationMs: durationMs,
        secText: snapshot.secText,
        finalize: Boolean(finalize)
      };
      Core.emit(container, 'scrub', detail, opts.onScrub);
      Core.emit(container, 'statechange', { module: 'timeline', state: finalize ? 'scrub-end' : 'scrubbing', detail: detail }, opts.onStateChange);
    }

    function bindTrackEvents() {
      if (!trackEl) return;

      const calcRatio = function (clientX) {
        const rect = trackEl.getBoundingClientRect();
        return rect.width ? Core.clamp((clientX - rect.left) / rect.width, 0, 1) : 0;
      };

      trackEl.addEventListener('pointerdown', function (ev) {
        ev.preventDefault();
        isScrubbing = true;
        trackEl.classList.add('is-scrubbing');
        try {
          if (typeof trackEl.setPointerCapture === 'function') {
            trackEl.setPointerCapture(ev.pointerId);
          }
        } catch (_) {}
        emitScrub(calcRatio(ev.clientX), false);
      });

      trackEl.addEventListener('pointermove', function (ev) {
        if (!isScrubbing) return;
        emitScrub(calcRatio(ev.clientX), false);
      });

      const finishPointer = function (ev, shouldFinalize) {
        if (!isScrubbing) return;
        isScrubbing = false;
        trackEl.classList.remove('is-scrubbing');
        try {
          if (typeof trackEl.releasePointerCapture === 'function' && ev) {
            trackEl.releasePointerCapture(ev.pointerId);
          }
        } catch (_) {}
        if (shouldFinalize && ev) {
          emitScrub(calcRatio(ev.clientX), true);
        }
      };

      trackEl.addEventListener('pointerup', function (ev) {
        finishPointer(ev, true);
      });

      trackEl.addEventListener('pointercancel', function (ev) {
        finishPointer(ev, false);
      });

      trackEl.addEventListener('keydown', function (ev) {
        const curMs = isZero ? durationMs : currentElapsedMs;
        let nextMs = null;
        if (ev.key === 'ArrowRight' || ev.key === 'ArrowUp') nextMs = curMs + KEYBOARD_STEP_MS;
        else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowDown') nextMs = curMs - KEYBOARD_STEP_MS;
        else if (ev.key === 'Home') nextMs = 0;
        else if (ev.key === 'End') nextMs = durationMs;

        if (nextMs !== null) {
          ev.preventDefault();
          emitScrub(Core.clamp(nextMs, 0, durationMs) / durationMs, true);
        }
      });
    }

    function play(fromElapsedMs) {
      if (destroyed) return;
      stopTimers();
      isZero = false;
      currentElapsedMs = typeof fromElapsedMs === 'number'
        ? Core.clamp(fromElapsedMs, 0, durationMs)
        : currentElapsedMs;
      isPlaying = true;
      runStart = performance.now() - currentElapsedMs;
      const remStart = Math.max(0, durationMs - currentElapsedMs);

      function tick(now) {
        if (!isPlaying) return;
        const elapsed = Math.min(durationMs, Math.max(0, now - runStart));
        currentElapsedMs = elapsed;
        const snap = updateVisuals(elapsed, false);
        if (typeof opts.onTick === 'function') {
          opts.onTick(snap);
        }
        if (snap.remainingMs > 0) {
          rafId = requestAnimationFrame(tick);
        }
      }

      rafId = requestAnimationFrame(tick);
      endTimer = setTimeout(function () {
        if (!isPlaying) return;
        stopTimers();
        currentElapsedMs = durationMs;
        const snap = updateVisuals(durationMs, false);
        if (typeof opts.onTick === 'function') opts.onTick(snap);
        Core.emit(container, 'complete', { module: 'timeline', durationMs: durationMs }, opts.onComplete);
      }, remStart);

      Core.emit(container, 'statechange', { module: 'timeline', state: 'playing', elapsedMs: currentElapsedMs, durationMs: durationMs }, opts.onStateChange);
    }

    function pause() {
      if (!isPlaying) return;
      stopTimers();
      Core.emit(container, 'statechange', { module: 'timeline', state: 'paused', elapsedMs: currentElapsedMs, durationMs: durationMs }, opts.onStateChange);
    }

    function setDuration(nextDurationMs, nextElapsedMs, zeroFlag) {
      stopTimers();
      durationMs = typeof nextDurationMs === 'number' && nextDurationMs > 0
        ? nextDurationMs
        : Core.DEFAULT_DURATION_MS;
      isZero = Boolean(zeroFlag);
      currentElapsedMs = isZero ? durationMs : Core.clamp(Number(nextElapsedMs) || 0, 0, durationMs);
      renderDom();
    }

    function setState(elapsedMs, zeroFlag) {
      isZero = Boolean(zeroFlag);
      currentElapsedMs = isZero ? durationMs : Core.clamp(Number(elapsedMs) || 0, 0, durationMs);
      return updateVisuals(currentElapsedMs, isZero);
    }

    function reset() {
      stopTimers();
      isZero = true;
      currentElapsedMs = durationMs;
      updateVisuals(durationMs, true);
      Core.emit(container, 'statechange', { module: 'timeline', state: 'reset', durationMs: durationMs }, opts.onStateChange);
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      isScrubbing = false;
      stopTimers();
      if (rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
      Core.emit(container, 'close', { module: 'timeline' }, opts.onClose);
    }

    container.innerHTML = '';
    container.appendChild(rootEl);
    renderDom();

    if (opts.autoPlay && !isZero) {
      play(currentElapsedMs);
    }

    return {
      play: play,
      pause: pause,
      setState: setState,
      setDuration: setDuration,
      getElapsedMs: function () { return currentElapsedMs; },
      focusSlider: function () { if (trackEl) trackEl.focus(); },
      reset: reset,
      destroy: destroy
    };
  }

  AdModules.Timeline = Object.freeze({ mount: mount });
})(window);
