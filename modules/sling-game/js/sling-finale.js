/* Angry Kremlinsi finaal: kindlus on varemetes, rusude otsas läheb vana teler ise käima ja riigitelevisioon näitab „Luikede järve“ (nagu 1991. aastal).
 * Balletti tantsivad ülemused, meie tegelased on publik. Laaditakse alles pärast viimast taset (js/sling-shell.js).
 * SlingFinale.play(canvas, { base, t, rects, audio, onEnd }) -> { stop(), skip() }. Aeg käib muusika taktides (BAR s):
 * 0..4 väikesed luiged, 4..8 pealik katkestab saate ja droon haagib teleri külge, 8..11 teler lendab minema, 11.3 pauk linna taga,
 * 12.35 teler kukub puruks tagasi rusude otsa ja räägib ikka edasi. */
(function (root) {
  'use strict';
  var BEAT = 0.52, BAR = BEAT * 4, INK = '#341919', T0 = 3.2, ON = 2.3, LIFT = 8, FAR = 10.7, BOOM = 11.25, HIT = 12.35, DROP = 13.92, END = 16.5;
  var TV = { w: 608, h: 705, x0: 72, x1: 432, y0: 298, y1: 594, ax: 303, ay: 185 };   // teleri pilt: ekraan ja antenni jalg
  // tantsija osad atlases: [x, y, w, h, ülemine liigend x, y, alumine liigend x, y], kirjutab art/ballet/cut.py
  var KEHA = /*<KEHA>*/{"keha":[0,0,134,172,69.3,16.4,69.3,163.4],"kasi":[138,0,45,126,18.0,14.1,19.5,72.6],"reis":[187,0,51,123,24.6,17.1,26.1,99.6],"saar":[242,0,41,119,26.7,20.7,22.8,109.2],"olavars":[287,0,47,118,24.3,18.0,18.3,100.5],"kinga":[338,0,47,117,20.4,11.4,18.0,113.4],"tutuyles":[0,176,243,107,121.8,34.0,121.8,82.3],"saabas":[247,176,109,106,39.9,17.4,39.9,102.0],"tutu":[0,287,251,102,126.4,19.7,126.4,76.4],"pael":[255,287,117,101,61.2,29.9,61.2,71.3],"kaed":[376,287,104,94,19.2,20.4,85.8,19.8]}/*</KEHA>*/;
  // kulissid ja rekvisiidid (img/finaal.webp), kirjutab art/props3/cut.py
  var KU = /*<KULISS>*/{"pult":[0,0,300,409],"post":[304,0,332,391],"puru":[0,413,527,361],"silt":[531,413,300,328],"rusud":[0,778,1100,294],"torn":[0,1076,380,291],"tuli":[384,1076,250,280],"puu":[638,1076,170,240],"kuppel":[0,1371,400,235],"luik":[404,1371,250,233],"purk":[658,1371,125,223],"pink":[0,1610,420,212],"tuutu":[424,1610,120,208],"arbuus":[548,1610,200,182],"arbuus1":[752,1610,200,181],"muts":[0,1826,500,164],"pistik":[504,1826,130,97]}/*</KULISS>*/;
  function ss(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function mix(a, b, k) { return a + (b - a) * k; }
  function back(x) { x = Math.max(0, Math.min(1, x)) - 1; return 1 + 2.2 * x * x * x + 1.2 * x * x; }
  function play(cv, o) {
    var X0 = cv.getContext('2d'), x = X0, T = o.t, dead = false, raf = 0, t0 = 0, W = 0, H = 0, D = 1, R = 30, cx = 0, fl = 0, nar = false, G = 0, last = 0, camY = 0, plk = null, noise = null, ended = false, sky = null, land = null, tvBack = null, scr = document.createElement('canvas'), sx = scr.getContext('2d'), SW = 480, SH = Math.round(480 * (TV.y1 - TV.y0) / (TV.x1 - TV.x0)), tw = 0, tx = 0, ty = 0, boomed = false, POST = [0, 0], clicked = false, puffs = [], chunks = [], cap = 1, quake = 0, evn = 0, still = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var im = {}; [['city', 'bg/linn'], ['air', 'drone'], ['tv', 'tv-suur'], ['keha', 'ballett'], ['ku', 'finaal'], ['leek', 'leek']].forEach(function (q) { var i = im[q[0]] = new Image(); i.onload = function () { sky = null; plk = null; }; i.src = o.base + 'img/' + q[1] + '.webp'; }); var air = im.air;
    var CAST = ['split', 'basic', 'boost', 'heavy', 'bomb'], LITTLE = ['foe-1', 'foe-2', 'foe-3', 'foe-4'], NEWS = ['Tehnilistel põhjustel näitame balletti.', 'Eile ei juhtunud midagi. Täna jälle.', 'Kindlus lammutati plaanipäraselt.', 'Homsed valimised lõppesid eile.', 'Sild on terve, lihtsalt vee all.', 'Kes riiki juhib, selgub pärast vaheaega.'].map(T).join('   ★   ') + '   ★   ', FL = []; for (var fi = 0; fi < 70; fi++) FL.push([Math.random(), Math.random(), 0.4 + Math.random() * 0.8, Math.random() * 6]);
    var KC = {}; function kc(k, w) {   // osa omal väikesel lõuendil, umbes kasutatavas mõõdus: suure atlase skaleerimine igas kaadris on kallis
      var r = KU[k], m = Math.min(1, Math.max(0.2, Math.ceil(w * D / r[2] * 5) / 5)), key = k + m, c = KC[key]; if (c) return c;
      c = KC[key] = document.createElement('canvas'); c.width = Math.max(1, Math.round(r[2] * m)); c.height = Math.max(1, Math.round(r[3] * m)); var g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im.ku, r[0], r[1], r[2], r[3], 0, 0, c.width, c.height); return c;
    }
    function kul(g, k, X, Y, w, ax, ay, a, flip, q) { var r = KU[k]; if (!im.ku.width || !r) return; var h = w * r[3] / r[2]; g.save(); g.translate(X, Y); if (a) g.rotate(a); if (flip) g.scale(-1, 1); g.drawImage(kc(k, q || w), -w * ax, -h * ay, w, h); g.restore(); }   // rekvisiit, ankur kasti osana
    function mk(w, h, d) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * d)); c.height = Math.max(1, Math.round(h * d)); var g = c.getContext('2d'); g.scale(d, d); return [c, g]; }
    function size() {
      var w = cv.clientWidth, h = cv.clientHeight, d = Math.min(1.5, root.devicePixelRatio || 1); if (w === W && h === H && sky) return; W = w; H = h; D = d; cv.width = Math.round(w * d); cv.height = Math.round(h * d); cx = W / 2; nar = W < H * 0.8;
      if (nar) { tw = Math.min(W * 0.84, H * 0.42); G = H * 0.6; R = (W - 24) / 11.6; fl = G + R * 3; } else { tw = Math.min(H * 0.57, W * 0.4); G = H * 0.8; R = Math.min(H * 0.085, (W - tw * 1.12) / 2 / 6.6); fl = G + R * 0.75; }
      tx = cx; ty = G - tw * 0.1; POST = [tx + tw * (nar ? 0.62 : 0.98), G + tw * 0.1]; var k = Math.min(720, tw * (TV.x1 - TV.x0) / TV.w * d * 1.2) / SW; scr.width = Math.round(SW * k); scr.height = Math.round(SH * k); paint();
    }
    function paint() { plk = null; LT = null;   // taevas ja maa eraldi: teler lendab nende vahele linna taha
      var q = mk(W, H, D), g = q[1], i, L; sky = q[0]; L = g.createLinearGradient(0, 0, 0, G); L.addColorStop(0, '#232c5c'); L.addColorStop(0.55, '#7a78b8'); L.addColorStop(1, '#efbfb9'); g.fillStyle = L; g.fillRect(0, 0, W, H);
      q = mk(W, H, D * 1.25); g = q[1]; land = q[0]; var hz = G - tw * 0.02;
      if (im.city.width) { var ch = Math.min(H * 0.42, W * 0.5), cw = ch * im.city.width / im.city.height; g.globalAlpha = 0.92; for (i = -1; i * cw < W; i++) g.drawImage(im.city, i * cw + cx * 0.3, hz - ch + 6, cw + 1, ch); g.globalAlpha = 1; }
      L = g.createLinearGradient(0, hz, 0, H); L.addColorStop(0, '#dfe6f7'); L.addColorStop(0.3, '#f6f9ff'); L.addColorStop(1, '#b9c4e4'); g.fillStyle = L; g.beginPath(); g.moveTo(0, H); g.lineTo(0, hz); for (i = 0; i <= 40; i++) g.lineTo(W * i / 40, hz - Math.sin(i * 0.9) * 3 - Math.sin(i * 0.37) * 4); g.lineTo(W, H); g.fill();
      var u = tw; if (!nar) { kul(g, 'torn', tx + u * 1.42, G + u * 0.06, u * 0.62, 0.5, 1); kul(g, 'kuppel', tx - u * 1.28, G + u * 0.08, u * 0.72, 0.5, 1); }
      kul(g, 'post', POST[0], POST[1], u * 0.72, 0.31, 1); kul(g, 'rusud', tx, G + u * 0.3, u * 2.04, 0.5, 1);
      q = mk(SW, SH, 1.4); g = q[1]; tvBack = q[0]; var th = SH * 0.6; L = g.createLinearGradient(0, 0, 0, th); L.addColorStop(0, '#222'); L.addColorStop(1, '#777'); g.fillStyle = L; g.fillRect(0, 0, SW, th); g.fillStyle = '#eee'; g.beginPath(); g.arc(SW * 0.5, SH * 0.24, SH * 0.17, 0, 7); g.fill(); g.fillStyle = '#4c4c4c'; for (i = 0; i < 12; i++) { g.beginPath(); g.moveTo(i * 44 - 20, th); g.lineTo(i * 44 + 8, th - 60 - (i * 37 % 50)); g.lineTo(i * 44 + 36, th); g.fill(); } g.fillStyle = '#9a9a9a'; g.fillRect(0, th - 12, SW, 14); L = g.createLinearGradient(0, th, 0, SH); L.addColorStop(0, '#8a8a8a'); L.addColorStop(1, '#3c3c3c'); g.fillStyle = L; g.fillRect(0, th, SW, SH); kul(g, 'puu', SW * 0.1, SH * 0.72, SW * 0.24, 0.5, 1); kul(g, 'puu', SW * 0.9, SH * 0.72, SW * 0.24, 0.5, 1, 0, true);
      if (!noise) { noise = document.createElement('canvas'); noise.width = noise.height = 160; var nx = noise.getContext('2d'), id = nx.createImageData(160, 160); for (i = 0; i < id.data.length; i += 4) { var v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } nx.putImageData(id, 0, 0); }
    }
    function snow(a) { x.globalAlpha = a; var z = 2.4 * 160, ox = -Math.random() * z, oy = -Math.random() * z; for (var i = 0; i * z + ox < W; i++) for (var j = 0; j * z + oy < H; j++) x.drawImage(noise, i * z + ox, j * z + oy, z + 1, z + 1); x.globalAlpha = 1; }
    function rig(key, st, r, ang, n, id, look) { if (root.SlingRig) root.SlingRig.draw(x, key, { state: st, t: n, hp: 1, r: r, tension: 0, look: look || { x: 0, y: 0 }, id: 'fin' + id }, x.px, x.py, ang, n); }
    /* Paberist tantsija: osad on ühendatud liigendites, põlved ja küünarnukid arvutab kahe lüli valem. Mõõdud on pea raadiuses r.
     * p = step() tulemus; F = tugi maas. Tagastab õlgade asukoha, et käed saaks ridade vahel ühendada. */
    var UL = 0.85, LL = 0.87, SH_ = 0.62, AU = 0.66, AF = 0.62, HIP = 2.38;
    function part(k, X, Y, a, s0, sy, flip) { var q = KEHA[k]; x.save(); x.translate(X, Y); x.rotate(a); x.scale(flip ? -s0 : s0, sy == null ? s0 : sy); x.drawImage(im.keha, q[0], q[1], q[2], q[3], -q[4], -q[5], q[2], q[3]); x.restore(); }
    function limb(k, A, B, th, flip) {   // osa venib täpselt kahe liigendi vahele, paksus jääb samaks
      var q = KEHA[k], dx = q[6] - q[4], dy = q[7] - q[5], L = Math.hypot(dx, dy), d = Math.hypot(B[0] - A[0], B[1] - A[1]) || 0.01, a0 = Math.atan2(dy, dx) - Math.PI / 2; if (flip) a0 = -a0;
      part(k, A[0], A[1], Math.atan2(B[1] - A[1], B[0] - A[0]) - Math.PI / 2 - a0, th, d / L, flip);
    }
    function joint(A, B, l1, l2, side) { var dx = B[0] - A[0], dy = B[1] - A[1], d = Math.max(0.01, Math.min(l1 + l2 - 0.01, Math.hypot(dx, dy))), a = Math.atan2(dy, dx), c = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))); return [[A[0] + Math.cos(a + side * c) * l1, A[1] + Math.sin(a + side * c) * l1], [A[0] + Math.cos(a) * d, A[1] + Math.sin(a) * d]]; }
    function foot(q, X, hy, F, r, tilt) { var dx = q[0] * r, dy = F - (q[1] + SH_) * r - hy, c = Math.cos(tilt), z = Math.sin(tilt); return [(dx * c + dy * z) / r, (-dx * z + dy * c) / r]; }   // varvas maailmas -> hüppeliiges puusa teljestikus
    function dancer(X, F, r, key, p, n, id, state, look) {
      var boots = id === 'foe-3', dn = p.down || 0, hy = F - r * (HIP * (1 - 0.2 * p.sq) + p.y) + dn * r * (HIP - 0.95), LS = r * 0.0105, fl0 = Math.max(p.fl || 0, dn);
      x.fillStyle = 'rgba(20,20,20,' + Math.max(0.08, 0.38 - p.y * 0.2) + ')'; x.beginPath(); x.ellipse(X + dn * r * 0.9, F + 2, r * (1.0 + dn * 0.9), r * 0.13, 0, 0, 7); x.fill();
      x.save(); x.translate(X, hy); x.rotate(p.tilt);
      var ank = HIP * (1 - 0.2 * p.sq) - SH_;   // hüppeliigese kõrgus puusast seistes
      [[-1, p.b], [1, p.a]].forEach(function (q) {
        var s1 = q[0], up = Math.min(1, Math.abs(q[1])), H = [s1 * 0.24 * r, 0.12 * r], stand = [s1 * (0.2 + 0.22 * p.sq), ank], pass = [s1 * 0.02, ank * 0.62], g = ss(0, 1, up), T0_ = p.ft ? foot(p.ft[s1 < 0 ? 0 : 1], X, hy, F, r, p.tilt) : [mix(stand[0], pass[0], g), mix(stand[1], pass[1], g)], ang = q[1], T1 = [s1 * 0.24 + Math.sin(ang) * (UL + LL) * 0.96, 0.12 + Math.cos(ang) * (UL + LL) * 0.96];
        var T_ = [mix(T0_[0], T1[0], fl0) * r, mix(T0_[1], T1[1], fl0) * r], K = joint(H, T_, UL * r, LL * r, -s1), kn = K[0], an = K[1], sa = Math.atan2(an[1] - kn[1], an[0] - kn[0]) - Math.PI / 2;
        limb('reis', H, kn, LS * 0.92, s1 < 0); if (!boots) limb('saar', kn, an, LS * 0.92, s1 < 0);
        var fa = p.ft ? mix(-p.tilt * 0.9, sa * 0.85, Math.max(ss(0.04, 0.5, p.ft[s1 < 0 ? 0 : 1][1]), fl0)) : mix(0, sa * 0.8, Math.max(g, fl0)); if (boots) { limb('saar', kn, an, LS * 0.92, s1 < 0); part('saabas', an[0], an[1] - r * 0.06, fa, LS * 0.8, null, s1 < 0); } else part('kinga', an[0], an[1] - r * 0.02, fa, LS * 0.72, null, s1 < 0);
      });
      var ts = r * 0.0112, tl = p.tl || 0; part(p.tu ? 'tutuyles' : 'tutu', 0, -r * 0.2, 0, ts, ts * (1 + tl), id === 'foe-2' || id === 'foe-4');
      var bs = r * 0.0103, br = 1 + 0.015 * Math.sin(n * 0.07 + X); part('keha', 0, -r * 1.42 + p.sq * r * 0.05, 0, bs * (2 - br), bs * br, id === 'foe-1' || id === 'foe-3');
      var c = Math.cos(p.tilt), z = Math.sin(p.tilt); function world(ax, ay) { return [X + ax * c - ay * z, hy + ax * z + ay * c]; }
      var out = { l: world(-0.42 * r, -r * 1.12), r: world(0.42 * r, -r * 1.12), head: function () { x.save(); x.translate(X, hy); x.rotate(p.tilt); x.translate(0, -r * 1.52); x.rotate(p.hd || 0); x.translate(0, -r * 0.72); x.px = X; x.py = hy - r * 2.2; rig(key, state, r, 0, n, id, look); if (id !== 'foe-3') part('pael', -r * 0.02, -r * 1.4, 0, r * 0.0152, r * 0.0126); x.restore(); } };
      x.restore(); return out;
    }
    function arm(S, T_, r, side, free) {   // õlast randmeni; free = lahtine käsi labaga
      var K = joint(S, T_, AU * r, AF * r, side), LS = r * 0.0098; if (free) limb('kasi', K[0], K[1], LS, side > 0); else { var q = KEHA.kasi, keep = q[3]; q[3] = q[7] + 6; limb('kasi', K[0], K[1], LS, side > 0); q[3] = keep; } limb('olavars', S, K[0], LS, side > 0); return K[1];
    }
    function say(txt, X, Y, k, side) {
      if (k <= 0.01) return; var fs = Math.max(14, Math.min(20, R * 0.5)); x.font = fs + 'px "AK Display", Rubik, sans-serif'; var L = [txt], mg = 8, i;
      if (x.measureText(txt).width > (side ? fs * 10 : Math.min(W * 0.62, fs * 15))) { var ws = txt.split(' '), bestD = 1e9; for (i = 1; i < ws.length; i++) { var a0 = ws.slice(0, i).join(' '), b0 = ws.slice(i).join(' '), dd = Math.max(x.measureText(a0).width, x.measureText(b0).width) - (/[.?!]$/.test(a0) ? fs * 2 : 0); if (dd < bestD) { bestD = dd; L = [a0, b0]; } } }
      var w = Math.max.apply(null, L.map(function (q) { return x.measureText(q).width; })) + 26, h = fs * (0.9 + 1.2 * L.length), bx = Math.max(mg, Math.min(W - w - mg, X - w / 2)); X = Math.max(bx + 20, Math.min(bx + w - 20, X)); x.save(); x.translate(X, Y); x.scale(k, k); x.translate(-X, -Y);
      if (side) { bx = X + 13; Y += h / 2 + 10; x.beginPath(); x.roundRect ? x.roundRect(bx, Y - h - 10, w, h, 12) : x.rect(bx, Y - h - 10, w, h); x.fillStyle = '#fff8e7'; x.strokeStyle = '#5a3423'; x.lineWidth = 2; x.stroke(); x.fill(); var my = Y - h / 2 - 10; x.beginPath(); x.moveTo(bx + 1, my - 8); x.lineTo(X, my); x.lineTo(bx + 1, my + 8); x.fill(); x.beginPath(); x.moveTo(bx, my - 8); x.lineTo(X, my); x.lineTo(bx, my + 8); x.stroke(); } else {
      x.beginPath(); x.roundRect ? x.roundRect(bx, Y - h - 10, w, h, 12) : x.rect(bx, Y - h - 10, w, h); x.fillStyle = '#fff8e7'; x.strokeStyle = '#5a3423'; x.lineWidth = 2; x.stroke(); x.fill(); x.beginPath(); x.moveTo(X - 8, Y - 11); x.lineTo(X, Y); x.lineTo(X + 8, Y - 11); x.fill(); x.beginPath(); x.moveTo(X - 8, Y - 10); x.lineTo(X, Y); x.lineTo(X + 8, Y - 10); x.stroke(); }
      x.fillStyle = '#8e2117'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (i = 0; i < L.length; i++) x.fillText(L[i], bx + w / 2, Y - h / 2 - 9 + (i - (L.length - 1) / 2) * fs * 1.2); x.restore(); x.textBaseline = 'alphabetic';
    }
    function pic(k, ax, ay, s) { var r = o.rects[k]; if (air.width && r) x.drawImage(air, r[0], r[1], r[2], r[3], -ax * s, -ay * s, r[2] * s, r[3] * s); }
    function drone(X, Y, tilt, t) {
      var s = R / 62; x.save(); x.translate(X, Y); x.rotate(tilt); [-120, 120].forEach(function (d, i) { x.fillStyle = 'rgba(225,232,242,.45)'; x.beginPath(); x.ellipse(d * s, -75 * s, 62 * s, 7 * s, 0, 0, 7); x.fill(); x.save(); x.translate(d * s, -75 * s); x.scale(Math.cos(t * 47 + i), 1); pic('tiivik', 57, 7, s); x.restore(); }); pic('droon', 140, 79, s); x.restore();
    }
    /* Väikeste luikede tants (taktid 0..4): sissetulek, sünkroonis jalatõsted, kolmas jääb maha ja teda sikutatakse, lõpuks komistab ja rida vajub nagu doomino.
     * Põhi- ja vaheasendid lähevad üle sujuvalt; pea, seelik ja käed järgnevad kehale väikese viitega. */
    // Rida liigub sammudega: tugijalg seisab maas paigal, keha läheb temast üle, vaba jalg käib põlve kõrgusel läbi. Iga 4. löök on suur jalaheide.
    var STR = [2.1, 2.1, 2.1, 1.5, .5, .5, .5, 0, -.5, -.5, -.5, 0, .4, .2, 0, 0, 0, 0];   // sammu pikkus löögi kaupa (r)
    var SUM = [0]; STR.forEach(function (v) { SUM.push(SUM[SUM.length - 1] + v); }); var ALL = SUM[4] + 0.75;
    function ease(f, a, z) { f = Math.max(0, Math.min(1, (f - a) / (z - a))); return f < 0.5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2; }
    function rowX(u) { u = Math.max(0, Math.min(16.99, u)); var n = Math.floor(u); return SUM[n] + STR[n] * ease(u - n, 0.05, 0.8) - ALL; }
    function step(b, i) {   // üks tantsija ajahetkel b; p.rx = keha asukoht reas (r)
      var late = i === 2 ? 0.42 * ss(1.9, 2.1, b) * (1 - ss(2.92, 3.04, b)) : 0, u = Math.max(0, b * 4 - late), n = Math.floor(u), f = u - n, s = n % 2 ? 1 : -1, X = rowX(u), dir = STR[Math.min(17, n)] || (n < 8 ? 1 : -1), kick = n % 4 === 3 && n < 12, wrong = i === 2 && n === 9;
      if (wrong) { s = -s; }
      var up = ease(f, 0, 0.3) * (1 - ease(f, 0.68, 1)), hold = ease(f, 0.02, 0.34) * (1 - ease(f, 0.62, 0.98));   // kiirelt poosi, hoiab, pehmelt alla
      function plant(m) { return rowX(m + 0.5) + (m % 2 ? 1 : -1) * 0.16; }
      var P0 = plant(n) - X, F0 = [P0, 0], fr0 = plant(n - 1) - X, fr1 = plant(n + 1) - X, e = ease(f, 0.05, 0.95), F1 = [mix(fr0, fr1, e), 0];
      if (kick) { F1 = [mix(F1[0], -s * 1.75, hold), 1.35 * hold]; } else { F1 = [mix(F1[0], P0 - s * 0.16, hold * 0.85), 0.92 * hold]; }   // heide küljele või varvas põlve juures
      var p = { x: 0, y: 0, rx: X, sq: 0.62 * (1 - up), tilt: 0, a: 0, b: 0, hd: 0, tl: 0, ft: s < 0 ? [F0, F1] : [F1, F0] };
      p.tilt = (kick ? 0.13 * s : 0.045 * s) * hold + 0.05 * Math.sin(Math.PI * f) * (STR[Math.min(17, n)] > 1 ? 1 : 0);
      var hs = kick ? -s : dir > 0 ? 1 : -1, hp = n % 4 === 3 ? s : hs, fl2 = Math.max(0, f - 0.06); p.hd = 0.13 * (hs * (1 - Math.exp(-fl2 * 7) * Math.cos(fl2 * 11)) + (n ? hp : 0) * Math.exp(-fl2 * 7) * 0.2) + p.tilt * -0.5;   // pea jõuab poosi viitega ja kergelt üle
      p.tl = 0.16 * Math.exp(-f * 4.2) * Math.cos(f * 13) - 0.07 * up;   // seelik järgneb ja võngub välja
      if (i === 2) { p.x += 0.12 * ss(2.05, 2.3, b) * (1 - ss(2.95, 3.1, b)); [2.38, 2.63, 2.88].forEach(function (z) { var d = (b - z) * BAR; if (d > 0) p.x -= 0.34 * Math.exp(-d * 5) * Math.sin(Math.min(1, d * 7) * Math.PI / 2); p.tilt -= d > 0 ? 0.2 * Math.exp(-d * 6) * Math.min(1, d * 9) : 0; }); }   // naaber sikutab kolm korda
      if (i === 1) [2.38, 2.63, 2.88].forEach(function (z) { var d = (b - z) * BAR; p.x -= d > -0.12 && d < 0.3 ? 0.12 * Math.sin((d + 0.12) / 0.42 * Math.PI) : 0; p.hd += d > -0.1 && d < 0.4 ? 0.12 * Math.sin((d + 0.1) / 0.5 * Math.PI) : 0; });
      if (b > 3) {   // kiirendab, komistab (3.42) ja võtab teised kaasa
        var t0 = 3.42 + Math.abs(i - 2) * 0.075, d2 = Math.max(0, (b - t0) * BAR), dir = 1, fall = Math.min(1, d2 * d2 * 5.2), bounce = d2 > 0.44 ? Math.exp(-(d2 - 0.44) * 6) * Math.abs(Math.sin((d2 - 0.44) * 11)) * 0.18 : 0;
        if (i === 2 && b < t0) { var h = ss(3.05, 3.25, b) * (1 - ss(3.3, 3.42, b)); p.y += h * 0.8; p.ft = p.ft.map(function (q) { return [q[0], q[1] * (1 - h) + p.y]; }); p.sq = ss(3.0, 3.06, b) * (1 - ss(3.08, 3.14, b)) * 0.7; p.fl = h; p.a = mix(p.a, 1.25, h); p.b = mix(p.b, -1.25, h); p.tu = b > 3.26; }
        if (d2 > 0) { var c = ss(0, 0.22, d2); p.ft = null; p.y = mix(p.y, 0.25 * Math.sin(Math.min(1, d2 / 0.44) * Math.PI), c); p.sq *= 1 - c; p.tilt = mix(p.tilt, dir * (1.32 * fall - bounce), c); p.a = mix(p.a, 1.1 * Math.sin(d2 * 13) * Math.exp(-d2 * 1.4) + 0.35, c); p.b = mix(p.b, -0.5 + 0.9 * Math.sin(d2 * 13 + 1.4) * Math.exp(-d2 * 1.4), c); p.x += dir * fall * 0.35; p.hd = 0.25 * Math.sin(d2 * 9) * Math.exp(-d2 * 2); p.tl = 0.3 * Math.exp(-d2 * 3); p.down = fall; p.tu = true; }
      } return p;
    }
    function little(b, n) {
      if (!im.keha.width || !KEHA.keha) return;
      var r = SW / 12.9, gap = r * 2.7, P = [], D0 = [], i, q;
      for (i = 0; i < 4; i++) { q = step(b, i); P.push([cx + (i - 1.5) * gap + (q.rx + q.x) * r - r * 2.3 * ss(3.44, 3.72, b), q]); }
      for (i = 0; i < 4; i++) { q = P[i]; var beat = Math.floor(b * 4 + 0.12), look = { x: beat % 2 ? 0.95 : -0.95, y: 0 }; if (b > 2.3 && b < 3.1 && i !== 2) look = { x: i < 2 ? 0.9 : -0.9, y: 0.25 }; if (i === 2 && b > 2.2 && b < 3.4) look = { x: Math.sin(b * 30) * 0.8, y: 0.6 };
        D0.push(dancer(q[0], fl, r, 'target:' + LITTLE[i], q[1], n + i * 23, LITTLE[i], q[1].down > 0 || (i === 2 && b > 3.2) ? 'scared' : 'idle', look)); }
      // äärmised käed: balletipoos, kukkudes vehivad
      var e0 = P[0][1], e3 = P[3][1], fk = Math.sin(b * 4 * Math.PI) * 0.12; arm(D0[0].l, [D0[0].l[0] - r * (1.05 - 0.3 * (e0.down || 0)), D0[0].l[1] - r * (0.35 + fk - (e0.down || 0) * 0.9)], r, -1, true); arm(D0[3].r, [D0[3].r[0] + r * (1.05 - 0.2 * (e3.down || 0)), D0[3].r[1] - r * (0.35 + fk - (e3.down || 0) * 0.8)], r, 1, true);
      for (i = 0; i < 3; i++) {   // naabrid hoiavad käest; kui vahe läheb liiga suureks, lähevad käed lahti
        var A = D0[i].r, B = D0[i + 1].l, mx = (A[0] + B[0]) / 2, d = Math.hypot(B[0] - A[0], B[1] - A[1]), slack = Math.max(0.12, 0.95 - d / r * 0.36), my = (A[1] + B[1]) / 2 + r * slack, wx = 0.24 * r, wy = 0.2 * r; if (d > r * 2.75) { arm(A, [mx, my], r, 1, true); arm(B, [mx, my], r, -1, true); continue; }
        arm(A, [mx - wx, my - wy], r, 1, false); arm(B, [mx + wx, my - wy], r, -1, false); var k = KEHA.kaed, ks = r * 0.0072; x.drawImage(im.keha, k[0], k[1], k[2], k[3], mx - (k[4] + k[6]) / 2 * ks, my - wy - k[5] * ks, k[2] * ks, k[3] * ks);
      }
      for (i = 0; i < 4; i++) D0[i].head();
    }
    function swan(b, t) {   // papist luik: nöörist tõmmatakse jõnksuga, vankri vedrutus järgneb
      if (b < 1.3) return; var u = (b - 1.3) * 2, n0 = Math.floor(u), f = u - n0, e = n0 + ss(0, 0.62, f), jerk = Math.sin(Math.min(1, f / 0.62) * Math.PI), X = W * 1.18 - e * W * 0.21, wob = Math.exp(-f * 4) * Math.sin(f * 22) * 0.05;
      kul(x, 'luik', X, H * 0.71, W * 0.23, 0.5, 1, -0.07 * jerk + wob); x.strokeStyle = '#222'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(X - W * 0.112, H * 0.705); x.quadraticCurveTo(X - W * 0.3, H * (0.76 - 0.05 * jerk), X - W * 0.7, H * 0.69); x.stroke();
    }
    // ekraani sisu omal lõuendil: joonistatakse värviliselt, siis võetakse värv välja ning lisatakse read ja müra
    function screen(b, t, n) {
      var keep = [W, H, R, cx, fl], k = scr.width / SW; x = sx; W = SW; H = SH; cx = SW / 2; R = 40; fl = SH * 0.83; x.setTransform(k, 0, 0, k, 0, 0); x.globalAlpha = 1;
      var on = t - ON; if (on < 0) { x.fillStyle = '#2a3230'; x.fillRect(0, 0, W, H); }
      else if (on < 0.32) { x.fillStyle = '#0c0e0e'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; var ow = W * ss(0, 0.16, on), oh = 4 + H * ss(0.16, 0.32, on); x.fillRect(cx - ow / 2, H / 2 - oh / 2, ow, oh); }
      else {
        var jit = !still && (b > 7.6 || Math.sin(t * 1.7) > 0.96) ? (Math.random() - 0.5) * (b > 7.6 ? 16 : 8) : 0; x.save(); x.translate(jit, 0);
        if (b < 4.5) { x.drawImage(tvBack, 0, 0, W, H); swan(b, t); if (b > 0) little(Math.min(b, 4.05), n); }
        else { x.fillStyle = '#6a6a6a'; x.fillRect(-20, 0, W + 40, H); x.fillStyle = '#7e7e7e'; for (var i = 0; i < 7; i++) x.fillRect(i * 80 - 10, 0, 34, H); var r = H * 0.34, sh = b > LIFT ? Math.sin(t * 9) * 10 : 0; x.save(); x.translate(cx + sh, H * 0.42); x.px = cx; x.py = H * 0.42; rig('target:foe-5', b > 7.72 ? 'scared' : 'idle', r, b > LIFT ? Math.sin(t * 7) * 0.12 : 0, n, 'boss', { x: b > 6.9 ? (b > 7.6 ? 0 : -0.8) : 0, y: b > 6.9 ? -0.9 : 0 }); x.restore(); kul(x, 'pult', cx + sh * 0.6, H * 1.42, W * 0.54, 0.5, 1, b > LIFT ? Math.sin(t * 7 - 0.5) * 0.07 : 0); }
        var th = 50; x.fillStyle = '#1c1c1c'; x.fillRect(-20, H - th, W + 40, th); x.font = '21px "AK Display", Rubik, sans-serif'; x.textAlign = 'left'; x.fillStyle = '#fff'; var nw = x.measureText(NEWS).width, nx = -(t * 78) % nw; for (i = 0; i * nw + nx < W; i++) x.fillText(NEWS, i * nw + nx, H - 22); x.restore();
        x.globalCompositeOperation = 'saturation'; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'multiply'; x.fillStyle = '#dedede'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'overlay'; x.globalAlpha = 0.5; x.drawImage(scr, 0, 0, W, H); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
        if (!still) snow(on < 1 ? 0.7 * (1 - ss(0.5, 1, on)) + 0.08 : b > 4.03 && b < 4.95 ? 0.93 : b > 7.6 ? 0.22 : 0.08);
        x.fillStyle = 'rgba(0,0,0,.16)'; for (i = 0; i < H; i += 5) x.fillRect(0, i, W, 2); var ry = (t * 90) % (H * 1.6) - H * 0.3, L = x.createLinearGradient(0, ry, 0, ry + 70); L.addColorStop(0, 'rgba(255,255,255,0)'); L.addColorStop(0.5, 'rgba(255,255,255,.12)'); L.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = L; x.fillRect(0, ry, W, 70); x.fillStyle = 'rgba(120,170,190,.14)'; x.fillRect(0, 0, W, H);
      }
      x = X0; W = keep[0]; H = keep[1]; R = keep[2]; cx = keep[3]; fl = keep[4];
    }
    function tvPath() { var m = 26; x.beginPath(); x.moveTo(TV.x0 + m, TV.y0 + 6); x.quadraticCurveTo((TV.x0 + TV.x1) / 2, TV.y0 - 6, TV.x1 - m, TV.y0 + 6); x.quadraticCurveTo(TV.x1 - 2, TV.y0 + 8, TV.x1 - 2, TV.y0 + m + 8); x.quadraticCurveTo(TV.x1 + 6, (TV.y0 + TV.y1) / 2, TV.x1 - 2, TV.y1 - m - 6); x.quadraticCurveTo(TV.x1 - 4, TV.y1 - 6, TV.x1 - m - 4, TV.y1 - 6); x.quadraticCurveTo((TV.x0 + TV.x1) / 2, TV.y1 + 6, TV.x0 + m, TV.y1 - 6); x.quadraticCurveTo(TV.x0 + 3, TV.y1 - 8, TV.x0 + 2, TV.y1 - m - 6); x.quadraticCurveTo(TV.x0 - 6, (TV.y0 + TV.y1) / 2, TV.x0 + 2, TV.y0 + m + 8); x.quadraticCurveTo(TV.x0 + 2, TV.y0 + 8, TV.x0 + m, TV.y0 + 6); x.closePath(); }
    // teleri ja drooni asend tuleb failist js/sling-lift.js: lavastatud lennutee, teler ripub selle küljes füüsikaga
    var LS0 = 6.2, LT = null, CUT = LIFT + 0.8, OFF = LIFT + 0.4;
    function lift() {
      if (LT) return LT; var oy = ty - (TV.h - TV.ay) * tw / TV.w; LT = root.SlingLift.make({ sock: [(POST[0] - tx) / tw + 0.125, (POST[1] - oy) / tw - 0.345], moon: [(W * (nar ? 0.26 : 0.2) - tx) / tw, (H * 0.19 - oy) / tw], left: -Math.min(1.1, Math.max(0.3, W / 2 / tw - (nar ? 0.3 : 0.47))) });
      CUT = LS0 + LT.cut / BAR; OFF = LS0 + LT.lift / BAR; EV[0][0] = LS0 + LT.taut / BAR; EV[1][0] = LS0 + LT.thump / BAR; EV[2][0] = CUT; FAR = LS0 + LT.drop / BAR; return LT;
    }
    function pos(b) {
      var s = tw / TV.w, oy = ty - (TV.h - TV.ay) * s, p = { s: s, x: tx, y: oy, a: 0, k: 1 }; if (b < LS0) return p; var q = lift().at((b - LS0) * BAR);
      p.k = q.k; p.s = s * q.k; p.x = tx + q.x * tw; p.y = oy + q.y * tw; p.a = q.a; p.dx = tx + q.dx * tw; p.dy = oy + q.dy * tw; p.da = q.da; return p;
    }
    // propellerite tuul: kui tugevalt droon rusudele puhub (0..1)
    function wash(b) { if (b < LS0 || b > CUT + 0.6) return 0; var s0 = (b - LS0) * BAR; return ss(0.9, 1.7, s0) * (1 - ss(5.5, 6.3, s0)) * (0.45 + 0.55 * lift().work(s0)); }
    function gust(b, t) {   // lumi kihutab teleri alt kahele poole laiali
      var v = still ? 0 : wash(b); if (v < 0.03) return; for (var i = 0; i < 30; i++) { var u = (t * (0.75 + (i * 37 % 11) * 0.05) + i * 0.137) % 1, sd = i % 2 ? 1 : -1, e = 1 - Math.pow(1 - u, 1.7), X = tx + sd * tw * (0.3 + e * 1.05), Y = G + tw * (0.02 + (i * 53 % 17) * 0.011) - Math.sin(u * 3) * tw * 0.05 * (i % 3); puff(X, Y, tw * (0.018 + 0.05 * u) * (1 + i % 3 * 0.3), v * 0.5 * Math.min(1, u * 6) * (1 - u), '248,251,255'); }
    }
    function tele(p) {
      x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.scale(p.s, p.s); if (p.sq) { x.translate(0, TV.h - TV.ay); x.scale(1 + p.sq, 1 - p.sq); x.translate(0, TV.ay - TV.h); } x.translate(-TV.ax, -TV.ay); if (im.tv.width) x.drawImage(im.tv, 0, 0); tvPath(); x.save(); x.clip(); x.drawImage(scr, TV.x0 - 6, TV.y0 - 6, TV.x1 - TV.x0 + 12, TV.y1 - TV.y0 + 12); var L = x.createLinearGradient(TV.x0, TV.y0, TV.x1, TV.y1); L.addColorStop(0, 'rgba(255,255,255,.3)'); L.addColorStop(0.28, 'rgba(255,255,255,.05)'); L.addColorStop(1, 'rgba(0,0,0,.28)'); x.fillStyle = L; x.fillRect(TV.x0 - 6, TV.y0 - 6, 400, 330); x.restore(); x.lineWidth = 7; x.strokeStyle = INK; x.stroke();
      if (cap > 0) { var cf = 1 - cap; x.globalAlpha = Math.min(1, cap * 3); kul(x, 'muts', 303 - cf * 260, 176 + cf * cf * 420, 545, 0.5, 0.22, -cf * 0.7, false, tw * 1.4); x.globalAlpha = 1; }
      x.restore();
    }
    // juhe: lõdvalt lumes, siis pingul, katkeb sädemetega ja lehvib teleri järel
    function cable(b, t, p) {
      if (b > FAR) return; var c = Math.cos(p.a), z = Math.sin(p.a), qx = (560 - TV.ax) * p.s, qy = (640 - TV.ay) * p.s, ax = p.x + qx * c - qy * z, ay = p.y + qx * z + qy * c, sx0 = POST[0] + tw * 0.125, sy0 = POST[1] - tw * 0.345; x.lineCap = 'round';
      function line(x1, y1, sag, side, k) { [[INK, 7], ['#5b5f6e', 3]].forEach(function (w) { x.strokeStyle = w[0]; x.lineWidth = Math.max(1, w[1] * tw / 420 * k); x.beginPath(); x.moveTo(ax, ay); x.quadraticCurveTo((ax + x1) / 2 + side, (ay + y1) / 2 + sag, x1, y1); x.stroke(); }); }
      if (b < CUT) { var d = Math.hypot(sx0 - ax, sy0 - ay), ten = ss(tw * 0.3, tw * 0.52, d); line(sx0, sy0, mix(tw * 0.13, 0, ten) + Math.sin(t * 60) * ten * 1.5, 0, 1); }
      else { var e = (b - CUT) * BAR, k = p.s / (tw / TV.w), w = Math.exp(-e * 1.1), ex = ax - (Math.sin(e * 7) * 0.34 * w + 0.2) * tw * k * 0.7, ey = ay + tw * 0.42 * k * (1 - 0.5 * Math.exp(-e * 5)), sg = Math.sin(e * 9 + 1) * tw * 0.08 * k * w, sd = Math.sin(e * 6) * tw * 0.1 * k * w;
        line(ex, ey, sg, sd, k); kul(x, 'pistik', ex, ey, tw * 0.16 * k, 0.12, 0.92, Math.atan2(ey - (ay + ey) / 2 - sg, ex - (ax + ex) / 2 - sd) + 0.6); }   // pistik tuli seinast koos juhtmega
    }
    // lumi, tolm ja sädemed: lihtne raskusjõuga osakeste jada
    function clump(n0, X, Y, spx, vy, sz, col) { if (still) return; for (var i = 0; i < n0; i++) chunks.push([X + (Math.random() - 0.5) * spx, Y + (Math.random() - 0.5) * sz * 2, (Math.random() - 0.5) * spx * 0.5, vy * (0.4 + Math.random()), sz * (0.4 + Math.random() * 0.8), 0, col]); }
    function drawChunks(dt) { for (var i = chunks.length - 1; i >= 0; i--) { var c = chunks[i]; c[5] += dt; c[3] += H * 1.3 * dt; c[0] += c[2] * dt; c[1] += c[3] * dt; if (c[1] > fl + R && c[3] > 0 || c[5] > 2.2) { chunks.splice(i, 1); continue; } x.globalAlpha = Math.min(1, (2.2 - c[5]) * 2); x.fillStyle = c[6]; x.beginPath(); x.arc(c[0], c[1], c[4], 0, 7); x.fill(); } x.globalAlpha = 1; }
    // sündmused, mis juhtuvad kord: [takt, tegevus]
    var EV = [[7.76, function () { clump(16, tx, ty - tw * 0.86, tw * 0.9, -H * 0.05, tw * 0.02, '#f8fbff'); if (o.audio) o.audio.play('hit:cage', 0.5); }], [8.05, function () { clump(22, tx, G - tw * 0.06, tw * 1.3, -H * 0.32, tw * 0.018, '#f8fbff'); quake = 1; if (o.audio) o.audio.play('hit:stone', 0.8); }], [CUT, function () { var X = POST[0] + tw * 0.125, Y = POST[1] - tw * 0.345; clump(16, X, Y, tw * 0.5, -H * 0.4, tw * 0.008, '#ffd85a'); clump(8, X, Y, tw * 0.4, -H * 0.3, tw * 0.007, '#ffffff'); if (o.audio) o.audio.play('hit:tv', 0.8); }],
      [BOOM + 0.2, function () { quake = 0.8; clump(34, cx, fl + R * 0.4, W, -H * 0.17, R * 0.07, '#ffffff'); if (o.audio) o.audio.play('blast', 0.5); }], [HIT, function () { quake = 1.3; clump(40, tx, G, tw * 1.7, -H * 0.42, tw * 0.022, '#f8fbff'); clump(14, tx, G - tw * 0.3, tw * 0.8, -H * 0.4, tw * 0.009, '#ffd85a'); if (o.audio) { o.audio.play('hit:tv', 1); o.audio.play('hit:stone', 0.9); } }], [DROP, function () { var q = signAt(); if (q.off) return; quake = 0.5; clump(18, q.X, q.Y - q.h * 0.86, q.w, -H * 0.2, q.w * 0.035, '#f8fbff'); if (o.audio) o.audio.play('hit:crate', 1); }]];
    function carrier(b, t, p) {
      if (b < LS0 || b > 13 || p.dx == null) return; var k = p.k, Rk = tw * 0.13 * k, on = b > LS0 + 2.72 / BAR && b < FAR, keep = R, hx = p.dx - Math.sin(p.da) * Rk * 0.9, hy = p.dy + Math.cos(p.da) * Rk * 0.9;
      if (on) { var len = tw * 0.12 * k, dd = Math.hypot(p.x - hx, p.y - hy), sag = Math.max(0, len - dd) * 0.9; x.strokeStyle = INK; x.lineCap = 'round'; [[INK, 6.5], ['#8a6a44', 3]].forEach(function (c) { x.strokeStyle = c[0]; x.lineWidth = Math.max(0.8, c[1] * k * tw / 420); x.beginPath(); x.moveTo(hx, hy); x.quadraticCurveTo((hx + p.x) / 2 + sag, (hy + p.y) / 2 + sag * 0.4, p.x, p.y); x.stroke(); }); }
      R = Rk; drone(p.dx, p.dy, p.da, t); R = keep;
      if (o.audio && o.audio.buzz) { var s0 = (b - LS0) * BAR; o.audio.buzz(Math.min(1, ss(0, 0.8, s0) * k * 1.1) * 0.85, 1.35 + 0.6 * lift().work(s0) + 0.1 * p.da); }
    }
    // publik: istuvad lumes ja vaatavad telerit; seeme ja droon juba teavad, mis tuleb
    function crowd(b, t, n, p) {
      var sy = p.y + (TV.y0 + 150 - TV.ay) * p.s, L = nar ? [-4.55, -2.3, 0, 2.3, 4.55] : [-1, -1, -1, 1, 1], pos0 = [];
      if (!nar) { kul(x, 'pink', cx - tw * 0.56 - R * 2.25, fl + R * 0.75, R * 5, 0.5, 1, 0.07); kul(x, 'pink', cx + tw * 0.56 + R * 2.48, fl + R * 0.75, R * 5.2, 0.5, 1, 0.07); }
      CAST.forEach(function (k, i) {
        var X = nar ? cx + L[i] * R : L[i] < 0 ? cx - tw * 0.56 - R * (1.15 + (2 - i) * 2.2) : cx + tw * 0.56 + R * (1.3 + (i - 3) * 2.35), Y = fl + (nar ? (i % 2 ? R * 0.35 : 0) : [R * 0.7, -R * 0.98, -R * 1.12, -R * 1.0, -R * 1.14][i]), joy = b > BOOM + 0.34 && b < HIT - 0.1 || b > DROP + 0.12 && b < DROP + 0.5, jolt = Math.max(0, (b - (b > HIT ? HIT : BOOM + 0.2)) * BAR), hop = joy && !still ? Math.abs(Math.sin((b * 4 + i * 0.3) * Math.PI)) * R * 0.55 : 0, dx = p.x - X, dy = sy - (Y - R), d = Math.hypot(dx, dy) || 1, look = { x: dx / d, y: dy / d }, sit = 0; if (b > 0.9 && b < 4.05) { look.x += 0.32 * Math.sin((b * 4 - i * 0.12) * Math.PI); sit = 0.05 * Math.sin((b * 4 - i * 0.12) * Math.PI); } if (b > HIT - 0.12 && b < HIT + 0.5) hop = 0; hop += b > BOOM + 0.2 && !joy || b > HIT && b < HIT + 0.3 ? Math.sin(Math.min(1, jolt / 0.29) * Math.PI) * R * 0.5 : 0;
        if (i === 0 && b > 10.42 && b < 11.3) look = { x: 0.75, y: 0.7 };   // seeme vaatab tuutut
        if (b > 4.1 && b < 4.3 || b > 7.4 && b < 7.6) look = { x: i % 2 ? -0.9 : 0.9, y: 0 };   // vaatavad korraks üksteisele otsa
        x.fillStyle = 'rgba(60,70,120,.28)'; x.beginPath(); x.ellipse(X, Y + 2, R * (nar || !i ? 0.95 : 0.7), R * (nar || !i ? 0.17 : 0.1), 0, 0, 7); x.fill(); x.save(); x.translate(X, Y - R - hop); x.px = X; x.py = Y - R - hop; x.rotate(sit); var dk = b > CUT && b < CUT + 1.4 ? Math.exp(-Math.pow((p.x - X) / (tw * 0.42), 2)) * ss(0.45, 0.7, p.k) * ss(CUT, CUT + 0.12, b) : 0; if (dk > 0.01) { x.translate(0, R * 0.3 * dk); x.scale(1 + 0.12 * dk, 1 - 0.3 * dk); }   // kükitab
        rig('projectile:' + k, joy ? 'cheer' : 'idle', R * 0.96, 0, n + i * 37, i, look); x.restore(); pos0.push([X, Y - R * 2.05]);
      });
      // söögid: arbuusiviil kahaneb, seemnetuutu on täpselt seemne kõrval
      var bite = ss(5.5, 5.56, b) * (1 - ss(5.56, 5.75, b)), S = nar ? [[-4.1, 1.95], [-1.9, 2.3], [0.5, 2.1]] : null, f0 = nar ? null : [pos0[1][0] + R * 1.15, fl + R * 0.95], c0 = nar ? [cx + S[0][0] * R, fl + S[0][1] * R] : [pos0[0][0] + R * 1.12, fl + R * 0.95], m0 = nar ? [cx + S[1][0] * R, fl + S[1][1] * R] : f0, j0 = nar ? [cx + S[2][0] * R, fl + S[2][1] * R] : [pos0[3][0] + R * 1.2, fl + R * 0.95];
      kul(x, 'tuutu', c0[0], c0[1], R * 0.72, 0.5, 1); kul(x, b < 5.53 ? 'arbuus' : 'arbuus1', m0[0], m0[1], R * 1.25 * (1 + 0.14 * bite), 0.5, 1, -0.05 * bite); kul(x, 'purk', j0[0], j0[1], R * 0.8, 0.5, 1);
      function q(i, txt, a, z) { var f = pos0[i]; say(T(txt), f[0], f[1] - (i === 2 ? R * 0.75 : i === 0 || i === 3 ? R * 0.3 : 0), back(ss(a, a + 0.13, b)) * (1 - ss(z - 0.1, z, b))); }
q(3, 'Viimati sai pärast seda riik otsa.', 1.25, 2.3); q(2, 'Ühel jalal? Amatöörid.', 4.2, 5.05); q(1, 'Vau. Väga plaan. Palju kontroll.', 6.7, 7.55); q(0, 'Vabandust, see on mu nõbu.', 10.5, 11.3); q(4, 'See polnud mina.', 11.6, 12.2);
      q(0, 'Kas homme tuleb kordus?', 14.45, 15.2); q(3, 'Telekat ei ole enam.', 15.2, 15.85);
    }
    // lõke: 36 kaadri pikkune korduv leek (art/props3/leek.py) halgude taga, kuma ja tõusvad sädemed
    var glow = null, LK = [], EMB = []; for (var ei = 0; ei < 14; ei++) EMB.push([Math.random(), Math.random(), 0.5 + Math.random() * 0.8, Math.random() * 6]);
    function flame(i, w) { var h = Math.round(w * 1.35), c = LK[i]; if (c && c.width === w) return c; c = LK[i] = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im.leek, i % 9 * 200, Math.floor(i / 9) * 270, 200, 270, 0, 0, w, h); return c; }
    function fire(X, Y, w, t, v) {
      if (!im.ku.width || !im.leek.width) return; var r = KU.tuli, h = w * r[3] / r[2], fw = w * 0.84, fh = fw * 1.35, i;
      if (!glow) { glow = document.createElement('canvas'); glow.width = glow.height = 96; var gg = glow.getContext('2d'), g = gg.createRadialGradient(48, 48, 0, 48, 48, 48); g.addColorStop(0, 'rgba(255,170,70,1)'); g.addColorStop(1, 'rgba(255,150,60,0)'); gg.fillStyle = g; gg.fillRect(0, 0, 96, 96); }
      x.globalAlpha = 0.42 + 0.05 * Math.sin(t * 9) + 0.04 * Math.sin(t * 14.3); x.drawImage(glow, X - w * 1.9, Y - h * 0.4 - w * 1.3, w * 3.8, w * 2.6); x.globalAlpha = 1;
      x.save(); if (v) { x.translate(X, Y - h * 0.1); x.transform(1, 0, v * (0.34 * Math.sin(t * 12.7) + 0.2 * Math.sin(t * 20.3)), 1 - 0.28 * v, 0, 0); x.translate(-X, h * 0.1 - Y); }
      x.drawImage(flame(still ? 4 : Math.floor(t * 24) % 36, Math.max(24, Math.round(fw * D))), X - fw / 2 + w * 0.01, Y - h * 0.1 - fh, fw, fh); x.restore(); kul(x, 'tuli', X, Y, w, 0.5, 1);
      if (!still) EMB.forEach(function (e) { var u = (t * 0.42 * e[2] + e[1]) % 1; x.globalAlpha = Math.min(1, u * 6) * (1 - u) * 0.95; x.fillStyle = u < 0.45 ? '#ffd76a' : '#ff8a3a'; x.beginPath(); x.arc(X + (e[0] - 0.5) * w * 0.55 + Math.sin(u * 7 + e[3]) * w * 0.1, Y - h * 0.45 - u * w * 1.5, w * 0.013 * (1.5 - u), 0, 7); x.fill(); }); x.globalAlpha = 1;
    }
    var soft = {}; function puff(X, Y, r, a, col) { var c = soft[col]; if (!c) { c = soft[col] = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(' + col + ',1)'); q.addColorStop(0.45, 'rgba(' + col + ',.62)'); q.addColorStop(1, 'rgba(' + col + ',0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); } x.globalAlpha = Math.max(0, Math.min(1, a)); x.drawImage(c, X - r * 1.7, Y - r * 1.7, r * 3.4, r * 3.4); x.globalAlpha = 1; }
    function tvPathAt(dx, dy) { x.translate(dx, dy); tvPath(); }
    // silt on kogu aeg sama; lõpus toob meie droon uue laua ja kukutab selle vana peale: laud jääb viltu rippuma
    function signAt() { var w = nar ? R * 4.6 : tw * 0.58, r = KU.silt; return { w: w, h: w * r[3] / r[2], X: nar ? cx + R * 3 : Math.max(tw * 0.31, tx - tw * 1.1), Y: nar ? Math.min(H - 14, fl + R * 6.1) : G - tw * 0.12, off: nar && H - fl < R * 5.4 }; }
    function plank(w) {   // laud ilma postita, tekst peale maalitud
      if (plk) return plk; var r = KU.silt, k = w * D * 1.25 / r[2], c = plk = document.createElement('canvas'), y0 = r[3] * 0.175, h0 = r[3] * 0.485; c.width = Math.round(r[2] * k); c.height = Math.round(h0 * k); var g = c.getContext('2d'), txt = T('Lõpp').toUpperCase(), fs = c.height * 0.62;
      g.drawImage(im.ku, r[0], r[1] + y0, r[2], h0, 0, 0, c.width, c.height); g.font = fs + 'px "AK Display", Rubik, sans-serif'; fs *= Math.min(1, c.width * 0.8 / g.measureText(txt).width); g.font = fs + 'px "AK Display", Rubik, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(142,33,23,.94)'; g.fillText(txt, c.width / 2, c.height * 0.54); return c;
    }
    function board(b) {
      var q = signAt(), d = (b - DROP) * BAR, jolt = d > 0 ? Math.exp(-d * 8) * Math.cos(d * 26) : 0, W0, L = [], k, w = q.w; if (q.off) return;
      x.save(); x.translate(q.X, q.Y); x.rotate(0.05 * jolt + (d > 0 ? 0.03 * ss(0, 0.2, d) : 0)); x.scale(1 + 0.05 * jolt, 1 - 0.09 * jolt); kul(x, 'silt', 0, 0, w, 0.5, 1); W0 = T('Vaatamine on kohustuslik').split(' '); W0.forEach(function (v) { if (L.length && (L[L.length - 1] + ' ' + v).length < 11) L[L.length - 1] += ' ' + v; else L.push(v); });
      var fs = Math.min(w * (L.length > 1 ? 0.155 : 0.3), w * 1.45 / Math.max.apply(null, L.map(function (v) { return v.length; }))); x.font = fs + 'px "AK Display", Rubik, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(70,28,14,.88)'; for (k = 0; k < L.length; k++) x.fillText(L[k], 0, -w * 0.7 + (k - (L.length - 1) / 2) * fs * 1.12); x.textBaseline = 'alphabetic';
      if (d > 0 && im.ku.width) { var c = plank(w), pw = w * 1.08, ph = pw * c.height / c.width, n = -q.h * 0.79; x.translate(-pw * 0.4, n); x.rotate(0.085 + 0.16 * Math.exp(-d * 3.4) * Math.sin(d * 11)); x.drawImage(c, -pw * 0.1, -ph * 0.14, pw, ph); }   // ripub ülemise vasaku naela küljes
      x.restore();
    }
    function sign2(b, t) {   // droon lauaga: tuleb paremalt, lööb lahti, tõuseb kergemana üles ja lendab minema
      if (b < DROP - 1.05 || b > DROP + 1.3 || !im.ku.width) return; var q = signAt(); if (q.off) return; var d = (b - DROP) * BAR, FALL = 0.17, c = plank(q.w), pw = q.w * 1.08, ph = pw * c.height / c.width, tyy = q.Y - q.h * 0.79 + ph * 0.36, hang = tyy - q.h * 0.62, Rk = q.w * 0.24, arr = ss(DROP - 1.05, DROP - 0.2, b), go = Math.max(0, d + FALL), X = mix(W + q.w, q.X, arr), Y = mix(H * 0.1, hang - Rk * 2.2, arr), tilt = -0.22 * (1 - ss(DROP - 0.42, DROP - 0.2, b)) * ss(DROP - 1.05, DROP - 0.9, b);
      var sw = 0.16 * Math.sin((b - DROP) * 9) * (1 - arr * 0.75); if (go > 0) { Y -= Rk * 1.6 * (1 - Math.exp(-go * 5)) + go * go * H * 0.12; X -= go * go * W * 0.1; tilt = -0.16 * Math.min(1, go * 2.5); }
      if (d < 0) { var fy = go > 0 ? mix(hang, tyy, (go / FALL) * (go / FALL)) : Y + Rk * 2.2, fx = go > 0 ? q.X : X - Math.sin(sw) * Rk * 2, fa = go > 0 ? 0.1 * go / FALL : sw; if (go <= 0) { x.strokeStyle = '#5a4630'; x.lineWidth = Math.max(1.5, Rk * 0.06); [-0.36, 0.36].forEach(function (e) { x.beginPath(); x.moveTo(X, Y + Rk * 0.8); x.lineTo(fx + Math.cos(fa) * pw * e + Math.sin(fa) * ph * 0.4, fy + Math.sin(fa) * pw * e - Math.cos(fa) * ph * 0.4); x.stroke(); }); } x.save(); x.translate(fx, fy); x.rotate(fa); x.drawImage(c, -pw / 2, -ph / 2, pw, ph); x.restore(); }
      var keep = R; R = Rk; drone(X, Y, tilt, t); R = keep; if (o.audio && o.audio.buzz) o.audio.buzz(b > DROP + 1.2 ? 0 : 0.55 * arr * (1 - ss(DROP + 0.2, DROP + 1.2, b)), 1.5);
    }
    // puruks teler: kukub taevast vanale kohale
    function wreck(b, t) {
      if (b < HIT - 0.24) return; var w = tw * 1.5, d = (b - HIT) * BAR, Y = G + tw * 0.07; if (d < 0) { var u = 1 + d / (0.24 * BAR), k = tw / TV.w; if (!im.tv.width) return; x.save(); x.translate(tx + (1 - u) * tw * 0.5, G - tw * 0.42 - (1 - u * u) * H * 1.2); x.rotate(0.16 + (1 - u) * 2.6); x.scale(k * (1 - 0.06 * u), k * (1 + 0.1 * u)); x.drawImage(im.tv, -300, -440); tvPathAt(-300, -440); x.fillStyle = '#20282a'; x.fill(); x.restore(); return; }
      var q = 0.16 * Math.exp(-d * 7) * Math.cos(d * 21); x.save(); x.translate(tx, Y); x.scale(1 + q, 1 - q); kul(x, 'puru', 0, 0, w, 0.5, 1); x.restore();
      if (!still) for (var m = 0; m < 8; m++) { var u2 = (t * 0.22 + m / 8) % 1; puff(tx + tw * 0.2 + Math.sin(u2 * 6 + m) * tw * 0.05 + u2 * tw * 0.16, G - tw * 0.75 - u2 * tw * 0.85, tw * (0.03 + u2 * 0.1), 0.42 * (1 - u2) * Math.min(1, u2 * 7) * 1.4, '60,54,80'); }
      if (b > 12.75 && b < 13.6 && !still) { x.fillStyle = 'rgba(190,230,255,' + (0.18 + 0.16 * Math.sin(t * 43) * Math.sin(t * 13)) + ')'; x.beginPath(); x.ellipse(tx - tw * 0.1, G - tw * 0.32, tw * 0.23, tw * 0.17, 0.2, 0, 7); x.fill(); }
    }
    // pilt käib heli kella järgi: kui heli või kaadrid vahepeal seisid (peidetud vahekaart, kõne), on nad pärast jälle koos
    var aT = null, hidAt = 0;
    function follow(now) {
      if (aT == null || !o.audio || !o.audio.time || o.audio.state() !== 'running') return; var e = (o.audio.time() - aT) - (now - t0) / 1000, a = Math.abs(e);
      if (a > 0.25) { t0 -= e * 1000; last = now; } else if (a > 0.03) t0 -= e * 60;
    }
    function vis() { var n = performance.now(); if (document.hidden) hidAt = n; else if (hidAt) { if (t0) { t0 += n - hidAt; last += n - hidAt; } hidAt = 0; } }
    document.addEventListener('visibilitychange', vis);
    function frame(now) {
      if (dead) return; raf = root.requestAnimationFrame(frame); size(); if (!t0) t0 = last = now; follow(now); var t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000), n = Math.floor(t * 60), b = (t - T0) / BAR, i, L; last = now; x = X0; x.setTransform(D, 0, 0, D, 0, 0); x.globalAlpha = 1;
      if (t < 0.7) { x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(16,18,40,' + ss(0, 0.65, t) + ')'; x.fillRect(0, 0, W, H); x.save(); x.globalAlpha = 0; x.translate(-999, -999); x.px = x.py = -999; LITTLE.concat('foe-5').forEach(function (k) { rig('target:' + k, 'idle', R, 0, n, k === 'foe-5' ? 'boss' : k); }); CAST.forEach(function (k, i) { rig('projectile:' + k, 'idle', R, 0, n, i); }); x.restore(); return; }
      if (t > ON && !clicked) { clicked = true; if (o.audio) o.audio.play('ui:main', 0.8); }
      var p = pos(b, t), gone = b > BOOM; if (!gone) screen(b, t, n);
      // kaamera: sõidab teleri ligi, kui seal midagi toimub, ja publiku juurde tagasi, kui keegi räägib
      var zk = ss(0.05, 0.8, b) - ss(1.3, 1.65, b) + ss(2.1, 2.5, b) - ss(4.02, 4.35, b) + ss(4.98, 5.4, b) - ss(6.4, 6.85, b), Z = 1 + (nar ? 0.28 : 0.2) * zk, zx = p.x - tw * 0.08, zy = G - tw * (nar ? 0.45 : 0.42); x.save(); quake *= Math.exp(-dt * 6); x.translate(mix(zx, nar ? cx : zx, zk), (still ? 0 : quake * Math.sin(t * 55) * H * 0.012) + mix(zy, H * (nar ? 0.42 : 0.55), zk)); x.scale(Z, Z); x.translate(-zx, -zy);
      camY = H * (0.13 * ss(6.25, 6.85, b) + 0.04 * ss(OFF - 0.3, OFF + 0.35, b)) * (1 - ss(CUT + 0.35, CUT + 1.3, b)); if (camY > 0) { x.translate(0, camY); x.fillStyle = '#232c5c'; x.fillRect(-W, -H * 0.5, W * 3, H * 0.5 + 1); }   // kaamera tõuseb drooniga kaasa
      x.drawImage(sky, 0, 0, W, H); x.fillStyle = '#fff6d8'; x.globalAlpha = 0.9; x.beginPath(); x.arc(W * (nar ? 0.26 : 0.2), H * 0.19, Math.min(W, H) * 0.078, 0, 7); x.fill(); x.globalAlpha = 1;
      var behind = p.k < 0.6; if (behind && !gone) { tele(p); } if (behind) { if (!gone) cable(b, t, p); carrier(b, t, p); }
      if (gone && b < BOOM + 1) { var k = b - BOOM, bx = p.x, by = G - H * 0.16, g0 = x.createRadialGradient(bx, by, 0, bx, by, H * 0.5); g0.addColorStop(0, 'rgba(255,214,120,' + 0.95 * Math.exp(-k * 5) + ')'); g0.addColorStop(1, 'rgba(255,170,90,0)'); x.fillStyle = g0; x.fillRect(0, 0, W, G); if (!boomed) { boomed = true; for (i = 0; i < 16; i++) puffs.push([bx + (Math.random() - 0.5) * H * 0.1, by, (Math.random() - 0.5) * H * 0.12, -H * (0.08 + Math.random() * 0.2), 0, 0.5 + Math.random()]); } }
      for (i = puffs.length - 1; i >= 0; i--) { var f = puffs[i]; f[4] += dt; f[0] += f[2] * dt; f[1] += f[3] * dt; f[2] *= 1 - dt * 1.2; f[3] *= 1 - dt * 1.4; var a = Math.max(0, 0.4 - f[4] * 0.1); if (a <= 0) { puffs.splice(i, 1); continue; } puff(f[0], f[1], H * 0.02 * f[5] * (1 + f[4] * 1.4), a * 1.3, '70,60,92'); }
      while (evn < EV.length && b >= EV[evn][0]) { if (b < EV[evn][0] + 0.4) EV[evn][1](); evn++; } cap = Math.max(0, 1 - Math.max(0, b - 7.78) / 0.3);
      x.drawImage(land, 0, 0, W, H);
      [[-0.95, 0.9], [1.45, 0.6], [-2.1, 0.7]].forEach(function (c, j) { for (var m = 0; m < 7; m++) { var u = (t * 0.09 + m / 7 + j * 0.21) % 1; puff(tx + c[0] * tw * 0.75 + u * u * tw * 0.35 + Math.sin(u * 7 + j) * 5, G - tw * 0.1 - u * H * 0.42, tw * (0.025 + u * 0.09) * c[1], 0.3 * (1 - u) * Math.min(1, u * 8) * 1.3, '78,72,104'); } });
      if (t > ON + 0.2 && b < CUT + 1) { var gl = (0.2 + 0.05 * Math.sin(t * 17) + 0.04 * Math.sin(t * 7.3)) * (1 - ss(OFF, CUT + 1, b)); x.save(); x.globalCompositeOperation = 'lighter'; L = x.createRadialGradient(cx, G, tw * 0.05, cx, G, tw * 1.1); L.addColorStop(0, 'rgba(190,225,255,' + gl + ')'); L.addColorStop(1, 'rgba(190,225,255,0)'); x.fillStyle = L; x.fillRect(0, G - tw * 1.1, W, H); x.restore(); }
      if (!behind) { cable(b, t, p); tele(p); } if (!nar) board(b); wreck(b, t); gust(b, t); drawChunks(dt);
      crowd(b, t, n, b > HIT - 0.24 ? { x: tx, y: G - tw * 0.4, s: 0 } : gone ? { x: p.x, y: G - H * 0.16, s: 0 } : p); if (nar) { board(b); fire(cx - R * 2.6, Math.min(H - 14, fl + R * 6), R * 3.2, t, wash(b)); } else fire(cx, Math.min(H - 8, fl + R * 1.45), R * 2.3, t, wash(b)); sign2(b, t);
      if (!behind) carrier(b, t, p);
      x.restore();
      function tvSide(txt, a, z) { if (nar && p.k > 0.6) return tvSay(txt, a, z); var c = Math.cos(p.a), v = Math.sin(p.a), ox = 330 * p.s, oy = 230 * p.s; say(T(txt), p.x + ox * c - oy * v, p.y + camY + ox * v + oy * c, back(ss(a, a + 0.13, b)) * (1 - ss(z - 0.1, z, b)), true); }   // suumi siis ei ole
      function tvSay(txt, a, z) { say(T(txt), mix(zx, nar ? cx : zx, zk) + (p.x - tw * 0.08 - zx) * Z, mix(zy, H * (nar ? 0.42 : 0.55), zk) + (p.y + camY + (TV.y0 - TV.ay) * p.s + 8 - zy) * Z, back(ss(a, a + 0.13, b)) * (1 - ss(z - 0.1, z, b))); }
      tvSay('Kõik on plaanipärane!', 5.15, 5.75); tvSay('Miks mu kindral balletiseelikus on?', 5.82, 6.6); tvSide('Pange maha! See on riigi vara!', LIFT + 0.08, CUT + 0.2); tvSide('Ma lahkun omal soovil!', 9.5, 10.16);
      if (b > 12.7) say(T('Kõik on plaanipärane!'), tx - tw * 0.05, G - tw * 0.62, back(ss(12.75, 12.88, b)) * (1 - ss(13.55, 13.65, b))); if (b > 15.8) say(T('On küll!'), tx - tw * 0.05, G - tw * 0.62, back(ss(15.85, 15.96, b)));
      x.fillStyle = '#fff'; FL.forEach(function (q) { var y = ((q[1] + t * 0.05 * q[2]) % 1) * H; x.globalAlpha = 0.8; x.beginPath(); x.arc(((q[0] + Math.sin(t * 0.5 + q[3]) * 0.015 + 1) % 1) * W, y, 1.3 + q[2] * 1.9, 0, 7); x.fill(); }); x.globalAlpha = 1;
      if (t < 1.6) { x.fillStyle = 'rgba(16,18,40,' + (1 - ss(0.7, 1.6, t)) + ')'; x.fillRect(0, 0, W, H); }
      if (b > END) end();
    }
    function end() { if (ended) return; ended = true; if (o.audio && o.audio.buzz) o.audio.buzz(0, 1); if (o.onEnd) o.onEnd(); }
    size(); raf = root.requestAnimationFrame(frame); if (o.audio && o.audio.ballet) { o.audio.ballet(true, T0, BEAT, o.base + 'snd/finaal.mp3'); if (o.audio.time && o.audio.state() !== 'none') aT = o.audio.time(); }
    return { stop: function () { dead = true; document.removeEventListener('visibilitychange', vis); root.cancelAnimationFrame(raf); if (o.audio && o.audio.ballet) { o.audio.ballet(false); o.audio.buzz(0, 1); } }, skip: function () { if (ended || !t0) return; aT = null; if ((last - t0) / 1000 < T0 + BAR * (END - 0.6)) { t0 = last - (T0 + BAR * (END - 0.6)) * 1000; if (o.audio && o.audio.ballet) o.audio.ballet(false); } }, get ended() { return ended; }, get time() { return t0 ? (last - t0) / 1000 : 0; }, seek: function (b) { aT = null; t0 = last - (T0 + BAR * b) * 1000; } };
  }
  root.SlingFinale = { play: play };
})(window);
