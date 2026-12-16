/**
 * AdModules.Game — iseseisev interaktiivse mängu + andmekogumise moodul.
 * Sisaldab 3 minimängu (Valikumäng, 3D füüsikaga Loosiratas, "Peatu õigel hetkel")
 * ning andmekogumise vormi (webhook / onSubmit / onLeadSubmit) + Aitäh-vaadet.
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core;

  function defaultRightStat(res) {
    return 'Skoor: ' + (res ? res.score : 0) + ' pt';
  }

  // Eraldi moodulit (AdModules.<Nimi>) avavate mängude register.
  const MODULE_GAMES = Object.freeze({
  });

  function getModuleGame(id) {
    return Object.prototype.hasOwnProperty.call(MODULE_GAMES, id) ? MODULE_GAMES[id] : null;
  }

  const GAME_TYPES = Object.freeze([
    { id: 'quiz', label: 'Valikumäng' },
    { id: 'wheel', label: 'Loosiratas' },
    { id: 'timing', label: 'Peatu õigel hetkel' },
    { id: 'pump', label: 'Kasva, aga ära plahvata' },
    { id: 'catch', label: 'Püüa brändimärk' },
    { id: 'scratch', label: 'Kraabi ja ava' },
    { id: 'twin', label: 'Kaksikmärk' },
    { id: 'checkers', label: 'Suhkruvaba kabe' },
    { id: 'memory', label: 'Mälu / Brändikaardid' },
    { id: 'sudoku', label: 'Brändi-sudoku' },
    { id: 'lockmaze', label: 'Ava lukk' },
    { id: 'drinksort', label: 'Joogi sorteerimine' },
    { id: 'connect', label: 'Ühendamismäng' },
    { id: 'drinkbar', label: 'Joogibaar' },
    { id: 'solitaire', label: 'Solitaire' },
    { id: 'bookquote', label: 'Vanasõnapusle' },
    { id: 'merge', label: 'Palliralli' },
    { id: 'tower', label: 'Lao torn' },
    { id: 'word', label: 'Päeva sõna' },
    { id: 'block', label: 'Täida ruudustik' },
    { id: 'bubble', label: 'Jäätisevitriin' },
    { id: 'match', label: 'Kolm ritta' },
    { id: 'parceltetris', label: 'Pakiladu' },
    { id: 'book-3d', label: '3D Raamatumäng' }
  ]);

  const VARIANTS = Object.freeze([
    { id: 'squeeze', label: 'Squeeze 50/50' },
    { id: 'overlay', label: 'Overlay 50/50' },
    { id: 'overlay16x9', label: '16:9 üle pildi' }
  ]);

  const WHEEL_SEGMENTS = Object.freeze([
    { label: '-25%', prize: '-25% aastatellimuselt', code: 'RATAS25', fill: '#581c87', text: '#faf5ff', defaultWeight: 5 },
    { label: 'Tasuta kuu', prize: '1 kuu digipaketti tasuta', code: 'KUU0', fill: '#1f1233', text: '#e9d5ff', defaultWeight: 10 },
    { label: '-15%', prize: '-15% e-poe ostult', code: 'RATAS15', fill: '#6b21a8', text: '#ffffff', defaultWeight: 20 },
    { label: 'VIP loos', prize: 'Topelthääl peaauhinna loosis', code: 'VIP2X', fill: '#190f29', text: '#e9d5ff', defaultWeight: 18 },
    { label: '-10%', prize: '-10% kogu valikult', code: 'RATAS10', fill: '#581c87', text: '#faf5ff', defaultWeight: 24 },
    { label: 'Kingitus', prize: 'Üllatuskingitus tellimusega', code: 'KINGITUS', fill: '#1f1233', text: '#e9d5ff', defaultWeight: 8 },
    { label: '-20%', prize: '-20% spordipaketilt', code: 'SPORT20', fill: '#7e22ce', text: '#ffffff', defaultWeight: 14 },
    { label: 'Peaauhind', prize: 'Weekend SPA pakett kahele', code: 'SPA2026', fill: '#f59e0b', text: '#170e02', defaultWeight: 1, isGrandPrize: true }
  ]);

  const TIMING_ROUNDS = Object.freeze([
    { round: 1, speed: 62, zoneWidth: 28, bullseyeWidth: 10 },
    { round: 2, speed: 88, zoneWidth: 21, bullseyeWidth: 7.5 },
    { round: 3, speed: 118, zoneWidth: 15, bullseyeWidth: 5.5 }
  ]);

  // "Kasva, aga ära plahvata" 3 vooru:
  // 0..dangerAt = turvaline | dangerAt..maxBurst = riskitsoon (võib plahvatada) | maxBurst..100% = kindel plahvatusala
  const PUMP_ROUNDS = Object.freeze([
    { round: 1, rate: 0.19, accel: 1.05, minBurst: 0.72, maxBurst: 0.90, dangerAt: 0.70, scoreMult: 1.0, badge: 'Rahulik algus' },
    { round: 2, rate: 0.27, accel: 1.40, minBurst: 0.67, maxBurst: 0.87, dangerAt: 0.65, scoreMult: 1.25, badge: 'Kiirem tempo' },
    { round: 3, rate: 0.34, accel: 1.70, minBurst: 0.62, maxBurst: 0.82, dangerAt: 0.60, scoreMult: 1.5, badge: 'Kõrge pinge' }
  ]);

  const PUMP_CONSOLATION_PTS = 25;

  function rollPumpBurstLimit(roundIdx) {
    const spec = PUMP_ROUNDS[Math.min(roundIdx, PUMP_ROUNDS.length - 1)] || PUMP_ROUNDS[0];
    return spec.minBurst + Math.random() * (spec.maxBurst - spec.minBurst);
  }

  function calcPumpPoints(charge, roundIdx) {
    if (charge <= 0) return 0;
    const spec = PUMP_ROUNDS[Math.min(roundIdx, PUMP_ROUNDS.length - 1)] || PUMP_ROUNDS[0];
    return Math.round(Math.pow(charge * 100, 1.48) * 1.45 * spec.scoreMult);
  }

  const PUMP_RING_R = 110;
  const PUMP_RING_CIRC = 2 * Math.PI * PUMP_RING_R;
  const PUMP_RING_ARC = PUMP_RING_CIRC * 0.75; // 270° ringmõõdik (135° → 405°)

  function describePumpArcPath(cx, cy, r, startDeg, endDeg) {
    const rad = Math.PI / 180;
    const x1 = cx + r * Math.cos(startDeg * rad);
    const y1 = cy + r * Math.sin(startDeg * rad);
    const x2 = cx + r * Math.cos(endDeg * rad);
    const y2 = cy + r * Math.sin(endDeg * rad);
    const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
    return 'M ' + x1.toFixed(2) + ' ' + y1.toFixed(2) +
      ' A ' + r + ' ' + r + ' 0 ' + largeArc + ' 1 ' +
      x2.toFixed(2) + ' ' + y2.toFixed(2);
  }

  function getPumpStatusLabel(charge, dangerAt, phase) {
    if (phase === 'burst') return 'Lõhkes!';
    if (phase === 'banked') return 'Lukustatud • ' + Math.round(Core.clamp(charge, 0, 1) * 100) + '%';
    if (phase === 'summary') return 'Koguskoor';
    const pct = Math.round(Core.clamp(charge, 0, 1) * 100);
    if (charge <= 0.01) return 'Rahulik • 0%';
    if (charge >= dangerAt) return 'Kõrge risk! • ' + pct + '%';
    if (charge >= dangerAt * 0.58) return 'Pinge kasvab • ' + pct + '%';
    return 'Rahulik • ' + pct + '%';
  }

  const DEFAULT_QUESTIONS = Object.freeze([
    {
      q: '1/3 • Milline reklaamilahendus püüab sinu hinnangul parima tähelepanu?',
      options: [
        { label: 'Squeezeback koos eraldi reklaamipinnaga', points: 2 },
        { label: '50/50 küljepaneel koos interaktiivse mänguga', points: 2 },
        { label: 'Kompaktne promobug nurgas', points: 1 }
      ]
    },
    {
      q: '2/3 • Mis paneb vaataja kampaanias kaasa lööma?',
      options: [
        { label: 'Kiire 3-sammuline valikumäng + loos', points: 2 },
        { label: 'Kohene sooduskood või kingitus', points: 2 },
        { label: 'Selge ja lühike üleskutse', points: 1 }
      ]
    },
    {
      q: '3/3 • Kas liigume edasi andmekogumise vormile?',
      options: [
        { label: 'Jah, täidan kontakti (data capture)', points: 2 },
        { label: 'Vaatan vormi eelvaadet', points: 1 }
      ]
    }
  ]);

  const DAILY_LIMIT_STORAGE_PREFIX = 'ad_mod_wheel_played_';
  const PUMP_BEST_STORAGE_KEY = 'ad_mod_pump_session_best';
  const LEADERBOARD_STORAGE_PREFIX = 'ad_mod_game_lb_';

  const DEFAULT_LEADERBOARD_SEEDS = Object.freeze({
    timing: [
      { name: 'Kertu K.', score: 325 },
      { name: 'Marten P.', score: 270 },
      { name: 'Liisa R.', score: 215 },
      { name: 'Oskar T.', score: 160 },
      { name: 'Eliise M.', score: 110 }
    ],
    pump: [
      { name: 'Rasmus V.', score: 1840 },
      { name: 'Laura M.', score: 1490 },
      { name: 'Karl-Erik T.', score: 1120 },
      { name: 'Greete L.', score: 860 },
      { name: 'Sander P.', score: 590 }
    ],
    catch: [
      { name: 'Anna-Liisa K.', score: 2350 },
      { name: 'Hendrik S.', score: 1850 },
      { name: 'Kaisa N.', score: 1400 },
      { name: 'Tanel R.', score: 950 },
      { name: 'Mia O.', score: 600 }
    ],
    quiz: [
      { name: 'Markus L.', score: 6 },
      { name: 'Grete V.', score: 6 },
      { name: 'Siim K.', score: 5 },
      { name: 'Helen R.', score: 5 },
      { name: 'Joonas P.', score: 4 }
    ],
    wheel: [
      { name: 'Katrin S.', score: 1000 },
      { name: 'Rivo T.', score: 500 },
      { name: 'Kadi M.', score: 500 },
      { name: 'Tarmo L.', score: 500 },
      { name: 'Merilin K.', score: 500 }
    ],
    scratch: [
      { name: 'Evelin P.', score: 1000 },
      { name: 'Kristjan R.', score: 500 },
      { name: 'Anneli V.', score: 500 },
      { name: 'Martin K.', score: 500 },
      { name: 'Triin M.', score: 500 }
    ],
    twin: [
      { name: 'Romet K.', score: 2640 },
      { name: 'Kärt V.', score: 2180 },
      { name: 'Sten M.', score: 1720 },
      { name: 'Lisette R.', score: 1290 },
      { name: 'Robin T.', score: 880 }
    ],
    checkers: [
      { name: 'Mihkel A.', score: 2540 },
      { name: 'Birgit S.', score: 2210 },
      { name: 'Kaspar N.', score: 1860 },
      { name: 'Hanna-Liis P.', score: 1430 },
      { name: 'Eerik K.', score: 980 }
    ],
    memory: [
      { name: 'Sandra L.', score: 1520 },
      { name: 'Oskar T.', score: 1340 },
      { name: 'Grete M.', score: 1180 },
      { name: 'Joonas P.', score: 990 },
      { name: 'Liina V.', score: 780 }
    ],
    sudoku: [
      { name: 'Kärt V.', score: 920 },
      { name: 'Romet K.', score: 840 },
      { name: 'Sandra L.', score: 760 },
      { name: 'Oskar T.', score: 680 },
      { name: 'Liina V.', score: 590 }
    ],
    lockmaze: [
      { name: 'Mihkel A.', score: 1190 },
      { name: 'Kärt V.', score: 1080 },
      { name: 'Romet K.', score: 970 },
      { name: 'Sandra L.', score: 850 },
      { name: 'Oskar T.', score: 720 }
    ],
    drinksort: [
      { name: 'Sandra L.', score: 960 },
      { name: 'Romet K.', score: 880 },
      { name: 'Kärt V.', score: 810 },
      { name: 'Mihkel A.', score: 730 },
      { name: 'Oskar T.', score: 650 }
    ],
    connect: [
      { name: 'Kärt V.', score: 1580 },
      { name: 'Romet K.', score: 1440 },
      { name: 'Sandra L.', score: 1310 },
      { name: 'Mihkel A.', score: 1180 },
      { name: 'Oskar T.', score: 1020 }
    ],
    drinkbar: [
      { name: 'Sandra L.', score: 1320 },
      { name: 'Kärt V.', score: 1210 },
      { name: 'Romet K.', score: 1090 },
      { name: 'Mihkel A.', score: 960 },
      { name: 'Oskar T.', score: 840 }
    ],
    solitaire: [
      { name: 'Kärt V.', score: 4860 },
      { name: 'Sandra L.', score: 4390 },
      { name: 'Romet K.', score: 3740 },
      { name: 'Mihkel A.', score: 3120 },
      { name: 'Oskar T.', score: 2480 }
    ],
    bookquote: [
      { name: 'Kärt V.', score: 2060 },
      { name: 'Sandra L.', score: 1870 },
      { name: 'Romet K.', score: 1640 },
      { name: 'Mihkel A.', score: 1390 },
      { name: 'Oskar T.', score: 1080 }
    ],
    match: [
      { name: 'Kärt V.', score: 24300 },
      { name: 'Mihkel A.', score: 17850 },
      { name: 'Sandra L.', score: 11200 },
      { name: 'Oskar T.', score: 6900 },
      { name: 'Romet K.', score: 3100 }
    ],
    bubble: [
      { name: 'Kärt V.', score: 2180 },
      { name: 'Mihkel A.', score: 1540 },
      { name: 'Sandra L.', score: 1120 },
      { name: 'Oskar T.', score: 760 },
      { name: 'Romet K.', score: 410 }
    ],
    block: [
      { name: 'Kärt V.', score: 1640 },
      { name: 'Mihkel A.', score: 1210 },
      { name: 'Sandra L.', score: 890 },
      { name: 'Oskar T.', score: 620 },
      { name: 'Romet K.', score: 340 }
    ],
    word: [
      { name: 'Kärt V.', score: 850 },
      { name: 'Mihkel A.', score: 700 },
      { name: 'Sandra L.', score: 700 },
      { name: 'Oskar T.', score: 550 },
      { name: 'Romet K.', score: 250 }
    ],
    tower: [
      { name: 'Sandra L.', score: 1480 },
      { name: 'Mihkel A.', score: 1120 },
      { name: 'Kärt V.', score: 790 },
      { name: 'Romet K.', score: 520 },
      { name: 'Oskar T.', score: 290 }
    ],
    merge: [
      { name: 'Romet K.', score: 3260 },
      { name: 'Kärt V.', score: 2740 },
      { name: 'Oskar T.', score: 2180 },
      { name: 'Sandra L.', score: 1590 },
      { name: 'Mihkel A.', score: 960 }
    ],
    parceltetris: [
      { name: 'Kärt V.', score: 7850 },
      { name: 'Romet K.', score: 5420 },
      { name: 'Sandra L.', score: 3960 },
      { name: 'Mihkel A.', score: 2310 },
      { name: 'Oskar T.', score: 1240 }
    ],
    'book-3d': [
      { name: 'Kärt V.', score: 1480 },
      { name: 'Sandra L.', score: 1340 },
      { name: 'Romet K.', score: 1190 },
      { name: 'Mihkel A.', score: 1020 },
      { name: 'Oskar T.', score: 860 }
    ]
  });

  function loadPumpSessionBest() {
    try {
      return Math.max(0, Number(window.sessionStorage.getItem(PUMP_BEST_STORAGE_KEY)) || 0);
    } catch (_) {
      return 0;
    }
  }

  function savePumpSessionBest(val) {
    try {
      window.sessionStorage.setItem(PUMP_BEST_STORAGE_KEY, String(Math.max(0, Math.round(val))));
    } catch (_) {}
  }

  const WHEEL_PHYSICS = Object.freeze({
    windupMs: 460,
    launchMs: 400,
    windupDeg: 38,
    pegContactHalfDeg: 7.2,
    fixedSubDt: 1 / 240,
    maxMs: 9800
  });

  const CONFETTI_COLORS = Object.freeze([
    '#facc15', '#fef08a', '#f59e0b', '#c084fc', '#f43f5e', '#38bdf8', '#34d399', '#ffffff'
  ]);

  function getDefaultWheelWeights() {
    return WHEEL_SEGMENTS.map(function (seg) { return seg.defaultWeight; });
  }

  function pickWeightedWheelIndex(weights) {
    let total = 0;
    for (let i = 0; i < weights.length; i += 1) {
      total += Math.max(0, Number(weights[i]) || 0);
    }
    if (total <= 0) {
      return Math.floor(Math.random() * WHEEL_SEGMENTS.length);
    }
    let roll = Math.random() * total;
    for (let i = 0; i < weights.length; i += 1) {
      roll -= Math.max(0, Number(weights[i]) || 0);
      if (roll <= 0) return i;
    }
    return weights.length - 1;
  }

  function getTodayKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return DAILY_LIMIT_STORAGE_PREFIX + y + '-' + m + '-' + d;
  }

  function hasSpunTodayDemo() {
    try {
      return window.localStorage.getItem(getTodayKey()) === '1';
    } catch (_) {
      return false;
    }
  }

  function markSpunTodayDemo() {
    try {
      window.localStorage.setItem(getTodayKey(), '1');
    } catch (_) {}
  }

  function clearSpunTodayDemo() {
    try {
      window.localStorage.removeItem(getTodayKey());
    } catch (_) {}
  }

  function getWheelSliceIndexAtAngle(angle) {
    const sliceCount = WHEEL_SEGMENTS.length;
    const stepDeg = 360 / sliceCount;
    const norm = (((360 - (angle % 360)) % 360) + 360) % 360;
    return Math.floor(((norm + stepDeg / 2) % 360) / stepDeg) % sliceCount;
  }

  function createWheelPhysicsState(startAngle) {
    const stepDeg = 360 / WHEEL_SEGMENTS.length;
    return {
      startAngle: startAngle,
      angle: startAngle,
      omega: 0,
      elapsedMs: 0,
      settledMs: 0,
      prevPegIndex: Math.floor((startAngle + stepDeg / 2) / stepDeg),
      flapperAngle: 0,
      flapperVel: 0,
      sceneTiltX: 24,
      sceneTiltY: -10,
      done: false
    };
  }

  function stepWheelPhysicsState(phys, peakOmega) {
    const stepDeg = 360 / WHEEL_SEGMENTS.length;
    const subDt = WHEEL_PHYSICS.fixedSubDt;
    const launchEndMs = WHEEL_PHYSICS.windupMs + WHEEL_PHYSICS.launchMs;
    phys.elapsedMs += subDt * 1000;

    if (phys.elapsedMs < WHEEL_PHYSICS.windupMs) {
      const u = phys.elapsedMs / WHEEL_PHYSICS.windupMs;
      const ease = u < 0.5
        ? 4 * u * u * u
        : 1 - Math.pow(-2 * u + 2, 3) / 2;
      const nextAngle = phys.startAngle - WHEEL_PHYSICS.windupDeg * ease;
      phys.omega = (nextAngle - phys.angle) / subDt;
      phys.angle = nextAngle;
      phys.sceneTiltX = 24 + 5.5 * ease;
      phys.sceneTiltY = -10 - 4.5 * ease;
    } else if (phys.elapsedMs < launchEndMs) {
      const u = (phys.elapsedMs - WHEEL_PHYSICS.windupMs) / WHEEL_PHYSICS.launchMs;
      phys.omega = peakOmega * (u * u);
      phys.angle += phys.omega * subDt;
      const release = 1 - u;
      phys.sceneTiltX = 24 + 5.5 * release * release;
      phys.sceneTiltY = -10 - 4.5 * release * release;
    } else {
      phys.sceneTiltX = 24;
      phys.sceneTiltY = -10;
      const speed = Math.abs(phys.omega);
      const sign = phys.omega >= 0 ? 1 : -1;
      const rel = ((((phys.angle % stepDeg) + stepDeg) % stepDeg) - stepDeg / 2);
      const absRel = Math.abs(rel);

      const viscousDrag = 0.36 * phys.omega;
      const dryFriction = speed > 1.0 ? sign * 14 : 0;
      let pegTorque = 0;
      let contactDamp = 0;

      if (absRel < WHEEL_PHYSICS.pegContactHalfDeg) {
        const normRel = rel / WHEEL_PHYSICS.pegContactHalfDeg;
        const springPush = Math.sin(normRel * Math.PI);
        const lowSpeedBoost = 1 + 2.4 * Core.clamp(1 - speed / 240, 0, 1);
        pegTorque = 155 * lowSpeedBoost * springPush;
        if (absRel < 1.3 && speed < 18) {
          pegTorque += (rel >= 0 ? 1 : -1) * 95;
        }
        contactDamp = 1.15 * phys.omega;

        const contactDepth = 1 - absRel / WHEEL_PHYSICS.pegContactHalfDeg;
        const contactTarget = -(phys.omega >= 0 ? 1 : -1) * contactDepth * 38;
        phys.flapperVel += (contactTarget - phys.flapperAngle) * 140 * subDt;
      }

      const alpha = -viscousDrag - dryFriction - contactDamp + pegTorque;
      phys.omega += alpha * subDt;
      phys.angle += phys.omega * subDt;

      const finalRel = Math.abs((((phys.angle % stepDeg) + stepDeg) % stepDeg) - stepDeg / 2);
      if (Math.abs(phys.omega) < 2.6 && finalRel > WHEEL_PHYSICS.pegContactHalfDeg * 0.85) {
        phys.settledMs += subDt * 1000;
      } else {
        phys.settledMs = 0;
      }
      if (phys.settledMs >= 180 || phys.elapsedMs >= WHEEL_PHYSICS.maxMs) {
        phys.done = true;
      }
    }

    const pegIndex = Math.floor((phys.angle + stepDeg / 2) / stepDeg);
    if (pegIndex !== phys.prevPegIndex) {
      const dir = pegIndex > phys.prevPegIndex ? 1 : -1;
      const kick = Core.clamp(220 + Math.abs(phys.omega) * 0.52, 220, 960);
      phys.flapperVel -= dir * kick;
      phys.prevPegIndex = pegIndex;
    }

    const fAcc = -560 * phys.flapperAngle - 21 * phys.flapperVel;
    phys.flapperVel += fAcc * subDt;
    phys.flapperAngle = Core.clamp(phys.flapperAngle + phys.flapperVel * subDt, -42, 42);
  }

  function solvePeakOmegaForTargetSlice(startAngle, targetIndex) {
    const stepDeg = 360 / WHEEL_SEGMENTS.length;
    const baseOmega = 1320 + Math.random() * 340;

    for (let attempt = 0; attempt < 48; attempt += 1) {
      const offset = attempt === 0 ? 0 : (attempt % 2 === 1 ? 1 : -1) * Math.ceil(attempt / 2) * 14;
      const candidate = Core.clamp(baseOmega + offset, 1180, 2180);
      const sim = createWheelPhysicsState(startAngle);
      while (!sim.done) {
        stepWheelPhysicsState(sim, candidate);
      }
      const landed = getWheelSliceIndexAtAngle(sim.angle);
      const rel = Math.abs((((sim.angle % stepDeg) + stepDeg) % stepDeg) - stepDeg / 2);
      if (landed === targetIndex && rel > 8.5) {
        return candidate;
      }
    }
    return baseOmega;
  }

  // Ühekordselt koostatud 3D loosiratta SVG-d ja sügavuskihid
  // Ratta SVG ehitatakse sektorite järgi, et iga klient saaks oma värvid ja auhinnad.
  function buildWheelSvg(segments) {
    const cx = 140;
    const cy = 140;
    const r = 118;
    const count = WHEEL_SEGMENTS.length;
    const stepDeg = 360 / count;
    let slices = '';
    let bulbs = '';

    for (let i = 0; i < count; i += 1) {
      const seg = segments[i];
      const midDeg = i * stepDeg;
      const startDeg = midDeg - stepDeg / 2;
      const startRad = ((startDeg - 90) * Math.PI) / 180;
      const endRad = ((midDeg + stepDeg / 2 - 90) * Math.PI) / 180;
      const x1 = (cx + r * Math.cos(startRad)).toFixed(2);
      const y1 = (cy + r * Math.sin(startRad)).toFixed(2);
      const x2 = (cx + r * Math.cos(endRad)).toFixed(2);
      const y2 = (cy + r * Math.sin(endRad)).toFixed(2);

      slices +=
        '<path d="M' + cx + ' ' + cy + ' L' + x1 + ' ' + y1 + ' A' + r + ' ' + r + ' 0 0 1 ' + x2 + ' ' + y2 + ' Z" ' +
          'fill="' + seg.fill + '" stroke="rgba(233,213,255,0.36)" stroke-width="1.3"/>' +
        '<g transform="rotate(' + (midDeg - 90) + ' ' + cx + ' ' + cy + ')">' +
          '<text x="' + (cx + 73) + '" y="' + cy + '" fill="' + seg.text + '" ' +
            'font-size="11.5" font-weight="700" text-anchor="middle" dominant-baseline="central">' +
            Core.escapeHtml(seg.label) +
          '</text>' +
        '</g>';
    }

    for (let b = 0; b < 16; b += 1) {
      const bRad = ((b * 22.5 - 90) * Math.PI) / 180;
      const bx = (cx + 129 * Math.cos(bRad)).toFixed(2);
      const by = (cy + 129 * Math.sin(bRad)).toFixed(2);
      const isGold = b % 2 === 0;
      bulbs +=
        '<circle class="ad-mod-gm-wheel__rim-bulb ad-mod-gm-wheel__rim-bulb--' + (b % 2) + '" ' +
          'cx="' + bx + '" cy="' + by + '" r="2.8" fill="' + (isGold ? '#fde68a' : '#d8b4fe') + '"/>';
    }

    return (
      '<svg class="ad-mod-gm-wheel__svg" viewBox="0 0 280 280" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="adModWheelGold" x1="0%" y1="0%" x2="100%" y2="100%">' +
            '<stop offset="0%" stop-color="#fef08a"/>' +
            '<stop offset="50%" stop-color="#f59e0b"/>' +
            '<stop offset="100%" stop-color="#b45309"/>' +
          '</linearGradient>' +
          '<radialGradient id="adModWheelInnerShadow" cx="50%" cy="50%" r="50%">' +
            '<stop offset="72%" stop-color="#000000" stop-opacity="0"/>' +
            '<stop offset="100%" stop-color="#000000" stop-opacity="0.34"/>' +
          '</radialGradient>' +
        '</defs>' +
        '<circle cx="140" cy="140" r="136" style="fill:var(--ad-gm-bg2, #130921)" stroke="url(#adModWheelGold)" stroke-width="3.2"/>' +
        bulbs +
        slices +
        '<circle cx="140" cy="140" r="118" fill="url(#adModWheelInnerShadow)"/>' +
        '<circle cx="140" cy="140" r="26" style="fill:var(--ad-gm-bg2, #0d0718)" stroke="url(#adModWheelGold)" stroke-width="2.4"/>' +
      '</svg>'
    );
  }

  const WHEEL_3D_DEPTH_HTML = (function () {
    let layers = '';
    for (let z = 18; z >= 2; z -= 2) {
      layers += '<span class="ad-mod-gm-wheel__depth-layer" style="transform:translateZ(-' + z + 'px)"></span>';
    }
    return layers;
  })();

  const WHEEL_3D_PEGS_HTML = (function () {
    const count = WHEEL_SEGMENTS.length;
    const stepDeg = 360 / count;
    const radiusPct = 44.8;
    let shaftHtml = '<span class="ad-mod-gm-wheel__peg-shadow"></span>';
    for (let z = 2; z <= 16; z += 2) {
      shaftHtml += '<span class="ad-mod-gm-wheel__peg-slice" style="transform:translateZ(' + z + 'px)"></span>';
    }
    shaftHtml += '<span class="ad-mod-gm-wheel__peg-cap" style="transform:translateZ(18px)"></span>';

    let html = '';
    for (let i = 0; i < count; i += 1) {
      const pegDeg = i * stepDeg - stepDeg / 2;
      const rad = ((pegDeg - 90) * Math.PI) / 180;
      const leftPct = (50 + radiusPct * Math.cos(rad)).toFixed(2);
      const topPct = (50 + radiusPct * Math.sin(rad)).toFixed(2);
      html +=
        '<div class="ad-mod-gm-wheel__peg" style="left:' + leftPct + '%;top:' + topPct + '%" aria-hidden="true">' +
          shaftHtml +
        '</div>';
    }
    return html;
  })();

  const WHEEL_POINTER_SVG =
    '<svg class="ad-mod-gm-wheel__pointer-svg" viewBox="0 0 46 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<defs>' +
        '<linearGradient id="adModPtrLeft" x1="0%" y1="0%" x2="100%" y2="100%">' +
          '<stop offset="0%" stop-color="#fef9c3"/>' +
          '<stop offset="55%" stop-color="#facc15"/>' +
          '<stop offset="100%" stop-color="#d97706"/>' +
        '</linearGradient>' +
        '<linearGradient id="adModPtrRight" x1="0%" y1="0%" x2="100%" y2="100%">' +
          '<stop offset="0%" stop-color="#f59e0b"/>' +
          '<stop offset="100%" stop-color="#92400e"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<path d="M23 3 L41 19 L23 61 L5 19 Z" fill="#09040f" fill-opacity="0.45" transform="translate(0 2)"/>' +
      '<path d="M23 2 L5 18 L23 60 Z" fill="url(#adModPtrLeft)"/>' +
      '<path d="M23 2 L41 18 L23 60 Z" fill="url(#adModPtrRight)"/>' +
      '<path d="M23 2 L41 18 L23 60 L5 18 Z" stroke="#fef08a" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<circle cx="23" cy="17" r="6.2" fill="#1a0b2e" stroke="#fef08a" stroke-width="1.8"/>' +
      '<circle cx="21.5" cy="15.5" r="2.2" fill="#ffffff" fill-opacity="0.85"/>' +
    '</svg>';

  const WHEEL_UNLIT_LIGHTS_SVG = (function () {
    const cx = 140;
    const cy = 140;
    const rInner = 31;
    const rOuter = 114;
    const rArc = 120;
    const count = WHEEL_SEGMENTS.length;
    const stepDeg = 360 / count;
    let bulbs = '';

    for (let i = 0; i < count; i += 1) {
      const startDeg = i * stepDeg - stepDeg / 2;
      const endDeg = startDeg + stepDeg;
      const rad = ((startDeg - 90) * Math.PI) / 180;

      for (let s = 0; s < 6; s += 1) {
        const rPos = rInner + ((rOuter - rInner) * s) / 5;
        const x = (cx + rPos * Math.cos(rad)).toFixed(2);
        const y = (cy + rPos * Math.sin(rad)).toFixed(2);
        bulbs += '<circle class="ad-mod-gm-vegas-bulb-off" cx="' + x + '" cy="' + y + '" r="1.85"/>';
      }

      for (let a = 0; a < 6; a += 1) {
        const deg = startDeg + 5.5 + ((endDeg - startDeg - 11) * a) / 5;
        const aRad = ((deg - 90) * Math.PI) / 180;
        const ax = (cx + rArc * Math.cos(aRad)).toFixed(2);
        const ay = (cy + rArc * Math.sin(aRad)).toFixed(2);
        bulbs += '<circle class="ad-mod-gm-vegas-bulb-off" cx="' + ax + '" cy="' + ay + '" r="1.85"/>';
      }
    }

    return (
      '<svg class="ad-mod-gm-wheel__base-lights" viewBox="0 0 280 280" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        bulbs +
      '</svg>'
    );
  })();

  function buildWheelWinLightsSvg(winIndex) {
    if (typeof winIndex !== 'number' || winIndex < 0 || winIndex >= WHEEL_SEGMENTS.length) return '';

    const cx = 140;
    const cy = 140;
    const rInner = 31;
    const rOuter = 114;
    const rArc = 120;
    const stepDeg = 360 / WHEEL_SEGMENTS.length;
    const midDeg = winIndex * stepDeg;
    const startDeg = midDeg - stepDeg / 2;
    const endDeg = midDeg + stepDeg / 2;
    const startRad = ((startDeg - 90) * Math.PI) / 180;
    const endRad = ((endDeg - 90) * Math.PI) / 180;

    const ix1 = (cx + 28 * Math.cos(startRad)).toFixed(2);
    const iy1 = (cy + 28 * Math.sin(startRad)).toFixed(2);
    const ox1 = (cx + 118 * Math.cos(startRad)).toFixed(2);
    const oy1 = (cy + 118 * Math.sin(startRad)).toFixed(2);
    const ox2 = (cx + 118 * Math.cos(endRad)).toFixed(2);
    const oy2 = (cy + 118 * Math.sin(endRad)).toFixed(2);
    const ix2 = (cx + 28 * Math.cos(endRad)).toFixed(2);
    const iy2 = (cy + 28 * Math.sin(endRad)).toFixed(2);

    const wedgePath =
      'M' + ix1 + ' ' + iy1 +
      ' L' + ox1 + ' ' + oy1 +
      ' A118 118 0 0 1 ' + ox2 + ' ' + oy2 +
      ' L' + ix2 + ' ' + iy2 +
      ' A28 28 0 0 0 ' + ix1 + ' ' + iy1 + ' Z';

    const pts = [];
    for (let s = 0; s < 6; s += 1) {
      const rPos = rInner + ((rOuter - rInner) * s) / 5;
      pts.push({ x: cx + rPos * Math.cos(startRad), y: cy + rPos * Math.sin(startRad) });
    }
    for (let a = 0; a < 6; a += 1) {
      const deg = startDeg + 5.5 + ((endDeg - startDeg - 11) * a) / 5;
      const aRad = ((deg - 90) * Math.PI) / 180;
      pts.push({ x: cx + rArc * Math.cos(aRad), y: cy + rArc * Math.sin(aRad) });
    }
    for (let s = 5; s >= 0; s -= 1) {
      const rPos = rInner + ((rOuter - rInner) * s) / 5;
      pts.push({ x: cx + rPos * Math.cos(endRad), y: cy + rPos * Math.sin(endRad) });
    }

    const bulbsHtml = pts.map(function (pt, idx) {
      const phase = idx % 3;
      return (
        '<circle class="ad-mod-gm-vegas-bulb ad-mod-gm-vegas-bulb--p' + phase + '" ' +
          'cx="' + pt.x.toFixed(2) + '" cy="' + pt.y.toFixed(2) + '" r="2.1"/>'
      );
    }).join('');

    return (
      '<svg class="ad-mod-gm-wheel__win-lights" viewBox="0 0 280 280" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<path class="ad-mod-gm-vegas-wedge" d="' + wedgePath + '"/>' +
        bulbsHtml +
      '</svg>'
    );
  }

  function buildGrandPrizeConfettiHtml() {
    let pieces = '';
    for (let i = 0; i < 48; i += 1) {
      const left = ((i * 37 + 11) % 96) + 2;
      const delay = ((i * 73) % 1400) / 1000;
      const duration = 2.3 + ((i * 41) % 1500) / 1000;
      const drift = ((i % 2 === 0 ? 1 : -1) * (16 + ((i * 19) % 34)));
      const width = 5 + (i % 4);
      const height = 8 + ((i * 3) % 7);
      const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];

      pieces +=
        '<span class="ad-mod-gm-confetti__piece" style="' +
          'left:' + left + '%;' +
          'width:' + width + 'px;' +
          'height:' + height + 'px;' +
          'background:' + color + ';' +
          'animation-delay:' + delay.toFixed(2) + 's;' +
          'animation-duration:' + duration.toFixed(2) + 's;' +
          '--cf-drift:' + drift + 'px' +
        '"></span>';
    }
    return '<div class="ad-mod-gm-confetti" aria-hidden="true">' + pieces + '</div>';
  }

  function createInitialState(gameType, variant) {
    const st = {
      gameType: gameType || 'quiz',
      variant: variant || 'zero',
      step: 'play',
      qIndex: 0,
      score: 0,
      wheelAngle: 0,
      wheelSpinning: false,
      wheelPrize: null,
      wheelWinIndex: null,
      timingRound: 0,
      timingScore: 0,
      timingStreak: 0,
      timingBestStreak: 0,
      timingHits: 0,
      timingResults: [],
      timingPhase: 'running',
      timingPos: 12,
      timingDir: 1,
      timingLastFeedback: null,
      pumpRound: 0,
      pumpScore: 0,
      pumpCharge: 0,
      pumpCurrentPts: 0,
      pumpBurstLimit: rollPumpBurstLimit(0),
      pumpPhase: 'ready', // 'ready' | 'pumping' | 'banked' | 'burst' | 'summary'
      pumpBankedCount: 0,
      pumpBurstCount: 0,
      pumpBestRound: 0,
      pumpShieldAvailable: true,
      pumpShieldUsed: false,
      pumpLastBurstPts: 0,
      pumpNewRecord: false,
      pumpResults: [],
      pumpLastFeedback: null,
      catchResult: null,
      scratchResult: null,
      twinResult: null,
      checkersResult: null,
      memoryResult: null,
      sudokuResult: null,
      lockmazeResult: null,
      drinksortResult: null,
      connectResult: null,
      drinkbarResult: null,
      solitaireResult: null,
      bookquoteResult: null,
      mergeResult: null,
      towerResult: null,
      wordResult: null,
      blockResult: null,
      bubbleResult: null,
      matchResult: null,
      parceltetrisResult: null,
      book3dResult: null,
      name: '',
      email: '',
      consent: false,
      marketingConsent: false
    };
    const modKeys = Object.keys(MODULE_GAMES);
    for (let i = 0; i < modKeys.length; i += 1) {
      st[MODULE_GAMES[modKeys[i]].resultKey] = null;
    }
    return st;
  }

  function mount(target, options) {
    const container = Core.resolveContainer(target);
    if (!container) return null;

    const opts = options || {};
    const stageEl = Core.resolveContainer(opts.stageElement);
    const videoWrapEl = Core.resolveContainer(opts.videoWrapElement);
    const questions = Array.isArray(opts.questions) && opts.questions.length ? opts.questions : DEFAULT_QUESTIONS;
    const isFullWidth = Boolean(opts.fullWidth);
    // Avalikul lehel pole testnuppu ega sulgemisristi; sisemine demo (/labor) lülitab need sisse.
    const showDevTools = Boolean(opts.devTools);
    const isClosable = opts.closable !== false;
    const wheelSegments = Array.isArray(opts.wheelSegments) && opts.wheelSegments.length === WHEEL_SEGMENTS.length
      ? opts.wheelSegments
      : WHEEL_SEGMENTS;
    const wheelSvg = buildWheelSvg(wheelSegments);

    const rootEl = document.createElement('div');
    rootEl.className = 'ad-mod-root ad-mod-layer';

    if (stageEl) stageEl.classList.add('ad-mod-gm-host');
    if (videoWrapEl) videoWrapEl.classList.add('ad-mod-gm-video');

    let state = createInitialState(opts.gameType || 'quiz', 'zero');
    let lastHalfVariant = 'squeeze';
    let wheelWeights = Array.isArray(opts.wheelWeights) && opts.wheelWeights.length === WHEEL_SEGMENTS.length
      ? opts.wheelWeights.map(function (w) { return Core.clamp(Math.round(Number(w) || 0), 0, 100); })
      : getDefaultWheelWeights();
    let dailyLimitEnabled = Boolean(opts.dailyLimitEnabled);
    let memoryPairs = (opts.memoryOptions && [3, 4, 5].indexOf(Number(opts.memoryOptions.initialPairs || opts.memoryOptions.pairCount)) !== -1)
      ? Number(opts.memoryOptions.initialPairs || opts.memoryOptions.pairCount)
      : 3;
    let pumpSessionBest = loadPumpSessionBest();

    // Edetabeli (Leaderboard) ja backend/mock andmekihi konfiguratsioon
    const lbOpts = opts.leaderboard && typeof opts.leaderboard === 'object' ? opts.leaderboard : {};
    const lbEnabled = lbOpts.enabled !== false;
    const lbMaxRows = Core.clamp(Math.round(Number(lbOpts.maxRows) || 5), 1, 20);
    const lbPersist = Boolean(lbOpts.persist);
    const lbCustomSeed = Array.isArray(lbOpts.entries) && lbOpts.entries.length ? lbOpts.entries : null;
    const leaderboardStore = {};
    const sessionId = Core.createSessionId ? Core.createSessionId() : ('ad-' + Date.now());
    const dataClient = Core.createDataClient
      ? Core.createDataClient({
          endpoint: opts.endpoint,
          leadEndpoint: opts.leadEndpoint,
          scoreEndpoint: opts.scoreEndpoint,
          leaderboardEndpoint: opts.leaderboardEndpoint || lbOpts.endpoint,
          webhookUrl: opts.webhookUrl
        })
      : null;
    let isSubmittingLead = false;
    let captureOpenedAt = 0;

    function cloneSeedEntries(gameType) {
      const mod = getModuleGame(gameType);
      const src = lbCustomSeed || (mod && mod.leaderboard) || DEFAULT_LEADERBOARD_SEEDS[gameType] || DEFAULT_LEADERBOARD_SEEDS.timing;
      return src.map(function (item) {
        return {
          name: String(item.name || 'Osaleja'),
          score: Math.max(0, Number(item.score) || 0),
          isUser: Boolean(item.isUser)
        };
      });
    }

    function loadLeaderboardEntries(gameType) {
      if (leaderboardStore[gameType]) return leaderboardStore[gameType];
      if (lbPersist) {
        try {
          const raw = Core.safeStorage
            ? Core.safeStorage.get(LEADERBOARD_STORAGE_PREFIX + gameType)
            : window.localStorage.getItem(LEADERBOARD_STORAGE_PREFIX + gameType);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length) {
              const sanitized = Core.sanitizeLeaderboardRows
                ? Core.sanitizeLeaderboardRows(parsed, cloneSeedEntries(gameType), 20)
                : parsed;
              leaderboardStore[gameType] = sanitized.map(function (it) {
                return {
                  name: String(it.name || 'Osaleja').slice(0, 24),
                  score: Math.max(0, Number(it.score) || 0),
                  isUser: Boolean(it.isUser || it.isYou)
                };
              });
              return leaderboardStore[gameType];
            }
          }
        } catch (_) {}
      }
      leaderboardStore[gameType] = cloneSeedEntries(gameType);
      return leaderboardStore[gameType];
    }

    function saveLeaderboardEntries(gameType, list) {
      leaderboardStore[gameType] = list;
      if (lbPersist) {
        if (Core.safeStorage) {
          Core.safeStorage.set(LEADERBOARD_STORAGE_PREFIX + gameType, JSON.stringify(list));
        } else {
          try {
            window.localStorage.setItem(LEADERBOARD_STORAGE_PREFIX + gameType, JSON.stringify(list));
          } catch (_) {}
        }
      }
    }

    function sortLeaderboardDesc(list) {
      return list.slice().sort(function (a, b) {
        if (b.score !== a.score) return b.score - a.score;
        if (a.isUser !== b.isUser) return a.isUser ? -1 : 1;
        return 0;
      });
    }

    function getCurrentUserScore() {
      if (quickGame()) return state.quickResult ? (Number(state.quickResult.score) || (state.quickResult.isGrandPrize ? 1000 : 500)) : 0;
      const mod = getModuleGame(state.gameType);
      if (mod) return state[mod.resultKey] ? (Number(state[mod.resultKey].score) || 0) : 0;
      if (state.gameType === 'timing') return state.timingScore;
      if (state.gameType === 'pump') return state.pumpScore;
      if (state.gameType === 'catch') return state.catchResult ? (Number(state.catchResult.score) || 0) : 0;
      if (state.gameType === 'twin') return state.twinResult ? (Number(state.twinResult.score) || 0) : 0;
      if (state.gameType === 'checkers') return state.checkersResult ? (Number(state.checkersResult.score) || 0) : 0;
      if (state.gameType === 'memory') return state.memoryResult ? (Number(state.memoryResult.score) || 0) : 0;
      if (state.gameType === 'sudoku') return state.sudokuResult ? (Number(state.sudokuResult.score) || 0) : 0;
      if (state.gameType === 'lockmaze') return state.lockmazeResult ? (Number(state.lockmazeResult.score) || 0) : 0;
      if (state.gameType === 'drinksort') return state.drinksortResult ? (Number(state.drinksortResult.score) || 0) : 0;
      if (state.gameType === 'connect') return state.connectResult ? (Number(state.connectResult.score) || 0) : 0;
      if (state.gameType === 'drinkbar') return state.drinkbarResult ? (Number(state.drinkbarResult.score) || 0) : 0;
      if (state.gameType === 'solitaire') return state.solitaireResult ? (Number(state.solitaireResult.score) || 0) : 0;
      if (state.gameType === 'bookquote') return state.bookquoteResult ? (Number(state.bookquoteResult.score) || 0) : 0;
      if (state.gameType === 'merge') return state.mergeResult ? (Number(state.mergeResult.score) || 0) : 0;
      if (state.gameType === 'tower') return state.towerResult ? (Number(state.towerResult.score) || 0) : 0;
      if (state.gameType === 'word') return state.wordResult ? (Number(state.wordResult.score) || 0) : 0;
      if (state.gameType === 'block') return state.blockResult ? (Number(state.blockResult.score) || 0) : 0;
      if (state.gameType === 'bubble') return state.bubbleResult ? (Number(state.bubbleResult.score) || 0) : 0;
      if (state.gameType === 'match') return state.matchResult ? (Number(state.matchResult.score) || 0) : 0;
      if (state.gameType === 'parceltetris') return state.parceltetrisResult ? (Number(state.parceltetrisResult.score) || 0) : 0;
      if (state.gameType === 'book-3d') return state.book3dResult ? (Number(state.book3dResult.score) || 0) : 0;
      if (state.gameType === 'wheel') return state.wheelPrize ? (state.wheelPrize.isGrandPrize ? 1000 : 500) : 0;
      if (state.gameType === 'scratch') return state.scratchResult ? (state.scratchResult.isGrandPrize ? 1000 : 500) : 0;
      return state.score;
    }

    function commitLeaderboardEntry(gameType, playerName, playerScore) {
      const list = loadLeaderboardEntries(gameType).filter(function (entry) {
        return !entry.isUser;
      });
      list.push({
        name: String(playerName || 'Sina').trim() || 'Sina',
        score: Math.max(0, Math.round(Number(playerScore) || 0)),
        isUser: true
      });
      const sorted = sortLeaderboardDesc(list);
      saveLeaderboardEntries(gameType, sorted);
      for (let i = 0; i < sorted.length; i += 1) {
        if (sorted[i].isUser) return i + 1;
      }
      return sorted.length;
    }

    function getLeaderboard(gameType) {
      const type = gameType || state.gameType;
      return sortLeaderboardDesc(loadLeaderboardEntries(type)).slice(0, lbMaxRows);
    }

    function resetLeaderboard(gameType) {
      const type = gameType || state.gameType;
      const fresh = cloneSeedEntries(type);
      leaderboardStore[type] = fresh;
      if (lbPersist) {
        try {
          window.localStorage.removeItem(LEADERBOARD_STORAGE_PREFIX + type);
        } catch (_) {}
      }
      if (!destroyed && state.variant !== 'zero' && state.gameType === type) {
        const mod = getModuleGame(type);
        if (state.step === 'play' && ((mod && mod.showSubLb) || type === 'catch' || type === 'twin' || type === 'checkers' || type === 'memory')) {
          const slot = rootEl.querySelector('[data-gm-subgame-lb]');
          if (slot && slot.innerHTML) {
            slot.innerHTML = buildLeaderboardHtml(type, null);
            const btn = slot.querySelector('[data-lb-reset]');
            if (btn) {
              btn.addEventListener('click', function () {
                resetLeaderboard(type);
              });
            }
          }
          return;
        }
        render(false);
      }
    }

    function buildLeaderboardHtml(gameType, previewUser) {
      if (!lbEnabled) return '';
      let entries = loadLeaderboardEntries(gameType);
      if (previewUser) {
        entries = entries.filter(function (e) { return !e.isUser; });
        entries.push({
          name: previewUser.name || 'Sina',
          score: Math.max(0, Math.round(Number(previewUser.score) || 0)),
          isUser: true
        });
      }
      const sorted = sortLeaderboardDesc(entries);
      const topRows = sorted.slice(0, lbMaxRows);
      const userRankIdx = sorted.findIndex(function (e) { return e.isUser; });
      const userOutsideTop = userRankIdx >= lbMaxRows;

      let rowsHtml = topRows.map(function (entry, idx) {
        const rank = idx + 1;
        const rankCls = rank <= 3 ? (' ad-mod-lb__row--r' + rank) : '';
        const userCls = entry.isUser ? ' is-user' : '';
        const youTag = entry.isUser ? '<span class="ad-mod-lb__you">Sina</span>' : '';
        return (
          '<li class="ad-mod-lb__row' + rankCls + userCls + '">' +
            '<span class="ad-mod-lb__rank">#' + rank + '</span>' +
            '<span class="ad-mod-lb__name">' + Core.escapeHtml(entry.name) + youTag + '</span>' +
            '<span class="ad-mod-lb__score">' + entry.score + ' pt</span>' +
          '</li>'
        );
      }).join('');

      if (userOutsideTop) {
        const u = sorted[userRankIdx];
        rowsHtml +=
          '<li class="ad-mod-lb__row is-user">' +
            '<span class="ad-mod-lb__rank">#' + (userRankIdx + 1) + '</span>' +
            '<span class="ad-mod-lb__name">' + Core.escapeHtml(u.name) + '<span class="ad-mod-lb__you">Sina</span></span>' +
            '<span class="ad-mod-lb__score">' + u.score + ' pt</span>' +
          '</li>';
      }

      return (
        '<section class="ad-mod-lb" aria-label="Edetabel Top ' + lbMaxRows + '">' +
          '<div class="ad-mod-lb__head">' +
            '<span class="ad-mod-lb__title">🏆 Edetabel • Top ' + lbMaxRows + '</span>' +
            '<button type="button" class="ad-mod-lb__reset" data-lb-reset>Nulli edetabel</button>' +
          '</div>' +
          '<ol class="ad-mod-lb__list">' + rowsHtml + '</ol>' +
        '</section>'
      );
    }

    function updatePumpSessionBest(nextScore) {
      if (nextScore > pumpSessionBest) {
        pumpSessionBest = nextScore;
        state.pumpNewRecord = true;
        savePumpSessionBest(pumpSessionBest);
      }
    }

    let wheelRafId = null;
    let timingRafId = null;
    let pumpRafId = null;
    let exitTimer = null;
    let cleanupTimingKeyListener = null;
    let cleanupPumpListeners = null;
    let subGameInstance = null;
    let destroyed = false;

    function destroySubGame() {
      if (subGameInstance) {
        subGameInstance.destroy();
        subGameInstance = null;
      }
    }

    function stopRuntime(keepSubGameDom) {
      if (exitTimer) {
        clearTimeout(exitTimer);
        exitTimer = null;
      }
      if (wheelRafId) {
        cancelAnimationFrame(wheelRafId);
        wheelRafId = null;
      }
      if (timingRafId) {
        cancelAnimationFrame(timingRafId);
        timingRafId = null;
      }
      if (pumpRafId) {
        cancelAnimationFrame(pumpRafId);
        pumpRafId = null;
      }
      if (typeof cleanupTimingKeyListener === 'function') {
        cleanupTimingKeyListener();
        cleanupTimingKeyListener = null;
      }
      if (typeof cleanupPumpListeners === 'function') {
        cleanupPumpListeners();
        cleanupPumpListeners = null;
      }
      if (!keepSubGameDom) {
        destroySubGame();
      }
      if (state.wheelSpinning) {
        state.wheelSpinning = false;
      }
    }

    function syncHostAttr(variant) {
      if (stageEl) {
        stageEl.setAttribute('data-ad-game-variant', variant);
      }
    }

    function isDailyLocked() {
      return dailyLimitEnabled && hasSpunTodayDemo();
    }

    function getStateSnapshot() {
      return {
        module: 'game',
        gameType: state.gameType,
        variant: state.variant,
        step: state.step,
        score: state.score,
        wheelPrize: state.wheelPrize,
        wheelWinIndex: state.wheelWinIndex,
        timingScore: state.timingScore,
        timingHits: state.timingHits,
        timingStreak: state.timingStreak,
        timingBestStreak: state.timingBestStreak,
        timingRound: state.timingRound,
        timingPhase: state.timingPhase,
        dailyLimitEnabled: dailyLimitEnabled,
        dailyLocked: isDailyLocked(),
        wheelWeights: wheelWeights.slice(),
        memoryPairs: memoryPairs
      };
    }

    function emitState() {
      Core.emit(container, 'statechange', getStateSnapshot(), opts.onStateChange);
    }

    function buildResultPayload() {
      if (quickGame()) return state.quickResult || { score: 0 };
      const mod = getModuleGame(state.gameType);
      if (mod) return state[mod.resultKey] || Object.assign({}, mod.defaultResult);
      if (state.gameType === 'wheel') {
        return {
          prize: state.wheelPrize ? state.wheelPrize.prize : null,
          label: state.wheelPrize ? state.wheelPrize.label : null,
          code: state.wheelPrize ? state.wheelPrize.code : null,
          isGrandPrize: Boolean(state.wheelPrize && state.wheelPrize.isGrandPrize)
        };
      }
      if (state.gameType === 'timing') {
        const avgAccuracy = state.timingResults.length
          ? Math.round(state.timingResults.reduce(function (acc, r) { return acc + (r.accuracyPct || 0); }, 0) / state.timingResults.length)
          : 0;
        return {
          score: state.timingScore,
          hits: state.timingHits,
          totalRounds: TIMING_ROUNDS.length,
          bestStreak: state.timingBestStreak,
          accuracyPct: avgAccuracy,
          rounds: state.timingResults.slice()
        };
      }
      if (state.gameType === 'pump') {
        return {
          score: state.pumpScore,
          sessionBest: Math.max(pumpSessionBest, state.pumpScore),
          bankedRounds: state.pumpBankedCount,
          bursts: state.pumpBurstCount,
          rescueUsed: state.pumpShieldUsed,
          totalRounds: PUMP_ROUNDS.length,
          bestRoundScore: state.pumpBestRound,
          rounds: state.pumpResults.slice()
        };
      }
      if (state.gameType === 'catch') {
        return state.catchResult || {
          module: 'catch-game',
          score: 0,
          accuracyPct: 0,
          maxMultiplier: 1,
          tierTitle: 'Hea algus!',
          rewardCode: 'REFLEKS5'
        };
      }
      if (state.gameType === 'scratch') {
        return state.scratchResult || {
          module: 'scratch-game',
          label: 'Kampaaniaauhind',
          prize: 'Kampaaniaauhind',
          code: 'VIP20',
          scratchedPct: 0
        };
      }
      if (state.gameType === 'twin') {
        return state.twinResult || {
          module: 'twin-game',
          score: 0,
          accuracyPct: 0,
          bestStreak: 0,
          avgReactionMs: 0,
          nearMissSolved: 0,
          tierTitle: 'Hea algus!',
          rewardCode: 'KAKSIK5'
        };
      }
      if (state.gameType === 'checkers') {
        return state.checkersResult || {
          module: 'checkers-game',
          side: 'coffee',
          winner: null,
          score: 0,
          boardSize: 6,
          opponent: 'ai',
          captures: 0,
          kings: 0,
          rewardCode: 'KABE10'
        };
      }
      if (state.gameType === 'memory') {
        return state.memoryResult || {
          module: 'memory-game',
          pairCount: 4,
          matchedPairs: 0,
          moves: 0,
          bestStreak: 0,
          elapsedSec: 0,
          score: 0,
          completed: false,
          rewardCode: 'MALU10'
        };
      }
      if (state.gameType === 'sudoku') {
        return state.sudokuResult || {
          module: 'sudoku-game',
          score: 0,
          moves: 0,
          elapsedSec: 0,
          completed: false,
          rewardCode: 'SUDOKU10'
        };
      }
      if (state.gameType === 'lockmaze') {
        return state.lockmazeResult || {
          module: 'lockmaze-game',
          boardSize: 5,
          score: 0,
          moves: 0,
          elapsedSec: 0,
          completed: false,
          rewardCode: 'LUKK10'
        };
      }
      if (state.gameType === 'drinksort') {
        return state.drinksortResult || {
          module: 'drinksort-game',
          flavorCount: 3,
          score: 0,
          moves: 0,
          elapsedSec: 0,
          completed: false,
          rewardCode: 'JOOK10'
        };
      }
      if (state.gameType === 'connect') {
        return state.connectResult || {
          module: 'connect-game',
          score: 0,
          rounds: 3,
          matches: 0,
          mistakes: 0,
          elapsedSec: 0,
          completed: false,
          rewardCode: 'YHEN10'
        };
      }
      if (state.gameType === 'drinkbar') {
        return state.drinkbarResult || {
          module: 'drinkbar-game',
          score: 0,
          ordersServed: 0,
          mistakes: 0,
          elapsedSec: 0,
          completed: false,
          rewardCode: 'SMUUTI10'
        };
      }
      if (state.gameType === 'solitaire') {
        return state.solitaireResult || {
          module: 'solitaire',
          drawCount: 1,
          score: 0,
          moves: 0,
          elapsedSec: 0,
          foundationsCount: 0,
          totalCards: 52,
          completed: false,
          rewardCode: 'KOHV10'
        };
      }
      if (state.gameType === 'bookquote') {
        return state.bookquoteResult || {
          module: 'bookquote-game',
          score: 0,
          roundsCompleted: 0,
          totalRounds: 5,
          bestStreak: 0,
          mistakes: 0,
          speedBonus: 0,
          elapsedSec: 0,
          completed: false,
          rewardCode: 'RAAMAT10'
        };
      }
      if (state.gameType === 'match') {
        return state.matchResult || { module: 'match-game', score: 0, level: 1, moves: 0, bestChain: 0, elapsedSec: 0, completed: false, rewardCode: '' };
      }
      if (state.gameType === 'bubble') {
        return state.bubbleResult || { module: 'bubble-game', score: 0, popped: 0, bestCombo: 0, shots: 0, elapsedSec: 0, completed: false, rewardCode: '' };
      }
      if (state.gameType === 'block') {
        return state.blockResult || { module: 'block-game', score: 0, lines: 0, bestCombo: 0, moves: 0, elapsedSec: 0, completed: false, rewardCode: '' };
      }
      if (state.gameType === 'word') {
        return state.wordResult || { module: 'word-game', score: 0, tries: 0, won: false, streak: 0, elapsedSec: 0, completed: false, rewardCode: '' };
      }
      if (state.gameType === 'tower') {
        return state.towerResult || { module: 'tower-game', score: 0, floors: 0, exact: 0, bestStreak: 0, prize: '', elapsedSec: 0, completed: false, rewardCode: '' };
      }
      if (state.gameType === 'merge') {
        return state.mergeResult || { module: 'merge-game', score: 0, biggest: '', level: 1, merges: 0, bestChain: 0, drops: 0, elapsedSec: 0, completed: false, rewardCode: '' };
      }
      if (state.gameType === 'parceltetris') {
        return state.parceltetrisResult || {
          module: 'parcel-tetris',
          score: 0,
          lines: 0,
          bestCombo: 0,
          expressCleared: 0,
          elapsedSec: 0,
          completed: false,
          rewardCode: 'PAKK10'
        };
      }
      if (state.gameType === 'book-3d') {
        return state.book3dResult || {
          module: 'book-3d',
          score: 0,
          foundCount: 0,
          totalSymbols: 3,
          elapsedSec: 0,
          completed: false,
          rewardCode: 'RAAMAT3D10'
        };
      }
      return {
        score: state.score,
        questionsAnswered: Math.min(state.qIndex + (state.step !== 'play' ? 1 : 0), questions.length)
      };
    }

    function quickGame() { return AdModules.QuickGames && AdModules.QuickGames[state.gameType]; }

    function buildPanelInnerHtml() {
      const mod = getModuleGame(state.gameType);
      const isWheel = state.gameType === 'wheel';
      const isTiming = state.gameType === 'timing';
      const isPump = state.gameType === 'pump';
      const isCatch = state.gameType === 'catch';
      const isScratch = state.gameType === 'scratch';
      const isTwin = state.gameType === 'twin';
      const isCheckers = state.gameType === 'checkers';
      const isMemory = state.gameType === 'memory';
      const isSudoku = state.gameType === 'sudoku';
      const isLockMaze = state.gameType === 'lockmaze';
      const isDrinkSort = state.gameType === 'drinksort';
      const isConnect = state.gameType === 'connect';
      const isDrinkBar = state.gameType === 'drinkbar';
      const isSolitaire = state.gameType === 'solitaire';
      const isBookQuote = state.gameType === 'bookquote';
      const isMerge = state.gameType === 'merge';
      const isTower = state.gameType === 'tower';
      const isWord = state.gameType === 'word';
      const isBlock = state.gameType === 'block';
      const isBubble = state.gameType === 'bubble';
      const isMatch = state.gameType === 'match';
      const isParcelTetris = state.gameType === 'parceltetris';
      const isBook3D = state.gameType === 'book-3d';
      let badgeLabel = 'VALIKUMÄNG';
      let rightStat = 'Skoor: ' + state.score + ' pt';

      if (mod) {
        badgeLabel = mod.badge;
        rightStat = (mod.rightStat || defaultRightStat)(state[mod.resultKey]);
      } else if (isWheel) {
        badgeLabel = 'LOOSIRATAS';
        rightStat = state.wheelPrize ? 'Võit: ' + Core.escapeHtml(state.wheelPrize.label) : '8 sektorit';
      } else if (isTiming) {
        badgeLabel = 'PEATU ÕIGEL HETKEL';
        rightStat = 'Skoor: ' + state.timingScore + ' pt';
      } else if (isPump) {
        badgeLabel = 'KASVA, AGA ÄRA PLAHVATA';
        rightStat = 'Skoor: ' + state.pumpScore + ' pt';
      } else if (isCatch) {
        badgeLabel = 'PÜÜA BRÄNDIMÄRK';
        rightStat = 'Skoor: ' + (state.catchResult ? state.catchResult.score : 0) + ' pt';
      } else if (isScratch) {
        badgeLabel = 'KRAABI JA AVA';
        rightStat = state.scratchResult ? 'Võit: ' + Core.escapeHtml(state.scratchResult.label) : 'Avatud 0%';
      } else if (isTwin) {
        badgeLabel = 'KAKSIKMÄRK';
        rightStat = 'Skoor: ' + (state.twinResult ? state.twinResult.score : 0) + ' pt';
      } else if (isCheckers) {
        badgeLabel = 'SUHKRUVABA KABE';
        rightStat = 'Skoor: ' + (state.checkersResult ? state.checkersResult.score : 0) + ' pt';
      } else if (isMemory) {
        badgeLabel = 'MÄLU • BRÄNDIKAARDID';
        rightStat = 'Skoor: ' + (state.memoryResult ? state.memoryResult.score : 0) + ' pt';
      } else if (isSudoku) {
        badgeLabel = 'BRÄNDI-SUDOKU';
        rightStat = 'Skoor: ' + (state.sudokuResult ? state.sudokuResult.score : 0) + ' pt';
      } else if (isLockMaze) {
        badgeLabel = 'LUKU LABÜRINT';
        rightStat = 'Skoor: ' + (state.lockmazeResult ? state.lockmazeResult.score : 0) + ' pt';
      } else if (isDrinkSort) {
        badgeLabel = 'JOOGI SORTEERIMINE';
        rightStat = 'Skoor: ' + (state.drinksortResult ? state.drinksortResult.score : 0) + ' pt';
      } else if (isConnect) {
        badgeLabel = 'ÜHENDAMISMÄNG';
        rightStat = 'Skoor: ' + (state.connectResult ? state.connectResult.score : 0) + ' pt';
      } else if (isDrinkBar) {
        badgeLabel = 'JOOGIBAAR';
        rightStat = 'Skoor: ' + (state.drinkbarResult ? state.drinkbarResult.score : 0) + ' pt';
      } else if (isSolitaire) {
        badgeLabel = 'KOHVIPASJANSS';
        rightStat = 'Skoor: ' + (state.solitaireResult ? state.solitaireResult.score : 0) + ' pt';
      } else if (isBookQuote) {
        badgeLabel = 'VANASÕNAPUSLE';
        rightStat = 'Skoor: ' + (state.bookquoteResult ? state.bookquoteResult.score : 0) + ' pt';
      } else if (isMatch) {
        badgeLabel = 'KOLM RITTA';
        rightStat = 'Skoor: ' + (state.matchResult ? state.matchResult.score : 0) + ' pt';
      } else if (isBubble) {
        badgeLabel = 'JÄÄTISEVITRIIN';
        rightStat = 'Skoor: ' + (state.bubbleResult ? state.bubbleResult.score : 0) + ' pt';
      } else if (isBlock) {
        badgeLabel = 'TÄIDA RUUDUSTIK';
        rightStat = 'Skoor: ' + (state.blockResult ? state.blockResult.score : 0) + ' pt';
      } else if (isWord) {
        badgeLabel = 'PÄEVA SÕNA';
        rightStat = 'Skoor: ' + (state.wordResult ? state.wordResult.score : 0) + ' pt';
      } else if (isTower) {
        badgeLabel = 'LAO TORN';
        rightStat = 'Skoor: ' + (state.towerResult ? state.towerResult.score : 0) + ' pt';
      } else if (isMerge) {
        badgeLabel = 'PALLIRALLI';
        rightStat = 'Skoor: ' + (state.mergeResult ? state.mergeResult.score : 0) + ' pt';
      } else if (isParcelTetris) {
        badgeLabel = 'PAKILADU';
        rightStat = 'Skoor: ' + (state.parceltetrisResult ? state.parceltetrisResult.score : 0) + ' pt';
      } else if (isBook3D) {
        badgeLabel = '3D RAAMATUMÄNG';
        rightStat = 'Skoor: ' + (state.book3dResult ? state.book3dResult.score : 0) + ' pt';
      }

      if (opts.badgeText) badgeLabel = Core.escapeHtml(opts.badgeText);

      const winTestBtn = showDevTools && state.step === 'play'
        ? '<button type="button" class="ad-mod-gm__win-test" data-gm-force-win title="Kiirtest: käivita võiduvaade">Võida</button>'
        : '';
      const is16x9 = state.variant === 'overlay16x9';
      const toggle16x9Btn = !isFullWidth
        ? '<button type="button" class="ad-mod-gm__16x9-btn' + (is16x9 ? ' is-active' : '') + '" data-gm-toggle-16x9 title="' + (is16x9 ? 'Tagasi 50/50 vaatesse' : 'Ava 16:9 täisekraan üle pildi') + '" aria-pressed="' + (is16x9 ? 'true' : 'false') + '">' + (is16x9 ? '50/50' : '16:9') + '</button>'
        : '';
      const rollScoreAttr = (!isWheel && !isScratch) ? ' data-roll-number' : '';
      const header =
        '<div class="ad-mod-gm__head">' +
          '<span class="ad-mod-gm__badge"><i class="ad-mod-gm__dot"></i>' + badgeLabel + '</span>' +
          '<div class="ad-mod-gm__head-right">' +
            toggle16x9Btn +
            winTestBtn +
            '<span class="ad-mod-gm__score" data-gm-score' + rollScoreAttr + '>' + rightStat + '</span>' +
            (isClosable ? '<button type="button" class="ad-mod-gm__close" data-gm-close title="Sulge" aria-label="Sulge mängupaneel">×</button>' : '') +
          '</div>' +
        '</div>';

      // Kiired mängud elavad omaette moodulis. Kui seda lehel pole, jääb alles sisseehitatud vana vaade.
      if (state.step === 'play' && quickGame()) return header + '<div class="ad-mod-gm__body"><div data-gm-subgame-slot></div></div>';

      if (state.step === 'play' && isWheel) {
        const hasPrize = Boolean(state.wheelPrize);
        const isGrandWin = hasPrize && Boolean(state.wheelPrize.isGrandPrize);
        const dailyLocked = isDailyLocked() && !state.wheelSpinning;
        const hubDisabled = state.wheelSpinning || dailyLocked;
        const hubClasses = 'ad-mod-gm-wheel__hub' + (!hubDisabled ? ' is-pulsing' : ' is-pressed');
        const winLightsHtml = hasPrize ? buildWheelWinLightsSvg(state.wheelWinIndex) : '';
        const confettiHtml = isGrandWin ? buildGrandPrizeConfettiHtml() : '';

        let statusHtml = '<p class="ad-mod-gm-wheel-hint" data-gm-prize>Vajuta ratta keskele ja võida kampaania sooduskood või peaauhind.</p>';
        if (hasPrize) {
          statusHtml =
            '<div class="ad-mod-gm-prize is-vegas' + (isGrandWin ? ' is-grand' : '') + '" data-gm-prize>' +
              '<span class="ad-mod-gm-prize__tag">' + (isGrandWin ? 'Peaauhind!' : 'Võit!') + '</span>' +
              '<strong>' + Core.escapeHtml(state.wheelPrize.prize) + '</strong>' +
            '</div>';
        } else if (dailyLocked) {
          statusHtml =
            '<p class="ad-mod-gm-limit-msg" data-gm-prize>Tänane keerutus on tehtud (1× päevas piirang). Tule homme uuesti või lähtesta demo piirang seadetest.</p>';
        }

        return (
          confettiHtml +
          header +
          '<div class="ad-mod-gm__body ad-mod-gm__body--wheel">' +
            '<div class="ad-mod-gm-wheel-wrap' + (hasPrize ? ' is-won' : '') + '">' +
              '<div class="ad-mod-gm-wheel-scene" data-gm-wheel-scene>' +
                '<div class="ad-mod-gm-wheel__shadow" aria-hidden="true"></div>' +
                '<div class="ad-mod-gm-wheel__drum">' +
                  WHEEL_3D_DEPTH_HTML +
                  '<div class="ad-mod-gm-wheel__rotor" data-gm-wheel-rotor style="transform:rotateZ(' + state.wheelAngle.toFixed(1) + 'deg)">' +
                    wheelSvg +
                    WHEEL_UNLIT_LIGHTS_SVG +
                    winLightsHtml +
                    WHEEL_3D_PEGS_HTML +
                  '</div>' +
                  '<div class="ad-mod-gm-wheel__sheen" aria-hidden="true"></div>' +
                  '<div class="ad-mod-gm-wheel__hub-base" aria-hidden="true"></div>' +
                  '<button type="button" class="' + hubClasses + '" data-gm-spin ' + (hubDisabled ? 'disabled' : '') + ' aria-label="Keeruta loosiratast">' +
                    'Vajuta' +
                  '</button>' +
                '</div>' +
                '<div class="ad-mod-gm-wheel__pointer" data-gm-wheel-pointer aria-hidden="true">' +
                  WHEEL_POINTER_SVG +
                '</div>' +
              '</div>' +
            '</div>' +
            statusHtml +
          '</div>' +
          '<div class="ad-mod-gm__footer">' +
            (hasPrize
              ? '<button type="button" class="ad-mod-gm__primary" data-gm-to-capture>Lunasta võit →</button>' +
                '<button type="button" class="ad-mod-gm__secondary" data-gm-spin ' + (dailyLocked ? 'disabled' : '') + '>' +
                  (dailyLocked ? '1× päevas kasutatud' : 'Keeruta uuesti') +
                '</button>'
              : '<button type="button" class="ad-mod-gm__primary" data-gm-spin ' + (hubDisabled ? 'disabled' : '') + '>' +
                  (state.wheelSpinning ? 'Keerleb…' : (dailyLocked ? 'Tänane keerutus tehtud' : 'Keeruta ratast')) +
                '</button>' +
                '<button type="button" class="ad-mod-gm__secondary" data-gm-to-capture>Vormile →</button>') +
          '</div>'
        );
      }

      if (state.step === 'play' && isTiming) {
        const roundIdx = Math.min(state.timingRound, TIMING_ROUNDS.length - 1);
        const spec = TIMING_ROUNDS[roundIdx];
        const isFinished = state.timingPhase === 'summary';
        const isStopped = state.timingPhase === 'stopped';
        const zoneLeft = (50 - spec.zoneWidth / 2).toFixed(2);
        const bullseyeLeft = (50 - spec.bullseyeWidth / 2).toFixed(2);

        const roundPillsHtml = TIMING_ROUNDS.map(function (r, idx) {
          const res = state.timingResults[idx];
          let pillCls = 'ad-mod-tm__round';
          let label = 'Voor ' + r.round;
          if (res) {
            pillCls += ' is-done is-' + res.tier;
            label = 'Voor ' + r.round + ' • +' + res.points;
          } else if (!isFinished && idx === roundIdx) {
            pillCls += ' is-current';
          }
          return '<span class="' + pillCls + '">' + label + '</span>';
        }).join('');

        const fb = state.timingLastFeedback;
        const avgAccuracy = state.timingResults.length
          ? Math.round(state.timingResults.reduce(function (acc, r) { return acc + (r.accuracyPct || 0); }, 0) / state.timingResults.length)
          : 0;
        let feedbackHtml = '<p class="ad-mod-tm__hint">Vajuta <strong>Peata</strong>, klõpsa ribal või vajuta <strong>tühikut</strong>, kui marker on kuldses tsoonis.</p>';
        if (isFinished) {
          feedbackHtml =
            '<div class="ad-mod-tm__feedback is-summary">' +
              '<strong>Kõik 3 vooru läbitud!</strong>' +
              '<span>Tabamusi: ' + state.timingHits + '/3 • Täpsus: ' + avgAccuracy + '% • Kombo: ' + state.timingBestStreak + '× • <strong data-roll-number>' + state.timingScore + ' pt</strong></span>' +
            '</div>' +
            buildLeaderboardHtml('timing', { name: state.name || 'Sina', score: state.timingScore });
        } else if (fb) {
          feedbackHtml =
            '<div class="ad-mod-tm__feedback is-' + fb.tier + '">' +
              '<strong>' + Core.escapeHtml(fb.label) + ' (' + fb.accuracyPct + '%)</strong>' +
              '<span><strong data-roll-number>+' + fb.points + ' pt</strong>' + (fb.streakBonus > 0 ? ' (sh +' + fb.streakBonus + ' kombo)' : '') + '</span>' +
            '</div>';
        }

        const primaryBtnHtml = isFinished
          ? '<button type="button" class="ad-mod-gm__primary" data-gm-to-capture>Jätka</button>'
          : (isStopped
            ? '<button type="button" class="ad-mod-gm__primary" data-tm-next>' +
                (state.timingRound + 1 < TIMING_ROUNDS.length ? 'Järgmine voor →' : 'Vaata tulemust →') +
              '</button>'
            : '<button type="button" class="ad-mod-gm__primary ad-mod-tm__stop-btn" data-tm-stop>Peata (Tühik)</button>');

        const markerTierCls = (isStopped || isFinished) && fb ? (' is-' + fb.tier) : '';

        return (
          header +
          '<div class="ad-mod-gm__body ad-mod-gm__body--timing">' +
            '<div class="ad-mod-tm__meta">' +
              '<div class="ad-mod-tm__rounds">' + roundPillsHtml + '</div>' +
              '<span class="ad-mod-tm__streak">Kombo: <strong data-roll-number="fast">' + state.timingStreak + '×</strong></span>' +
            '</div>' +
            '<h3 class="ad-mod-gm__question">' +
              (isFinished
                ? 'Suurepärane ajastus — salvesta oma tulemus!'
                : ('Voor ' + spec.round + '/3 • Püüa kuldne tsoon „Õige hetk“')) +
            '</h3>' +
            '<div class="ad-mod-tm__stage">' +
              '<div class="ad-mod-tm__scale" aria-hidden="true">' +
                '<span>0%</span>' +
                '<span class="ad-mod-tm__scale-target">Õige hetk</span>' +
                '<span>100%</span>' +
              '</div>' +
              '<div class="ad-mod-tm__bar" data-tm-bar role="button" aria-label="Peata marker ajastusribal">' +
                '<div class="ad-mod-tm__zone" style="left:' + zoneLeft + '%;width:' + spec.zoneWidth + '%"></div>' +
                '<div class="ad-mod-tm__bullseye" style="left:' + bullseyeLeft + '%;width:' + spec.bullseyeWidth + '%"></div>' +
                '<div class="ad-mod-tm__marker-wrap" data-tm-marker style="transform:translate3d(' + state.timingPos.toFixed(2) + '%,0,0)">' +
                  '<div class="ad-mod-tm__marker' + (isStopped || isFinished ? ' is-stopped' : '') + markerTierCls + '"></div>' +
                '</div>' +
              '</div>' +
            '</div>' +
            feedbackHtml +
          '</div>' +
          '<div class="ad-mod-gm__footer">' +
            primaryBtnHtml +
            (isFinished
              ? '<button type="button" class="ad-mod-gm__secondary" data-gm-restart>Mängi uuesti</button>'
              : '<button type="button" class="ad-mod-gm__secondary" data-gm-to-capture>Jätka vormile →</button>') +
          '</div>'
        );
      }

      if (state.step === 'play' && isPump) {
        const roundIdx = Math.min(state.pumpRound, PUMP_ROUNDS.length - 1);
        const spec = PUMP_ROUNDS[roundIdx];
        const isFinished = state.pumpPhase === 'summary';
        const isBanked = state.pumpPhase === 'banked';
        const isBurst = state.pumpPhase === 'burst';
        const isResolved = isBanked || isBurst;

        const roundPillsHtml = PUMP_ROUNDS.map(function (r, idx) {
          const res = state.pumpResults[idx];
          let pillCls = 'ad-mod-pmp__round';
          let label = 'Voor ' + r.round;
          if (res) {
            if (res.burst) {
              pillCls += ' is-burst';
              label = 'Voor ' + r.round + ' • Lõhkes';
            } else {
              pillCls += ' is-banked';
              label = 'Voor ' + r.round + ' • ' + (res.rescued ? '🛡 +' : '+') + res.points;
            }
          } else if (!isFinished && idx === roundIdx) {
            pillCls += ' is-active';
            label = 'Voor ' + r.round;
          } else {
            pillCls += ' is-pending';
          }
          return '<span class="' + pillCls + '">' + label + '</span>';
        }).join('');

        const clampedCharge = Core.clamp(state.pumpCharge, 0, 1);
        const chargePct = Math.round(clampedCharge * 100);
        const dangerPct = Math.round(spec.dangerAt * 100);
        const isWarm = !isResolved && !isFinished && state.pumpCharge >= spec.dangerAt * 0.58 && state.pumpCharge < spec.dangerAt;
        const isDanger = !isResolved && !isFinished && state.pumpCharge >= spec.dangerAt;
        const orbScale = isBurst ? 0.92 : (0.72 + clampedCharge * 0.28);
        const fillOffsetPct = ((1 - (isBurst ? 0 : clampedCharge)) * 100).toFixed(2);
        const canRescue = isBurst && state.pumpShieldAvailable && state.pumpLastBurstPts > PUMP_CONSOLATION_PTS;
        const rescuePts = canRescue ? Math.max(50, Math.round(state.pumpLastBurstPts * 0.75)) : 0;

        const orbCls = 'ad-mod-pmp__orb' +
          (isBanked ? ' is-banked' : (isBurst ? ' is-burst' : (isDanger ? ' is-hot' : (isWarm ? ' is-warm' : ''))));
        const arenaCls = 'ad-mod-pmp__arena' +
          (isFinished ? ' is-summary' : '') +
          (isBanked ? ' is-banked' : (isBurst ? ' is-burst' : (isDanger ? ' is-danger' : (isWarm ? ' is-warm' : ''))));
        const orbValText = isBurst
          ? '+' + PUMP_CONSOLATION_PTS + ' pt'
          : (isFinished ? (state.pumpScore + ' pt') : ('+' + state.pumpCurrentPts + ' pt'));
        const orbSubText = getPumpStatusLabel(state.pumpCharge, spec.dangerAt, state.pumpPhase);

        const fb = state.pumpLastFeedback;
        let feedbackHtml = '';
        if (isFinished) {
          feedbackHtml =
            '<div class="ad-mod-tm__feedback is-summary">' +
              '<strong>' + (state.pumpNewRecord ? '★ Uus sessiooni rekord!' : 'Kõik 3 vooru läbitud!') + '</strong>' +
              '<span>Lukustatud: ' + state.pumpBankedCount + '/3 • Kokku ' + state.pumpScore + ' pt</span>' +
            '</div>' +
            buildLeaderboardHtml('pump', { name: state.name || 'Sina', score: state.pumpScore });
        } else if (fb) {
          feedbackHtml =
            '<div class="ad-mod-tm__feedback ad-mod-pmp__feedback ' + (fb.burst ? 'is-miss' : (fb.rescued ? 'is-bullseye' : 'is-good')) + '">' +
              '<strong>' + Core.escapeHtml(fb.label) + '</strong>' +
              '<span>' + Core.escapeHtml(fb.detail) + '</span>' +
            '</div>' +
            (canRescue
              ? '<button type="button" class="ad-mod-pmp__rescue-btn" data-pmp-rescue>🛡 Päästa 1× — lukusta +' + rescuePts + ' pt</button>'
              : '');
        } else {
          feedbackHtml =
            '<p class="ad-mod-pmp__hint">Hoia nuppu all ja lase lahti enne <strong>' + dangerPct + '% ohtutsooni</strong></p>';
        }

        const primaryBtnHtml = isFinished
          ? '<button type="button" class="ad-mod-gm__primary" data-gm-to-capture>Jätka</button>'
          : (isResolved
            ? '<button type="button" class="ad-mod-gm__primary" data-pmp-next>' +
                (state.pumpRound + 1 < PUMP_ROUNDS.length ? 'Järgmine voor →' : 'Vaata tulemust →') +
              '</button>'
            : '<button type="button" class="ad-mod-gm__primary ad-mod-pmp__hold-btn" data-pmp-hold>Hoia all: Kasvata</button>');

        // Ringmõõdik mulli ümber (270° kaar: 135° → 405°)
        // 3 selget ala: Turvaline (0..dangerAt) | Riskitsoon (dangerAt..maxBurst) | Plahvatusala (maxBurst..100%)
        const maxBurstPct = Math.round(spec.maxBurst * 100);
        const trackPath = describePumpArcPath(130, 130, PUMP_RING_R, 135, 405);
        const dangerStartDeg = 135 + spec.dangerAt * 270;
        const burstZoneStartDeg = 135 + spec.maxBurst * 270;
        const riskPath = describePumpArcPath(130, 130, PUMP_RING_R, dangerStartDeg, burstZoneStartDeg);
        const burstZonePath = describePumpArcPath(130, 130, PUMP_RING_R, burstZoneStartDeg, 405);

        const dangerRad = dangerStartDeg * Math.PI / 180;
        const dmX1 = (130 + 99 * Math.cos(dangerRad)).toFixed(2);
        const dmY1 = (130 + 99 * Math.sin(dangerRad)).toFixed(2);
        const dmX2 = (130 + 123 * Math.cos(dangerRad)).toFixed(2);
        const dmY2 = (130 + 123 * Math.sin(dangerRad)).toFixed(2);
        const dmDotX = (130 + PUMP_RING_R * Math.cos(dangerRad)).toFixed(2);
        const dmDotY = (130 + PUMP_RING_R * Math.sin(dangerRad)).toFixed(2);

        const bzRad = burstZoneStartDeg * Math.PI / 180;
        const bzX1 = (130 + 99 * Math.cos(bzRad)).toFixed(2);
        const bzY1 = (130 + 99 * Math.sin(bzRad)).toFixed(2);
        const bzX2 = (130 + 123 * Math.cos(bzRad)).toFixed(2);
        const bzY2 = (130 + 123 * Math.sin(bzRad)).toFixed(2);
        const bzDotX = (130 + PUMP_RING_R * Math.cos(bzRad)).toFixed(2);
        const bzDotY = (130 + PUMP_RING_R * Math.sin(bzRad)).toFixed(2);

        let actualBurstPinSvg = '';
        if (isResolved) {
          const pinRad = (135 + Core.clamp(state.pumpBurstLimit, 0, 1) * 270) * Math.PI / 180;
          const px1 = (130 + 97 * Math.cos(pinRad)).toFixed(2);
          const py1 = (130 + 97 * Math.sin(pinRad)).toFixed(2);
          const px2 = (130 + 124 * Math.cos(pinRad)).toFixed(2);
          const py2 = (130 + 124 * Math.sin(pinRad)).toFixed(2);
          actualBurstPinSvg =
            '<line class="ad-mod-pmp__actual-burst" x1="' + px1 + '" y1="' + py1 + '" x2="' + px2 + '" y2="' + py2 + '"/>';
        }

        let ticksSvg = '';
        for (let t = 0; t <= 10; t += 1) {
          const frac = t / 10;
          const deg = (135 + frac * 270) * Math.PI / 180;
          const tx1 = (130 + 118 * Math.cos(deg)).toFixed(1);
          const ty1 = (130 + 118 * Math.sin(deg)).toFixed(1);
          const tx2 = (130 + 123 * Math.cos(deg)).toFixed(1);
          const ty2 = (130 + 123 * Math.sin(deg)).toFixed(1);
          const tickColor = frac >= spec.maxBurst - 0.001
            ? 'rgba(239,68,68,0.9)'
            : (frac >= spec.dangerAt - 0.001 ? 'rgba(251,146,60,0.82)' : 'rgba(148,163,184,0.34)');
          ticksSvg += '<line x1="' + tx1 + '" y1="' + ty1 + '" x2="' + tx2 + '" y2="' + ty2 + '" stroke="' +
            tickColor + '" stroke-width="1.5" stroke-linecap="round"/>';
        }

        const ringOffset = (PUMP_RING_ARC * (1 - (isBurst ? 0 : clampedCharge))).toFixed(2);
        const ringOpacity = (!isBurst && clampedCharge > 0.005) ? '1' : '0';
        const ringFillCls = 'ad-mod-pmp__ring-fill' +
          (isBanked ? ' is-banked' : (isDanger ? ' is-hot' : (isWarm ? ' is-warm' : '')));

        const gaugeSvg =
          '<svg class="ad-mod-pmp__ring-svg" viewBox="0 0 260 260" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
            ticksSvg +
            '<path class="ad-mod-pmp__ring-track" d="' + trackPath + '"/>' +
            '<path class="ad-mod-pmp__ring-risk" d="' + riskPath + '"/>' +
            '<path class="ad-mod-pmp__ring-burst" d="' + burstZonePath + '"/>' +
            '<circle class="' + ringFillCls + '" data-pmp-ring-fill cx="130" cy="130" r="' + PUMP_RING_R + '" ' +
              'transform="rotate(135 130 130)" ' +
              'stroke-dasharray="' + PUMP_RING_ARC.toFixed(2) + ' ' + PUMP_RING_CIRC.toFixed(2) + '" ' +
              'stroke-dashoffset="' + ringOffset + '" ' +
              'style="opacity:' + ringOpacity + '"/>' +
            '<line class="ad-mod-pmp__risk-tick" x1="' + dmX1 + '" y1="' + dmY1 + '" x2="' + dmX2 + '" y2="' + dmY2 + '"/>' +
            '<circle class="ad-mod-pmp__risk-dot" cx="' + dmDotX + '" cy="' + dmDotY + '" r="4"/>' +
            '<line class="ad-mod-pmp__burst-tick" x1="' + bzX1 + '" y1="' + bzY1 + '" x2="' + bzX2 + '" y2="' + bzY2 + '"/>' +
            '<circle class="ad-mod-pmp__burst-dot" cx="' + bzDotX + '" cy="' + bzDotY + '" r="4.2"/>' +
            actualBurstPinSvg +
            '<text class="ad-mod-pmp__ring-edge" x="50" y="232" text-anchor="middle">0%</text>' +
            '<text class="ad-mod-pmp__ring-edge ad-mod-pmp__ring-edge--hot" x="210" y="232" text-anchor="middle">100%</text>' +
          '</svg>';

        return (
          header +
          '<div class="ad-mod-gm__body ad-mod-gm__body--pump' + (isFinished ? ' is-summary' : '') + '">' +
            '<div class="ad-mod-pmp__top">' +
              '<div class="ad-mod-pmp__rounds" role="list" aria-label="Voorud">' + roundPillsHtml + '</div>' +
              '<div class="ad-mod-pmp__stats-bar">' +
                '<span class="ad-mod-pmp__stat-chip">🏆 Rekord: <strong>' + Math.max(pumpSessionBest, state.pumpScore) + ' pt</strong></span>' +
                '<span class="ad-mod-pmp__stat-chip ad-mod-pmp__stat-chip--shield ' + (state.pumpShieldAvailable ? 'is-ready' : 'is-used') + '">' +
                  (state.pumpShieldAvailable ? '🛡 Pääste 1× alles' : '🛡 Pääste kasutatud') +
                '</span>' +
              '</div>' +
            '</div>' +
            '<div class="' + arenaCls + '" data-pmp-arena>' +
              '<span class="ad-mod-pmp__tempo-chip">Voor ' + spec.round + '/3 • ' + Core.escapeHtml(spec.badge) + '</span>' +
              '<div class="ad-mod-pmp__zone-badges">' +
                '<span class="ad-mod-pmp__risk-badge' + (isDanger ? ' is-danger' : '') + '" data-pmp-danger-tag>⚠ Risk ' + dangerPct + '–' + maxBurstPct + '%</span>' +
                '<span class="ad-mod-pmp__burst-badge">💥 Plahvatus ' + maxBurstPct + '%+</span>' +
              '</div>' +
              '<div class="ad-mod-pmp__dial" data-pmp-dial>' +
                gaugeSvg +
                '<span class="ad-mod-pmp__ring-pct" data-pmp-pct>' + (isFinished ? '3/3' : (chargePct + '%')) + '</span>' +
                '<span class="ad-mod-pmp__ring" aria-hidden="true"></span>' +
                '<div class="ad-mod-pmp__orb-wrap" data-pmp-orb-wrap>' +
                  '<div class="' + orbCls + '" data-pmp-orb style="transform:scale(' + orbScale.toFixed(4) + ')">' +
                    '<div class="ad-mod-pmp__fill" data-pmp-fill style="transform:translate3d(0,' + fillOffsetPct + '%,0)"></div>' +
                    '<div class="ad-mod-pmp__orb-burst-cap" style="height:' + (100 - maxBurstPct) + '%" aria-hidden="true"></div>' +
                    '<div class="ad-mod-pmp__orb-risk-line" style="bottom:' + dangerPct + '%" aria-hidden="true"></div>' +
                    '<div class="ad-mod-pmp__core">' +
                      '<span class="ad-mod-pmp__val" data-pmp-val data-roll-number="fast">' + orbValText + '</span>' +
                      '<span class="ad-mod-pmp__status" data-pmp-sub>' + Core.escapeHtml(orbSubText) + '</span>' +
                    '</div>' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +
            feedbackHtml +
          '</div>' +
          '<div class="ad-mod-gm__footer">' +
            primaryBtnHtml +
            (isFinished
              ? '<button type="button" class="ad-mod-gm__secondary" data-gm-restart>Mängi uuesti</button>'
              : '<button type="button" class="ad-mod-gm__secondary" data-gm-to-capture>Jätka</button>') +
          '</div>'
        );
      }

      if (state.step === 'play' && (mod || isCatch || isScratch || isTwin || isCheckers || isMemory || isSudoku || isLockMaze || isDrinkSort || isConnect || isDrinkBar || isSolitaire || isBookQuote || isMerge || isTower || isWord || isBlock || isBubble || isMatch || isParcelTetris || isBook3D)) {
        return (
          header +
          '<div class="ad-mod-gm__body">' +
            '<div data-gm-subgame-slot></div>' +
            '<div data-gm-subgame-lb></div>' +
          '</div>'
        );
      }

      if (state.step === 'play') {
        const current = questions[state.qIndex] || questions[0];
        const optsHtml = current.options.map(function (opt, idx) {
          return '<button type="button" class="ad-mod-gm__option" data-gm-opt="' + idx + '">' + Core.escapeHtml(opt.label) + '</button>';
        }).join('');

        return (
          header +
          '<div class="ad-mod-gm__body">' +
            '<h3 class="ad-mod-gm__question">' + Core.escapeHtml(current.q) + '</h3>' +
            '<div class="ad-mod-gm__options">' + optsHtml + '</div>' +
          '</div>' +
          '<div class="ad-mod-gm__footer">' +
            '<button type="button" class="ad-mod-gm__secondary" data-gm-to-capture>Jätka vormile →</button>' +
          '</div>'
        );
      }

      if (state.step === 'capture') {
        let captureHeading = 'Jäta kontakt kampaaniapakkumiseks';
        if (mod) {
          captureHeading = mod.captureHeading(state[mod.resultKey]);
        } else if (isWheel && state.wheelPrize) {
          captureHeading = 'Lunasta võit: ' + Core.escapeHtml(state.wheelPrize.prize);
        } else if (isTiming) {
          captureHeading = 'Tulemus: ' + state.timingScore + ' pt (' + state.timingHits + '/3 tabamust) — jäta kontakt';
        } else if (isPump) {
          captureHeading = 'Tulemus: ' + state.pumpScore + ' pt (' + state.pumpBankedCount + '/3 lukustatud) — jäta kontakt';
        } else if (isCatch) {
          const cr = state.catchResult;
          captureHeading = cr
            ? ('Tulemus: ' + cr.score + ' pt (täpsus ' + cr.accuracyPct + '%, kood ' + Core.escapeHtml(cr.rewardCode) + ') — jäta kontakt')
            : 'Püüa brändimärk — jäta kontakt';
        } else if (isScratch) {
          const sr = state.scratchResult;
          captureHeading = sr
            ? ('Lunasta auhind: ' + Core.escapeHtml(sr.prize))
            : 'Kraabi ja ava — jäta kontakt';
        } else if (isTwin) {
          const tr = state.twinResult;
          captureHeading = tr
            ? ('Tulemus: ' + tr.score + ' pt (täpsus ' + tr.accuracyPct + '%, kood ' + Core.escapeHtml(tr.rewardCode) + ') — jäta kontakt')
            : 'Kaksikmärk — jäta kontakt';
        } else if (isCheckers) {
          const chk = state.checkersResult;
          captureHeading = chk
            ? ('Suhkruvaba kabe: ' + chk.score + ' pt (' + (chk.winner === 'coffee' ? 'Jogurtitopsid võitsid' : 'partii lõppes') + ', kood ' + Core.escapeHtml(chk.rewardCode) + ') — jäta kontakt')
            : 'Suhkruvaba kabe: jäta kontakt';
        } else if (isMemory) {
          const mem = state.memoryResult;
          captureHeading = mem
            ? ('Mälu / Brändikaardid: ' + mem.score + ' pt (' + mem.matchedPairs + '/' + mem.pairCount + ' paari, kood ' + Core.escapeHtml(mem.rewardCode) + ') — jäta kontakt')
            : 'Mälu / Brändikaardid — jäta kontakt';
        } else if (isSudoku) {
          const sdk = state.sudokuResult;
          captureHeading = sdk
            ? ('Brändi-sudoku: ' + sdk.score + ' pt (kood ' + Core.escapeHtml(sdk.rewardCode) + ') — jäta kontakt')
            : 'Brändi-sudoku — jäta kontakt';
        } else if (isLockMaze) {
          const lmz = state.lockmazeResult;
          captureHeading = lmz
            ? ('Ava lukk: ' + lmz.score + ' pt (kood ' + Core.escapeHtml(lmz.rewardCode) + ') — jäta kontakt')
            : 'Ava lukk — jäta kontakt';
        } else if (isDrinkSort) {
          const ds = state.drinksortResult;
          captureHeading = ds
            ? ('Joogi sorteerimine: ' + ds.score + ' pt (kood ' + Core.escapeHtml(ds.rewardCode) + ') — jäta kontakt')
            : 'Joogi sorteerimine — jäta kontakt';
        } else if (isConnect) {
          const cn = state.connectResult;
          captureHeading = cn
            ? ('Ühendamismäng: ' + cn.score + ' pt (kood ' + Core.escapeHtml(cn.rewardCode) + ') — jäta kontakt')
            : 'Ühendamismäng — jäta kontakt';
        } else if (isDrinkBar) {
          const db = state.drinkbarResult;
          captureHeading = db
            ? ('Joogibaar: ' + db.score + ' pt (kood ' + Core.escapeHtml(db.rewardCode) + ') — jäta kontakt')
            : 'Joogibaar — jäta kontakt';
        } else if (isSolitaire) {
          const sol = state.solitaireResult;
          captureHeading = sol
            ? ('Kohvipasjanss: ' + sol.score + ' pt (kood ' + Core.escapeHtml(sol.rewardCode) + ') — jäta kontakt')
            : 'Kohvipasjanss: jäta kontakt';
        } else if (isBookQuote) {
          const bq = state.bookquoteResult;
          captureHeading = bq
            ? ('Vanasõnapusle: ' + bq.score + ' pt (kood ' + Core.escapeHtml(bq.rewardCode) + ') — jäta kontakt')
            : 'Vanasõnapusle: jäta kontakt';
        } else if (isMatch) {
          const mt = state.matchResult;
          captureHeading = mt && mt.rewardCode ? ('Kolm ritta: ' + mt.score + ' pt (kood ' + Core.escapeHtml(mt.rewardCode) + ') — jäta kontakt') : 'Kolm ritta: jäta kontakt';
        } else if (isBubble) {
          const bb = state.bubbleResult;
          captureHeading = bb && bb.rewardCode ? ('Jäätisevitriin: ' + bb.score + ' pt (kood ' + Core.escapeHtml(bb.rewardCode) + ') — jäta kontakt') : 'Jäätisevitriin: jäta kontakt';
        } else if (isBlock) {
          const bl = state.blockResult;
          captureHeading = bl && bl.rewardCode ? ('Täida ruudustik: ' + bl.score + ' pt (kood ' + Core.escapeHtml(bl.rewardCode) + ') — jäta kontakt') : 'Täida ruudustik: jäta kontakt';
        } else if (isWord) {
          const wd = state.wordResult;
          captureHeading = wd && wd.rewardCode ? ('Päeva sõna: ' + wd.score + ' pt (kood ' + Core.escapeHtml(wd.rewardCode) + ') — jäta kontakt') : 'Päeva sõna: jäta kontakt';
        } else if (isTower) {
          const tw = state.towerResult;
          captureHeading = tw
            ? ('Lao torn: ' + tw.floors + ' korrust' + (tw.rewardCode ? ' (kood ' + Core.escapeHtml(tw.rewardCode) + ')' : '') + ' — jäta kontakt')
            : 'Lao torn: jäta kontakt';
        } else if (isMerge) {
          const mg = state.mergeResult;
          captureHeading = mg
            ? ('Palliralli: ' + mg.score + ' pt' + (mg.rewardCode ? ' (kood ' + Core.escapeHtml(mg.rewardCode) + ')' : '') + ' — jäta kontakt')
            : 'Palliralli: jäta kontakt';
        } else if (isParcelTetris) {
          const pt = state.parceltetrisResult;
          captureHeading = pt
            ? ('Pakiladu: ' + pt.score + ' pt (kood ' + Core.escapeHtml(pt.rewardCode) + ') — jäta kontakt')
            : 'Pakiladu — jäta kontakt';
        } else if (isBook3D) {
          const b3 = state.book3dResult;
          captureHeading = b3
            ? ('3D Raamatumäng: ' + b3.score + ' pt (' + b3.foundCount + '/' + b3.totalSymbols + ' sümbolit, kood ' + Core.escapeHtml(b3.rewardCode) + ') — jäta kontakt')
            : '3D Raamatumäng — jäta kontakt';
        }

        // Üks sõnastus kõigile mängudele: mida inimene saab ja mida ta selleks teeb.
        const won = buildResultPayload() || {};
        if (won.prize) captureHeading = 'Saada võit endale: ' + Core.escapeHtml(won.prize);
        else if (won.score) captureHeading = 'Kogusid ' + won.score + ' punkti. Kuhu saadame koodi?';
        else captureHeading = 'Jäta oma kontakt';

        let backLabel = '← Mängule';
        if (mod) backLabel = mod.backLabel;
        else if (isWheel) backLabel = '← Loosirattale';
        else if (isTiming) backLabel = '← Ajastusmängule';
        else if (isPump) backLabel = '← Tagasi mängule';
        else if (isCatch) backLabel = '← Püüa brändimärk';
        else if (isScratch) backLabel = '← Kraapimiskaardile';
        else if (isTwin) backLabel = '← Kaksikmärk';
        else if (isCheckers) backLabel = '← Kabe';
        else if (isMemory) backLabel = '← Brändikaardid';
        else if (isSudoku) backLabel = '← Brändi-sudoku';
        else if (isLockMaze) backLabel = '← Ava lukk';
        else if (isDrinkSort) backLabel = '← Joogi sorteerimine';
        else if (isConnect) backLabel = '← Ühendamismäng';
        else if (isDrinkBar) backLabel = '← Joogibaar';
        else if (isSolitaire) backLabel = '← Kohvipasjanss';
        else if (isBookQuote) backLabel = '← Vanasõnapusle';
        else if (isMerge) backLabel = '← Palliralli';
        else if (isTower) backLabel = '← Lao torn';
        else if (isWord) backLabel = '← Päeva sõna';
        else if (isBlock) backLabel = '← Täida ruudustik';
        else if (isBubble) backLabel = '← Jäätisevitriin';
        else if (isMatch) backLabel = '← Kolm ritta';
        else if (isParcelTetris) backLabel = '← Pakiladu';
        else if (isBook3D) backLabel = '← 3D Raamatumäng';

        backLabel = 'Tagasi mängu';
        captureOpenedAt = Date.now();
        isSubmittingLead = false;
        const safePrivacyUrl = opts.privacyUrl ? Core.normalizeSafeMediaUrl(opts.privacyUrl) : null;
        const controllerName = Core.escapeHtml(opts.dataController || 'Kampaania korraldaja (demo)');

        return (
          header +
          '<div class="ad-mod-gm__body">' +
            '<h3 class="ad-mod-gm__question">' + captureHeading + '</h3>' +
            '<form class="ad-mod-gm__form" data-gm-form novalidate>' +
              '<label class="ad-mod-gm__field"><span>Nimi</span>' +
                '<input type="text" name="name" class="ad-mod-gm__input" value="' + Core.escapeHtml(state.name) + '" placeholder="nt Mari Maasikas" autocomplete="name" minlength="2" maxlength="80" required />' +
              '</label>' +
              '<label class="ad-mod-gm__field"><span>E-posti aadress</span>' +
                '<input type="email" name="email" class="ad-mod-gm__input" value="' + Core.escapeHtml(state.email) + '" placeholder="mari@naide.ee" autocomplete="email" maxlength="120" required />' +
              '</label>' +
              '<input type="text" name="website" class="ad-mod-gm__honeypot" tabindex="-1" autocomplete="off" aria-hidden="true" />' +
              '<label class="ad-mod-gm__consent">' +
                '<input type="checkbox" name="consent" ' + (state.consent ? 'checked' : '') + ' />' +
                '<span>' + Core.escapeHtml(opts.consentText || 'Nõustun vabatahtlikult oma kontaktandmete töötlemisega kampaanias osalemiseks ja tulemuse edastamiseks.') + '</span>' +
              '</label>' +
              '<label class="ad-mod-gm__consent ad-mod-gm__consent--optional">' +
                '<input type="checkbox" name="marketingConsent" ' + (state.marketingConsent ? 'checked' : '') + ' />' +
                '<span>' + Core.escapeHtml(opts.marketingConsentText || 'Soovin saada kampaaniapakkumisi ja uudiskirja (valikuline).') + '</span>' +
              '</label>' +
              '<details class="ad-mod-gm__privacy">' +
                '<summary>Privaatsusteade ja andmekaitse</summary>' +
                '<p>Vastutav töötleja: ' + controllerName + '. Andmeid (nimi, e-post) kogutakse ainult kampaania läbiviimiseks ning säilitatakse kampaania lõpuni (kuni 30 päeva). Sul on igal ajal õigus nõusolek tagasi võtta või taotleda andmete kustutamist.' +
                  (safePrivacyUrl ? ' <a href="' + Core.escapeHtml(safePrivacyUrl) + '" target="_blank" rel="noopener noreferrer">Loe täielikku privaatsuspoliitikat</a>.' : '') +
                '</p>' +
              '</details>' +
              '<p class="ad-mod-gm__error" data-gm-err role="alert" hidden></p>' +
              '<div class="ad-mod-gm__footer">' +
                '<button type="submit" class="ad-mod-gm__primary" data-gm-submit>Saada</button>' +
                '<button type="button" class="ad-mod-gm__secondary" data-gm-back-play>' + backLabel + '</button>' +
              '</div>' +
            '</form>' +
          '</div>'
        );
      }

      const displayName = Core.escapeHtml(state.name || 'osaleja');
      const displayEmail = Core.escapeHtml(state.email || 'osaleja@naide.ee');
      let doneSummary = '';
      if (mod) {
        doneSummary = mod.doneSummary(state[mod.resultKey], displayEmail);
      } else if (isWheel) {
        doneSummary =
          'Sinu võit <strong>' + Core.escapeHtml(state.wheelPrize ? state.wheelPrize.prize : 'kampaaniapakkumine') + '</strong>' +
          (state.wheelPrize ? ' (kood <strong>' + Core.escapeHtml(state.wheelPrize.code) + '</strong>)' : '') +
          ' on saadetud aadressile <strong>' + displayEmail + '</strong>.';
      } else if (isTiming) {
        doneSummary =
          'Sinu tulemus (<strong>' + state.timingScore + ' punkti</strong>, <strong>' + state.timingHits + '/3 tabamust</strong>, parim seeria <strong>' + state.timingBestStreak + '×</strong>) ' +
          'ja kontakt (<strong>' + displayEmail + '</strong>) on salvestatud.';
      } else if (isPump) {
        doneSummary =
          'Sinu lukustatud tulemus <strong>' + state.pumpScore + ' punkti</strong> (<strong>' + state.pumpBankedCount + '/3 vooru lukustatud</strong>, parim voor <strong>+' + state.pumpBestRound + ' pt</strong>) ' +
          'ja kontakt (<strong>' + displayEmail + '</strong>) on salvestatud.';
      } else if (isCatch) {
        const cr = state.catchResult || { score: 0, accuracyPct: 0, maxMultiplier: 1, tierTitle: 'Hea algus!', rewardCode: 'REFLEKS5' };
        doneSummary =
          'Sinu tulemus <strong>' + cr.score + ' punkti</strong> (täpsus <strong>' + cr.accuracyPct + '%</strong>, kombo <strong>x' + cr.maxMultiplier + '</strong>, ' +
          'tase: <strong>' + Core.escapeHtml(cr.tierTitle) + '</strong>) ja sooduskood <strong>' + Core.escapeHtml(cr.rewardCode) + '</strong> ' +
          'on saadetud aadressile <strong>' + displayEmail + '</strong>.';
      } else if (isScratch) {
        const sr = state.scratchResult || { prize: 'kampaaniaauhind', code: 'VIP20' };
        doneSummary =
          'Välja kraabitud auhind <strong>' + Core.escapeHtml(sr.prize) + '</strong> (kood <strong>' + Core.escapeHtml(sr.code) + '</strong>) ' +
          'on saadetud aadressile <strong>' + displayEmail + '</strong>.';
      } else if (isTwin) {
        const tr = state.twinResult || { score: 0, accuracyPct: 0, avgReactionMs: 0, bestStreak: 0, rewardCode: 'KAKSIK5' };
        doneSummary =
          'Sinu tulemus <strong>' + tr.score + ' punkti</strong> (täpsus <strong>' + tr.accuracyPct + '%</strong>, keskmine reaktsioon <strong>' + tr.avgReactionMs + ' ms</strong>, seeria <strong>' + tr.bestStreak + '×</strong>) ja kood <strong>' + Core.escapeHtml(tr.rewardCode) + '</strong> ' +
          'on saadetud aadressile <strong>' + displayEmail + '</strong>.';
      } else if (isCheckers) {
        const chk = state.checkersResult || { score: 0, boardSize: 6, captures: 0, kings: 0, winner: null, rewardCode: 'KABE10' };
        doneSummary =
          'Sinu kabe tulemus <strong>' + chk.score + ' punkti</strong> (laualt kadus <strong>' + chk.captures + '</strong> suhkrutükki) ja kood <strong>' + Core.escapeHtml(chk.rewardCode) + '</strong> ' +
          'on saadetud aadressile <strong>' + displayEmail + '</strong>.';
      } else if (isMemory) {
        const mem = state.memoryResult || { score: 0, matchedPairs: 0, pairCount: 4, moves: 0, elapsedSec: 0, rewardCode: 'MALU10' };
        doneSummary =
          'Sinu brändikaartide tulemus <strong>' + mem.score + ' punkti</strong> (<strong>' + mem.matchedPairs + '/' + mem.pairCount + ' paari</strong>, <strong>' + mem.moves + ' käiku</strong>) ja kood <strong>' + Core.escapeHtml(mem.rewardCode) + '</strong> ' +
          'on saadetud aadressile <strong>' + displayEmail + '</strong>.';
      } else if (isSudoku) {
        const sdk = state.sudokuResult || { score: 0, moves: 0, elapsedSec: 0, rewardCode: 'SUDOKU10' };
        doneSummary =
          'Sinu Brändi-sudoku tulemus <strong>' + sdk.score + ' punkti</strong> (<strong>' + sdk.moves + ' käiku</strong>) ja kood <strong>' + Core.escapeHtml(sdk.rewardCode) + '</strong> ' +
          'on saadetud aadressile <strong>' + displayEmail + '</strong>.';
      } else if (isLockMaze) {
        const lmz = state.lockmazeResult || { score: 0, moves: 0, elapsedSec: 0, rewardCode: 'LUKK10' };
        doneSummary =
          'Sinu lukumängu tulemus <strong>' + lmz.score + ' punkti</strong> (<strong>' + lmz.moves + ' käiku</strong>) ja kood <strong>' + Core.escapeHtml(lmz.rewardCode) + '</strong> ' +
          'on saadetud aadressile <strong>' + displayEmail + '</strong>.';
      } else if (isDrinkSort) {
        const ds = state.drinksortResult || { score: 0, moves: 0, elapsedSec: 0, rewardCode: 'JOOK10' };
        doneSummary =
          'Sinu Joogi sorteerimise tulemus <strong>' + ds.score + ' punkti</strong> (<strong>' + ds.moves + ' valamist</strong>) ja kood <strong>' + Core.escapeHtml(ds.rewardCode) + '</strong> ' +
          'on saadetud aadressile <strong>' + displayEmail + '</strong>.';
      } else if (isConnect) {
        const cn = state.connectResult || { score: 0, matches: 0, elapsedSec: 0, rewardCode: 'YHEN10' };
        doneSummary =
          'Sinu Ühendamismängu tulemus <strong>' + cn.score + ' punkti</strong> (<strong>' + cn.matches + ' paari</strong>) ja kood <strong>' + Core.escapeHtml(cn.rewardCode) + '</strong> ' +
          'on saadetud aadressile <strong>' + displayEmail + '</strong>.';
      } else if (isDrinkBar) {
        const db = state.drinkbarResult || { score: 0, ordersServed: 0, elapsedSec: 0, rewardCode: 'SMUUTI10' };
        doneSummary =
          'Sinu Joogibaari tulemus <strong>' + db.score + ' punkti</strong> (<strong>' + db.ordersServed + ' tellimust</strong>) ja kood <strong>' + Core.escapeHtml(db.rewardCode) + '</strong> ' +
          'on saadetud aadressile <strong>' + displayEmail + '</strong>.';
      } else if (isSolitaire) {
        const sol = state.solitaireResult || { score: 0, moves: 0, elapsedSec: 0, rewardCode: 'KOHV10' };
        doneSummary =
          'Sinu kohvipasjansi tulemus <strong>' + sol.score + ' punkti</strong> (<strong>' + sol.moves + ' käiku</strong>) ja kood <strong>' + Core.escapeHtml(sol.rewardCode) + '</strong> ' +
          'on saadetud aadressile <strong>' + displayEmail + '</strong>.';
      } else if (isBookQuote) {
        const bq = state.bookquoteResult || { score: 0, roundsCompleted: 5, totalRounds: 5, rewardCode: 'RAAMAT10' };
        doneSummary =
          'Sinu vanasõnapusle tulemus <strong>' + bq.score + ' punkti</strong> (<strong>' + bq.roundsCompleted + '/' + bq.totalRounds + ' vanasõna</strong>) ja sooduskood <strong>' + Core.escapeHtml(bq.rewardCode) + '</strong> ' +
          'on saadetud aadressile <strong>' + displayEmail + '</strong>.';
      } else if (isMatch) {
        const mt = state.matchResult || { score: 0, rewardCode: '' };
        doneSummary =
          'Sinu mängu „Kolm ritta“ tulemus <strong>' + mt.score + ' punkti</strong>' + (mt.rewardCode ? ' ja sooduskood <strong>' + Core.escapeHtml(mt.rewardCode) + '</strong>' : '') + ' ' +
          'on saadetud aadressile <strong>' + displayEmail + '</strong>.';
      } else if (isBubble) {
        const bb = state.bubbleResult || { score: 0, rewardCode: '' };
        doneSummary =
          'Sinu mängu „Jäätisevitriin“ tulemus <strong>' + bb.score + ' punkti</strong>' + (bb.rewardCode ? ' ja sooduskood <strong>' + Core.escapeHtml(bb.rewardCode) + '</strong>' : '') + ' ' +
          'on saadetud aadressile <strong>' + displayEmail + '</strong>.';
      } else if (isBlock) {
        const bl = state.blockResult || { score: 0, rewardCode: '' };
        doneSummary =
          'Sinu mängu „Täida ruudustik“ tulemus <strong>' + bl.score + ' punkti</strong>' + (bl.rewardCode ? ' ja sooduskood <strong>' + Core.escapeHtml(bl.rewardCode) + '</strong>' : '') + ' ' +
          'on saadetud aadressile <strong>' + displayEmail + '</strong>.';
      } else if (isWord) {
        const wd = state.wordResult || { score: 0, rewardCode: '' };
        doneSummary =
          'Sinu Päeva sõna tulemus <strong>' + wd.score + ' punkti</strong>' + (wd.rewardCode ? ' ja sooduskood <strong>' + Core.escapeHtml(wd.rewardCode) + '</strong>' : '') + ' ' +
          'on saadetud aadressile <strong>' + displayEmail + '</strong>.';
      } else if (isTower) {
        const tw = state.towerResult || { score: 0, floors: 0, rewardCode: '' };
        doneSummary =
          'Sinu tornis on <strong>' + tw.floors + ' korrust</strong>' + (tw.rewardCode ? '. Sooduskood <strong>' + Core.escapeHtml(tw.rewardCode) + '</strong>' : '. Tulemus') + ' ' +
          'on saadetud aadressile <strong>' + displayEmail + '</strong>.';
      } else if (isMerge) {
        const mg = state.mergeResult || { score: 0, biggest: '', rewardCode: '' };
        doneSummary =
          'Sinu Palliralli tulemus <strong>' + mg.score + ' punkti</strong>' + (mg.rewardCode ? ' ja sooduskood <strong>' + Core.escapeHtml(mg.rewardCode) + '</strong>' : '') + ' ' +
          'on saadetud aadressile <strong>' + displayEmail + '</strong>.';
      } else if (isParcelTetris) {
        const pt = state.parceltetrisResult || { score: 0, lines: 0, rewardCode: 'PAKK10' };
        doneSummary =
          'Sinu Pakilao tulemus <strong>' + pt.score + ' punkti</strong> (<strong>' + pt.lines + ' rida</strong>) ja sooduskood <strong>' + Core.escapeHtml(pt.rewardCode) + '</strong> ' +
          'on saadetud aadressile <strong>' + displayEmail + '</strong>.';
      } else if (isBook3D) {
        const b3 = state.book3dResult || { score: 0, foundCount: 0, totalSymbols: 3, rewardCode: 'RAAMAT3D10' };
        doneSummary =
          'Sinu 3D Raamatumängu tulemus <strong>' + b3.score + ' punkti</strong> (<strong>' + b3.foundCount + '/' + b3.totalSymbols + ' sümbolit</strong>) ja sooduskood <strong>' + Core.escapeHtml(b3.rewardCode) + '</strong> ' +
          'on saadetud aadressile <strong>' + displayEmail + '</strong>.';
      } else {
        doneSummary =
          'Sinu vastused ja kontakt (<strong>' + displayEmail + '</strong>) on salvestatud. ' +
          'Kogusid kokku <strong>' + state.score + ' punkti</strong> — võitjatega võtame ühendust e-posti teel.';
      }

      const got = buildResultPayload() || {}, gotCode = got.code || got.rewardCode;
      doneSummary = (gotCode ? 'Saadame koodi <strong>' + Core.escapeHtml(gotCode) + '</strong> aadressile ' : 'Saadame kinnituse aadressile ') + '<strong>' + displayEmail + '</strong>.' +
        (got.prize ? ' Sinu võit on <strong>' + Core.escapeHtml(got.prize) + '</strong>.' : (got.score ? ' Sinu tulemus on <strong>' + got.score + ' punkti</strong>.' : ''));
      const noBoard = quickGame() && !(got.score > 0);
      const doneLbHtml = noBoard ? '' : buildLeaderboardHtml(state.gameType, state.name ? null : { name: 'Sina', score: getCurrentUserScore() });

      return (
        header +
        '<div class="ad-mod-gm__body">' +
          
          '<h3 class="ad-mod-gm__question">Aitäh, ' + displayName + '!</h3>' +
          '<p class="ad-mod-gm__summary">' + doneSummary + '</p>' +
          doneLbHtml +
        '</div>' +
        '<div class="ad-mod-gm__footer">' +
          '<button type="button" class="ad-mod-gm__primary" data-gm-restart>' + (isWheel ? 'Keeruta uuesti' : 'Mängi uuesti') + '</button>' +
          (isClosable ? '<button type="button" class="ad-mod-gm__secondary" data-gm-close-done>Sulge</button>' : '') +
        '</div>'
      );
    }

    function render(animateEntrance) {
      if (destroyed) return;
      stopRuntime();

      const activeVariant = state.variant || 'zero';
      syncHostAttr(activeVariant);

      if (activeVariant === 'zero') {
        rootEl.innerHTML = '';
        emitState();
        return;
      }

      const mod = getModuleGame(state.gameType);
      const panelClass =
        'ad-mod-gm-panel' +
        (activeVariant === 'overlay' ? ' ad-mod-gm-panel--overlay' : '') +
        (activeVariant === 'overlay16x9' ? ' ad-mod-gm-panel--full16x9' : '') +
        (isFullWidth ? ' ad-mod-gm-panel--full' : '') +
        (state.gameType === 'pump' && state.step === 'play' ? ' ad-mod-gm-panel--pump' : '') +
        (state.step === 'play' && quickGame() ? ' pm-gm-panel--quick' : '') +
        (mod && mod.panelClass && state.step === 'play' ? ' ' + mod.panelClass : '') +
        (state.gameType === 'memory' && state.step === 'play' ? ' pm-gm-panel--memo' : '') +
        (state.gameType === 'sudoku' && state.step === 'play' ? ' pm-gm-panel--sudoku' : '') +
        (state.gameType === 'lockmaze' && state.step === 'play' ? ' pm-gm-panel--lockmaze' : '') +
        (state.gameType === 'drinksort' && state.step === 'play' ? ' pm-gm-panel--drinksort' : '') +
        (state.gameType === 'connect' && state.step === 'play' ? ' pm-gm-panel--connect' : '') +
        (state.gameType === 'drinkbar' && state.step === 'play' ? ' pm-gm-panel--drinkbar' : '') +
        (state.gameType === 'solitaire' && state.step === 'play' ? ' pm-gm-panel--solitaire' : '') +
        (state.gameType === 'bookquote' && state.step === 'play' ? ' pm-gm-panel--bookquote' : '') +
        (state.gameType === 'merge' && state.step === 'play' ? ' pm-gm-panel--merge' : '') +
        (state.gameType === 'tower' && state.step === 'play' ? ' pm-gm-panel--tower' : '') +
        (state.gameType === 'word' && state.step === 'play' ? ' pm-gm-panel--word' : '') +
        (state.gameType === 'block' && state.step === 'play' ? ' pm-gm-panel--block' : '') +
        (state.gameType === 'bubble' && state.step === 'play' ? ' pm-gm-panel--bubble' : '') +
        (state.gameType === 'match' && state.step === 'play' ? ' pm-gm-panel--match' : '') +
        (state.gameType === 'parceltetris' && state.step === 'play' ? ' pm-gm-panel--parceltetris' : '') +
        (state.gameType === 'book-3d' && state.step === 'play' ? ' pm-gm-panel--book3d' : '');

      let panel = rootEl.querySelector('[data-gm-panel]');
      if (!panel || animateEntrance) {
        rootEl.innerHTML = '<aside class="' + panelClass + '" data-gm-panel>' + buildPanelInnerHtml() + '</aside>';
        panel = rootEl.querySelector('[data-gm-panel]');
      } else {
        panel.className = panelClass;
        panel.style.animation = 'none';
        panel.style.pointerEvents = '';
        panel.innerHTML = buildPanelInnerHtml();
      }

      bindInteractions();
      Core.animateNumbers(rootEl);
      emitState();
    }

    function bindInteractions() {
      const closeBtn = rootEl.querySelector('[data-gm-close]');
      if (closeBtn) {
        closeBtn.addEventListener('click', function () {
          exit();
        });
      }

      const toggle16x9El = rootEl.querySelector('[data-gm-toggle-16x9]');
      if (toggle16x9El) {
        toggle16x9El.addEventListener('click', function () {
          if (state.variant === 'overlay16x9') {
            setVariant(lastHalfVariant || 'squeeze', false);
          } else {
            lastHalfVariant = state.variant === 'overlay' ? 'overlay' : 'squeeze';
            setVariant('overlay16x9', false);
          }
        });
      }

      const forceWinBtn = rootEl.querySelector('[data-gm-force-win]');
      if (forceWinBtn) {
        forceWinBtn.addEventListener('click', function () {
          if (subGameInstance && typeof subGameInstance.forceWin === 'function') {
            subGameInstance.forceWin();
            return;
          }
          if (state.gameType === 'wheel') {
            stopRuntime();
            const grand = wheelSegments[0];
            state.wheelSpinning = false;
            state.wheelWinIndex = 0;
            state.wheelPrize = {
              label: grand.label,
              prize: grand.prize,
              code: grand.code,
              isGrandPrize: true
            };
            render(false);
            return;
          }
          if (state.gameType === 'timing') {
            stopRuntime();
            state.timingRound = 3;
            state.timingHits = 3;
            state.timingScore = Math.max(state.timingScore, 900);
            state.timingStreak = 3;
            state.timingBestStreak = 3;
            state.timingPhase = 'summary';
            state.timingResults = [
              { round: 1, label: 'Täistabamus', pts: 300, tier: 'bullseye' },
              { round: 2, label: 'Täistabamus', pts: 300, tier: 'bullseye' },
              { round: 3, label: 'Täistabamus', pts: 300, tier: 'bullseye' }
            ];
            render(false);
            return;
          }
          if (state.gameType === 'pump') {
            stopRuntime();
            state.pumpRound = 3;
            state.pumpBankedCount = 3;
            state.pumpScore = Math.max(state.pumpScore, 240);
            state.pumpBestRound = Math.max(state.pumpBestRound, 90);
            state.pumpPhase = 'summary';
            state.pumpResults = [
              { round: 1, pts: 75, status: 'banked' },
              { round: 2, pts: 80, status: 'banked' },
              { round: 3, pts: 85, status: 'banked' }
            ];
            render(false);
            return;
          }
          // Valikumäng (quiz)
          state.score = Math.max(state.score, 300);
          state.step = 'capture';
          render(false);
        });
      }

      const closeDoneBtn = rootEl.querySelector('[data-gm-close-done]');
      if (closeDoneBtn) {
        closeDoneBtn.addEventListener('click', function () {
          exit();
        });
      }

      // Valikumängu vastused
      rootEl.querySelectorAll('[data-gm-opt]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const current = questions[state.qIndex] || questions[0];
          const chosen = current.options[Number(btn.getAttribute('data-gm-opt'))];
          if (!chosen) return;
          state.score += chosen.points;
          Core.emit(container, 'scorechange', {
            module: 'game',
            gameType: 'quiz',
            score: state.score,
            delta: chosen.points
          }, opts.onScoreChange);

          if (state.qIndex + 1 < questions.length) {
            state.qIndex += 1;
          } else {
            state.step = 'capture';
          }
          render(false);
        });
      });

      // 3D Loosiratta keerutus
      rootEl.querySelectorAll('[data-gm-spin]').forEach(function (spinBtn) {
        spinBtn.addEventListener('click', function () {
          if (state.wheelSpinning || isDailyLocked()) return;

          const rotorEl = rootEl.querySelector('[data-gm-wheel-rotor]');
          const pointerEl = rootEl.querySelector('[data-gm-wheel-pointer]');
          const sceneEl = rootEl.querySelector('[data-gm-wheel-scene]');
          if (!rotorEl) return;

          const targetIndex = pickWeightedWheelIndex(wheelWeights);
          const stepDeg = 360 / WHEEL_SEGMENTS.length;

          if (dailyLimitEnabled) {
            markSpunTodayDemo();
          }

          if (Core.prefersReducedMotion()) {
            state.wheelAngle = (360 - targetIndex * stepDeg) % 360;
            state.wheelPrize = wheelSegments[targetIndex];
            state.wheelWinIndex = targetIndex;
            Core.emit(container, 'scorechange', {
              module: 'game',
              gameType: 'wheel',
              prize: state.wheelPrize,
              winIndex: targetIndex
            }, opts.onScoreChange);
            render(false);
            return;
          }

          const solvedPeakOmega = solvePeakOmegaForTargetSlice(state.wheelAngle, targetIndex);
          const phys = createWheelPhysicsState(state.wheelAngle);

          state.wheelSpinning = true;
          state.wheelPrize = null;
          state.wheelWinIndex = null;

          const prevLightsEl = rotorEl.querySelector('.ad-mod-gm-wheel__win-lights');
          if (prevLightsEl) prevLightsEl.remove();
          const prevConfettiEl = rootEl.querySelector('.ad-mod-gm-confetti');
          if (prevConfettiEl) prevConfettiEl.remove();
          const wrapEl = rootEl.querySelector('.ad-mod-gm-wheel-wrap');
          if (wrapEl) wrapEl.classList.remove('is-won');

          rootEl.querySelectorAll('[data-gm-spin]').forEach(function (b) {
            b.disabled = true;
            if (b.classList.contains('ad-mod-gm-wheel__hub')) {
              b.classList.remove('is-pulsing');
              b.classList.add('is-pressed');
            } else {
              b.textContent = 'Keerleb…';
            }
          });

          let lastTime = performance.now();
          let accumulator = 0;

          function finishSpin(finalAngle) {
            wheelRafId = null;
            if (destroyed) return;
            state.wheelSpinning = false;
            state.wheelAngle = finalAngle;
            const winIndex = getWheelSliceIndexAtAngle(finalAngle);
            state.wheelWinIndex = winIndex;
            state.wheelPrize = wheelSegments[winIndex];
            Core.emit(container, 'scorechange', {
              module: 'game',
              gameType: 'wheel',
              prize: state.wheelPrize,
              winIndex: winIndex
            }, opts.onScoreChange);
            render(false);
          }

          function stepPhysics(now) {
            if (destroyed || !state.wheelSpinning) {
              wheelRafId = null;
              return;
            }
            const frameDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
            lastTime = now;
            accumulator += frameDt;

            while (accumulator >= WHEEL_PHYSICS.fixedSubDt && !phys.done) {
              stepWheelPhysicsState(phys, solvedPeakOmega);
              accumulator -= WHEEL_PHYSICS.fixedSubDt;
            }

            rotorEl.style.transform = 'rotateZ(' + phys.angle.toFixed(2) + 'deg)';
            if (pointerEl) {
              const pAngle = phys.done ? 0 : phys.flapperAngle;
              pointerEl.style.transform = 'translateX(-50%) translateZ(20px) rotateZ(' + pAngle.toFixed(1) + 'deg)';
            }
            if (sceneEl) {
              const tx = phys.done ? 24 : phys.sceneTiltX;
              const ty = phys.done ? -10 : phys.sceneTiltY;
              sceneEl.style.transform = 'rotateX(' + tx.toFixed(2) + 'deg) rotateY(' + ty.toFixed(2) + 'deg)';
            }

            if (phys.done) {
              finishSpin(phys.angle);
              return;
            }
            wheelRafId = requestAnimationFrame(stepPhysics);
          }

          wheelRafId = requestAnimationFrame(stepPhysics);
        });
      });

      // Minimäng "Peatu õigel hetkel"
      if (state.gameType === 'timing' && state.step === 'play') {
        const barEl = rootEl.querySelector('[data-tm-bar]');
        const markerEl = rootEl.querySelector('[data-tm-marker]');
        const stopBtn = rootEl.querySelector('[data-tm-stop]');
        const nextBtn = rootEl.querySelector('[data-tm-next]');

        function handleTimingStop() {
          if (state.timingPhase !== 'running') return;
          if (timingRafId) {
            cancelAnimationFrame(timingRafId);
            timingRafId = null;
          }

          const spec = TIMING_ROUNDS[state.timingRound] || TIMING_ROUNDS[0];
          const dist = Math.abs(state.timingPos - 50);
          const accuracyPct = Math.round(Core.clamp(100 - dist * 2, 0, 100));
          const bullseyeHalf = spec.bullseyeWidth / 2;
          const zoneHalf = spec.zoneWidth / 2;

          let tier = 'miss';
          let label = 'Mööda';
          let basePts = 0;
          let streakBonus = 0;

          if (dist <= bullseyeHalf) {
            tier = 'bullseye';
            label = 'Täistabamus!';
            streakBonus = state.timingStreak * 25;
            basePts = 100 + streakBonus;
            state.timingHits += 1;
            state.timingStreak += 1;
          } else if (dist <= zoneHalf) {
            tier = 'good';
            label = 'Hea ajastus!';
            streakBonus = state.timingStreak * 15;
            basePts = 60 + streakBonus;
            state.timingHits += 1;
            state.timingStreak += 1;
          } else if (dist <= zoneHalf + 8) {
            tier = 'near';
            label = 'Napilt mööda';
            basePts = 20;
            state.timingStreak = 0;
          } else {
            state.timingStreak = 0;
          }

          if (state.timingStreak > state.timingBestStreak) {
            state.timingBestStreak = state.timingStreak;
          }

          state.timingScore += basePts;
          state.timingLastFeedback = {
            tier: tier,
            label: label,
            points: basePts,
            streakBonus: streakBonus,
            accuracyPct: accuracyPct
          };
          state.timingResults.push({
            round: spec.round,
            tier: tier,
            label: label,
            points: basePts,
            accuracyPct: accuracyPct,
            pos: state.timingPos
          });
          state.timingPhase = 'stopped';

          Core.emit(container, 'scorechange', {
            module: 'game',
            gameType: 'timing',
            round: spec.round,
            tier: tier,
            points: basePts,
            accuracyPct: accuracyPct,
            score: state.timingScore,
            streak: state.timingStreak,
            hits: state.timingHits
          }, opts.onScoreChange);

          render(false);
        }

        function handleTimingNext() {
          if (state.timingPhase !== 'stopped') return;
          if (state.timingRound + 1 < TIMING_ROUNDS.length) {
            state.timingRound += 1;
            state.timingPhase = 'running';
            state.timingPos = state.timingRound % 2 === 1 ? 86 : 14;
            state.timingDir = state.timingRound % 2 === 1 ? -1 : 1;
            state.timingLastFeedback = null;
          } else {
            state.timingPhase = 'summary';
          }
          render(false);
        }

        if (stopBtn) stopBtn.addEventListener('click', handleTimingStop);
        if (nextBtn) nextBtn.addEventListener('click', handleTimingNext);
        if (barEl) {
          barEl.addEventListener('pointerdown', function (ev) {
            if (state.timingPhase === 'running') {
              ev.preventDefault();
              handleTimingStop();
            }
          });
        }

        if (state.timingPhase === 'running' && markerEl) {
          const spec = TIMING_ROUNDS[state.timingRound] || TIMING_ROUNDS[0];
          const activeSpeed = Core.prefersReducedMotion() ? spec.speed * 0.55 : spec.speed;
          let lastTs = performance.now();

          function tickTimingMarker(now) {
            if (destroyed || state.gameType !== 'timing' || state.step !== 'play' || state.timingPhase !== 'running') {
              timingRafId = null;
              return;
            }
            const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
            lastTs = now;

            let nextPos = state.timingPos + state.timingDir * activeSpeed * dt;
            if (nextPos >= 100) {
              nextPos = 100 - (nextPos - 100);
              state.timingDir = -1;
            } else if (nextPos <= 0) {
              nextPos = -nextPos;
              state.timingDir = 1;
            }
            state.timingPos = Core.clamp(nextPos, 0, 100);
            markerEl.style.transform = 'translate3d(' + state.timingPos.toFixed(2) + '%,0,0)';
            timingRafId = requestAnimationFrame(tickTimingMarker);
          }

          timingRafId = requestAnimationFrame(tickTimingMarker);
        }

        const onTimingKeyDown = function (ev) {
          if (ev.code !== 'Space' && ev.key !== ' ') return;
          const tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : '';
          if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
          if (state.timingPhase === 'running') {
            ev.preventDefault();
            handleTimingStop();
          } else if (state.timingPhase === 'stopped') {
            ev.preventDefault();
            handleTimingNext();
          }
        };

        window.addEventListener('keydown', onTimingKeyDown);
        cleanupTimingKeyListener = function () {
          window.removeEventListener('keydown', onTimingKeyDown);
        };
      }

      // Minimäng "Kasva, aga ära plahvata" (risk / pump — pointerdown / pointerup / pointercancel + tühik)
      if (state.gameType === 'pump' && state.step === 'play') {
        const holdBtn = rootEl.querySelector('[data-pmp-hold]');
        const dialEl = rootEl.querySelector('[data-pmp-dial]');
        const nextBtn = rootEl.querySelector('[data-pmp-next]');
        const arenaEl = rootEl.querySelector('[data-pmp-arena]');
        const dangerTagEl = rootEl.querySelector('[data-pmp-danger-tag]');
        const orbEl = rootEl.querySelector('[data-pmp-orb]');
        const orbWrapEl = rootEl.querySelector('[data-pmp-orb-wrap]');
        const valEl = rootEl.querySelector('[data-pmp-val]');
        const subEl = rootEl.querySelector('[data-pmp-sub]');
        const fillEl = rootEl.querySelector('[data-pmp-fill]');
        const ringFillEl = rootEl.querySelector('[data-pmp-ring-fill]');
        const pctEl = rootEl.querySelector('[data-pmp-pct]');
        let holding = false;

        function stopPumpLoop() {
          holding = false;
          if (pumpRafId) {
            cancelAnimationFrame(pumpRafId);
            pumpRafId = null;
          }
          if (holdBtn) holdBtn.classList.remove('is-holding');
          if (orbWrapEl) orbWrapEl.classList.remove('is-tense');
          if (arenaEl) {
            arenaEl.classList.remove('is-danger');
            arenaEl.classList.remove('is-warm');
          }
          if (dangerTagEl) dangerTagEl.classList.remove('is-danger');
        }

        function resolvePumpBank() {
          if (state.pumpPhase !== 'pumping') return;
          stopPumpLoop();
          const gained = Math.max(10, state.pumpCurrentPts);
          const limitPct = Math.round(state.pumpBurstLimit * 100);
          const reachedPct = Math.round(state.pumpCharge * 100);
          state.pumpScore += gained;
          state.pumpBankedCount += 1;
          if (gained > state.pumpBestRound) state.pumpBestRound = gained;
          updatePumpSessionBest(state.pumpScore);
          state.pumpPhase = 'banked';
          state.pumpLastFeedback = {
            burst: false,
            label: 'Lukustatud! +' + gained + ' pt',
            detail: 'Jõudsid ' + reachedPct + '% (plahvatuspiir oli ' + limitPct + '%)'
          };
          state.pumpResults.push({
            round: state.pumpRound + 1,
            burst: false,
            points: gained,
            chargePct: reachedPct,
            burstLimitPct: limitPct
          });
          Core.emit(container, 'scorechange', {
            module: 'game',
            gameType: 'pump',
            round: state.pumpRound + 1,
            banked: true,
            points: gained,
            score: state.pumpScore
          }, opts.onScoreChange);
          render(false);
        }

        function resolvePumpBurst() {
          if (state.pumpPhase !== 'pumping') return;
          stopPumpLoop();
          const limitPct = Math.round(state.pumpBurstLimit * 100);
          state.pumpLastBurstPts = state.pumpCurrentPts;
          state.pumpScore += PUMP_CONSOLATION_PTS;
          updatePumpSessionBest(state.pumpScore);
          state.pumpBurstCount += 1;
          state.pumpPhase = 'burst';
          state.pumpLastFeedback = {
            burst: true,
            label: 'Plahvatas (' + limitPct + '%)!',
            detail: 'Vooru skoor läks kaotsi (+' + PUMP_CONSOLATION_PTS + ' pt lohutuspunkt)'
          };
          state.pumpResults.push({
            round: state.pumpRound + 1,
            burst: true,
            points: PUMP_CONSOLATION_PTS,
            chargePct: limitPct,
            burstLimitPct: limitPct
          });
          Core.emit(container, 'scorechange', {
            module: 'game',
            gameType: 'pump',
            round: state.pumpRound + 1,
            banked: false,
            burst: true,
            points: PUMP_CONSOLATION_PTS,
            score: state.pumpScore
          }, opts.onScoreChange);
          render(false);
        }

        function handlePumpRescue() {
          if (state.pumpPhase !== 'burst' || !state.pumpShieldAvailable) return;
          const rescuedPts = Math.max(50, Math.round(state.pumpLastBurstPts * 0.75));
          const delta = rescuedPts - PUMP_CONSOLATION_PTS;
          state.pumpShieldAvailable = false;
          state.pumpShieldUsed = true;
          state.pumpScore += delta;
          state.pumpBurstCount = Math.max(0, state.pumpBurstCount - 1);
          state.pumpBankedCount += 1;
          if (rescuedPts > state.pumpBestRound) state.pumpBestRound = rescuedPts;
          updatePumpSessionBest(state.pumpScore);
          state.pumpCurrentPts = rescuedPts;
          state.pumpPhase = 'banked';

          const lastIdx = state.pumpResults.length - 1;
          if (lastIdx >= 0) {
            state.pumpResults[lastIdx].burst = false;
            state.pumpResults[lastIdx].rescued = true;
            state.pumpResults[lastIdx].points = rescuedPts;
          }
          state.pumpLastFeedback = {
            burst: false,
            rescued: true,
            label: '🛡 Päästetud! +' + rescuedPts + ' pt',
            detail: '1× päästekilp lukustas 75% selle vooru skoorist'
          };
          Core.emit(container, 'scorechange', {
            module: 'game',
            gameType: 'pump',
            round: state.pumpRound + 1,
            banked: true,
            rescued: true,
            points: rescuedPts,
            score: state.pumpScore
          }, opts.onScoreChange);
          render(false);
        }

        let activePointerTarget = null;

        function startPumpHold(ev) {
          if (state.pumpPhase !== 'ready' || holding || destroyed) return;
          if (ev && ev.preventDefault) ev.preventDefault();
          holding = true;
          state.pumpPhase = 'pumping';
          state.pumpCharge = 0.02;
          state.pumpCurrentPts = calcPumpPoints(state.pumpCharge, state.pumpRound);
          activePointerTarget = (ev && ev.currentTarget) ? ev.currentTarget : holdBtn;
          if (holdBtn) {
            holdBtn.classList.add('is-holding');
            holdBtn.textContent = 'Lase lahti, et lukustada!';
          }
          if (activePointerTarget && ev && typeof ev.pointerId === 'number' && typeof activePointerTarget.setPointerCapture === 'function') {
            try { activePointerTarget.setPointerCapture(ev.pointerId); } catch (_) {}
          }

          const spec = PUMP_ROUNDS[Math.min(state.pumpRound, PUMP_ROUNDS.length - 1)] || PUMP_ROUNDS[0];
          const speedScale = Core.prefersReducedMotion() ? 0.72 : 1;
          let lastTs = performance.now();

          function applyPumpFrame() {
            const clamped = Core.clamp(state.pumpCharge, 0, 1);
            const inWarn = state.pumpCharge >= spec.dangerAt * 0.58 && state.pumpCharge < spec.dangerAt;
            const inDanger = state.pumpCharge >= spec.dangerAt;
            const orbScale = 0.72 + clamped * 0.28;
            const fillOffset = (1 - clamped) * 100;

            if (orbEl) {
              orbEl.style.transform = 'scale(' + orbScale.toFixed(4) + ')';
              orbEl.classList.toggle('is-warm', inWarn);
              orbEl.classList.toggle('is-hot', inDanger);
            }
            if (fillEl) {
              fillEl.style.transform = 'translate3d(0,' + fillOffset.toFixed(2) + '%,0)';
            }
            if (ringFillEl) {
              ringFillEl.style.strokeDashoffset = (PUMP_RING_ARC * (1 - clamped)).toFixed(2);
              ringFillEl.style.opacity = clamped > 0.005 ? '1' : '0';
              ringFillEl.classList.toggle('is-warm', inWarn);
              ringFillEl.classList.toggle('is-hot', inDanger);
            }
            if (orbWrapEl) {
              orbWrapEl.classList.toggle('is-tense', inDanger);
            }
            if (arenaEl) {
              arenaEl.classList.toggle('is-warm', inWarn);
              arenaEl.classList.toggle('is-danger', inDanger);
            }
            if (dangerTagEl) {
              dangerTagEl.classList.toggle('is-danger', inDanger);
              dangerTagEl.textContent = inDanger
                ? '⚠ Riskialas! Lase lahti'
                : ('⚠ Risk ' + Math.round(spec.dangerAt * 100) + '–' + Math.round(spec.maxBurst * 100) + '%');
            }
            if (valEl) Core.setRollText(valEl, '+' + state.pumpCurrentPts + ' pt', { fast: true });
            if (subEl) subEl.textContent = getPumpStatusLabel(state.pumpCharge, spec.dangerAt, 'pumping');
            if (pctEl) pctEl.textContent = Math.round(clamped * 100) + '%';
          }

          // Kohene reaktsioon esimesel vajutuskaadril ilma viivituseta
          applyPumpFrame();

          function tickPump(now) {
            if (destroyed || !holding || state.pumpPhase !== 'pumping') {
              pumpRafId = null;
              return;
            }
            const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
            lastTs = now;

            const growth = spec.rate * (1 + state.pumpCharge * spec.accel) * speedScale;
            state.pumpCharge = Math.min(1.05, state.pumpCharge + growth * dt);
            state.pumpCurrentPts = calcPumpPoints(state.pumpCharge, state.pumpRound);

            applyPumpFrame();

            if (state.pumpCharge >= state.pumpBurstLimit) {
              resolvePumpBurst();
              return;
            }
            pumpRafId = requestAnimationFrame(tickPump);
          }

          pumpRafId = requestAnimationFrame(tickPump);
        }

        function releasePumpHold(ev) {
          if (!holding) return;
          if (activePointerTarget && ev && typeof ev.pointerId === 'number' && typeof activePointerTarget.releasePointerCapture === 'function') {
            try { activePointerTarget.releasePointerCapture(ev.pointerId); } catch (_) {}
          }
          activePointerTarget = null;
          resolvePumpBank();
        }

        function handlePumpNext() {
          if (state.pumpPhase !== 'banked' && state.pumpPhase !== 'burst') return;
          if (state.pumpRound + 1 < PUMP_ROUNDS.length) {
            state.pumpRound += 1;
            state.pumpPhase = 'ready';
            state.pumpCharge = 0;
            state.pumpCurrentPts = 0;
            state.pumpBurstLimit = rollPumpBurstLimit(state.pumpRound);
            state.pumpLastFeedback = null;
          } else {
            state.pumpPhase = 'summary';
          }
          render(false);
        }

        if (holdBtn) {
          holdBtn.addEventListener('pointerdown', startPumpHold);
          holdBtn.addEventListener('pointerup', releasePumpHold);
          holdBtn.addEventListener('pointercancel', releasePumpHold);
        }
        if (dialEl && state.pumpPhase === 'ready') {
          dialEl.addEventListener('pointerdown', startPumpHold);
          dialEl.addEventListener('pointerup', releasePumpHold);
          dialEl.addEventListener('pointercancel', releasePumpHold);
        }
        const rescueBtn = rootEl.querySelector('[data-pmp-rescue]');
        if (rescueBtn) {
          rescueBtn.addEventListener('click', handlePumpRescue);
        }
        if (nextBtn) {
          nextBtn.addEventListener('click', handlePumpNext);
        }

        const onPumpKeyDown = function (ev) {
          if (ev.code !== 'Space' && ev.key !== ' ') return;
          if (ev.repeat) return;
          const tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : '';
          if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
          if (state.pumpPhase === 'ready') {
            ev.preventDefault();
            startPumpHold(null);
          } else if (state.pumpPhase === 'banked' || state.pumpPhase === 'burst') {
            ev.preventDefault();
            handlePumpNext();
          }
        };

        const onPumpKeyUp = function (ev) {
          if (ev.code !== 'Space' && ev.key !== ' ') return;
          if (holding) {
            ev.preventDefault();
            releasePumpHold(null);
          }
        };

        window.addEventListener('keydown', onPumpKeyDown);
        window.addEventListener('keyup', onPumpKeyUp);
        cleanupPumpListeners = function () {
          window.removeEventListener('keydown', onPumpKeyDown);
          window.removeEventListener('keyup', onPumpKeyUp);
        };
      }

      // Iseseisvad alammängud (turvalise try/catch kaitsega, et ühe mooduli viga ei katkestaks paneeli ega nuppe)
      const subSlot = rootEl.querySelector('[data-gm-subgame-slot]');
      const subLbSlot = rootEl.querySelector('[data-gm-subgame-lb]');
      const scoreBadgeEl = rootEl.querySelector('[data-gm-score]');
      const mod = getModuleGame(state.gameType);
      const modApi = mod ? (mod.resolveModule ? mod.resolveModule() : AdModules[mod.module]) : null;
      try {
      if (subSlot && state.step === 'play' && quickGame()) {
        subGameInstance = quickGame()(subSlot, Object.assign({}, (opts.quickOptions || {})[state.gameType], {
          onComplete: function (result) { state.quickResult = result; },
          onContinue: function (result) {
            state.quickResult = result;
            state.step = 'capture';
            render(false);
          }
        }));
      } else if (subSlot && state.step === 'play' && mod && modApi) {
        const modCtx = {
          state: state,
          isFullWidth: isFullWidth,
          getMemoryPairs: function () { return memoryPairs; },
          setMemoryPairs: function (v) { memoryPairs = v; emitState(); }
        };
        const modOpts = Object.assign(
          {},
          mod.extraOptions ? mod.extraOptions(modCtx) : null,
          opts[mod.optionsKey] || {},
          mod.overrideOptions ? mod.overrideOptions(modCtx) : null,
          {
            onScoreChange: function (detail) {
              if (scoreBadgeEl) Core.setRollText(scoreBadgeEl, 'Skoor: ' + detail.score + ' pt', { fast: true });
              const payload = mod.scoreDetail ? mod.scoreDetail(detail) : {
                module: 'game',
                gameType: mod.id,
                score: detail.score,
                delta: detail.delta || 0
              };
              Core.emit(container, 'scorechange', payload, opts.onScoreChange);
            },
            onComplete: function (detail) {
              const res = mod.unwrapResult ? mod.unwrapResult(detail) : detail;
              state[mod.resultKey] = res;
              if (scoreBadgeEl && res) Core.setRollText(scoreBadgeEl, 'Skoor: ' + res.score + ' pt');
              if (mod.showSubLb && subLbSlot && lbEnabled && res) {
                subLbSlot.innerHTML = buildLeaderboardHtml(mod.id, { name: state.name || 'Sina', score: res.score });
                const subResetBtn = subLbSlot.querySelector('[data-lb-reset]');
                if (subResetBtn) {
                  subResetBtn.addEventListener('click', function () {
                    resetLeaderboard(mod.id);
                  });
                }
              }
            },
            onContinue: function (result) {
              state[mod.resultKey] = result;
              state.step = 'capture';
              render(false);
            }
          }
        );
        subGameInstance = modApi.mount(subSlot, modOpts);
      } else if (subSlot && state.step === 'play' && state.gameType === 'catch' && AdModules.CatchGame) {
        const catchOpts = Object.assign({}, opts.catchOptions || {}, {
          onScoreChange: function (detail) {
            if (scoreBadgeEl) Core.setRollText(scoreBadgeEl, 'Skoor: ' + detail.score + ' pt', { fast: true });
            Core.emit(container, 'scorechange', {
              module: 'game',
              gameType: 'catch',
              score: detail.score,
              delta: detail.delta,
              streak: detail.streak,
              multiplier: detail.multiplier
            }, opts.onScoreChange);
          },
          onComplete: function (result) {
            state.catchResult = result;
            if (scoreBadgeEl) Core.setRollText(scoreBadgeEl, 'Skoor: ' + result.score + ' pt');
            if (subLbSlot && lbEnabled) {
              subLbSlot.innerHTML = buildLeaderboardHtml('catch', { name: state.name || 'Sina', score: result.score });
              const subResetBtn = subLbSlot.querySelector('[data-lb-reset]');
              if (subResetBtn) {
                subResetBtn.addEventListener('click', function () {
                  resetLeaderboard('catch');
                });
              }
            }
          },
          onContinue: function (result) {
            state.catchResult = result;
            state.step = 'capture';
            render(false);
          }
        });
        subGameInstance = AdModules.CatchGame.mount(subSlot, catchOpts);
      } else if (subSlot && state.step === 'play' && state.gameType === 'scratch' && AdModules.ScratchCardGame) {
        const scratchOpts = Object.assign({}, opts.scratchOptions || {}, {
          onProgress: function (detail) {
            if (scoreBadgeEl && !state.scratchResult) {
              scoreBadgeEl.textContent = 'Avatud ' + detail.percent + '%';
            }
          },
          onComplete: function (result) {
            state.scratchResult = result;
            if (scoreBadgeEl) scoreBadgeEl.textContent = 'Võit: ' + result.label;
            Core.emit(container, 'scorechange', {
              module: 'game',
              gameType: 'scratch',
              prize: result.prize,
              code: result.code
            }, opts.onScoreChange);
          },
          onContinue: function (result) {
            state.scratchResult = result;
            state.step = 'capture';
            render(false);
          }
        });
        subGameInstance = AdModules.ScratchCardGame.mount(subSlot, scratchOpts);
      } else if (subSlot && state.step === 'play' && state.gameType === 'twin' && AdModules.TwinGame) {
        const twinOpts = Object.assign({}, opts.twinOptions || {}, {
          onScoreChange: function (detail) {
            if (scoreBadgeEl) Core.setRollText(scoreBadgeEl, 'Skoor: ' + detail.score + ' pt', { fast: true });
            Core.emit(container, 'scorechange', {
              module: 'game',
              gameType: 'twin',
              score: detail.score,
              delta: detail.delta,
              streak: detail.streak,
              multiplier: detail.multiplier,
              reactionMs: detail.reactionMs
            }, opts.onScoreChange);
          },
          onComplete: function (detail) {
            const res = detail && detail.result ? detail.result : detail;
            state.twinResult = res;
            if (scoreBadgeEl && res) Core.setRollText(scoreBadgeEl, 'Skoor: ' + res.score + ' pt');
            if (subLbSlot && lbEnabled && res) {
              subLbSlot.innerHTML = buildLeaderboardHtml('twin', { name: state.name || 'Sina', score: res.score });
              const subResetBtn = subLbSlot.querySelector('[data-lb-reset]');
              if (subResetBtn) {
                subResetBtn.addEventListener('click', function () {
                  resetLeaderboard('twin');
                });
              }
            }
          },
          onContinue: function (result) {
            state.twinResult = result;
            state.step = 'capture';
            render(false);
          }
        });
        subGameInstance = AdModules.TwinGame.mount(subSlot, twinOpts);
      } else if (subSlot && state.step === 'play' && state.gameType === 'checkers' && AdModules.CheckersGame) {
        const isWide16x9 = state.variant === 'overlay16x9' || isFullWidth;
        const checkersOpts = Object.assign({ boardSize: isWide16x9 ? 8 : 6, isWide16x9: isWide16x9, opponent: 'ai' }, opts.checkersOptions || {}, {
          onScoreChange: function (detail) {
            if (scoreBadgeEl) Core.setRollText(scoreBadgeEl, 'Skoor: ' + detail.score + ' pt', { fast: true });
            Core.emit(container, 'scorechange', {
              module: 'game',
              gameType: 'checkers',
              score: detail.score,
              delta: detail.delta || 0,
              captures: detail.captures || 0,
              kings: detail.kings || 0
            }, opts.onScoreChange);
          },
          onComplete: function (result) {
            state.checkersResult = result;
            if (scoreBadgeEl && result) Core.setRollText(scoreBadgeEl, 'Skoor: ' + result.score + ' pt');
            if (subLbSlot && lbEnabled && result) {
              subLbSlot.innerHTML = buildLeaderboardHtml('checkers', { name: state.name || 'Sina', score: result.score });
              const subResetBtn = subLbSlot.querySelector('[data-lb-reset]');
              if (subResetBtn) {
                subResetBtn.addEventListener('click', function () {
                  resetLeaderboard('checkers');
                });
              }
            }
          },
          onContinue: function (result) {
            state.checkersResult = result;
            state.step = 'capture';
            render(false);
          }
        });
        subGameInstance = AdModules.CheckersGame.mount(subSlot, checkersOpts);
      } else if (subSlot && state.step === 'play' && state.gameType === 'memory' && AdModules.MemoryGame) {
        const memoryOpts = Object.assign({ pairCount: memoryPairs, initialPairs: memoryPairs }, opts.memoryOptions || {}, {
          initialPairs: memoryPairs,
          pairCount: memoryPairs,
          onStateChange: function (detail) {
            if (detail && [3, 4, 8].indexOf(Number(detail.pairCount)) !== -1) {
              memoryPairs = Number(detail.pairCount);
              emitState();
            }
          },
          onScoreChange: function (detail) {
            if (scoreBadgeEl) Core.setRollText(scoreBadgeEl, 'Skoor: ' + detail.score + ' pt', { fast: true });
            Core.emit(container, 'scorechange', {
              module: 'game',
              gameType: 'memory',
              score: detail.score,
              delta: detail.delta || 0,
              streak: detail.streak || 0,
              matchedPairs: detail.matchedPairs || 0
            }, opts.onScoreChange);
          },
          onComplete: function (result) {
            state.memoryResult = result;
            if (scoreBadgeEl && result) Core.setRollText(scoreBadgeEl, 'Skoor: ' + result.score + ' pt');
            if (subLbSlot && lbEnabled && result) {
              subLbSlot.innerHTML = buildLeaderboardHtml('memory', { name: state.name || 'Sina', score: result.score });
              const subResetBtn = subLbSlot.querySelector('[data-lb-reset]');
              if (subResetBtn) {
                subResetBtn.addEventListener('click', function () {
                  resetLeaderboard('memory');
                });
              }
            }
          },
          onContinue: function (result) {
            state.memoryResult = result;
            state.step = 'capture';
            render(false);
          }
        });
        subGameInstance = AdModules.MemoryGame.mount(subSlot, memoryOpts);
      } else if (subSlot && state.step === 'play' && state.gameType === 'sudoku' && AdModules.SudokuGame) {
        const sudokuOpts = Object.assign({}, opts.sudokuOptions || {}, {
          onScoreChange: function (detail) {
            if (scoreBadgeEl) Core.setRollText(scoreBadgeEl, 'Skoor: ' + detail.score + ' pt', { fast: true });
            Core.emit(container, 'scorechange', {
              module: 'game',
              gameType: 'sudoku',
              score: detail.score,
              delta: detail.delta || 0
            }, opts.onScoreChange);
          },
          onComplete: function (result) {
            state.sudokuResult = result;
            if (scoreBadgeEl && result) Core.setRollText(scoreBadgeEl, 'Skoor: ' + result.score + ' pt');
          },
          onContinue: function (result) {
            state.sudokuResult = result;
            state.step = 'capture';
            render(false);
          }
        });
        subGameInstance = AdModules.SudokuGame.mount(subSlot, sudokuOpts);
      } else if (subSlot && state.step === 'play' && state.gameType === 'lockmaze' && AdModules.LockMazeGame) {
        const lockmazeOpts = Object.assign({}, opts.lockmazeOptions || {}, {
          onScoreChange: function (detail) {
            if (scoreBadgeEl) Core.setRollText(scoreBadgeEl, 'Skoor: ' + detail.score + ' pt', { fast: true });
            Core.emit(container, 'scorechange', {
              module: 'game',
              gameType: 'lockmaze',
              score: detail.score,
              delta: detail.delta || 0
            }, opts.onScoreChange);
          },
          onComplete: function (result) {
            state.lockmazeResult = result;
            if (scoreBadgeEl && result) Core.setRollText(scoreBadgeEl, 'Skoor: ' + result.score + ' pt');
          },
          onContinue: function (result) {
            state.lockmazeResult = result;
            state.step = 'capture';
            render(false);
          }
        });
        subGameInstance = AdModules.LockMazeGame.mount(subSlot, lockmazeOpts);
      } else if (subSlot && state.step === 'play' && state.gameType === 'drinksort' && AdModules.SortGame) {
        const drinksortOpts = Object.assign({}, opts.drinksortOptions || {}, {
          onScoreChange: function (detail) {
            if (scoreBadgeEl) Core.setRollText(scoreBadgeEl, 'Skoor: ' + detail.score + ' pt', { fast: true });
            Core.emit(container, 'scorechange', {
              module: 'game',
              gameType: 'drinksort',
              score: detail.score,
              delta: detail.delta || 0
            }, opts.onScoreChange);
          },
          onComplete: function (result) {
            state.drinksortResult = result;
            if (scoreBadgeEl && result) Core.setRollText(scoreBadgeEl, 'Skoor: ' + result.score + ' pt');
          },
          onContinue: function (result) {
            state.drinksortResult = result;
            state.step = 'capture';
            render(false);
          }
        });
        subGameInstance = AdModules.SortGame.mount(subSlot, drinksortOpts);
      } else if (subSlot && state.step === 'play' && state.gameType === 'connect' && AdModules.ConnectGame) {
        const connectOpts = Object.assign({}, opts.connectOptions || {}, {
          onScoreChange: function (detail) {
            if (scoreBadgeEl) Core.setRollText(scoreBadgeEl, 'Skoor: ' + detail.score + ' pt', { fast: true });
            Core.emit(container, 'scorechange', {
              module: 'game',
              gameType: 'connect',
              score: detail.score,
              delta: detail.delta || 0
            }, opts.onScoreChange);
          },
          onComplete: function (result) {
            state.connectResult = result;
            if (scoreBadgeEl && result) Core.setRollText(scoreBadgeEl, 'Skoor: ' + result.score + ' pt');
          },
          onContinue: function (result) {
            state.connectResult = result;
            state.step = 'capture';
            render(false);
          }
        });
        subGameInstance = AdModules.ConnectGame.mount(subSlot, connectOpts);
      } else if (subSlot && state.step === 'play' && state.gameType === 'drinkbar' && AdModules.DrinkBarGame) {
        const drinkbarOpts = Object.assign({}, opts.drinkbarOptions || {}, {
          onScoreChange: function (detail) {
            if (scoreBadgeEl) Core.setRollText(scoreBadgeEl, 'Skoor: ' + detail.score + ' pt', { fast: true });
            Core.emit(container, 'scorechange', {
              module: 'game',
              gameType: 'drinkbar',
              score: detail.score,
              delta: detail.delta || 0
            }, opts.onScoreChange);
          },
          onComplete: function (result) {
            state.drinkbarResult = result;
            if (scoreBadgeEl && result) Core.setRollText(scoreBadgeEl, 'Skoor: ' + result.score + ' pt');
          },
          onContinue: function (result) {
            state.drinkbarResult = result;
            state.step = 'capture';
            render(false);
          }
        });
        subGameInstance = AdModules.DrinkBarGame.mount(subSlot, drinkbarOpts);
      } else if (subSlot && state.step === 'play' && state.gameType === 'solitaire' && (AdModules.Solitaire || AdModules.SolitaireGame)) {
        const SolMod = AdModules.Solitaire || AdModules.SolitaireGame;
        const solitaireOpts = Object.assign({}, opts.solitaireOptions || {}, {
          onScoreChange: function (detail) {
            if (scoreBadgeEl) Core.setRollText(scoreBadgeEl, 'Skoor: ' + detail.score + ' pt', { fast: true });
            Core.emit(container, 'scorechange', {
              module: 'game',
              gameType: 'solitaire',
              score: detail.score,
              delta: detail.delta || 0
            }, opts.onScoreChange);
          },
          onComplete: function (result) {
            state.solitaireResult = result;
            if (scoreBadgeEl && result) Core.setRollText(scoreBadgeEl, 'Skoor: ' + result.score + ' pt');
          },
          onContinue: function (result) {
            state.solitaireResult = result;
            state.step = 'capture';
            render(false);
          }
        });
        subGameInstance = SolMod.mount(subSlot, solitaireOpts);
      } else if (subSlot && state.step === 'play' && state.gameType === 'bookquote' && AdModules.BookQuoteGame) {
        const bookquoteOpts = Object.assign({}, opts.bookquoteOptions || {}, {
          onScoreChange: function (detail) {
            if (scoreBadgeEl) Core.setRollText(scoreBadgeEl, 'Skoor: ' + detail.score + ' pt', { fast: true });
            Core.emit(container, 'scorechange', {
              module: 'game',
              gameType: 'bookquote',
              score: detail.score,
              delta: detail.delta || 0
            }, opts.onScoreChange);
          },
          onComplete: function (result) {
            state.bookquoteResult = result;
            if (scoreBadgeEl && result) Core.setRollText(scoreBadgeEl, 'Skoor: ' + result.score + ' pt');
          },
          onContinue: function (result) {
            state.bookquoteResult = result;
            state.step = 'capture';
            render(false);
          }
        });
        subGameInstance = AdModules.BookQuoteGame.mount(subSlot, bookquoteOpts);
      } else if (subSlot && state.step === 'play' && state.gameType === 'merge' && AdModules.MergeGame) {
        const mergeOpts = Object.assign({}, opts.mergeOptions || {}, {
          onScoreChange: function (detail) {
            if (scoreBadgeEl) Core.setRollText(scoreBadgeEl, 'Skoor: ' + detail.score + ' pt', { fast: true });
            Core.emit(container, 'scorechange', {
              module: 'game',
              gameType: 'merge',
              score: detail.score,
              delta: detail.delta || 0
            }, opts.onScoreChange);
          },
          onComplete: function (result) {
            state.mergeResult = result;
            if (scoreBadgeEl && result) Core.setRollText(scoreBadgeEl, 'Skoor: ' + result.score + ' pt');
          },
          onContinue: function (result) {
            state.mergeResult = result;
            state.step = 'capture';
            render(false);
          }
        });
        subGameInstance = AdModules.MergeGame.mount(subSlot, mergeOpts);
      } else if (subSlot && state.step === 'play' && state.gameType === 'tower' && AdModules.TowerGame) {
        const towerOpts = Object.assign({}, opts.towerOptions || {}, {
          onScoreChange: function (detail) {
            if (scoreBadgeEl) Core.setRollText(scoreBadgeEl, 'Skoor: ' + detail.score + ' pt', { fast: true });
            Core.emit(container, 'scorechange', {
              module: 'game',
              gameType: 'tower',
              score: detail.score,
              delta: detail.delta || 0
            }, opts.onScoreChange);
          },
          onComplete: function (result) {
            state.towerResult = result;
            if (scoreBadgeEl && result) Core.setRollText(scoreBadgeEl, 'Skoor: ' + result.score + ' pt');
          },
          onContinue: function (result) {
            state.towerResult = result;
            state.step = 'capture';
            render(false);
          }
        });
        subGameInstance = AdModules.TowerGame.mount(subSlot, towerOpts);
      } else if (subSlot && state.step === 'play' && state.gameType === 'word' && AdModules.WordGame) {
        const wordOpts = Object.assign({}, opts.wordOptions || {}, {
          onScoreChange: function (detail) {
            if (scoreBadgeEl) Core.setRollText(scoreBadgeEl, 'Skoor: ' + detail.score + ' pt', { fast: true });
            Core.emit(container, 'scorechange', {
              module: 'game',
              gameType: 'word',
              score: detail.score,
              delta: detail.delta || 0
            }, opts.onScoreChange);
          },
          onComplete: function (result) {
            state.wordResult = result;
            if (scoreBadgeEl && result) Core.setRollText(scoreBadgeEl, 'Skoor: ' + result.score + ' pt');
          },
          onContinue: function (result) {
            state.wordResult = result;
            state.step = 'capture';
            render(false);
          }
        });
        subGameInstance = AdModules.WordGame.mount(subSlot, wordOpts);
      } else if (subSlot && state.step === 'play' && state.gameType === 'block' && AdModules.BlockGame) {
        const blockOpts = Object.assign({}, opts.blockOptions || {}, {
          onScoreChange: function (detail) {
            if (scoreBadgeEl) Core.setRollText(scoreBadgeEl, 'Skoor: ' + detail.score + ' pt', { fast: true });
            Core.emit(container, 'scorechange', {
              module: 'game',
              gameType: 'block',
              score: detail.score,
              delta: detail.delta || 0
            }, opts.onScoreChange);
          },
          onComplete: function (result) {
            state.blockResult = result;
            if (scoreBadgeEl && result) Core.setRollText(scoreBadgeEl, 'Skoor: ' + result.score + ' pt');
          },
          onContinue: function (result) {
            state.blockResult = result;
            state.step = 'capture';
            render(false);
          }
        });
        subGameInstance = AdModules.BlockGame.mount(subSlot, blockOpts);
      } else if (subSlot && state.step === 'play' && state.gameType === 'bubble' && AdModules.BubbleGame) {
        const bubbleOpts = Object.assign({}, opts.bubbleOptions || {}, {
          onScoreChange: function (detail) {
            if (scoreBadgeEl) Core.setRollText(scoreBadgeEl, 'Skoor: ' + detail.score + ' pt', { fast: true });
            Core.emit(container, 'scorechange', {
              module: 'game',
              gameType: 'bubble',
              score: detail.score,
              delta: detail.delta || 0
            }, opts.onScoreChange);
          },
          onComplete: function (result) {
            state.bubbleResult = result;
            if (scoreBadgeEl && result) Core.setRollText(scoreBadgeEl, 'Skoor: ' + result.score + ' pt');
          },
          onContinue: function (result) {
            state.bubbleResult = result;
            state.step = 'capture';
            render(false);
          }
        });
        subGameInstance = AdModules.BubbleGame.mount(subSlot, bubbleOpts);
      } else if (subSlot && state.step === 'play' && state.gameType === 'match' && AdModules.MatchGame) {
        const matchOpts = Object.assign({}, opts.matchOptions || {}, {
          onScoreChange: function (detail) {
            if (scoreBadgeEl) Core.setRollText(scoreBadgeEl, 'Skoor: ' + detail.score + ' pt', { fast: true });
            Core.emit(container, 'scorechange', {
              module: 'game',
              gameType: 'match',
              score: detail.score,
              delta: detail.delta || 0
            }, opts.onScoreChange);
          },
          onComplete: function (result) {
            state.matchResult = result;
            if (scoreBadgeEl && result) Core.setRollText(scoreBadgeEl, 'Skoor: ' + result.score + ' pt');
          },
          onContinue: function (result) {
            state.matchResult = result;
            state.step = 'capture';
            render(false);
          }
        });
        subGameInstance = AdModules.MatchGame.mount(subSlot, matchOpts);
      } else if (subSlot && state.step === 'play' && state.gameType === 'parceltetris' && AdModules.ParcelTetris) {
        const parcelOpts = Object.assign({}, opts.parcelTetrisOptions || {}, {
          onScoreChange: function (detail) {
            if (scoreBadgeEl) Core.setRollText(scoreBadgeEl, 'Skoor: ' + detail.score + ' pt', { fast: true });
            Core.emit(container, 'scorechange', {
              module: 'game',
              gameType: 'parceltetris',
              score: detail.score,
              delta: detail.delta || 0
            }, opts.onScoreChange);
          },
          onComplete: function (result) {
            state.parceltetrisResult = result;
            if (scoreBadgeEl && result) Core.setRollText(scoreBadgeEl, 'Skoor: ' + result.score + ' pt');
          },
          onContinue: function (result) {
            state.parceltetrisResult = result;
            state.step = 'capture';
            render(false);
          }
        });
        subGameInstance = AdModules.ParcelTetris.mount(subSlot, parcelOpts);
      } else if (subSlot && state.step === 'play' && state.gameType === 'book-3d' && AdModules.Book3DGame) {
        const book3dOpts = Object.assign({}, opts.book3dOptions || {}, {
          onScoreChange: function (detail) {
            if (scoreBadgeEl) Core.setRollText(scoreBadgeEl, 'Skoor: ' + detail.score + ' pt', { fast: true });
            Core.emit(container, 'scorechange', {
              module: 'game',
              gameType: 'book-3d',
              score: detail.score,
              delta: detail.delta || 0
            }, opts.onScoreChange);
          },
          onComplete: function (result) {
            state.book3dResult = result;
            if (scoreBadgeEl && result) Core.setRollText(scoreBadgeEl, 'Skoor: ' + result.score + ' pt');
          },
          onContinue: function (result) {
            state.book3dResult = result;
            state.step = 'capture';
            render(false);
          }
        });
        subGameInstance = AdModules.Book3DGame.mount(subSlot, book3dOpts);
      }
      } catch (subErr) {
        if (window.console && typeof window.console.error === 'function') {
          window.console.error('[AdModules.Game] Alammängu käivitamise viga:', subErr);
        }
        if (subSlot) {
          subSlot.innerHTML =
            '<div style="padding:16px;text-align:center;color:#f8fafc;">' +
              '<p style="margin:0 0 10px;font-size:13px;">Mänguvaate laadimine ebaõnnestus selles seadmes.</p>' +
              '<button type="button" class="ad-mod-gm__primary" data-gm-to-capture>Jätka</button>' +
            '</div>';
        }
      }

      const toCaptureBtn = rootEl.querySelector('[data-gm-to-capture]');
      if (toCaptureBtn) {
        toCaptureBtn.addEventListener('click', function () {
          state.step = 'capture';
          render(false);
        });
      }

      const backPlayBtn = rootEl.querySelector('[data-gm-back-play]');
      if (backPlayBtn) {
        backPlayBtn.addEventListener('click', function () {
          state.step = 'play';
          if (state.gameType === 'quiz') {
            state.qIndex = 0;
          } else if (state.gameType === 'timing' && state.timingPhase === 'summary') {
            state.timingRound = 0;
            state.timingScore = 0;
            state.timingStreak = 0;
            state.timingBestStreak = 0;
            state.timingHits = 0;
            state.timingResults = [];
            state.timingPhase = 'running';
            state.timingLastFeedback = null;
          } else if (state.gameType === 'pump' && state.pumpPhase === 'summary') {
            state.pumpRound = 0;
            state.pumpScore = 0;
            state.pumpCharge = 0;
            state.pumpCurrentPts = 0;
            state.pumpBurstLimit = rollPumpBurstLimit(0);
            state.pumpPhase = 'ready';
            state.pumpBankedCount = 0;
            state.pumpBurstCount = 0;
            state.pumpBestRound = 0;
            state.pumpShieldAvailable = true;
            state.pumpShieldUsed = false;
            state.pumpLastBurstPts = 0;
            state.pumpNewRecord = false;
            state.pumpResults = [];
            state.pumpLastFeedback = null;
          }
          render(false);
        });
      }

      const form = rootEl.querySelector('[data-gm-form]');
      const errEl = rootEl.querySelector('[data-gm-err]');
      if (form) {
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          if (isSubmittingLead) return;

          // Honeypot spämmikaitse (inimene seda peidetud välja ei täida)
          const hpVal = form.website ? String(form.website.value || '').trim() : '';
          if (hpVal) {
            return;
          }

          const name = String(form.name.value || '').replace(/[\u0000-\u001F\u007F]/g, '').trim();
          const email = String(form.email.value || '').replace(/[\u0000-\u001F\u007F]/g, '').trim();
          const consent = Boolean(form.consent && form.consent.checked);
          const marketingConsent = Boolean(form.marketingConsent && form.marketingConsent.checked);

          if (name.length < 2 || name.length > 80) {
            if (errEl) {
              errEl.textContent = 'Sisesta nimi (2–80 tähemärki).';
              errEl.hidden = false;
            }
            return;
          }
          if (!Core.isValidEmail(email) || email.length > 120) {
            if (errEl) {
              errEl.textContent = 'Sisesta korrektne e-posti aadress.';
              errEl.hidden = false;
            }
            return;
          }
          if (!consent) {
            if (errEl) {
              errEl.textContent = 'Kampaanias osalemiseks märgi nõusoleku linnuke.';
              errEl.hidden = false;
            }
            return;
          }

          isSubmittingLead = true;
          const submitBtn = form.querySelector('[data-gm-submit]');
          if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Saadan…';
          }

          state.name = name;
          state.email = email;
          state.consent = consent;
          state.marketingConsent = marketingConsent;
          state.step = 'done';

          const lbRank = lbEnabled
            ? commitLeaderboardEntry(state.gameType, name, getCurrentUserScore())
            : null;

          const resultObj = buildResultPayload();
          if (lbRank !== null) {
            resultObj.leaderboardRank = lbRank;
          }

          const nowIso = new Date().toISOString();
          const gameEvent = {
            sessionId: sessionId,
            gameType: state.gameType,
            variant: state.variant,
            score: getCurrentUserScore(),
            result: resultObj,
            clientReported: true,
            verifiedByServer: false,
            timestamp: nowIso
          };

          const payload = {
            module: 'game',
            sessionId: sessionId,
            gameType: state.gameType,
            variant: state.variant,
            contact: {
              name: name,
              email: email
            },
            fields: {
              name: name,
              email: email
            },
            consent: consent,
            consents: {
              campaign: consent,
              marketing: marketingConsent
            },
            gameEvent: gameEvent,
            result: resultObj,
            formElapsedMs: captureOpenedAt ? Math.max(0, Date.now() - captureOpenedAt) : 0,
            timestamp: nowIso
          };

          // Väline andmetöötluse konks: onSubmit(payload) / onLeadSubmit(payload) + CustomEvent
          if (typeof opts.onSubmit === 'function') {
            try {
              opts.onSubmit(payload);
            } catch (err) {
              if (window.console && typeof window.console.error === 'function') {
                window.console.error('[AdModules.Game] onSubmit error:', err);
              }
            }
          }
          Core.emit(container, 'leadsubmit', payload, opts.onLeadSubmit);
          Core.emit(container, 'complete', payload, opts.onComplete);

          // Konfigureeritav API / webhook saatmine (eraldi skoori- ja kontaktisündmus, turvaline mock fallback)
          if (dataClient) {
            dataClient.submitScore(gameEvent);
            dataClient.submitLead(payload);
          }

          isSubmittingLead = false;
          render(false);
        });
      }

      rootEl.querySelectorAll('[data-lb-reset]').forEach(function (lbResetBtn) {
        lbResetBtn.addEventListener('click', function () {
          resetLeaderboard(state.gameType);
        });
      });

      const restartBtn = rootEl.querySelector('[data-gm-restart]');
      if (restartBtn) {
        restartBtn.addEventListener('click', function () {
          const prevType = state.gameType;
          const prevVar = state.variant;
          state = createInitialState(prevType, prevVar);
          render(false);
        });
      }
    }

    function setVariant(variant, animateEntrance) {
      const nextVar = (variant === 'squeeze' || variant === 'overlay' || variant === 'overlay16x9') ? variant : 'zero';
      if (nextVar === 'squeeze' || nextVar === 'overlay') {
        lastHalfVariant = nextVar;
      }
      const wasZero = state.variant === 'zero';
      state.variant = nextVar;
      render(typeof animateEntrance === 'boolean' ? animateEntrance : wasZero);
    }

    function setGameType(gameType) {
      const normalized = gameType === 'book3d' ? 'book-3d' : gameType;
      const valid = Boolean(getModuleGame(normalized)) || normalized === 'quiz' || normalized === 'wheel' || normalized === 'timing' || normalized === 'pump' || normalized === 'catch' || normalized === 'scratch' || normalized === 'twin' || normalized === 'checkers' || normalized === 'memory' || normalized === 'sudoku' || normalized === 'lockmaze' || normalized === 'drinksort' || normalized === 'connect' || normalized === 'drinkbar' || normalized === 'solitaire' || normalized === 'bookquote' || normalized === 'merge' || normalized === 'tower' || normalized === 'word' || normalized === 'block' || normalized === 'bubble' || normalized === 'match' || normalized === 'parceltetris' || normalized === 'book-3d';
      if (!valid) return;
      const wasZero = state.variant === 'zero';
      state.gameType = normalized;
      state.step = 'play';
      state.wheelSpinning = false;
      if (gameType === 'timing' && state.timingPhase === 'summary') {
        state.timingRound = 0;
        state.timingScore = 0;
        state.timingStreak = 0;
        state.timingBestStreak = 0;
        state.timingHits = 0;
        state.timingResults = [];
        state.timingPhase = 'running';
        state.timingLastFeedback = null;
      } else if (gameType === 'pump' && state.pumpPhase === 'summary') {
        state.pumpRound = 0;
        state.pumpScore = 0;
        state.pumpCharge = 0;
        state.pumpCurrentPts = 0;
        state.pumpBurstLimit = rollPumpBurstLimit(0);
        state.pumpPhase = 'ready';
        state.pumpBankedCount = 0;
        state.pumpBurstCount = 0;
        state.pumpBestRound = 0;
        state.pumpResults = [];
        state.pumpLastFeedback = null;
      }
      if (wasZero) {
        state.variant = 'squeeze';
      }
      render(wasZero);
    }

    function setStep(step) {
      if (step !== 'play' && step !== 'capture' && step !== 'done') return;
      const wasZero = state.variant === 'zero';
      state.step = step;
      if (wasZero) {
        state.variant = 'squeeze';
      }
      render(wasZero);
    }

    function setWheelWeights(nextWeights) {
      if (!Array.isArray(nextWeights) || nextWeights.length !== WHEEL_SEGMENTS.length) return;
      wheelWeights = nextWeights.map(function (w) {
        return Core.clamp(Math.round(Number(w) || 0), 0, 100);
      });
    }

    function setDailyLimitEnabled(enabled) {
      dailyLimitEnabled = Boolean(enabled);
      if (state.variant !== 'zero' && state.gameType === 'wheel' && state.step === 'play' && !state.wheelSpinning) {
        render(false);
      } else {
        emitState();
      }
    }

    function resetDailyLimit() {
      clearSpunTodayDemo();
      if (state.variant !== 'zero' && state.gameType === 'wheel' && state.step === 'play' && !state.wheelSpinning) {
        render(false);
      } else {
        emitState();
      }
    }

    function exit(onFinished) {
      const panel = rootEl.querySelector('[data-gm-panel]');
      if (panel && panel.classList.contains('is-exiting')) return;
      stopRuntime(true);
      state.variant = 'zero';

      // Mobiilis (≤ 768px) sõltub paneeli paigutus host-atribuudist — hoia see kuni sulgumisanimatsiooni lõpuni,
      // et Squeeze/Overlay paneel ei hüppaks keset is-exiting animatsiooni teise asendisse.
      const keepHostAttr = Boolean(panel && window.matchMedia && window.matchMedia('(max-width: 768px)').matches);
      if (!keepHostAttr) syncHostAttr('zero');

      if (!panel) {
        destroySubGame();
        rootEl.innerHTML = '';
        emitState();
        Core.emit(container, 'close', { module: 'game' }, opts.onClose);
        if (typeof onFinished === 'function') onFinished();
        return;
      }

      panel.style.pointerEvents = 'none';
      panel.classList.add('is-exiting');
      panel.style.animation = '';

      exitTimer = setTimeout(function () {
        exitTimer = null;
        if (destroyed) return;
        if (keepHostAttr) syncHostAttr('zero');
        destroySubGame();
        rootEl.innerHTML = '';
        emitState();
        Core.emit(container, 'close', { module: 'game' }, opts.onClose);
        if (typeof onFinished === 'function') onFinished();
      }, Core.EXIT_MS);
    }

    function reset() {
      stopRuntime();
      state = createInitialState(opts.gameType || 'quiz', 'zero');
      syncHostAttr('zero');
      rootEl.innerHTML = '';
      emitState();
    }

    function destroy() {
      destroyed = true;
      stopRuntime();
      if (stageEl) {
        stageEl.removeAttribute('data-ad-game-variant');
        stageEl.classList.remove('ad-mod-gm-host');
      }
      if (videoWrapEl) {
        videoWrapEl.classList.remove('ad-mod-gm-video');
      }
      if (rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
    }

    container.innerHTML = '';
    container.appendChild(rootEl);

    if (opts.variant && opts.variant !== 'zero') {
      state.variant = opts.variant;
      if (opts.step) state.step = opts.step;
      render(true);
    }

    return {
      setVariant: setVariant,
      setGameType: setGameType,
      setStep: setStep,
      setWheelWeights: setWheelWeights,
      getWheelWeights: function () { return wheelWeights.slice(); },
      setDailyLimitEnabled: setDailyLimitEnabled,
      resetDailyLimit: resetDailyLimit,
      getLeaderboard: getLeaderboard,
      resetLeaderboard: resetLeaderboard,
      getState: getStateSnapshot,
      exit: exit,
      reset: reset,
      destroy: destroy
    };
  }

  AdModules.Game = Object.freeze({
    GAME_TYPES: GAME_TYPES,
    VARIANTS: VARIANTS,
    WHEEL_SEGMENTS: WHEEL_SEGMENTS,
    TIMING_ROUNDS: TIMING_ROUNDS,
    PUMP_ROUNDS: PUMP_ROUNDS,
    getDefaultWheelWeights: getDefaultWheelWeights,
    _physics: Object.freeze({
      createWheelPhysicsState: createWheelPhysicsState,
      stepWheelPhysicsState: stepWheelPhysicsState,
      solvePeakOmegaForTargetSlice: solvePeakOmegaForTargetSlice,
      getWheelSliceIndexAtAngle: getWheelSliceIndexAtAngle
    }),
    mount: mount
  });
})(window);
