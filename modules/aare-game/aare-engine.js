(function (root) {
  'use strict';

  var host = root || {};
  host.AdModules = host.AdModules || {};

  var MODULE_ID = 'aare-game';
  var ROWS = 6;
  var COLS = 8;
  var TOTAL_TREASURES = 3;
  var TOTAL_TRAPS = 6;
  var MAX_LIVES = 3;

  var CELL_TYPES = Object.freeze({
    EMPTY: 'empty',
    TREASURE: 'treasure',
    TRAP: 'trap'
  });

  /* Vaikimisi auhinnatasemed leitud aarete arvu (0..3) järgi */
  var DEFAULT_PRIZES = Object.freeze([
    Object.freeze({
      min: 0,
      label: 'Algaja aardekütt',
      prize: 'Soodustus −5% kogu valikult',
      code: 'AARE5',
      note: 'Julge algus! Kasuta sooduskoodi ostukorvis.'
    }),
    Object.freeze({
      min: 1,
      label: 'Tähelepanelik otsija',
      prize: 'Soodustus −10% kogu valikult',
      code: 'AARE10',
      note: 'Esimene aare leitud! Kood kehtib ostukorvis.'
    }),
    Object.freeze({
      min: 2,
      label: 'Osav aardekütt',
      prize: 'Soodustus −15% kogu valikult',
      code: 'AARE15',
      note: 'Kaks aaret käes! Suurepärane tulemus.'
    }),
    Object.freeze({
      min: 3,
      label: 'Meisterlik aardekütt',
      prize: 'Peaauhind: −25% ja tasuta tarne',
      code: 'PEAAUHIND',
      note: 'Kõik kolm aaret leitud! Peaauhind on sinu.'
    })
  ]);

  var autoSeedCounter = 0;

  /* Deterministlik pseudojuhuarvude generaator mulberry32 */
  function mulberry32(seed) {
    var state = seed >>> 0;
    return function () {
      state = (state + 0x6D2B79F5) | 0;
      var t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Teisendab mis tahes seemne 32-bitiseks märgita täisarvuks */
  function hashSeed(seed) {
    if (typeof seed === 'number' && Number.isFinite(seed) && Math.floor(seed) === seed) {
      return seed >>> 0;
    }
    var text = String(seed);
    var h = 2166136261 >>> 0;
    for (var i = 0; i < text.length; i += 1) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  /* Leiab vaikimisi taseme, mis vastab antud alampiirile */
  function findDefaultTier(score) {
    var safeScore = typeof score === 'number' && Number.isFinite(score) ? score : 0;
    var best = DEFAULT_PRIZES[0];
    for (var i = 0; i < DEFAULT_PRIZES.length; i += 1) {
      if (DEFAULT_PRIZES[i].min <= safeScore && DEFAULT_PRIZES[i].min >= best.min) {
        best = DEFAULT_PRIZES[i];
      }
    }
    return best;
  }

  /* Normaliseerib auhinnatabeli, tagades alati kehtiva koodi ja väljad */
  function normalizePrizes(prizes) {
    if (!Array.isArray(prizes) || prizes.length === 0) {
      return DEFAULT_PRIZES.slice();
    }

    var indexed = [];
    for (var i = 0; i < prizes.length; i += 1) {
      var item = prizes[i];
      if (!item || typeof item !== 'object') {
        continue;
      }
      var minVal = typeof item.min === 'number' && Number.isFinite(item.min) ? item.min : 0;
      var fallback = findDefaultTier(minVal);
      var rawCode = '';
      if (typeof item.code === 'string' && item.code.trim().length > 0) {
        rawCode = item.code.trim();
      } else if (typeof item.rewardCode === 'string' && item.rewardCode.trim().length > 0) {
        rawCode = item.rewardCode.trim();
      } else {
        rawCode = fallback.code;
      }

      var label = typeof item.label === 'string' && item.label.trim().length > 0
        ? item.label.trim()
        : fallback.label;
      var prize = typeof item.prize === 'string' && item.prize.trim().length > 0
        ? item.prize.trim()
        : fallback.prize;
      var note = typeof item.note === 'string'
        ? item.note.trim()
        : fallback.note;

      indexed.push({
        order: i,
        tier: Object.freeze({
          min: minVal,
          label: label,
          prize: prize,
          code: rawCode,
          note: note
        })
      });
    }

    if (indexed.length === 0) {
      return DEFAULT_PRIZES.slice();
    }

    indexed.sort(function (a, b) {
      if (a.tier.min !== b.tier.min) {
        return a.tier.min - b.tier.min;
      }
      return a.order - b.order;
    });

    var result = [];
    for (var j = 0; j < indexed.length; j += 1) {
      result.push(indexed[j].tier);
    }
    return result;
  }

  /* Valib kõrgeima auhinnataseme, mille min <= tulemus, ning tagab alati koodi */
  function resolvePrize(score, prizes) {
    var list = normalizePrizes(prizes);
    var numericScore = typeof score === 'number' && Number.isFinite(score)
      ? Math.max(0, score)
      : 0;
    var chosen = null;

    for (var i = 0; i < list.length; i += 1) {
      if (list[i].min <= numericScore) {
        if (!chosen || list[i].min >= chosen.min) {
          chosen = list[i];
        }
      }
    }

    if (!chosen) {
      chosen = findDefaultTier(numericScore);
    }

    return chosen;
  }

  /* Kontrollib, kas rida ja veerg asuvad ruudustiku piires */
  function isValidCell(r, c, rows, cols) {
    var maxRows = typeof rows === 'number' ? rows : ROWS;
    var maxCols = typeof cols === 'number' ? cols : COLS;
    return (
      typeof r === 'number' &&
      typeof c === 'number' &&
      Number.isInteger(r) &&
      Number.isInteger(c) &&
      r >= 0 &&
      r < maxRows &&
      c >= 0 &&
      c < maxCols
    );
  }

  /* Tagastab ruudu kuni 8 naabrit ruudustiku piires */
  function getNeighbors(r, c, rows, cols) {
    var maxRows = typeof rows === 'number' ? rows : ROWS;
    var maxCols = typeof cols === 'number' ? cols : COLS;
    var list = [];
    for (var dr = -1; dr <= 1; dr += 1) {
      for (var dc = -1; dc <= 1; dc += 1) {
        if (dr === 0 && dc === 0) {
          continue;
        }
        var nr = r + dr;
        var nc = c + dc;
        if (nr >= 0 && nr < maxRows && nc >= 0 && nc < maxCols) {
          list.push({ r: nr, c: nc });
        }
      }
    }
    return list;
  }

  /* Ehitab algse tühja ruudustiku enne esimest avamist */
  function createEmptyGrid(rows, cols) {
    var grid = [];
    for (var r = 0; r < rows; r += 1) {
      var row = [];
      for (var c = 0; c < cols; c += 1) {
        row.push({
          row: r,
          col: c,
          content: CELL_TYPES.EMPTY,
          adjacentTraps: 0,
          revealed: false,
          flagged: false
        });
      }
      grid.push(row);
    }
    return grid;
  }

  /* Paigutab lõksud ja aarded seemnest nii, et esimene ruut ja selle naabrid on turvalised */
  function placeBoard(game, safeRow, safeCol) {
    var r;
    var c;
    for (r = 0; r < game.rows; r += 1) {
      for (c = 0; c < game.cols; c += 1) {
        game.grid[r][c].content = CELL_TYPES.EMPTY;
        game.grid[r][c].adjacentTraps = 0;
      }
    }

    var candidates = [];
    for (r = 0; r < game.rows; r += 1) {
      for (c = 0; c < game.cols; c += 1) {
        var inSafeZone = Math.abs(r - safeRow) <= 1 && Math.abs(c - safeCol) <= 1;
        if (!inSafeZone) {
          candidates.push({ r: r, c: c });
        }
      }
    }

    var rng = mulberry32(game.seedUint32);
    for (var i = candidates.length - 1; i > 0; i -= 1) {
      var j = Math.floor(rng() * (i + 1));
      var temp = candidates[i];
      candidates[i] = candidates[j];
      candidates[j] = temp;
    }

    var trapLimit = Math.min(game.totalTraps, candidates.length);
    for (var t = 0; t < trapLimit; t += 1) {
      var trapPos = candidates[t];
      game.grid[trapPos.r][trapPos.c].content = CELL_TYPES.TRAP;
    }

    var treasureLimit = Math.min(trapLimit + game.totalTreasures, candidates.length);
    for (var a = trapLimit; a < treasureLimit; a += 1) {
      var treasurePos = candidates[a];
      game.grid[treasurePos.r][treasurePos.c].content = CELL_TYPES.TREASURE;
    }

    for (r = 0; r < game.rows; r += 1) {
      for (c = 0; c < game.cols; c += 1) {
        var neighbors = getNeighbors(r, c, game.rows, game.cols);
        var trapCount = 0;
        for (var n = 0; n < neighbors.length; n += 1) {
          var nb = neighbors[n];
          if (game.grid[nb.r][nb.c].content === CELL_TYPES.TRAP) {
            trapCount += 1;
          }
        }
        game.grid[r][c].adjacentTraps = trapCount;
      }
    }

    game.initialized = true;
    game.firstOpen = { r: safeRow, c: safeCol };
  }

  /* Loob uue mänguoleku etteantud seemne ja auhindadega */
  function createGame(options) {
    var opts = options && typeof options === 'object' ? options : {};
    var hasSeed = (
      opts.seed !== undefined &&
      opts.seed !== null &&
      opts.seed !== '' &&
      !(typeof opts.seed === 'number' && Number.isNaN(opts.seed))
    );

    var rawSeed;
    if (hasSeed) {
      rawSeed = opts.seed;
    } else {
      autoSeedCounter = (autoSeedCounter + 1) >>> 0;
      rawSeed = ((Date.now() >>> 0) + Math.imul(autoSeedCounter, 2654435761)) >>> 0;
    }

    return {
      seed: rawSeed,
      seedUint32: hashSeed(rawSeed),
      rows: ROWS,
      cols: COLS,
      totalTreasures: TOTAL_TREASURES,
      totalTraps: TOTAL_TRAPS,
      maxLives: MAX_LIVES,
      lives: MAX_LIVES,
      score: 0,
      moves: 0,
      revealedCount: 0,
      flagCount: 0,
      initialized: false,
      completed: false,
      status: 'playing',
      firstOpen: null,
      prizes: normalizePrizes(opts.prizes),
      grid: createEmptyGrid(ROWS, COLS)
    };
  }

  /* Koostab lepingule vastava tulemuse objekti */
  function outcome(game) {
    var safeGame = game && typeof game === 'object' ? game : createGame({ seed: 1 });
    var tier = resolvePrize(safeGame.score, safeGame.prizes);
    return {
      module: MODULE_ID,
      score: typeof safeGame.score === 'number' && Number.isFinite(safeGame.score) ? safeGame.score : 0,
      label: tier.label,
      prize: tier.prize,
      code: tier.code,
      rewardCode: tier.code,
      note: tier.note,
      seed: safeGame.seed,
      completed: Boolean(safeGame.completed)
    };
  }

  /* Avab ühe ruudu, arvutab punktid ja elud ning kontrollib mängu lõppu */
  function open(game, r, c) {
    if (!game || typeof game !== 'object' || !Array.isArray(game.grid)) {
      return { changed: false, reason: 'invalid-game' };
    }
    if (!isValidCell(r, c, game.rows, game.cols)) {
      return {
        changed: false,
        reason: 'out-of-bounds',
        row: r,
        col: c,
        score: game.score,
        lives: game.lives,
        completed: game.completed,
        outcome: outcome(game)
      };
    }
    if (game.completed) {
      return {
        changed: false,
        reason: 'completed',
        row: r,
        col: c,
        score: game.score,
        lives: game.lives,
        completed: true,
        outcome: outcome(game)
      };
    }

    var cell = game.grid[r][c];
    if (cell.revealed) {
      return {
        changed: false,
        reason: 'already-open',
        row: r,
        col: c,
        score: game.score,
        lives: game.lives,
        completed: game.completed,
        outcome: outcome(game)
      };
    }
    if (cell.flagged) {
      return {
        changed: false,
        reason: 'flagged',
        row: r,
        col: c,
        score: game.score,
        lives: game.lives,
        completed: game.completed,
        outcome: outcome(game)
      };
    }

    if (!game.initialized) {
      placeBoard(game, r, c);
    }

    cell.revealed = true;
    game.moves += 1;
    game.revealedCount += 1;

    var delta = 0;
    var lifeDelta = 0;

    if (cell.content === CELL_TYPES.TREASURE) {
      game.score += 1;
      delta = 1;
      if (game.score >= game.totalTreasures) {
        game.completed = true;
        game.status = 'won';
      }
    } else if (cell.content === CELL_TYPES.TRAP) {
      game.lives = Math.max(0, game.lives - 1);
      lifeDelta = -1;
      if (game.lives <= 0) {
        game.completed = true;
        game.status = 'lost';
      }
    }

    return {
      changed: true,
      reason: null,
      row: r,
      col: c,
      content: cell.content,
      adjacentTraps: cell.adjacentTraps,
      delta: delta,
      lifeDelta: lifeDelta,
      score: game.score,
      lives: game.lives,
      completed: game.completed,
      status: game.status,
      outcome: outcome(game)
    };
  }

  /* Lisab või eemaldab lipu avamata ruudult */
  function flag(game, r, c) {
    if (!game || typeof game !== 'object' || !Array.isArray(game.grid)) {
      return { changed: false, reason: 'invalid-game' };
    }
    if (!isValidCell(r, c, game.rows, game.cols)) {
      return {
        changed: false,
        reason: 'out-of-bounds',
        row: r,
        col: c,
        flagged: false,
        flagCount: game.flagCount
      };
    }
    if (game.completed) {
      return {
        changed: false,
        reason: 'completed',
        row: r,
        col: c,
        flagged: game.grid[r][c].flagged,
        flagCount: game.flagCount
      };
    }

    var cell = game.grid[r][c];
    if (cell.revealed) {
      return {
        changed: false,
        reason: 'already-open',
        row: r,
        col: c,
        flagged: false,
        flagCount: game.flagCount
      };
    }

    cell.flagged = !cell.flagged;
    game.flagCount += cell.flagged ? 1 : -1;

    return {
      changed: true,
      reason: null,
      row: r,
      col: c,
      flagged: cell.flagged,
      flagCount: game.flagCount
    };
  }

  /* Sunnib mängu võiduga lõppema ning avab kõik peidetud aarded */
  function forceWin(game) {
    if (!game || typeof game !== 'object' || !Array.isArray(game.grid)) {
      return null;
    }
    if (!game.initialized) {
      placeBoard(game, 0, 0);
    }

    for (var r = 0; r < game.rows; r += 1) {
      for (var c = 0; c < game.cols; c += 1) {
        var cell = game.grid[r][c];
        if (cell.content === CELL_TYPES.TREASURE && !cell.revealed) {
          if (cell.flagged) {
            cell.flagged = false;
            game.flagCount = Math.max(0, game.flagCount - 1);
          }
          cell.revealed = true;
          game.revealedCount += 1;
        }
      }
    }

    game.score = game.totalTreasures;
    if (game.lives <= 0) {
      game.lives = 1;
    }
    game.completed = true;
    game.status = 'won';

    return outcome(game);
  }

  host.AdModules.AareEngine = Object.freeze({
    MODULE_ID: MODULE_ID,
    ROWS: ROWS,
    COLS: COLS,
    TOTAL_TREASURES: TOTAL_TREASURES,
    TOTAL_TRAPS: TOTAL_TRAPS,
    MAX_LIVES: MAX_LIVES,
    CELL_TYPES: CELL_TYPES,
    DEFAULT_PRIZES: DEFAULT_PRIZES,
    mulberry32: mulberry32,
    hashSeed: hashSeed,
    normalizePrizes: normalizePrizes,
    resolvePrize: resolvePrize,
    getNeighbors: getNeighbors,
    createGame: createGame,
    open: open,
    flag: flag,
    forceWin: forceWin,
    outcome: outcome
  });
})(typeof window !== 'undefined' ? window : this);
