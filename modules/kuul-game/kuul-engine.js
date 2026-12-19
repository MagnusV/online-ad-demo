/* kuul-engine.js
 * Kolme kuuli tihvtilaua (Plinko) puhas mängumootor ilma DOM-ita.
 * Fikseeritud ajasamm 1/120 s, 11 rida tihvte, deterministlik mulberry32 juhuslikkus.
 */
(function (globalScope) {
  'use strict';

  var root = typeof window !== 'undefined' ? window : globalScope;
  var AdModules = root.AdModules || (root.AdModules = {});

  var MODULE_ID = 'kuul-game';
  var DT = 1 / 120;
  var ROWS = 11;
  var MAX_BALLS = 3;
  var MAX_STEPS = 720;

  var BOARD_WIDTH = 1.0;
  var BOARD_HEIGHT = 1.16;
  var DROP_Y = 0.065;
  var MIN_DROP_X = 0.26;
  var MAX_DROP_X = 0.74;
  var FIRST_ROW_Y = 0.17;
  var ROW_SPACING_Y = 0.070;
  var DIVIDER_TOP_Y = 0.945;
  var FLOOR_Y = 1.12;
  var DIVIDER_RADIUS = 0.0035;
  var GRAVITY = 2.5;
  var JITTER = 0.10;
  var INWARD = 0.3;

  var DEFAULT_BALL_RADIUS = 0.018;
  var DEFAULT_PEG_RADIUS = 0.010;
  var DEFAULT_RESTITUTION = 0.15;

  /* 9 lahtrit: keskel väikseimad (0), servades suurimad (9) */
  var SLOT_POINTS = Object.freeze([9, 6, 3, 0, 0, 0, 3, 6, 9]);

  var DEFAULT_PRIZES = Object.freeze([
    Object.freeze({
      min: 0,
      label: 'Osaleja auhind',
      prize: 'Soodustus −5%',
      code: 'KUUL5',
      note: 'Kehtib kõigile tavahinnaga toodetele.'
    }),
    Object.freeze({
      min: 3,
      label: 'Pronkstase',
      prize: 'Soodustus −10%',
      code: 'KUUL10',
      note: 'Tubli tulemus, kasuta koodi ostukorvis.'
    }),
    Object.freeze({
      min: 6,
      label: 'Hõbetase',
      prize: 'Soodustus −15%',
      code: 'KUUL15',
      note: 'Suurepärane tabamus äärelahtrisse.'
    }),
    Object.freeze({
      min: 9,
      label: 'Peaauhind',
      prize: 'Soodustus −25%',
      code: 'PEAAUHIND',
      note: 'Täistabamus kõige raskemasse servalahtrisse!'
    })
  ]);

  function clamp(val, min, max) {
    if (val < min) return min;
    if (val > max) return max;
    return val;
  }

  /* FNV-1a 32-bitine räsi tekstiliste või murdarvuliste seemnete teisendamiseks */
  function hashString(str) {
    var h = 0x811C9DC5;
    for (var i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  function toSeedUint32(seed) {
    if (typeof seed === 'number' && Number.isFinite(seed)) {
      if (Number.isInteger(seed) && seed >= 0 && seed <= 0xFFFFFFFF) {
        return seed >>> 0;
      }
      return hashString(String(seed));
    }
    if (typeof seed === 'string' && seed.length > 0) {
      return hashString(seed);
    }
    return (Date.now() >>> 0) || 1;
  }

  function normalizeSeed(seed) {
    if (seed !== undefined && seed !== null && seed !== '') {
      if (typeof seed === 'number' && Number.isFinite(seed)) {
        return seed;
      }
      if (typeof seed === 'string') {
        return seed;
      }
    }
    return (Date.now() >>> 0) || 1;
  }

  /* Deterministlik pseudojuhuarvude generaator mulberry32 */
  function mulberry32(seedUint32) {
    var a = seedUint32 >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function normalizePrizes(prizes) {
    if (!Array.isArray(prizes) || prizes.length === 0) {
      return DEFAULT_PRIZES;
    }
    var cleaned = [];
    for (var i = 0; i < prizes.length; i += 1) {
      var item = prizes[i];
      if (item && typeof item === 'object') {
        var minVal = Number(item.min);
        var codeStr = item.code !== undefined && item.code !== null && String(item.code).trim() !== ''
          ? String(item.code).trim()
          : 'KUUL5';
        cleaned.push(Object.freeze({
          min: Number.isFinite(minVal) ? minVal : 0,
          label: item.label ? String(item.label) : 'Auhind',
          prize: item.prize ? String(item.prize) : 'Sooduskood',
          code: codeStr,
          note: item.note !== undefined && item.note !== null ? String(item.note) : ''
        }));
      }
    }
    if (cleaned.length === 0) {
      return DEFAULT_PRIZES;
    }
    cleaned.sort(function (a, b) {
      return a.min - b.min;
    });
    return Object.freeze(cleaned);
  }

  /* Leiab kõrgeima taseme, mille min <= score; tagab alati kehtiva koodi */
  function resolvePrize(prizes, score) {
    var list = Array.isArray(prizes) && prizes.length > 0 ? prizes : DEFAULT_PRIZES;
    var numericScore = Number.isFinite(score) ? score : 0;
    var matched = list[0];
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].min <= numericScore) {
        matched = list[i];
      }
    }
    return matched;
  }

  /* Ehitab 11-realise sümmeetrilise tihvtilaua koos külgmiste suunajatega */
  function buildBoard(pegRadius) {
    var pegs = [];
    var pegsByRow = [];
    var slotCount = SLOT_POINTS.length;
    var idx = 0;

    for (var row = 0; row < ROWS; row += 1) {
      var y = FIRST_ROW_Y + row * ROW_SPACING_Y;
      var rowList = [];

      if (row % 2 === 0) {
        for (var col = 0; col < slotCount; col += 1) {
          var xEven;
          if (col === 0) {
            xEven = 0.062;
          } else if (col === slotCount - 1) {
            xEven = 0.938;
          } else {
            xEven = (col + 0.5) / slotCount;
          }
          var pegEven = Object.freeze({
            index: idx,
            x: xEven,
            y: y,
            r: pegRadius,
            row: row,
            isGuard: false
          });
          pegs.push(pegEven);
          rowList.push(pegEven);
          idx += 1;
        }
      } else {
        var leftGuard = Object.freeze({
          index: idx,
          x: 0.006,
          y: y,
          r: pegRadius,
          row: row,
          isGuard: true
        });
        pegs.push(leftGuard);
        rowList.push(leftGuard);
        idx += 1;

        for (var d = 1; d < slotCount; d += 1) {
          var pegOdd = Object.freeze({
            index: idx,
            x: d / slotCount,
            y: y,
            r: pegRadius,
            row: row,
            isGuard: false
          });
          pegs.push(pegOdd);
          rowList.push(pegOdd);
          idx += 1;
        }

        var rightGuard = Object.freeze({
          index: idx,
          x: 0.994,
          y: y,
          r: pegRadius,
          row: row,
          isGuard: true
        });
        pegs.push(rightGuard);
        rowList.push(rightGuard);
        idx += 1;
      }

      pegsByRow.push(Object.freeze(rowList));
    }

    var slots = [];
    for (var s = 0; s < slotCount; s += 1) {
      var x0 = s / slotCount;
      var x1 = (s + 1) / slotCount;
      slots.push(Object.freeze({
        index: s,
        x0: x0,
        x1: x1,
        centerX: (x0 + x1) * 0.5,
        points: SLOT_POINTS[s]
      }));
    }

    var dividers = [];
    for (var k = 1; k < slotCount; k += 1) {
      dividers.push(k / slotCount);
    }

    return Object.freeze({
      width: BOARD_WIDTH,
      height: BOARD_HEIGHT,
      dt: DT,
      rows: ROWS,
      dropY: DROP_Y,
      minDropX: MIN_DROP_X,
      maxDropX: MAX_DROP_X,
      firstRowY: FIRST_ROW_Y,
      rowSpacingY: ROW_SPACING_Y,
      dividerTopY: DIVIDER_TOP_Y,
      dividerRadius: DIVIDER_RADIUS,
      floorY: FLOOR_Y,
      pegs: Object.freeze(pegs),
      pegsByRow: Object.freeze(pegsByRow),
      slots: Object.freeze(slots),
      dividers: Object.freeze(dividers)
    });
  }

  function createGame(options) {
    var opts = options && typeof options === 'object' ? options : {};
    var seedValue = normalizeSeed(opts.seed);
    var seedUint32 = toSeedUint32(seedValue);
    var prizes = normalizePrizes(opts.prizes);

    var rawBallRadius = opts.ballRadius !== undefined ? Number(opts.ballRadius) : DEFAULT_BALL_RADIUS;
    var ballRadius = Number.isFinite(rawBallRadius)
      ? clamp(rawBallRadius, 0.010, 0.024)
      : DEFAULT_BALL_RADIUS;

    var rawPegRadius = opts.pegRadius !== undefined ? Number(opts.pegRadius) : DEFAULT_PEG_RADIUS;
    var pegRadius = Number.isFinite(rawPegRadius)
      ? clamp(rawPegRadius, 0.006, 0.014)
      : DEFAULT_PEG_RADIUS;

    var rawBounce = opts.restitution !== undefined
      ? Number(opts.restitution)
      : (opts.bounce !== undefined ? Number(opts.bounce) : DEFAULT_RESTITUTION);
    var restitution = Number.isFinite(rawBounce)
      ? clamp(rawBounce, 0.15, 0.88)
      : DEFAULT_RESTITUTION;

    var board = buildBoard(pegRadius);

    var config = Object.freeze({
      dt: DT,
      rows: ROWS,
      maxBalls: MAX_BALLS,
      ballRadius: ballRadius,
      pegRadius: pegRadius,
      restitution: restitution,
      gravity: GRAVITY
    });

    return {
      seed: seedValue,
      seedUint32: seedUint32,
      rng: mulberry32(seedUint32),
      prizes: prizes,
      config: config,
      board: board,
      ballsTotal: MAX_BALLS,
      ballsDropped: 0,
      ballsRemaining: MAX_BALLS,
      drops: [],
      score: 0,
      completed: false
    };
  }

  /* Arvutab ühe kuuli trajektoori fikseeritud ajasammuga 1/120 s */
  function simulateBall(game, startX) {
    var board = game.board;
    var cfg = game.config;
    var rng = game.rng;

    var rBall = cfg.ballRadius;
    var rPeg = cfg.pegRadius;
    var restitution = cfg.restitution;
    var minPegDist = rBall + rPeg;
    var minPegDistSq = minPegDist * minPegDist;
    var minDivDist = rBall + DIVIDER_RADIUS;
    var minDivDistSq = minDivDist * minDivDist;

    var x = startX;
    var aimX = startX;
    var y = DROP_Y;
    var vx = 0;
    var vy = 0;

    var frames = [
      { x: x, y: y, vx: 0, vy: 0, t: 0, hitPeg: -1 }
    ];

    var settledCount = 0;
    var lastRowY = FIRST_ROW_Y + (ROWS - 1) * ROW_SPACING_Y;
    var dividers = board.dividers;
    var pegsByRow = board.pegsByRow;

    for (var step = 1; step <= MAX_STEPS; step += 1) {
      var hitPeg = -1;

      vy += GRAVITY * DT;
      vx *= 0.975;

      if (vx > 1.35) vx = 1.35;
      if (vx < -1.35) vx = -1.35;
      if (vy > 2.0) vy = 2.0;
      if (vy < -0.95) vy = -0.95;

      x += vx * DT;
      y += vy * DT;

      /* Külgseinad suunavad õrnalt tagasi sissepoole */
      if (x < rBall) {
        x = rBall;
        if (vx < 0) {
          vx = -vx * (restitution * 0.65);
        }
      } else if (x > BOARD_WIDTH - rBall) {
        x = BOARD_WIDTH - rBall;
        if (vx > 0) {
          vx = -vx * (restitution * 0.65);
        }
      }

      /* Tihvtide põrked lähimate ridade piires */
      if (y >= FIRST_ROW_Y - minPegDist - 0.02 && y <= lastRowY + minPegDist + 0.02) {
        var approxRow = Math.round((y - FIRST_ROW_Y) / ROW_SPACING_Y);
        var rStart = approxRow - 1 < 0 ? 0 : approxRow - 1;
        var rEnd = approxRow + 1 >= ROWS ? ROWS - 1 : approxRow + 1;

        for (var r = rStart; r <= rEnd; r += 1) {
          var rowPegs = pegsByRow[r];
          for (var p = 0; p < rowPegs.length; p += 1) {
            var peg = rowPegs[p];
            var dx = x - peg.x;
            var dy = y - peg.y;
            var distSq = dx * dx + dy * dy;

            if (distSq < minPegDistSq) {
              var dist = Math.sqrt(distSq);
              var nx;
              var ny;
              if (dist > 1e-7) {
                nx = dx / dist;
                ny = dy / dist;
              } else {
                nx = (rng() < 0.5 ? -1 : 1) * 0.12;
                ny = -0.9928;
              }

              x = peg.x + nx * (minPegDist + 0.00015);
              y = peg.y + ny * (minPegDist + 0.00015);

              var vn = vx * nx + vy * ny;
              if (vn < 0) {
                vx -= (1 + restitution) * vn * nx;
                vy -= (1 + restitution) * vn * ny;

                var outVn = vx * nx + vy * ny;
                if (outVn < 0.03) {
                  vx += (0.03 - outVn) * nx;
                  vy += (0.03 - outVn) * ny;
                }

                /* Seemnest tulev väike juhuslik tõuge ja tihvtide suunamine keskele */
                var jitter = (rng() - 0.5) * JITTER;
                if (Math.abs(nx) < 0.03 && Math.abs(vx) < 0.05) {
                  jitter += (rng() < 0.5 ? -1 : 1) * (0.06 + rng() * 0.04);
                }
                var inwardBias = (aimX - x) * INWARD;

                vx += jitter + inwardBias;
                hitPeg = peg.index;
              }
            }
          }
        }
      }

      /* Auhinnalahtrite vaheseinad */
      if (y >= DIVIDER_TOP_Y - minDivDist) {
        for (var dIdx = 0; dIdx < dividers.length; dIdx += 1) {
          var divX = dividers[dIdx];
          if (y < DIVIDER_TOP_Y) {
            var cdx = x - divX;
            var cdy = y - DIVIDER_TOP_Y;
            var cDistSq = cdx * cdx + cdy * cdy;
            if (cDistSq < minDivDistSq) {
              var cDist = Math.sqrt(cDistSq);
              var cnx = cDist > 1e-7 ? cdx / cDist : (rng() < 0.5 ? -0.2 : 0.2);
              var cny = cDist > 1e-7 ? cdy / cDist : -0.98;
              x = divX + cnx * (minDivDist + 0.0001);
              y = DIVIDER_TOP_Y + cny * (minDivDist + 0.0001);
              var cvn = vx * cnx + vy * cny;
              if (cvn < 0) {
                vx -= (1 + restitution * 0.45) * cvn * cnx;
                vy -= (1 + restitution * 0.45) * cvn * cny;
                if (Math.abs(x - divX) < 0.005) {
                  vx += (rng() < 0.5 ? -1 : 1) * 0.09;
                }
              }
            }
          } else if (Math.abs(x - divX) < minDivDist) {
            if (x < divX) {
              x = divX - minDivDist;
              if (vx > 0) vx = -vx * 0.32;
            } else {
              x = divX + minDivDist;
              if (vx < 0) vx = -vx * 0.32;
            }
          }
        }
      }

      /* Uuesti külgseinte piirang pärast lahtri põrkeid */
      if (x < rBall) {
        x = rBall;
        if (vx < 0) vx = -vx * 0.32;
      } else if (x > BOARD_WIDTH - rBall) {
        x = BOARD_WIDTH - rBall;
        if (vx > 0) vx = -vx * 0.32;
      }

      /* Lahtri põhi ja kuuli rahunemine */
      var floorLimit = FLOOR_Y - rBall;
      if (y >= floorLimit) {
        y = floorLimit;
        if (vy > 0) {
          vy = -vy * 0.22;
        }
        vx *= 0.80;
        if (Math.abs(vy) < 0.025 && Math.abs(vx) < 0.025) {
          settledCount += 1;
        } else {
          settledCount = 0;
        }
      } else {
        settledCount = 0;
      }

      frames.push({
        x: x,
        y: y,
        vx: vx,
        vy: vy,
        t: step * DT,
        hitPeg: hitPeg
      });

      if (settledCount >= 8) {
        break;
      }
    }

    var slotCount = board.slots.length;
    var slotIndex = clamp(Math.floor(x * slotCount), 0, slotCount - 1);

    return {
      frames: frames,
      slotIndex: slotIndex,
      slot: board.slots[slotIndex]
    };
  }

  function drop(game, x) {
    if (!game || typeof game !== 'object') {
      throw new TypeError('Vigane mänguolek.');
    }
    if (game.completed || game.ballsDropped >= game.ballsTotal) {
      return null;
    }

    var numericX = Number(x);
    var startX = Number.isFinite(numericX)
      ? clamp(numericX, game.board.minDropX, game.board.maxDropX)
      : 0.5;

    var sim = simulateBall(game, startX);
    var prevScore = game.score;
    var points = sim.slot.points;
    var nextScore = points > prevScore ? points : prevScore;
    var delta = nextScore - prevScore;

    game.ballsDropped += 1;
    game.ballsRemaining = Math.max(0, game.ballsTotal - game.ballsDropped);
    game.score = nextScore;

    if (game.ballsDropped >= game.ballsTotal) {
      game.completed = true;
    }

    var record = {
      ballNumber: game.ballsDropped,
      startX: startX,
      frames: sim.frames,
      trajectory: sim.frames,
      slotIndex: sim.slotIndex,
      slot: sim.slot,
      points: points,
      delta: delta,
      score: game.score,
      ballsRemaining: game.ballsRemaining,
      completed: game.completed
    };

    game.drops.push(record);
    return record;
  }

  function outcome(game) {
    if (!game || typeof game !== 'object') {
      throw new TypeError('Vigane mänguolek.');
    }
    var matched = resolvePrize(game.prizes, game.score);
    return {
      module: MODULE_ID,
      score: game.score,
      label: matched.label,
      prize: matched.prize,
      code: matched.code,
      rewardCode: matched.code,
      note: matched.note,
      seed: game.seed,
      completed: Boolean(game.completed)
    };
  }

  function forceWin(game) {
    if (!game || typeof game !== 'object') {
      throw new TypeError('Vigane mänguolek.');
    }
    var topMin = 9;
    for (var i = 0; i < game.prizes.length; i += 1) {
      if (game.prizes[i].min > topMin) {
        topMin = game.prizes[i].min;
      }
    }
    if (game.score < topMin) {
      game.score = topMin;
    }
    game.ballsRemaining = 0;
    game.completed = true;
    return outcome(game);
  }

  AdModules.KuulEngine = Object.freeze({
    MODULE_ID: MODULE_ID,
    DT: DT,
    ROWS: ROWS,
    MAX_BALLS: MAX_BALLS,
    SLOT_POINTS: SLOT_POINTS,
    DEFAULT_PRIZES: DEFAULT_PRIZES,
    mulberry32: mulberry32,
    normalizeSeed: normalizeSeed,
    normalizePrizes: normalizePrizes,
    resolvePrize: resolvePrize,
    createGame: createGame,
    drop: drop,
    outcome: outcome,
    forceWin: forceWin
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
