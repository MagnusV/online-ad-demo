/**
 * AdModules.MemoryGame: "Leia paarid". Kinnine kaart on kohukese pakend, avatud kaart näitab maitse sisu.
 *   mount(el, { title, codePrefix, flavors, colors: { base, dark, accent }, onScoreChange, onComplete, onContinue, onFlavorPick })
 * Tasemed: 1) samad maitsed, 2) pakendid vahetavad kohti, 3) kohuke ja tema maitse on paar.
 * Kuldne paar: üks mängu kohta. Esimese katsega leitud kuld annab topeltpunktid ja parema koodi, eksimusega kaob kuld.
 * Pildid: assets/mangud/kohukesed.webp ja maitsed.webp (4 × 2 ruutu, järjekord FLAVORS), pakk-vari.webp ning pakk-laige(-b).webp (valgus paremalt ja vasakult),
 *   kaardid.webp (8 maitse papp + kuldne), laud.webp, lina.webp, kauss.webp, klaas.webp.
 */
(function (window) {
  'use strict';
  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core;
  const DIR = 'assets/mangud/', RATIO = 0.78;
  const FLAVORS = Object.freeze([
    { id: 'vanilli', taste: 'Vanill', name: 'vanill', label: 'Vanilli', bg: '#ffe9a8', ink: '#6b4300' }, { id: 'mango', taste: 'Mango', name: 'mango', label: 'Mango', bg: '#ffd08a', ink: '#7a3300' },
    { id: 'maasikas', taste: 'Maasikad', name: 'maasikas', label: 'Maasika', bg: '#ffc2cb', ink: '#8a0d26' }, { id: 'mustikas', taste: 'Mustikad', name: 'mustikas', label: 'Mustika', bg: '#d3c8f5', ink: '#37217a' },
    { id: 'kakao', taste: 'Kakao', name: 'kakao', label: 'Kakao', bg: '#e3c4a8', ink: '#4a210d' }, { id: 'karamell', taste: 'Karamell', name: 'karamell', label: 'Karamelli', bg: '#f9cf95', ink: '#70380a' },
    { id: 'pistaatsia', taste: 'Pistaatsia', name: 'pistaatsia', label: 'Pistaatsia', bg: '#d5e2a3', ink: '#3d4f12' }, { id: 'kookos', taste: 'Kookos', name: 'kookos', label: 'Kookose', bg: '#cdeaf0', ink: '#0f4d5c' }
  ]);
  const LEVELS = [
    { pairs: 3, peek: 1800, intro: 'Jäta meelde. Puuduta, kui valmis', hint: 'Leia kaks sama maitset' },
    { pairs: 4, peek: 2300, intro: 'Nüüd vahetavad pakendid kohti', hint: 'Leia kaks sama maitset', swap: true },
    { pairs: 6, peek: 3200, intro: 'Paar on maius ja tema maitse', hint: 'Leia maius ja tema maitse', taste: true }
  ];
  const LB_KEY = 'ad_kohuke_lb_v3';
  const DEFAULT_LB = [['Sandra L.', 2260, 41], ['Oskar T.', 2040, 48], ['Grete M.', 1790, 57], ['Joonas P.', 1560, 63], ['Liina V.', 1320, 74]].map(function (r) { return { name: r[0], score: r[1], timeSec: r[2] }; });
  const ICON = {
    again: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9M19.500 4.500V9H15"/></svg>',
    eye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    sound: function (on) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z' + (on ? 'M15.500 9a4.200 4.200 0 0 1 0 6M18.200 6.500a7.800 7.800 0 0 1 0 11' : 'M16 9.500l5 5M21 9.500l-5 5') + '"/></svg>'; }
  };
  const clock = function (s) { s = Math.max(0, Math.floor(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  const shuffle = function (a) { a = a.slice(); for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  const pic = function (i, taste) { return '<i class="km-pic' + (taste ? ' km-pic--taste' : '') + '" style="background-position:' + ((i % 4) / 3 * 100).toFixed(2) + '% ' + (Math.floor(i / 4) * 100) + '%"></i>'; };
  const cap = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };
  const calm = function () { return Boolean(Core.prefersReducedMotion && Core.prefersReducedMotion()); };

  /* ---------- Pakend ---------- */
  /* Oma tegelane: eesti punane lehm surfab piimalainel, lauaks kohuke. Rätt on kliendi lisavärvis, muu on alati sama. */
  function cow(c) {
    const R = '#b9572c', D = '#7a3218', W = '#fff4e0', P = '#f9bda9';
    const limb = function (d, w) { return '<path d="' + d + '" fill="none" stroke="var-d" stroke-width="' + (w + 18) + '"/><path d="' + d + '" fill="none" stroke="' + R + '" stroke-width="' + w + '"/>'; };
    const hoof = function (x, y, r) { return '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ')"><path d="M-30-16h60l6 34c0 12-72 12-72 0z" fill="' + D + '"/><path d="M0-14V22" fill="none" stroke-width="6"/></g>'; };
    const ear = '<path d="M-118-92C-178-150-262-146-290-104c8 52 92 82 164 46z" fill="' + R + '"/><path d="M-146-88c-38-30-88-30-112-10 14 26 68 40 110 24z" fill="' + P + '" stroke="none"/>', horn = '<path d="M-84-156c-34-22-46-62-24-96 14 30 40 42 66 62z" fill="#fff0cf"/>';
    const flip = function (x) { return x + '<g transform="scale(-1 1)">' + x + '</g>'; };
    const head = '<g transform="translate(300 262) rotate(-9) scale(.74)" stroke-width="12">' + flip(ear) + flip(horn) +
      '<path d="M0-182c84 0 132 44 134 112 2 60-22 92-24 138 0 60-50 90-110 90s-110-30-110-90c-2-46-26-78-24-138 2-68 50-112 134-112z" fill="' + R + '"/><path d="M0-170c26 40 20 92 34 136 12 36 40 44 46 76H-80c6-32 34-40 46-76C-20-78-26-130 0-170z" fill="' + W + '" stroke="none"/>' +
      '<path d="M-56-170c-6-40 20-44 18-78 18 8 30 24 32 42 10-18 30-30 52-30-4 18 2 30 12 42 8 12 4 22-4 28-32 20-78 20-110-4z" fill="' + D + '"/>' +
      '<ellipse cx="-58" cy="-58" rx="42" ry="50" fill="#fff"/><ellipse cx="56" cy="-52" rx="34" ry="40" fill="#fff"/><circle cx="-44" cy="-46" r="17" fill="var-d" stroke="none"/><circle cx="64" cy="-44" r="15" fill="var-d" stroke="none"/><path d="M-104-118c18-16 50-20 72-8M34-114c16-10 40-8 54 6" fill="none" stroke-width="14"/>' +
      '<path d="M-34 124c10 66 98 74 132 8z" fill="#8e1f2f"/><path d="M6 160c22-22 66-20 78 0-18 20-58 22-78 0z" fill="#ee5a6b" stroke="none"/>' +
      '<path d="M0 14c92 0 144 30 144 74 0 46-60 62-144 62s-144-16-144-62c0-44 52-74 144-74z" fill="' + P + '"/><ellipse cx="-56" cy="66" rx="18" ry="13" fill="#a8503c" stroke="none" transform="rotate(-14 -56 66)"/><ellipse cx="56" cy="66" rx="18" ry="13" fill="#a8503c" stroke="none" transform="rotate(14 56 66)"/><path d="M-96 106c50 24 142 24 192 0" fill="none"/></g>';
    const scarf = '<path d="M392 392c44-30 70-4 112-34 10 24 2 44-14 54 22 2 34 14 38 32-54 20-92-14-136-10z" fill="' + c.accent + '"/><path d="M196 372c66 34 146 36 214 4l8 44c-74 34-162 30-230-6z" fill="' + c.accent + '"/><g fill="#fff" stroke="none"><circle cx="232" cy="410" r="8"/><circle cx="284" cy="424" r="8"/><circle cx="338" cy="424" r="8"/><circle cx="388" cy="412" r="8"/><circle cx="456" cy="392" r="8"/><circle cx="488" cy="428" r="7"/></g>';
    const board = '<g transform="rotate(-7 312 640)"><path d="M92 612c60-18 380-20 430-2 34 12 34 62 0 74-50 16-370 16-430 0-38-12-38-60 0-72z" fill="#4b2210"/><path d="M150 608l-18 74M214 602l-20 88M280 600l-20 92M346 600l-20 92M412 600l-20 90" fill="none" stroke="#fbe7b4" stroke-width="11"/><path d="M500 604c44 6 48 78 2 86-36-6-38-80-2-86z" fill="#fff0c8"/><ellipse cx="500" cy="647" rx="13" ry="22" fill="#ff9413" stroke="none"/></g>';
    const body = '<path d="M408 520c64 10 94-26 86-70-6-30-38-26-34-2" fill="none" stroke-width="12"/><path d="M452 446c-18-12-22-34-8-50 22 4 34 26 26 48z" fill="' + D + '"/>' +
      limb('M248 560C226 586 214 604 206 622', 44) + limb('M366 560c26 18 40 34 48 52', 44) + hoof(202, 628, -4) + hoof(420, 608, -10) +
      '<path d="M306 366c82 0 118 54 124 120 6 70-42 112-122 112s-130-38-126-110c4-68 42-122 124-122z" fill="' + R + '"/><path d="M308 440c48 0 74 30 74 72s-30 66-74 66-76-24-76-66 28-72 76-72z" fill="' + W + '" stroke="none"/><path d="M270 566c0-24 80-26 80 0 0 16-8 20-10 32-6 8-16 4-16-8h-26c0 12-12 16-18 6-2-10-10-14-10-30z" fill="' + P + '" stroke-width="8"/>' +
      limb('M208 440C150 448 108 424 84 380', 38) + limb('M402 446c40 34 84 36 122 12', 38) + hoof(78, 362, 152) + hoof(540, 448, 62);
    const art = '<g stroke="var-d" stroke-width="9" stroke-linejoin="round" stroke-linecap="round">' + board + body + scarf + head + '</g>';
    // sama joonis valgena ja paksemalt all: kleepsuserv, et lehm ei sulaks ühegi brändi värviga kokku
    return '<g stroke-linejoin="round" stroke-linecap="round" stroke="#fff" stroke-width="30">' + art.replace(/(fill|stroke)="(?!none)[^"]*"/g, '$1="#fff"').replace(/stroke-width="([^"]*)"/g, function (_, w) { return 'stroke-width="' + (Number(w) + 22) + '"'; }) + '</g>' + art;
  }
  function wrapperArt(c) {
    const drop = function (x, y, k, r) { return '<path transform="translate(' + x + ' ' + y + ') rotate(' + r + ') scale(' + k + ')" d="M0-34C20-8 30 6 30 22a30 30 0 0 1-60 0C-30 6-20-8 0-34z" fill="#fff" stroke="var-d" stroke-width="' + (7 / k) + '"/>'; };
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="624" height="800" viewBox="0 0 624 800"><defs><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop stop-color="' + c.light + '"/><stop offset=".45" stop-color="' + c.base + '"/><stop offset="1" stop-color="' + c.dark + '"/></linearGradient><radialGradient id="s"><stop stop-color="#fff" stop-opacity=".62"/><stop offset=".7" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>' +
      '<path fill="url(#b)" d="M0 0h624v800H0z"/><circle cx="312" cy="380" r="340" fill="url(#s)"/>' +
      '<path d="M0 560c50 10 90 56 150 64 90 12 190-10 290-26 70-12 130-40 184-96v298H0z" fill="#e6effa" stroke="var-d" stroke-width="9" stroke-linejoin="round"/>' + cow(c) + drop(60, 520, .8, -24) + drop(574, 560, .62, 24) + drop(112, 572, .5, -10) +
      '<path d="M0 700c44-26 84-28 126-4 44 24 70 24 108 4 46-24 98-26 144 0 36 20 66 20 106-2 48-26 94-24 140 8v94H0z" fill="#fff" stroke="var-d" stroke-width="9"/></svg>').replace(/var-d/g, c.dark);
  }
  function load(src) { return new Promise(function (ok, no) { const i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; }); }
  function bakeWrap(art, mask, shine) {
    const k = document.createElement('canvas'), x = k.getContext('2d'); k.width = 624; k.height = 800;
    x.drawImage(art, 0, 0);
    x.globalCompositeOperation = 'multiply'; x.drawImage(mask, 0, 0);
    x.globalCompositeOperation = 'screen'; x.drawImage(shine, 0, 0);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(mask, 0, 0);
    return new Promise(function (ok) { k.toBlob(function (b) { ok(b ? URL.createObjectURL(b) : k.toDataURL()); }, 'image/webp', 0.92); });
  }
  function makeWrapper(c, onFirst) {   // trükk × kile varjud + läige = üks valmis pilt kõigile kaartidele
    return Promise.all([load('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(wrapperArt(c))), load(DIR + 'pakk-vari.webp'), load(DIR + 'pakk-laige.webp')]).then(function (im) {
      return bakeWrap(im[0], im[1], im[2]).then(function (u0) {
        if (onFirst) onFirst(u0);
        return load(DIR + 'pakk-laige-b.webp').then(function (s2) { return bakeWrap(im[0], im[1], s2); }).then(function (u1) { return [u0, u1]; });
      });
    });
  }

  function loadBoard() {
    try { const raw = JSON.parse(window.localStorage.getItem(LB_KEY)); if (Array.isArray(raw) && raw.length) return Core.sanitizeLeaderboardRows ? Core.sanitizeLeaderboardRows(raw, DEFAULT_LB, 8) : raw; } catch (_) {}
    return DEFAULT_LB.slice();
  }

  function mount(target, options) {
    const el = Core.resolveContainer(target);
    if (!el) return null;
    const opts = options || {}, flavors = opts.flavors || FLAVORS, colors = opts.colors || { base: '#1f5fc4', light: '#4f8be6', dark: '#12306b', accent: '#ff9d2e' };
    let level = 0, cards = [], open = [], matched = 0, score = 0, shown = 0, moves = 0, errors = 0, levelErrors = 0, streak = 0, best = 0, sec = 0, startedAt = 0, peeks = 1;
    let phase = 'ready';   // ready | peek | play | between | end
    let picked = -1, playerName = '', saved = false, session = 0, dead = false, clockId = 0, rollId = 0, closeId = 0, wrapUrl = null, bag = [], peekEnd = null, peekAt = 0, goldLevel = 1, gold = 'peidus';   // gold: peidus | leitud | kadunud
    const timers = new Set();
    const q = function (s) { return el.querySelector(s); };
    const sound = function (n, v) { if (Core.Sound) Core.Sound.play(n, v); };
    function later(fn, ms) { const s = session, id = setTimeout(function () { timers.delete(id); if (!dead && s === session) fn(); }, ms); timers.add(id); return id; }
    function stopAll() { session += 1; timers.forEach(clearTimeout); timers.clear(); clearInterval(clockId); cancelAnimationFrame(rollId); clockId = 0; }

    function result() {
      return { module: 'memory-game', pairCount: cards.length / 2, matchedPairs: matched, moves: moves, elapsedSec: sec, score: score, completed: phase === 'end', favorite: picked >= 0 ? flavors[picked].id : null,
        rewardCode: (opts.codePrefix || 'MAIUS') + (gold === 'leitud' ? '30' : score >= 1600 ? '25' : score >= 1200 ? '15' : '10') };
    }
    function addScore(d) {
      const from = score; score = Math.max(0, score + d); const real = score - from;
      if (real) {
        const wrap = q('[data-km-wrap]');
        if (wrap) { const f = document.createElement('span'); f.className = 'pm-score-float ' + (real > 0 ? 'pm-score-float--plus' : 'pm-score-float--minus'); f.textContent = (real > 0 ? '+' : '−') + Math.abs(real); wrap.appendChild(f); f.addEventListener('animationend', function () { f.remove(); }); }
        Core.emit(el, 'scorechange', { module: 'memory-game', score: score, delta: real, matchedPairs: matched, moves: moves }, opts.onScoreChange);
      }
      cancelAnimationFrame(rollId); const t0 = performance.now(), a = shown;
      (function roll(now) { const t = Math.min(1, Math.max(0, (now - t0) / 300)); shown = Math.round(a + (score - a) * (1 - Math.pow(1 - t, 3))); const s = q('[data-km-score]'); if (s) s.textContent = shown + ' pt'; if (t < 1 && !dead) rollId = requestAnimationFrame(roll); })(t0);
    }
    function hint(text, kind) { const h = q('[data-km-hint]'); if (h) { h.textContent = text; h.className = 'km-hint' + (kind ? ' is-' + kind : ''); } }
    let hiddenAt = 0;
    function onVis() {
      if (dead) return;
      if (document.hidden) { if (clockId && !hiddenAt) hiddenAt = performance.now(); }
      else if (hiddenAt) { startedAt += performance.now() - hiddenAt; hiddenAt = 0; }
    }
    function startClock() {
      if (clockId) return; startedAt = performance.now() - sec * 1000; hiddenAt = document.hidden ? performance.now() : 0;
      clockId = setInterval(function () { if (document.hidden) return; const s = Math.floor((performance.now() - startedAt) / 1000); if (s !== sec) { sec = s; const t = q('[data-km-time]'); if (t) t.textContent = clock(sec); } }, 250);
    }

    function deal() {
      const n = LEVELS[level].pairs, take = [];
      while (take.length < n) { if (!bag.length) bag = shuffle(flavors.map(function (_, i) { return i; })); const i = bag.pop(); if (take.indexOf(i) < 0) take.push(i); }
      const g = level === goldLevel ? take[Math.floor(Math.random() * n)] : -1, L = LEVELS[level];
      cards = shuffle(take.map(function (f) { return { f: f }; }).concat(take.map(function (f) { return { f: f, taste: Boolean(L.taste) }; }))).map(function (c) { return { f: c.f, taste: Boolean(c.taste), gold: c.f === g, open: false, done: false, seen: false }; });
      open = []; matched = 0; levelErrors = 0; peeks = 1;
      const board = q('[data-km-board]');
      board.innerHTML = cards.map(function (c, i) {
        const f = flavors[c.f];
        return '<button type="button" class="km-card" data-km-card="' + i + '" aria-label="Kaart ' + (i + 1) + '" style="--d:' + i * 32 + 'ms;--r0:' + (Math.random() * 2.4 - 1.2).toFixed(2) + 'deg;order:' + i + '"><span class="km-card__in"><span class="km-card__back"></span><span class="km-card__front' + (c.gold ? ' is-gold' : '') + '" style="--fb:' + f.bg + ';--fi:' + f.ink + ';--t:' + c.f + '">' + pic(c.f, c.taste) + '<b>' + Core.escapeHtml(c.taste ? f.taste : f.label) + '</b></span></span></button>';
      }).join('');
      board.classList.remove('is-dealt', 'is-leaving'); void board.offsetWidth; board.classList.add('is-dealt'); later(function () { board.classList.remove('is-dealt'); }, cards.length * 32 + 480);
      el.querySelectorAll('[data-km-dot]').forEach(function (d, i) { d.className = i < level ? 'is-done' : i === level ? 'is-on' : ''; });
      layout(); sync();
    }
    function layout() {   // suurim kaart, mis antud ruumi mahub
      const b = q('[data-km-board]'); if (!b || !b.clientWidth) return;
      const W = b.clientWidth, H = b.clientHeight - 46, n = cards.length, g = W < 620 ? 9 : 16; let bestW = 0, cols = 2;
      for (let c = 2; c <= 6; c += 1) { const r = Math.ceil(n / c), w = Math.min((W - g * (c - 1)) / c, ((H - g * (r - 1)) / r) * RATIO); if (w > bestW + 0.5) { bestW = w; cols = c; } }
      bestW = Math.floor(Math.min(bestW, 250)); b.style.setProperty('--w', bestW + 'px'); b.style.setProperty('--g', g + 'px'); b.style.setProperty('--pad', Math.max(0, Math.floor((W - bestW * cols - g * (cols - 1) - 1) / 2)) + 'px');
    }
    function sync() {
      cards.forEach(function (c, i) {
        const b = q('[data-km-card="' + i + '"]'); if (!b) return;
        b.classList.toggle('is-open', c.open || c.done || phase === 'peek'); b.classList.toggle('is-done', c.done); b.classList.toggle('is-wrong', Boolean(c.wrong));
        b.querySelector('.km-card__front').classList.toggle('is-gold', c.gold);
        b.setAttribute('aria-label', 'Kaart ' + (i + 1) + (c.open || c.done ? ': ' + (c.taste ? flavors[c.f].taste : flavors[c.f].name + ' maius') : ''));
      });
      q('[data-km-board]').classList.toggle('is-peek', phase === 'peek');
      const st = q('[data-km-start]'), pk = q('[data-km-peek]'); if (st) st.hidden = phase !== 'ready'; if (pk) { pk.hidden = phase === 'ready'; pk.disabled = phase !== 'play' || !peeks; }
    }

    // Kõik pakendid avanevad lainena. Puudutus lõpetab vaatamise kohe, ootama ei pea.
    function showAll(ms, text, then) {
      phase = 'peek'; peekAt = performance.now(); sound('flip'); hint(text); sync();
      peekEnd = function () { if (phase !== 'peek') return; clearTimeout(id); peekEnd = null; phase = 'play'; sync(); hint(LEVELS[level].hint); if (then) then(); };
      const id = later(function () { if (peekEnd) peekEnd(); }, ms);
    }
    let tasteLoaded = false;
    function begin() {
      if (phase !== 'ready' && phase !== 'between') return;
      if (!tasteLoaded) { tasteLoaded = true; (new Image()).src = DIR + 'maitsed.webp'; }
      const L = LEVELS[level];
      if (level === 0) Core.emit(el, 'start', { module: 'memory-game' }, opts.onStart);
      showAll(L.peek, L.intro, function () { startClock(); if (L.swap) later(swapTwo, 420); });
    }
    function peek() {
      if (phase !== 'play' || !peeks) return;
      closeWrong(); peeks -= 1; addScore(-50);
      showAll(1500, 'Vaata kiiresti', function () { cards.forEach(function (c) { c.seen = true; }); });
    }
    // 2. tase: kaks suletud pakendit vahetavad nähtavalt kohad. Mängida saab samal ajal edasi.
    function swapTwo() {
      if (phase !== 'play' || calm()) return;
      const pool = shuffle(cards.map(function (_, i) { return i; }).filter(function (i) { return !cards[i].done && !cards[i].open; })), i = pool[0], j = pool.find(function (k) { return cards[k].f !== cards[i].f; });
      if (j === undefined) return;
      // Järjekorda muudab ainult CSS order. Kui kaart DOM-is ümber tõsta, algaks tema animatsioonid otsast ja ta vilguks.
      const a = q('[data-km-card="' + i + '"]'), b = q('[data-km-card="' + j + '"]'), pos = function (e) { return { left: e.offsetLeft, top: e.offsetTop, width: e.offsetWidth }; }, A = pos(a), B = pos(b), o = a.style.order;
      a.style.order = b.style.order; b.style.order = o;
      const dx = A.left - B.left, dy = A.top - B.top, d = Math.hypot(dx, dy) || 1, ox = -dy / d * A.width * 0.32, oy = dx / d * A.width * 0.32;
      [[a, dx, dy, 1], [b, -dx, -dy, -1]].forEach(function (x) {
        x[0].style.zIndex = 3;
        x[0].animate([{ transform: 'translate(' + x[1] + 'px,' + x[2] + 'px)' }, { transform: 'translate(' + (x[1] / 2 + ox * x[3]) + 'px,' + (x[2] / 2 + oy * x[3]) + 'px) scale(' + (x[3] > 0 ? 1.12 : 0.94) + ')' }, { transform: 'translate(0, 0)' }], { duration: 720, easing: 'cubic-bezier(.45, .05, .3, 1)' }).onfinish = function () { x[0].style.zIndex = ''; };
      });
      sound('flip'); if (!q('.km-hint.is-gold')) hint('Vaata, kaks vahetavad kohad');
      later(function () { if (phase === 'play' && /^Vaata, /.test(q('[data-km-hint]').textContent)) hint(LEVELS[level].hint); }, 1500);
    }
    function closeWrong() {
      clearTimeout(closeId); if (open.length < 2) return;
      open.forEach(function (i) { cards[i].open = false; cards[i].wrong = false; }); open = [];
    }
    function tap(i) {
      if (dead) return;
      if (phase === 'ready') { begin(); return; }
      if (phase === 'peek') { if (peekEnd && performance.now() - peekAt > 100) peekEnd(); return; }
      if (phase !== 'play') return;
      const c = cards[i]; if (!c || c.done || (c.open && open.length < 2)) return;
      if (open.length === 2) { const again = c.open; closeWrong(); if (again) { sync(); return; } }   // ootama ei pea: järgmine puudutus sulgeb vale paari
      c.open = true; open.push(i); sound('flip');
      if (open.length < 2) { c.wasSeen = c.seen; c.seen = true; sync(); return; }
      moves += 1; const a = cards[open[0]];
      if (a.f === c.f) {
        a.done = c.done = true; matched += 1; streak += 1; best = Math.max(best, streak); sound('match', streak);
        const pair = open.slice(); open = []; sync(); pair.forEach(burst);
        if (c.gold) { gold = 'leitud'; sound('win'); hint('Kuldne paar! Topeltpunktid', 'gold'); } else hint(cap(flavors[c.f].name) + (streak > 1 ? '! ' + streak + ' järjest' : ' on leitud'), 'good');
        addScore((100 + Math.min(60, (streak - 1) * 20)) * (c.gold ? 2 : 1));
        if (matched * 2 === cards.length) levelDone(); else if (LEVELS[level].swap) later(swapTwo, 520);
      } else {
        // Punkte kaotab ainult siis, kui õige paarilise asukoht oli juba nähtud.
        const knew = cards.some(function (x) { return x !== a && x !== c && x.seen && (x.f === a.f || x.f === c.f); }) || (c.seen && a.wasSeen);
        a.wrong = c.wrong = true; streak = 0; sound('miss'); hint(LEVELS[level].taste && a.taste === c.taste ? (a.taste ? 'Kaks maitset. Otsi juurde maius' : 'Kaks maiust. Otsi juurde maitse') : cap(flavors[a.f].name) + ' ja ' + flavors[c.f].name + ' ei ole paar', 'bad');
        const lost = gold === 'peidus' && (a.gold || c.gold) && knew;   // kuld kaob, kui paarilist oli juba näha
        if (knew) { errors += 1; levelErrors += 1; addScore(-15); }
        sync(); closeId = later(function () { closeWrong(); sync(); if (phase === 'play') hint(LEVELS[level].hint); }, lost ? 1500 : 950);
        if (lost) { gold = 'kadunud'; hint('Kuld kadus. Järgmine kord!', 'bad'); later(function () { cards.forEach(function (x) { x.gold = false; }); sync(); }, 700); }
      }
      c.seen = true;
    }
    function burst(i) {
      const b = q('[data-km-card="' + i + '"]'); if (!b || calm()) return;
      const s = document.createElement('span'); s.className = 'km-burst';
      for (let k = 0; k < 9; k += 1) { const a = k / 9 * Math.PI * 2, d = 0.62 + (k % 3) * 0.14; s.innerHTML += '<i style="--x:' + (Math.cos(a) * d).toFixed(2) + ';--y:' + (Math.sin(a) * d).toFixed(2) + ';--s:' + (0.6 + (k % 3) * 0.3) + '"></i>'; }
      b.appendChild(s); later(function () { s.remove(); }, 750);
    }
    function levelDone() {
      const clean = levelErrors === 0; phase = 'between'; sync();
      if (clean) later(function () { addScore(100); hint('Täpne mälu! +100', 'good'); }, 450);
      if (level + 1 >= LEVELS.length) { clearInterval(clockId); clockId = 0; later(finish, clean ? 1350 : 900); return; }
      later(function () { q('[data-km-board]').classList.add('is-leaving'); }, clean ? 950 : 600);
      later(function () { level += 1; deal(); begin(); }, clean ? 1200 : 850);
    }
    function finish() { phase = 'end'; sound('win'); Core.emit(el, 'complete', result(), opts.onComplete); confetti(); endCard(); }
    function confetti() {
      if (calm()) return; const s = document.createElement('span'); s.className = 'km-rain'; const C = [colors.base, colors.accent, '#ffffff', '#ffc93c', '#7cc04b'];
      for (let i = 0; i < 36; i += 1) s.innerHTML += '<i style="left:' + (i * 2.8 + Math.random() * 2) + '%;background:' + C[i % 5] + ';--t:' + (2 + Math.random() * 1.8).toFixed(2) + 's;--w:' + (Math.random() * 0.7).toFixed(2) + 's;--r:' + Math.round(Math.random() * 900 - 450) + 'deg"></i>';
      q('.km').appendChild(s); later(function () { s.remove(); }, 4600);
    }

    function endCard() {
      const r = result(), box = q('[data-km-end]'), f = flavors[picked];
      q('.km').classList.add('is-end'); box.hidden = false;
      box.innerHTML = '<div class="pm-memo-end-card"><h4 class="pm-memo-end-title">Kõik maitsed leitud!</h4><div class="pm-memo-end-score">' + r.score + ' pt</div>' +
        '<div class="pm-memo-end-meta"><span class="pm-memo-end-pill">Aeg ' + clock(sec) + '</span><span class="pm-memo-end-pill">' + (errors ? 'Eksimusi ' + errors : 'Vigadeta') + '</span>' + (gold === 'leitud' ? '<span class="pm-memo-end-pill is-gold">Kuldne paar</span>' : '') + (best > 1 ? '<span class="pm-memo-end-pill">' + best + ' järjest</span>' : '') + '</div>' +
        '<p class="km-ask">Millist prooviksid esimesena?</p><div class="km-picks" role="group" aria-label="Maitsed">' + flavors.map(function (x, i) { return '<button type="button" data-km-pick="' + i + '" aria-pressed="' + (i === picked) + '" style="--fb:' + x.bg + ';--fi:' + x.ink + '">' + pic(i) + '<span>' + Core.escapeHtml(x.label) + '</span></button>'; }).join('') + '</div>' +
        '<p class="km-code" data-km-code aria-live="polite">' + codeText(f) + '</p>' +
        '<div class="pm-memo-end-actions"><button type="button" class="pm-memo-cta" data-memo-to-board>Edetabel</button><button type="button" class="pm-memo-reset" data-memo-end-restart>Mängi uuesti</button></div></div>';
      box.querySelectorAll('[data-km-pick]').forEach(function (b) {
        b.addEventListener('click', function () {
          picked = Number(b.dataset.kmPick); sound('flip'); box.querySelectorAll('[data-km-pick]').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
          q('[data-km-code]').innerHTML = codeText(flavors[picked]); Core.emit(el, 'flavorpick', { module: 'memory-game', flavor: flavors[picked].id }, opts.onFlavorPick);
        });
      });
      q('[data-memo-to-board]').addEventListener('click', boardCard); q('[data-memo-end-restart]').addEventListener('click', reset);
    }
    function codeText(f) { return (f ? Core.escapeHtml(f.label) + ' soodsamalt: ' : 'Sinu kood: ') + '<b>' + result().rewardCode + '</b>'; }
    function rows() {
      return loadBoard().filter(function (r) { return !r.isYou; }).concat([{ name: playerName || 'Sina', score: score, timeSec: sec, isYou: true }])
        .sort(function (a, b) { return b.score - a.score || a.timeSec - b.timeSec; }).slice(0, 6);
    }
    function boardCard() {
      const r = result(), box = q('[data-km-end]');
      box.innerHTML = '<div class="pm-memo-end-card"><h4 class="pm-memo-end-title">Edetabel</h4><p class="km-code">' + codeText(flavors[picked]) + '</p>' +
        (saved ? '' : '<form class="pm-memo-lb-form" data-memo-lb-form><input type="text" class="pm-memo-lb-input" data-memo-lb-name placeholder="Sinu nimi" maxlength="24" aria-label="Sinu nimi" /><button type="submit" class="pm-memo-lb-add">Lisa</button></form>') +
        '<table class="pm-memo-lb-table" aria-label="Edetabel"><thead><tr><th>Koht</th><th>Nimi</th><th>Skoor</th><th>Aeg</th></tr></thead><tbody>' + rows().map(function (x, i) { return '<tr class="' + (x.isYou ? 'is-you' : '') + '"><td>' + (i + 1) + '</td><td>' + Core.escapeHtml(x.name) + '</td><td>' + x.score + ' pt</td><td>' + clock(x.timeSec) + '</td></tr>'; }).join('') + '</tbody></table>' +
        '<div class="pm-memo-end-actions"><button type="button" class="pm-memo-cta" data-memo-end-continue>Jätka</button><button type="button" class="pm-memo-reset" data-memo-end-restart>Mängi uuesti</button></div></div>';
      const form = q('[data-memo-lb-form]');
      if (form) form.addEventListener('submit', function (e) {
        e.preventDefault(); playerName = q('[data-memo-lb-name]').value.trim() || 'Sina'; saved = true;
        try { window.localStorage.setItem(LB_KEY, JSON.stringify(rows().map(function (x) { return { name: x.name, score: x.score, timeSec: x.timeSec }; }))); } catch (_) {}
        Core.emit(el, 'submit', { module: 'memory-game', name: playerName, result: r }, opts.onSubmit); boardCard();
      });
      q('[data-memo-end-restart]').addEventListener('click', reset);
      q('[data-memo-end-continue]').addEventListener('click', function () { stopAll(); if (typeof opts.onContinue === 'function') opts.onContinue(r); Core.emit(el, 'continue', { module: 'memory-game', result: r }); });
    }

    function paintWrap() { const k = q('.km'); if (k && wrapUrl) { k.style.setProperty('--wrap', 'url("' + wrapUrl[0] + '")'); k.style.setProperty('--wrap2', 'url("' + wrapUrl[1] + '")'); } }
    // Kile läigib kursori järgi: kaks renderit, muutub ainult ülemise läbipaistvus.
    let lightRaf = 0, lightX = 0.5;
    function onLight(e) {
      if (e.pointerType === 'touch') return; lightX = e.clientX / Math.max(1, window.innerWidth);
      if (!lightRaf) lightRaf = requestAnimationFrame(function () { lightRaf = 0; const k = q('.km'); if (k) k.style.setProperty('--gx', lightX.toFixed(2)); });
    }
    // Iga kord veidi teistsugune kalle, et kaardid ei liiguks nagu masin.
    function lean(b) { const d = Math.random() < 0.5 ? -1 : 1; b.style.setProperty('--hr', (d * (1.2 + Math.random() * 3)).toFixed(2) + 'deg'); b.style.setProperty('--hx', (d * Math.random() * 4).toFixed(1) + 'px'); b.style.setProperty('--hy', (-4 - Math.random() * 6).toFixed(1) + 'px'); }

    function shell() {
      el.innerHTML = '<div class="km"><i class="km-prop km-prop--bowl"></i><i class="km-prop km-prop--milk"></i><div class="gu-head"><h3 class="gu-title">' + Core.escapeHtml(opts.title || 'Leia paarid') + '</h3><span class="gu-stat"><span class="pm-kohuke-score-wrap" data-km-wrap><strong data-km-score>0 pt</strong></span><span data-km-time>00:00</span></span></div>' +
        '<div class="km-sub"><span class="km-dots" aria-hidden="true">' + LEVELS.map(function () { return '<i data-km-dot></i>'; }).join('') + '</span><p class="km-hint" data-km-hint aria-live="polite"></p></div>' +
        '<div class="km-board" data-km-board></div><div class="pm-memo-end-stage" data-km-end hidden></div>' +
        '<div class="gu-bar km-tools"><button type="button" class="gu-btn km-start" data-km-start>Alusta</button><button type="button" class="gu-btn km-peek" data-km-peek hidden>' + ICON.eye + 'Piilu <small>−50</small></button><span class="km-sp"></span><button type="button" class="gu-btn" data-km-again aria-label="Alusta uuesti">' + ICON.again + '</button><button type="button" class="gu-btn" data-km-sound aria-label="Heli">' + ICON.sound(!Core.Sound || Core.Sound.isEnabled()) + '</button></div></div>';
      paintWrap();
      q('[data-km-board]').addEventListener('click', function (e) { const b = e.target.closest('[data-km-card]'); if (b) tap(Number(b.dataset.kmCard)); });
      q('[data-km-board]').addEventListener('pointerover', function (e) { const b = e.target.closest('[data-km-card]'); if (b && !b.contains(e.relatedTarget)) lean(b); });
      q('[data-km-start]').addEventListener('click', begin); q('[data-km-peek]').addEventListener('click', peek); q('[data-km-again]').addEventListener('click', reset);
      q('[data-km-sound]').addEventListener('click', function () { if (Core.Sound) this.innerHTML = ICON.sound(Core.Sound.toggle()); });
      if (ro) { ro.disconnect(); ro.observe(q('[data-km-board]')); }
      deal(); hint('Iga pakend peidab üht maitset. Üks paar on kullast');
    }
    function reset() {
      stopAll(); level = 0; score = shown = moves = errors = streak = best = sec = 0; phase = 'ready'; peekEnd = null; gold = 'peidus'; goldLevel = 1 + Math.floor(Math.random() * 2); picked = -1; saved = false; shell();
      Core.emit(el, 'scorechange', { module: 'memory-game', score: 0, delta: 0, matchedPairs: 0, moves: 0 }, opts.onScoreChange);
    }
    function destroy() { if (dead) return; stopAll(); dead = true; if (ro) ro.disconnect(); if (wrapUrl) { const seen = new Set(wrapUrl); seen.forEach(function (u) { if (u && u.indexOf('blob:') === 0) URL.revokeObjectURL(u); }); } window.removeEventListener('pointermove', onLight); document.removeEventListener('visibilitychange', onVis); el.innerHTML = ''; Core.emit(el, 'close', { module: 'memory-game' }, opts.onClose); }
    function forceWin() { if (dead || phase === 'end') return; stopAll(); level = 2; deal(); matched = 6; moves = 15; best = 4; score = Math.max(score, 1720); shown = score; sec = Math.max(sec, 46); q('[data-km-score]').textContent = score + ' pt'; q('[data-km-time]').textContent = clock(sec); finish(); }

    const ro = window.ResizeObserver ? new ResizeObserver(layout) : null;
    shell();
    goldLevel = 1 + Math.floor(Math.random() * 2);
    window.addEventListener('pointermove', onLight, { passive: true });
    document.addEventListener('visibilitychange', onVis);
    makeWrapper(colors, function (u0) { wrapUrl = [u0, u0]; if (!dead) paintWrap(); }).then(function (u) { wrapUrl = u; if (!dead) paintWrap(); }).catch(function () {});
    return { forceWin: forceWin, reset: reset, destroy: destroy, getState: result };
  }
  AdModules.MemoryGame = Object.freeze({ mount: mount, FLAVORS: FLAVORS });
})(window);
