/**
 * AdModules.CheckersGame: kabe, kus suhkruvabad jogurtitopsid mängivad suhkrutükkide vastu.
 * Ruumilisus on odav: laud ja nupud on ette renderdatud pildid, nende koha arvutab sama kaamera mis renderduses.
 * Kaamera pöördub veidi (laud = üks matrix3d, nupud = translate + scale), WebGL-i ei ole. Joonistab ainult siis, kui midagi liigub.
 * Reeglid ja arvuti: checkers-engine.js. Pildid: assets/mangud/kabe*.webp (d = arvuti, m = telefon).
 * Liides: mount(container, options) -> { setBoardSize, setOpponent, setLevel, forceWin, reset, destroy, getState }.
 */
(function (window) {
  'use strict';
  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core, E = AdModules.CheckersEngine;
  const K = 2.4, FL = 1.66, THICK = 0.0525, RIM = 0.0575, LIFT = 0.34, CELL = 1.5;   // samad arvud mis renderduses
  const ART = 'assets/mangud/';
  const CAM = { d: { th: 40, h: 1120 / 1280 }, m: { th: 25, h: 1 } };
  const svg = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; };
  const ICON = {
    undo: svg('M9 7 4.500 11.500 9 16M5 11.500h9a5 5 0 0 1 0 10h-2'),
    hint: svg('M9.500 18h5M10.500 21h3M12 3a6 6 0 0 0-3.500 10.900c.6.500 1 1.200 1 2.100h5c0-.9.4-1.600 1-2.100A6 6 0 0 0 12 3z'),
    sound: function (on) { return svg('M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z' + (on ? 'M15.500 9a4.200 4.200 0 0 1 0 6M18.200 6.500a7.800 7.800 0 0 1 0 11' : 'M16 9.500l5 5M21 9.500l-5 5')); }
  };
  const HINTS = 3, HINT_COST = 15;
  const CLAIMS = ['0% lisatud suhkrut', 'Kreemine ilma magustamata', 'Maitse ilma suhkruta', 'Üks suhkrutükk vähem', 'Loomulik maitse', 'Jogurt võtab, suhkur kaob'];
  // Pusled: 6x6, c = tops, s = suhkur. Igaühe võib lahendada `max` käiguga, hoolimata suhkru vastustest (kontrollib E.solve).
  const PUZZLES = [
    { b: '.s....s.c.c....s.........s......c...', need: 2, max: 1 },
    { b: '......s......s...cs.c.c....s.s..c.c.', need: 2, max: 2 },
    { b: '......s.s.s..s....c.c.c.........c...', need: 3, max: 2 }
  ].map(function (p) { return { board: p.b.split('').map(function (ch) { return ch === 'c' ? 1 : ch === 's' ? -1 : 0; }), need: p.need, max: p.max }; });
  const THINK = ['Suhkur mõtleb', 'Hmm...', 'Suhkur kaalub käiku', 'Suhkur ei anna alla'], GRUMBLE = ['Mu suhkur!', 'Hei, see oli mu tükk!', 'Kuidas sa seda tegid?'];
  const pickOne = function (l) { return l[Math.floor(Math.random() * l.length)]; };
  // Oma väike helisüntesaator: Core.Sound'i lüliti (heli nupp) kehtib ka siin. Core.Sound'i ennast ei muudeta.
  const SND = (function () {
    let ac = null;
    const on = function () { return !Core.Sound || Core.Sound.isEnabled(); };
    function ctx() {
      if (!on()) return null;
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return null;
      try { if (!ac || ac.state === 'closed') ac = new A(); if (ac.state === 'suspended' && ac.resume) ac.resume().catch(function () {}); return ac; } catch (_) { return null; }
    }
    function tone(a, f, d, type, v, at, to) {
      try {
        const t0 = a.currentTime + (at || 0), o = a.createOscillator(), g = a.createGain();
        o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0); if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + d);
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v || 0.05, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
        o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + d + 0.02);
      } catch (_) {}
    }
    function noise(a, d, v, hp, at) {
      try {
        const t0 = a.currentTime + (at || 0), len = Math.max(1, Math.floor(a.sampleRate * d)), buf = a.createBuffer(1, len, a.sampleRate), data = buf.getChannelData(0);
        for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
        src.buffer = buf; f.type = 'highpass'; f.frequency.value = hp || 1500; g.gain.value = v || 0.05;
        src.connect(f); f.connect(g); g.connect(a.destination); src.start(t0);
      } catch (_) {}
    }
    function play(kind, n) {
      const a = ctx();
      if (!a) return;
      if (kind === 'pick') { tone(a, 620, 0.05, 'sine', 0.04); tone(a, 880, 0.06, 'sine', 0.03, 0.04); }
      else if (kind === 'land') { tone(a, 190, 0.08, 'sine', 0.07, 0, 110); noise(a, 0.04, 0.025, 2500); }
      else if (kind === 'take') { const f = 480 * Math.pow(1.122, Math.min(8, (n || 1) - 1)); noise(a, 0.14, 0.05, 1400); tone(a, f, 0.1, 'triangle', 0.05, 0.02); tone(a, f * 1.5, 0.14, 'triangle', 0.04, 0.09); }
      else if (kind === 'lost') { noise(a, 0.1, 0.03, 800); tone(a, 300, 0.2, 'sawtooth', 0.025, 0, 150); }
      else if (kind === 'crown') { [523, 659, 784, 1047].forEach(function (f, i) { tone(a, f, 0.14, 'triangle', 0.05, i * 0.07); }); }
      else if (kind === 'miss') { tone(a, 200, 0.14, 'square', 0.022, 0, 140); }
      else if (kind === 'solve') { [659, 784, 988, 1319].forEach(function (f, i) { tone(a, f, 0.2, 'triangle', 0.055, i * 0.09); }); }
      else if (kind === 'fail') { [392, 330, 262].forEach(function (f, i) { tone(a, f, 0.22, 'sine', 0.045, i * 0.12); }); }
      else if (kind === 'win') { if (Core.Sound) Core.Sound.play('win'); }
    }
    return { on: on, play: play };
  })();
    // Logo: jogurtikaas (täpiline rant) ja läbikriipsutatud suhkrukuubik. Pealkiri jaotub viimasest tühikust: "Suhkruvaba" ja "kabe" (malelaua riba all).
  const LOGO = '<svg class="kb-logo" viewBox="0 0 36 36" aria-hidden="true" focusable="false"><circle cx="18" cy="18" r="17" fill="var(--kb-pri)"/><circle cx="18" cy="18" r="14" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.6" stroke-dasharray="1.4 2.9" stroke-linecap="round"/><path d="M18 9.6l7.4 4.2v8.4L18 26.4l-7.4-4.2v-8.4z" fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><path d="M10.6 13.8L18 18l7.4-4.2M18 18v8.4" fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><path d="M18 9.6l7.4 4.2L18 18l-7.4-4.2z" fill="#fff"/><path d="M9 27L27 9" stroke="var(--kb-pri)" stroke-width="5" stroke-linecap="round"/><path d="M9 27L27 9" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>';
  // Pealkiri: ülemine rida täpselt sama lai kui KABE. KABE on joonistatud ise, B augud on suhkrukuubikud.
  const KABE = '<defs><filter id="kb-sg" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.3"/></filter></defs><g transform="translate(5.4 0) skewX(-7)"><path d="M1.2 14.2H9.7V23L17 14.2H25.8L15 28.5L25.8 42.8H17L9.7 34V42.8H1.2ZM33.5 42.8L42.3 14.2H49.3L58.099999999999994 42.8H49.599999999999994L48.3 38H43.3L42.0 42.8ZM45.8 23.30L49.18 25.25V29.15L45.8 31.10L42.42 29.15V25.25ZM65.9 14.2H83.7L90.5 18.5V26L86.7 28.5L90.5 31V38.5L83.7 42.8H65.9ZM78.9 16.10L84.01 19.05V24.95L78.9 27.90L73.79 24.95V19.05ZM78.9 29.10L84.01 32.05V37.95L78.9 40.90L73.79 37.95V32.05ZM98.2 14.2H122.8V21.5H106.7V25H119V32H106.7V35.5H122.8V42.8H98.2Z" fill="var(--kb-pri)" fill-rule="evenodd" stroke="var(--kb-pri)" stroke-width="2.4" stroke-linejoin="round" filter="url(#kb-sg)"/><path d="M78.9 22.0L73.79 19.05M78.9 22.0L84.01 19.05M78.9 22.0V27.90M78.9 35.0L73.79 32.05M78.9 35.0L84.01 32.05M78.9 35.0V40.90M45.8 27.2L42.42 25.25M45.8 27.2L49.18 25.25M45.8 27.2V31.10" fill="none" stroke="var(--kb-pri)" stroke-width="1.1" stroke-linecap="round"/></g>';
  function titleHtml(t) {
    const k = String(t).lastIndexOf(' '), a = k < 0 ? '' : t.slice(0, k), b = k < 0 ? t : t.slice(k + 1), esc = Core.escapeHtml;
    return '<svg class="kb-wm" viewBox="0 0 124 46" role="img" aria-label="' + esc(t) + '">' +
      (a ? '<text class="kb-wm__a" x="1" y="9" textLength="122" lengthAdjust="spacing">' + esc(a.toUpperCase()) + '</text>' : '') +
      (b.toUpperCase() === 'KABE' ? KABE : '<text class="kb-wm__b" x="0" y="' + (a ? 43 : 36) + '" textLength="117" lengthAdjust="spacing" transform="translate(5.2 0) skewX(-7)">' + esc(b.toUpperCase()) + '</text>') + '</svg>';
  }
