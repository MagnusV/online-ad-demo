/**
 * Kabe reeglid ja arvuti käigud, ilma ekraanita.
 * Laud on arv massiivis (size*size): 1 tops, 2 topsi tamm, -1 suhkur, -2 suhkru tamm, 0 tühi.
 * Reeglid: võtmine on kohustuslik, lihtnupp võtab ka tagasi, tamm liigub kaugele, võttes tammiks saanud nupp võtab edasi tammina.
 * Käik: { path: [ruut, ...], caps: [ruut, ...], crown: true kui nupp sai tammiks }.
 */
(function (window) {
  'use strict';
  const AdModules = (window.AdModules = window.AdModules || {});
  const SLIP = 0.4;
  const DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

  function initial(size) {
    const b = new Array(size * size).fill(0), rows = size >= 8 ? 3 : 2;
    for (let r = 0; r < size; r += 1) for (let c = 0; c < size; c += 1) {
      if ((r + c) % 2 === 1) b[r * size + c] = r < rows ? -1 : r >= size - rows ? 1 : 0;
    }
    return b;
  }
  const lastRow = function (side, size) { return side > 0 ? 0 : size - 1; };

  function captures(b, n, from, out) {
    const start = b[from], side = start > 0 ? 1 : -1, taken = [];
    b[from] = 0;
    (function walk(at, king, path, crown) {
      const r0 = Math.floor(at / n), c0 = at % n;
      let found = false;
      for (let i = 0; i < 4; i += 1) {
        const dr = DIRS[i][0], dc = DIRS[i][1];
        let r = r0 + dr, c = c0 + dc;
        while (king && r >= 0 && r < n && c >= 0 && c < n && !b[r * n + c]) { r += dr; c += dc; }
        if (r < 0 || r >= n || c < 0 || c >= n) continue;
        const hit = r * n + c;
        if (b[hit] * side >= 0 || taken.indexOf(hit) >= 0) continue;
        const lands = [];
        r += dr; c += dc;
        while (r >= 0 && r < n && c >= 0 && c < n && !b[r * n + c]) { lands.push(r * n + c); if (!king) break; r += dr; c += dc; }
        if (!lands.length) continue;
        found = true;
        taken.push(hit);
        // Tamm peab peatuma ruudul, kust saab edasi võtta, kui selline on.
        const go = king && lands.length > 1 ? lands.filter(function (x) { return canTake(b, n, x, side, true, taken); }) : lands;
        (go.length ? go : lands).forEach(function (x) {
          const up = !king && Math.floor(x / n) === lastRow(side, n);
          walk(x, king || up, path.concat(x), crown || up);
        });
        taken.pop();
      }
      if (!found && path.length > 1) out.push({ path: path, caps: taken.slice(), crown: crown });
    })(from, Math.abs(start) === 2, [from], false);
    b[from] = start;
  }
  function canTake(b, n, at, side, king, taken) {
    const r0 = Math.floor(at / n), c0 = at % n;
    return DIRS.some(function (d) {
      let r = r0 + d[0], c = c0 + d[1];
      while (king && r >= 0 && r < n && c >= 0 && c < n && !b[r * n + c]) { r += d[0]; c += d[1]; }
      if (r < 0 || r >= n || c < 0 || c >= n || b[r * n + c] * side >= 0 || taken.indexOf(r * n + c) >= 0) return false;
      r += d[0]; c += d[1];
      return r >= 0 && r < n && c >= 0 && c < n && !b[r * n + c];
    });
  }

  function moves(b, n, side) {
    const take = [];
    for (let i = 0; i < b.length; i += 1) if (b[i] * side > 0) captures(b, n, i, take);
    if (take.length) return take;
    const quiet = [];
    for (let i = 0; i < b.length; i += 1) {
      if (b[i] * side <= 0) continue;
      const king = Math.abs(b[i]) === 2, r0 = Math.floor(i / n), c0 = i % n;
      for (let k = 0; k < 4; k += 1) {
        const dr = DIRS[k][0], dc = DIRS[k][1];
        if (!king && dr !== -side) continue;
        let r = r0 + dr, c = c0 + dc;
        while (r >= 0 && r < n && c >= 0 && c < n && !b[r * n + c]) {
          quiet.push({ path: [i, r * n + c], caps: [], crown: !king && r === lastRow(side, n) });
          if (!king) break;
          r += dr; c += dc;
        }
      }
    }
    return quiet;
  }

  function apply(b, m) {
    const a = b.slice(), v = a[m.path[0]];
    a[m.path[0]] = 0;
    for (let i = 0; i < m.caps.length; i += 1) a[m.caps[i]] = 0;
    a[m.path[m.path.length - 1]] = m.crown ? (v > 0 ? 2 : -2) : v;
    return a;
  }

  function value(b, n) {
    let s = 0;
    for (let i = 0; i < b.length; i += 1) {
      const v = b[i];
      if (!v) continue;
      const r = Math.floor(i / n), c = i % n, side = v > 0 ? 1 : -1, mid = n / 2 - Math.abs(c - (n - 1) / 2);
      if (v === 2 || v === -2) s += side * (290 + mid * 3);
      else { const up = side > 0 ? n - 1 - r : r; s += side * (100 + up * 5 + mid * 2 + (up === 0 ? 9 : 0)); }
    }
    return s;
  }

  function think(b, n, side, level) {
    const list = moves(b, n, side);
    if (list.length < 2) return list[0] || null;
    if (level === 'kerge' && Math.random() < SLIP) return list[Math.floor(Math.random() * list.length)]; // Kerge eksib: iga kolmas kuni teine käik on juhuslik (kohustuslik võtmine jääb)
    const now = function () { return window.performance ? performance.now() : Date.now(); };
    const until = now() + (level === 'raske' ? 260 : 120);
    let nodes = 0, out = false;
    function search(a, s, depth, al, be, ply) {
      nodes += 1;
      if ((nodes & 255) === 0 && now() > until) out = true;
      if (out) return 0;
      const ms = moves(a, n, s);
      if (!ms.length) return -20000 + ply;
      if (depth <= 0 && !ms[0].caps.length) return s * value(a, n);
      for (let i = 0; i < ms.length; i += 1) {
        const v = -search(apply(a, ms[i]), -s, depth - 1, -be, -al, ply + 1);
        if (v > al) al = v;
        if (al >= be) break;
      }
      return al;
    }
    const max = level === 'raske' ? 16 : level === 'tavaline' ? 4 : 1;
    let scored = list.map(function (m) { return { m: m, v: 0 }; });
    for (let d = level === 'raske' ? 2 : max; d <= max; d += 1) {
      const next = scored.map(function (x) { return { m: x.m, v: -search(apply(b, x.m), -side, d - 1, -1e6, 1e6, 1) }; });
      if (out) break;
      scored = next.sort(function (p, q) { return q.v - p.v; });
    }
    // Kerge arvuti eksib vahel, teised valivad võrdsete käikude vahel juhuslikult.
    const slack = level === 'kerge' ? 75 : 4;
    scored.sort(function (p, q) { return q.v - p.v; });
    const good = scored.filter(function (x) { return x.v >= scored[0].v - slack; });
    return good[Math.floor(Math.random() * good.length)].m;
  }

  // Pusle: kas topsid (külg 1) saavad vähemalt `need` suhkrut võtta `left` oma käiguga, hoolimata suhkru vastustest.
  // Tagastab käigud, millega pusle lahendub (tühi massiiv, kui ei lahendu). `got` on juba võetud suhkrute arv.
  function wins(b, n, m, need, left, got) {
    const nb = apply(b, m), g = got + m.caps.length;
    if (g >= need) return true;
    if (left <= 1) return false;
    const replies = moves(nb, n, -1);
    if (!replies.length) return true;
    return replies.every(function (r) {
      const rb = apply(nb, r);
      return moves(rb, n, 1).some(function (m2) { return wins(rb, n, m2, need, left - 1, g); });
    });
  }
  function solve(b, n, need, left, got) {
    return moves(b, n, 1).filter(function (m) { return wins(b, n, m, need, left, got || 0); });
  }

  AdModules.CheckersEngine = Object.freeze({ initial: initial, moves: moves, apply: apply, think: think, value: value, solve: solve });
})(typeof window === 'undefined' ? globalThis : window);
