/**
 * AdModules Core — ühised abifunktsioonid kõigile eksporditavatele reklaamimoodulitele.
 * Ei lekita globaalseid muutujaid peale ühe nimeruumi `window.AdModules`.
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});

  const HTML_ESCAPE_MAP = Object.freeze({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  });

  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  const CAR_SVG =
    '<svg viewBox="0 0 220 110" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<ellipse cx="110" cy="92" rx="84" ry="8" fill="#020617" fill-opacity="0.65"/>' +
      '<path d="M26 72C30 56 44 46 66 42L96 30C114 24 142 26 164 40L192 50C200 54 204 62 202 72H26Z" fill="#0F172A" stroke="#38BDF8" stroke-width="2.5"/>' +
      '<path d="M74 44L98 34C114 29 136 31 152 44H74Z" fill="#38BDF8" fill-opacity="0.28"/>' +
      '<path d="M186 58H198" stroke="#7DD3FC" stroke-width="3" stroke-linecap="round"/>' +
      '<circle cx="64" cy="74" r="15" fill="#0B1120" stroke="#94A3B8" stroke-width="3"/>' +
      '<circle cx="64" cy="74" r="6" fill="#38BDF8"/>' +
      '<circle cx="162" cy="74" r="15" fill="#0B1120" stroke="#94A3B8" stroke-width="3"/>' +
      '<circle cx="162" cy="74" r="6" fill="#38BDF8"/>' +
    '</svg>';

  /**
   * Kodeerib HTML erimärgid (DOM XSS kaitse).
   */
  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return HTML_ESCAPE_MAP[ch];
    });
  }

  /**
   * Piirab arvväärtuse vahemikku [min, max].
   */
  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  /**
   * Kontrollib e-posti aadressi kuju.
   */
  function isValidEmail(email) {
    return EMAIL_REGEX.test(String(email || '').trim());
  }

  /**
   * Lubab ainult turvalised http(s) või suhtelised meediateed.
   */
  function normalizeSafeMediaUrl(rawUrl) {
    if (typeof rawUrl !== 'string') return null;
    const trimmed = rawUrl.replace(/[\u0000-\u001F\u007F]/g, '').trim();
    if (!trimmed || trimmed.length > 500) return null;

    const hasScheme = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed);
    if (!hasScheme) {
      if (trimmed.indexOf('//') === 0 || trimmed.indexOf('..') !== -1 || trimmed.indexOf('\\') !== -1) return null;
      return trimmed;
    }

    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.href;
      }
    } catch (_) {
      return null;
    }

    return null;
  }

  /**
   * Sanitiseerib localStorage-st loetud edetabeliread (XSS / vigase JSON kaitse).
   */
  function sanitizeLeaderboardRows(rawRows, fallbackRows, maxRows) {
    const limit = Math.max(1, Math.min(20, Number(maxRows) || 8));
    if (!Array.isArray(rawRows) || !rawRows.length) {
      return (fallbackRows || []).map(function (r) { return Object.assign({}, r); });
    }
    const clean = [];
    for (let i = 0; i < rawRows.length && clean.length < limit; i += 1) {
      const item = rawRows[i];
      if (!item || typeof item !== 'object') continue;
      const name = String(item.name == null ? '' : item.name).replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 24) || 'Osaleja';
      const score = Math.max(0, Math.min(999999, Math.round(Number(item.score) || 0)));
      const timeSec = Math.max(0, Math.min(86400, Math.floor(Number(item.timeSec) || 0)));
      clean.push({
        name: name,
        score: score,
        timeSec: timeSec,
        isYou: Boolean(item.isYou)
      });
    }
    return clean.length ? clean : (fallbackRows || []).map(function (r) { return Object.assign({}, r); });
  }

  /**
   * Lahendab CSS-selektori või DOM-elemendi.
   */
  function resolveContainer(target) {
    if (!target) return null;
    if (typeof target === 'string') return document.querySelector(target);
    return target instanceof Element ? target : null;
  }

  /**
   * Saadab ühtse CustomEvent-i (`ad-mod:*`) ja kutsub soovi korral callback-funktsiooni.
   */
  function emit(container, eventName, detail, callback) {
    if (typeof callback === 'function') {
      try {
        callback(detail);
      } catch (err) {
        if (window.console && typeof window.console.error === 'function') {
          window.console.error('[AdModules] Callback error (' + eventName + '):', err);
        }
      }
    }
    if (container && typeof container.dispatchEvent === 'function') {
      container.dispatchEvent(new CustomEvent('ad-mod:' + eventName, {
        detail: detail,
        bubbles: true
      }));
    }
  }

  /**
   * Loob turvalise visuaalploki: kui `imageUrl` puudub või ei lae, kuvatakse
   * viisakas SVG/kohatäide ilma konsoolivigadeta.
   */
  function buildVisualHtml(imageUrl, fallbackSvg, altText) {
    const fallback = fallbackSvg || CAR_SVG;
    const safeUrl = normalizeSafeMediaUrl(imageUrl);
    if (!safeUrl) return fallback;
    return (
      '<span class="ad-mod-media-box" data-ad-media-box>' +
        '<img class="ad-mod-media-img" src="' + escapeHtml(safeUrl) + '" alt="' + escapeHtml(altText || '') + '" loading="lazy" decoding="async" data-ad-fallback-img />' +
        '<span class="ad-mod-media-fallback" data-ad-media-fallback hidden>' + fallback + '</span>' +
      '</span>'
    );
  }

  /**
   * Seob fallback-kuulari piltidele, et katkise URL-i korral kuvataks sujuvalt kohatäide.
   */
  function bindImageFallbacks(rootEl) {
    if (!rootEl || typeof rootEl.querySelectorAll !== 'function') return;
    rootEl.querySelectorAll('[data-ad-fallback-img]').forEach(function (img) {
      const box = img.parentNode;
      const fb = box && typeof box.querySelector === 'function'
        ? box.querySelector('[data-ad-media-fallback]')
        : null;
      const showFallback = function () {
        img.setAttribute('hidden', '');
        if (fb) fb.removeAttribute('hidden');
      };
      img.addEventListener('error', showFallback, { once: true });
      if (img.complete && img.naturalWidth === 0) {
        showFallback();
      }
    });
  }

  const DIGIT_STRIP_HTML =
    '<span>0</span><span>1</span><span>2</span><span>3</span><span>4</span>' +
    '<span>5</span><span>6</span><span>7</span><span>8</span><span>9</span>';

  function buildRollRunHtml(numStr, prevDigits, fast, staggerBase) {
    const isZeroRun = /^0+$/.test(numStr);
    const reduced = prefersReducedMotion();
    let html = '<span class="ad-roll' + (fast ? ' ad-roll--fast' : '') + '">';
    for (let i = 0; i < numStr.length; i += 1) {
      const target = Number(numStr.charAt(i));
      let start = target;
      if (!reduced) {
        if (prevDigits) {
          const prevIdx = prevDigits.length - (numStr.length - i);
          start = prevIdx >= 0 ? prevDigits[prevIdx] : 0;
        } else {
          start = isZeroRun ? 0 : (target === 0 ? 9 : 0);
        }
      }
      const delay = (!reduced && !fast) ? Math.min(220, (staggerBase + i) * 28) : 0;
      html +=
        '<span class="ad-roll__digit">' +
          '<span class="ad-roll__strip" data-roll-target="' + target + '" style="transform:translate3d(0,' + (-start * 10) + '%,0)' +
            (delay ? ';transition-delay:' + delay + 'ms' : '') + '">' +
            DIGIT_STRIP_HTML +
          '</span>' +
        '</span>';
    }
    html += '</span>';
    return html;
  }

  function triggerRollStrips(strips) {
    if (!strips || !strips.length) return;
    if (prefersReducedMotion()) {
      for (let i = 0; i < strips.length; i += 1) {
        const t = Number(strips[i].getAttribute('data-roll-target')) || 0;
        strips[i].style.transform = 'translate3d(0,' + (-t * 10) + '%,0)';
      }
      return;
    }
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        for (let i = 0; i < strips.length; i += 1) {
          const t = Number(strips[i].getAttribute('data-roll-target')) || 0;
          strips[i].style.transform = 'translate3d(0,' + (-t * 10) + '%,0)';
        }
      });
    });
  }

  /**
   * Uuendab opt-in elemendi (`data-roll-number` / `.is-rolling-number`) teksti nii,
   * et numbrid rulluvad sujuvalt (60 fps GPU, ilma DOM-i ümberehituseta sama pikkuse korral).
   */
  function setRollText(el, text, options) {
    if (!el) return;
    const str = String(text == null ? '' : text);
    if (el._adRollValue === str) return;

    const opts = options || {};
    const fast = Boolean(opts.fast);
    if (el.classList) el.classList.add('is-rolling-number');
    const sig = str.replace(/\d/g, '#');
    const digitMatches = str.match(/\d/g) || [];

    if (!digitMatches.length) {
      el._adRollSig = null;
      el._adRollStrips = null;
      el._adRollDigits = null;
      el._adRollValue = str;
      el.textContent = str;
      return;
    }

    if (el._adRollSig === sig && Array.isArray(el._adRollStrips) && el._adRollStrips.length === digitMatches.length) {
      for (let i = 0; i < digitMatches.length; i += 1) {
        const d = Number(digitMatches[i]);
        const strip = el._adRollStrips[i];
        if (strip && strip.parentNode && strip.parentNode.parentNode) {
          strip.parentNode.parentNode.classList.toggle('ad-roll--fast', fast);
        }
        if (el._adRollDigits[i] !== d) {
          el._adRollDigits[i] = d;
          strip.setAttribute('data-roll-target', String(d));
          strip.style.transitionDelay = '0ms';
          strip.style.transform = 'translate3d(0,' + (-d * 10) + '%,0)';
        }
      }
      el._adRollValue = str;
      return;
    }

    let prevDigits = el._adRollDigits || null;
    if (!prevDigits && typeof el.querySelectorAll === 'function') {
      const existing = el.querySelectorAll('.ad-roll__strip');
      if (existing.length) {
        prevDigits = Array.prototype.map.call(existing, function (s) {
          return Number(s.getAttribute('data-roll-target')) || 0;
        });
      }
    }

    let html = '';
    let lastIndex = 0;
    const re = /\d+/g;
    let m;
    let runCount = 0;
    const prevRunDigits = (prevDigits && (str.match(/\d+/g) || []).length === 1) ? prevDigits : null;

    while ((m = re.exec(str)) !== null) {
      if (m.index > lastIndex) {
        html += escapeHtml(str.slice(lastIndex, m.index));
      }
      html += buildRollRunHtml(m[0], prevRunDigits, fast, runCount * 2);
      lastIndex = m.index + m[0].length;
      runCount += 1;
    }
    if (lastIndex < str.length) {
      html += escapeHtml(str.slice(lastIndex));
    }

    el.innerHTML = html;
    const strips = typeof el.querySelectorAll === 'function'
      ? Array.prototype.slice.call(el.querySelectorAll('.ad-roll__strip'))
      : [];
    el._adRollStrips = strips;
    el._adRollDigits = digitMatches.map(Number);
    el._adRollSig = sig;
    el._adRollValue = str;

    triggerRollStrips(strips);
  }

  /**
   * Opt-in: animeerib ainult need elemendid, millel on `data-roll-number` või `.is-rolling-number`.
   * Kõik ülejäänud (staatilised) numbrid jäävad täiesti liikumatuks.
   */
  function animateNumbers(rootEl) {
    if (!rootEl || typeof rootEl.querySelectorAll !== 'function') return;
    const targets = rootEl.querySelectorAll('[data-roll-number], .is-rolling-number');
    for (let i = 0; i < targets.length; i += 1) {
      const el = targets[i];
      if (!el || el._adRollSig) continue;
      const raw = el.textContent || '';
      if (!/\d/.test(raw)) continue;
      const modeAttr = typeof el.getAttribute === 'function' ? el.getAttribute('data-roll-number') : '';
      setRollText(el, raw, { fast: modeAttr === 'fast' });
    }
  }

  /**
   * Tagastab true, kui kasutaja eelistab vähendatud liikumist (turvaline vanadele brauseritele).
   */
  function prefersReducedMotion() {
    try {
      return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (_) {
      return false;
    }
  }

  /**
   * Turvaline salvestusliides (localStorage / sessionStorage), mis ei viska vigu privaatses režiimis.
   */
  const safeStorage = Object.freeze({
    get: function (key, useSession) {
      try {
        const store = useSession ? window.sessionStorage : window.localStorage;
        return store ? store.getItem(String(key)) : null;
      } catch (_) {
        return null;
      }
    },
    set: function (key, val, useSession) {
      try {
        const store = useSession ? window.sessionStorage : window.localStorage;
        if (store) store.setItem(String(key), String(val));
        return true;
      } catch (_) {
        return false;
      }
    },
    remove: function (key, useSession) {
      try {
        const store = useSession ? window.sessionStorage : window.localStorage;
        if (store) store.removeItem(String(key));
        return true;
      } catch (_) {
        return false;
      }
    }
  });

  function createSessionId() {
    const rnd = Math.random().toString(36).slice(2, 10);
    return 'ad-' + Date.now().toString(36) + '-' + rnd;
  }

  /**
   * Ühtne konfigureeritav andme- ja edetabelikiht (päris API endpoint + turvaline mock/lokaalne varurežiim).
   * Ei hoia brauseris privaatseid API-võtmeid ega serveripoolseid auhinnareegleid.
   */
  function createDataClient(config) {
    const cfg = config && typeof config === 'object' ? config : {};
    const leadUrl = normalizeSafeMediaUrl(cfg.leadEndpoint || cfg.endpoint || cfg.webhookUrl || '');
    const scoreUrl = normalizeSafeMediaUrl(cfg.scoreEndpoint || '');
    const lbUrl = normalizeSafeMediaUrl(cfg.leaderboardEndpoint || '');

    function postJson(url, body) {
      if (!url || typeof window.fetch !== 'function') {
        return Promise.resolve({ ok: true, mode: 'mock', verifiedByServer: false });
      }
      return window.fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(body)
      }).then(function (res) {
        return { ok: Boolean(res && res.ok), status: res ? res.status : 0, mode: 'api', verifiedByServer: Boolean(res && res.ok) };
      }).catch(function () {
        return { ok: false, mode: 'api-fallback', verifiedByServer: false };
      });
    }

    return Object.freeze({
      hasApi: Boolean(leadUrl || scoreUrl || lbUrl),
      submitLead: function (leadPayload) {
        return postJson(leadUrl, leadPayload);
      },
      submitScore: function (scorePayload) {
        if (!scoreUrl) return Promise.resolve({ ok: true, mode: 'mock', verifiedByServer: false });
        return postJson(scoreUrl, scorePayload);
      },
      fetchLeaderboard: function (gameType, fallbackRows, maxRows) {
        if (!lbUrl || typeof window.fetch !== 'function') {
          return Promise.resolve(sanitizeLeaderboardRows(null, fallbackRows, maxRows));
        }
        const sep = lbUrl.indexOf('?') === -1 ? '?' : '&';
        const reqUrl = lbUrl + sep + 'game=' + encodeURIComponent(String(gameType || ''));
        return window.fetch(reqUrl, { method: 'GET', credentials: 'same-origin' })
          .then(function (res) { return res && res.ok ? res.json() : null; })
          .then(function (data) {
            const list = Array.isArray(data) ? data : (data && Array.isArray(data.entries) ? data.entries : null);
            return sanitizeLeaderboardRows(list, fallbackRows, maxRows);
          })
          .catch(function () {
            return sanitizeLeaderboardRows(null, fallbackRows, maxRows);
          });
      }
    });
  }

  /**
   * Kerge ja ohutu Web Audio API helisüntesaator (vaigistatav, puhastub close() korral).
   */
  const Sound = (function () {
    let ctx = null;
    let enabled = true;

    function ensureCtx() {
      if (!enabled) return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        if (!ctx || ctx.state === 'closed') ctx = new AudioCtx();
        if (ctx.state === 'suspended' && typeof ctx.resume === 'function') ctx.resume().catch(function () {});
        return ctx;
      } catch (_) {
        return null;
      }
    }

    function beep(freq, dur, type, vol, delay) {
      const ac = ensureCtx();
      if (!ac) return;
      try {
        const t0 = ac.currentTime + (delay || 0);
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(vol || 0.06, t0 + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      } catch (_) {}
    }

    return Object.freeze({
      isEnabled: function () { return enabled; },
      setEnabled: function (v) { enabled = Boolean(v); return enabled; },
      toggle: function () { enabled = !enabled; return enabled; },
      play: function (kind, streak) {
        if (!enabled) return;
        if (kind === 'flip') {
          beep(440, 0.06, 'sine', 0.035, 0);
        } else if (kind === 'match') {
          const boost = Math.min(220, Math.max(0, (Number(streak) || 1) - 1) * 55);
          beep(523 + boost, 0.11, 'triangle', 0.055, 0);
          beep(659 + boost, 0.14, 'triangle', 0.055, 0.07);
        } else if (kind === 'miss') {
          beep(220, 0.12, 'sine', 0.04, 0);
        } else if (kind === 'win') {
          beep(523.25, 0.12, 'triangle', 0.06, 0);
          beep(659.25, 0.12, 'triangle', 0.06, 0.09);
          beep(783.99, 0.14, 'triangle', 0.065, 0.18);
          beep(1046.5, 0.24, 'triangle', 0.07, 0.28);
        }
      },
      close: function () {
        if (ctx && typeof ctx.close === 'function' && ctx.state !== 'closed') {
          try { ctx.close().catch(function () {}); } catch (_) {}
        }
        ctx = null;
      }
    });
  })();

  AdModules.Core = Object.freeze({
    EXIT_MS: 650,
    DEFAULT_DURATION_MS: 10000,
    CAR_SVG: CAR_SVG,
    escapeHtml: escapeHtml,
    clamp: clamp,
    isValidEmail: isValidEmail,
    normalizeSafeMediaUrl: normalizeSafeMediaUrl,
    sanitizeLeaderboardRows: sanitizeLeaderboardRows,
    resolveContainer: resolveContainer,
    emit: emit,
    buildVisualHtml: buildVisualHtml,
    bindImageFallbacks: bindImageFallbacks,
    setRollText: setRollText,
    animateNumbers: animateNumbers,
    prefersReducedMotion: prefersReducedMotion,
    safeStorage: safeStorage,
    createSessionId: createSessionId,
    createDataClient: createDataClient,
    Sound: Sound
  });
})(window);
