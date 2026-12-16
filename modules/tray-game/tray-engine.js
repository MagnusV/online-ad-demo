/**
 * AdModules.TrayEngine: mängu "Püüa" puhas loogika (ei puutu DOM-i).
 * Väljak 10 ühikut lai, kõrgus 9..18 ühikut. Fikseeritud samm 1/120 s.
 * Liides: createGame(seed, height), step(state, input, dt), calcScore(state).
 */
(function (root) {
  'use strict';

  const AdModules = (root.AdModules = root.AdModules || {});

  const WIDTH = 10;
  const MIN_HEIGHT = 9;
  const MAX_HEIGHT = 18;
  const DEFAULT_HEIGHT = 14;
  const DT = 1 / 120;
  const DURATION = 60;

  const TRAY_W = 2.0;
  const ITEM_W = 0.96;
  const ITEM_H = 0.72;
  const MAX_SPEED = 11.5;
  const MAX_LIVES = 3;
  const DELIVER_MIN = 5;
  const COUNTER_W = 1.35;
  const DELIVER_HOLD = 0.14;

  const SPRING_K = 185;
  const SPRING_C = 14.5;
  const ICE_DURATION = 6;
  const ICE_FACTOR = 0.55;
  const MAGNET_DURATION = 5;
  const MAGNET_PULL = 4.4;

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

  function nextRand(state) {
    state.rng = (state.rng + 0x6D2B79F5) >>> 0;
    let t = Math.imul(state.rng ^ (state.rng >>> 15), 1 | state.rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function clampHeight(h) {
    const n = Number(h);
    if (!Number.isFinite(n)) return DEFAULT_HEIGHT;
    return clamp(n, MIN_HEIGHT, MAX_HEIGHT);
  }

  function difficultyAt(time) {
    const p = clamp(time / DURATION, 0, 1);
    return {
      p: p,
      vy: 3.1 + p * 2.5,
      interval: 1.02 - p * 0.50,
      wrongChance: 0.10 + p * 0.25
    };
  }

  function topSurface(state) {
    const n = state.stack.length;
    if (n === 0) {
      return {
        y: state.trayY,
        x: state.trayX,
        halfW: state.trayW * 0.5
      };
    }
    return {
      y: state.trayY - n * ITEM_H,
      x: state.stack[n - 1].x,
      halfW: ITEM_W * 0.5
    };
  }

  function createGame(seed, height) {
    const s = hashSeed(seed);
    const h = clampHeight(height);
    const trayY = h - 0.9;
    return {
      seed: s,
      rng: s,
      width: WIDTH,
      height: h,
      trayY: trayY,
      trayW: TRAY_W,
      trayX: WIDTH * 0.5,
      trayVx: 0,
      trayTilt: 0,
      itemW: ITEM_W,
      itemH: ITEM_H,
      time: 0,
      duration: DURATION,
      acc: 0,
      ticks: 0,
      lives: MAX_LIVES,
      maxLives: MAX_LIVES,
      score: 0,
      caught: 0,
      delivered: 0,
      streak: 0,
      mult: 1,
      bestCombo: 0,
      bestStack: 0,
      iceTimer: 0,
      magnetTimer: 0,
      items: [],
      stack: [],
      counter: null,
      nextId: 1,
      spawnTimer: 0.35,
      lastGoodX: WIDTH * 0.5,
      lastGoodLandTime: 0,
      over: false,
      overReason: ''
    };
  }

  function isGoodKind(kind) {
    return kind === 'mark' || kind === 'gold' || kind === 'ice' || kind === 'magnet';
  }

  function pickKind(state, diff) {
    const r = nextRand(state);
    if (r < diff.wrongChance) return 'wrong';
    const r2 = nextRand(state);
    if (r2 < 0.09) return 'gold';
    if (r2 < 0.145 && state.iceTimer <= 0) return 'ice';
    if (r2 < 0.20 && state.magnetTimer <= 0) return 'magnet';
    return 'mark';
  }

  function hasConflict(state, x, kind, landTime) {
    const minDx = kind === 'wrong' ? 1.85 : 1.65;
    const minDt = 0.5;
    for (let i = 0; i < state.items.length; i += 1) {
      const it = state.items[i];
      const remY = Math.max(0, state.trayY - (it.y + ITEM_H * 0.5));
      const itLand = state.time + remY / Math.max(0.5, it.vy);
      if (Math.abs(itLand - landTime) > minDt) continue;
      if (kind === 'wrong' && isGoodKind(it.kind)) {
        if (Math.abs(it.x - x) < minDx) return true;
      } else if (isGoodKind(kind) && it.kind === 'wrong') {
        if (Math.abs(it.x - x) < minDx) return true;
      } else if (Math.abs(it.x - x) < ITEM_W * 1.15 && Math.abs(itLand - landTime) < 0.22) {
        return true;
      }
    }
    return false;
  }

  function spawnItem(state) {
    const diff = difficultyAt(state.time);
    let kind = pickKind(state, diff);
    let vy = diff.vy * (0.94 + nextRand(state) * 0.12);
    const spawnY = -ITEM_H * 0.5;
    const minX = TRAY_W * 0.5;
    const maxX = WIDTH - TRAY_W * 0.5;

    const fallDist = Math.max(1, state.trayY - (spawnY + ITEM_H * 0.5));
    if (isGoodKind(kind) && state.lastGoodLandTime > state.time) {
      const minLand = state.lastGoodLandTime + 0.15;
      const maxVy = fallDist / Math.max(0.2, minLand - state.time);
      if (vy > maxVy) vy = Math.max(1.5, maxVy);
    }
    const fallTime = fallDist / vy;
    const landTime = state.time + fallTime;

    let x = minX + nextRand(state) * (maxX - minX);

    if (isGoodKind(kind)) {
      const dtAvail = Math.max(0, landTime - state.lastGoodLandTime);
      const maxReach = dtAvail * MAX_SPEED * 0.78;
      const lo = clamp(state.lastGoodX - maxReach, minX, maxX);
      const hi = clamp(state.lastGoodX + maxReach, minX, maxX);

      let chosen = -1;
      for (let tries = 0; tries < 12; tries += 1) {
        const cand = lo + nextRand(state) * (hi - lo);
        if (!hasConflict(state, cand, kind, landTime)) {
          chosen = cand;
          break;
        }
      }
      if (chosen < 0) {
        chosen = clamp(x, lo, hi);
      }
      x = chosen;
      state.lastGoodX = x;
      state.lastGoodLandTime = landTime;
    } else {
      let chosen = -1;
      for (let tries = 0; tries < 14; tries += 1) {
        const cand = minX + nextRand(state) * (maxX - minX);
        if (!hasConflict(state, cand, 'wrong', landTime)) {
          chosen = cand;
          break;
        }
      }
      if (chosen < 0) {
        // Ei mahu turvaliselt ilma head varjamata: jäta vale seekord vahele
        return;
      }
      x = chosen;
    }

    state.items.push({
      id: state.nextId++,
      kind: kind,
      x: x,
      y: spawnY,
      vy: vy,
      w: ITEM_W,
      h: ITEM_H,
      rot: (nextRand(state) - 0.5) * 0.16
    });
  }

  function updateTray(state, input) {
    const minX = state.trayW * 0.5;
    const maxX = WIDTH - state.trayW * 0.5;
    const prevX = state.trayX;
    let nextX = prevX;

    if (input && typeof input === 'object') {
      if (typeof input.x === 'number' && Number.isFinite(input.x)) {
        const target = clamp(input.x, minX, maxX);
        const maxStep = MAX_SPEED * DT;
        const delta = target - prevX;
        if (Math.abs(delta) <= maxStep) {
          nextX = target;
        } else {
          nextX = prevX + (delta > 0 ? maxStep : -maxStep);
        }
      } else if (typeof input.dir === 'number' && Number.isFinite(input.dir)) {
        const dir = input.dir > 0 ? 1 : (input.dir < 0 ? -1 : 0);
        nextX = clamp(prevX + dir * MAX_SPEED * DT, minX, maxX);
      }
    }

    state.trayX = nextX;
    state.trayVx = (nextX - prevX) / DT;
    const targetTilt = clamp(state.trayVx / MAX_SPEED, -1, 1) * 0.12;
    state.trayTilt += (targetTilt - state.trayTilt) * Math.min(1, DT * 16);
  }

  function updateStack(state, events) {
    const stack = state.stack;
    if (stack.length === 0) return;

    let cutIdx = -1;

    for (let i = 0; i < stack.length; i += 1) {
      const s = stack[i];
      const baseX = i === 0 ? state.trayX : stack[i - 1].x;
      const baseVx = i === 0 ? state.trayVx : stack[i - 1].vx;
      const restX = baseX + s.offset;
      const ax = SPRING_K * (restX - s.x) + SPRING_C * (baseVx - s.vx);
      s.vx += ax * DT;
      s.x += s.vx * DT;

      const rel = s.x - baseX;
      s.angle = clamp(rel / ITEM_W, -0.7, 0.7) * 0.42;

      if (cutIdx < 0) {
        if (i === 0) {
          const dynLag = Math.abs(s.x - restX);
          const offTray = Math.abs(rel) > state.trayW * 0.5 + 0.08;
          if (dynLag > ITEM_W * 0.5 || offTray) {
            cutIdx = 0;
          }
        } else if (Math.abs(rel) > ITEM_W * 0.5) {
          cutIdx = i;
        }
      }
    }

    if (cutIdx >= 0) {
      for (let i = cutIdx; i < stack.length; i += 1) {
        const s = stack[i];
        state.score = Math.max(0, state.score - 5);
        events.push({
          type: 'drop',
          x: s.x,
          y: state.trayY - (i + 0.5) * ITEM_H,
          kind: s.kind,
          points: -5
        });
      }
      stack.length = cutIdx;
      if (stack.length < DELIVER_MIN) {
        state.counter = null;
      }
    }
  }

  function updateCounter(state, events) {
    if (state.stack.length < DELIVER_MIN) {
      state.counter = null;
      return;
    }

    if (!state.counter) {
      const side = nextRand(state) < 0.5 ? 'left' : 'right';
      state.counter = {
        side: side,
        width: COUNTER_W,
        progress: 0
      };
    }

    const c = state.counter;
    const minX = state.trayW * 0.5;
    const maxX = WIDTH - state.trayW * 0.5;
    const atCounter = c.side === 'left'
      ? state.trayX <= minX + 0.45
      : state.trayX >= maxX - 0.45;

    if (atCounter) {
      c.progress = Math.min(1, c.progress + DT / DELIVER_HOLD);
      if (c.progress >= 1 - EPS) {
        const n = state.stack.length;
        const bonus = n * n * 2;
        state.score += bonus;
        state.delivered += n;
        const cx = c.side === 'left' ? c.width * 0.5 : WIDTH - c.width * 0.5;
        state.stack.length = 0;
        state.counter = null;
        events.push({
          type: 'deliver',
          x: cx,
          y: state.trayY,
          kind: 'stack',
          points: bonus
        });
      }
    } else if (c.progress > 0) {
      c.progress = Math.max(0, c.progress - DT * 3);
    }
  }

  function updateItems(state, events) {
    const speedMul = state.iceTimer > 0 ? ICE_FACTOR : 1;
    const surf = topSurface(state);
    const keep = [];

    for (let i = 0; i < state.items.length; i += 1) {
      const it = state.items[i];
      const prevBottom = it.y + it.h * 0.5;

      // Magnet tõmbab häid asju (mark, gold) kandiku poole
      if (state.magnetTimer > 0 && (it.kind === 'mark' || it.kind === 'gold')) {
        if (it.y > 0 && prevBottom < surf.y) {
          const dx = surf.x - it.x;
          const pull = Math.min(Math.abs(dx), MAGNET_PULL * DT);
          it.x = clamp(it.x + (dx >= 0 ? pull : -pull), ITEM_W * 0.5, WIDTH - ITEM_W * 0.5);
        }
      }

      it.y += it.vy * speedMul * DT;
      const currBottom = it.y + it.h * 0.5;

      // Kontrolli püüdmist virna (või tühja kandiku) ülemisel pinnal
      const curSurf = topSurface(state);
      const reachedSurface = prevBottom <= curSurf.y + 0.12 && currBottom >= curSurf.y;
      if (reachedSurface && Math.abs(it.x - curSurf.x) <= curSurf.halfW) {
        if (it.kind === 'wrong') {
          state.lives = Math.max(0, state.lives - 1);
          state.streak = 0;
          state.mult = 1;
          if (state.stack.length > 0) {
            state.stack.pop();
            if (state.stack.length < DELIVER_MIN) state.counter = null;
          }
          events.push({
            type: 'wrong',
            x: it.x,
            y: curSurf.y,
            kind: 'wrong',
            points: 0
          });
          if (state.lives <= 0) {
            state.over = true;
            state.overReason = 'lives';
            events.push({
              type: 'over',
              x: state.trayX,
              y: state.trayY,
              kind: 'lives',
              points: 0
            });
          }
        } else if (it.kind === 'ice') {
          state.iceTimer = ICE_DURATION;
          events.push({
            type: 'power',
            x: it.x,
            y: curSurf.y,
            kind: 'ice',
            points: 0
          });
        } else if (it.kind === 'magnet') {
          state.magnetTimer = MAGNET_DURATION;
          events.push({
            type: 'power',
            x: it.x,
            y: curSurf.y,
            kind: 'magnet',
            points: 0
          });
        } else {
          // 'mark' või 'gold'
          const basePts = it.kind === 'gold' ? 50 : 10;
          state.streak += 1;
          const prevMult = state.mult;
          state.mult = Math.min(4, 1 + Math.floor(state.streak / 10));
          if (state.streak > state.bestCombo) state.bestCombo = state.streak;

          const pts = basePts * state.mult;
          state.score += pts;
          state.caught += 1;

          const offset = it.x - curSurf.x;
          state.stack.push({
            kind: it.kind,
            offset: offset,
            x: it.x,
            vx: state.stack.length === 0 ? state.trayVx : state.stack[state.stack.length - 1].vx,
            angle: 0
          });
          if (state.stack.length > state.bestStack) {
            state.bestStack = state.stack.length;
          }

          events.push({
            type: 'catch',
            x: it.x,
            y: curSurf.y,
            kind: it.kind,
            points: pts
          });
          if (state.mult > prevMult) {
            events.push({
              type: 'combo',
              x: it.x,
              y: curSurf.y,
              kind: it.kind,
              points: state.mult
            });
          }
        }
        continue;
      }

      // Põrandani jõudmine
      if (currBottom >= state.height) {
        if (it.kind === 'mark' || it.kind === 'gold') {
          state.streak = 0;
          state.mult = 1;
          events.push({
            type: 'miss',
            x: it.x,
            y: state.height,
            kind: it.kind,
            points: 0
          });
        }
        continue;
      }

      keep.push(it);
    }

    state.items = keep;
  }

  function stepOneTick(state, input, events) {
    if (state.over) return;

    state.ticks += 1;
    state.time = state.ticks * DT;

    if (state.iceTimer > 0) state.iceTimer = Math.max(0, state.iceTimer - DT);
    if (state.magnetTimer > 0) state.magnetTimer = Math.max(0, state.magnetTimer - DT);

    updateTray(state, input);
    updateStack(state, events);
    updateCounter(state, events);

    state.spawnTimer -= DT;
    if (state.spawnTimer <= EPS) {
      spawnItem(state);
      const diff = difficultyAt(state.time);
      state.spawnTimer += diff.interval * (0.88 + nextRand(state) * 0.24);
    }

    updateItems(state, events);

    if (!state.over && state.time >= state.duration - EPS) {
      state.time = state.duration;
      state.over = true;
      state.overReason = 'time';
      events.push({
        type: 'over',
        x: state.trayX,
        y: state.trayY,
        kind: 'time',
        points: 0
      });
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

  AdModules.TrayEngine = Object.freeze({
    WIDTH: WIDTH,
    MIN_HEIGHT: MIN_HEIGHT,
    MAX_HEIGHT: MAX_HEIGHT,
    DEFAULT_HEIGHT: DEFAULT_HEIGHT,
    DT: DT,
    DURATION: DURATION,
    TRAY_W: TRAY_W,
    ITEM_W: ITEM_W,
    ITEM_H: ITEM_H,
    MAX_SPEED: MAX_SPEED,
    MAX_LIVES: MAX_LIVES,
    DELIVER_MIN: DELIVER_MIN,
    COUNTER_W: COUNTER_W,
    createGame: createGame,
    step: step,
    calcScore: calcScore
  });
})(typeof window !== 'undefined' ? window : globalThis);
