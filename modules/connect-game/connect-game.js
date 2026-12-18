/**
 * AdModules.ConnectGame — iseseisev "Ühendamismäng" (joonega paaride ühendamine)
 * 3 vooru (3 -> 4 -> 5 paari), pointer-drag ja klõpsuga ühendamine, skoor, ajakiht ja edetabel.
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core || {
    resolveContainer: function (t) {
      if (!t) return null;
      return typeof t === 'string' ? document.querySelector(t) : (t instanceof Element ? t : null);
    },
    emit: function (el, name, detail, cb) {
      if (typeof cb === 'function') {
        try { cb(detail); } catch (_) {}
      }
      if (el && el.dispatchEvent) {
        el.dispatchEvent(new CustomEvent('ad-mod:' + name, { detail: detail, bubbles: true }));
      }
    }
  };

  /* Ikoonid: peened jooned, assets/mangud/kino-jooned.svg, iga ikoon on <symbol>. Värv ja joone paksus tulevad CSS-ist. */
  const ICON_FILE = 'assets/mangud/kino-jooned.svg';
  // Juhtmete toonid järjest, et ristuvaid juhtmeid saaks eristada.
  const WIRES = Object.freeze(['#ffb054', '#ffe2ae', '#ff8a58', '#e2c15c', '#f3a896', '#d3c9a4', '#ffc9a0']);

  const DEFAULT_ROUNDS = Object.freeze([
    { sub: 'Tõmba joon asjade vahele, mis kokku käivad', pairs: [
      { id: 'snack', leftIcon: 'popcorn', leftLabel: 'Popkorn', rightIcon: 'cup-with-straw', rightLabel: 'Jook' },
      { id: 'ticket', leftIcon: 'admission-tickets', leftLabel: 'Kinopilet', rightIcon: 'seat', rightLabel: 'Kinotool' },
      { id: 'reel', leftIcon: 'film-frames', leftLabel: 'Filmilint', rightIcon: 'film-projector', rightLabel: 'Projektor' }
    ] },
    { sub: 'Nüüd on paare rohkem', pairs: [
      { id: 'glasses', leftIcon: 'glasses', leftLabel: '3D-prillid', rightIcon: 'film3d', rightLabel: '3D-film' },
      { id: 'pass', leftIcon: 'admission-tickets', leftLabel: 'Kinopilet', rightIcon: 'three-oclock', rightLabel: 'Seansiaeg' },
      { id: 'director', leftIcon: 'megaphone', leftLabel: 'Režissöör', rightIcon: 'clapper-board', rightLabel: 'Võtteklapp' },
      { id: 'score', leftIcon: 'musical-score', leftLabel: 'Filmimuusika', rightIcon: 'violin', rightLabel: 'Viiul' }
    ] },
    { sub: 'Leia igale filmile tema sümbol', pairs: [
      { id: 'lotr', leftIcon: 'man-mage', leftLabel: 'Sõrmuste isand', rightIcon: 'ring', rightLabel: 'Üks Sõrmus' },
      { id: 'titanic', leftIcon: 'ship', leftLabel: 'Titanic', rightIcon: 'ice', rightLabel: 'Jäämägi' },
      { id: 'jurassic', leftIcon: 't-rex', leftLabel: 'Jurassic Park', rightIcon: 'dna', rightLabel: 'Dinosauruse DNA' },
      { id: 'potter', leftIcon: 'high-voltage', leftLabel: 'Harry Potter', rightIcon: 'castle', rightLabel: 'Sigatüügas' },
      { id: 'lion', leftIcon: 'lion', leftLabel: 'Lõvikuningas', rightIcon: 'crown', rightLabel: 'Simba kroon' }
    ] },
    { sub: 'Kuulsad asjad ja laused filmidest', pairs: [
      { id: 'matrix', leftIcon: 'sunglasses', leftLabel: 'Matrix', rightIcon: 'pill', rightLabel: 'Punane pill' },
      { id: 'starwars', leftIcon: 'rocket', leftLabel: 'Tähesõjad', rightIcon: 'crossed-swords', rightLabel: 'Valgusmõõk' },
      { id: 'tode', leftIcon: 'balance-scale', leftLabel: 'Tõde ja õigus', rightIcon: 'house-with-garden', rightLabel: 'Vargamäe' },
      { id: 'batman', leftIcon: 'bat', leftLabel: 'Pimeduse rüütel', rightIcon: 'joker', rightLabel: 'Jokker' },
      { id: 'inception', leftIcon: 'cyclone', leftLabel: 'Algus', rightIcon: 'vurr', rightLabel: 'Vurr' },
      { id: 'terminator', leftIcon: 'robot', leftLabel: 'Terminaator', rightIcon: 'speech-balloon', rightLabel: '„I’ll be back“' }
    ] },
    { sub: 'Viimane voor filmisõbrale', pairs: [
      { id: 'dune', leftIcon: 'desert', leftLabel: 'Düün', rightIcon: 'worm', rightLabel: 'Liivauss' },
      { id: 'interstellar', leftIcon: 'milky-way', leftLabel: 'Interstellar', rightIcon: 'hole', rightLabel: 'Must auk' },
      { id: 'oppenheimer', leftIcon: 'bomb', leftLabel: 'Oppenheimer', rightIcon: 'atom-symbol', rightLabel: 'Manhattani projekt' },
      { id: 'madmax', leftIcon: 'racing-car', leftLabel: 'Mad Max', rightIcon: 'fire', rightLabel: 'Raevu tee' },
      { id: 'jaws', leftIcon: 'shark', leftLabel: 'Lõuad', rightIcon: 'water-wave', rightLabel: 'Amity saar' },
      { id: 'schindler', leftIcon: 'candle', leftLabel: 'Schindler', rightIcon: 'scroll', rightLabel: 'Nimekiri' },
      { id: 'parasite', leftIcon: 'house', leftLabel: 'Parasiit', rightIcon: 'trophy', rightLabel: 'Bong Joon-ho' }
    ] }
  ]);

  const DEFAULT_GOALS = Object.freeze([{ score: 2600, pct: 15 }, { score: 4200, pct: 25 }]);
  const STATS_KEY = 'ad_connect_stats_v1';
  const MAX_LABEL = 24, MAX_TEXT_LABEL = 32; // teine: ilma ikoonideta komplekt (opts.textOnly)

  // Vigane sisend ei viska viga, vaid annab null. Kutsuja kasutab siis vaikeväärtust.
  function cleanText(v, max) {
    if (typeof v !== 'string') return null;
    const t = v.replace(/\s+/g, ' ').trim();
    return t && t.length <= max ? t : null;
  }
  // Silt: liiga pikk tekst lõigatakse 24 märgini, tühi silt on viga. Tekst läheb alati escHtml'i kaudu lehele.
  function cleanLabel(v, max) {
    const t = cleanText(v, 1000);
    return t ? t.slice(0, max || MAX_LABEL).trim() : null;
  }
  function cleanIcon(v) { return typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v) ? v : ''; }

  // Lisaks paaridele: pairs[].means = tähendus õige paari järel, decoys = kuni 3 liigset lõppu paremas tulbas.
  function normalizeRounds(input, textOnly) {
    const max = textOnly ? MAX_TEXT_LABEL : MAX_LABEL;
    try {
      if (!Array.isArray(input) || input.length < 1 || input.length > 6) return DEFAULT_ROUNDS;
      const seen = {};
      const out = [];
      for (let i = 0; i < input.length; i += 1) {
        const r = input[i];
        if (!r || !Array.isArray(r.pairs) || r.pairs.length < 2 || r.pairs.length > 8) return DEFAULT_ROUNDS;
        const sub = r.sub == null ? 'Ühenda paarid' : cleanText(r.sub, 80);
        if (!sub) return DEFAULT_ROUNDS;
        const pairs = [];
        for (let j = 0; j < r.pairs.length; j += 1) {
          const p = r.pairs[j];
          if (!p || typeof p.id !== 'string' || !/^[A-Za-z0-9_-]{1,32}$/.test(p.id) || seen[p.id]) return DEFAULT_ROUNDS;
          const l = cleanLabel(p.leftLabel, max), rt = cleanLabel(p.rightLabel, max);
          if (!l || !rt) return DEFAULT_ROUNDS;
          seen[p.id] = true;
          pairs.push({ id: p.id, leftLabel: l, rightLabel: rt, leftIcon: cleanIcon(p.leftIcon), rightIcon: cleanIcon(p.rightIcon), means: cleanText(p.means, 80) });
        }
        const decoys = (Array.isArray(r.decoys) ? r.decoys : []).map(function (d) { return cleanLabel(d, max); }).filter(Boolean).slice(0, 3)
          .map(function (t, n) { return { id: 'liigne' + i + '-' + n, rightLabel: t, rightIcon: '', decoy: true }; });
        out.push({ sub: sub, pairs: pairs, decoys: decoys });
      }
      return out;
    } catch (_) { return DEFAULT_ROUNDS; }
  }

  // Kaks piiri kasvavas järjekorras (vales järjekorras piirid sorditakse). Vigane sisend annab vaikepiirid.
  function normalizeGoals(input) {
    try {
      if (!Array.isArray(input) || input.length !== 2) return DEFAULT_GOALS;
      const g = input.map(function (x) { return { score: Math.round(Number(x && x.score)), pct: Math.round(Number(x && x.pct)) }; });
      if (g.some(function (x) { return !(x.score > 0 && x.score <= 100000 && x.pct >= 1 && x.pct <= 99); })) return DEFAULT_GOALS;
      g.sort(function (a, b) { return a.score - b.score; });
      if (g[0].score === g[1].score) return DEFAULT_GOALS;
      return g;
    } catch (_) { return DEFAULT_GOALS; }
  }

  function icon(name) {
    if (!name) return '';
    return '<span class="pm-cn-ico" aria-hidden="true"><svg><use href="' + ICON_FILE + '#' + name + '"/></svg></span>';
  }

  const LB_KEY = 'ad_connect_lb_v2';
  const DEFAULT_LB = Object.freeze([
    { name: 'Kärt V.', score: 4810, timeSec: 41 },
    { name: 'Romet K.', score: 4640, timeSec: 52 },
    { name: 'Sandra L.', score: 4420, timeSec: 66 },
    { name: 'Mihkel A.', score: 4150, timeSec: 78 },
    { name: 'Oskar T.', score: 3820, timeSec: 95 }
  ]);

  function escHtml(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function shuffleArr(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function loadLeaderboard(key, fallback) {
    try {
      const raw = window.localStorage && window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof Core.sanitizeLeaderboardRows === 'function') {
          return Core.sanitizeLeaderboardRows(parsed, fallback, 8);
        }
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (_) {}
    return fallback.map(function (r) { return Object.assign({}, r); });
  }

  function saveLeaderboard(key, rows) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(key, JSON.stringify(rows.slice(0, 8)));
      }
    } catch (_) {}
  }

  function loadStats(key) {
    try {
      const raw = window.localStorage && window.localStorage.getItem(key);
      const o = raw ? JSON.parse(raw) : null;
      if (o && typeof o === 'object' && o.pairs && typeof o.pairs === 'object') return o;
    } catch (_) {}
    return { pairs: {} };
  }

  function saveStats(key, st) {
    try {
      const keys = Object.keys(st.pairs);
      if (keys.length > 200) {
        keys.sort(function (a, b) { return st.pairs[b].n - st.pairs[a].n; }).slice(200).forEach(function (k) { delete st.pairs[k]; });
      }
      if (window.localStorage) window.localStorage.setItem(key, JSON.stringify(st));
    } catch (_) {}
  }

  function mount(target, options) {
    const containerEl = Core.resolveContainer(target);
    if (!containerEl) return null;

    const opts = options || {};
    const ROUNDS = normalizeRounds(opts.rounds, opts.textOnly);
    const lbKey = opts.leaderboardKey || LB_KEY, lbRows = opts.leaderboardRows || DEFAULT_LB, statsKey = opts.statsKey || STATS_KEY;
    const locked = Boolean(opts.lockRounds); // voorud ainult järjest, nupud näitavad seisu
    const GOALS = normalizeGoals(opts.goals);
    const TOTAL_PAIRS = ROUNDS.reduce(function (n, r) { return n + r.pairs.length; }, 0);
    const panelHost = containerEl.closest ? containerEl.closest('.pm-gm-panel--connect') : null;

    let roundIdx = 0;
    let completedRounds = {};
    let leftItems = [];
    let rightItems = [];
    let matchedMap = {};
    let selectedNode = null; // { side: 'left'|'right', id: string }
    let wire = null; // aktiivne juhe: { side, id, p, v, t, snap, held, moved, x0, y0 }
    let ghosts = []; // tagasi tõmbuvad juhtmed
    let floats = []; // punktid juhtme kohal
    let pins = {}; // pesade kohad laual
    let frameId = 0, lastFrame = 0, blank = true;
    let hintTimer = null;
    let score = 0;
    let displayedScore = 0;
    let streak = 0;
    let totalMatches = 0;
    let mistakes = 0;
    let wrongCounts = {}; // 'idVasak:idParem' -> arv selles mängus
    let roundStartTs = 0;
    let elapsedSec = 0;
    let endPhase = 'play'; // 'play' | 'win-score' | 'leaderboard'
    let savedName = '';
    let addedToBoard = false;

    let clockId = null;
    let scoreRafId = null;
    let roundTimer = null;
    let wrongTimer = null;
    let winTimer = null;
    let resizeHandler = null;
    let sessionSeq = 0;
    let destroyed = false;

    function prepareRound(idx) {
      roundIdx = idx;
      const spec = ROUNDS[idx] || ROUNDS[0];
      leftItems = shuffleArr(spec.pairs);
      rightItems = shuffleArr(spec.pairs.concat(spec.decoys || []));
      // Väldi identseid ridu, kui võimalik
      if (rightItems.length > 1 && leftItems.every(function (l, i) { return l.id === rightItems[i].id; })) {
        rightItems.push(rightItems.shift());
      }
      matchedMap = {};
      selectedNode = null;
      wire = null;
      ghosts = [];
      floats = [];
    }

    function formatClock(sec) {
      const s = Math.max(0, Math.floor(sec || 0));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
    }

    function stopClock() {
      if (clockId) {
        clearInterval(clockId);
        clockId = null;
      }
    }

    function stopScoreRoll() {
      if (scoreRafId && typeof window.cancelAnimationFrame === 'function') window.cancelAnimationFrame(scoreRafId);
      scoreRafId = null;
    }

    function clearTimers() {
      stopClock();
      stopScoreRoll();
      if (roundTimer) {
        clearTimeout(roundTimer);
        roundTimer = null;
      }
      if (wrongTimer) {
        clearTimeout(wrongTimer);
        wrongTimer = null;
      }
      if (winTimer) {
        clearTimeout(winTimer);
        winTimer = null;
      }
    }

    function paintClock() {
      const el = containerEl.querySelector('[data-cn-time]');
      if (el) el.textContent = formatClock(elapsedSec);
    }

    function startClockIfNeeded() {
      if (destroyed || roundStartTs > 0) return;
      roundStartTs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      const sid = sessionSeq;
      stopClock();
      clockId = setInterval(function () {
        if (destroyed || sid !== sessionSeq) {
          stopClock();
          return;
        }
        const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        const nextSec = Math.floor((now - roundStartTs) / 1000);
        if (nextSec !== elapsedSec) {
          elapsedSec = nextSec;
          paintClock();
        }
      }, 250);
    }

    function animateScoreRoll(targetScore) {
      stopScoreRoll();
      const el = containerEl.querySelector('[data-cn-score]');
      const startVal = displayedScore;
      const endVal = Math.max(0, Math.round(Number(targetScore) || 0));
      if (!el || startVal === endVal || typeof window.requestAnimationFrame !== 'function') {
        displayedScore = endVal;
        if (el) el.textContent = endVal + ' pt';
        return;
      }
      const sid = sessionSeq;
      const startTime = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      function step(now) {
        if (destroyed || sid !== sessionSeq) {
          scoreRafId = null;
          return;
        }
        const t = Math.min(1, Math.max(0, (now - startTime) / 280));
        const cur = Math.round(startVal + (endVal - startVal) * (1 - Math.pow(1 - t, 3)));
        displayedScore = cur;
        el.textContent = cur + ' pt';
        if (t < 1) scoreRafId = window.requestAnimationFrame(step);
        else {
          displayedScore = endVal;
          el.textContent = endVal + ' pt';
          scoreRafId = null;
        }
      }
      scoreRafId = window.requestAnimationFrame(step);
    }

    function spawnFloat(delta) {
      const wrap = containerEl.querySelector('[data-cn-score-wrap]');
      if (!wrap || !delta) return;
      const badge = document.createElement('span');
      badge.className = 'pm-score-float ' + (delta > 0 ? 'pm-score-float--plus' : 'pm-score-float--minus');
      badge.textContent = (delta > 0 ? '+' : '') + delta;
      wrap.appendChild(badge);
      if (typeof badge.addEventListener === 'function') {
        badge.addEventListener('animationend', function () {
          if (badge.parentNode) badge.parentNode.removeChild(badge);
        }, { once: true });
      }
    }

    function buildResult() {
      const prefix = opts.codePrefix || 'KINO';
      const code = prefix + (score >= GOALS[1].score ? GOALS[1].pct : (score >= GOALS[0].score ? GOALS[0].pct : '10'));
      return {
        module: 'connect-game',
        score: score,
        rounds: ROUNDS.length,
        matches: totalMatches,
        mistakes: mistakes,
        wrongPairs: Object.keys(wrongCounts).map(function (k) { return { id: k, wrong: wrongCounts[k] }; }),
        elapsedSec: elapsedSec,
        completed: endPhase !== 'play',
        rewardCode: code
      };
    }

    // ---- juhtmed (nagu sõlmeredaktoris) ----
    const PAD = 48, calm = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const board = function () { return containerEl.querySelector('[data-cn-board]'); };
    const nodeOf = function (side, id) { return containerEl.querySelector('[data-cn-node="' + side + ':' + id + '"]'); };

    function measure() {
      const b = board(), cv = containerEl.querySelector('[data-cn-cv]'); if (!b || !cv) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1), w = b.clientWidth + 2 * PAD, h = b.clientHeight + 2 * PAD;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
      pins = { dpr: dpr, gap: 60 };
      b.querySelectorAll('[data-cn-node]').forEach(function (n) {
        let x = 0, y = 0, e = n; while (e && e !== b) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
        const left = n.dataset.cnNode.indexOf('left') === 0;
        pins[n.dataset.cnNode] = { x: left ? x + n.offsetWidth : x, y: y + n.offsetHeight / 2, l: x, t: y, r: x + n.offsetWidth, b: y + n.offsetHeight, el: n };
      });
      const l = Object.keys(pins).filter(function (k) { return k.indexOf('left:') === 0; })[0], rr = Object.keys(pins).filter(function (k) { return k.indexOf('right:') === 0; })[0];
      if (l && rr) pins.gap = pins[rr].x - pins[l].x;
      blank = false;
    }
    const pin = function (side, id) { return pins[side + ':' + id]; };
    const out = function (side) { return side === 'left' ? 1 : -1; };
    const other = function (side) { return side === 'left' ? 'right' : 'left'; };

    // Kõver väljub pesast alati otse ja siseneb otse. Painde pikkus sõltub vahemaast, aga ei ulatu kaartide peale.
    function curve(a, dir, b, lane) { const o = lane || 0, k = Math.min(Math.hypot(b.x - a.x, b.y - a.y) * 0.5, Math.max(30, pins.gap * 0.95)); return [a.x, a.y, a.x + dir * k + o, a.y, b.x - dir * k + o, b.y, b.x, b.y]; }
    function along(c, t) { const u = 1 - t, p = u * u * u, q = 3 * u * u * t, s = 3 * u * t * t, w = t * t * t; return { x: p * c[0] + q * c[2] + s * c[4] + w * c[6], y: p * c[1] + q * c[3] + s * c[5] + w * c[7] }; }
    function spring(o, to, dt, k, d) { const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; for (let i = 0; i < n; i += 1) { o.v.x += ((to.x - o.p.x) * k - o.v.x * d) * h; o.v.y += ((to.y - o.p.y) * k - o.v.y * d) * h; o.p.x += o.v.x * h; o.p.y += o.v.y * h; } }
    function stroke(g, c, col, lit, width) {
      const path = function (w, a) { g.globalAlpha = a; g.lineWidth = w; g.stroke(); };
      g.strokeStyle = col; g.beginPath(); g.moveTo(c[0], c[1]); g.bezierCurveTo(c[2], c[3], c[4], c[5], c[6], c[7]);
      path(16, 0.05 * lit); path(8, 0.11 * lit); path(4, 0.20 * lit); path(width, 0.55 + 0.45 * Math.min(1, lit)); g.globalAlpha = 1;
    }
    function spot(g, p, col, r, a) { const s = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); s.addColorStop(0, '#fff'); s.addColorStop(0.18, col); s.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a; g.fillStyle = s; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fill(); g.globalAlpha = 1; }

    function aim(x, y) {   // pesa, mis juhtme otsa endasse tõmbab
      const side = other(wire.side); let hit = null, d0 = 58;
      Object.keys(pins).forEach(function (k) { const n = pins[k]; if (k.indexOf(side + ':') !== 0 || matchedMap[k.slice(side.length + 1)]) return; const inside = x > n.l - 12 && x < n.r + 12 && y > n.t - 3 && y < n.b + 3, d = inside ? 0 : Math.hypot(n.x - x, n.y - y); if (d < d0) { d0 = d; hit = k.slice(side.length + 1); } });
      return hit;
    }
    function point(ev) {
      const r = board().getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, a = pin(wire.side, wire.id); if (!a) return;
      const own = x > a.l && x < a.r && y > a.t && y < a.b, snap = own ? null : aim(x, y), dir = out(wire.side);
      wire.t = own ? { x: a.x + dir * Math.min(26, pins.gap * 0.4), y: a.y + Math.max(-14, Math.min(14, (y - a.y) * 0.4)) } : { x: x, y: y };
      if (snap !== wire.snap) { if (wire.snap) light(other(wire.side), wire.snap, false); wire.snap = snap; if (snap) { light(other(wire.side), snap, true); try { if (navigator.vibrate) navigator.vibrate(6); } catch (_) {} } }
      blank = false;
    }
    const light = function (side, id, on) { const n = nodeOf(side, id); if (n) n.classList.toggle('is-drop-target', on); };
    function grab(side, id) {
      measure(); const a = pin(side, id); if (!a) return;
      wire = { side: side, id: id, p: { x: a.x, y: a.y }, v: { x: out(side) * 500, y: 0 }, t: { x: a.x + out(side) * Math.min(26, pins.gap * 0.4), y: a.y }, snap: null, held: false, moved: false };
      selectedNode = { side: side, id: id }; board().dataset.wire = side; syncNodeClasses();
    }
    function letGo(bad) {   // juhe tõmbub pessa tagasi
      if (!wire) return; if (wire.snap) light(other(wire.side), wire.snap, false);
      ghosts.push({ side: wire.side, id: wire.id, p: wire.p, v: wire.v, bad: Boolean(bad), hold: bad ? 0.20 : 0, t: 0 }); dropWire();
    }
    function dropWire() { wire = null; selectedNode = null; const b = board(); if (b) { delete b.dataset.wire; b.querySelectorAll('[data-cn-node]').forEach(function (n) { n.classList.remove('is-drop-target'); n.style.removeProperty('--lit'); }); } syncNodeClasses(); }

    function frame(now) {
      if (destroyed) return; frameId = window.requestAnimationFrame(frame);
      const dt = Math.min(0.034, (now - lastFrame) / 1000 || 0); lastFrame = now; if (document.hidden || endPhase !== 'play') return;
      const ids = Object.keys(matchedMap), idle = !wire && !ghosts.length && !floats.length && !ids.length; if (idle && blank) return;
      const cv = containerEl.querySelector('[data-cn-cv]'); if (!cv || !pins.dpr) return; const g = cv.getContext('2d');
      g.setTransform(pins.dpr, 0, 0, pins.dpr, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.translate(PAD, PAD); g.lineCap = 'round'; g.globalCompositeOperation = 'lighter'; blank = idle;
      const thin = pins.gap < 90 ? 1.5 : 1.8;
      ids.forEach(function (id, i) {
        const m = matchedMap[id], a = pin(m.from, id), b = pin(other(m.from), id); if (!a || !b) return; m.t += dt;
        if (m.p) { spring(m, b, dt, 1500, 60); if (m.t > 0.5) m.p = null; }
        // kitsas vahes saab iga juhe oma raja, et need ühte kimpu ei jookseks
        const lane = pins.gap < 90 ? (((i * 3) % 7) / 6 - 0.5) * pins.gap * 1.15 * Math.min(1, m.t / 0.4) * Math.min(1, Math.abs(a.y - b.y) / 120) : 0, c = curve(a, out(m.from), m.p || b, lane), flash = Math.max(0, 1 - m.t / 0.7); stroke(g, c, m.col, 0.75 + flash * 2.2, thin);
        if (!calm) { if (flash > 0) spot(g, along(c, Math.min(1, m.t / 0.42)), m.col, 18, flash); else spot(g, along(c, (now / 2600 + i * 0.37) % 1), m.col, 6, 0.8); }
        if (flash > 0) { spot(g, a, m.col, 26 * flash + 4, flash * 0.8); spot(g, b, m.col, 26 * flash + 4, flash * 0.8); }
      });
      ghosts = ghosts.filter(function (w) {
        const a = pin(w.side, w.id); if (!a) return false; w.t += dt; if (w.hold > 0) w.hold -= dt; else spring(w, a, dt, 620, 40); const d = Math.hypot(w.p.x - a.x, w.p.y - a.y);
        if (w.t > 0.9 || (w.hold <= 0 && d < 5)) return false; stroke(g, curve(a, out(w.side), w.p), w.bad ? '#ff4d3a' : '#ffb054', w.bad ? 1.3 : 0.8, thin); if (d > 12) spot(g, w.p, w.bad ? '#ff4d3a' : '#ffb054', 8, 0.8); return true;
      });
      if (wire) {
        const a = pin(wire.side, wire.id), s = wire.snap && pin(other(wire.side), wire.snap), to = s || wire.t; if (a) {
          if (calm) wire.p = { x: to.x, y: to.y }; else spring(wire, to, dt, s ? 1300 : 1900, s ? 48 : 74);
          const c = curve(a, out(wire.side), wire.p); stroke(g, c, '#ffb054', s ? 2.1 : 1.5, thin + 0.3); spot(g, wire.p, '#ffb054', s ? 22 : 14, 1); spot(g, a, '#ffb054', 16, 0.7); if (!calm) spot(g, along(c, (now / 700) % 1), '#ffd9a0', 7, 0.9);
          // juhtme ots valgustab lähedasi kaarte
          Object.keys(pins).forEach(function (k) { const n = pins[k]; if (!n || !n.el) return; const dx = Math.max(n.l - wire.p.x, 0, wire.p.x - n.r), dy = Math.max(n.t - wire.p.y, 0, wire.p.y - n.b), lit = Math.max(0, 1 - Math.hypot(dx, dy) / 190); n.el.style.setProperty('--lit', (lit * lit).toFixed(2)); n.el.style.setProperty('--lx', (wire.p.x - n.l).toFixed(0) + 'px'); n.el.style.setProperty('--ly', (wire.p.y - n.t).toFixed(0) + 'px'); });
        }
      }
      g.globalCompositeOperation = 'source-over';
      floats = floats.filter(function (f) { f.t += dt; const k = f.t / 0.95; if (k >= 1) return false; g.globalAlpha = Math.min(1, (1 - k) * 2.5); g.font = '600 ' + (pins.gap < 90 ? 15 : 19) + 'px "Instrument Sans", sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = '#0c0806'; g.fillStyle = '#ffe2ae'; const y = f.y - 14 - k * 18; g.strokeText(f.s, f.x, y); g.fillText(f.s, f.x, y); g.globalAlpha = 1; return true; });
    }

    function transitionToEnd() {
      if (destroyed) return;
      stopClock();
      const boardEl = containerEl.querySelector('[data-cn-board]');
      const footEl = containerEl.querySelector('[data-cn-footer]');
      if (boardEl) boardEl.classList.add('is-exiting-to-end');
      if (footEl) footEl.classList.add('is-exiting-to-end');

      const sid = sessionSeq;
      if (winTimer) clearTimeout(winTimer);
      winTimer = setTimeout(function () {
        winTimer = null;
        if (destroyed || sid !== sessionSeq) return;
        if (boardEl) boardEl.classList.remove('is-exiting-to-end');
        if (footEl) footEl.classList.remove('is-exiting-to-end');
        endPhase = 'win-score';
        hint('');
        renderEndOverlay();
      }, 250);
    }

    function hint(text, isBad) {
      const el = containerEl.querySelector('[data-cn-sub]');
      if (!el) return;
      el.textContent = text;
      el.classList.toggle('is-bad', Boolean(isBad));
      clearTimeout(hintTimer);
      if (isBad) hintTimer = setTimeout(function () { if (!destroyed && endPhase === 'play') hint(ROUNDS[roundIdx].sub); }, 1600);
    }

    // Vajutus kaardile: kas võta juhe kätte, vaheta või ühenda.
    function tapNode(side, id) {
      if (destroyed || endPhase !== 'play' || matchedMap[id]) return;
      if (wire && wire.side !== side) { attemptConnect(wire.side, wire.id, side, id); return; }
      const same = wire && wire.id === id; if (wire) letGo(); if (!same) grab(side, id);
    }

    function syncNodeClasses() {
      containerEl.querySelectorAll('[data-cn-node]').forEach(function (btn) {
        const parts = btn.getAttribute('data-cn-node').split(':');
        const side = parts[0];
        const id = parts[1];
        btn.classList.toggle('is-matched', Boolean(matchedMap[id]));
        if (matchedMap[id]) btn.style.setProperty('--tint', matchedMap[id].col);
        btn.classList.toggle('is-selected', Boolean(selectedNode && selectedNode.side === side && selectedNode.id === id));
      });
      blank = false;
    }

    function labelOf(id, side) {
      for (let i = 0; i < ROUNDS.length; i += 1) {
        const d = (ROUNDS[i].decoys || []).find(function (x) { return x.id === id; });
        if (d) return d.rightLabel;
        for (let j = 0; j < ROUNDS[i].pairs.length; j += 1) {
          if (ROUNDS[i].pairs[j].id === id) return side === 'left' ? ROUNDS[i].pairs[j].leftLabel : ROUNDS[i].pairs[j].rightLabel;
        }
      }
      return id;
    }

    // Vale ühendus: loendur paari kohta (vasak:parem), sündmus ja selle seadme kogu.
    function recordWrong(sideA, idA, idB) {
      const l = sideA === 'left' ? idA : idB, r = sideA === 'left' ? idB : idA, key = l + ':' + r;
      wrongCounts[key] = (wrongCounts[key] || 0) + 1;
      const st = loadStats(statsKey);
      const e = st.pairs[key] || { n: 0 };
      e.n += 1; e.l = labelOf(l, 'left'); e.r = labelOf(r, 'right');
      st.pairs[key] = e;
      saveStats(statsKey, st);
      Core.emit(containerEl, 'wrong', { module: 'connect-game', idA: idA, idB: idB }, opts.onWrong);
    }

    function hardestPair() {
      const st = loadStats(statsKey);
      let best = null;
      Object.keys(st.pairs).forEach(function (k) {
        const e = st.pairs[k];
        if (e && e.n > 0 && typeof e.l === 'string' && typeof e.r === 'string' && (!best || e.n > best.n)) best = e;
      });
      return best;
    }

    function attemptConnect(sideA, idA, sideB, idB) {
      if (destroyed || endPhase !== 'play') return;
      if (sideA === sideB) return;
      if (matchedMap[idA] || matchedMap[idB]) return;

      startClockIfNeeded();
      if (!wire) measure();

      if (idA === idB) {
        totalMatches += 1;
        streak += 1;
        const delta = 100 + Math.min(80, (streak - 1) * 20);
        const from = pin(sideA, idA) || { x: 0, y: 0 }, end = pin(sideB, idB) || from;
        matchedMap[idA] = { pts: delta, col: WIRES[Object.keys(matchedMap).length % WIRES.length], from: sideA, t: 0, p: calm ? null : (wire ? wire.p : { x: from.x, y: from.y }), v: wire ? wire.v : { x: 0, y: 0 } };
        floats = []; floats.push({ s: '+' + delta, x: (from.x + end.x) / 2, y: (from.y + end.y) / 2, t: 0 });
        dropWire(); try { if (navigator.vibrate) navigator.vibrate(14); } catch (_) {}
        score += delta;
        spawnFloat(delta);
        animateScoreRoll(score);
        Core.emit(containerEl, 'scorechange', { module: 'connect-game', score: score, delta: delta }, opts.onScoreChange);
        syncNodeClasses();

        const roundSpec = ROUNDS[roundIdx];
        const hit = roundSpec.pairs.find(function (p) { return p.id === idA; });
        if (hit && hit.means) hint(hit.means);
        if (Object.keys(matchedMap).length >= roundSpec.pairs.length) {
          completedRounds[roundIdx] = true;
          if (roundIdx + 1 < ROUNDS.length) {
            const sid = sessionSeq;
            if (roundTimer) clearTimeout(roundTimer);
            roundTimer = setTimeout(function () {
              roundTimer = null;
              if (destroyed || sid !== sessionSeq) return;
              prepareRound(roundIdx + 1);
              renderBoard();
            }, hit && hit.means ? 2000 : 950);
          } else {
            stopClock();
            if (roundStartTs > 0) {
              const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
              elapsedSec = Math.max(elapsedSec, Math.floor((now - roundStartTs) / 1000));
              paintClock();
            }
            const winBonus = Math.max(200, 480 - elapsedSec * 4);
            score += winBonus;
            spawnFloat(winBonus);
            animateScoreRoll(score);
            Core.emit(containerEl, 'scorechange', { module: 'connect-game', score: score, delta: winBonus }, opts.onScoreChange);
            Core.emit(containerEl, 'complete', buildResult(), opts.onComplete);
            if (hit && hit.means) { const sid = sessionSeq; roundTimer = setTimeout(function () { roundTimer = null; if (!destroyed && sid === sessionSeq) transitionToEnd(); }, 1600); } else transitionToEnd();
          }
        }
        return;
      }

      // Vale paar
      const isDecoy = (ROUNDS[roundIdx].decoys || []).some(function (d) { return d.id === idA || d.id === idB; });
      hint(isDecoy ? 'Selle lõpu mõtlesime ise välja. Proovi teist.' : 'Need ei käi kokku. Proovi teist.', true);
      mistakes += 1;
      streak = 0;
      recordWrong(sideA, idA, idB);
      const penalty = -Math.min(15, score);
      score = Math.max(0, score - 15);
      if (penalty !== 0) {
        spawnFloat(penalty);
        animateScoreRoll(score);
        Core.emit(containerEl, 'scorechange', { module: 'connect-game', score: score, delta: penalty }, opts.onScoreChange);
      }

      if (wire) { const b = pin(sideB, idB); if (b) { wire.p = { x: b.x, y: b.y }; wire.v = { x: 0, y: 0 }; } letGo(true); }
      const n1 = containerEl.querySelector('[data-cn-node="' + sideA + ':' + idA + '"]');
      const n2 = containerEl.querySelector('[data-cn-node="' + sideB + ':' + idB + '"]');
      if (n1) n1.classList.add('is-wrong');
      if (n2) n2.classList.add('is-wrong');
      syncNodeClasses();

      const sid = sessionSeq;
      if (wrongTimer) clearTimeout(wrongTimer);
      wrongTimer = setTimeout(function () {
        wrongTimer = null;
        if (destroyed || sid !== sessionSeq) return;
        if (n1) n1.classList.remove('is-wrong');
        if (n2) n2.classList.remove('is-wrong');
        syncNodeClasses();
      }, 420);
    }

    // Haaramine: juhe süttib kohe allavajutusel. Lohista või klõpsa kaks korda, mõlemad töötavad.
    function onDown(ev) {
      if (destroyed || endPhase !== 'play' || ev.button > 0) return;
      const n = ev.target.closest('[data-cn-node]'); if (!n) { if (wire) letGo(); return; }
      const k = n.dataset.cnNode.split(':'), side = k[0], id = k[1]; if (matchedMap[id]) return;
      ev.preventDefault(); startClockIfNeeded();
      if (wire && wire.side !== side) { attemptConnect(wire.side, wire.id, side, id); return; }
      const same = wire && wire.id === id; if (wire && !same) letGo(); if (!same) grab(side, id);
      if (!wire) return; wire.held = true; wire.again = same; wire.moved = false; wire.x0 = ev.clientX; wire.y0 = ev.clientY;
    }
    function onMove(ev) {
      if (!wire || destroyed) return;
      if (wire.held) { if (!wire.moved && Math.hypot(ev.clientX - wire.x0, ev.clientY - wire.y0) > 5) wire.moved = true; if (wire.moved) point(ev); } else if (ev.pointerType === 'mouse') point(ev);
    }
    function onUp(ev) {
      if (!wire || !wire.held) return; wire.held = false;
      if (ev.type === 'pointercancel') { letGo(); return; }
      if (!wire.moved) { if (wire.again) letGo(); return; }
      if (wire.snap) attemptConnect(wire.side, wire.id, other(wire.side), wire.snap); else letGo();
    }
    function onKey(ev) { if (ev.key === 'Escape' && wire) letGo(); }

    function renderBoard() {
      const boardEl = containerEl.querySelector('[data-cn-board]');
      const subEl = containerEl.querySelector('[data-cn-sub]');
      const spec = ROUNDS[roundIdx] || ROUNDS[0];
      if (subEl) hint(spec.sub);
      containerEl.querySelectorAll('[data-cn-lvl]').forEach(function (btn) {
        const idx = Number(btn.getAttribute('data-cn-lvl'));
        btn.classList.toggle('is-active', idx === roundIdx);
        btn.classList.toggle('is-done', Boolean(completedRounds[idx]) && idx !== roundIdx);
      });
      if (!boardEl) return;
      boardEl.dataset.n = rightItems.length;
      boardEl.classList.toggle('is-dense', rightItems.length > 5);
      boardEl.classList.remove('is-entering'); void boardEl.offsetWidth; boardEl.classList.add('is-entering');

      const leftHtml = leftItems.map(function (item) {
        return (
          '<button type="button" class="pm-cn-node pm-cn-node--left" data-cn-node="left:' + item.id + '">' +
            icon(item.leftIcon) +
            '<span class="pm-cn-lbl">' + escHtml(item.leftLabel) + '</span>' +
            '<span class="pm-cn-dot" aria-hidden="true"></span>' +
          '</button>'
        );
      }).join('');

      const rightHtml = rightItems.map(function (item) {
        return (
          '<button type="button" class="pm-cn-node pm-cn-node--right" data-cn-node="right:' + item.id + '">' +
            '<span class="pm-cn-dot" aria-hidden="true"></span>' +
            '<span class="pm-cn-lbl">' + escHtml(item.rightLabel) + '</span>' +
            icon(item.rightIcon) +
          '</button>'
        );
      }).join('');

      boardEl.innerHTML =
        '<canvas class="pm-cn-cv" data-cn-cv aria-hidden="true"></canvas>' +
        '<div class="pm-cn-col">' + leftHtml + '</div>' +
        '<div class="pm-cn-col">' + rightHtml + '</div>';

      boardEl.querySelectorAll('[data-cn-node]').forEach(function (btn) {
        const parts = btn.getAttribute('data-cn-node').split(':');
        btn.addEventListener('click', function (ev) { if (ev.detail === 0) tapNode(parts[0], parts[1]); }); // klaviatuur
      });
      delete boardEl.dataset.wire;

      syncNodeClasses(); measure();
    }

    function buildBoardRows() {
      const base = loadLeaderboard(lbKey, lbRows).filter(function (r) { return !r.isYou; });
      const merged = base.concat([{ name: savedName || 'Sina', score: score, timeSec: elapsedSec, isYou: true }]);
      merged.sort(function (a, b) {
        if (b.score !== a.score) return b.score - a.score;
        return (a.timeSec || 0) - (b.timeSec || 0);
      });
      return merged.slice(0, 5);
    }

    function hardLine() {
      const h = hardestPair();
      if (!h) return '';
      return '<p class="pm-cn-hard" style="margin:.5em 0 0;font-size:.85em;opacity:.85">Kõige raskem paar: ' + escHtml(h.l) + ' ja ' + escHtml(h.r) +
        '<br><small>Näed seda ainult sellel seadmel. Päris kliendil tuleb see koondina kliendi vaates.</small></p>';
    }

    function renderEndOverlay() {
      if (destroyed) return;
      const boardEl = containerEl.querySelector('[data-cn-board]');
      const footEl = containerEl.querySelector('[data-cn-footer]');
      const endStage = containerEl.querySelector('[data-cn-end-stage]');
      if (!endStage) return;

      if (endPhase === 'play') {
        endStage.setAttribute('hidden', '');
        endStage.innerHTML = '';
        if (boardEl) boardEl.removeAttribute('hidden');
        if (footEl) footEl.removeAttribute('hidden');
        return;
      }

      if (boardEl) boardEl.setAttribute('hidden', '');
      if (footEl) footEl.setAttribute('hidden', '');
      endStage.removeAttribute('hidden');

      const res = buildResult();
      const timeStr = formatClock(elapsedSec);

      if (endPhase === 'win-score') {
        endStage.innerHTML =
          '<div class="pm-memo-end-card">' + icon('trophy') +
            '<h4 class="pm-memo-end-title">' + escHtml(opts.endTitle || 'Kõik paarid ühendatud!') + '</h4>' +
            '<div class="pm-memo-end-score">' + res.score + ' pt</div>' +
            '<div class="pm-memo-end-meta">' +
              '<span class="pm-memo-end-pill">' + ROUNDS.length + ' vooru</span>' +
              '<span class="pm-memo-end-pill">Paarid: ' + res.matches + '</span>' +
              '<span class="pm-memo-end-pill">Aeg: ' + timeStr + '</span>' +
            '</div>' + hardLine() +
            '<div class="pm-memo-end-actions">' +
              '<button type="button" class="pm-cn-cta" data-cn-to-board>Edetabel</button>' +
              '<button type="button" class="pm-cn-reset" data-cn-end-restart>Mängi uuesti</button>' +
            '</div>' +
          '</div>';

        const toBoard = endStage.querySelector('[data-cn-to-board]');
        if (toBoard) {
          toBoard.addEventListener('click', function () {
            endPhase = 'leaderboard';
            renderEndOverlay();
          });
        }
        const rest = endStage.querySelector('[data-cn-end-restart]');
        if (rest) rest.addEventListener('click', reset);
        return;
      }

      const rowsHtml = buildBoardRows().map(function (r, idx) {
        return (
          '<tr class="' + (r.isYou ? 'is-you' : '') + '">' +
            '<td>#' + (idx + 1) + '</td>' +
            '<td>' + escHtml(r.name) + (r.isYou ? ' (Sina)' : '') + '</td>' +
            '<td>' + r.score + ' pt</td>' +
            '<td>' + formatClock(r.timeSec) + '</td>' +
          '</tr>'
        );
      }).join('');

      endStage.innerHTML =
        '<div class="pm-memo-end-card">' +
          '<h4 class="pm-memo-end-title">Võitsid!</h4>' +
          '<div class="pm-memo-end-meta">' +
            '<span class="pm-memo-end-pill">' + res.score + ' pt</span>' +
            '<span class="pm-memo-end-pill">Aeg: ' + timeStr + '</span>' +
            '<span class="pm-memo-end-pill">Kood: ' + res.rewardCode + '</span>' +
          '</div>' +
          (!addedToBoard
            ? '<form class="pm-memo-lb-form" data-cn-lb-form>' +
                '<input type="text" class="pm-memo-lb-input" data-cn-lb-name value="' + escHtml(savedName) + '" placeholder="Sinu nimi" maxlength="24" aria-label="Sinu nimi" />' +
                '<button type="submit" class="pm-memo-lb-add">Lisa edetabelisse</button>' +
              '</form>'
            : '') +
          '<table class="pm-memo-lb-table" aria-label="Edetabel">' +
            '<thead><tr><th>Koht</th><th>Osaleja</th><th>Skoor</th><th>Aeg</th></tr></thead>' +
            '<tbody>' + rowsHtml + '</tbody>' +
          '</table>' +
          '<div class="pm-memo-end-actions">' +
            '<button type="button" class="pm-cn-reset" data-cn-end-restart>Mängi uuesti</button>' +
            '<button type="button" class="pm-cn-cta" data-cn-end-continue>Jätka</button>' +
          '</div>' +
        '</div>';

      const form = endStage.querySelector('[data-cn-lb-form]');
      if (form) {
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          const input = form.querySelector('[data-cn-lb-name]');
          savedName = (input ? String(input.value || '').trim() : '') || 'Sina';
          addedToBoard = true;
          saveLeaderboard(lbKey, buildBoardRows());
          renderEndOverlay();
        });
      }
      const rest = endStage.querySelector('[data-cn-end-restart]');
      if (rest) rest.addEventListener('click', reset);
      const cont = endStage.querySelector('[data-cn-end-continue]');
      if (cont) {
        cont.addEventListener('click', function () {
          clearTimers();
          const result = buildResult();
          if (typeof opts.onContinue === 'function') opts.onContinue(result);
          Core.emit(containerEl, 'continue', { module: 'connect-game', result: result });
        });
      }
    }

    function renderShell() {
      if (destroyed) return;
      const lvlBtnsHtml = ROUNDS.map(function (r, idx) {
        return '<button type="button" class="pm-cn-lvl-btn' + (idx === roundIdx ? ' is-active' : '') + '" data-cn-lvl="' + idx + '" aria-label="Voor ' + (idx + 1) + '"' + (locked ? ' disabled' : '') + '>' + (idx + 1) + '</button>';
      }).join('');

      containerEl.innerHTML =
        '<div class="pm-cn-root' + (opts.textOnly ? ' is-text' : '') + '">' +
          '<div class="gu-head">' +
            '<h3 class="gu-title">' + escHtml(opts.title || 'Ühenda paarid') + '</h3>' +
            '<span class="gu-stat"><span class="pm-kohuke-score-wrap" data-cn-score-wrap><strong data-cn-score>0 pt</strong></span><span data-cn-time>00:00</span></span>' +
          '</div>' +
          '<p class="gu-hint" data-cn-sub>' + escHtml(ROUNDS[roundIdx].sub) + '</p>' +
          '<div class="pm-cn-board" data-cn-board></div>' +
          '<div class="pm-memo-end-stage" data-cn-end-stage hidden></div>' +
          '<div class="pm-cn-foot" data-cn-footer>' +
            '<div class="gu-bar">' +
              '<div class="gu-seg pm-cn-strip" role="group" aria-label="Voor">' + lvlBtnsHtml + '</div>' +
              '<button type="button" class="gu-btn" data-cn-restart title="Uus mäng" aria-label="Uus mäng"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9M19.500 4.500V9H15"/></svg><span>Uus</span></button>' +
            '</div>' +
            '<div class="gu-foot"><button type="button" class="gu-link" data-cn-continue>Vaata vormi</button></div>' +
          '</div>' +
        '</div>';

      containerEl.querySelectorAll('[data-cn-lvl]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (destroyed || endPhase !== 'play') return;
          const nextIdx = Number(btn.getAttribute('data-cn-lvl'));
          if (isNaN(nextIdx) || nextIdx < 0 || nextIdx >= ROUNDS.length) return;
          if (roundTimer) {
            clearTimeout(roundTimer);
            roundTimer = null;
          }
          prepareRound(nextIdx);
          renderBoard();
        });
      });

      const contBtn = containerEl.querySelector('[data-cn-continue]');
      if (contBtn) {
        contBtn.addEventListener('click', function () {
          clearTimers();
          const res = buildResult();
          if (typeof opts.onContinue === 'function') opts.onContinue(res);
          Core.emit(containerEl, 'continue', { module: 'connect-game', result: res });
        });
      }

      board().addEventListener('pointerdown', onDown);

      const restBtn = containerEl.querySelector('[data-cn-restart]');
      if (restBtn) restBtn.addEventListener('click', reset);

      renderBoard();
    }

    function forceWin() {
      if (destroyed || endPhase !== 'play') return;
      clearTimers();
      prepareRound(ROUNDS.length - 1);
      renderBoard();
      ROUNDS[ROUNDS.length - 1].pairs.forEach(function (p) {
        matchedMap[p.id] = { pts: 0, col: WIRES[0], from: 'left', t: 1, p: null };
      });
      totalMatches = Math.max(totalMatches, TOTAL_PAIRS);
      elapsedSec = Math.max(elapsedSec, 28);
      score = Math.max(score, GOALS[0].score + 50);
      displayedScore = score;
      paintClock();
      syncNodeClasses();
      animateScoreRoll(score);
      Core.emit(containerEl, 'scorechange', { module: 'connect-game', score: score, delta: score }, opts.onScoreChange);
      Core.emit(containerEl, 'complete', buildResult(), opts.onComplete);
      transitionToEnd();
    }

    function reset() {
      if (destroyed) return;
      sessionSeq += 1;
      clearTimers();
      completedRounds = {};
      prepareRound(0);
      score = 0;
      displayedScore = 0;
      streak = 0;
      totalMatches = 0;
      mistakes = 0;
      wrongCounts = {};
      roundStartTs = 0;
      elapsedSec = 0;
      endPhase = 'play';
      addedToBoard = false;
      renderShell();
      Core.emit(containerEl, 'scorechange', { module: 'connect-game', score: 0, delta: 0 }, opts.onScoreChange);
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      sessionSeq += 1;
      clearTimers();
      window.cancelAnimationFrame(frameId); window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp); window.removeEventListener('keydown', onKey);
      clearTimeout(hintTimer);
      if (resizeHandler) {
        window.removeEventListener('resize', resizeHandler);
        resizeHandler = null;
      }
      if (containerEl) containerEl.innerHTML = '';
      Core.emit(containerEl, 'close', { module: 'connect-game' }, opts.onClose);
    }

    resizeHandler = function () {
      if (!destroyed && endPhase === 'play') measure();
    };
    window.addEventListener('resize', resizeHandler);


    window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp); window.addEventListener('keydown', onKey);
    prepareRound(0);
    renderShell();
    frameId = window.requestAnimationFrame(frame);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!destroyed && endPhase === 'play') measure(); });

    return {
      forceWin: forceWin,
      reset: reset,
      destroy: destroy,
      getState: function () { return buildResult(); }
    };
  }

  AdModules.ConnectGame = Object.freeze({
    mount: mount
  });
})(window);
