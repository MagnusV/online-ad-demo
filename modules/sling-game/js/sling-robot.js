/* SlingRobot: kontrollib taset ilma brauserita (node, Worker või leht).
 * SlingRobot.check(level, { onProgress(done, total) }) -> {
 *   stable, won, shots, seq, score, stars, deterministic, weakLoses, forgiving (0..1) }
 * Ahne robot: igal viskel proovib kõik tõmbed (ja oskuse ajastused) ja valib parima.
 */
(function (root) {
  'use strict';
  function S() { return root.Sling || (typeof require !== 'undefined' ? require('./sling-engine.js') : null); }

  var PULLS = [];
  for (var len = 70; len <= 150; len += 10) for (var a = 5; a <= 70; a += 5) {
    var r = a * Math.PI / 180; PULLS.push([-Math.cos(r) * len, Math.sin(r) * len]);
  }
  var ABIL_STEPS = [null, 20, 35, 50, 65];

  // vise = [tõmme x, tõmme y, mitmendal lennusammul oskus või null]
  function shoot(g, v) {
    g.launch(v[0], v[1]);
    var n = 0;
    while (g.state !== 'aim' && g.state !== 'won' && g.state !== 'lost' && n++ < 3000) {
      if (v[2] != null && n === v[2]) g.useAbility();
      g.step();
    }
  }
  function play(level, seq) {
    var g = S().createGame(level);
    for (var i = 0; i < 90; i++) g.step();
    for (var k = 0; k < seq.length; k++) { if (g.state !== 'aim') break; shoot(g, seq[k]); }
    return g;
  }
  // Paigal = 10 s jooksul ei purune midagi ja ükski keha ei nihku üle 3 px ega pöördu üle 2°.
  function stable(level) {
    var g = S().createGame(level), b0 = g.blocks.length, t0 = g.targets.length;
    for (var i = 0; i < 30; i++) g.step();
    var all = g.blocks.concat(g.targets), p0 = all.map(function (b) { return [b.position.x, b.position.y, b.angle]; });
    for (i = 0; i < 600; i++) g.step();
    if (g.blocks.length !== b0 || g.targets.length !== t0 || g.score !== 0) return false;
    for (i = 0; i < all.length; i++) {
      if (Math.hypot(all[i].position.x - p0[i][0], all[i].position.y - p0[i][1]) > 3) return false;
      if (Math.abs(all[i].angle - p0[i][2]) > 2 * Math.PI / 180) return false;
    }
    return true;
  }

  function check(level, opts) {
    opts = opts || {};
    var shots = level.shots || [], defs = S().DEFAULTS.projectiles;
    var total = 0, done = 0, i;
    for (i = 0; i < shots.length; i++) total += PULLS.length * (defs[shots[i]] && defs[shots[i]].ability ? (defs[shots[i]].robotSteps || ABIL_STEPS).length : 1);
    var res = { stable: stable(level), won: false, shots: shots.length, seq: [] };
    var seq = [];
    // 1. katse valib iga lasu punktide järgi; kui see jookseb kinni, siis 2. katse selle järgi, kui palju vastaste elusid alles jääb
    for (var mode = 0; mode < 2 && !res.won; mode++) { seq = []; for (var shot = 0; !res.won; shot++) {
      // boss annab elu kaotades kuuli juurde: järjekord tuleb mängust, mitte taseme algusest
      var now = play(level, seq); if (now.state !== 'aim' || !now.current) break;
      var kind = now.current.type;
      var steps = defs[kind] && defs[kind].ability ? (defs[kind].robotSteps || ABIL_STEPS) : [null], best = null;
      for (i = 0; i < PULLS.length; i++) for (var j = 0; j < steps.length; j++) {
        var v = [Math.round(PULLS[i][0] * 10) / 10, Math.round(PULLS[i][1] * 10) / 10, steps[j]];
        var g = play(level, seq.concat([v]));
        var val = g.score + (g.state === 'won' ? 1e6 : 0) - (mode ? 2e4 * g.targets.reduce(function (n, t) { return n + (t.sl.dead ? 0 : t.sl.lives || 1); }, 0) : 0);
        if (!best || val > best.val) best = { val: val, v: v, state: g.state };
        done++;
        if (opts.onProgress && done % 25 === 0) opts.onProgress(Math.min(done, total), total);
      }
      seq.push(best.v); res.won = best.state === 'won';
    } }
    var gw = play(level, seq), st = gw.getState();
    res.seq = seq; res.score = st.score; res.stars = st.stars; res.won = gw.state === 'won';
    res.deterministic = play(level, seq).score === gw.score;
    res.weakLoses = play(level, shots.map(function () { return [-30, 5, null]; })).state === 'lost';
    // Andestavus: hea mängija kordab roboti plaani väikese käeveaga (±3°, ±8 px, oskus ±5 sammu).
    // Näitab, kas tase on habras (õnnestub ainult noatera pealt) või kannab head mõtet.
    var N = opts.forgiveN == null ? 20 : opts.forgiveN, wins = 0, sd = 7;
    var rnd = function () { sd = sd * 16807 % 2147483647; return sd / 2147483647; }, pm = function (x) { return (rnd() * 2 - 1) * x; };
    var plan = seq.concat(shots.slice(seq.length).map(function (_, i) { return seq[i % seq.length]; }));
    for (var t = 0; t < N && seq.length; t++) {
      var noisy = plan.map(function (v) {
        var len = Math.sqrt(v[0] * v[0] + v[1] * v[1]) + pm(8), an = Math.atan2(v[1], -v[0]) + pm(3) * Math.PI / 180;
        return [-Math.cos(an) * len, Math.sin(an) * len, v[2] == null ? null : Math.max(1, v[2] + Math.round(pm(5)))];
      });
      if (play(level, noisy).state === 'won') wins++;
    }
    res.forgiving = N ? wins / N : null;
    if (opts.onProgress) opts.onProgress(total, total);
    return res;
  }

  var SlingRobot = { check: check, play: play, stable: stable, PULLS: PULLS };
  if (typeof module !== 'undefined' && module.exports) module.exports = SlingRobot;
  root.SlingRobot = SlingRobot;
})(typeof window !== 'undefined' ? window : globalThis);
