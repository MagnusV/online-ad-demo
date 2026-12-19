(function (root) {
  'use strict';

  var host = (root && root.window) ? root.window : root;
  host.AdModules = host.AdModules || {};

  var MODULE_ID = 'kaja-game';
  var BUTTON_COUNT = 4;
  var DEFAULT_MAX_ROUNDS = 20;

  /* Neli mängunuppu: igaühel oma indeks, number, klahv, kujund ja helisagedus (Hz) */
  var BUTTONS = Object.freeze([
    Object.freeze({
      id: 0,
      number: 1,
      key: '1',
      label: 'Nupp 1, ring',
      shape: 'circle',
      frequency: 261.63
    }),
    Object.freeze({
      id: 1,
      number: 2,
      key: '2',
      label: 'Nupp 2, kolmnurk',
      shape: 'triangle',
      frequency: 329.63
    }),
    Object.freeze({
      id: 2,
      number: 3,
      key: '3',
      label: 'Nupp 3, ruut',
      shape: 'square',
      frequency: 392.00
    }),
    Object.freeze({
      id: 3,
      number: 4,
      key: '4',
      label: 'Nupp 4, romb',
      shape: 'diamond',
      frequency: 523.25
    })
  ]);

  /* Vaikimisi neli auhinnataset: alampiirid 0, 5, 9 ja 14 */
  var DEFAULT_PRIZES = Object.freeze([
    Object.freeze({
      min: 0,
      label: 'Tubli algus',
      prize: '5% soodustus',
      code: 'KAJA5',
      note: 'Aitäh mängimast! Sooduskood kehtib järgmisel tellimusel.'
    }),
    Object.freeze({
      min: 5,
      label: 'Hea mälu',
      prize: '10% soodustus',
      code: 'KAJA10',
      note: 'Viis sammu järjest meeles! Kasuta koodi ostukorvis.'
    }),
    Object.freeze({
      min: 9,
      label: 'Terav tähelepanu',
      prize: '15% soodustus',
      code: 'KAJA15',
      note: 'Üheksa sammu veatult korratud! Suurepärane tulemus.'
    }),
    Object.freeze({
      min: 14,
      label: 'Meisterlik mälu',
      prize: 'Peaauhind: 25% soodustus',
      code: 'PEAAUHIND',
      note: 'Neliteist sammu tippkiirusel! Oled võitnud peaauhinna.'
    })
  ]);

  /* Teisendab mis tahes seemneväärtuse 32-bitiseks märgita täisarvuks */
  function seedToUint32(seed) {
    if (typeof seed === 'number' && Number.isFinite(seed)) {
      return seed >>> 0;
    }
    var str = String(seed);
    if (/^-?\d+$/.test(str)) {
      var parsed = Number(str);
      if (Number.isFinite(parsed)) {
        return parsed >>> 0;
      }
    }
    /* FNV-1a 32-bitine räsi tekstilistele seemnetele */
    var hash = 2166136261;
    for (var i = 0; i < str.length; i += 1) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  /* Puhastab seemne esituse: kui puudub, kasutab kellaajast tuletatud täisarvu */
  function normalizeSeed(seed) {
    if (seed === undefined || seed === null || seed === '') {
      return Date.now() >>> 0;
    }
    if (typeof seed === 'number') {
      return Number.isFinite(seed) ? (seed >>> 0) : 0;
    }
    if (typeof seed === 'string') {
      return seed;
    }
    return seedToUint32(seed);
  }

  /* Deterministlik pseudojuhuarvude generaator mulberry32 vahemikus [0, 1) */
  function mulberry32(seed) {
    var a = seedToUint32(seed);
    return function nextRandom() {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Korrastab ja järjestab auhinnatasemed kasvavalt min järgi */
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
      var minVal = Number(item.min);
      var safeMin = Number.isFinite(minVal) ? minVal : 0;
      var label = (typeof item.label === 'string' && item.label.trim().length > 0)
        ? item.label.trim()
        : DEFAULT_PRIZES[0].label;
      var prize = (typeof item.prize === 'string' && item.prize.trim().length > 0)
        ? item.prize.trim()
        : DEFAULT_PRIZES[0].prize;
      var rawCode = '';
      if (typeof item.code === 'string' && item.code.trim().length > 0) {
        rawCode = item.code.trim();
      } else if (typeof item.rewardCode === 'string' && item.rewardCode.trim().length > 0) {
        rawCode = item.rewardCode.trim();
      }
      var code = rawCode || DEFAULT_PRIZES[0].code;
      var note = typeof item.note === 'string' ? item.note.trim() : '';

      cleaned.push({
        min: safeMin,
        label: label,
        prize: prize,
        code: code,
        note: note,
        _order: i
      });
    }

    if (cleaned.length === 0) {
      return DEFAULT_PRIZES;
    }

    cleaned.sort(function (a, b) {
      if (a.min !== b.min) {
        return a.min - b.min;
      }
      return a._order - b._order;
    });

    var frozenList = [];
    for (var j = 0; j < cleaned.length; j += 1) {
      frozenList.push(Object.freeze({
        min: cleaned[j].min,
        label: cleaned[j].label,
        prize: cleaned[j].prize,
        code: cleaned[j].code,
        note: cleaned[j].note
      }));
    }
    return Object.freeze(frozenList);
  }

  /* Leiab kõrgeima taseme, mille min <= score; sooduskood on alati olemas */
  function resolvePrize(score, prizes) {
    var tiers = (prizes === DEFAULT_PRIZES) ? DEFAULT_PRIZES : normalizePrizes(prizes);
    var numericScore = Number(score);
    var safeScore = Number.isFinite(numericScore) ? Math.max(0, numericScore) : 0;
    var selected = tiers[0];

    for (var i = 0; i < tiers.length; i += 1) {
      if (tiers[i].min <= safeScore) {
        selected = tiers[i];
      }
    }
    return selected;
  }

  /* Kiirus kasvab 8. ja 14. sammul */
  function timingForRound(roundNumber) {
    var stepCount = Number.isFinite(Number(roundNumber)) ? Math.max(1, Math.floor(Number(roundNumber))) : 1;
    if (stepCount >= 14) {
      return Object.freeze({
        level: 3,
        flashMs: 220,
        gapMs: 85,
        roundPauseMs: 340
      });
    }
    if (stepCount >= 8) {
      return Object.freeze({
        level: 2,
        flashMs: 310,
        gapMs: 110,
        roundPauseMs: 400
      });
    }
    return Object.freeze({
      level: 1,
      flashMs: 440,
      gapMs: 150,
      roundPauseMs: 480
    });
  }

  /* Tagab, et mängu sisemises puhvris on vähemalt count sammu genereeritud */
  function ensureSteps(game, count) {
    while (game._steps.length < count) {
      var index = Math.floor(game._rng() * BUTTON_COUNT);
      game._steps.push(index);
    }
  }

  /* Loob uue mänguoleku etteantud seemne ja auhinnatasemetega */
  function createGame(options) {
    var opts = (options && typeof options === 'object') ? options : {};
    var normalizedSeed = normalizeSeed(opts.seed);
    var seedInt = seedToUint32(normalizedSeed);
    var prizes = normalizePrizes(opts.prizes);

    var maxRounds = DEFAULT_MAX_ROUNDS;
    if (opts.maxRounds !== undefined && opts.maxRounds !== null) {
      var parsedMax = Number(opts.maxRounds);
      if (parsedMax === Infinity || (Number.isFinite(parsedMax) && parsedMax >= 1)) {
        maxRounds = parsedMax === Infinity ? Infinity : Math.floor(parsedMax);
      }
    }

    var game = {
      seed: normalizedSeed,
      prizes: prizes,
      maxRounds: maxRounds,
      round: 1,
      stepIndex: 0,
      score: 0,
      completed: false,
      lastPress: null,
      expectedOnFail: null,
      _seedInt: seedInt,
      _rng: mulberry32(seedInt),
      _steps: []
    };

    ensureSteps(game, 1);
    return game;
  }

  /* Tagastab n-pikkuse järjekorra mängu seemnest (koopiana, et sisemine olek ei muutuks) */
  function sequence(gameOrSeed, n) {
    var length = Number(n);
    if (!Number.isFinite(length) || length <= 0) {
      return [];
    }
    var count = Math.floor(length);

    if (typeof gameOrSeed === 'number' || typeof gameOrSeed === 'string') {
      var rng = mulberry32(gameOrSeed);
      var standalone = [];
      for (var i = 0; i < count; i += 1) {
        standalone.push(Math.floor(rng() * BUTTON_COUNT));
      }
      return standalone;
    }

    if (!gameOrSeed || typeof gameOrSeed !== 'object' || !Array.isArray(gameOrSeed._steps)) {
      throw new TypeError('Kehtetu mänguolek järjekorra küsimisel.');
    }

    ensureSteps(gameOrSeed, count);
    return gameOrSeed._steps.slice(0, count);
  }

  /* Koostab lepingule vastava tulemusobjekti */
  function outcome(game) {
    if (!game || typeof game !== 'object') {
      throw new TypeError('Kehtetu mänguolek tulemuse arvutamisel.');
    }
    var tier = resolvePrize(game.score, game.prizes);
    return {
      module: MODULE_ID,
      score: game.score,
      label: tier.label,
      prize: tier.prize,
      code: tier.code,
      rewardCode: tier.code,
      note: tier.note,
      seed: game.seed,
      completed: Boolean(game.completed)
    };
  }

  /* Kontrollib mängija vajutust (0..3) käesoleva vooru järjekorra vastu */
  function check(game, press) {
    if (!game || typeof game !== 'object' || !Array.isArray(game._steps)) {
      throw new TypeError('Kehtetu mänguolek vajutuse kontrollimisel.');
    }
    if (!Number.isInteger(press) || press < 0 || press >= BUTTON_COUNT) {
      throw new RangeError('Vigane nupu väärtus: lubatud on täisarvud 0 kuni ' + (BUTTON_COUNT - 1) + '.');
    }

    if (game.completed) {
      return {
        ignored: true,
        correct: false,
        roundCompleted: false,
        completed: true,
        press: press,
        expected: null,
        stepIndex: game.stepIndex,
        round: game.round,
        score: game.score,
        delta: 0,
        timing: timingForRound(game.round),
        outcome: outcome(game)
      };
    }

    ensureSteps(game, game.round);
    var expected = game._steps[game.stepIndex];
    game.lastPress = press;

    /* Vale nupp lõpetab mängu kohe */
    if (press !== expected) {
      game.completed = true;
      game.expectedOnFail = expected;
      return {
        ignored: false,
        correct: false,
        roundCompleted: false,
        completed: true,
        press: press,
        expected: expected,
        stepIndex: game.stepIndex,
        round: game.round,
        score: game.score,
        delta: 0,
        timing: timingForRound(game.round),
        outcome: outcome(game)
      };
    }

    /* Õige vajutus */
    game.stepIndex += 1;

    /* Voor jätkub, kõik sammud pole veel vajutatud */
    if (game.stepIndex < game.round) {
      return {
        ignored: false,
        correct: true,
        roundCompleted: false,
        completed: false,
        press: press,
        expected: expected,
        stepIndex: game.stepIndex,
        round: game.round,
        score: game.score,
        delta: 0,
        timing: timingForRound(game.round),
        outcome: outcome(game)
      };
    }

    /* Kogu käesolev järjekord sai õigesti korratud */
    var previousScore = game.score;
    var finishedRound = game.round;
    if (finishedRound > game.score) {
      game.score = finishedRound;
    }
    var delta = game.score - previousScore;

    if (finishedRound >= game.maxRounds) {
      game.completed = true;
      game.stepIndex = finishedRound;
      return {
        ignored: false,
        correct: true,
        roundCompleted: true,
        completed: true,
        completedRound: finishedRound,
        press: press,
        expected: expected,
        stepIndex: game.stepIndex,
        round: game.round,
        score: game.score,
        delta: delta,
        timing: timingForRound(game.round),
        outcome: outcome(game)
      };
    }

    game.round += 1;
    game.stepIndex = 0;
    ensureSteps(game, game.round);

    return {
      ignored: false,
      correct: true,
      roundCompleted: true,
      completed: false,
      completedRound: finishedRound,
      press: press,
      expected: expected,
      stepIndex: 0,
      round: game.round,
      score: game.score,
      delta: delta,
      timing: timingForRound(game.round),
      outcome: outcome(game)
    };
  }

  /* Viib mängu kohe võiduolekusse kõrgeima auhinnataseme väärilise tulemusega */
  function forceWin(game) {
    if (!game || typeof game !== 'object') {
      throw new TypeError('Kehtetu mänguolek võidu sundimisel.');
    }
    var previousScore = game.score;
    var highestMin = 0;
    for (var i = 0; i < game.prizes.length; i += 1) {
      if (game.prizes[i].min > highestMin) {
        highestMin = game.prizes[i].min;
      }
    }
    var targetScore = Math.max(previousScore, highestMin, 14);
    game.score = targetScore;
    game.round = targetScore;
    game.stepIndex = targetScore;
    game.completed = true;

    return {
      score: game.score,
      delta: game.score - previousScore,
      outcome: outcome(game)
    };
  }

  host.AdModules.KajaEngine = Object.freeze({
    MODULE_ID: MODULE_ID,
    BUTTON_COUNT: BUTTON_COUNT,
    DEFAULT_MAX_ROUNDS: DEFAULT_MAX_ROUNDS,
    BUTTONS: BUTTONS,
    DEFAULT_PRIZES: DEFAULT_PRIZES,
    mulberry32: mulberry32,
    normalizeSeed: normalizeSeed,
    normalizePrizes: normalizePrizes,
    resolvePrize: resolvePrize,
    timingForRound: timingForRound,
    createGame: createGame,
    sequence: sequence,
    check: check,
    outcome: outcome,
    forceWin: forceWin
  });
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