const LEVELS = [['kerge', 'Kerge'], ['tavaline', 'Keskmine'], ['raske', 'Raske']];
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  const ease = function (u) { return u < 0.5 ? 2 * u * u : 1 - Math.pow(2 - 2 * u, 2) / 2; };

  // ---- kaamera: tasandi z punkt (x, y) -> pilt. Ühik on laua laius, pildiühik on lauapildi laius. ----
  function camera(thDeg, yaw, pitch) {
    const t = thDeg * Math.PI / 180 + pitch, s = Math.sin(t), c = Math.cos(t), sy = Math.sin(yaw), cy = Math.cos(yaw);
    return {
      at: function (x, y, z) {
        const X = x * cy - y * sy, Y = x * sy + y * cy, d = K + Y * s - z * c;
        return { x: FL * X / d, y: -FL * (Y * c + z * s) / d, k: FL / d, d: d };
      },
      plane: function (z) { // 3x3 maatriks: [x y 1] -> homogeenne pildipunkt
        return [FL * cy, -FL * sy, 0, -FL * sy * c, -FL * cy * c, -FL * z * s, sy * s, cy * s, K - z * c];
      }
    };
  }
  function inv(m) {
    const a = m[0], b = m[1], c = m[2], d = m[3], e = m[4], f = m[5], g = m[6], h = m[7], i = m[8];
    const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b * B + c * C;
    return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map(function (v) { return v / D; });
  }
  function mul(p, q) {
    const o = [];
    for (let r = 0; r < 3; r += 1) for (let c = 0; c < 3; c += 1) o.push(p[r * 3] * q[c] + p[r * 3 + 1] * q[c + 3] + p[r * 3 + 2] * q[c + 6]);
    return o;
  }
  // Tasandi uus vaade vanast pildist (w = pildi laius pikslites, nullpunkt pildi keskel).
  function warp(base, cam, z, w) {
    const h = mul(cam.plane(z), inv(base.plane(z))), n = h[8], m = h.map(function (v) { return v / n; });
    return 'matrix3d(' + [m[0], m[3], 0, m[6] / w, m[1], m[4], 0, m[7] / w, 0, 0, 1, 0, m[2] * w, m[5] * w, 0, 1].map(function (v) { return v.toFixed(7); }).join(',') + ')';
  }

  // ---- nupupildid: topsi vööt ja kaas saavad kliendi värvi ----
  function tintPieces(kind, color, done) {
    const im = new Image();
    im.onload = function () {
      const s = im.naturalHeight, cv = document.createElement('canvas'), t = document.createElement('canvas');
      cv.width = s * 4; cv.height = s; t.width = t.height = s;
      const g = cv.getContext('2d'), q = t.getContext('2d');
      g.drawImage(im, 0, 0);
      for (let i = 0; i < 2; i += 1) {
        q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, s, s);
        q.drawImage(im, (4 + i) * s, 0, s, s, 0, 0, s, s);
        q.globalCompositeOperation = 'source-in'; q.fillStyle = color; q.fillRect(0, 0, s, s);
        g.save(); g.beginPath(); g.rect(i * s, 0, s, s); g.clip();
        g.globalCompositeOperation = 'multiply'; g.drawImage(t, i * s, 0); g.restore();
      }
      cv.toBlob(function (b) { done(b ? URL.createObjectURL(b) : im.src); });
    };
    im.onerror = function () { done(''); };
    im.src = ART + 'kabenupud-' + kind + '.webp';
  }

  function mount(target, options) {
    const host = Core.resolveContainer(target);
    if (!host) return null;
    const opts = options || {}, calm = Core.prefersReducedMotion(), code = opts.codePrefix || 'KABE';
    const small = window.innerWidth < 620;
    let n = opts.boardSize === 6 || opts.boardSize === 8 ? opts.boardSize : 8;
    if (small && !opts.keepSize) n = 6;
    if (opts.puzzle) n = 6;
    let mode = opts.opponent === '2p' ? '2p' : 'ai', level = opts.level || 'kerge';
    let idleT = 0, chain = 0, lastCaps = 0, kbd = false, pzStars = [], pzHint = 0, pzUndo = 0, pzRetry = 0, dotsHtml = '', tipT = 0, tipsDone = {}, hov = null, hovKind = '', puz = opts.puzzle ? PUZZLES[0] : null, pzIdx = 0, pzScore = 0, pzCaps = 0, pzSec = 0, pzTries = 0, used = 0, hints, claimAt = 0, tipSeen = false, b, turn, legal, sel, step, chosen, winner, reason, score, caps, lost, kings, count, quiet, past, sec, hint, last, busy, must;
    let pieces = [], nextId = 1, kind = 'd', W = 0, dead = false, run = 0, raf = 0, urls = {}, drag = null, ready = false;
    let cam = camera(40, 0, 0), base = cam, yaw = 0, pitch = 0, toYaw = 0, toPitch = 0, tweens = [], bits = [], timers = [], clock = 0, skipTap = false;

    host.innerHTML =
      '<div class="kb-root">' +
        '<header class="kb-head"><h3 class="kb-title">' + LOGO + '<span class="kb-title__t">' + titleHtml(opts.title || 'Suhkruvaba kabe') + '</span></h3><div class="kb-stat"><span class="kb-dots" data-kb-dots hidden aria-hidden="true"></span><span><strong data-kb-score>0</strong> pt</span><span data-kb-time>0:00</span></div></header>' +
        '<div class="kb-vs"><span class="kb-team" data-kb-a><i class="kb-pic"></i><b></b></span><p class="kb-say" data-kb-say aria-live="polite"></p><span class="kb-team kb-team--b" data-kb-b><b></b><i class="kb-pic"></i></span></div>' +
        '<div class="kb-stage" data-kb-stage><p class="kb-tip" data-kb-tip role="status" hidden></p><p class="kb-load" data-kb-load>Katan lauda...</p><div class="kb-world" data-kb-world>' +
          '<i class="kb-cloth"></i><i class="kb-prop kb-prop--a"></i><i class="kb-prop kb-prop--b"></i><i class="kb-board"></i>' +
          '<svg class="kb-marks" data-kb-marks aria-hidden="true"></svg><div class="kb-shadows" data-kb-shadows></div><div class="kb-pieces" data-kb-pieces></div>' +
        '</div></div>' +
        '<div class="kb-bar"><button type="button" class="kb-main" data-kb-menu>Uus mäng</button><span class="kb-tools">' +
          '<button type="button" class="kb-btn" data-kb-undo aria-label="Võta käik tagasi" title="Võta käik tagasi">' + ICON.undo + '</button>' +
          '<button type="button" class="kb-btn kb-btn--hint" data-kb-hint aria-label="Näita käiku" title="Näita käiku">' + ICON.hint + '<b class="kb-badge" data-kb-hints></b></button>' +
          '<button type="button" class="kb-btn" data-kb-sound aria-label="Heli" title="Heli">' + ICON.sound(!Core.Sound || Core.Sound.isEnabled()) + '</button></span></div>' +
        '<div class="kb-over" data-kb-over hidden></div>' +
      '</div>';
    const root = host.firstElementChild, q = function (s) { return root.querySelector(s); };
    const stage = q('[data-kb-stage]'), world = q('[data-kb-world]'), marks = q('[data-kb-marks]'), layer = q('[data-kb-pieces]'), shades = q('[data-kb-shadows]'), over = q('[data-kb-over]');
    const tipEl = q('[data-kb-tip]'), cloth = q('.kb-cloth'), boardEl = q('.kb-board'), propA = q('.kb-prop--a'), propB = q('.kb-prop--b');

    // ---- ruut <-> ruum ----
    const X = function (i) { return (i % n + 0.5) / n - 0.5; }, Y = function (i) { return 0.5 - (Math.floor(i / n) + 0.5) / n; };
    const px = function (p) { return { x: p.x * W, y: p.y * W }; };

    function layout() {
      const w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      const next = w < h * 0.98 ? 'm' : 'd', t = CAM[next].th * Math.PI / 180, e = 0.5 + RIM, s = Math.sin(t), c = Math.cos(t);
      const half = FL * e / (K - e * s), low = FL * (e * c + THICK * 1.1) / (K - e * s), top = FL * e * c / (K + e * s) + 0.045;
      W = Math.min(w / (2 * half + 0.01) * (next === 'm' ? 1.1 : 1), h / (low + top + 0.02), 1180); // telefonis ulatub puidust raam veidi üle serva, ruudud on 10% suuremad
      kind = next;
      base = camera(CAM[kind].th, 0, 0);
      world.style.transform = 'translate(' + (w / 2).toFixed(1) + 'px,' + (h / 2 + (top - low) * W / 2).toFixed(1) + 'px)';
      const put = function (el, pw, ph) { el.style.width = pw + 'px'; el.style.height = ph + 'px'; el.style.left = -pw / 2 + 'px'; el.style.top = -ph / 2 + 'px'; };
      put(boardEl, W, W * CAM[kind].h); put(cloth, W * 3, W * 3 * 1500 / 1680);
      boardEl.style.backgroundImage = 'url(' + ART + 'kabelaud' + n + '-' + kind + '.webp)';
      const mask = 'url(' + ART + 'kabelina-' + kind + '.webp)'; cloth.style.webkitMaskImage = mask; cloth.style.maskImage = mask;
      const tall = h > W * 1.08;
      propA.hidden = !opts.props || (tall ? h < W * 1.4 : w < W * 1.12); propB.hidden = propA.hidden; // marjad ja suhkrukauss tulevad ainult opts.props korral
      propA.at = tall ? [-0.30, -0.93] : [-0.94, -0.16]; propB.at = tall ? [0.36, 0.98] : [0.93, 0.28];
      root.classList.toggle('is-tall', tall);
      paintArt(); draw();
    }
    function paintArt() {
      const k = kind;
      const use = function (u) { if (dead) return; q('[data-kb-load]').hidden = true; root.style.setProperty('--kb-art', 'url("' + u + '")'); if (!ready) { ready = true; enter(); } };
      if (urls[k]) { use(urls[k]); return; }
      const color = opts.color || getComputedStyle(root).getPropertyValue('--qg-bg').trim() || '#1d46ad';
      tintPieces(k, color, function (u) { if (dead) { URL.revokeObjectURL(u); return; } urls[k] = u; if (k === kind) use(u); });
    }

    function draw() {
      if (!W) return;
      cam = camera(CAM[kind].th, yaw, pitch);
      boardEl.style.transform = warp(base, cam, 0, W);
      cloth.style.transform = warp(base, cam, -THICK, W);
      [propA, propB].forEach(function (el) {
        if (el.hidden) return;
        const p = cam.at(el.at[0], el.at[1], -THICK + 0.03), s = p.k * W * 0.60;
        el.style.width = el.style.height = s + 'px';
        el.style.transform = 'translate(' + (p.x * W - s / 2).toFixed(1) + 'px,' + (p.y * W - s / 2).toFixed(1) + 'px)';
      });
      for (let i = 0; i < pieces.length; i += 1) place(pieces[i]);
      drawMarks();
    }
    function place(o) {
      const u = 1 / n, p = cam.at(o.x, o.y, (o.z + LIFT) * u), s = p.k * W * u * CELL / 100, g = cam.at(o.x + 0.10 * u + o.z * 0.10 * u, o.y - 0.02 * u, 0), gs = g.k * W * u / 100, f = 1 - Math.min(0.75, o.z * 0.30);
      o.el.style.transform = 'translate(' + (p.x * W).toFixed(2) + 'px,' + (p.y * W).toFixed(2) + 'px) scale(' + (s * (o.sx || 1)).toFixed(4) + ',' + (s * (o.sy || 1)).toFixed(4) + ')' + (o.rot ? ' rotate(' + o.rot.toFixed(1) + 'deg)' : '');
      o.el.style.opacity = o.a;
      const zi = 400 - Math.round(p.d * 120) + (o.z > 0.4 ? 200 : 0);
      if (o.zi !== zi) { o.zi = zi; o.el.style.zIndex = zi; }
      o.sh.style.transform = 'translate(' + (g.x * W).toFixed(2) + 'px,' + (g.y * W).toFixed(2) + 'px) scale(' + (gs * (1 + o.z * 0.18)).toFixed(4) + ')';
      o.sh.style.opacity = (f * o.a).toFixed(2);
    }

    // ---- märgid laual: hulknurgad sama kaameraga ----
    function quad(i, m) {
      const u = 0.5 / n * m, x = X(i), y = Y(i);
      return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(function (d) { const p = px(cam.at(x + d[0] * u, y + d[1] * u, 0)); return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ');
    }
    function disc(i, r) {
      const o = [], x = X(i), y = Y(i);
      for (let a = 0; a < 20; a += 1) { const p = px(cam.at(x + Math.cos(a * 0.314159) * r / n, y + Math.sin(a * 0.314159) * r / n, 0)); o.push(p.x.toFixed(1) + ',' + p.y.toFixed(1)); }
      return o.join(' ');
    }
    function drawMarks() {
      const h = [], poly = function (c, p) { h.push('<polygon class="' + c + '" points="' + p + '"/>'); };
      if (last) last.forEach(function (i) { poly('kb-m-last', quad(i, 0.96)); });
      if (human() && !busy && !winner) {
        if (sel == null) movable().forEach(function (i) { poly(must ? 'kb-m-must' : 'kb-m-can', quad(i, 0.90)); });
        else { poly('kb-m-sel', quad(sel, 0.94)); goals().forEach(function (i) { poly('kb-m-goal', disc(i, 0.20)); poly('kb-m-ring', disc(i, 0.36)); });
          if (kbd) goals().forEach(function (i, k) { const c = px(cam.at(X(i), Y(i), 0)); h.push('<text class="kb-m-num" x="' + c.x.toFixed(1) + '" y="' + c.y.toFixed(1) + '" style="font-size:' + (W / n * 0.36).toFixed(1) + 'px">' + (k + 1) + '</text>'); }); }
        if (hov != null) {
          if (hovKind === 'goal') {
            poly('kb-m-hover', quad(hov, 0.98));
            chosen.filter(function (m) { return m.path[step + 1] === hov; }).forEach(function (m) { m.caps.forEach(function (c) { poly('kb-m-take', quad(c, 0.80)); }); });
          } else poly('kb-m-hover', quad(hov, 0.98));
        }
        if (hint) { poly('kb-m-hint', quad(hint.path[0], 0.94)); poly('kb-m-hint', quad(hint.path[1], 0.94)); }
      }
      marks.innerHTML = h.join('');
    }

    // ---- liikumine: üks silmus, mis jookseb ainult vajadusel ----
    function kick() { if (!raf && !dead) raf = requestAnimationFrame(tick); }
    function tween(ms, fn, done, wait) {
      if (calm) ms = Math.min(ms, 1);
      const t = { at: performance.now() + (calm ? 0 : wait || 0), ms: ms, fn: fn, done: done };
      tweens.push(t); kick(); return t;
    }
    function tick(now) {
      raf = 0;
      if (dead) return;
      const list = tweens; tweens = [];
      const ended = [];
      list.forEach(function (t) {
        const u = clamp((now - t.at) / t.ms, 0, 1);
        if (now >= t.at) t.fn(u);
        if (u < 1) tweens.push(t); else if (t.done) ended.push(t.done);
      });
      const dy = toYaw - yaw, dp = toPitch - pitch, moving = Math.abs(dy) + Math.abs(dp) > 0.0006;
      if (moving) { yaw += dy * 0.09; pitch += dp * 0.09; }
      if (moving) draw(); else pieces.forEach(function (o) { if (o.live) place(o); });
      bits = bits.filter(function (s) {
        s.vz -= 0.011; s.x += s.vx; s.y += s.vy; s.z += s.vz; s.life -= 1;
        if (s.z < 0) { s.z = 0; s.vz *= -0.35; s.vx *= 0.6; s.vy *= 0.6; }
        if (s.life <= 0) { s.el.remove(); return false; }
        const p = cam.at(s.x, s.y, s.z / n);
        s.el.style.transform = 'translate(' + (p.x * W).toFixed(1) + 'px,' + (p.y * W).toFixed(1) + 'px) scale(' + (p.k * W / n * s.r / 10).toFixed(3) + ')'; s.el.style.opacity = Math.min(1, s.life / 12);
        return true;
      });
      ended.forEach(function (f) { f(); });
      if (tweens.length || bits.length || moving) kick();
    }
    function later(fn, ms) { const r = run; timers.push(setTimeout(function () { if (!dead && r === run) fn(); }, ms)); }

    // ---- nupud ----
    function make(i) {
      const v = b[i], el = document.createElement('button'), sh = document.createElement('i');
      el.type = 'button'; el.innerHTML = '<i></i>'; el.tabIndex = -1; sh.className = 'kb-shade';
      const o = { id: nextId, i: i, v: v, x: X(i), y: Y(i), z: 0, a: 1, rot: 0, el: el, sh: sh }; nextId += 1;
      el.addEventListener('click', function (ev) { if (ev.detail === 0) tap(o.i); });
      jitter(el, v > 0);
      dress(o); layer.appendChild(el); shades.appendChild(sh); pieces.push(o);
      return o;
    }
    function dress(o) {
      o.el.className = 'kb-piece is-' + (o.v > 0 ? 'cup' : 'cube') + (Math.abs(o.v) === 2 ? ' is-king' : '');
      o.el.setAttribute('aria-label', (o.v > 0 ? 'Jogurtitops' : 'Suhkrutükk') + (Math.abs(o.v) === 2 ? ', tamm' : '') + ', ' + 'abcdefgh'[o.i % n] + (n - Math.floor(o.i / n)));
    }
    const find = function (i) { return pieces.find(function (o) { return o.i === i; }); };
    function drop(o) { o.el.remove(); o.sh.remove(); pieces = pieces.filter(function (x) { return x !== o; }); }
    function rebuild() { pieces.slice().forEach(drop); b.forEach(function (v, i) { if (v) make(i); }); draw(); }

    function enter() {
      if (calm) { draw(); return; }
      const r = run; busy = true;
      yaw = pitch = toYaw = toPitch = 0;
      pieces.forEach(function (o) {
        const row = Math.floor(o.i / n), order = (o.v > 0 ? n - 1 - row : row) * 2 + (o.i % n) / n * 2;
        o.z = 2.6; o.a = 0; o.live = true;
        tween(430, function (u) { const f = u < 0.72 ? 1 - Math.pow(u / 0.72, 2) : Math.sin((u - 0.72) / 0.28 * Math.PI) * 0.07; o.z = 2.6 * f; o.a = Math.min(1, u * 4); o.sy = u > 0.70 && u < 0.86 ? 0.93 : 1; }, function () { o.live = false; o.sy = 1; place(o); }, 160 + order * 62);
      });
      draw(); later(function () { if (r === run) { busy = false; draw(); } }, 1150);
    }

    // ---- mängu kulg ----
    const human = function () { return mode === '2p' || turn > 0; };
    const movable = function () { return Array.from(new Set(legal.map(function (m) { return m.path[0]; }))); };
    const goals = function () { return Array.from(new Set(chosen.map(function (m) { return m.path[step + 1]; }))); };
    function left(side) { return b.filter(function (v) { return v * side > 0; }).length; }
    // Jooksev õpetus: iga nõuanne tuleb ainult üks kord, täpselt siis kui seda vaja on, ja kaob ise.
    function tip(key, text, ms) {
      if (tipsDone[key] || dead) return;
      tipsDone[key] = true; clearTimeout(tipT);
      tipEl.textContent = text; tipEl.hidden = false;
      tipT = setTimeout(function () { tipEl.hidden = true; }, ms || 4800);
    }
    function armIdle() {
      clearTimeout(idleT); root.classList.remove('is-nudge');
      if (dead || winner || busy || !human() || !over.hidden) return;
      idleT = setTimeout(function () {
        if (dead || winner || busy || !human() || !over.hidden) return;
        root.classList.add('is-nudge');
        tip('idle', hints > 0 ? 'Ei tea, kuhu käia? Vajuta lambinuppu.' : 'Vali helendav nupp ja siis ruut.');
      }, 8000);
    }
    function untip() { clearTimeout(tipT); tipEl.hidden = true; }
    const vib = function (p) { if (calm || !SND.on() || !navigator.vibrate) return; try { navigator.vibrate(p); } catch (_) {} };
    const pzReset = function () { pzHint = pzUndo = pzRetry = 0; };
    // Iga nupp seisab veidi omamoodi: väike kalle, nihe ja suuruse vahe. Ei ole päris ruudu keskel ega täpselt ühesugune.
    function jitter(el, cup) {
      const r = function (k) { return (Math.random() * 2 - 1) * k; };
      el.style.setProperty('--jr', r(cup ? 3 : 9).toFixed(1) + 'deg');
      el.style.setProperty('--jx', r(6).toFixed(1) + '%');
      el.style.setProperty('--jy', r(4.5).toFixed(1) + '%');
      el.style.setProperty('--js', (1 + r(0.05)).toFixed(3));
    }
    function say(t, k) { const e = q('[data-kb-say]'); e.textContent = t; e.className = 'kb-say' + (k ? ' is-' + k : ''); }
    function hud() {
      q('[data-kb-score]').textContent = score;
      [['a', 1], ['b', -1]].forEach(function (x) {
        const e = q('[data-kb-' + x[0] + ']'), c = String(left(x[1])), t = e.querySelector('b');
        if (t.textContent !== c) { t.textContent = c; if (t.animate && !calm) t.animate([{ transform: 'scale(1.5)' }, { transform: 'none' }], 260); }
        e.classList.toggle('is-turn', !winner && turn === x[1]);
      });
      q('[data-kb-undo]').disabled = !past.length || busy || Boolean(winner);
      q('[data-kb-hint]').disabled = busy || Boolean(winner) || !human() || hints <= 0;
      q('[data-kb-hints]').textContent = hints; q('[data-kb-hint]').title = hints ? 'Näita käiku (' + hints + ' jäänud, -' + HINT_COST + ' pt)' : 'Vihjed said otsa';
      if (puz) { const d = '<em>Pusle ' + (pzIdx + 1) + '/' + PUZZLES.length + '</em>' + PUZZLES.map(function (_, k) { return '<i class="' + (pzStars[k] ? 'is-done' : k === pzIdx ? 'is-now' : '') + '"></i>'; }).join(''); if (d !== dotsHtml) { dotsHtml = d; q('[data-kb-dots]').innerHTML = d; } }
      q('[data-kb-dots]').hidden = !puz;
      root.classList.toggle('is-first', !count && !winner && human() && !busy && sel == null);
      const on = human() && !busy && !winner ? movable() : [];
      pieces.forEach(function (o) { const c = on.indexOf(o.i) >= 0; o.el.classList.toggle('can', c); o.el.tabIndex = c ? 0 : -1; o.el.classList.toggle('is-up', o.i === sel); });
    }
    function prompt() {
      armIdle();
      if (human() && must && !busy && !winner) tip('must', 'Võtmine on kohustuslik. Vali helendav nupp, mis saab võtta.');
      if (puz) {
        const need = Math.max(0, puz.need - caps);
        say(turn > 0 ? (must ? 'Pead võtma. ' : '') + 'Võta veel ' + need + (need === 1 ? ' suhkrutükk' : ' suhkrutükki') + ', käike ' + (puz.max - used) : pickOne(lastCaps ? GRUMBLE : THINK), turn > 0 && must ? 'must' : '');
        return;
      }
      if (mode === '2p') say((turn > 0 ? 'Jogurti kord' : 'Suhkru kord') + (must ? ', pead võtma' : ''), must ? 'must' : '');
      else if (turn > 0) say(must ? 'Pead võtma' : !count && !tipSeen ? 'Vali nupp, siis ruut' : lastCaps ? 'Suhkur võttis nupu. Sinu kord' : 'Sinu kord', must ? 'must' : '');
      else say(pickOne(lastCaps ? GRUMBLE : THINK));
    }
    function emitScore(d) { Core.emit(host, 'scorechange', { module: 'checkers-game', score: score, delta: d || 0, captures: caps, kings: kings }, opts.onScoreChange); }
    function result() {
      const left1 = left(1);
      return { module: 'checkers-game', side: 'coffee', winner: winner, endReason: reason, score: score, boardSize: n, opponent: mode, level: level, captures: caps, opponentCaptures: lost, kings: kings, moves: count, coffeeLeft: left1, candyLeft: left(-1), elapsedSec: sec, puzzle: Boolean(puz), tries: pzTries, stars: starsSum(), rewardCode: code + (winner === 'coffee' ? '25' : winner === 'draw' ? '15' : '10') };
    }
    function snap() { return { b: b.slice(), score: score, caps: caps, lost: lost, kings: kings, quiet: quiet, last: last, turn: turn, count: count, used: used }; }

    function start(quietStart) {
      run += 1; timers.forEach(clearTimeout); timers = []; tweens = []; bits.forEach(function (s) { s.el.remove(); }); bits = [];
      clearInterval(clock); hov = null; hovKind = ''; // vana hiirepealne ruut ei kuulu uuele lauale
      if (puz) n = 6;
      hints = puz ? 1 : HINTS; used = 0; b = puz ? puz.board.slice() : E.initial(n); turn = 1; sel = null; hint = null; last = null; winner = null; reason = ''; score = caps = lost = kings = count = quiet = sec = 0; past = []; busy = false; chosen = []; step = 0; drag = null;
      legal = E.moves(b, n, turn); must = false;
      over.hidden = true; root.classList.remove('is-over');
      q('[data-kb-time]').textContent = '0:00';
      clock = setInterval(function () { if (winner || document.hidden || !count) return; sec += 1; q('[data-kb-time]').textContent = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); }, 1000);
      untip();
      if (puz) score = pzScore;
      if (puz && !pzIdx) later(function () { tip('puz', 'Võta suhkur ettenähtud käikudega. Pärast iga käiku vastab suhkur.', 5600); }, calm ? 80 : 1300);
      layout(); rebuild(); hud(); prompt();
      if (ready && !quietStart) enter();
      emitScore(0);
    }

    function pick(i) {
      const mine = legal.filter(function (m) { return m.path[0] === i; });
      if (!mine.length) return false;
      const old = sel != null && find(sel);
      if (old && sel !== i) rise(old, 0);
      sel = i; chosen = mine; step = 0; hint = null;
      tipSeen = true; rise(find(i), 0.30); SND.play('pick'); vib(6); if (kbd) tip('keys', 'Vali sihtruut numbriga 1, 2... Esc tühistab.'); hud(); draw();
      return true;
    }
    function rise(o, z) { const a = o.z; o.live = true; tween(130, function (u) { o.z = a + (z - a) * ease(u); }, function () { o.live = false; place(o); }); }
    function unpick() { if (sel == null || step) return; const o = find(sel); sel = null; chosen = []; if (o) rise(o, 0); hud(); draw(); }

    function tap(i) {
      if (busy || winner || !human()) return;
      if (sel != null && goals().indexOf(i) >= 0) { advance(i); return; }
      if (step) { say('Võta edasi', 'must'); return; }
      if (i === sel) { unpick(); return; }
      if (b[i] * turn > 0) {
        if (pick(i)) return;
        const o = find(i); SND.play('miss'); vib(40);
        say(must ? 'Pead võtma. Vaata märgitud nuppe' : 'See nupp ei saa praegu käia', 'must'); if (!must) tip('blocked', 'Tavaline nupp käib ainult edasi diagonaalis tühja ruutu. Vali helendav nupp.');
        o.live = true; tween(260, function (u) { o.rot = Math.sin(u * 18) * 6 * (1 - u); }, function () { o.rot = 0; o.live = false; place(o); });
        return;
      }
      unpick();
    }

    // Mängija käib sammu kaupa, arvuti kogu käigu.
    function advance(to, free) {
      const full = chosen.filter(function (m) { return m.path[step + 1] === to; });
      if (!step) past.push(snap());
      chosen = full;
      const m = full[0];
      busy = true; hud(); drawMarks();
      hop(m, step, function () {
        step += 1;
        const on = full.filter(function (x) { return x.path.length > step + 1; });
        if (on.length) { chosen = on; sel = to; busy = false; find(to).z = 0.30; say('Võta edasi', 'must'); tip('jump', 'Sama nupp võtab veel ühe. Vali helendav ruut.'); hud(); draw(); }
        else finish(m);
      }, free);
    }
    function playWhole(m) {
      busy = true; let k = 0;
      (function next() { hop(m, k, function () { k += 1; if (k < m.path.length - 1) later(next, 90); else finish(m); }); })();
    }

    function hop(m, k, done, free) {
      const from = m.path[k], to = m.path[k + 1], o = find(from), x0 = o.x, y0 = o.y, z0 = o.z, x1 = X(to), y1 = Y(to);
      const victim = m.caps.length ? between(from, to, m.caps) : null, far = Math.hypot(x1 - x0, y1 - y0) * n;
      const high = free ? 0 : victim != null ? 1.25 : 0.34, ms = free ? 120 : victim != null ? 300 + far * 45 : 190 + far * 42;
      let hit = false;
      o.i = to; o.live = true;
      tween(ms, function (u) {
        const e = victim != null ? u : ease(u);
        o.x = x0 + (x1 - x0) * e; o.y = y0 + (y1 - y0) * e; o.z = z0 * (1 - u) + high * 4 * u * (1 - u);
        o.rot = victim != null && !free ? Math.sin(u * Math.PI) * (x1 > x0 ? 9 : -9) : 0;
        if (victim != null && !hit && u > 0.5) { hit = true; take(victim, o.v > 0); }
      }, function () {
        o.x = x1; o.y = y1; o.z = 0; o.rot = 0;
        if (victim != null && !hit) take(victim, o.v > 0);
        b[to] = b[from]; b[from] = 0;
        SND.play('land'); vib(8);
        const row = Math.floor(to / n), up = Math.abs(o.v) === 1 && row === (o.v > 0 ? 0 : n - 1);
        if (up) crown(o, to);
        tween(150, function (u) { const s = Math.sin(u * Math.PI); o.sy = 1 - 0.10 * s; o.sx = 1 + 0.05 * s; }, function () { o.sx = o.sy = 1; o.live = false; place(o); done(); });
      });
    }
    function between(from, to, list) {
      const r0 = Math.floor(from / n), c0 = from % n, r1 = Math.floor(to / n), c1 = to % n, dr = Math.sign(r1 - r0), dc = Math.sign(c1 - c0);
      for (let r = r0 + dr, c = c0 + dc; r !== r1; r += dr, c += dc) if (list.indexOf(r * n + c) >= 0) return r * n + c;
      return null;
    }
    function crown(o, i) {
      b[i] = o.v > 0 ? 2 : -2; o.v = b[i]; dress(o);
      if (o.v > 0) { kings += 1; add(180, o); }
      tip('king', 'Tamm liigub ükskõik kui kaugele, edasi ja tagasi.');
      SND.play('crown'); vib([20, 40, 20]); burst(o, o.v > 0 ? 'berry' : 'sugar', 14);
      const z = 0.8; tween(340, function (u) { o.z = z * Math.sin(u * Math.PI); }, null);
    }
    // Suhkur pudeneb teradeks, tops lendab laualt ära. Ruut jääb käigu lõpuni kinni, nagu reegel ütleb.
    function take(i, byCup) {
      const o = find(i);
      if (!o) return;
      o.i = -1; o.live = true; o.el.disabled = true;
      if (byCup) { caps += 1; add(140, o); claim(o); } else lost += 1;
      if (byCup) { chain += 1; SND.play('take', chain); vib(16); } else { SND.play('lost'); vib(30); }
      if (o.v < 0) {
        burst(o, 'sugar', calm ? 0 : 40);
        tween(170, function (u) { const f = 1 - 0.55 * u; o.sx = o.sy = f; o.a = 1 - u * u * u; }, function () { drop(o); });
      } else {
        const s = o.x >= 0 ? 1 : -1, x = o.x, y = o.y;
        tween(560, function (u) { o.x = x + s * 0.55 * u; o.y = y - 0.10 * u; o.z = 3.2 * u * (1.35 - u); o.rot = s * 260 * u; o.a = 1 - Math.pow(u, 4); }, function () { drop(o); });
      }
      hud();
    }
    function claim(o) {
      if (calm) return;
      const list = Array.isArray(opts.claims) && opts.claims.length ? opts.claims : CLAIMS, p = px(cam.at(o.x, o.y, 1.5 / n)), e = document.createElement('span'), lim = stage.clientWidth / 2 - 96;
      e.className = 'kb-claim'; e.textContent = list[claimAt % list.length]; claimAt += 1;
      e.style.left = clamp(p.x, -lim, lim) + 'px'; e.style.top = (p.y - 40) + 'px'; world.appendChild(e); setTimeout(function () { e.remove(); }, 1700);
    }
    function burst(o, type, num) {
      if (calm) return;
      for (let k = 0; k < num; k += 1) {
        const big = type === 'sugar', e = document.createElement('i'), a = Math.random() * 6.283, v = (big ? 0.016 + Math.random() * 0.05 : 0.012 + Math.random() * 0.035) / n;
        e.className = 'kb-bit is-' + type + (k % 3); layer.appendChild(e);
        bits.push({ el: e, x: o.x, y: o.y, z: 0.35 + Math.random() * 0.3, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: (big ? 0.07 : 0.05) + Math.random() * 0.10, r: big ? 0.11 + Math.random() * 0.17 : 0.07 + Math.random() * 0.09, life: (big ? 46 : 34) + Math.random() * 26 });
      }
      kick();
    }
    function add(d, o) {
      score += d; emitScore(d); q('[data-kb-score]').textContent = score;
      if (!o || calm) return;
      const p = px(cam.at(o.x, o.y, 0.9 / n)), e = document.createElement('span');
      e.className = 'kb-pts'; e.textContent = '+' + d; e.style.left = p.x + 'px'; e.style.top = p.y + 'px'; world.appendChild(e); setTimeout(function () { e.remove(); }, 900);
    }

    function finish(m) {
      m.caps.forEach(function (i) { b[i] = 0; });
      count += 1; chain = 0; lastCaps = m.caps.length; quiet = m.caps.length || m.crown ? 0 : quiet + 1;
      if (turn > 0 && !m.caps.length) add(5);
      last = [m.path[0], m.path[m.path.length - 1]];
      pieces.forEach(function (o) { if (o.i >= 0) dress(o); });
      sel = null; chosen = []; step = 0; hint = null; turn = -turn;
      if (puz && turn < 0) { used += 1; if (caps >= puz.need) { solved(); return; } if (used >= puz.max) { failed(); return; } }
      legal = E.moves(b, n, turn); must = Boolean(legal.length && legal[0].caps.length);
      if (puz && !legal.length) { if (turn < 0) solved(); else failed(); return; }
      if (!legal.length) { end(turn > 0 ? 'candy' : 'coffee', left(turn) ? 'stalemate' : 'capture-all'); return; }
      if (quiet >= 40) { end('draw', 'draw-40'); return; }
      busy = !human();
      hud(); prompt(); draw();
      Core.emit(host, 'statechange', state(), opts.onStateChange);
      if (busy) later(function () { const x = E.think(b, n, turn, puz ? 'kerge' : level); if (x) playWhole(x); }, calm ? 80 : 420);
    }
    function solved() {
      winner = 'coffee'; reason = 'puzzle'; busy = false; hint = null; sel = null; chosen = [];
      const stars = pzRetry ? 1 : (pzHint || pzUndo) ? 2 : 3, bonus = 100 + stars * 50;
      pzStars[pzIdx] = stars; score += bonus; pzScore = score; pzCaps += caps; pzSec += sec;
      hud(); draw(); emitScore(bonus); SND.play('solve'); vib([20, 30, 20, 30, 60]); rain();
      const last = pzIdx >= PUZZLES.length - 1;
      if (last) { sec = pzSec; caps = pzCaps; say('Kõik pusled lahendatud!'); Core.emit(host, 'complete', result(), opts.onComplete); later(endCard, calm ? 60 : 1100); }
      else { say('Lahendatud!'); later(puzzleCard, calm ? 60 : 1000); }
    }
    function failed() {
      winner = 'fail'; reason = 'puzzle-fail'; busy = false; hint = null; sel = null; chosen = [];
      hud(); draw(); SND.play('fail'); vib([30, 50, 30]); say('Ei õnnestunud');
      later(puzzleCard, calm ? 60 : 800);
    }
    function starsHtml(k) { let h = ''; for (let i = 1; i <= 3; i += 1) h += '<i class="' + (i <= k ? 'is-on' : '') + '"></i>'; return '<p class="kb-stars" role="img" aria-label="' + k + ' tärni 3-st">' + h + '</p>'; }
    function starsSum() { return pzStars.reduce(function (a, v) { return a + (v || 0); }, 0); }
    function puzzleCard() {
      const ok = winner === 'coffee', list = Array.isArray(opts.claims) && opts.claims.length ? opts.claims : CLAIMS;
      root.classList.add('is-over'); over.hidden = false;
      over.innerHTML = '<div class="kb-card" role="dialog" aria-label="Pusle"><div class="kb-card__pic ' + (ok ? '' : 'is-sugar') + '"><i></i><i></i><i></i></div><h3>' + (ok ? 'Pusle ' + (pzIdx + 1) + ' / ' + PUZZLES.length + ' lahendatud' : 'Ei õnnestunud') + '</h3><p class="kb-card__sub">' +
        (ok ? Core.escapeHtml(list[pzIdx % list.length]) : 'Proovi uuesti. Vihje näitab esimest käiku.') + '</p>' + (ok ? starsHtml(pzStars[pzIdx]) + '<p class="kb-card__score">' + score + ' pt</p>' : '') +
        '<div class="kb-card__row">' + (ok ? '<button type="button" class="kb-main" data-kb-pnext>Järgmine pusle</button>' : '<button type="button" class="kb-main" data-kb-pretry>Proovi uuesti</button><button type="button" class="kb-alt" data-kb-menu>Uus mäng</button>') + '</div></div>';
    }
    function end(who, why) {
      winner = who; reason = why; busy = false;
      if (who === 'coffee') score += 500 + left(1) * 40; else if (who === 'draw') score += 200;
      hud(); draw(); emitScore(0);
      say(who === 'coffee' ? 'Suhkur on laualt läinud!' : who === 'draw' ? 'Viik' : 'Seekord jäi suhkur peale');
      SND.play(who === 'candy' && mode === 'ai' ? 'miss' : 'win'); if (who === 'coffee') { rain(); vib([20, 30, 20, 30, 60]); }
      if (!calm && who === 'coffee') { pieces.forEach(function (o, k) { o.live = true; tween(520, function (u) { o.z = 0.9 * Math.abs(Math.sin(u * Math.PI * 2)) * (1 - u * 0.5); }, function () { o.z = 0; o.live = false; place(o); }, k * 70); }); }
      Core.emit(host, 'complete', result(), opts.onComplete);
      later(endCard, calm ? 60 : who === 'coffee' ? 1700 : 1150);
    }

    // ---- aknad ----
    function endCard() {
      const r = result(), m = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
      const t = puz ? ['Kõik pusled lahendatud!', 'Tärne ' + starsSum() + ' / ' + PUZZLES.length * 3] : winner === 'coffee' ? ['Suhkruvaba võitis!', why(r.captures)] : winner === 'draw' ? ['Viik', 'Kumbki ei andnud järele'] : mode === '2p' ? ['Suhkur võitis', 'Revanš?'] : ['Suhkur jäi peale', 'Proovi uuesti, kaotus ei loe'];
      root.classList.add('is-over'); over.hidden = false;
      over.innerHTML = '<div class="kb-card" role="dialog" aria-label="Tulemus"><div class="kb-card__pic ' + (winner === 'candy' ? 'is-sugar' : '') + '"><i></i><i></i><i></i></div><h3>' + t[0] + '</h3><p class="kb-card__sub">' + t[1] + '</p><p class="kb-card__score">' + r.score + ' pt</p><p class="kb-card__sub">' + m + ', ' + r.moves + ' käiku</p><p class="kb-card__code">Sinu kood <strong>' + Core.escapeHtml(r.rewardCode) + '</strong> <button type="button" class="kb-copy" data-kb-copy>Kopeeri</button></p><div class="kb-card__row"><button type="button" class="kb-main" data-kb-continue>Edetabel</button><button type="button" class="kb-alt" data-kb-again>Mängi uuesti</button></div></div>';
    }
    function why(c) { return 'Laualt kadus ' + c + (c === 1 ? ' suhkrutükk' : ' suhkrutükki'); }
    function menu() {
      const seg = function (key, name, list, now) { return '<div class="kb-row"><span>' + name + '</span><div class="kb-seg" role="group" aria-label="' + name + '">' + list.map(function (x) { return '<button type="button" data-set="' + key + '" data-val="' + x[0] + '" aria-pressed="' + (String(x[0]) === String(now)) + '">' + x[1] + '</button>'; }).join('') + '</div></div>'; };
      const set = { mode: puz ? 'puz' : mode, level: level, n: n };
      const paint = function () {
        over.innerHTML = '<div class="kb-card kb-card--menu" role="dialog" aria-label="Uus mäng"><h3>Uus mäng</h3>' + seg('mode', 'Mäng', [['ai', 'Arvuti'], ['2p', 'Sõber'], ['puz', 'Pusled']], set.mode) + (set.mode === 'ai' ? seg('level', 'Raskus', LEVELS, set.level) : '') + (set.mode === 'puz' ? '' : seg('n', 'Laud', [[6, '6 × 6'], [8, '8 × 8']], set.n)) +
          '<div class="kb-card__row"><button type="button" class="kb-main" data-kb-go>Alusta</button><button type="button" class="kb-alt" data-kb-close>Tagasi</button></div></div>';
      };
      paint(); over.hidden = false;
      over.onclick = function (ev) {
        const s = ev.target.closest('[data-set]');
        if (s) { set[s.dataset.set] = s.dataset.set === 'n' ? Number(s.dataset.val) : s.dataset.val; paint(); return; }
        if (ev.target.closest('[data-kb-go]')) { over.onclick = null; if (set.mode === 'puz') { puz = PUZZLES[0]; pzIdx = 0; pzScore = pzCaps = pzSec = pzTries = 0; pzStars = []; pzReset(); mode = 'ai'; n = 6; } else { puz = null; mode = set.mode; level = set.level; n = set.n; } start(); } else if (ev.target.closest('[data-kb-close]') || ev.target === over) { over.onclick = null; over.hidden = true; }
      };
    }

    function undo() {
      if (busy || winner || !past.length) return;
      const s = past.pop(); if (puz) pzUndo += 1;
      run += 1; b = s.b; score = Math.max(0, s.score - 20); caps = s.caps; lost = s.lost; kings = s.kings; quiet = s.quiet; last = s.last; turn = s.turn; count = s.count; used = s.used || 0;
      sel = null; chosen = []; step = 0; hint = null; tweens = []; legal = E.moves(b, n, turn); must = Boolean(legal[0] && legal[0].caps.length);
      rebuild(); hud(); prompt(); emitScore(0);
    }
    function showHint() {
      if (busy || winner || !human()) return;
      if (sel != null && !step) unpick();
      if (step) { say('Võta edasi', 'must'); return; }
      if (puz) { const w = E.solve(b, n, puz.need, puz.max - used, caps); if (!w.length) { say('Siit enam ei lahene. Võta käik tagasi või proovi uuesti', 'must'); return; } hint = w[0]; }
      else hint = E.think(b, n, turn, 'tavaline');
      hints -= 1; if (puz) pzHint += 1; score = Math.max(0, score - HINT_COST); emitScore(-HINT_COST);
      say(hints ? 'Proovi seda käiku (vihjeid ' + hints + ')' : 'Proovi seda käiku (viimane vihje)'); hud(); drawMarks();
    }

    // ---- puudutus ja lohistamine ----
    function where(ev) { const r = world.getBoundingClientRect(); return { x: (ev.clientX - r.left) / W, y: (ev.clientY - r.top) / W }; }
    function near(p, list, z, lim) {
      let best = null, d0 = lim;
      list.forEach(function (i) { const c = cam.at(X(i), Y(i), z / n), d = Math.hypot(c.x - p.x, c.y - p.y) / (c.k / n); if (d < d0) { d0 = d; best = i; } });
      return best;
    }
    function down(ev) {
      if (kbd) { kbd = false; drawMarks(); }
      armIdle();
      if (busy || winner || !human() || ev.button > 0) return;
      const p = where(ev); let i = null;
      if (sel != null) i = near(p, goals(), 0.05, 0.62);
      if (i == null) i = near(p, movable(), 0.36, 0.56);
      if (i == null) i = near(p, pieces.map(function (o) { return o.i; }).filter(function (k) { return k >= 0; }), 0.36, 0.5);
      if (i == null) { if (sel != null) unpick(); return; }
      ev.preventDefault();
      if (b[i] * turn > 0 && movable().indexOf(i) >= 0 && !step) {
        const again = sel === i;
        if (!again) pick(i);
        drag = { id: ev.pointerId, i: i, x: ev.clientX, y: ev.clientY, on: false, again: again };
      } else if (step && i === sel) drag = { id: ev.pointerId, i: i, x: ev.clientX, y: ev.clientY, on: false };
      else tap(i);
    }
    function ground(p, z) { const m = inv(cam.plane(z)), w = m[6] * p.x + m[7] * p.y + m[8]; return { x: (m[0] * p.x + m[1] * p.y + m[2]) / w, y: (m[3] * p.x + m[4] * p.y + m[5]) / w }; }
    // Hiire all: ruut helendab, tops tõuseb veidi, kursor ütleb, mis on lubatud. Puudutusel ei tee midagi.
    function setHover(i, kind) {
      if (i === hov && kind === hovKind) return;
      const was = hov != null && hovKind === 'piece' ? find(hov) : null;
      if (was && was.i !== sel && !drag && !busy && !calm) rise(was, 0);
      hov = i; hovKind = i == null ? '' : kind;
      const o = hov != null && hovKind === 'piece' ? find(hov) : null;
      if (o && o.i !== sel && !drag && !busy && !calm) rise(o, 0.14);
      drawMarks();
    }
    function cursor(c) { if (stage.style.cursor !== c) stage.style.cursor = c; }
    function hoverAt(ev) {
      if (busy || winner || !human()) { setHover(null); cursor(''); return; }
      const p = where(ev); let i = null, kind = '';
      if (sel != null) { i = near(p, goals(), 0.05, 0.62); if (i != null) kind = 'goal'; }
      if (i == null && !step) { i = near(p, movable(), 0.36, 0.56); if (i != null) kind = 'piece'; }
      setHover(i, kind);
      if (i != null) { cursor(kind === 'piece' ? 'grab' : 'pointer'); return; }
      const own = pieces.map(function (o) { return o.i; }).filter(function (k) { return k >= 0 && b[k] * turn > 0; });
      cursor(near(p, own, 0.36, 0.5) != null ? 'not-allowed' : '');
    }
    function move(ev) {
      if (drag && ev.pointerId === drag.id) {
        if (!drag.on && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) > 7) drag.on = true;
        const o = drag.on && find(drag.i);
        if (o) {
          const g = ground(where(ev), 0.75 / n); o.x = clamp(g.x, -0.6, 0.6); o.y = clamp(g.y, -0.6, 0.6); o.z = 0.45; place(o); cursor('grabbing');
          let best = null, d0 = 0.75 / n; goals().forEach(function (i) { const k = Math.hypot(X(i) - g.x, Y(i) - g.y); if (k < d0) { d0 = k; best = i; } });
          setHover(best, 'goal');
        }
        return;
      }
      if (ev.pointerType === 'mouse') { hoverAt(ev); armIdle(); }
    }
    function up(ev) {
      if (!drag || ev.pointerId !== drag.id) return;
      const d = drag; drag = null; setHover(null); cursor('');
      if (!d.on) { if (d.again) unpick(); return; }
      const o = find(d.i), g = ground(where(ev), 0.4 / n);
      let best = null, d0 = 0.75 / n;
      goals().forEach(function (i) { const k = Math.hypot(X(i) - g.x, Y(i) - g.y); if (k < d0) { d0 = k; best = i; } });
      if (best != null && ev.type !== 'pointercancel') { advance(best, true); return; }
      const x = o.x, y = o.y, z = o.z; o.live = true;
      tween(180, function (u) { const e = ease(u); o.x = x + (X(d.i) - x) * e; o.y = y + (Y(d.i) - y) * e; o.z = z + (0.30 - z) * e; }, function () { o.live = false; place(o); });
    }
    function copyCode(btn) {
      const t = result().rewardCode, ok = function () { btn.textContent = 'Kopeeritud'; };
      const old = function () { try { const a = document.createElement('textarea'); a.value = t; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); const done = document.execCommand('copy'); a.remove(); if (done) ok(); } catch (_) {} };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, old); else old();
    }
    function rain() {
      if (calm) return;
      const box = document.createElement('div'); box.className = 'kb-rain'; box.style.setProperty('--h', root.clientHeight + 40 + 'px');
      for (let k = 0; k < 30; k += 1) { const e = document.createElement('i'); e.style.left = Math.random() * 100 + '%'; e.style.animationDelay = Math.random() * 0.9 + 's'; e.style.setProperty('--s', 8 + Math.random() * 10 + 'px'); box.appendChild(e); }
      root.appendChild(box); setTimeout(function () { box.remove(); }, 2900);
    }
    function click(ev) {
      if (ev.target.closest('[data-kb-menu]')) menu();
      else if (ev.target.closest('[data-kb-undo]')) undo();
      else if (ev.target.closest('[data-kb-hint]')) showHint();
      else if (ev.target.closest('[data-kb-sound]')) { if (Core.Sound) q('[data-kb-sound]').innerHTML = ICON.sound(Core.Sound.toggle()); }
      else if (ev.target.closest('[data-kb-copy]')) copyCode(ev.target.closest('[data-kb-copy]'));
      else if (ev.target.closest('[data-kb-pnext]')) { pzIdx += 1; puz = PUZZLES[pzIdx]; pzReset(); start(); }
      else if (ev.target.closest('[data-kb-pretry]')) { pzTries += 1; pzRetry += 1; start(); }
      else if (ev.target.closest('[data-kb-again]')) { toYaw = 0; if (puz) { pzIdx = 0; puz = PUZZLES[0]; pzScore = pzCaps = pzSec = pzTries = 0; pzStars = []; pzReset(); } start(); }
      else if (ev.target.closest('[data-kb-continue]')) { const r = result(); if (typeof opts.onContinue === 'function') opts.onContinue(r); Core.emit(host, 'continue', { module: 'checkers-game', result: r }); }
    }
    function key(ev) { // nooled ja Enter: sihtruudu valik klaviatuurilt
      if ((ev.key === 'Tab' || ev.key === 'Enter' || ev.key === ' ' || /^[1-9]$/.test(ev.key)) && !kbd) { kbd = true; drawMarks(); }
      armIdle();
      if (sel == null || busy || !human()) return;
      const g = goals(), o = 'abcdefgh';
      if (ev.key === 'Escape') { unpick(); return; }
      const k = Number(ev.key);
      if (k >= 1 && k <= g.length) { advance(g[k - 1]); return; }
      if (ev.type === 'keydown' && ev.key === 'Tab') say('Sihtruudud: ' + g.map(function (i, x) { return (x + 1) + ' = ' + o[i % n] + (n - Math.floor(i / n)); }).join(', '));
    }
    root.addEventListener('click', click); root.addEventListener('keydown', key);
    stage.addEventListener('pointerleave', function () { if (!drag) { setHover(null); cursor(''); } }); stage.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    const ro = window.ResizeObserver ? new ResizeObserver(function () { if (!dead) layout(); }) : null;
    if (ro) ro.observe(stage);

    function state() { return { module: 'checkers-game', boardSize: n, opponent: mode, level: level, turn: turn > 0 ? 'coffee' : 'candy', winner: winner, score: score, coffeeLeft: left(1), candyLeft: left(-1), legalMoveCount: winner ? 0 : legal.length }; }
    start(true);
    return {
      setBoardSize: function (v) { if (v === 6 || v === 8) { puz = null; n = v; start(); } },
      setPuzzles: function (on) { puz = on ? PUZZLES[0] : null; pzIdx = 0; pzScore = pzCaps = pzSec = pzTries = 0; pzStars = []; pzReset(); start(); },
      setOpponent: function (v) { puz = null; mode = v === '2p' ? '2p' : 'ai'; start(); },
      setLevel: function (v) { level = v; start(); },
      forceWin: function () { if (winner || dead) return; run += 1; tweens = []; pieces.slice().forEach(function (o) { if (o.v < 0) drop(o); }); b = b.map(function (v) { return v > 0 ? v : 0; }); caps = Math.max(caps, 6); score = Math.max(score, 840); end('coffee', 'capture-all'); },
      reset: function () { start(); },
      destroy: function () {
        if (dead) return;
        dead = true; clearTimeout(tipT); clearTimeout(idleT); timers.forEach(clearTimeout); clearInterval(clock); cancelAnimationFrame(raf); if (ro) ro.disconnect();
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
        Object.keys(urls).forEach(function (k) { if (/^blob:/.test(urls[k])) URL.revokeObjectURL(urls[k]); });
        host.innerHTML = ''; Core.emit(host, 'close', { module: 'checkers-game' }, opts.onClose);
      },
      getState: state
    };
  }

  AdModules.CheckersGame = Object.freeze({ mount: mount, ALLOWED_SIZES: [6, 8] });
})(window);
