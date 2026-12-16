/**
 * AdModules.GrowEngine: mängu "Kasva, aga ära plahvata" puhas loogika (ei puutu DOM-i).
 * 8 palli, suurus 0..100, fikseeritud samm 1/120 s.
 * Liides: createGame(seed), step(state, input, dt), calcScore(state).
 */
(function (root) {
  'use strict';

  const AdModules = (root.AdModules = root.AdModules || {});

  const BALL_COUNT = 8;
  const DT = 1 / 120;
  const MIN_SIZE = 15;
  const MAX_SIZE = 100;
  const MIN_LIMIT = 45;
  const STRONG_MIN_LIMIT = 85;
  const WARN_TENSION = 0.70;
  const DANGER_TENSION = 0.88;
  const EXACT_TENSION = 0.90;
  const MAX_SPECIALS = 2;
  const MAX_MULT = 3;
  const BURST_PENALTY_RATE = 0.10;
  const TOP_DUR_START = 0.26;
  const TOP_DUR_END = 0.12;
  const TOP_ACCEL = 0.55;
  const TOP_NORM = Math.log(1 + TOP_ACCEL) / TOP_ACCEL;
  const EPS = 1e-9;

  function hashSeed(seed) {
    if (seed == null) {
      return ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1;
    }
    if (typeof seed === 'number' && Number.isFinite(seed)) {
      return (Math.floor(seed) >>> 0) || 1;
    }
    const str = String(seed);
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h || 1;
  }

  function nextRand(holder) {
    holder.rng = (holder.rng + 0x6D2B79F5) >>> 0;
    let t = Math.imul(holder.rng ^ (holder.rng >>> 15), 1 | holder.rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function generateBalls(holder) {
    const balls = [];
    let specials = 0;

    for (let i = 0; i < BALL_COUNT; i += 1) {
      let kind = 'normal';
      // Alates 3. pallist (indeks 2) võib tulla kuni 2 eripalli: "kuld" või "tugev"
      if (i >= 2 && specials < MAX_SPECIALS) {
        const roll = nextRand(holder);
        if (roll < 0.38) {
          kind = nextRand(holder) < 0.5 ? 'kuld' : 'tugev';
          specials += 1;
        }
      }

      const limit = kind === 'tugev'
        ? STRONG_MIN_LIMIT + nextRand(holder) * (MAX_SIZE - STRONG_MIN_LIMIT)
        : MIN_LIMIT + nextRand(holder) * (MAX_SIZE - MIN_LIMIT);

      // Kiirus tõuseb iga palliga; "kuld" kasvab kiiremini
      const baseRate = 24 + i * 3.2;
      const rate = kind === 'kuld' ? baseRate * 1.35 : baseRate;
      const baseTopDur = TOP_DUR_START - (i / (BALL_COUNT - 1)) * (TOP_DUR_START - TOP_DUR_END);
      const topDur = kind === 'kuld' ? baseTopDur / 1.2 : baseTopDur;

      balls.push({
        index: i,
        kind: kind,
        limit: limit,
        rate: rate,
        topDur: topDur
      });
    }
    return balls;
  }

  function createGame(seed) {
    const s = hashSeed(seed);
    const holder = { rng: s };
    const balls = generateBalls(holder);
    return {
      seed: s,
      rng: holder.rng,
      balls: balls,
      ballIndex: 0,
      size: 0,
      tension: 0,
      holding: false,
      needRelease: false,
      time: 0,
      ticks: 0,
      acc: 0,
      score: 0,
      streak: 0,
      bestStreak: 0,
      mult: 1,
      banked: 0,
      popped: 0,
      exact: 0,
      results: [],
      over: false
    };
  }

  function currentBall(state) {
    return state.balls[state.ballIndex] || null;
  }

  function ballGrowthRate(ball, tension) {
    const topAvgRate = (0.1 / ball.topDur) * ball.limit;
    const rateAt90 = topAvgRate * TOP_NORM;
    if (tension <= 0.78) return ball.rate;
    if (tension < 0.90) {
      const u = (tension - 0.78) / 0.12;
      const s = u * u * (3 - 2 * u);
      return ball.rate + (rateAt90 - ball.rate) * s;
    }
    const v = Math.min(1, (tension - 0.90) / 0.10);
    return rateAt90 * (1 + TOP_ACCEL * v);
  }

  function calcBallPoints(size, tension, kind, mult) {
    const base = Math.round((size * size) / 20);
    const exactMult = tension > EXACT_TENSION ? 2 : 1;
    const kindMult = kind === 'kuld' ? 3 : 1;
    return Math.round(base * exactMult * kindMult * mult);
  }

  function advanceBall(state, events) {
    state.ballIndex += 1;
    state.size = 0;
    state.tension = 0;
    state.holding = false;
    if (state.ballIndex >= state.balls.length) {
      state.over = true;
      events.push({
        type: 'over',
        score: state.score
      });
    }
  }

  function stepOneTick(state, input, events) {
    if (state.over) return;

    state.ticks += 1;
    state.time = state.ticks * DT;

    const ball = currentBall(state);
    if (!ball) {
      state.over = true;
      return;
    }

    const hold = Boolean(input && input.hold);
    const cancel = Boolean(input && input.cancel);

    if (cancel) {
      // pointercancel ei pane palli kirja ega lõhu seda
      state.holding = false;
      state.needRelease = false;
      return;
    }

    if (state.needRelease) {
      if (!hold) state.needRelease = false;
      return;
    }

    if (hold) {
      state.holding = true;
      const curRate = ballGrowthRate(ball, state.size / ball.limit);
      state.size = Math.min(MAX_SIZE, state.size + curRate * DT);
      state.tension = state.size / ball.limit;

      if (state.size >= ball.limit - EPS) {
        const penalty = Math.round(state.score * BURST_PENALTY_RATE);
        state.score = Math.max(0, state.score - penalty);
        state.popped += 1;
        state.streak = 0;
        state.mult = 1;
        state.needRelease = true;
        const rec = {
          index: ball.index,
          kind: ball.kind,
          size: ball.limit,
          limit: ball.limit,
          tension: 1,
          points: -penalty,
          exact: false,
          burst: true,
          mult: 1
        };
        state.results.push(rec);
        events.push({
          type: 'burst',
          index: ball.index,
          kind: ball.kind,
          size: ball.limit,
          limit: ball.limit,
          points: -penalty
        });
        advanceBall(state, events);
      }
      return;
    }

    // Lahti lastud
    if (state.holding) {
      state.holding = false;
      if (state.size < MIN_SIZE) {
        // Alla 15 ei lähe arvesse, pall jätkab samast kohast
        events.push({
          type: 'tooSmall',
          index: ball.index,
          kind: ball.kind,
          size: state.size,
          points: 0
        });
        return;
      }

      const tension = state.size / ball.limit;
      const exact = tension > EXACT_TENSION;
      const usedMult = Math.min(MAX_MULT, 1 + state.streak * 0.5);
      const pts = calcBallPoints(state.size, tension, ball.kind, usedMult);

      state.score += pts;
      state.banked += 1;
      if (exact) state.exact += 1;
      state.streak += 1;
      if (state.streak > state.bestStreak) state.bestStreak = state.streak;
      state.mult = Math.min(MAX_MULT, 1 + state.streak * 0.5);

      const rec = {
        index: ball.index,
        kind: ball.kind,
        size: state.size,
        limit: ball.limit,
        tension: tension,
        points: pts,
        exact: exact,
        burst: false,
        mult: usedMult
      };
      state.results.push(rec);
      events.push({
        type: 'bank',
        index: ball.index,
        kind: ball.kind,
        size: state.size,
        limit: ball.limit,
        tension: tension,
        points: pts,
        exact: exact,
        mult: usedMult
      });
      advanceBall(state, events);
    }
  }

  function step(state, input, dt) {
    const events = [];
    if (!state || state.over) return events;
    const rawDt = Number(dt);
    if (!Number.isFinite(rawDt) || rawDt <= 0) return events;

    state.acc += rawDt;
    while (state.acc + EPS >= DT && !state.over) {
      state.acc -= DT;
      if (state.acc < EPS) state.acc = 0;
      stepOneTick(state, input, events);
    }
    return events;
  }

  function calcScore(state) {
    return state ? Math.max(0, Math.round(state.score)) : 0;
  }

  AdModules.GrowEngine = Object.freeze({
    BALL_COUNT: BALL_COUNT,
    DT: DT,
    MIN_SIZE: MIN_SIZE,
    MAX_SIZE: MAX_SIZE,
    MIN_LIMIT: MIN_LIMIT,
    STRONG_MIN_LIMIT: STRONG_MIN_LIMIT,
    WARN_TENSION: WARN_TENSION,
    DANGER_TENSION: DANGER_TENSION,
    EXACT_TENSION: EXACT_TENSION,
    MAX_SPECIALS: MAX_SPECIALS,
    MAX_MULT: MAX_MULT,
    createGame: createGame,
    step: step,
    calcScore: calcScore
  });
})(typeof window !== 'undefined' ? window : globalThis);
