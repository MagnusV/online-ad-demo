/* Finaali tõstestseen füüsikaga: droon (piiratud tõstejõud, kaldub kiirenduse suunas), elastne köis, teler jäiga kehana ja juhe seinas.
 * Arvutatakse korra ette, seega on tulemus igal seadmel sama. Ühik = teleri laius, nullpunkt = antenni jalg paigal seisval teleril, y alla.
 * SlingLift.make(pesa [x, y]) -> { at(s) -> [drooni x, y, kalle, antenni x, y, teleri nurk, sügavus], taut, thump, lift, cut, drop } (sekundites) */
(function (root) {
  'use strict';
  function make(sock) {
    var dt = 1 / 600, OUT = 5, END = 11, g = 5.6, M = 1, m = 0.55, I = 0.135, RC = 0.44, FEET = [[-0.36, 0.415], [0.36, 0.415]], LR = 0.12, HK = 0.117, KR = 900, CR = 13, KC = 420;
    var D = { x: -2.6, y: 0.15, vx: 2.4, vy: -0.4, a: 0, w: 0 }, T = { x: 0, y: RC, vx: 0, vy: 0, a: 0, w: 0 }, I0 = 0, th = m * g, rope = false, cable = true, cut = 0, z = 0, vz = 0, R = [], E = { taut: 0, thump: 0, lift: 0, cut: 0, drop: 9.36 }, air = 0, n = 0;
    var cx0 = 0.423, cy0 = 0.748, LC = Math.hypot(sock[0] - cx0, sock[1] - cy0) * 1.04;
    function pt(ox, oy) { var c = Math.cos(T.a), s = Math.sin(T.a); return [T.x + ox * c - oy * s, T.y + ox * s + oy * c, ox * c - oy * s, ox * s + oy * c]; }
    for (var s = 0; s <= END; s += dt, n++) {
      // kuhu droon tahab: tuleb hooga, peatub üle ääre, laskub konksu külge, kaks jõnksu, siis minek
      var tx = 0, ty = -0.36, F = 0, mx = 0;
      if (s > 1.75) ty = -0.225; if (s > 2.75) rope = s < E.drop;
      if (s > 3.05) { ty = -1.1; tx = -0.2; mx = 1; } if (s > 3.36) { ty = -0.3; tx = 0.05; mx = 0; } if (s > 3.95) { ty = -0.74; tx = -0.2; mx = 1; I0 = Math.min(1, I0 + dt * 1.05); }
      if (E.cut) { tx = 0.35 + (s - E.cut) * 0.42 + 0.16 * Math.sin((s - E.cut) * 1.7); ty = -0.6 - Math.min(1.1, Math.max(0, s - E.cut - 0.5) * 0.4); }
      if (s > E.drop) { ty = -3.2; I0 = Math.max(0, I0 - dt * 5); }
      var ax = 8 * (tx - D.x) - 3.9 * D.vx, ay = 20 * (ty - D.y) - 5.2 * D.vy; ax = Math.max(-5.5, Math.min(5.5, ax));
      var at = Math.max(-0.5, Math.min(0.5, ax / 9)) + (mx && !E.lift ? 0.05 * Math.sin(s * 47) : 0); D.w += (190 * (at - D.a) - 17 * D.w) * dt; D.a += D.w * dt;   // kalle järgneb viitega
      var want = m * (g - ay) + I0 * M * g * 1.04, lim = m * g + M * g * (mx || E.cut ? 1.42 : 0.5); th += (Math.max(0, Math.min(lim, want)) - th) * Math.min(1, dt * 16);   // mootorid ei reageeri kohe
      var fx = th * Math.sin(D.a) * 1.5, fy = m * g - th * Math.cos(D.a);
      var gx = 0, gy = M * g * (s > E.drop ? 2.1 : 1), tq = 0, A = pt(0, -RC), hx = D.x - Math.sin(D.a) * HK, hy = D.y + Math.cos(D.a) * HK, i, q;
      if (rope) { var dx = A[0] - hx, dy = A[1] - hy, d = Math.hypot(dx, dy) || 1e-6, vr = ((T.vx - T.w * A[3] - D.vx) * dx + (T.vy + T.w * A[2] - D.vy) * dy) / d, N = d > LR ? Math.max(0, KR * (d - LR) * 0.16 + CR * vr * 0.35) : 0; if (N > 0) { if (!E.taut && s > 3) E.taut = s; dx *= N / d; dy *= N / d; fx += dx; fy += dy; gx -= dx; gy -= dy; tq += A[2] * -dy - A[3] * -dx; } }
      if (cable) { var C = pt(cx0, cy0 - RC), ex = sock[0] - C[0], ey = sock[1] - C[1], e = Math.hypot(ex, ey), K = Math.max(0, e - LC) * KC * 0.12; if (K > 0) { ex *= K / e; ey *= K / e; gx += ex; gy += ey; tq += C[2] * ey - C[3] * ex; cut += dt; if (K > 7 || cut > 0.5 && E.lift) { cable = false; E.cut = s; T.w -= 0.55; T.vx -= 0.3; } } }
      var on = 0; if (s < E.drop - 1) for (i = 0; i < 2; i++) { q = pt(FEET[i][0], FEET[i][1]); var pen = q[1] - (RC + 0.415); if (pen > 0 && z < 0.02) { on = 1; var vy = T.vy + T.w * q[2], vx = T.vx - T.w * q[3], P = Math.max(0, 2600 * pen + 26 * vy), S = Math.max(-0.7 * P, Math.min(0.7 * P, -30 * vx)); gy -= P; gx += S; tq += q[2] * -P - q[3] * S; if (air > 0.05 && !E.thump) E.thump = s; if (air > 0.05) air = 0; } }
      if (!on) { air += dt; if (air > 0.12 && s > 3.9 && !E.lift) E.lift = s; }
      gx -= T.vx * 0.12; gy -= T.vy * 0.05; tq -= T.w * (rope ? 0.34 : 0.01);
      D.vx += fx / m * dt; D.vy += fy / m * dt; D.x += D.vx * dt; D.y += D.vy * dt; D.vx *= 1 - 0.5 * dt; D.vy *= 1 - 0.8 * dt;
      T.vx += gx / M * dt; T.vy += gy / M * dt; T.w += tq / I * dt; T.x += T.vx * dt; T.y += T.vy * dt; T.a += T.w * dt;
      if (E.cut && s > E.cut + 0.1) { vz = Math.min(1.25, vz + dt * 0.5); z += vz * dt; }   // kaugusesse: kiirendab, suurus = 1 / (1 + sügavus)
      if (n % OUT === 0) { A = pt(0, -RC); R.push([D.x, D.y, D.a, A[0], A[1], T.a, z]); }
    }
    E.at = function (t) { var u = Math.max(0, Math.min(R.length - 1.001, t / (dt * OUT))), a = Math.floor(u), k = u - a; return R[a].map(function (v, j) { return v + (R[a + 1][j] - v) * k; }); };
    return E;
  }
  root.SlingLift = { make: make };
})(typeof window !== 'undefined' ? window : globalThis);
