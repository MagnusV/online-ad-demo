/**
 * AdModules.MergeGame: liida ja kasvata.
 * Mängija laseb esemeid kärusse. Kaks ühesugust kokku = üks suurem. Viimane aste kannab kliendi logo.
 * Füüsika on siin sees (ringid, hõõrdumine, veeremine), välist teeki pole. Pilt: canvas, atlas 4x3 ruutu
 * (10 eset ühtlases valguses + matt ja läikiv valguskiht). Ese pöörleb, valgus seisab paigal.
 * Mõõtühik u: käru siselaius on 10 u, põhi z = 0, serv z = 11.8. Käru piltide kaamera on kirjas CAM-is.
 * Sisu: options = { title, names[10], gloss[10], codePrefix, goals: [{ score, pct }], ball: { c1, c2, mark } }.
 * Liides: mount(container, options) -> { reset, destroy, forceWin, getState, drop, peek, tick }.
 */
(function (window) {
  'use strict';
  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core, esc = Core.escapeHtml, A = 'assets/mangud/';
  const RAD = [0.46, 0.62, 0.80, 1.00, 1.24, 1.50, 1.80, 2.14, 2.50, 2.95, 0.80, 0.86, 0.86], TILE = [0, 1, 2, 4, 5, 6, 7, 8, 9], TOP = 9, JOK = 10, BOM = 11, MAG = 12, LIMIT = 10.9, HOLD = 12.75;
  const CAM = { w: 11.6, h: 15.08, zc: 5.35, k: 0.978 }, ROOF = 14.25;
  const svg = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; };
  const ICON = {
    shake: svg('M8 5.500h8v13H8zM4.500 8v8M19.500 8v8M1.800 10v4M22.200 10v4'),
    fresh: svg('M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9M19.500 4.500V9H15'),
    sound: function (on) { return svg('M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z' + (on ? 'M15.500 9a4.200 4.200 0 0 1 0 6M18.200 6.500a7.800 7.800 0 0 1 0 11' : 'M16 9.500l5 5M21 9.500l-5 5')); }
  };
  const sound = function (n, v) { if (Core.Sound) Core.Sound.play(n, v); };
  const buzz = function (ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (_) {} };
  const SKINS = {
    joulu: { atlas: 'pallid-joulu.webp', title: 'Jõuluralli', names: ['Hõbekuul', 'Punane kuul', 'Triibuline kuul', 'Täpiline kuul', 'Kullakuul', 'Lumehelbekuul', 'Tähekuul', 'Rombikuul', 'Kingikuul', 'Hiigelkuul'], gloss: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
    puuvili: { atlas: 'pallid-puuvili.webp', title: 'Puuviljaralli', names: ['Mustikas', 'Kirss', 'Maasikas', 'Sidrun', 'Õun', 'Apelsin', 'Greip', 'Melon', 'Arbuus', 'Hiigelarbuus'], gloss: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1] }
  };
  const COLORS = ['#ff8a1f', '#ffffff', '#d3ea2c', '#12a594', '#e0218a', '#ffffff', '#ffd21f', '#e8701a', '#f23b3b', '#ffffff'];

  function mount(target, options) {
    const host = Core.resolveContainer(target);
    if (!host) return null;
    const opts0 = options || {};
    function urlSkin() { let v = null; try { v = new URLSearchParams(window.location.search).get('skin'); } catch (_) {} if (!v) { try { v = new URLSearchParams(window.top.location.search).get('skin'); } catch (_) {} } return v; }
    const skin = SKINS[opts0.skin || urlSkin()] || null, opts = skin ? Object.assign({}, opts0, { title: skin.title, names: skin.names, gloss: skin.gloss }) : opts0;
    const calm = Core.prefersReducedMotion(), names = opts.names || [], gloss = opts.gloss || [], prefix = opts.codePrefix || 'PALL', big = names[TOP] || 'Hiigelpall';
    const goals = opts.goals || [{ score: 250, pct: 10 }, { score: 900, pct: 15 }, { score: 2200, pct: 20 }], bb = opts.ball || { c1: '#2540D9', c2: '#FFC2DD' };
    let heldM = 0, heldB = 0, sinceB = 0, sinceW = 0, rainN = 0, rainT = 0, windS = 0, windT = 0, windDir = 1, hard = 0, give = 0, strainOn = false, sinceS = 0, feverT = 0, rescued = false, balls, held, next, next2, slowT = 0, tipSeen = {}, aim, quest, questsDone = 0, sinceJ = 0, qLeft = 0, cool, score, seen, drops, merges, chain, chainT, bestChain, over, phase, shakes, time, fx, acc, last = 0, raf = 0, dead = false, dirty = true, dpr = 1, U = 30, W = 0, H = 0, uid = 0, dragging = false;
    const BEST = 'ad_mod_merge_best'; let best = 0; try { best = Number(localStorage.getItem(BEST)) || 0; } catch (_) {}

    host.innerHTML =
      '<div class="mg-root"><div class="mg-hall" aria-hidden="true"><svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMax slice"><g fill="none" stroke="#fff" stroke-width="9"><circle cx="600" cy="300" r="250"/><path d="M0 300h350M850 300h350"/></g></svg><i class="mg-bars mg-bars--a"></i><i class="mg-bars mg-bars--b"></i><i class="mg-floor"></i></div>' +
        '<header class="mg-head"><h3 class="mg-title">' + esc(opts.title || 'Palliralli') + '</h3><div class="mg-score"><strong data-mg-score>0</strong><span>pt</span></div></header><div class="mg-quest" data-mg-quest></div>' +
        '<div class="mg-main"><aside class="mg-side mg-side--l"><h4>Pallide rida</h4><ol class="mg-line" data-mg-line></ol></aside>' +
          '<div class="mg-cart" data-mg-cart tabindex="0" role="application" aria-label="Liiguta vasakule ja paremale, vajuta palli kukutamiseks"><img class="mg-back" src="' + A + 'pallikaru-taga.webp" alt=""><canvas class="mg-back mg-bendc" data-mg-bb></canvas><i class="mg-shade"></i><canvas data-mg-cv></canvas><img class="mg-front" src="' + A + 'pallikaru-ees.webp" alt=""><canvas class="mg-front mg-bendc" data-mg-bf></canvas><span class="mg-plate">' + esc(opts.brand || '') + '</span><p class="mg-hint" data-mg-hint>' + (window.matchMedia('(pointer: coarse)').matches ? 'Lohista ja lase lahti' : 'Kliki sinna, kuhu pall kukub') + '</p></div>' +
          '<aside class="mg-side mg-side--r"><div class="mg-next"><span>Järgmine</span><div class="mg-next__b"><canvas width="120" height="120" data-mg-next></canvas><canvas width="120" height="120" data-mg-next2></canvas></div></div><div class="mg-goal" data-mg-goal></div></aside></div>' +
        '<div class="mg-bar"><div class="mg-mgoal" data-mg-mgoal></div><ol class="mg-strip" data-mg-strip aria-hidden="true"></ol><div class="mg-tools"><button type="button" class="mg-take" data-mg-take hidden></button>' +
          '<button type="button" class="mg-btn" data-mg-shake>' + ICON.shake + '<b></b></button><button type="button" class="mg-btn" data-mg-new aria-label="Alusta uuesti" title="Alusta uuesti">' + ICON.fresh + '</button>' +
          '<button type="button" class="mg-btn" data-mg-sound aria-label="Heli" title="Heli">' + ICON.sound(!Core.Sound || Core.Sound.isEnabled()) + '</button></div></div>' +
        '<div class="mg-over" data-mg-over hidden></div></div>';
    const root = host.firstElementChild, q = function (s) { return root.querySelector('[data-mg-' + s + ']'); };
    const cart = q('cart'), cv = q('cv'), cx = cv.getContext('2d');

    // ---- pildid ----
    const atlas = new Image(), logo = new Image(), tiles = []; let ready = false;
    function tile(i, px) { const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(atlas, (i % 4) * 360, Math.floor(i / 4) * 360, 360, 360, 0, 0, px, px); return c; }
    function brandBall(px) {
      const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'), r = px / 2 - px * 0.006; g.translate(px / 2, px / 2);
      g.beginPath(); g.arc(0, 0, r, 0, 7); g.clip(); g.fillStyle = bb.c1; g.fillRect(-r, -r, 2 * r, 2 * r);
      g.strokeStyle = '#fff'; [0.30, 0.42].forEach(function (b, i) { g.lineWidth = r * (i ? 0.035 : 0.11); [-1, 1].forEach(function (s) { g.beginPath(); g.ellipse(0, s * r * (1.02 + b * 0.55), r * 1.15, r * b * 1.55, 0, 0, 7); g.stroke(); }); });
      if (logo.naturalWidth) { const s = r * 1.75; g.drawImage(logo, -s / 2, -s / 2, s, s); }
      return c;
    }
    function goldBall(px) {
      const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'), r = px / 2, gr = g.createRadialGradient(r, r, 0, r, r, r);
      gr.addColorStop(0, '#ffeb8a'); gr.addColorStop(0.7, '#ffc933'); gr.addColorStop(1, '#dc9a12'); g.fillStyle = gr; g.beginPath(); g.arc(r, r, r * 0.994, 0, 7); g.fill(); g.translate(r, r); g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath();
      for (let k = 0; k < 8; k += 1) { const a = k * Math.PI / 4 - Math.PI / 2, d = k % 2 ? r * 0.15 : r * 0.55; g.lineTo(Math.cos(a) * d, Math.sin(a) * d); } g.closePath(); g.fill(); return c;
    }
    function bombBall(px) {
      const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'), r = px / 2, gr = g.createRadialGradient(r * 0.8, r * 0.75, 0, r, r, r);
      gr.addColorStop(0, '#5a6078'); gr.addColorStop(0.7, '#1d2033'); gr.addColorStop(1, '#0a0b16'); g.fillStyle = gr; g.beginPath(); g.arc(r, r, r * 0.994, 0, 7); g.fill();
      g.strokeStyle = '#d9b36a'; g.lineWidth = r * 0.09; g.lineCap = 'round'; g.beginPath(); g.moveTo(r * 1.15, r * 0.3); g.quadraticCurveTo(r * 1.35, r * 0.1, r * 1.55, r * 0.22); g.stroke();
      g.fillStyle = '#ff8a1f'; g.beginPath(); for (let k = 0; k < 8; k += 1) { const a = k * Math.PI / 4, d = k % 2 ? r * 0.07 : r * 0.2; g.lineTo(r * 1.55 + Math.cos(a) * d, r * 0.22 + Math.sin(a) * d); } g.closePath(); g.fill();
      g.fillStyle = '#ffe14a'; g.beginPath(); g.arc(r * 1.55, r * 0.22, r * 0.07, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.9)'; g.font = '800 ' + Math.round(r * 0.8) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', r, r * 1.12); return c;
    }
    function magnetBall(px) {
      const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'), r = px / 2, gr = g.createRadialGradient(r * 0.8, r * 0.75, 0, r, r, r);
      gr.addColorStop(0, '#ff7a7a'); gr.addColorStop(0.7, '#e02a2a'); gr.addColorStop(1, '#8e1212'); g.fillStyle = gr; g.beginPath(); g.arc(r, r, r * 0.994, 0, 7); g.fill();
      g.lineCap = 'butt'; g.lineWidth = r * 0.34; g.strokeStyle = '#fff'; g.beginPath(); g.arc(r, r * 1.02, r * 0.38, Math.PI, 0, true); g.lineTo(r * 1.38, r * 1.5); g.moveTo(r * 0.62, r * 1.02); g.lineTo(r * 0.62, r * 1.5); g.stroke();
      g.strokeStyle = '#2f6bff'; g.beginPath(); g.moveTo(r * 0.62, r * 1.3); g.lineTo(r * 0.62, r * 1.5); g.moveTo(r * 1.38, r * 1.3); g.lineTo(r * 1.38, r * 1.5); g.stroke(); return c;
    }
    function bake() {
      if (!ready || !W) return;
      for (let i = 0; i <= MAG; i += 1) { const px = Math.max(8, Math.round(RAD[i] * 2 * U * dpr * 1.012)); tiles[i] = { a: i === TOP ? brandBall(px) : i === JOK ? goldBall(px) : i === BOM ? bombBall(px) : i === MAG ? magnetBall(px) : tile(TILE[i], px), b: tile(gloss[i] || i >= JOK ? 11 : 10, px) }; }
      const ic = function (i) { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'), t = tiles[i]; g.imageSmoothingQuality = 'high'; g.drawImage(i === TOP || i >= JOK ? t.a : tile(TILE[i], 96), 0, 0, 96, 96); g.drawImage(tile(gloss[i] || i >= JOK ? 11 : 10, 96), 0, 0, 96, 96); return c; };
      if (!icons.length || icons.logo !== logo.naturalWidth) { icons = []; for (let i = 0; i <= MAG; i += 1) icons.push(ic(i).toDataURL()); icons.logo = logo.naturalWidth; paintLine(); }
      paintNext(); dirty = true;
    }
    let icons = [];
    atlas.onload = function () { if (dead) return; ready = true; bake(); }; atlas.src = A + (skin ? skin.atlas : 'pallid.webp');
    logo.onload = function () { if (!dead) bake(); }; if (bb.mark) logo.src = bb.mark;

    // ---- mõõt ----
    function fit() {
      const main = cart.parentElement.getBoundingClientRect(), wide = root.clientWidth >= 900, tall = (ROOF - CAM.zc) * CAM.k + CAM.h / 2;
      const u = Math.min((wide ? main.width - 560 : main.width) / 11, main.height / tall); if (!(u > 4)) return;
      U = u; dpr = Math.min(2, window.devicePixelRatio || 1); W = CAM.w * U; H = tall * U;
      cart.style.width = W + 'px'; cart.style.height = H + 'px'; cart.style.setProperty('--u', U + 'px'); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      root.style.setProperty('--floor', Math.max(70, root.getBoundingClientRect().bottom - cart.getBoundingClientRect().bottom + U * 1.7) + 'px');
      bake();
    }
    const px = function (x) { return W / 2 + x * U; }, py = function (z) { return (ROOF - z) * CAM.k * U; };

    // ---- korvi paindumine: pildid joonistatakse ribadena, seina nihe sama mis füüsikas ----
    let bendG = -1, bentOn = false; const shade = cart.querySelector('.mg-shade');
    function bend() {
      const imgs = cart.querySelectorAll('img.mg-back, img.mg-front');
      if (give < 0.004) { if (bentOn) { bentOn = false; cart.classList.remove('is-bent'); bendG = -1; shade.style.clipPath = ''; } return; }
      if (Math.abs(give - bendG) < 0.004) return;
      const N = 80; bendG = give; bentOn = true;
      [[q('bb'), imgs[0]], [q('bf'), imgs[1]]].forEach(function (p) {
        const c = p[0], im = p[1]; if (!im || !im.naturalWidth) return;
        const w = im.naturalWidth, h = im.naturalHeight; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
        const g = c.getContext('2d'); g.clearRect(0, 0, w, h);
        for (let i = 0; i < N; i += 1) {
          const y0 = Math.floor(i * h / N), y1 = Math.min(h, Math.floor((i + 1) * h / N) + 1), z = CAM.zc - (((i + 0.5) / N) * CAM.h - CAM.h / 2) / CAM.k;
          const sc = (5 + wall(z)) / 5, dw = w * sc; g.drawImage(im, 0, y0, w, y1 - y0, (w - dw) / 2, y0, dw, y1 - y0);
        }
      });
      const L = [], R = []; for (let i = 0; i <= 24; i += 1) { const t = i / 24, z = 0.2 + t * 11.6, y = ((1 - t) * 100).toFixed(1), x = ((0.55 - wall(z)) / 11.1 * 100).toFixed(2); L.push(x + '% ' + y + '%'); R.unshift((100 - x) + '% ' + y + '%'); }
      shade.style.clipPath = 'polygon(' + L.concat(R).join(',') + ')'; cart.classList.add('is-bent');
    }

    // ---- füüsika ----
    function ball(l, x, z) { return { id: uid += 1, l: l, r: RAD[l], R: RAD[l], x: x, z: z, vx: 0, vz: 0, a: Math.random() * 6.28, w: 0, age: 0, hot: 0, m: RAD[l] * RAD[l] }; }
    const STEP = 1 / 120, BEND = 0.38, WZ = 11.8;
    function wall(z) { return give > 0.001 && z > 0 && z < WZ ? give * Math.sin(Math.PI * z / WZ) : 0; }
    function step() {
      const n = balls.length, h = STEP, C = [];
      for (let i = 0; i < n; i += 1) {
        const b = balls[i]; b.age += h; b.vz -= 34 * h; b.vx *= 0.9992; b.w *= 0.997;
        if (b.l === TOP) b.w -= Math.sin(b.a) * 6 * h;
        if (b.r < b.R) b.r = Math.min(b.R, b.r + (b.R * 3.2) * h);
      }
      for (let i = 0; i < n; i += 1) {
        const b = balls[i];
        if (b.z < b.r + 0.02) C.push([b, null, 0, 1, b.r - b.z]);
        const wo = wall(b.z); if (b.x < b.r - 4.98 - wo) C.push([b, null, 1, 0, b.r - 5 - wo - b.x]);
        if (b.x > 4.98 + wo - b.r) C.push([b, null, -1, 0, b.x + b.r - 5 - wo]);
        for (let j = i + 1; j < n; j += 1) {
          const c = balls[j], dx = b.x - c.x, dz = b.z - c.z, s = b.r + c.r + 0.02, d2 = dx * dx + dz * dz;
          if (d2 < s * s) { const d = Math.sqrt(d2) || 0.001; C.push([b, c, dx / d, dz / d, b.r + c.r - d]); }
        }
      }
      for (let k = 0; k < C.length; k += 1) { const c = C[k], vb = c[1], vn = (c[0].vx - (vb ? vb.vx : 0)) * c[2] + (c[0].vz - (vb ? vb.vz : 0)) * c[3]; c[5] = vn < -2.5 ? -vn * 0.22 : 0; c[6] = 0; c[7] = 0; if (vn < -9 && c[0].age > 0.05) thud(-vn); }
      for (let it = 0; it < 10; it += 1) for (let k = 0; k < C.length; k += 1) {
        const c = C[k], a = c[0], b = c[1], nx = c[2], nz = c[3], ia = 1 / a.m, ib = b ? 1 / b.m : 0, tx = -nz, tz = nx;
        const vn = (a.vx - (b ? b.vx : 0)) * nx + (a.vz - (b ? b.vz : 0)) * nz, bias = Math.min(3, Math.max(0, c[4] - 0.012) * 14);
        let p = (Math.max(c[5], bias) - vn) / (ia + ib); const o = c[6]; c[6] = Math.max(0, o + p); p = c[6] - o;
        a.vx += p * nx * ia; a.vz += p * nz * ia; if (b) { b.vx -= p * nx * ib; b.vz -= p * nz * ib; }
        const vt = (a.vx - (b ? b.vx : 0)) * tx + (a.vz - (b ? b.vz : 0)) * tz - a.w * a.r - (b ? b.w * b.r : 0);
        let f = -vt / ((ia + ib) * 3); const g = c[7], lim = 0.28 * c[6]; c[7] = Math.max(-lim, Math.min(lim, g + f)); f = c[7] - g;
        a.vx += f * tx * ia; a.vz += f * tz * ia; a.w -= 2 * f * ia / a.r; if (b) { b.vx -= f * tx * ib; b.vz -= f * tz * ib; b.w -= 2 * f * ib / b.r; }
      }
      for (let i = 0; i < n; i += 1) { const b = balls[i]; b.x += b.vx * h; b.z += b.vz * h; b.a -= b.w * h; const wz = wall(b.z); b.x = Math.max(b.r * 0.9 - 5 - wz, Math.min(5 + wz - b.r * 0.9, b.x)); if (b.z < b.r * 0.8) b.z = b.r * 0.8; }
      // ühesugused kokku
      for (let k = 0; k < C.length; k += 1) { const a = C[k][0], b = C[k][1]; if (b && canMerge(a, b) && !a.gone && !b.gone && a.r > a.R * 0.97 && b.r > b.R * 0.97 && phase === 'play') merge(a, b); }
      if (balls.some(function (b) { return b.gone; })) balls = balls.filter(function (b) { return !b.gone; });
    }
    let thudAt = 0;
    function thud(v) { if (time - thudAt > 0.09) { thudAt = time; sound('flip'); if (v > 16) buzz(5); } }
    function canMerge(a, b) { if (a.l > JOK || b.l > JOK) return false; const ja = a.l === JOK, jb = b.l === JOK; if (ja && jb) return false; if (ja) return b.l < TOP; if (jb) return a.l < TOP; return a.l === b.l; }
    function merge(a, b) {
      const jk = a.l === JOK || b.l === JOK, lv = a.l === JOK ? b.l : a.l;
      a.gone = b.gone = true; merges += 1; chain = chainT > 0 ? chain + 1 : 1; chainT = 1.1; bestChain = Math.max(bestChain, chain);
      const l = lv + 1, x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, pts = Math.round((l + 1) * (l + 2) / 2 * (1 + 0.5 * (chain - 1))) * (feverT > 0 ? 2 : 1) * (a.bon || b.bon ? 3 : 1);
      if (a.bon || b.bon) { shout('Boonus ×3!'); sound('win'); buzz([20, 30, 20]); }
      if (chain === 4 && balls.length < 24 && phase === 'play' && rainN <= 0) { rainN = 3; rainT = 0.5; shout('Pallivihm!'); }
      if (l <= TOP) {
        const c = ball(l, x, z); c.r = RAD[l] * 0.72; c.vx = (a.vx + b.vx) / 2; c.vz = (a.vz + b.vz) / 2 + 1.5; c.a = l === TOP ? 0 : (a.l === JOK ? b.a : a.a); c.age = 1; c.hot = 1; balls.push(c);
        if (jk) shout('Joker!');
        if (l > seen) { seen = l; paintLine(l); if (l > 3 && l < TOP) shout(names[l] ? names[l] + '!' : ''); }
        if (l === TOP) { shout(big + '!'); confetti(); sound('win'); buzz([30, 40, 60]); }
      } else { confetti(); sound('win'); }
      add(l >= TOP ? pts + 400 : pts);
      sound('match', Math.min(5, chain + 1)); if (l > 3) buzz(6 + l * 2);
      questHit(l);
      if (chain >= 3 && phase === 'play') { if (feverT <= 0) { shout('Kuumus ×2!'); sound('win'); buzz([15, 25, 15]); } feverT = 8; root.classList.add('is-fever'); root.classList.remove('is-fever-end'); }
      if (chain === 4) sound('win'); if (chain === 5) confetti();
      if (!calm && l >= 5 && cart.animate) { const m = Math.min(7, 1 + (l - 4) * 1.4); cart.animate([{ transform: 'none' }, { transform: 'translate(' + (-m) + 'px,' + (m * 0.5) + 'px)' }, { transform: 'translate(' + m * 0.8 + 'px,' + (-m * 0.3) + 'px)' }, { transform: 'translate(' + (-m * 0.4) + 'px,0)' }, { transform: 'none' }], { duration: 260 + l * 20 }); }
      if (l === TOP && !calm) slowT = 0.6;
      if (calm) return;
      const R = RAD[Math.min(l, TOP)]; fx.push({ k: 'ring', x: x, z: z, r: R, t: 0, d: 0.38 });
      for (let i = 0; i < 7 + l; i += 1) { const t = Math.random() * 6.28, v = 3 + Math.random() * 5; fx.push({ k: 'dot', x: x + Math.cos(t) * R * 0.7, z: z + Math.sin(t) * R * 0.7, vx: Math.cos(t) * v, vz: Math.sin(t) * v + 2, r: 0.07 + Math.random() * 0.1, c: jk && i % 2 ? '#ffd21f' : COLORS[Math.min(lv, TOP)], t: 0, d: 0.45 + Math.random() * 0.3 }); }
      if (chain > 1) fx = fx.filter(function (f) { return f.k !== 'txt'; });
      fx.push({ k: 'txt', x: x, z: z + 0.2, s: '+' + pts + (chain > 1 ? '  ×' + chain : ''), big: Math.min(1.5, 0.75 + l * 0.05 + chain * 0.08), t: 0, d: 0.95 });
    }
    function confetti() { if (calm) return; const c = ['#ffd21f', '#fff', bb.c2, '#f23b3b', '#12a594']; for (let i = 0; i < 70; i += 1) fx.push({ k: 'bit', x: (Math.random() - 0.5) * 10, z: 11 + Math.random() * 2, vx: (Math.random() - 0.5) * 8, vz: 4 + Math.random() * 9, r: 0.12 + Math.random() * 0.1, c: c[i % 5], a: Math.random() * 6, t: 0, d: 1.6 + Math.random() }); }
    function tip(key, s) { if (tipSeen[key]) return; tipSeen[key] = 1; try { if (localStorage.getItem('ad_mod_merge_tip_' + key)) return; localStorage.setItem('ad_mod_merge_tip_' + key, '1'); } catch (_) {} const e = document.createElement('p'); e.className = 'mg-tip'; e.textContent = s; cart.appendChild(e); setTimeout(function () { e.remove(); }, 3600); }
    function shout(s) { if (!s) return; Array.prototype.forEach.call(cart.querySelectorAll('.mg-shout'), function (o) { o.remove(); }); const e = document.createElement('b'); e.className = 'mg-shout'; e.textContent = s; cart.appendChild(e); setTimeout(function () { e.remove(); }, 1300); }

    // ---- punktid ja eesmärk ----
    function add(d) { score += d; q('score').textContent = score; if (d) { const e = q('score').parentElement; e.classList.remove('is-up'); void e.offsetWidth; e.classList.add('is-up'); } paintGoal(); Core.emit(host, 'scorechange', { module: 'merge-game', score: score, delta: d }, opts.onScoreChange); }
    const pct = function () { let p = 0; goals.forEach(function (g) { if (score >= g.score) p = g.pct; }); if (seen >= TOP) p = Math.max(p, goals[goals.length - 1].pct); return p; };
    let shownPct = 0;
    function paintGoal() {
      const p = pct(), g = seen >= TOP ? null : goals.find(function (x) { return score < x.score; }), from = goals.reduce(function (m, x) { return score >= x.score ? x.score : m; }, 0);
      q('goal').innerHTML = (g ? '<span>Järgmine kood</span><b>−' + g.pct + '%</b><i style="--p:' + ((score - from) / (g.score - from) * 100).toFixed(1) + '%"></i><em>' + (g.score - score) + ' pt veel</em><small>' + big + ' annab kohe −' + goals[goals.length - 1].pct + '%</small>' : '<span>Parim kood käes</span><b>−' + p + '%</b><i style="--p:100%"></i><em>Mängi rekordi peale</em>');
      q('mgoal').innerHTML = g ? '<b>−' + g.pct + '%</b><i style="--p:' + ((score - from) / (g.score - from) * 100).toFixed(1) + '%"></i><em>' + (g.score - score) + ' pt</em>' : '<b>−' + p + '%</b><i style="--p:100%"></i><em>Parim kood</em>';
      const t = q('take'); t.hidden = !p || phase !== 'play'; t.textContent = 'Võta −' + p + '%'; t.classList.toggle('is-pulse', seen >= TOP); if (p > shownPct) { shout(seen >= TOP ? big + '! −' + p + '%' : 'Kood −' + p + '% on sinu'); } shownPct = p;
    }
    function paintLine(hit) {
      if (!icons.length) return;
      q('line').innerHTML = q('strip').innerHTML = icons.slice(0, TOP + 1).map(function (s, i) { return '<li class="' + (i <= seen ? 'is-on' : i === TOP ? 'is-aim' : '') + (i === hit ? ' is-hit' : '') + '" style="--s:' + (0.5 + i * 0.05) + '"><img src="' + s + '" alt=""><span>' + esc(i <= seen || i === TOP ? names[i] || '' : '?') + '</span></li>'; }).join('');
    }
    function paintNext() { if (!icons.length) return; [['next', function () { return next; }], ['next2', function () { return next2; }]].forEach(function (p) { const c = q(p[0]), g = c.getContext('2d'), i = new Image(), l = p[1](); i.onload = function () { if (l !== p[1]()) return; const s = 120 * (l >= JOK ? 0.8 : 0.5 + l * 0.11); g.clearRect(0, 0, 120, 120); g.drawImage(i, 60 - s / 2, 60 - s / 2, s, s); }; i.src = icons[l]; }); }

    // ---- väljakutsed ----
    function newQuest() {
      const o = [{ k: 'merges', n: 5, t: 'Tee 5 ühendust', bonus: 80 }, { k: 'chain', n: 3, t: 'Tee seeria ×3', bonus: 120 }, { k: 'quick', n: 4, left: 25, t: '4 ühendust 25 s jooksul', bonus: 200 }];
      if (seen < 8) o.push({ k: 'reach', n: seen + 1, t: 'Jõua: ' + (names[seen + 1] || ''), bonus: 150 });
      const f = o.filter(function (x) { return !quest || x.k !== quest.k; }); quest = f[Math.floor(Math.random() * f.length)]; quest.done = 0; quest.fin = false; qLeft = 0; paintQuest();
    }
    function paintQuest() {
      const e = q('quest'); if (!quest) { e.hidden = true; return; } e.hidden = false; e.classList.remove('is-done');
      const pr = quest.k === 'quick' ? quest.done + '/' + quest.n + ' · ' + Math.max(0, Math.ceil(quest.left)) + ' s' : quest.k === 'reach' ? '' : quest.done + '/' + quest.n;
      e.innerHTML = '<span>Väljakutse</span><b>' + esc(quest.t) + '</b>' + (pr ? '<em>' + pr + '</em>' : '') + '<i>+' + quest.bonus + '</i>';
    }
    function questHit(l) {
      if (!quest || quest.fin || phase !== 'play') return;
      if (quest.k === 'merges' || quest.k === 'quick') quest.done += 1; else if (quest.k === 'chain') quest.done = Math.max(quest.done, chain); else if (quest.k === 'reach' && l >= quest.n) quest.done = quest.n;
      if (quest.done >= quest.n) {
        quest.fin = true; questsDone += 1; const q0 = quest; add(q0.bonus); sound('win'); buzz([20, 30, 40]);
        const e = q('quest'); e.classList.add('is-done'); e.innerHTML = '<b>Väljakutse täidetud</b><i>+' + q0.bonus + '</i>'; shout('+' + q0.bonus + ' väljakutse');
        setTimeout(function () { if (!dead && phase === 'play' && quest === q0) newQuest(); }, 1600);
      } else paintQuest();
    }

    // ---- käik ----
    function pick() { sinceS += 1; if (drops >= 20 && sinceS >= 45 && Math.random() < 0.3 && balls.length >= 8) { sinceS = 0; sinceJ = Math.max(0, sinceJ - 4); return balls.length >= 22 ? BOM : MAG; } if (drops >= 6 && (sinceJ += 1) >= 12 && Math.random() < 0.4) { sinceJ = 0; return JOK; } return pickRaw(); }
    function pickRaw() { const r = Math.random(), m = drops < 4 ? 2 : 5, w = [0.30, 0.27, 0.21, 0.13, 0.09].slice(0, m); let t = r * w.reduce(function (a, b) { return a + b; }, 0); for (let i = 0; i < m; i += 1) { t -= w[i]; if (t <= 0) return i; } return 0; }
    function clampAim(x) { const r = held == null ? 0.5 : RAD[held]; return Math.max(r - 5, Math.min(5 - r, x)); }
    function drop(x) {
      if (phase !== 'play' || held == null) return false;
      if (x != null) aim = clampAim(x);
      const b = ball(held, aim, HOLD); b.x += (Math.random() - 0.5) * 0.01; b.vz = -4; b.a = 0; b.bon = heldB; b.myst = heldM; heldB = heldM = 0; balls.push(b); drops += 1; sinceW += 1; maybeWind(); held = null; cool = 0.2; buzz(4); q('hint').classList.add('is-off'); dirty = true; return true;
    }
    function shake() {
      if (phase !== 'play' || !shakes || balls.length < 3) return;
      shakes -= 1; paintShake(); sound('miss'); buzz([20, 30, 20, 30, 20]); balls.forEach(function (b) { b.vz += 7 + Math.random() * 6; b.vx += (Math.random() - 0.5) * 16; b.w += (Math.random() - 0.5) * 10; b.age = 0; });
      if (!calm && cart.animate) cart.animate([{ transform: 'none' }, { transform: 'translateX(-10px) rotate(-1.200deg)' }, { transform: 'translateX(10px) rotate(1.200deg)' }, { transform: 'translateX(-7px) rotate(-.8deg)' }, { transform: 'translateX(5px) rotate(.5deg)' }, { transform: 'none' }], { duration: 460 });
    }
    function paintShake() { const b = q('shake'); b.lastElementChild.textContent = shakes; b.disabled = !shakes; b.setAttribute('aria-label', 'Raputa käru, jäänud ' + shakes); b.title = 'Raputa käru'; }

    function boom(b) {
      const R = 2.6; let n = 0, pts = 0; b.gone = true;
      balls.forEach(function (o) { if (o.gone || o === b) return; const dx = o.x - b.x, dz = o.z - b.z, d = Math.sqrt(dx * dx + dz * dz);
        if (d < R + o.r && o.l < TOP) { o.gone = true; n += 1; pts += (o.l > JOK ? 1 : o.l + 1) * 3; if (!calm) fx.push({ k: 'ring', x: o.x, z: o.z, r: o.r, t: 0, d: 0.3 }); }
        else if (d < R * 2.2) { const f = 9 / Math.max(0.6, d); o.vx += dx / Math.max(0.1, d) * f; o.vz += Math.abs(dz) / Math.max(0.1, d) * f * 0.5 + 2; o.age = 0; } });
      if (!calm) { fx.push({ k: 'ring', x: b.x, z: b.z, r: R, t: 0, d: 0.45 }); if (cart.animate) cart.animate([{ transform: 'none' }, { transform: 'translate(-9px,4px)' }, { transform: 'translate(8px,-3px)' }, { transform: 'translate(-4px,0)' }, { transform: 'none' }], { duration: 320 }); }
      balls = balls.filter(function (o) { return !o.gone; }); pts = Math.round(pts * (feverT > 0 ? 2 : 1)); add(pts); shout('Bumm! +' + pts); sound('win'); buzz([40, 30, 60]); dirty = true;
    }
    function specials(dt) {
      for (let i = 0; i < balls.length; i += 1) {
        const b = balls[i]; if (b.gone) continue;
        if (b.l === BOM) {
          if (b.fuse == null && (b.age > 1.1 || (b.age > 0.4 && Math.abs(b.vz) + Math.abs(b.vx) < 0.6))) { b.fuse = 0; sound('miss'); buzz(8); }
          if (b.fuse != null) { b.fuse += dt; b.hot = 0.5 + 0.5 * Math.sin(b.fuse * 40); if (b.fuse > 0.5) { boom(b); return; } }
        }
        if (b.l === MAG && b.age > 0.4) {
          b.mt = (b.mt || 0) + dt; b.hot = 0.5 + 0.5 * Math.sin(b.mt * 18);
          balls.forEach(function (o) { if (o === b || o.l >= TOP && o.l !== JOK) return; const dx = b.x - o.x, dz = b.z - o.z, d = Math.sqrt(dx * dx + dz * dz); if (d < 7 && d > 0.01) { const f = 30 * dt * Math.min(1, 3 / d); o.vx += dx / d * f; o.vz += dz / d * f; o.age = 0; } });
          if (b.mt > 1.2) { b.gone = true; balls = balls.filter(function (o) { return !o.gone; }); shout('Valmis!'); sound('miss'); dirty = true; return; }
        }
      }
    }
    function advance(dt) {
      if (slowT > 0) { slowT -= dt; dt *= 0.35; }
      time += dt; acc += dt;
      while (acc >= STEP) { acc -= STEP; if (phase === 'play') step(); }
      if (phase === 'play') specials(dt);
      balls.forEach(function (b) { if (b.myst && b.age > 0.7) { b.myst = 0; b.hot = 1; if (!calm) fx.push({ k: 'ring', x: b.x, z: b.z, r: b.r, t: 0, d: 0.4 }); sound('match', 2); shout((names[b.l] || 'Pall') + '!'); } });
      if (rainN > 0 && phase === 'play') { rainT -= dt; if (rainT <= 0) { rainT = 0.3; rainN -= 1; const rb = ball(Math.floor(Math.random() * 3), (Math.random() - 0.5) * 7, HOLD + 0.5); rb.vz = -3; rb.age = 0.4; balls.push(rb); sound('flip'); } }
      if (windS && phase === 'play') { windT -= dt; if (windS === 2) balls.forEach(function (b) { if (b.age > 0.3) b.vx += windDir * 4.5 * dt; }); if (windT <= 0) { if (windS === 1) { windS = 2; windT = 1.8; } else { windS = 0; root.classList.remove('is-windl', 'is-windr'); } } }
      if (chainT > 0) chainT -= dt;
      if (feverT > 0) { feverT -= dt; if (feverT <= 2 && !root.classList.contains('is-fever-end')) root.classList.add('is-fever-end'); if (feverT <= 0 || phase !== 'play') { feverT = 0; root.classList.remove('is-fever', 'is-fever-end'); } }
      if (phase === 'play' && quest && quest.k === 'quick' && !quest.fin) { quest.left -= dt; if (quest.left <= 0) newQuest(); else if (Math.ceil(quest.left) !== qLeft) { qLeft = Math.ceil(quest.left); paintQuest(); } }
      if (phase === 'play') {
        if (held == null) { cool -= dt; if (cool <= 0) { held = next; next = next2; next2 = pick(); aim = clampAim(aim); heldT = 0; paintNext(); heldM = 0; heldB = 0; if (held <= 4 && drops >= 5) { sinceB += 1; if (sinceB >= 22 && Math.random() < 0.25) { heldB = 1; sinceB = 0; shout('Boonuspall ×3!'); sound('match', 4); } else if (Math.random() < 0.035) { heldM = 1; held = Math.floor(Math.random() * 5); shout('Salapall?'); sound('match', 2); } } if (held === JOK) { shout('Kuldpall!'); sound('match', 4); tip('joker', 'Kuldpall ühineb igaühega. Sihi suurele pallile.'); } else if (held === BOM) { shout('Pomm!'); sound('match', 2); tip('bomb', 'Pomm lõhub ümbruse. Sihi tihedasse kohta.'); } else if (held === MAG) { shout('Magnet!'); sound('match', 3); tip('magnet', 'Magnet tõmbab pallid kokku. Sihi sama värvi palle.'); } else if (drops === 3) tip('quest', 'Täida väljakutse ja saa boonuspunkte.'); } } else heldT += dt;
        let high = 0, top = 0; balls.forEach(function (b) { if (b.age > 1.3) { const t = b.z + b.r; if (t > LIMIT) high = 1; if (t > top) top = t; } });
        const gt = BEND * Math.max(0, Math.min(1, (top - (LIMIT - 3.5)) / 3.5)); give += (gt - give) * Math.min(1, dt * 3); bend();
        over = high ? over + dt : Math.max(0, over - dt * 2); hard = top > HOLD ? hard + dt : 0; if (hard > 1.2) over = Math.max(over, 2.45); if (over > 2.4) { if (!rescued) { rescued = true; over = 0.5; shout('Veel üks võimalus!'); sound('miss'); buzz([20, 30, 20]); balls.forEach(function (b) { b.vz += 6 + Math.random() * 5; b.vx += (Math.random() - 0.5) * 12; b.age = 0; }); } else end(); }
        const strain = over > 0.25 && phase === 'play'; if (strain !== strainOn) { strainOn = strain; root.classList.toggle('is-strain', strain); }
        const help = over > 0.6 && shakes > 0 && balls.length >= 3; if (help !== helpOn) { helpOn = help; q('shake').classList.toggle('is-help', help); }
      }
      for (let i = fx.length - 1; i >= 0; i -= 1) { const f = fx[i]; f.t += dt; if (f.t > f.d) { fx.splice(i, 1); continue; } if (f.vx != null) { f.x += f.vx * dt; f.z += f.vz * dt; f.vz -= (f.k === 'bit' ? 14 : 18) * dt; if (f.k === 'bit') { f.vx *= 0.98; f.a += dt * 6; } } }
      balls.forEach(function (b) { if (b.hot > 0) b.hot -= dt * 3.2; });
    }
    let heldT = 0, helpOn = false;
    function maybeWind() { if (windS || sinceW < 30 || balls.length < 8 || Math.random() > 0.35) return; sinceW = 0; windS = 1; windT = 1.6; windDir = Math.random() < 0.5 ? -1 : 1; root.classList.add(windDir > 0 ? 'is-windr' : 'is-windl'); shout(windDir > 0 ? 'Tuul paremale →' : '← Tuul vasakule'); sound('miss'); tip('wind', 'Tuul veeretab palle. Sihi nii, et need ei libiseks kokku.'); }

    // ---- joonis ----
    function put(l, x, y, r, a, hot) {
      const t = tiles[l]; if (!t) return; const s = r * U * 2 * dpr * 1.012;
      cx.save(); cx.translate(x * dpr, y * dpr); cx.save(); cx.rotate(a); cx.drawImage(t.a, -s / 2, -s / 2, s, s); cx.restore(); cx.drawImage(t.b, -s / 2, -s / 2, s, s);
      if (hot > 0) { cx.globalAlpha = hot * 0.6; cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(0, 0, s / 2 * 0.985, 0, 7); cx.fill(); }
      cx.restore();
    }
    function mput(x, y, r) { const s = r * U * dpr, g = cx.createRadialGradient(x * dpr - s * 0.3, y * dpr - s * 0.35, s * 0.1, x * dpr, y * dpr, s); g.addColorStop(0, '#c8a2ff'); g.addColorStop(1, '#4b2bb8'); cx.fillStyle = g; cx.beginPath(); cx.arc(x * dpr, y * dpr, s, 0, 7); cx.fill(); cx.fillStyle = '#fff'; cx.font = '800 ' + s * 1.15 + 'px Gabarito, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('?', x * dpr, y * dpr + s * 0.06); }
    function halo(x, y, r) { const s = r * U * dpr; cx.save(); cx.strokeStyle = 'hsl(' + ((time * 220) % 360) + ',95%,62%)'; cx.lineWidth = Math.max(2, s * 0.09); cx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 9); cx.beginPath(); cx.arc(x * dpr, y * dpr, s * 1.02, 0, 7); cx.stroke(); cx.globalAlpha = 1; cx.fillStyle = '#fff'; cx.strokeStyle = 'rgba(15,18,45,.8)'; cx.lineWidth = s * 0.14; cx.font = '800 ' + s * 0.7 + 'px Gabarito, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.strokeText('×3', x * dpr, y * dpr); cx.fillText('×3', x * dpr, y * dpr); cx.restore(); }
    function pp(l, x, y, r, a, hot, m, bo) { if (m) mput(x, y, r); else put(l, x, y, r, a, hot); if (bo) halo(x, y, r); }
    function draw() {
      cx.clearRect(0, 0, cv.width, cv.height);
      if (!tiles.length) return;
      // vari seljavõrgu ees: odav sügavus
      cx.fillStyle = 'rgba(8,10,40,.20)'; balls.forEach(function (b) { cx.beginPath(); cx.arc((px(b.x) + U * 0.30) * dpr, (py(b.z) + U * 0.06) * dpr, b.r * U * dpr, 0, 7); cx.fill(); });
      if (phase === 'play') {
        if (over <= 0.25 && balls.some(function (b) { return b.age > 1.3 && b.z + b.r > LIMIT - 1.3; })) { cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.lineWidth = 2 * dpr; cx.setLineDash([6 * dpr, 10 * dpr]); cx.beginPath(); cx.moveTo(px(-5) * dpr, py(LIMIT) * dpr); cx.lineTo(px(5) * dpr, py(LIMIT) * dpr); cx.stroke(); cx.setLineDash([]); }
        if (over > 0.25) { cx.strokeStyle = 'rgba(255,70,60,' + (0.55 + 0.45 * Math.sin(time * 14)) + ')'; cx.lineWidth = 3 * dpr; cx.setLineDash([10 * dpr, 8 * dpr]); cx.beginPath(); cx.moveTo(px(-5) * dpr, py(LIMIT) * dpr); cx.lineTo(px(5) * dpr, py(LIMIT) * dpr); cx.stroke(); cx.setLineDash([]); }
        if (held != null) {
          let z = RAD[held]; balls.forEach(function (b) { const d = Math.abs(b.x - aim), s = b.r + RAD[held]; if (d < s) z = Math.max(z, b.z + Math.sqrt(s * s - d * d)); });
          cx.strokeStyle = 'rgba(255,255,255,.75)'; cx.lineWidth = 2.5 * dpr; cx.lineCap = 'round'; cx.setLineDash([1, 9 * dpr]); cx.beginPath(); cx.moveTo(px(aim) * dpr, py(HOLD - RAD[held] - 0.1) * dpr); cx.lineTo(px(aim) * dpr, py(Math.min(z, HOLD - 1)) * dpr); cx.stroke(); cx.setLineDash([]);
          cx.globalAlpha = 0.28; pp(held, px(aim), py(Math.min(z, HOLD - 1)), RAD[held], 0, 0, heldM, heldB); cx.globalAlpha = 1;
          const pop = calm ? 1 : Math.min(1, heldT / 0.16); pp(held, px(aim), py(HOLD), RAD[held] * (0.5 + 0.5 * pop * (1 + 0.25 * (1 - pop))), 0, 0, heldM, heldB);
        }
      }
      balls.forEach(function (b) { const bump = b.hot > 0 ? 1 + 0.10 * Math.sin(b.hot * 3.14) : 1; pp(b.l, px(b.x), py(b.z), b.r * bump, b.a, b.hot, b.myst, b.bon); });
      fx.forEach(function (f) {
        const k = f.t / f.d, x = px(f.x) * dpr, y = py(f.z) * dpr; cx.globalAlpha = f.k === 'txt' ? Math.min(1, (1 - k) * 3) : 1 - k * k;
        if (f.k === 'ring') { cx.strokeStyle = '#fff'; cx.lineWidth = (1 - k) * 7 * dpr; cx.beginPath(); cx.arc(x, y, f.r * U * dpr * (0.9 + k * 0.75), 0, 7); cx.stroke(); }
        else if (f.k === 'dot') { cx.fillStyle = f.c; cx.beginPath(); cx.arc(x, y, f.r * U * dpr, 0, 7); cx.fill(); }
        else if (f.k === 'bit') { cx.save(); cx.translate(x, y); cx.rotate(f.a); cx.fillStyle = f.c; cx.fillRect(-f.r * U * dpr, -f.r * U * dpr * 0.6 * Math.cos(f.a * 2), f.r * 2 * U * dpr, f.r * 1.2 * U * dpr * Math.cos(f.a * 2)); cx.restore(); }
        else { const s = f.big * U * dpr * (k < 0.15 ? 0.6 + k / 0.15 * 0.4 : 1); cx.font = '800 ' + s + 'px Gabarito, sans-serif'; cx.textAlign = 'center'; cx.lineJoin = 'round'; cx.lineWidth = s * 0.22; cx.strokeStyle = 'rgba(15,18,45,.85)'; cx.fillStyle = '#fff'; const yy = y - k * 1.1 * U * dpr, m = cx.measureText(f.s).width / 2 + 6 * dpr, xx = Math.max(m, Math.min(cv.width - m, x)); cx.strokeText(f.s, xx, yy); cx.fillText(f.s, xx, yy); }
      });
      cx.globalAlpha = 1;
    }
    let quiet = 0;
    function frame(t) {
      if (dead) return; raf = requestAnimationFrame(frame);
      const dt = Math.min(0.034, (t - last) / 1000 || 0); last = t; if (document.hidden) return;
      advance(dt);
      const busy = fx.length || held == null || heldT < 0.3 || over > 0 || dragging || balls.some(function (b) { return Math.abs(b.vx) + Math.abs(b.vz) + Math.abs(b.w) * 0.3 > 0.35 || b.hot > 0; });
      quiet = busy || dirty ? 0 : quiet + 1; dirty = false; if (quiet < 4) draw();
    }

    // ---- lõpp ----
    function result() { const p = pct(); return { module: 'merge-game', score: score, biggest: names[seen] || '', level: seen + 1, merges: merges, bestChain: bestChain, drops: drops, elapsedSec: Math.round(time), completed: phase === 'end', rewardCode: p ? prefix + p : '', quests: questsDone }; }
    function end(now) {
      if (phase !== 'play') return;
      phase = 'fin'; q('take').hidden = true; sound('miss'); buzz(60);
      const list = balls.slice().sort(function (a, b) { return b.z - a.z; }), gap = calm || now ? 0 : Math.min(70, 1300 / Math.max(1, list.length));
      list.forEach(function (b, i) { setTimeout(function () { if (dead || phase !== 'fin') return; balls = balls.filter(function (x) { return x !== b; }); if (!now) { fx.push({ k: 'ring', x: b.x, z: b.z, r: b.r, t: 0, d: 0.3 }); if (i % 3 === 0) sound('flip'); } dirty = true; }, 350 * (now ? 0 : 1) + i * gap); });
      setTimeout(function () { if (!dead && phase === 'fin') card(); }, now ? 60 : 650 + list.length * gap);
    }
    function card() {
      phase = 'end'; const r = result(), rec = score > best; if (rec) { best = score; try { localStorage.setItem(BEST, String(best)); } catch (_) {} }
      const g = goals[0], o = q('over'); sound('win'); Core.emit(host, 'complete', r, opts.onComplete); o.hidden = false; if (r.rewardCode) Core.emit(host, 'code', { module: 'merge-game', rewardCode: r.rewardCode, score: r.score }, opts.onCode);
      o.innerHTML = '<div class="mg-card" role="dialog" aria-label="Tulemus"><img class="mg-card__ball" src="' + (icons[seen] || '') + '" alt=""><h3>' + (seen === TOP ? big + ' käes!' : rec && score ? 'Sinu uus rekord' : 'Käru sai täis') + '</h3>' + (seen === TOP ? '' : '<p class="mg-card__sub">Suurim pall: ' + esc((names[seen] || '').toLowerCase()) + '</p>') + '<p class="mg-card__score">' + r.score + ' pt</p>' + (r.merges ? '<p class="mg-card__sub">Ühendusi ' + r.merges + (r.bestChain > 1 ? ', parim seeria ×' + r.bestChain : '') + (r.quests ? ', väljakutseid ' + r.quests : '') + '</p>' : '') + (rec ? '' : '<p class="mg-card__sub">Rekord ' + best + ' pt</p>') +
        (r.rewardCode ? '<p class="mg-card__code">Sinu kood <strong>' + esc(r.rewardCode) + '</strong><button type="button" class="mg-copy" data-mg-copy>Kopeeri</button></p>' + (opts.shopUrl ? '<a class="mg-shop" data-mg-shop href="' + esc(opts.shopUrl) + '" target="_blank" rel="noopener">Kasuta poes</a>' : '') : '<p class="mg-card__code">Koodini −' + g.pct + '% jäi ' + (g.score - score) + ' pt</p>') +
        '<div class="mg-card__row"><button type="button" class="mg-go" data-mg-again>Veel üks kord</button><button type="button" class="mg-alt" data-mg-continue>Edetabel</button></div></div>';
      if (seen === TOP) confetti();
    }
    function start() {
      Core.emit(host, 'start', { module: 'merge-game', skin: skin ? opts0.skin || urlSkin() : '' }, opts.onStart);
      balls = []; fx = []; give = 0; hard = 0; bend(); heldM = heldB = 0; sinceB = sinceW = rainN = windS = 0; root.classList.remove('is-windl', 'is-windr'); held = 0; next = 1; aim = 0; cool = 0; score = drops = merges = chain = chainT = bestChain = over = time = acc = 0; seen = 1; shakes = 2; shownPct = 0; phase = 'play'; heldT = 0; thudAt = 0; next2 = pick(); helpOn = false; rescued = false; sinceS = 0; feverT = 0; root.classList.remove('is-fever', 'is-fever-end'); sinceJ = 0; questsDone = 0; quest = null; newQuest(); q('shake').classList.remove('is-help');
      q('over').hidden = true; q('hint').classList.remove('is-off'); paintShake(); paintLine(); paintNext(); add(0); dirty = true;
    }

    // ---- juhtimine ----
    function at(ev) { const r = cart.getBoundingClientRect(); return (ev.clientX - r.left - r.width / 2) / U; }
    function move(ev) { if (phase !== 'play' || (ev.pointerType !== 'mouse' && !dragging)) return; aim = clampAim(at(ev)); dirty = true; }
    function down(ev) { if (phase !== 'play' || ev.button > 0) return; dragging = true; aim = clampAim(at(ev)); dirty = true; }
    function up(ev) { if (!dragging) return; dragging = false; if (ev.type === 'pointerup') drop(at(ev)); }
    function key(ev) { const d = { ArrowLeft: -0.5, ArrowRight: 0.5 }[ev.key]; if (d) { aim = clampAim(aim + d); dirty = true; ev.preventDefault(); } else if (ev.key === ' ' || ev.key === 'ArrowDown' || ev.key === 'Enter') { drop(); ev.preventDefault(); } }
    function fallbackCopy(t) { try { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); document.execCommand('copy'); a.remove(); } catch (_) {} }
    function click(ev) {
      const on = function (k) { return ev.target.closest('[data-mg-' + k + ']'); };
      if (on('copy')) { const code = result().rewardCode, btn = on('copy'), ok = function () { btn.textContent = 'Kopeeritud'; btn.classList.add('is-ok'); setTimeout(function () { btn.textContent = 'Kopeeri'; btn.classList.remove('is-ok'); }, 1800); Core.emit(host, 'codecopy', { module: 'merge-game', rewardCode: code }, opts.onCodeCopy); };
        try { navigator.clipboard.writeText(code).then(ok, function () { fallbackCopy(code); ok(); }); } catch (_) { fallbackCopy(code); ok(); } return; }
      if (on('shop')) { Core.emit(host, 'shopclick', { module: 'merge-game', rewardCode: result().rewardCode }, opts.onShopClick); return; }
      if (on('shake')) shake(); else if (on('new') || on('again')) start(); else if (on('take')) end();
      else if (on('sound')) { if (Core.Sound) q('sound').innerHTML = ICON.sound(Core.Sound.toggle()); }
      else if (on('continue')) { const r = result(); Core.emit(host, 'submit', r, opts.onSubmit); if (typeof opts.onContinue === 'function') opts.onContinue(r); }
    }
    root.addEventListener('click', click); cart.addEventListener('pointerdown', down); cart.addEventListener('keydown', key);
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    const ro = window.ResizeObserver ? new ResizeObserver(fit) : null; if (ro) ro.observe(root); else window.addEventListener('resize', fit);
    start(); fit(); raf = requestAnimationFrame(frame);

    return {
      reset: start, drop: drop, getState: result,
      peek: function () { return { phase: phase, held: held, over: over, balls: balls.map(function (b) { return { l: b.l, x: b.x, z: b.z, r: b.r, v: Math.hypot(b.vx, b.vz) }; }) }; },
      tick: function (sec) { for (let i = 0; i < sec * 60; i += 1) advance(1 / 60); dirty = true; },
      forceWin: function () { if (dead || phase === 'end') return; score = Math.max(score, goals[goals.length - 1].score + 120); seen = TOP; q('score').textContent = score; end(true); },
      destroy: function () {
        if (dead) return; dead = true; cancelAnimationFrame(raf); if (ro) ro.disconnect(); window.removeEventListener('resize', fit);
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
        host.innerHTML = ''; Core.emit(host, 'close', { module: 'merge-game' }, opts.onClose);
      }
    };
  }
  AdModules.MergeGame = Object.freeze({ mount: mount });
})(window);
