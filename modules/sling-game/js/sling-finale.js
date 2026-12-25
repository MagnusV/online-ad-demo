/* Angry Kremlinsi finaal: eelrenderdatud film (film/finaal.mp4) ja sujuvalt korduv lõpukaader (film/lopp-<keel>.mp4).
 * Teler läheb varemetel ise käima ja näitab „Luikede järve“ (nagu 1991. aastal), droon kukutab sellele arbuusi ja tegelased hüppavad võidu puhul teleri otsa.
 * Pilt on filmis, siin on selle peal ainult jutumullid (4 keelt), helid ja kadreering. Laaditakse alles viimasel tasemel (js/sling-shell.js).
 * SlingFinale.play(canvas, { base, t, audio, onEnd }) -> { stop(), skip(), room(paremalt, alt), time, ended }. Aeg käib muusika taktides (BAR s), pauk on taktil 8.
 * Filmi skriptid ja lähtepildid: art/film/. Jutumullide kohad (osa pildist) kirjutab art/film/track.py. */
(function (root) {
  'use strict';
  var BEAT = 0.52, BAR = BEAT * 4, T0 = 3.2, TE = 1727 / 60, END = 14.2, AR = 16 / 9, LOAD = 15000;
  // kes, tekst, algus ja lõpp taktides, mulli külg ('vasak' = rääkija kõrval vasakul), rääkija rada: x, y tuhandikes pildist, ühtlaste vahedega algusest lõpuni
  var LINES = /*<LINES>*/[
    ['heavy', 'Viimati sai pärast seda riik otsa.', 1.25, 2.3, '', [771, 614, 770, 612, 770, 610, 770, 610, 771, 611, 773, 612, 775, 611, 776, 609, 777, 609, 776, 610, 774, 611, 773, 611, 771, 610, 770, 609, 771, 610, 772, 611, 774, 612, 776, 610, 777, 609, 776, 609, 775, 610, 773, 612, 772, 611]],
    ['boost', 'Ühel jalal? Amatöörid.', 4.2, 5.05, '', [132, 472, 143, 473, 145, 463, 144, 465, 144, 468, 146, 463, 147, 467, 144, 468, 147, 466, 155, 467, 161, 475, 161, 481, 160, 476, 161, 480, 161, 482, 160, 482, 160, 484, 160, 485, 158, 483]],
    ['tv', 'Kõik on plaanipärane!', 5.1, 5.56, '', [457, 400, 457, 400, 457, 400, 457, 400, 457, 400, 457, 400, 457, 400, 457, 400, 457, 400, 457, 400, 457, 401]],
    ['tv', 'Miks mu kindral balletiseelikus on?', 5.62, 6.3, '', [455, 402, 453, 404, 451, 407, 449, 411, 446, 415, 443, 420, 439, 425, 436, 430, 433, 435, 430, 440, 427, 445, 425, 449, 422, 453, 420, 456, 419, 458]],
    ['tv', 'Õhutõrje töötab plaanipäraselt!', 6.38, 7.05, '', [418, 461, 418, 461, 418, 461, 418, 461, 418, 461, 418, 461, 418, 461, 418, 461, 418, 461, 418, 461, 418, 461, 418, 461, 418, 461, 418, 461, 418, 461]],
    ['tv', 'Näete? Läks minema.', 7.14, 7.76, '', [418, 461, 418, 461, 418, 461, 418, 461, 418, 461, 418, 461, 418, 461, 418, 461, 418, 461, 418, 461, 418, 461, 418, 461, 418, 461, 418, 461]],
    ['bomb', 'See polnud mina.', 8.5, 9.0, '', [820, 664, 820, 664, 820, 665, 819, 664, 819, 663, 819, 662, 819, 661, 819, 660, 818, 658, 818, 657, 818, 655]],
    ['tv', 'Kõik on plaanipärane!', 9.02, 9.5, 'vasak', [362, 545, 362, 544, 362, 542, 362, 540, 362, 539, 362, 538, 362, 537, 362, 536, 362, 534, 362, 534, 362, 533]],
    ['split', 'Vabandust, see on mu nõbu.', 10.62, 11.4, '', [265, 553, 266, 559, 269, 573, 271, 566, 270, 543, 269, 547, 268, 555, 265, 570, 261, 583, 257, 564, 255, 554, 255, 559, 259, 568, 263, 585, 267, 565, 269, 553, 269, 553]],
    ['heavy', 'Telekat ei ole enam.', 11.5, 12.2, '', [719, 648, 721, 633, 723, 624, 723, 623, 722, 629, 719, 642, 716, 638, 714, 627, 714, 625, 716, 632, 717, 638, 717, 639, 717, 639, 716, 639, 715, 639, 714, 639]],
    ['tv', 'On küll!', 12.62, 13.15, 'vasak', [361, 533, 362, 533, 362, 533, 362, 533, 362, 533, 363, 533, 363, 533, 363, 533, 364, 533, 364, 533, 364, 533, 364, 533]],
    ['split', 'Kas homme tuleb kordus?', 13.3, 14.05, '', [271, 575, 271, 575, 271, 575, 271, 575, 271, 575, 271, 576, 271, 576, 271, 576, 271, 576, 271, 576, 271, 576, 270, 576, 270, 576, 270, 576, 269, 576, 269, 576, 269, 576]]
  ]/*</LINES>*/;
  function ss(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function mix(a, b, k) { return a + (b - a) * k; }
  function back(x) { x = Math.max(0, Math.min(1, x)) - 1; return 1 + 2.2 * x * x * x + 1.2 * x * x; }
  function lang() { return root.SlingI18n ? root.SlingI18n.lang : 'et'; }
  function vid(base, name, poster) {
    var v = document.createElement('video'); v.muted = true; v.defaultMuted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.setAttribute('aria-hidden', 'true'); v.preload = 'auto'; v.disablePictureInPicture = true; if (poster) v.poster = base + 'film/' + poster;
    [['mp4', 'video/mp4; codecs="avc1.64002a"'], ['webm', 'video/webm; codecs="vp9"']].forEach(function (q) { var s = document.createElement('source'); s.src = base + 'film/' + name + '.' + q[0]; s.type = q[1]; v.appendChild(s); });
    return v;
  }
  var ready = null;
  function preload(base) { if (!ready) { ready = { a: vid(base, 'finaal'), b: vid(base, 'lopp-' + lang()) }; ready.b.loop = true; ready.a.load(); ready.b.load(); } return ready; }
  function play(cv, o) {
    var x = cv.getContext('2d'), T = o.t, dead = false, raf = 0, t0 = 0, last = 0, W = 0, H = 0, D = 1, R = 30, nar = false, ended = false, endT = 0, endB = END, roomR = 0, roomB = 0, evn = 0, said = -1, aT = null, hidAt = 0, drew = false, sX = 0, sY = 0, looped = false, fail = false, born = performance.now(), rmt = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var old = cv.parentNode.querySelector('.film'); if (old) old.remove();
    var V = preload(o.base), box = document.createElement('div'); ready = null; box.className = 'film'; box.innerHTML = '<div></div>'; var mv = box.firstChild; mv.appendChild(V.a); mv.appendChild(V.b); var bg = document.createElement('i'); bg.style.backgroundImage = 'url(' + new URL(o.base + 'film/taust.webp', document.baseURI).href + ')'; mv.appendChild(bg); var sn = document.createElement('u'); box.appendChild(sn); cv.parentNode.insertBefore(box, cv);
    function size() { var w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, root.devicePixelRatio || 1); if (w === W && h === H) return; W = w; H = h; D = d; cv.width = Math.round(w * d); cv.height = Math.round(h * d); nar = W < H * 0.8; R = Math.min(H * 0.085, W * 0.09);  }
    // mull: ots (X, Y) on täpselt rääkija küljes, kast ise järgneb sujuvalt ja jääb alati ekraanile
    function say(txt, X, Y, k, left, dt, tx, ty, lift) {   // (X, Y) seab kasti, (tx, ty) on saba ots, lift = kasti alumine serv ei lähe sellest madalamale
     
      if (k <= 0.01) return; var fs = Math.max(15, Math.min(40, nar ? W * 0.05 : R * 0.42)), mg = 8, L = [txt], i; x.font = fs + 'px "AK Display", Rubik, sans-serif';
      if (x.measureText(txt).width > fs * (left ? 7 : nar ? 9 : 13)) { var ws = txt.split(' '), bestD = 1e9; for (i = 1; i < ws.length; i++) { var a0 = ws.slice(0, i).join(' '), b0 = ws.slice(i).join(' '), dd = Math.max(x.measureText(a0).width, x.measureText(b0).width) - (/[.?!]$/.test(a0) ? fs * 2 : 0); if (dd < bestD) { bestD = dd; L = [a0, b0]; } } }
      var w = Math.max.apply(null, L.map(function (q) { return x.measureText(q).width; })) + fs * 1.3, h = fs * (0.9 + 1.2 * L.length), g = fs * 0.55, tw = fs * 0.36, wx = left ? X - g - w : X - w * (0.5 + (X < fr.x + fr.w * 0.42 ? 0.2 : X > fr.x + fr.w * 0.58 ? -0.2 : 0)), wy = left ? Y - h * (nar ? 1.02 : 0.72) : Y - g - h;
      wx = Math.max(mg, Math.min(W - w - mg, wx)); if (lift) wy = Math.min(wy, lift - h); wy = Math.max(mg, wy); if (dt < 0) { sX = wx; sY = wy; } else { var f = 1 - Math.exp(-dt * 9); sX += (wx - sX) * f; sY += (wy - sY) * f; }
      var bx = sX, by = left ? sY : Math.min(sY, Y - h - 5), r = Math.min(12, h * 0.3), c, a = 0; x.save(); x.translate(X, Y); x.scale(k, k); x.translate(-X, -Y); x.beginPath();
      // kast ja saba on üks joon: saba algab kasti servast ja lõpeb rääkija juures
      x.moveTo(bx + r, by); x.lineTo(bx + w - r, by); x.quadraticCurveTo(bx + w, by, bx + w, by + r);
      if (left) { c = Math.max(by + r + tw, Math.min(by + h - r - tw, Y)); x.lineTo(bx + w, c - tw); x.lineTo(Math.max(tx, bx + w + 6), ty); x.lineTo(bx + w, c + tw); }
      x.lineTo(bx + w, by + h - r); x.quadraticCurveTo(bx + w, by + h, bx + w - r, by + h);
      if (!left) { c = Math.max(bx + r + tw, Math.min(bx + w - r - tw, X)); x.lineTo(c + tw, by + h); x.lineTo(tx, ty); x.lineTo(c - tw, by + h); }
      x.lineTo(bx + r, by + h); x.quadraticCurveTo(bx, by + h, bx, by + h - r); x.lineTo(bx, by + r); x.quadraticCurveTo(bx, by, bx + r, by); x.closePath();
      x.fillStyle = '#fff8e7'; x.strokeStyle = '#5a3423'; x.lineWidth = Math.max(2, fs * 0.09); x.lineJoin = 'round'; x.stroke(); x.fill();
      x.fillStyle = '#8e2117'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (i = 0; i < L.length; i++) x.fillText(L[i], bx + w / 2, by + h / 2 + fs * 0.04 + (i - (L.length - 1) / 2) * fs * 1.2); x.restore(); x.textBaseline = 'alphabetic';
      play.mull = { x: bx, y: by, w: w, h: h, tx: tx, ty: ty };
    }
    // kadreering: kõik tegelased mahuvad alati ekraanile. Enne hüpet ulatuvad nad pildis 0,02..0,93, pärast teleri otsa hüppamist 0,215..0,88 ja kaamera saab lähemale tulla.
    // Kui film ekraani ei täida, jätkavad taevas ja lumi (film/taust.webp) servadest edasi.
    var fr = { x: 0, y: 0, w: 1, h: 1 }, ext = null;
    function frameAt(b) {
      var k = ss(0, 1.5, endT), z = ss(9.95, 11.2, b), a = mix(0.012, 0.205, z), c = mix(0.94, 0.89, z), wa = W - (nar ? 0 : roomR * k), ha = H - (nar ? roomB * k : 0), cover = Math.max(W, H * AR), w = Math.min(mix(cover, cover * 1.32, k), wa / (c - a)), h, X, Y;
      if (nar) w = Math.min(w, mix(w, Math.max(W, ha * AR * 1.02), k)); h = w / AR; X = wa / 2 - (a + c) / 2 * w; if (w >= W) X = Math.max(Math.min(X, 0), Math.min(W - w, wa - c * w));
      Y = h > ha ? -Math.min((h - ha) * 0.5, 0.045 * h) : (ha - h) * (nar ? 0.46 : 0.6);
      fr.x = X; fr.y = Y; fr.w = w; fr.h = h; mv.style.transform = 'translate3d(' + X.toFixed(2) + 'px,' + Y.toFixed(2) + 'px,0) scale(' + (w / 1920).toFixed(5) + ')';
      var e = X > 0.5 || Y > 0.5 || X + w < W - 0.5 || Y + h < H - 0.5; if (e !== ext) { ext = e; box.className = 'film' + (e ? ' lai' : ''); }
    }
    function snd(k, g) { if (o.audio) o.audio.play(k, g); }
    var EV = [[(2.3 - T0) / BAR, function () { snd('ui:main', 0.8); }], [7.52, function () { snd('fin:vile', 1); }], [8, function () { snd('blast', 1); snd('hit:tv', 1); snd('hit:stone', 0.9); }], [8.22, function () { snd('hit:crate', 0.35); }], [8.42, function () { snd('hit:ground', 0.4); }],
      [9.55, function () { snd('launch', 0.6); }], [10.05, function () { snd('hit:crate', 0.5); }], [10.12, function () { snd('launch', 0.7); }], [10.5, function () { snd('hit:crate', 1); snd('hit:tv', 0.35); }], [10.55, function () { snd('blast', 0.16); }], [10.95, function () { snd('blast', 0.14); }], [(TE + 0.35 - T0) / BAR, function () { snd('ui:main', 0.7); }]];
    function talk(b, dt) {
      for (var i = 0, on = -1, fresh = false; i < LINES.length; i++) if (b >= LINES[i][2] && b < LINES[i][3]) on = i;
      if (on !== said) { said = on; fresh = true; if (on >= 0 && o.audio && o.audio.talk) o.audio.talk('fin', LINES[on][0] === 'tv' ? 'foe-5' : LINES[on][0], '', Math.min(1.6, (LINES[on][3] - LINES[on][2]) * BAR * 0.7), T(LINES[on][1])); }
      if (on < 0) { if (drew) { x.clearRect(0, 0, W, H); drew = false; } return; }
      var q = LINES[on], P = q[5], n = P.length / 2 - 1, u = Math.max(0, Math.min(n - 1e-6, (b - q[2]) / (q[3] - q[2]) * n)), i0 = u | 0; u -= i0; x.clearRect(0, 0, W, H); drew = true;
      // teleris räägib Putin: saba ulatub ekraanil tema peani; katki teleril ekraani servani. Püsti jääb kast teleri kohale, et pilti mitte katta
      var X = fr.x + mix(P[i0 * 2], P[i0 * 2 + 2], u) / 1000 * fr.w, Y = fr.y + mix(P[i0 * 2 + 1], P[i0 * 2 + 3], u) / 1000 * fr.h, tv = q[0] === 'tv', side = q[4] === 'vasak';
      say(T(q[1]), X, Y, back(ss(q[2], q[2] + 0.13, b)) * (1 - ss(q[3] - 0.07, q[3], b)), side, fresh ? -1 : dt, X + (tv ? (side ? 0.026 : 0.068) * fr.w : 0), Y + (tv ? (side ? 0.012 : 0.098) * fr.h : 0), nar && b < 8 && q[0] === 'heavy' ? fr.y + fr.h * 0.36 : 0);
    }
    // film käib taktikella järgi: väike vahe silutakse kiirusega, suur vahe hüppega
    function slave(v, at) {
      if (v.readyState < 2) return; if (v.paused && !v.ended) { var p = v.play(); if (p && p.catch) p.catch(function () { fail = true; }); }
      var e = at - v.currentTime, a = Math.abs(e); if (v.seeking) return; if (a > 0.35 && v.seekable.length && v.seekable.end(v.seekable.length - 1) > at) { v.currentTime = at + 0.05; v.playbackRate = 1; } else { var r = a > 0.025 ? 1 + Math.max(-0.12, Math.min(0.25, e * 1.2)) : 1; if (Math.abs(v.playbackRate - r) > 0.01) v.playbackRate = r; }
    }
    function follow(now) {
      if (aT == null || !o.audio || !o.audio.time || o.audio.state() !== 'running') return; var e = (o.audio.time() - aT) - (now - t0) / 1000, a = Math.abs(e);
      if (a > 0.25) { t0 -= e * 1000; last = now; } else if (a > 0.03) t0 -= e * 60;
    }
    function vis() { var n = performance.now(); if (document.hidden) hidAt = n; else if (hidAt) { if (t0) { t0 += n - hidAt; last += n - hidAt; } else born += n - hidAt; hidAt = 0; } }
    document.addEventListener('visibilitychange', vis);
    function dots(now) { if (now - born < 700) return; x.clearRect(0, 0, W, H); drew = true; for (var i = 0; i < 3; i++) { x.globalAlpha = 0.35 + 0.5 * Math.max(0, Math.sin(now / 220 - i * 0.8)); x.fillStyle = '#fff8e7'; x.beginPath(); x.arc(W / 2 + (i - 1) * 22, H / 2, 6, 0, 7); x.fill(); } x.globalAlpha = 1; }
    function go(now) {   // film mängib: käivita kell ja muusika samal hetkel
      t0 = last = now; if (!rmt && o.audio && o.audio.ballet) { o.audio.ballet(true, T0, BEAT, o.base + 'snd/finaal.mp3'); if (o.audio.time && o.audio.state() !== 'none') aT = o.audio.time(); }
      x.clearRect(0, 0, W, H); drew = false; if (rmt) skip();
    }
    function frame(now) {
      if (dead) return; raf = root.requestAnimationFrame(frame); size();
      if (!t0) { frameAt(-1); if (fail || now - born > LOAD) { still(now); return; } if (V.a.readyState >= 3 && !V.a.paused) go(now); else dots(now); return; }
      follow(now); var t = (now - t0) / 1000, dt = Math.min(0.05, Math.max(0, (now - last) / 1000)), b = (t - T0) / BAR; last = now; if (ended) endT += dt; frameAt(b);
      if (t < TE && !looped) { slave(V.a, t); if (t > TE - 3 && V.b.readyState < 1) V.b.load(); }
      else if (!looped) { looped = true; var p = V.b.play(); if (p && p.catch) p.catch(function () {}); var show = function () { V.b.style.opacity = 1; setTimeout(function () { V.a.pause(); }, 120); }; if (V.b.requestVideoFrameCallback) V.b.requestVideoFrameCallback(show); else V.b.addEventListener('timeupdate', show, { once: true }); setTimeout(show, 1500); }
      while (evn < EV.length && b >= EV[evn][0]) { if (b < EV[evn][0] + 0.4) EV[evn][1](); evn++; }
      if (o.audio && o.audio.buzz && !ended) o.audio.buzz(b < 5.65 || b > 7.75 ? 0 : 0.6 * ss(5.65, 6.4, b) * (1 - ss(7.12, 7.7, b)), 1.15 - 0.12 * ss(6.2, 6.5, b) + 0.4 * ss(7.0, 7.3, b));
      talk(b, dt); if (b > endB) end();
    }
    function still(now) { t0 = last = now - (TE + 5) * 1000; looped = true; evn = EV.length; V.b.poster = o.base + 'film/lopp.webp'; V.b.style.opacity = 1; endB = 0; }   // film ei tule (võrk, säästurežiim): lõpupilt ja kokkuvõte
    function end() { if (ended) return; ended = true; if (o.audio && o.audio.buzz) o.audio.buzz(0, 1); if (o.onEnd) o.onEnd(); }
    function skip() { if (ended || !t0) return; aT = null; if ((last - t0) / 1000 < TE + 0.2) { t0 = last - (TE + 0.2) * 1000; evn = EV.length - 1; if (o.audio && o.audio.ballet) o.audio.ballet(false); if (o.audio && o.audio.buzz) o.audio.buzz(0, 1); } endB = Math.min(endB, ((last - t0) / 1000 + 1.6 - T0) / BAR); }
    size(); frameAt(-1); V.a.addEventListener('error', function () { fail = !t0; }, true); var p0 = V.a.play(); if (p0 && p0.catch) p0.catch(function () { if (!dead && !t0) fail = true; }); raf = root.requestAnimationFrame(frame);
    return { room: function (r, bt) { roomR = r; roomB = bt; }, stop: function () { dead = true; document.removeEventListener('visibilitychange', vis); root.cancelAnimationFrame(raf); [V.a, V.b].forEach(function (v) { v.pause(); }); box.remove(); if (o.audio && o.audio.ballet) { o.audio.ballet(false); o.audio.buzz(0, 1); } }, skip: skip, get ended() { return ended; }, get time() { return t0 ? (last - t0) / 1000 : 0; }, get film() { return V; }, get kaader() { return fr; }, get mull() { return drew ? play.mull : null; }, seek: function (b) { aT = null; t0 = last - (T0 + BAR * b) * 1000; } };
  }
  root.SlingFinale = { play: play, preload: preload };
})(typeof window !== 'undefined' ? window : globalThis);
