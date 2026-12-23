/* Angry Kremlinsi finaal: kindlus on varemetes, rusude otsas läheb vana teler ise käima ja riigitelevisioon näitab „Luikede järve“ (nagu 1991. aastal).
 * Balletti tantsivad ülemused, meie tegelased on publik. Laaditakse alles pärast viimast taset (js/sling-shell.js).
 * SlingFinale.play(canvas, { base, t, rects, audio, onEnd }) -> { stop(), skip() }. Aeg käib muusika taktides (BAR s):
 * 0..4 väikesed luiged, 4..8 pealik katkestab saate ja droon haagib teleri külge, 8..11 teler lendab minema, 11.3 pauk linna taga. */
(function (root) {
  'use strict';
  var BEAT = 0.52, BAR = BEAT * 4, INK = '#341919', T0 = 3.2, ON = 2.3, LIFT = 8, FAR = 10.7, BOOM = 11.25, END = 13.5;
  var TV = { w: 608, h: 705, x0: 72, x1: 432, y0: 298, y1: 594, ax: 303, ay: 185 };   // teleri pilt: ekraan ja antenni jalg
  function ss(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function mix(a, b, k) { return a + (b - a) * k; }
  function back(x) { x = Math.max(0, Math.min(1, x)) - 1; return 1 + 2.2 * x * x * x + 1.2 * x * x; }
  function play(cv, o) {
    var X0 = cv.getContext('2d'), x = X0, T = o.t, dead = false, raf = 0, t0 = 0, W = 0, H = 0, D = 1, R = 30, cx = 0, fl = 0, nar = false, G = 0, last = 0, noise = null, ended = false, sky = null, land = null, tvBack = null, scr = document.createElement('canvas'), sx = scr.getContext('2d'), SW = 480, SH = Math.round(480 * (TV.y1 - TV.y0) / (TV.x1 - TV.x0)), tw = 0, tx = 0, ty = 0, boomed = false, clicked = false, puffs = [], still = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var im = {}; [['city', 'bg/linn'], ['air', 'drone'], ['tv', 'tv-suur'], ['brick', 'block-brick'], ['stone', 'block-stone'], ['wood', 'block-wood']].forEach(function (q) { var i = im[q[0]] = new Image(); i.onload = function () { sky = null; }; i.src = o.base + 'img/' + q[1] + '.webp'; }); var air = im.air;
    var CAST = ['split', 'basic', 'boost', 'heavy', 'bomb'], LITTLE = ['foe-1', 'foe-2', 'foe-3', 'foe-4'], NEWS = ['Tehnilistel põhjustel näitame balletti.', 'Midagi ei juhtunud.', 'Kindlus lammutati plaanipäraselt.', 'Sild on terve, lihtsalt vee all.', 'Kes riiki juhib, selgub pärast vaheaega.'].map(T).join('   ★   ') + '   ★   ', FL = []; for (var fi = 0; fi < 70; fi++) FL.push([Math.random(), Math.random(), 0.4 + Math.random() * 0.8, Math.random() * 6]);
    function mk(w, h, d) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * d)); c.height = Math.max(1, Math.round(h * d)); var g = c.getContext('2d'); g.scale(d, d); return [c, g]; }
    function size() {
      var w = cv.clientWidth, h = cv.clientHeight, d = Math.min(1.5, root.devicePixelRatio || 1); if (w === W && h === H && sky) return; W = w; H = h; D = d; cv.width = Math.round(w * d); cv.height = Math.round(h * d); cx = W / 2; nar = W < H * 0.8;
      if (nar) { tw = Math.min(W * 0.84, H * 0.42); G = H * 0.6; R = (W - 24) / 11.6; fl = G + R * 3; } else { tw = Math.min(H * 0.6, W * 0.36); G = H * 0.8; R = Math.min(H * 0.088, (W - tw * 1.12) / 2 / 6.6); fl = G + R * 0.75; }
      tx = cx; ty = G - tw * 0.1; var k = Math.min(720, tw * (TV.x1 - TV.x0) / TV.w * d * 1.2) / SW; scr.width = Math.round(SW * k); scr.height = Math.round(SH * k); paint();
    }
    function paint() {   // taevas ja maa eraldi: teler lendab nende vahele linna taha
      var q = mk(W, H, D), g = q[1], i, L; sky = q[0]; L = g.createLinearGradient(0, 0, 0, G); L.addColorStop(0, '#232c5c'); L.addColorStop(0.55, '#7a78b8'); L.addColorStop(1, '#efbfb9'); g.fillStyle = L; g.fillRect(0, 0, W, H);
      q = mk(W, H, D); g = q[1]; land = q[0]; var hz = G - tw * 0.02;
      if (im.city.width) { var ch = Math.min(H * 0.42, W * 0.5), cw = ch * im.city.width / im.city.height; g.globalAlpha = 0.92; for (i = -1; i * cw < W; i++) g.drawImage(im.city, i * cw + cx * 0.3, hz - ch + 6, cw + 1, ch); g.globalAlpha = 1; }
      L = g.createLinearGradient(0, hz, 0, H); L.addColorStop(0, '#dfe6f7'); L.addColorStop(0.3, '#f6f9ff'); L.addColorStop(1, '#b9c4e4'); g.fillStyle = L; g.beginPath(); g.moveTo(0, H); g.lineTo(0, hz); for (i = 0; i <= 40; i++) g.lineTo(W * i / 40, hz - Math.sin(i * 0.9) * 3 - Math.sin(i * 0.37) * 4); g.lineTo(W, H); g.fill();
      function beam(m, X, Y, w, a, sq) { var A = im[m]; if (!A.width) return; var h = sq ? w : w / 6; g.save(); g.translate(X, Y); g.rotate(a); g.drawImage(A, sq ? 664 : 0, 348, sq ? 112 : 660, 112, -w / 2, -h / 2, w, h); g.restore(); }   // rida 348: kõige katkisem klots (art/blocks/cut.py)
      var u = tw; [[-1.9, .1, -.5, 'stone'], [1.75, .08, .4, 'brick'], [2.5, .03, -.2, 'stone'], [-2.7, .04, .3, 'brick']].forEach(function (c) { beam(c[3], tx + c[0] * u * 0.62, G - c[1] * u, u * 0.62, c[2]); });
      beam('brick', tx - u * 0.42, G - u * 0.06, u * 0.75, 0.16); beam('stone', tx + u * 0.4, G - u * 0.05, u * 0.8, -0.13); beam('wood', tx - u * 0.12, G - u * 0.045, u * 0.9, -0.04); beam('brick', tx + u * 0.08, G + u * 0.02, u * 0.95, 0.03); beam('wood', tx + u * 0.7, G - u * 0.17, u * 0.6, -1.15); beam('stone', tx - u * 0.72, G - u * 0.02, u * 0.17, 0.4, 1); beam('brick', tx + u * 0.56, G + u * 0.03, u * 0.15, -0.5, 1);
      g.fillStyle = '#f6f9ff'; [[-0.75, 0.34], [-0.2, 0.42], [0.42, 0.4], [0.86, 0.26], [-1.25, 0.3], [1.3, 0.3]].forEach(function (c) { g.beginPath(); g.ellipse(tx + c[0] * u, G + u * 0.1, c[1] * u, u * 0.075, 0, 0, 7); g.fill(); });
      q = mk(SW, SH, 1.4); g = q[1]; tvBack = q[0]; var th = SH * 0.6; L = g.createLinearGradient(0, 0, 0, th); L.addColorStop(0, '#222'); L.addColorStop(1, '#777'); g.fillStyle = L; g.fillRect(0, 0, SW, th); g.fillStyle = '#eee'; g.beginPath(); g.arc(SW * 0.5, SH * 0.24, SH * 0.17, 0, 7); g.fill(); g.fillStyle = '#4c4c4c'; for (i = 0; i < 12; i++) { g.beginPath(); g.moveTo(i * 44 - 20, th); g.lineTo(i * 44 + 8, th - 60 - (i * 37 % 50)); g.lineTo(i * 44 + 36, th); g.fill(); } g.fillStyle = '#9a9a9a'; g.fillRect(0, th - 12, SW, 14); L = g.createLinearGradient(0, th, 0, SH); L.addColorStop(0, '#8a8a8a'); L.addColorStop(1, '#3c3c3c'); g.fillStyle = L; g.fillRect(0, th, SW, SH);
      if (!noise) { noise = document.createElement('canvas'); noise.width = noise.height = 160; var nx = noise.getContext('2d'), id = nx.createImageData(160, 160); for (i = 0; i < id.data.length; i += 4) { var v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } nx.putImageData(id, 0, 0); }
    }
    function snow(a) { x.globalAlpha = a; var z = 2.4 * 160, ox = -Math.random() * z, oy = -Math.random() * z; for (var i = 0; i * z + ox < W; i++) for (var j = 0; j * z + oy < H; j++) x.drawImage(noise, i * z + ox, j * z + oy, z + 1, z + 1); x.globalAlpha = 1; }
    function rig(key, st, r, ang, n, id, look) { if (root.SlingRig) root.SlingRig.draw(x, key, { state: st, t: n, hp: 1, r: r, tension: 0, look: look || { x: 0, y: 0 }, id: 'fin' + id }, x.px, x.py, ang, n); }
    function figure(X, floor, R, key, p, n, id, state, look, hk, noSh) {
      var leg = R * 1.05, hip = floor - leg * (1 - p.sq * 0.55) - p.y * R, fl = floor; if (!noSh) {
      x.fillStyle = 'rgba(30,12,12,' + Math.max(0.05, 0.32 - p.y * 0.1) + ')'; x.beginPath(); x.ellipse(X, fl + 3, Math.max(1, R * (0.85 - p.y * 0.1)), R * 0.13, 0, 0, 7); x.fill(); }
      x.save(); x.translate(X, hip); x.rotate(p.tilt);
      [[-0.2, p.b], [0.2, p.a]].forEach(function (q) {   // jalg: põlv ja roosa baletikinga
        var hx = q[0] * R, len = leg * 0.96, kx = hx + Math.sin(q[1]) * len * 0.5 + (p.sq * 0.35 * R) * (q[0] < 0 ? -1 : 1), ky = Math.cos(q[1]) * len * 0.5 * (1 - p.sq * 0.4), fx = hx + Math.sin(q[1]) * len, fy = Math.cos(q[1]) * len * (1 - p.sq * 0.55), an = Math.atan2(fy - ky, fx - kx);
        x.lineCap = x.lineJoin = 'round'; x.strokeStyle = INK; x.lineWidth = R * 0.24; x.beginPath(); x.moveTo(hx, 0); x.lineTo(kx, ky); x.lineTo(fx, fy); x.stroke(); x.strokeStyle = '#ffe9dc'; x.lineWidth = R * 0.13; x.stroke();
        x.save(); x.translate(fx, fy); x.rotate(an); x.fillStyle = '#f08fae'; x.strokeStyle = INK; x.lineWidth = Math.max(1.5, R * 0.055); x.beginPath(); x.ellipse(-R * 0.05, 0, R * 0.24, R * 0.11, 0, 0, 7); x.fill(); x.stroke(); x.restore();
      });
      var tw = R * (1.28 + 0.12 * Math.min(1, Math.abs(Math.sin(p.spin))) + Math.min(1, p.y) * 0.1), lift = Math.min(1, p.y) * 0.12 - p.sq * 0.05;   // tütü: kaks sakilist kihti, pöördel libisevad voldid
      for (var L = 0; L < 2; L++) { x.beginPath(); for (var j = 0; j <= 26; j++) { var a = j / 26 * Math.PI * 2, rr = 1 + 0.07 * Math.cos(j * Math.PI) - L * 0.2; x.lineTo(Math.cos(a) * tw * rr, -R * 0.1 - L * R * 0.1 + Math.sin(a) * R * (0.3 - L * 0.07 - lift)); } x.closePath(); x.fillStyle = L ? '#ffffff' : '#dfe8fa'; x.fill(); x.lineWidth = Math.max(1.5, R * 0.06); x.strokeStyle = INK; x.stroke(); }
      x.strokeStyle = 'rgba(120,140,190,.6)'; x.lineWidth = Math.max(1, R * 0.035); for (j = 0; j < 9; j++) { a = p.spin + j / 9 * Math.PI * 2; if (Math.sin(a) < -0.1) continue; x.beginPath(); x.moveTo(Math.cos(a) * tw * 0.3, -R * 0.16); x.lineTo(Math.cos(a) * tw * 0.92, -R * 0.1 + Math.sin(a) * R * 0.27); x.stroke(); }
      x.px = X; x.py = hip - R * 0.95; x.translate(0, -R * 0.95); rig(key, state, R * hk, 0, n, id, look); x.restore();
    }
    function say(txt, X, Y, k) {
      if (k <= 0.01) return; var fs = Math.max(14, Math.min(20, R * 0.5)); x.font = fs + 'px "AK Display", Rubik, sans-serif'; var w = x.measureText(txt).width + 26, h = fs * 2.1, mg = 8, bx = Math.max(mg, Math.min(W - w - mg, X - w / 2)); x.save(); x.translate(X, Y); x.scale(k, k); x.translate(-X, -Y);
      x.beginPath(); x.roundRect ? x.roundRect(bx, Y - h - 10, w, h, 12) : x.rect(bx, Y - h - 10, w, h); x.fillStyle = '#fff8e7'; x.strokeStyle = INK; x.lineWidth = 3; x.stroke(); x.fill(); x.beginPath(); x.moveTo(X - 8, Y - 11); x.lineTo(X, Y); x.lineTo(X + 8, Y - 11); x.fill(); x.beginPath(); x.moveTo(X - 8, Y - 10); x.lineTo(X, Y); x.lineTo(X + 8, Y - 10); x.stroke();
      x.fillStyle = '#8e2117'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, bx + w / 2, Y - h / 2 - 9); x.restore(); x.textBaseline = 'alphabetic';
    }
    function pic(k, ax, ay, s) { var r = o.rects[k]; if (air.width && r) x.drawImage(air, r[0], r[1], r[2], r[3], -ax * s, -ay * s, r[2] * s, r[3] * s); }
    function drone(X, Y, tilt, t) {
      var s = R / 62; x.save(); x.translate(X, Y); x.rotate(tilt); [-120, 120].forEach(function (d, i) { x.fillStyle = 'rgba(225,232,242,.45)'; x.beginPath(); x.ellipse(d * s, -75 * s, 62 * s, 7 * s, 0, 0, 7); x.fill(); x.save(); x.translate(d * s, -75 * s); x.scale(Math.cos(t * 47 + i), 1); pic('tiivik', 57, 7, s); x.restore(); }); pic('droon', 140, 79, s); x.restore();
    }
    // väikeste luikede tants: neli ülemust käest kinni, kolmas jääb poole takti võrra maha
    function little(b, n) {
      var r = SW / 10.6, gap = r * 2.36, k = b * 4, inn = ss(0.1, 1.0, b), sway = Math.sin(b * Math.PI / 2) * r * 0.45 * ss(1, 1.3, b), P = [], i, q;
      for (i = 0; i < 4; i++) { var late = i === 2 && b > 1.9 ? 0.5 : 0, u = k * 2 - late, st = Math.floor(u), up = Math.sin((u - st) * Math.PI); P.push([cx + (i - 1.5) * gap - (1 - inn) * (W / 2 + gap * 2.4) + sway, { y: 0.13 * up, sq: 0.12 * (1 - up), tilt: 0.05 * Math.sin((k - late) * Math.PI / 2), spin: k * 0.3, a: st % 2 ? 0.75 * up : 0.05, b: st % 2 ? -0.05 : -0.75 * up }]); }
      for (i = 0; i < 4; i++) { q = P[i]; figure(q[0], fl, r, 'target:' + LITTLE[i], q[1], n + i * 23, LITTLE[i], 'idle', { x: Math.floor(b * 2) % 2 ? 0.9 : -0.9, y: 0 }, 0.98); }
      for (i = 0; i < 3; i++) { var A = P[i], B = P[i + 1], ay = fl - r * 1.35 - A[1].y * r, by = fl - r * 1.35 - B[1].y * r; [[INK, 0.27], ['#f1b795', 0.15]].forEach(function (c) { x.strokeStyle = c[0]; x.lineWidth = r * c[1]; x.lineCap = 'round'; x.beginPath(); x.moveTo(A[0] + r * 0.82, ay); x.quadraticCurveTo((A[0] + B[0]) / 2, Math.max(ay, by) + r * 0.7, B[0] - r * 0.82, by); x.stroke(); }); }
    }
    // ekraani sisu omal lõuendil: joonistatakse värviliselt, siis võetakse värv välja ning lisatakse read ja müra
    function screen(b, t, n) {
      var keep = [W, H, R, cx, fl], k = scr.width / SW; x = sx; W = SW; H = SH; cx = SW / 2; R = 40; fl = SH * 0.83; x.setTransform(k, 0, 0, k, 0, 0); x.globalAlpha = 1;
      var on = t - ON; if (on < 0) { x.fillStyle = '#2a3230'; x.fillRect(0, 0, W, H); }
      else if (on < 0.32) { x.fillStyle = '#0c0e0e'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; var ow = W * ss(0, 0.16, on), oh = 4 + H * ss(0.16, 0.32, on); x.fillRect(cx - ow / 2, H / 2 - oh / 2, ow, oh); }
      else {
        var jit = !still && (b > 7.6 || Math.sin(t * 1.7) > 0.96) ? (Math.random() - 0.5) * (b > 7.6 ? 16 : 8) : 0; x.save(); x.translate(jit, 0);
        if (b < 4.12) { x.drawImage(tvBack, 0, 0, W, H); if (b > 0) little(b, n); }
        else { x.fillStyle = '#6a6a6a'; x.fillRect(-20, 0, W + 40, H); x.fillStyle = '#7e7e7e'; for (var i = 0; i < 7; i++) x.fillRect(i * 80 - 10, 0, 34, H); var r = H * 0.34, sh = b > LIFT ? Math.sin(t * 9) * 10 : 0; x.save(); x.translate(cx + sh, H * 0.5); x.px = cx; x.py = H * 0.5; rig('target:foe-5', b > 7.72 ? 'scared' : 'idle', r, b > LIFT ? Math.sin(t * 7) * 0.12 : 0, n, 'boss', { x: b > 6.9 ? (b > 7.6 ? 0 : -0.8) : 0, y: b > 6.9 ? -0.9 : 0 }); x.restore(); }
        var th = 38; x.fillStyle = '#1c1c1c'; x.fillRect(-20, H - th, W + 40, th); x.font = '21px "AK Display", Rubik, sans-serif'; x.textAlign = 'left'; x.fillStyle = '#fff'; var nw = x.measureText(NEWS).width, nx = -(t * 78) % nw; for (i = 0; i * nw + nx < W; i++) x.fillText(NEWS, i * nw + nx, H - 11); x.restore();
        x.globalCompositeOperation = 'saturation'; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over';
        if (!still) snow(on < 1 ? 0.7 * (1 - ss(0.5, 1, on)) + 0.08 : b > 4.02 && b < 4.24 ? 0.9 : b > 7.6 ? 0.22 : 0.08);
        x.fillStyle = 'rgba(0,0,0,.16)'; for (i = 0; i < H; i += 5) x.fillRect(0, i, W, 2); var ry = (t * 90) % (H * 1.6) - H * 0.3, L = x.createLinearGradient(0, ry, 0, ry + 70); L.addColorStop(0, 'rgba(255,255,255,0)'); L.addColorStop(0.5, 'rgba(255,255,255,.12)'); L.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = L; x.fillRect(0, ry, W, 70); x.fillStyle = 'rgba(120,170,190,.14)'; x.fillRect(0, 0, W, H);
      }
      x = X0; W = keep[0]; H = keep[1]; R = keep[2]; cx = keep[3]; fl = keep[4];
    }
    function tvPath() { var m = 26; x.beginPath(); x.moveTo(TV.x0 + m, TV.y0 + 6); x.quadraticCurveTo((TV.x0 + TV.x1) / 2, TV.y0 - 6, TV.x1 - m, TV.y0 + 6); x.quadraticCurveTo(TV.x1 - 2, TV.y0 + 8, TV.x1 - 2, TV.y0 + m + 8); x.quadraticCurveTo(TV.x1 + 6, (TV.y0 + TV.y1) / 2, TV.x1 - 2, TV.y1 - m - 6); x.quadraticCurveTo(TV.x1 - 4, TV.y1 - 6, TV.x1 - m - 4, TV.y1 - 6); x.quadraticCurveTo((TV.x0 + TV.x1) / 2, TV.y1 + 6, TV.x0 + m, TV.y1 - 6); x.quadraticCurveTo(TV.x0 + 3, TV.y1 - 8, TV.x0 + 2, TV.y1 - m - 6); x.quadraticCurveTo(TV.x0 - 6, (TV.y0 + TV.y1) / 2, TV.x0 + 2, TV.y0 + m + 8); x.quadraticCurveTo(TV.x0 + 2, TV.y0 + 8, TV.x0 + m, TV.y0 + 6); x.closePath(); }
    // teleri asend: seisab rusudel, siis ripub drooni konksu otsas ja kahaneb kaugusse
    function pos(b, t) {
      var s = tw / TV.w, hx = tx, hy = ty - (TV.h - TV.ay) * s, p = { s: s, x: hx, y: hy, a: 0 }; if (b < LIFT) { if (b > 7.7) p.a = Math.sin(t * 30) * 0.008; return p; }
      var u = (b - LIFT) / (FAR - LIFT), e = u * u * (3 - 2 * u), up = ss(0, 0.55, u); if (u > 1) e = up = 1; p.s = s * mix(1, 0.13, ss(0.12, 1, u)); p.x = mix(hx, W * (nar ? 0.8 : 0.84), e); p.y = mix(hy, Math.max(70, G - H * (nar ? 0.36 : 0.5)), up); p.a = Math.sin((b - LIFT) * 5.2) * 0.2 * Math.exp(-(b - LIFT) * 0.35) * ss(0, 0.2, u);
      if (b > FAR) { var d = (b - FAR) * BAR; p.dy = p.y; p.dx = p.x + d * d * W * 0.09; p.y += H * 0.62 * d * d; p.x += d * W * 0.02; p.a = d * 2.4; } return p;
    }
    function tele(p) {
      x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.scale(p.s, p.s); x.translate(-TV.ax, -TV.ay); if (im.tv.width) x.drawImage(im.tv, 0, 0); tvPath(); x.save(); x.clip(); x.drawImage(scr, TV.x0 - 6, TV.y0 - 6, TV.x1 - TV.x0 + 12, TV.y1 - TV.y0 + 12); var L = x.createLinearGradient(TV.x0, TV.y0, TV.x1, TV.y1); L.addColorStop(0, 'rgba(255,255,255,.3)'); L.addColorStop(0.28, 'rgba(255,255,255,.05)'); L.addColorStop(1, 'rgba(0,0,0,.28)'); x.fillStyle = L; x.fillRect(TV.x0 - 6, TV.y0 - 6, 400, 330); x.restore(); x.lineWidth = 7; x.strokeStyle = INK; x.stroke(); x.restore();
    }
    function carrier(b, t, p) {
      if (b < 6.3 || b > 13) return; var k = b < LIFT ? 1 : p.s / (tw / TV.w), Rk = tw * 0.13, arr = ss(6.3, 7.6, b), X = mix(-tw * 0.6, p.x, arr), Y = mix(H * 0.12, p.y - Rk * 1.05, ss(6.7, 7.75, b)); if (b > LIFT) { X = p.dx || p.x; Y = (p.dy || p.y) - Rk * 1.05 * k; }
      var keep = R; R = Rk * k; if (b > LIFT && b < FAR) { x.strokeStyle = '#5a4630'; x.lineWidth = Math.max(1, 4 * k); x.beginPath(); x.moveTo(X, Y + R * 0.9); x.lineTo(p.x, p.y); x.stroke(); } drone(X, Y, b < 7.6 ? 0.14 * (1 - ss(7.2, 7.6, b)) : b > LIFT ? 0.12 : 0, t); R = keep;
      if (o.audio && o.audio.buzz) o.audio.buzz(Math.max(0, Math.min(1, arr * k * 1.1)) * 0.8, 1.4);
    }
    // publik: istuvad lumes ja vaatavad telerit; seeme ja droon juba teavad, mis tuleb
    function crowd(b, t, n, p) {
      var sy = p.y + (TV.y0 + 150 - TV.ay) * p.s, L = nar ? [-4.55, -2.3, 0, 2.3, 4.55] : [-1, -1, -1, 1, 1], pos0 = [];
      CAST.forEach(function (k, i) {
        var X = nar ? cx + L[i] * R : L[i] < 0 ? cx - tw * 0.56 - R * (1.15 + (2 - i) * 2.2) : cx + tw * 0.56 + R * (1.3 + (i - 3) * 2.35), Y = fl + (nar ? (i % 2 ? R * 0.35 : 0) : [R * 0.5, 0, R * 0.35, R * 0.1, R * 0.5][i]), joy = b > BOOM + 0.12, hop = joy && !still ? Math.abs(Math.sin((b * 4 + i * 0.3) * Math.PI)) * R * 0.55 : 0, dx = p.x - X, dy = sy - (Y - R), d = Math.hypot(dx, dy) || 1, look = { x: dx / d, y: dy / d };
        if (b > 4.0 && b < 4.2 || b > 7.0 && b < 7.35) look = { x: i % 2 ? -0.9 : 0.9, y: 0 };   // vaatavad korraks üksteisele otsa
        x.fillStyle = 'rgba(60,70,120,.28)'; x.beginPath(); x.ellipse(X, Y + 2, R * 0.95, R * 0.17, 0, 0, 7); x.fill(); x.save(); x.translate(X, Y - R - hop); x.px = X; x.py = Y - R - hop; rig('projectile:' + k, joy ? 'cheer' : 'idle', R * 0.96, 0, n + i * 37, i, look); x.restore(); pos0.push([X, Y - R * 2.05]);
      });
      function item(k, X, Y, s) { var r = o.rects[k]; x.save(); x.translate(X, Y); pic(k, r[2] / 2, r[3], s); x.restore(); }
      if (nar) { item('arbuus', cx - R * 3.4, fl + R * 1.5, R / 95); item('purk', cx + R * 3.5, fl + R * 1.55, R / 100); } else { item('arbuus', pos0[1][0] + R * 1.1, fl + R * 0.75, R / 95); item('purk', pos0[3][0] + R * 1.15, fl + R * 0.85, R / 100); }
      function q(i, txt, a, z) { var f = pos0[i]; say(T(txt), f[0], f[1] - (i === 2 ? R * 0.75 : i === 0 || i === 3 ? R * 0.3 : 0), back(ss(a, a + 0.13, b)) * (1 - ss(z - 0.1, z, b))); }
      q(3, 'Kas see on kordus?', 2.25, 3.05); q(2, 'Need pole luiged.', 3.15, 4.1); q(1, 'Jälle tema.', 6.25, 7.0); q(0, 'Parim saade üldse.', 11.7, 13.1);
    }
    function frame(now) {
      if (dead) return; raf = root.requestAnimationFrame(frame); size(); if (!t0) t0 = last = now; var t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000), n = Math.floor(t * 60), b = (t - T0) / BAR, i, L; last = now; x = X0; x.setTransform(D, 0, 0, D, 0, 0); x.globalAlpha = 1;
      if (t < 0.7) { x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(16,18,40,' + ss(0, 0.65, t) + ')'; x.fillRect(0, 0, W, H); x.save(); x.globalAlpha = 0; x.translate(-999, -999); x.px = x.py = -999; LITTLE.concat('foe-5').forEach(function (k) { rig('target:' + k, 'idle', R, 0, n, k === 'foe-5' ? 'boss' : k); }); CAST.forEach(function (k, i) { rig('projectile:' + k, 'idle', R, 0, n, i); }); x.restore(); return; }
      if (t > ON && !clicked) { clicked = true; if (o.audio) o.audio.play('ui:main', 0.8); }
      var p = pos(b, t), gone = b > BOOM; if (!gone) screen(b, t, n);
      // kaamera: sõidab teleri ligi, kui seal midagi toimub, ja publiku juurde tagasi, kui keegi räägib
      var zk = ss(0.05, 0.85, b) - ss(1.85, 2.35, b) + ss(4.05, 4.7, b) - ss(5.75, 6.3, b), Z = 1 + (nar ? 0.28 : 0.85) * zk, zx = p.x - tw * 0.08, zy = G - tw * (nar ? 0.45 : 0.5); x.save(); x.translate(mix(zx, cx, zk), mix(zy, H * (nar ? 0.42 : 0.5), zk)); x.scale(Z, Z); x.translate(-zx, -zy);
      x.drawImage(sky, 0, 0, W, H); x.fillStyle = '#fff6d8'; x.globalAlpha = 0.9; x.beginPath(); x.arc(W * (nar ? 0.24 : 0.17), H * 0.17, Math.min(W, H) * 0.055, 0, 7); x.fill(); x.globalAlpha = 1;
      var behind = b > LIFT + 1.6; if (behind && !gone) { tele(p); } if (behind) carrier(b, t, p);
      if (gone && b < BOOM + 1) { var k = b - BOOM, bx = p.x, by = G - H * 0.16, g0 = x.createRadialGradient(bx, by, 0, bx, by, H * 0.5); g0.addColorStop(0, 'rgba(255,214,120,' + 0.95 * Math.exp(-k * 5) + ')'); g0.addColorStop(1, 'rgba(255,170,90,0)'); x.fillStyle = g0; x.fillRect(0, 0, W, G); if (!boomed) { boomed = true; if (o.audio) o.audio.play('blast', 0.45); for (i = 0; i < 16; i++) puffs.push([bx + (Math.random() - 0.5) * H * 0.1, by, (Math.random() - 0.5) * H * 0.12, -H * (0.08 + Math.random() * 0.2), 0, 0.5 + Math.random()]); } }
      for (i = puffs.length - 1; i >= 0; i--) { var f = puffs[i]; f[4] += dt; f[0] += f[2] * dt; f[1] += f[3] * dt; f[2] *= 1 - dt * 1.2; f[3] *= 1 - dt * 1.4; var a = Math.max(0, 0.4 - f[4] * 0.1); if (a <= 0) { puffs.splice(i, 1); continue; } x.fillStyle = 'rgba(70,60,92,' + a + ')'; x.beginPath(); x.arc(f[0], f[1], H * 0.02 * f[5] * (1 + f[4] * 1.4), 0, 7); x.fill(); }
      x.drawImage(land, 0, 0, W, H);
      [[-0.95, 0.9], [1.45, 0.6], [-2.1, 0.7]].forEach(function (c, j) { for (var m = 0; m < 7; m++) { var u = (t * 0.09 + m / 7 + j * 0.21) % 1; x.fillStyle = 'rgba(78,72,104,' + 0.3 * (1 - u) * Math.min(1, u * 8) + ')'; x.beginPath(); x.arc(tx + c[0] * tw * 0.75 + u * u * tw * 0.35 + Math.sin(u * 7 + j) * 5, G - tw * 0.1 - u * H * 0.42, tw * (0.025 + u * 0.09) * c[1], 0, 7); x.fill(); } });
      if (!behind) tele(p);
      if (t > ON + 0.2 && b < LIFT + 1.2) { var gl = (0.2 + 0.05 * Math.sin(t * 17) + 0.04 * Math.sin(t * 7.3)) * (1 - ss(LIFT, LIFT + 1.2, b)); x.save(); x.globalCompositeOperation = 'lighter'; L = x.createRadialGradient(cx, G, tw * 0.05, cx, G, tw * 1.1); L.addColorStop(0, 'rgba(190,225,255,' + gl + ')'); L.addColorStop(1, 'rgba(190,225,255,0)'); x.fillStyle = L; x.fillRect(0, G - tw * 0.1, W, H); x.restore(); }
      crowd(b, t, n, gone ? { x: p.x, y: G - H * 0.16, s: 0 } : p);
      if (!behind) carrier(b, t, p);
      x.restore();
      function tvSay(txt, a, z) { say(T(txt), mix(zx, cx, zk) + (p.x - tw * 0.08 - zx) * Z, mix(zy, H * (nar ? 0.42 : 0.5), zk) + (p.y + (TV.y0 - TV.ay) * p.s + 8 - zy) * Z, back(ss(a, a + 0.13, b)) * (1 - ss(z - 0.1, z, b))); }
      tvSay('Kõik on plaanipärane!', 4.45, 5.05); tvSay('Kus mu pressisekretär on?', 5.15, 6.0); tvSay('Pange maha! See on riigi vara!', LIFT + 0.12, LIFT + 1.35);
      x.fillStyle = '#fff'; FL.forEach(function (q) { var y = ((q[1] + t * 0.05 * q[2]) % 1) * H; x.globalAlpha = 0.8; x.beginPath(); x.arc(((q[0] + Math.sin(t * 0.5 + q[3]) * 0.015 + 1) % 1) * W, y, 1.3 + q[2] * 1.9, 0, 7); x.fill(); }); x.globalAlpha = 1;
      if (t < 1.6) { x.fillStyle = 'rgba(16,18,40,' + (1 - ss(0.7, 1.6, t)) + ')'; x.fillRect(0, 0, W, H); }
      if (b > END) end();
    }
    function end() { if (ended) return; ended = true; if (o.audio && o.audio.buzz) o.audio.buzz(0, 1); if (o.onEnd) o.onEnd(); }
    size(); raf = root.requestAnimationFrame(frame); if (o.audio && o.audio.ballet) o.audio.ballet(true, T0, BEAT, o.base + 'snd/finaal.mp3');
    return { stop: function () { dead = true; root.cancelAnimationFrame(raf); if (o.audio && o.audio.ballet) { o.audio.ballet(false); o.audio.buzz(0, 1); } }, skip: function () { if (ended || !t0) return; if ((last - t0) / 1000 < T0 + BAR * (END - 0.6)) { t0 = last - (T0 + BAR * (END - 0.6)) * 1000; if (o.audio && o.audio.ballet) o.audio.ballet(false); } }, get ended() { return ended; }, seek: function (b) { t0 = last - (T0 + BAR * b) * 1000; } };
  }
  root.SlingFinale = { play: play };
})(window);
