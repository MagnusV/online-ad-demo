/* Finaali tõstestseen. Drooni teekond on lavastatud (võtmed KEYS, mille vahel liigub pehme kõver), teler ripub sellel päris füüsikaga:
 * jäik keha raskuskeskme ja kahe jalaga, elastne köis, juhe seinas. Kõik arvutatakse korra ette, seega on tulemus igal seadmel sama.
 * Ühik = teleri laius, nullpunkt = antenni jalg paigal seisval teleril, y alla. Sügavus k = suurus (1 = lähedal).
 * SlingLift.make({ sock: [x, y], moon: [x, y], left: x }) -> { at(s) -> { dx, dy, da, x, y, a, k }, work(s), taut, thump, lift, cut, drop } (sekundites) */
(function (root) {
  'use strict';
  function make(o) {
    var N = 600, dt = 1 / N, END = 11, CUT = 5.46, DROP = 9.45, g = 5.6, M = 1, I = 0.13, RC = 0.44, FEET = [-0.36, 0.36], FY = 0.415, LR = 0.12, HK = 0.117;
    var L = o.left, mx = o.moon[0], my = o.moon[1], fl = Math.max(-0.7, L * 1.15), n = END * N + 1, i, j;
    function over(k) { return my - 0.68 * k; }   // drooni kõrgus, kui teler on kuu keskel
    var KEYS = [   // aeg, x, y, k
      [0, L * 1.9 - 0.4, 0.12, 1], [0.62, -0.42, -0.36, 1], [1.05, 0.13, -0.47, 1], [1.5, 0.07, -0.43, 1], [1.95, 0, -0.42, 1], [2.3, 0, -0.45, 1],   // tuleb hooga, sõidab üle, peatub, väike hoovõtt
      [2.72, 0, -0.226, 1], [3.1, 0, -0.222, 1],                                              // laskub, konks külge
      [3.24, 0.02, -0.2, 1], [3.5, -0.17, -0.335, 1], [3.72, -0.2, -0.345, 1], [3.86, -0.18, -0.33, 1],   // esimene jõnks: teler ühel jalal, rohkem ei jaksa
      [4.06, -0.02, -0.185, 1], [4.34, 0.02, -0.235, 1], [4.58, 0.05, -0.19, 1],              // vajub tagasi, hingab, võtab hoogu
      [4.84, -0.1, -0.4, 1], [5.12, -0.24, -0.5, 1], [5.42, -0.31, -0.52, 1],                 // teine katse: õhus, juhe hoiab
      [5.7, fl, -0.66, 0.99], [6.12, (fl + L) / 2, -0.44, 0.86], [6.62, L, -0.47, 0.62], [7.2, L * 1.02, -0.52, 0.4],   // juhe katkeb: lendab vasakule, vajub raskuse all, kogub end
      [7.75, Math.max(mx - 0.34, L - 0.15), over(0.29) + 0.04, 0.29], [8.35, mx - 0.12, over(0.225), 0.225], [9.0, mx + 0.06, over(0.2), 0.2], [9.45, mx + 0.27, over(0.185) + 0.01, 0.185],   // aeglaselt üle kuu
      [9.75, mx + 0.36, over(0.18) - 0.12, 0.175], [10.3, mx + 0.75, over(0.16) - 0.17, 0.155], [11, mx + 1.5, over(0.14) - 0.12, 0.13]];   // koorem libises lahti: hüppab üles ja kaob
    // pehme kõver läbi võtmete: monotoonsed kaldenurgad (ei võngu üle) ja siis silumine, et ka kiirendus oleks sujuv
    function curve(c) {
      var K = KEYS, m = [], q = new Float64Array(n), k = 0, d = []; for (i = 0; i < K.length - 1; i++) d.push((K[i + 1][c] - K[i][c]) / (K[i + 1][0] - K[i][0]));
      for (i = 0; i < K.length; i++) { var a = d[i - 1], b = d[i]; m.push(i === 0 ? b : i === K.length - 1 ? a : a * b <= 0 ? 0 : 2 * a * b / (a + b)); }
      for (i = 0; i < n; i++) { var t = i * dt; while (k < K.length - 2 && t > K[k + 1][0]) k++; var h = K[k + 1][0] - K[k][0], u = Math.min(1, (t - K[k][0]) / h), u2 = u * u, u3 = u2 * u; q[i] = (2 * u3 - 3 * u2 + 1) * K[k][c] + (u3 - 2 * u2 + u) * h * m[k] + (3 * u2 - 2 * u3) * K[k + 1][c] + (u3 - u2) * h * m[k + 1]; }
      for (var pass = 0; pass < 3; pass++) { var w = 21, s = 0, r = new Float64Array(n); for (j = -w; j <= w; j++) s += q[Math.max(0, Math.min(n - 1, j))]; for (i = 0; i < n; i++) { r[i] = s / (2 * w + 1); s += q[Math.min(n - 1, i + w + 1)] - q[Math.max(0, i - w)]; } q = r; }
      return q;
    }
    function bell(s, a, b, c, d) { function e(x, y) { var u = Math.max(0, Math.min(1, (s - x) / (y - x))); return u * u * (3 - 2 * u); } return e(a, b) * (1 - e(c, d)); }
    function work(s) { return Math.max(bell(s, 3.2, 3.45, 3.8, 4), bell(s, 4.6, 4.9, 5.5, 5.8), 0.75 * bell(s, 5.9, 6.2, 6.8, 7.6)); }   // mootorite pingutus
    var X = curve(1), Y = curve(2), Z = curve(3), tilt = 0, tw = 0, T = { x: 0, y: RC, vx: 0, vy: 0, a: 0, w: 0 }, R = [], E = { taut: 0, thump: 0, lift: 0, cut: CUT, drop: DROP }, air = 0, px = 0, py = 0, pvx = 0, pvy = 0, rel = false, fall = null;
    var cx0 = 0.423, cy0 = 0.748, LC = Math.hypot(o.sock[0] - cx0, o.sock[1] - cy0) * 1.03;
    function pt(ox, oy) { var c = Math.cos(T.a), s = Math.sin(T.a); return [T.x + ox * c - oy * s, T.y + ox * s + oy * c, ox * c - oy * s, ox * s + oy * c]; }
    for (i = 0; i < n; i++) {
      var s = i * dt, k = Z[i], ia = Math.max(1, Math.min(n - 2, i)), acx = (X[ia + 1] - 2 * X[ia] + X[ia - 1]) * N * N / Math.max(0.35, k), sh = bell(s, 3.4, 3.55, 3.8, 3.95) + bell(s, 4.85, 5, 5.4, 5.5);
      var want = Math.max(-0.46, Math.min(0.46, acx * 0.062)) - 0.1 * (bell(s, 3.35, 3.55, 3.8, 4) + bell(s, 4.75, 5, 5.4, 5.55)); tw += (150 * (want - tilt) - 21 * tw) * dt; tilt += tw * dt;   // kaldub kiirenduse suunas, viitega
      var da = tilt + 0.013 * sh * Math.sin(s * 58), dx = X[i], dy = Y[i] + 0.0035 * sh * Math.sin(s * 71) + 0.006 * Math.sin(s * 3.1) * k, hx = dx - Math.sin(da) * HK * k, hy = dy + Math.cos(da) * HK * k;
      if (i === 0) { px = hx; py = hy; } var hvx = (hx - px) * N, hvy = (hy - py) * N, hax = Math.max(-9, Math.min(9, (hvx - pvx) * N / k)), hay = Math.max(-9, Math.min(9, (hvy - pvy) * N / k)); px = hx; py = hy; if (i < 2) hax = hay = 0; pvx = hvx; pvy = hvy;
      if (s >= CUT && !rel) { rel = true; T.x -= hx; T.y -= hy; T.vx -= hvx; T.vy -= hvy; T.w += 0.5; }   // edasi arvutatakse konksu suhtes, siis võib kõik kahaneda
      if (s >= DROP && !fall) { var A0 = pt(0, -RC); fall = { x: hx + A0[0] * k, y: hy + A0[1] * k, vx: hvx + (T.vx - T.w * A0[3]) * k, vy: hvy, k: k }; }
      var ax, ay;
      if (!fall) {
        var gx = 0, gy = M * g, tq = 0, A = pt(0, -RC), bx = rel ? 0 : hx, by = rel ? 0 : hy, q; if (rel) { gx -= M * hax; gy -= M * hay; }
        if (s > 2.85) { var rx = A[0] - bx, ry = A[1] - by, d = Math.hypot(rx, ry) || 1e-6, vr = ((T.vx - T.w * A[3] - (rel ? 0 : hvx)) * rx + (T.vy + T.w * A[2] - (rel ? 0 : hvy)) * ry) / d, F = d > LR ? Math.max(0, 170 * (d - LR) + 9 * vr) : 0; if (F > 0) { if (!E.taut && s > 3.2) E.taut = s; rx *= F / d; ry *= F / d; gx -= rx; gy -= ry; tq += A[2] * -ry + A[3] * rx; } }
        if (!rel) {
          var C = pt(cx0, cy0 - RC), ex = o.sock[0] - C[0], ey = o.sock[1] - C[1], e = Math.hypot(ex, ey), K = Math.min(5, Math.max(0, e - LC) * 34); if (K > 0) { ex *= K / e; ey *= K / e; gx += ex; gy += ey; tq += C[2] * ey - C[3] * ex; }
          var on = 0; for (j = 0; j < 2; j++) { q = pt(FEET[j], FY); var pen = q[1] - (RC + FY); if (pen > 0) { on++; var vy = T.vy + T.w * q[2], vx = T.vx - T.w * q[3], Pn = Math.max(0, 2600 * pen + 34 * vy), S = Math.max(-0.75 * Pn, Math.min(0.75 * Pn, -30 * vx)); gy -= Pn; gx += S; tq += q[2] * -Pn - q[3] * S; } }
          if (on < 2) air += dt; else { if (air > 0.08 && s > 3.8 && !E.thump) E.thump = s; air = 0; } if (!on && s > 4.6 && !E.lift) E.lift = s;
        }
        gx -= T.vx * 0.16; gy -= T.vy * 0.05; tq -= T.w * (rel ? 0.1 : 0.2);
        T.vx += gx / M * dt; T.vy += gy / M * dt; T.w += tq / I * dt; T.x += T.vx * dt; T.y += T.vy * dt; T.a += T.w * dt; A = pt(0, -RC); ax = rel ? hx + A[0] * k : A[0]; ay = rel ? hy + A[1] * k : A[1];
      } else { fall.vy += g * 2.3 * fall.k * dt; fall.x += fall.vx * 0.5 * dt; fall.y += fall.vy * dt; T.a += (T.w * 0.4 + 0.9) * dt; ax = fall.x; ay = fall.y; k = Z[i]; }
      if (i % 5 === 0) R.push([dx, dy, da, ax, ay, T.a, k]);
    }
    E.work = work;
    E.at = function (t) { var u = Math.max(0, Math.min(R.length - 1.001, t * N / 5)), a = Math.floor(u), f = u - a, p = R[a], q = R[a + 1], v = p.map(function (z, c) { return z + (q[c] - z) * f; }); return { dx: v[0], dy: v[1], da: v[2], x: v[3], y: v[4], a: v[5], k: v[6] }; };
    return E;
  }
  root.SlingLift = { make: make };
})(typeof window !== 'undefined' ? window : globalThis);
