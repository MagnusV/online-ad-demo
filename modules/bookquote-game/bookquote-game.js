/**
 * AdModules.BookQuoteGame: vanasõnapusle pop-up raamatus.
 * Mängija laob sõnad leheküljele. Õige vanasõna peale tõuseb raamatu vahelt paberstseen püsti ja leht keerab edasi.
 * Ruumilisus on CSS-i 3D: kallutatud raamat, püsti tõusev pilt ja üks keerav leht. Pildid: assets/mangud/vs-*.webp.
 * Sisu: options.rounds = [[lause, lause], ...], igast voorust loositakse üks.
 * Iga vanasõna mängitakse eri kohas (bg -> assets/mangud/koht-<bg>-d|m.webp). Koht on renderdatud sama kaameraga, millega CSS raamatut joonistab:
 *   perspektiiv 2.2w, kalle 30°, raamatu selg ekraani tasapinnal. Neid arve tohib muuta ainult koos piltidega.
 *   lause: { id, bg, text, means, extra: [liigsed sõnad], sky: [ülemine, alumine toon], book: { title, genre } }
 * Liides: mount(container, options) -> { reset, destroy, forceWin, getState }.
 */
(function (window) {
  'use strict';
  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core, esc = Core.escapeHtml, ART = 'assets/mangud/vs-';
  const svg = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; };
  const ICON = {
    hint: svg('M9.500 18h5M10.500 21h3M12 3a6 6 0 0 0-3.500 10.900c.6.500 1 1.200 1 2.100h5c0-.9.4-1.600 1-2.100A6 6 0 0 0 12 3z'),
    fresh: svg('M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9M19.500 4.500V9H15'),
    sound: function (on) { return svg('M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z' + (on ? 'M15.500 9a4.200 4.200 0 0 1 0 6M18.200 6.500a7.800 7.800 0 0 1 0 11' : 'M16 9.500l5 5M21 9.500l-5 5')); }
  };
  const NAMES = { juku: 'Juku', juhan: 'Juhan' };
  const sound = function (n, v) { if (Core.Sound) Core.Sound.play(n, v); };
  let lastIds = [];

  // "Tasa sõuad, kaugele jõuad" -> sõnad väiketähega, et suur täht esimest ära ei annaks; kirjavahemärk trükitakse lehele.
  function parse(text) {
    return text.split(' ').map(function (w) {
      const m = /^(.*?)([,.!?:;]*)$/.exec(w), low = m[1].toLowerCase();
      return { word: NAMES[low] || low, mark: m[2] };
    });
  }
  function shuffle(a) { const o = a.slice(); for (let i = o.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); const t = o[i]; o[i] = o[j]; o[j] = t; } return o; }

  function pickOne(from, seen) { const s = Object.assign({}, from[Math.floor(Math.random() * from.length)]); seen[s.bg] = true; return s; }

  function mount(target, options) {
    const host = Core.resolveContainer(target);
    if (!host) return null;
    const opts = options || {}, calm = Core.prefersReducedMotion(), prefix = opts.codePrefix || 'RAAMAT';
    let run, at, slots, cards, score, sec, t0, misses, missNow, hints, hintNow, solved, phase, streak, best, speed, pickBook, timers = [], dead = false, drag = null, clock = 0, token = 0;

    host.innerHTML =
      '<div class="vs-root">' +
        '<header class="vs-head"><h3 class="vs-title">' + esc(opts.title || 'Vanasõnapusle') + '</h3><div class="vs-stat"><span class="vs-dots" data-vs-dots role="img"></span><span><strong data-vs-score>0</strong> pt</span></div></header>' +
        '<div class="vs-desk"><div class="vs-view"><div class="vs-place" data-vs-place></div><div class="vs-book" data-vs-book>' +
          '<div class="vs-cover"></div>' +
          '<div class="vs-page vs-page--top" data-vs-top><img class="vs-ghost" data-vs-ghost alt=""></div>' +
          '<div class="vs-page vs-page--low" data-vs-low></div>' +
          '<div class="vs-leaf" data-vs-leaf hidden><div class="vs-leaf__a" data-vs-leaf-a></div><div class="vs-leaf__b" data-vs-leaf-b><img class="vs-ghost" alt=""></div></div>' +
          '<div class="vs-popup" data-vs-popup hidden><img data-vs-scene alt=""></div>' +
        '</div></div></div>' +
        '<div class="vs-tray" data-vs-tray></div>' +
        '<div class="vs-bar"><p class="vs-say" data-vs-say aria-live="polite"></p><span class="vs-tools">' +
          '<button type="button" class="vs-btn" data-vs-hint aria-label="Vihje" title="Vihje: üks sõna õigesse kohta, −40 punkti">' + ICON.hint + '</button>' +
          '<button type="button" class="vs-btn" data-vs-new aria-label="Alusta uuesti" title="Alusta uuesti">' + ICON.fresh + '</button>' +
          '<button type="button" class="vs-btn" data-vs-sound aria-label="Heli" title="Heli">' + ICON.sound(!Core.Sound || Core.Sound.isEnabled()) + '</button></span></div>' +
        '<div class="vs-over" data-vs-over hidden></div>' +
      '</div>';
    const root = host.firstElementChild, q = function (s) { return root.querySelector('[data-vs-' + s + ']'); };
    const low = q('low'), tray = q('tray'), leaf = q('leaf'), popup = q('popup'), over = q('over'), book = q('book');
    if (opts.mark) root.style.setProperty('--vs-mark', 'url("' + opts.mark + '")');

    const later = function (fn, ms) { const k = token; timers.push(setTimeout(function () { if (!dead && k === token) fn(); }, calm ? Math.min(ms, 60) : ms)); };
    const spec = function () { return run[at]; };
    function say(t, k) { const e = q('say'); e.textContent = t; e.className = 'vs-say' + (k ? ' is-' + k : ''); }
    function add(d) {
      const a = score; score = Math.max(0, score + d);
      q('score').textContent = score;
      Core.emit(host, 'scorechange', { module: 'bookquote-game', score: score, delta: score - a }, opts.onScoreChange);
    }
    function dots() {
      q('dots').innerHTML = run.map(function (r, i) { return '<i class="' + (i < solved ? 'is-done' : i === at ? 'is-now' : '') + '"></i>'; }).join('');
      q('dots').setAttribute('aria-label', 'Vanasõna ' + Math.min(at + 1, run.length) + ' viiest'.replace('viiest', '/ ' + run.length));
    }

    // ---- koht ----
    const PLACE = 'assets/mangud/koht-', tall = window.matchMedia('(max-aspect-ratio: 1/1)');
    function place(id) {
      const box = q('place'), old = box.lastElementChild;
      if (old && old.dataset.id === id) return;
      box.insertAdjacentHTML('beforeend', '<picture data-id="' + id + '"><source media="(max-aspect-ratio: 1/1)" srcset="' + PLACE + id + '-m.webp"><img src="' + PLACE + id + '-d.webp" alt=""></picture>');
      const now = box.lastElementChild, img = now.lastElementChild;
      const show = function () {
        if (dead) return;
        root.dataset.koht = id;
        const gone = function () { while (box.firstElementChild && box.firstElementChild !== now && box.contains(now)) box.firstElementChild.remove(); };
        if (calm || !old) { gone(); return; }
        now.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 620, easing: 'ease-in-out' }).onfinish = gone;
      };
      if (img.decode) img.decode().then(show, show); else show();
    }

    // ---- lehekülg ----
    function lowHtml(s, words) {
      return '<div class="vs-line' + (words.length > 5 ? ' is-long' : '') + '">' + words.map(function (w, i) {
        return '<span class="vs-unit"><span class="vs-slot" data-vs-slot="' + i + '"><span class="vs-size" aria-hidden="true">' + esc(w.word) + '</span></span>' + (w.mark ? '<span class="vs-mark">' + w.mark + '</span>' : '') + '</span>';
      }).join('') + '</div><span class="vs-num">' + (run.indexOf(s) + 1) + '</span>';
    }
    function strip(c) {
      return '<button type="button" class="vs-word' + (c.bad ? ' is-bad' : '') + (c.ok ? ' is-ok' : '') + '" data-vs-card="' + c.id + '" style="--r:' + c.r + 'deg"' + (c.ok || phase !== 'play' ? ' tabindex="-1"' : '') + '><span>' + esc(c.word) + '</span></button>';
    }
    function spots() {
      const m = {};
      if (!calm) root.querySelectorAll('[data-vs-card]').forEach(function (e) { m[e.dataset.vsCard] = e.getBoundingClientRect(); });
      return m;
    }
    function paint(old) {
      cards.forEach(function (c) { c.el = null; });
      low.querySelectorAll('[data-vs-slot]').forEach(function (e, i) {
        const c = slots[i], had = e.querySelector('[data-vs-card]');
        if (had) had.remove();
        e.classList.toggle('is-full', Boolean(c));
        if (c) e.insertAdjacentHTML('beforeend', strip(c));
      });
      if (phase === 'play') tray.innerHTML = '<div class="vs-words">' + cards.map(function (c) { return '<span class="vs-home">' + (slots.indexOf(c) < 0 ? strip(c) : '<span class="vs-word is-gone" aria-hidden="true"><span>' + esc(c.word) + '</span></span>') + '</span>'; }).join('') + '</div>';
      if (calm || !old) return;
      root.querySelectorAll('[data-vs-card]').forEach(function (e) {
        const a = old[e.dataset.vsCard], b = e.getBoundingClientRect();
        if (!a || !e.animate) return;
        const dx = a.left + a.width / 2 - b.left - b.width / 2, dy = a.top + a.height / 2 - b.top - b.height / 2;
        if (Math.abs(dx) + Math.abs(dy) < 3) return;
        const z = e.closest('.vs-unit,.vs-home'); if (z) z.style.zIndex = 9;
        e.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1.06)' }, { transform: 'translate(0,0) scale(1) rotate(0)' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = function () { if (z) z.style.zIndex = ''; };
      });
    }

    // ---- voor ----
    function load(first) {
      const s = spec(), words = parse(s.text);
      phase = 'play'; missNow = 0; hintNow = 0; t0 = sec; s.words = words;
      slots = words.map(function () { return null; });
      let list = words.map(function (w) { return w.word; }).concat(s.extra || []), mix = shuffle(list);
      while (mix.slice(0, words.length).join() === list.slice(0, words.length).join()) mix = shuffle(list);
      cards = mix.map(function (w, i) { return { id: at + '-' + i, word: w, r: ((i * 37) % 7 - 3) * 0.7 }; });
      low.innerHTML = lowHtml(s, words);
      const b = q('leaf-b'); b.style.background = 'linear-gradient(' + s.sky[0] + ',' + s.sky[1] + ')'; b.firstChild.src = ART + s.id + '.webp';
      if (calm) land();
      q('scene').src = ART + s.id + '.webp'; q('scene').alt = s.text;
      popup.hidden = true; dots(); paint();
      if (!calm) tray.querySelectorAll('.vs-word').forEach(function (e, i) { e.animate([{ transform: 'translateY(60px) rotate(8deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, delay: (first ? 750 : 120) + i * 55, fill: 'backwards', easing: 'cubic-bezier(.2,.9,.3,1.200)' }); });
      say((s.extra || []).length ? 'Pane vanasõna kokku. ' + (s.extra.length > 1 ? s.extra.length + ' sõna on liigsed' : 'Üks sõna on liigne') : 'Pane vanasõna kokku');
      const next = run[at + 1]; if (next) { new Image().src = ART + next.id + '.webp'; new Image().src = PLACE + next.bg + (tall.matches ? '-m.webp' : '-d.webp'); }
      place(s.bg);
    }
    // Leht jõuab kohale: ülemine lehekülg võtab lehe tagakülje pildi.
    function land() { const s = spec(); book.classList.remove('is-up'); q('top').style.background = 'linear-gradient(' + s.sky[0] + ',' + s.sky[1] + ')'; q('ghost').src = ART + s.id + '.webp'; }
    const card = function (id) { return cards.find(function (c) { return c.id === id; }); };
    function put(c, i) {
      if (phase !== 'play' || c.ok) return;
      const old = spots(), from = slots.indexOf(c);
      if (i == null) i = slots.indexOf(null);
      if (i < 0 || (slots[i] && slots[i].ok)) return;
      const other = slots[i];
      if (from >= 0) slots[from] = other || null;
      slots[i] = c; sound('flip'); paint(old);
      if (slots.indexOf(null) < 0) later(check, 280);
    }
    function back(c) {
      const i = slots.indexOf(c);
      if (i < 0 || c.ok || phase !== 'play') return;
      const old = spots(); slots[i] = null; sound('flip'); paint(old);
    }
    function check() {
      if (phase !== 'play' || slots.indexOf(null) >= 0) return;
      const s = spec(); let bad = 0;
      slots.forEach(function (c, i) { const ok = c.word === s.words[i].word; c.ok = ok; c.bad = !ok; if (!ok) bad += 1; });
      if (!bad) { win(); return; }
      misses += 1; missNow += 1; streak = 0; phase = 'wait'; paint(); sound('miss');
      say(bad === 1 ? 'Peaaegu. Üks sõna on vale' : bad + ' sõna on vales kohas', 'bad');
      later(function () { const old = spots(); slots = slots.map(function (c) { return c.ok ? c : null; }); cards.forEach(function (c) { c.bad = false; }); phase = 'play'; paint(old); }, 720);
    }
    function win() {
      const s = spec(), fast = Math.max(0, 120 - (sec - t0) * 4), clean = missNow === 0 && hintNow === 0;
      phase = 'done'; solved += 1; streak = clean ? streak + 1 : 0; best = Math.max(best, streak); speed += fast;
      low.classList.add('is-inked'); paint(); dots();
      add(150 + s.words.length * 20 + fast + (clean ? 80 : 0));
      sound('match', solved);
      later(rise, 260);
      say(clean ? 'Esimese korraga õige!' : 'Õige!', 'good');
      tray.innerHTML = '<div class="vs-means"><p>' + esc(s.means) + '</p><button type="button" class="vs-main" data-vs-next>' + (at + 1 < run.length ? 'Keera lehte' : 'Vaata riiulit') + '</button></div>';
      if (!calm) tray.firstChild.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 620, fill: 'backwards', easing: 'ease-out' });
    }
    function rise() {
      popup.hidden = false; book.classList.add('is-up');
      if (calm) return;
      popup.animate([{ transform: 'rotateX(-108deg)', opacity: 0 }, { transform: 'rotateX(-100deg)', opacity: 1, offset: 0.08 }, { transform: 'rotateX(-18deg)', offset: 0.6 }, { transform: 'rotateX(-37deg)', offset: 0.8 }, { transform: 'rotateX(-30deg)' }], { duration: 900, easing: 'cubic-bezier(.3,.6,.4,1)' });
      scraps();
    }
    function scraps() {
      const c = ['#c8452f', '#eeb13f', '#2f8f8a', '#fbf1da', '#22375e'];
      for (let i = 0; i < 18; i += 1) {
        const e = document.createElement('i'), a = Math.random() * 6.28, d = 90 + Math.random() * 200; e.className = 'vs-scrap'; e.style.background = c[i % 5]; book.appendChild(e);
        e.animate([{ transform: 'translate(-50%,0) rotate(0)', opacity: 1 }, { transform: 'translate(' + Math.cos(a) * d + 'px,' + (-Math.abs(Math.sin(a)) * d - 30) + 'px) rotate(' + (Math.random() * 400 - 200) + 'deg)', opacity: 1, offset: 0.55 }, { transform: 'translate(' + Math.cos(a) * d * 1.3 + 'px,' + (60 - Math.abs(Math.sin(a)) * d * 0.4) + 'px) rotate(' + (Math.random() * 700 - 350) + 'deg)', opacity: 0 }], { duration: 1100 + Math.random() * 500, easing: 'ease-out' }).onfinish = function () { e.remove(); };
      }
    }
    function turn() {
      if (phase !== 'done') return;
      if (at + 1 >= run.length) { finish(); return; }
      phase = 'turn'; sound('flip');
      q('leaf-a').innerHTML = low.innerHTML; q('leaf-a').className = 'vs-leaf__a is-inked';
      const go = function () { at += 1; low.classList.remove('is-inked'); load(); };
      if (calm) { go(); return; }
      popup.animate([{ transform: 'rotateX(-30deg)', opacity: 1 }, { transform: 'rotateX(-104deg)', opacity: 0 }], { duration: 260, easing: 'ease-in', fill: 'forwards' }).onfinish = function (ev) { popup.hidden = true; ev.target.cancel(); };
      leaf.hidden = false; tray.innerHTML = ''; say('');
      go(); phase = 'turn'; flip(function () { phase = 'play'; });
    }
    function flip(done) {
      leaf.hidden = false;
      leaf.animate([{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(180deg)' }], { duration: 760, easing: 'cubic-bezier(.45,.05,.4,1)', fill: 'forwards' }).onfinish = function (ev) { land(); book.classList.remove('is-closed'); leaf.hidden = true; ev.target.cancel(); if (!dead) done(); };
    }

    function result() {
      return { module: 'bookquote-game', score: score, roundsCompleted: solved, totalRounds: run.length, bestStreak: best, mistakes: misses, hints: hints, speedBonus: speed, elapsedSec: sec, completed: phase === 'end', book: pickBook == null ? '' : run[pickBook].book.title, rewardCode: prefix + (score >= 1750 ? '20' : score >= 1250 ? '15' : '10') };
    }
    function finish() {
      phase = 'end'; clearInterval(clock); sound('win');
      Core.emit(host, 'complete', result(), opts.onComplete);
      const r = result(), m = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
      over.hidden = false;
      over.innerHTML = '<div class="vs-card" role="dialog" aria-label="Tulemus"><h3>Viis vanasõna, viis lugu</h3><p class="vs-card__sub">Millise raamatu võtad esimesena kätte?</p><div class="vs-shelf">' +
        run.map(function (s, i) { return '<button type="button" class="vs-tome" data-vs-tome="' + i + '" aria-pressed="false" style="--a:' + s.sky[0] + ';--b:' + s.sky[1] + ';--i:' + i + '"><b>' + esc(s.book.title) + '</b><img src="' + ART + s.id + '.webp" alt=""><span>' + esc(s.book.genre) + '</span></button>'; }).join('') +
        '</div><p class="vs-card__score">' + r.score + ' pt</p><p class="vs-card__sub">' + m + (misses ? ', eksimusi ' + misses : ', ühtegi eksimust') + '</p><p class="vs-card__code">Sinu kood <strong>' + esc(r.rewardCode) + '</strong></p><div class="vs-card__row"><button type="button" class="vs-main" data-vs-continue>Edetabel</button><button type="button" class="vs-alt" data-vs-again>Mängi uuesti</button></div></div>';
    }
    function start() {
      token += 1; timers.forEach(clearTimeout); timers = []; clearInterval(clock);
      const used = lastIds;
      const seen = {};
      run = opts.rounds.map(function (g) { const free = g.filter(function (s) { return !seen[s.bg]; }), a = free.length ? free : g, p = a.filter(function (s) { return used.indexOf(s.id) < 0; }), from = p.length ? p : a; return pickOne(from, seen); });
      lastIds = run.map(function (s) { return s.id; });
      at = solved = score = sec = misses = hints = streak = best = speed = 0; pickBook = null; over.hidden = true; low.classList.remove('is-inked'); leaf.hidden = true;
      clock = setInterval(function () { if (phase === 'play' && !document.hidden) sec += 1; }, 1000);
      load(true); add(0);
      if (calm) return;
      // Raamat avaneb: kaas keerab üles.
      phase = 'turn'; q('leaf-a').className = 'vs-leaf__a is-front'; q('leaf-a').innerHTML = '<i></i><b>' + esc(opts.title || 'Vanasõnapusle') + '</b>';
      book.classList.add('is-closed'); leaf.hidden = false;
      later(function () { flip(function () { phase = 'play'; }); }, 260);
    }
    function hint() {
      if (phase !== 'play') return;
      const s = spec(); let i = slots.findIndex(function (c, k) { return !c || c.word !== s.words[k].word; });
      if (i < 0) return;
      const c = cards.find(function (x) { return x.word === s.words[i].word && !x.ok && !(slots.indexOf(x) >= 0 && s.words[slots.indexOf(x)].word === x.word); });
      if (!c) return;
      const old = spots(), from = slots.indexOf(c);
      if (from >= 0) slots[from] = null;
      slots[i] = c; c.ok = true; hints += 1; hintNow += 1; add(-40); sound('flip'); paint(old); say('Üks sõna on paigas, −40 punkti');
      if (slots.indexOf(null) < 0) later(check, 280);
    }

    // ---- puudutus ja lohistamine ----
    function down(ev) {
      const e = ev.target.closest('[data-vs-card]');
      if (!e || phase !== 'play' || ev.button > 0) return;
      const c = card(e.dataset.vsCard); if (!c || c.ok) return;
      const r = e.getBoundingClientRect();
      drag = { id: ev.pointerId, c: c, e: e, x: ev.clientX, y: ev.clientY, ox: ev.clientX - r.left, oy: ev.clientY - r.top, on: false };
    }
    function move(ev) {
      if (!drag || ev.pointerId !== drag.id) return;
      if (!drag.on && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) > 7) {
        drag.on = true; const g = drag.e.cloneNode(true), w = drag.e.offsetWidth; g.classList.add('is-drag'); g.removeAttribute('data-vs-card'); g.style.width = w + 'px'; root.appendChild(g); drag.g = g; drag.e.style.visibility = 'hidden'; drag.ox = w / 2; drag.oy = drag.e.offsetHeight / 2;
      }
      if (drag.on) {
        const r = root.getBoundingClientRect(); drag.g.style.transform = 'translate(' + (ev.clientX - r.left - drag.ox) + 'px,' + (ev.clientY - r.top - drag.oy - 10) + 'px) rotate(-2deg) scale(1.06)';
        const t = slotAt(ev); low.querySelectorAll('.vs-slot').forEach(function (s, i) { s.classList.toggle('is-aim', i === t); });
      }
    }
    function slotAt(ev) {
      let b = null, d0 = 70;
      low.querySelectorAll('.vs-slot').forEach(function (s, i) { if (slots[i] && slots[i].ok) return; const r = s.getBoundingClientRect(), dx = Math.max(r.left - ev.clientX, 0, ev.clientX - r.right), dy = Math.max(r.top - ev.clientY, 0, ev.clientY - r.bottom), d = Math.hypot(dx, dy); if (d < d0) { d0 = d; b = i; } });
      return b;
    }
    function up(ev) {
      if (!drag || ev.pointerId !== drag.id) return;
      const d = drag; drag = null;
      if (!d.on) { if (ev.type === 'pointerup') tap(d.c); return; }
      const t = ev.type === 'pointerup' ? slotAt(ev) : null, r = d.g.getBoundingClientRect(); d.g.remove(); d.e.style.visibility = '';
      low.querySelectorAll('.is-aim').forEach(function (s) { s.classList.remove('is-aim'); });
      if (phase !== 'play') return;
      const i = slots.indexOf(d.c), old = spots(); old[d.c.id] = r;
      if (t == null) { if (i >= 0) slots[i] = null; } else { const o = slots[t]; if (i >= 0) slots[i] = o || null; slots[t] = d.c; }
      sound('flip'); paint(old); if (slots.indexOf(null) < 0) later(check, 280);
    }
    function tap(c) { if (slots.indexOf(c) >= 0) back(c); else put(c); }
    function click(ev) {
      const on = function (k) { return ev.target.closest('[data-vs-' + k + ']'); };
      const w = on('card'); if (w && ev.detail === 0) { const c = card(w.dataset.vsCard); if (c) tap(c); return; }
      const b = on('tome');
      if (b) { pickBook = Number(b.dataset.vsTome); sound('flip'); over.querySelectorAll('[data-vs-tome]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); return; }
      if (on('next')) turn(); else if (on('hint')) hint(); else if (on('new') || on('again')) start();
      else if (on('sound')) { if (Core.Sound) q('sound').innerHTML = ICON.sound(Core.Sound.toggle()); }
      else if (on('continue')) { const r = result(); Core.emit(host, 'submit', r, opts.onSubmit); if (typeof opts.onContinue === 'function') opts.onContinue(r); }
    }
    root.addEventListener('click', click); root.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    start();

    return {
      reset: start,
      forceWin: function () { if (dead || phase === 'end') return; token += 1; solved = run.length; score = Math.max(score, 1480); finish(); },
      getState: result,
      destroy: function () {
        if (dead) return;
        dead = true; timers.forEach(clearTimeout); clearInterval(clock);
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
        host.innerHTML = ''; Core.emit(host, 'close', { module: 'bookquote-game' }, opts.onClose);
      }
    };
  }
  AdModules.BookQuoteGame = Object.freeze({ mount: mount, parse: parse });
})(window);
