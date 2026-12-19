(function (root) {
  'use strict';

  var globalObj = typeof window !== 'undefined' ? window : root;
  var AdModules = globalObj.AdModules || (globalObj.AdModules = {});

  var MODULE_ID = 'liugpusle-game';
  var GRID_SIZE = 4;
  var CELL_COUNT = GRID_SIZE * GRID_SIZE;
  var MAX_MOVES = 180;
  var SHUFFLE_STEPS = 80;

  /*
   * Selles mängus on tulemuse mõõt käikude arv (madalam tulemus on parem).
   * Positiivsed "min" väärtused (90, 130, 180) tähistavad vastava auhinnataseme
   * käikude ülempiiri lahendatud pusle korral. Tase min: 0 on vaikimisi varutase
   * ("muidu"), mis rakendub siis, kui pusle jääb 180 käiguga lahendamata või
   * käikude arv ületab kõik seatud piirid.
   */
  var DEFAULT_PRIZES = Object.freeze([
    Object.freeze({
      min: 0,
      label: 'Tubli katse',
      prize: '−5% soodustus',
      code: 'LIUGPUSLE5',
      note: 'Aitäh mängimast! Sooduskood kehtib järgmisel tellimusel.'
    }),
    Object.freeze({
      min: 180,
      label: 'Kindel lahendaja',
      prize: '−10% soodustus',
      code: 'LIUGPUSLE10',
      note: 'Tubli töö! Lahendasid pusle kuni 180 käiguga.'
    }),
    Object.freeze({
      min: 130,
      label: 'Kiire taipaja',
      prize: '−15% soodustus',
      code: 'LIUGPUSLE15',
      note: 'Väga hea tulemus! Lahendasid pusle kuni 130 käiguga.'
    }),
    Object.freeze({
      min: 90,
      label: 'Puslemeister',
      prize: 'Peaauhind',
      code: 'PEAAUHIND',
      note: 'Suurepärane! Lahendasid pusle kuni 90 käiguga.'
    })
  ]);

  var SOLVED_BOARD = Object.freeze([
    1, 2, 3, 4,
    5, 6, 7, 8,
    9, 10, 11, 12,
    13, 14, 15, 0
  ]);

  var NEIGHBORS = (function () {
    var list = [];
    for (var i = 0; i < CELL_COUNT; i += 1) {
      var row = (i / GRID_SIZE) | 0;
      var col = i % GRID_SIZE;
      var adj = [];
      if (row > 0) {
        adj.push(i - GRID_SIZE);
      }
      if (row < GRID_SIZE - 1) {
        adj.push(i + GRID_SIZE);
      }
      if (col > 0) {
        adj.push(i - 1);
      }
      if (col < GRID_SIZE - 1) {
        adj.push(i + 1);
      }
      list.push(Object.freeze(adj));
    }
    return Object.freeze(list);
  })();

  function hashString(text) {
    var h = 0x811C9DC5;
    for (var i = 0; i < text.length; i += 1) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  function normalizeSeed(seed) {
    if (
      seed === undefined ||
      seed === null ||
      seed === '' ||
      (typeof seed === 'number' && !Number.isFinite(seed))
    ) {
      return (Date.now() >>> 0);
    }
    if (typeof seed === 'number' || typeof seed === 'string') {
      return seed;
    }
    return String(seed);
  }

  function seedToUint32(seed) {
    if (typeof seed === 'number') {
      if (Number.isInteger(seed)) {
        return seed >>> 0;
      }
      return hashString(String(seed));
    }
    return hashString(String(seed));
  }

  function mulberry32(seed) {
    var a = seedToUint32(seed);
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
      if (!item || typeof item !== 'object') {
        continue;
      }
      var minVal = typeof item.min === 'number' && !Number.isNaN(item.min) ? item.min : 0;
      var codeStr = item.code !== undefined && item.code !== null ? String(item.code).trim() : '';
      if (!codeStr) {
        codeStr = 'LIUGPUSLE5';
      }
      var labelStr = item.label !== undefined && item.label !== null && String(item.label).trim()
        ? String(item.label).trim()
        : 'Tulemus';
      var prizeStr = item.prize !== undefined && item.prize !== null && String(item.prize).trim()
        ? String(item.prize).trim()
        : 'Soodustus';
      var noteStr = item.note !== undefined && item.note !== null ? String(item.note) : '';

      cleaned.push(Object.freeze({
        min: minVal,
        label: labelStr,
        prize: prizeStr,
        code: codeStr,
        note: noteStr
      }));
    }
    if (cleaned.length === 0) {
      return DEFAULT_PRIZES;
    }
    return Object.freeze(cleaned);
  }

  function extractBoard(gameOrBoard) {
    if (Array.isArray(gameOrBoard)) {
      return gameOrBoard;
    }
    if (gameOrBoard && Array.isArray(gameOrBoard.board)) {
      return gameOrBoard.board;
    }
    return null;
  }

  function checkBoardSolved(board) {
    if (!board || board.length !== CELL_COUNT) {
      return false;
    }
    for (var i = 0; i < CELL_COUNT - 1; i += 1) {
      if (board[i] !== i + 1) {
        return false;
      }
    }
    return board[CELL_COUNT - 1] === 0;
  }

  function isSolved(gameOrBoard) {
    var board = extractBoard(gameOrBoard);
    return checkBoardSolved(board);
  }

  /*
   * Kontrollib 4x4 liugpusle lahendatavust permutatsiooni paarsuse abil.
   * Kuna lahendatud seisus asub tühi ruut (0) 0-põhises reas 3 ja inversioonide
   * arv on 0, on iga lubatud käiguga saadav seis rahuldatud tingimusega:
   * (inversioonideArv + tühjaRuuduRidaÜlalt) % 2 === 1.
   */
  function isSolvable(gameOrBoard) {
    var board = extractBoard(gameOrBoard);
    if (!board || board.length !== CELL_COUNT) {
      return false;
    }
    var seen = new Array(CELL_COUNT);
    var emptyRow = -1;
    for (var i = 0; i < CELL_COUNT; i += 1) {
      var val = board[i];
      if (!Number.isInteger(val) || val < 0 || val >= CELL_COUNT || seen[val]) {
        return false;
      }
      seen[val] = true;
      if (val === 0) {
        emptyRow = (i / GRID_SIZE) | 0;
      }
    }
    var inversions = 0;
    for (var a = 0; a < CELL_COUNT; a += 1) {
      var va = board[a];
      if (va === 0) {
        continue;
      }
      for (var b = a + 1; b < CELL_COUNT; b += 1) {
        var vb = board[b];
        if (vb !== 0 && va > vb) {
          inversions += 1;
        }
      }
    }
    return ((inversions + emptyRow) % 2) === 1;
  }

  function manhattanDistance(gameOrBoard) {
    var board = extractBoard(gameOrBoard);
    if (!board || board.length !== CELL_COUNT) {
      return 0;
    }
    var dist = 0;
    for (var i = 0; i < CELL_COUNT; i += 1) {
      var tile = board[i];
      if (tile === 0) {
        continue;
      }
      var target = tile - 1;
      var curRow = (i / GRID_SIZE) | 0;
      var curCol = i % GRID_SIZE;
      var targetRow = (target / GRID_SIZE) | 0;
      var targetCol = target % GRID_SIZE;
      dist += Math.abs(curRow - targetRow) + Math.abs(curCol - targetCol);
    }
    return dist;
  }

  function shuffleFromSolved(rng, steps) {
    var board = SOLVED_BOARD.slice();
    var emptyIndex = CELL_COUNT - 1;
    var prevEmpty = -1;

    for (var step = 0; step < steps; step += 1) {
      var adj = NEIGHBORS[emptyIndex];
      var candidates = [];
      for (var j = 0; j < adj.length; j += 1) {
        if (adj[j] !== prevEmpty) {
          candidates.push(adj[j]);
        }
      }
      var chosen = candidates[Math.floor(rng() * candidates.length)];
      board[emptyIndex] = board[chosen];
      board[chosen] = 0;
      prevEmpty = emptyIndex;
      emptyIndex = chosen;
    }

    /* Kui juhuslik jada peaks sattuma täpselt algseisu, tee 2 lisakäiku. */
    if (checkBoardSolved(board)) {
      for (var extra = 0; extra < 2; extra += 1) {
        var extraAdj = NEIGHBORS[emptyIndex];
        var extraCandidates = [];
        for (var k = 0; k < extraAdj.length; k += 1) {
          if (extraAdj[k] !== prevEmpty) {
            extraCandidates.push(extraAdj[k]);
          }
        }
        var pick = extraCandidates[Math.floor(rng() * extraCandidates.length)];
        board[emptyIndex] = board[pick];
        board[pick] = 0;
        prevEmpty = emptyIndex;
        emptyIndex = pick;
      }
    }

    return {
      board: board,
      emptyIndex: emptyIndex
    };
  }

  function createGame(options) {
    var opts = options && typeof options === 'object' ? options : {};
    var resolvedSeed = normalizeSeed(opts.seed);
    var prizes = normalizePrizes(opts.prizes);
    var maxMoves = typeof opts.maxMoves === 'number' && opts.maxMoves > 0
      ? Math.floor(opts.maxMoves)
      : MAX_MOVES;

    var rng = mulberry32(resolvedSeed);
    var shuffled = shuffleFromSolved(rng, SHUFFLE_STEPS);
    var solved = checkBoardSolved(shuffled.board);

    return Object.freeze({
      board: Object.freeze(shuffled.board),
      emptyIndex: shuffled.emptyIndex,
      moves: 0,
      maxMoves: maxMoves,
      seed: resolvedSeed,
      prizes: prizes,
      solved: solved,
      completed: solved,
      lastMovedTile: 0,
      lastFromIndex: -1,
      lastToIndex: -1
    });
  }

  function findEmptyIndex(board) {
    for (var i = 0; i < board.length; i += 1) {
      if (board[i] === 0) {
        return i;
      }
    }
    return -1;
  }

  function canMove(game, tileIndex) {
    if (!game || !Number.isInteger(tileIndex) || tileIndex < 0 || tileIndex >= CELL_COUNT) {
      return false;
    }
    if (!Array.isArray(game) && game.completed) {
      return false;
    }
    var board = extractBoard(game);
    if (!board || board.length !== CELL_COUNT) {
      return false;
    }
    var emptyIndex = typeof game.emptyIndex === 'number' ? game.emptyIndex : findEmptyIndex(board);
    if (emptyIndex < 0 || tileIndex === emptyIndex) {
      return false;
    }
    var emptyRow = (emptyIndex / GRID_SIZE) | 0;
    var emptyCol = emptyIndex % GRID_SIZE;
    var tileRow = (tileIndex / GRID_SIZE) | 0;
    var tileCol = tileIndex % GRID_SIZE;
    return (Math.abs(emptyRow - tileRow) + Math.abs(emptyCol - tileCol)) === 1;
  }

  function getValidMoves(game) {
    if (!game) {
      return [];
    }
    if (!Array.isArray(game) && game.completed) {
      return [];
    }
    var board = extractBoard(game);
    if (!board || board.length !== CELL_COUNT) {
      return [];
    }
    var emptyIndex = typeof game.emptyIndex === 'number' ? game.emptyIndex : findEmptyIndex(board);
    if (emptyIndex < 0 || emptyIndex >= CELL_COUNT) {
      return [];
    }
    return NEIGHBORS[emptyIndex].slice();
  }

  function move(game, tileIndex) {
    if (!canMove(game, tileIndex)) {
      return game;
    }
    var nextBoard = game.board.slice();
    var movedTile = nextBoard[tileIndex];
    var prevEmpty = game.emptyIndex;

    nextBoard[prevEmpty] = movedTile;
    nextBoard[tileIndex] = 0;

    var nextMoves = game.moves + 1;
    var nextSolved = checkBoardSolved(nextBoard);
    var maxMoves = typeof game.maxMoves === 'number' ? game.maxMoves : MAX_MOVES;
    var nextCompleted = nextSolved || nextMoves >= maxMoves;

    return Object.freeze({
      board: Object.freeze(nextBoard),
      emptyIndex: tileIndex,
      moves: nextMoves,
      maxMoves: maxMoves,
      seed: game.seed,
      prizes: game.prizes,
      solved: nextSolved,
      completed: nextCompleted,
      lastMovedTile: movedTile,
      lastFromIndex: tileIndex,
      lastToIndex: prevEmpty
    });
  }

  function solveGame(game) {
    if (!game || typeof game !== 'object') {
      var fresh = createGame({});
      return solveGame(fresh);
    }
    var maxMoves = typeof game.maxMoves === 'number' ? game.maxMoves : MAX_MOVES;
    var finalMoves = typeof game.moves === 'number' && game.moves < maxMoves ? game.moves : 0;

    return Object.freeze({
      board: SOLVED_BOARD,
      emptyIndex: CELL_COUNT - 1,
      moves: finalMoves,
      maxMoves: maxMoves,
      seed: game.seed,
      prizes: normalizePrizes(game.prizes),
      solved: true,
      completed: true,
      lastMovedTile: 0,
      lastFromIndex: -1,
      lastToIndex: -1
    });
  }

  function selectPrize(prizes, moves, solved) {
    var list = normalizePrizes(prizes);
    var fallback = null;
    var highestBoundTier = list[0];

    for (var i = 0; i < list.length; i += 1) {
      var item = list[i];
      if (item.min <= 0) {
        if (!fallback || item.min > fallback.min) {
          fallback = item;
        }
      }
      if (item.min > highestBoundTier.min) {
        highestBoundTier = item;
      }
    }

    if (!fallback) {
      fallback = highestBoundTier;
    }

    if (!solved) {
      return fallback;
    }

    var bestMatch = null;
    for (var j = 0; j < list.length; j += 1) {
      var tier = list[j];
      if (tier.min > 0 && moves <= tier.min) {
        if (!bestMatch || tier.min < bestMatch.min) {
          bestMatch = tier;
        }
      }
    }

    return bestMatch || fallback;
  }

  function previewPrize(game) {
    if (!game || typeof game !== 'object') {
      return DEFAULT_PRIZES[0];
    }
    var maxMoves = typeof game.maxMoves === 'number' ? game.maxMoves : MAX_MOVES;
    if (game.completed && !game.solved) {
      return selectPrize(game.prizes, game.moves, false);
    }
    if (game.moves > maxMoves) {
      return selectPrize(game.prizes, game.moves, false);
    }
    return selectPrize(game.prizes, game.moves, true);
  }

  function outcome(game) {
    var safeGame = game && typeof game === 'object' ? game : createGame({});
    var moves = typeof safeGame.moves === 'number' ? safeGame.moves : 0;
    var solved = Boolean(safeGame.solved || checkBoardSolved(safeGame.board));
    var maxMoves = typeof safeGame.maxMoves === 'number' ? safeGame.maxMoves : MAX_MOVES;
    var completed = Boolean(safeGame.completed || solved || moves >= maxMoves);
    var chosen = selectPrize(safeGame.prizes, moves, solved);

    return Object.freeze({
      module: MODULE_ID,
      score: moves,
      moves: moves,
      solved: solved,
      label: chosen.label,
      prize: chosen.prize,
      code: chosen.code,
      rewardCode: chosen.code,
      note: chosen.note,
      seed: safeGame.seed,
      completed: completed
    });
  }

  AdModules.LiugpusleEngine = Object.freeze({
    MODULE_ID: MODULE_ID,
    GRID_SIZE: GRID_SIZE,
    CELL_COUNT: CELL_COUNT,
    MAX_MOVES: MAX_MOVES,
    SHUFFLE_STEPS: SHUFFLE_STEPS,
    DEFAULT_PRIZES: DEFAULT_PRIZES,
    mulberry32: mulberry32,
    normalizeSeed: normalizeSeed,
    createGame: createGame,
    canMove: canMove,
    getValidMoves: getValidMoves,
    move: move,
    isSolved: isSolved,
    isSolvable: isSolvable,
    manhattanDistance: manhattanDistance,
    previewPrize: previewPrize,
    solveGame: solveGame,
    outcome: outcome
  });
})(typeof window !== 'undefined' ? window : this);
