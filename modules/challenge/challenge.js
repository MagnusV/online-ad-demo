/**
 * AdModules.Challenge: sõbrale saadetav väljakutse ilma serverita.
 * Link: ?vs=<seeme>.<skoor>.<kontrollsumma>
 * Liides: encode, decode, createSeed, share (+ ühised abilised mängudele).
 */
(function (root) {
  'use strict';

  const AdModules = (root.AdModules = root.AdModules || {});

  const MAX_UINT32 = 0xffffffff;
  const MAX_SCORE = 10000000;
  const SEED_RE = /^[A-Za-z0-9_-]{1,32}$/;
  const UINT_DEC_RE = /^[1-9]\d{0,9}$/;
  const SCORE_DEC_RE = /^(0|[1-9]\d{0,7})$/;
  const SIG_RE = /^[0-9a-z]{7}$/;
  const PII_PARAMS = ['name', 'email', 'phone', 'tel', 'nimi', 'epost'];
  // Nähtavad tekstid. Mäng võib anda oma keele: opts.texts.challenge
  const TEXTS = {
    invite: 'Kutsu sõber võistlema', copied: 'Link kopeeritud', link: 'Väljakutse link', title: 'Väljakutse',
    point: 'punkt', points: 'punkti', share: 'Sain {n} {w}. Sinu kord.', shareAny: 'Proovi see skoor üle lüüa.',
    intro: 'Sõber sai {n} {w}. Sinu kord.', ahead: 'Oled sõbrast ees', behind: 'Veel {n} {w} sõbrani', tied: 'Viigis sõbraga',
    win: 'Võitsid', loss: 'Sõber jäi peale', tie: 'Viik',
    winLine: 'Võit. Sina {a}, sõber {n} {w}.', lossLine: 'Kaotus. Sina {a}, sõber {n} {w}.', tieLine: 'Viik. Mõlemal {n} {w}.'
  };
  function textOf(texts, key, n, a) {
    const t = Object.assign({}, TEXTS, texts);
    const word = Math.abs(Number(n)) === 1 ? t.point : t.points;
    return String(t[key]).replace('{n}', n).replace('{w}', word).replace('{a}', a);
  }
  const COPY_FEEDBACK_MS = 2000;

  function emitEvent(target, eventName, detail, callback) {
    const Core = AdModules.Core;
    if (Core && typeof Core.emit === 'function') {
      Core.emit(target, eventName, detail, callback);
      return;
    }
    if (typeof callback === 'function') {
      try { callback(detail); } catch (_) {}
    }
    if (target && typeof target.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      target.dispatchEvent(new CustomEvent('ad-mod:' + eventName, { detail: detail, bubbles: true }));
    }
  }

  function pointsWord(n) {
    return Math.abs(Number(n)) === 1 ? 'punkt' : 'punkti';
  }

  /**
   * Loob uue juhusliku täisarvulise seemne vahemikus 1..4294967295.
   */
  function createSeed() {
    if (root.crypto && typeof root.crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      root.crypto.getRandomValues(buf);
      if (buf[0] > 0) return buf[0] >>> 0;
    }
    return (((Date.now() ^ Math.floor(Math.random() * MAX_UINT32)) >>> 0) || 1);
  }

  function mix32(str, salt) {
    let h = (2166136261 ^ salt) >>> 0;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b) >>> 0;
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35) >>> 0;
    h ^= h >>> 16;
    return h >>> 0;
  }

  function computeChecksum(seedStr, scoreStr) {
    const payload = 'vs1|' + seedStr + '|' + scoreStr;
    const h1 = mix32(payload, 0x9e3779b9);
    const h2 = mix32(scoreStr + '|' + seedStr + '|ad', 0x517cc1b7);
    const combined = (h1 * 4096) + (h2 & 0xfff);
    const raw = combined.toString(36);
    return raw.length >= 7 ? raw.slice(-7) : raw.padStart(7, '0');
  }

  function normalizeSeedForEncode(seed) {
    if (typeof seed === 'number') {
      if (!Number.isFinite(seed)) return null;
      const n = Math.floor(seed);
      if (n !== seed || n < 1 || n > MAX_UINT32) return null;
      return String(n);
    }
    if (typeof seed === 'string') {
      const s = seed.trim();
      if (!SEED_RE.test(s)) return null;
      if (/^\d+$/.test(s)) {
        if (!UINT_DEC_RE.test(s)) return null;
        const num = Number(s);
        if (!Number.isFinite(num) || num < 1 || num > MAX_UINT32) return null;
      }
      return s;
    }
    return null;
  }

  function normalizeScoreForEncode(score) {
    if (typeof score !== 'number' && typeof score !== 'string') return null;
    if (typeof score === 'string' && score.trim() === '') return null;
    const num = Number(score);
    if (!Number.isFinite(num) || num < 0) return null;
    const clean = Math.floor(num);
    if (clean > MAX_SCORE) return null;
    return String(clean);
  }

  function applyTokenToUrl(baseUrl, token) {
    const raw = typeof baseUrl === 'string' ? baseUrl.trim() : '';
    if (!raw) return '?vs=' + token;

    const hasScheme = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(raw);
    const dummyOrigin = 'https://challenge.invalid';
    try {
      const u = hasScheme ? new URL(raw) : new URL(raw, dummyOrigin);
      for (let i = 0; i < PII_PARAMS.length; i += 1) {
        u.searchParams.delete(PII_PARAMS[i]);
      }
      u.searchParams.set('vs', token);
      if (hasScheme) return u.toString();
      const prefix = raw.charAt(0) === '?'
        ? ''
        : (raw.indexOf('/') === 0 ? u.pathname : u.pathname.replace(/^\//, ''));
      return prefix + u.search + u.hash;
    } catch (_) {
      return '?vs=' + token;
    }
  }

  /**
   * Koostab väljakutse lingi kujul <aadress>?...&vs=<seeme>.<skoor>.<kontrollsumma>.
   * Toetab nii encode({ seed, score, url }) kui ka encode(seed, score, url).
   */
  function encode(input, maybeScore, maybeUrl) {
    let seed;
    let score;
    let baseUrl;
    if (input && typeof input === 'object') {
      seed = input.seed;
      score = input.score;
      baseUrl = input.url !== undefined ? input.url : (root.location && root.location.href ? root.location.href : '');
    } else {
      seed = input;
      score = maybeScore;
      baseUrl = maybeUrl !== undefined ? maybeUrl : (root.location && root.location.href ? root.location.href : '');
    }

    const seedStr = normalizeSeedForEncode(seed);
    const scoreStr = normalizeScoreForEncode(score);
    if (!seedStr || !scoreStr) return '';

    const token = seedStr + '.' + scoreStr + '.' + computeChecksum(seedStr, scoreStr);
    return applyTokenToUrl(baseUrl, token);
  }

  function extractVsToken(input) {
    if (input == null) return null;
    let raw = '';
    if (typeof input === 'string') {
      raw = input.trim();
    } else if (typeof input === 'object') {
      if (typeof input.href === 'string') raw = input.href.trim();
      else if (typeof input.search === 'string') raw = input.search.trim();
      else return null;
    } else {
      return null;
    }
    if (!raw || raw.length > 4096) return null;

    // Täisaadress või päringustring
    if (raw.indexOf('?') !== -1 || raw.indexOf('=') !== -1 || raw.indexOf('/') !== -1 || raw.indexOf('#') !== -1) {
      try {
        const hasScheme = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(raw);
        if (hasScheme) {
          const u = new URL(raw);
          const all = u.searchParams.getAll('vs');
          return all.length === 1 ? all[0] : null;
        }
        const qIdx = raw.indexOf('?');
        const hIdx = raw.indexOf('#');
        const cleanEnd = hIdx === -1 ? raw.length : hIdx;
        let query = '';
        if (qIdx !== -1 && qIdx < cleanEnd) {
          query = raw.slice(qIdx + 1, cleanEnd);
        } else if (raw.indexOf('=') !== -1 && raw.indexOf('/') === -1) {
          query = raw.slice(0, cleanEnd);
        } else {
          return null;
        }
        const sp = new URLSearchParams(query);
        const all = sp.getAll('vs');
        return all.length === 1 ? all[0] : null;
      } catch (_) {
        return null;
      }
    }

    return raw;
  }

  /**
   * Loeb ja kontrollib väljakutse linki või vs-väärtust.
   * Vigase või puuduva lingi korral tagastab null (ilma veata).
   */
  function decode(input) {
    const source = arguments.length === 0
      ? (root.location && root.location.href ? root.location.href : '')
      : input;
    const token = extractVsToken(source);
    if (!token || typeof token !== 'string') return null;

    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const seedPart = parts[0];
    const scorePart = parts[1];
    const sigPart = parts[2];

    if (!SEED_RE.test(seedPart) || !SCORE_DEC_RE.test(scorePart) || !SIG_RE.test(sigPart)) {
      return null;
    }

    let parsedSeed = seedPart;
    if (/^\d+$/.test(seedPart)) {
      if (!UINT_DEC_RE.test(seedPart)) return null;
      const seedNum = Number(seedPart);
      if (!Number.isFinite(seedNum) || seedNum < 1 || seedNum > MAX_UINT32) return null;
      parsedSeed = seedNum;
    }

    const scoreNum = Number(scorePart);
    if (!Number.isFinite(scoreNum) || scoreNum < 0 || scoreNum > MAX_SCORE) return null;

    const expected = computeChecksum(seedPart, scorePart);
    let diff = 0;
    for (let i = 0; i < 7; i += 1) {
      diff |= sigPart.charCodeAt(i) ^ expected.charCodeAt(i);
    }
    if (diff !== 0) return null;

    return {
      seed: parsedSeed,
      score: scoreNum
    };
  }

  function isPhoneDevice(nav, win) {
    if (!nav) return false;
    if (nav.userAgentData && typeof nav.userAgentData.mobile === 'boolean') {
      if (nav.userAgentData.mobile) return true;
    }
    const ua = String(nav.userAgent || '');
    if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
    if (win && typeof win.matchMedia === 'function') {
      try {
        if (win.matchMedia('(pointer: coarse) and (max-width: 900px)').matches) return true;
      } catch (_) {}
    }
    return false;
  }

  function isShareAbort(err) {
    if (!err) return false;
    if (err.name === 'AbortError') return true;
    const msg = String(err.message || '');
    return /abort|cancel/i.test(msg);
  }

  function showFallbackInput(fallbackContainer, button, url, doc, texts) {
    const d = doc || root.document;
    let box = fallbackContainer || null;
    if (!box && button && button.parentNode && d && typeof d.createElement === 'function') {
      box = button.parentNode.querySelector('[data-challenge-fallback]');
      if (!box) {
        box = d.createElement('div');
        box.className = 'ch-fallback';
        box.setAttribute('data-challenge-fallback', '');
        const inp = d.createElement('input');
        inp.type = 'text';
        inp.readOnly = true;
        inp.className = 'ch-fallback__input';
        inp.setAttribute('data-challenge-input', '');
        inp.setAttribute('aria-label', textOf(texts, 'link'));
        box.appendChild(inp);
        button.parentNode.appendChild(box);
      }
    }
    if (!box) return;
    box.hidden = false;
    let input = box.querySelector('input');
    if (!input && d && typeof d.createElement === 'function') {
      input = d.createElement('input');
      input.type = 'text';
      input.readOnly = true;
      input.className = 'ch-fallback__input';
      input.setAttribute('data-challenge-input', '');
      input.setAttribute('aria-label', textOf(texts, 'link'));
      box.appendChild(input);
    }
    if (input) {
      input.value = url;
      try {
        input.focus({ preventScroll: true });
        if (typeof input.select === 'function') input.select();
      } catch (_) {}
    }
  }

  function flashButtonCopied(button, texts) {
    if (!button) return;
    if (!button._chOrigLabel) {
      button._chOrigLabel = button.textContent || textOf(texts, 'invite');
    }
    if (button._chCopyTimer) {
      clearTimeout(button._chCopyTimer);
    }
    button.textContent = textOf(texts, 'copied');
    if (button.classList) button.classList.add('is-copied');
    button._chCopyTimer = setTimeout(function () {
      button._chCopyTimer = 0;
      button.textContent = button._chOrigLabel;
      if (button.classList) button.classList.remove('is-copied');
    }, COPY_FEEDBACK_MS);
  }

  /**
   * Jagab väljakutse linki:
   * - telefonis navigator.share (katkestamisel viga ei näidata)
   * - mujal kopeerib lõikelauale ja näitab nupul 2 s "Link kopeeritud"
   * - kui kopeerida ei saa, näitab linki tekstiväljas
   */
  function share(options) {
    const opts = options || {};
    const nav = opts.navigator || root.navigator;
    const win = opts.window || root;
    const doc = opts.document || root.document;
    const button = opts.button || null;
    const fallbackContainer = opts.fallbackContainer || null;

    const url = opts.url || encode({
      seed: opts.seed,
      score: opts.score,
      url: opts.baseUrl
    });

    if (!url) {
      return Promise.resolve({ ok: false, method: 'invalid', url: '' });
    }

    function tryClipboard() {
      if (nav && nav.clipboard && typeof nav.clipboard.writeText === 'function') {
        return Promise.resolve().then(function () {
          return nav.clipboard.writeText(url);
        }).then(function () {
          if (fallbackContainer) fallbackContainer.hidden = true;
          flashButtonCopied(button, opts.texts);
          return { ok: true, method: 'clipboard', url: url };
        }, function () {
          showFallbackInput(fallbackContainer, button, url, doc, opts.texts);
          return { ok: false, method: 'fallback', url: url };
        });
      }
      showFallbackInput(fallbackContainer, button, url, doc, opts.texts);
      return Promise.resolve({ ok: false, method: 'fallback', url: url });
    }

    if (isPhoneDevice(nav, win) && nav && typeof nav.share === 'function') {
      const scoreVal = opts.score != null ? Math.max(0, Math.floor(Number(opts.score) || 0)) : null;
      const shareData = {
        title: opts.title || textOf(opts.texts, 'title'),
        text: opts.text || (scoreVal != null ? textOf(opts.texts, 'share', scoreVal) : textOf(opts.texts, 'shareAny')),
        url: url
      };
      return Promise.resolve().then(function () {
        return nav.share(shareData);
      }).then(function () {
        if (fallbackContainer) fallbackContainer.hidden = true;
        return { ok: true, method: 'share', url: url };
      }, function (err) {
        if (isShareAbort(err)) {
          return { ok: false, cancelled: true, method: 'share', url: url };
        }
        return tryClipboard();
      });
    }

    return tryClipboard();
  }

  function resolveChallengeOption(rawChallenge) {
    if (rawChallenge === false) return null;
    if (rawChallenge && typeof rawChallenge === 'object') {
      const seedStr = normalizeSeedForEncode(rawChallenge.seed);
      const scoreStr = normalizeScoreForEncode(rawChallenge.score);
      if (!seedStr || !scoreStr) return null;
      return {
        seed: /^\d+$/.test(seedStr) ? Number(seedStr) : seedStr,
        score: Number(scoreStr)
      };
    }
    if (typeof rawChallenge === 'string') {
      return decode(rawChallenge);
    }
    return decode();
  }

  /**
   * Ühine oleku- ja kasutajaliidese abiline kolmele mängule (block, bubble, match).
   */
  function connect(config) {
    const cfg = config || {};
    const host = cfg.host || null;
    const moduleName = cfg.module || '';
    const gameId = cfg.game || '';
    const opts = cfg.opts || {};

    const texts = (opts.texts && opts.texts.challenge) || null;
    const say = function (key, n, a) { return textOf(texts, key, n, a); };
    const active = resolveChallengeOption(opts.challenge);
    const isActive = Boolean(active);
    let finishedEmitted = false;

    function initialSeed(hasExplicitSeed, explicitSeed) {
      if (isActive) return active.seed;
      if (hasExplicitSeed) return explicitSeed;
      return createSeed();
    }

    function nextResetSeed(newSeed) {
      if (newSeed != null && newSeed !== '') return newSeed;
      if (isActive) return active.seed;
      return createSeed();
    }

    function open() {
      if (!isActive) return;
      emitEvent(host, 'challenge-opened', {
        module: moduleName,
        game: gameId,
        seed: active.seed,
        targetScore: active.score,
        friendScore: active.score
      }, opts.onChallengeOpened);
    }

    function statusText(currentScore, hasMoved) {
      if (!isActive) return '';
      const target = active.score;
      if (!hasMoved) {
        return say('intro', target);
      }
      const score = Math.max(0, Math.floor(Number(currentScore) || 0));
      if (score > target) return say('ahead');
      if (score < target) {
        const diff = target - score;
        return say('behind', diff);
      }
      return say('tied');
    }

    function updateStatusEl(el, currentScore, hasMoved) {
      if (!el) return;
      if (!isActive) {
        el.hidden = true;
        el.textContent = '';
        return;
      }
      const score = Math.max(0, Math.floor(Number(currentScore) || 0));
      const state = !hasMoved
        ? 'intro'
        : (score > active.score ? 'ahead' : (score < active.score ? 'behind' : 'tied'));
      el.hidden = false;
      el.setAttribute('data-state', state);
      el.textContent = statusText(score, hasMoved);
    }

    function outcome(finalScore) {
      if (!isActive) return null;
      const score = Math.max(0, Math.floor(Number(finalScore) || 0));
      if (score > active.score) return 'win';
      if (score < active.score) return 'loss';
      return 'tie';
    }

    function cardHeading(finalScore, fallbackHeading) {
      if (!isActive) return fallbackHeading;
      const res = outcome(finalScore);
      if (res === 'win') return say('win');
      if (res === 'loss') return say('loss');
      return say('tie');
    }

    function verdictHtml(finalScore) {
      if (!isActive) return '';
      const score = Math.max(0, Math.floor(Number(finalScore) || 0));
      const target = active.score;
      const res = outcome(score);
      if (res === 'win') {
        return '<p class="ch-verdict ch-verdict--win" data-challenge-result data-outcome="win">' + say('winLine', target, score) + '</p>';
      }
      if (res === 'loss') {
        return '<p class="ch-verdict ch-verdict--loss" data-challenge-result data-outcome="loss">' + say('lossLine', target, score) + '</p>';
      }
      return '<p class="ch-verdict ch-verdict--tie" data-challenge-result data-outcome="tie">' + say('tieLine', score) + '</p>';
    }

    function shareButtonHtml() {
      return '<button type="button" data-challenge-share>' + say('invite') + '</button>';
    }

    function fallbackHtml() {
      return '<div class="ch-fallback" data-challenge-fallback hidden><input type="text" class="ch-fallback__input" data-challenge-input readonly aria-label="' + say('link') + '" /></div>';
    }

    function finish(finalScore) {
      if (!isActive || finishedEmitted) return;
      finishedEmitted = true;
      const score = Math.max(0, Math.floor(Number(finalScore) || 0));
      emitEvent(host, 'challenge-finished', {
        module: moduleName,
        game: gameId,
        seed: active.seed,
        score: score,
        targetScore: active.score,
        friendScore: active.score,
        outcome: outcome(score)
      }, opts.onChallengeFinished);
    }

    function resetRun() {
      finishedEmitted = false;
    }

    function handleShareClick(buttonEl, rootEl, seed, score, gameTitle) {
      const cleanScore = Math.max(0, Math.floor(Number(score) || 0));
      const url = encode({
        seed: seed,
        score: cleanScore,
        url: opts.shareUrl
      });
      if (!url) return Promise.resolve({ ok: false, method: 'invalid', url: '' });

      emitEvent(host, 'challenge-created', {
        module: moduleName,
        game: gameId,
        seed: seed,
        score: cleanScore,
        url: url
      }, opts.onChallengeCreated);

      const fallbackContainer = rootEl ? rootEl.querySelector('[data-challenge-fallback]') : null;
      return share({
        url: url,
        seed: seed,
        score: cleanScore,
        title: gameTitle || say('title'),
        texts: texts,
        button: buttonEl,
        fallbackContainer: fallbackContainer
      });
    }

    return {
      active: active,
      isActive: isActive,
      initialSeed: initialSeed,
      nextResetSeed: nextResetSeed,
      open: open,
      statusText: statusText,
      updateStatusEl: updateStatusEl,
      outcome: outcome,
      cardHeading: cardHeading,
      verdictHtml: verdictHtml,
      shareButtonHtml: shareButtonHtml,
      fallbackHtml: fallbackHtml,
      finish: finish,
      resetRun: resetRun,
      handleShareClick: handleShareClick
    };
  }

  AdModules.Challenge = Object.freeze({
    encode: encode,
    decode: decode,
    createSeed: createSeed,
    share: share,
    pointsWord: pointsWord,
    connect: connect
  });
})(typeof window !== 'undefined' ? window : globalThis);
