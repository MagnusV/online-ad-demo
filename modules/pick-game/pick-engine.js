/**
 * "See või teine" mängumootor (pick-engine.js)
 * Puhas äriloogika ilma DOM-sõltuvusteta (ES2018, IIFE).
 */
(function (root) {
  'use strict';

  var TOTAL_ROUNDS = 10;
  var POINTS_PER_CORRECT = 100;

  /**
   * Vaikimisi auhinnatasemed.
   * Kehtib kõrgeim tase, mille min <= saavutatud seeria.
   */
  var DEFAULT_PRIZES = Object.freeze([
    Object.freeze({
      min: 0,
      label: '-5%',
      prize: '-5% soodustus kogu kohviku menüült',
      code: 'PICK5',
      note: 'Näita sooduskoodi kassas enne tasumist.'
    }),
    Object.freeze({
      min: 3,
      label: '-10%',
      prize: '-10% soodustus kogu kohviku menüült',
      code: 'PICK10',
      note: 'Näita sooduskoodi kassas enne tasumist.'
    }),
    Object.freeze({
      min: 6,
      label: '-15%',
      prize: '-15% soodustus kogu kohviku menüült',
      code: 'PICK15',
      note: 'Näita sooduskoodi kassas enne tasumist.'
    }),
    Object.freeze({
      min: 10,
      label: 'Peaauhind',
      prize: 'Peaauhind: vabalt valitud jook ja kook tasuta',
      code: 'PEAAUHIND',
      note: 'Palju õnne! Esita kood kassas 14 päeva jooksul.'
    })
  ]);

  /**
   * 48 väljamõeldud kohviku menüü toodet.
   * Hinnad eurodes 0,5-eurose sammuga, kaalud grammides.
   */
  var ITEMS = Object.freeze([
    Object.freeze({ name: 'Ühekordne espresso', price: 2.0, grams: 35 }),
    Object.freeze({ name: 'Topeltespresso', price: 2.5, grams: 65 }),
    Object.freeze({ name: 'Must filtrikohv', price: 2.5, grams: 240 }),
    Object.freeze({ name: 'Klassikaline cappuccino', price: 3.5, grams: 210 }),
    Object.freeze({ name: 'Kaerapiima latte', price: 4.0, grams: 310 }),
    Object.freeze({ name: 'Karamelli jääkohv', price: 4.5, grams: 360 }),
    Object.freeze({ name: 'Kuum tume kakao', price: 3.5, grams: 270 }),
    Object.freeze({ name: 'Vürtsikas chai latte', price: 4.0, grams: 295 }),
    Object.freeze({ name: 'Piparmündi kannutee', price: 3.0, grams: 420 }),
    Object.freeze({ name: 'Värskelt pressitud apelsinimahl', price: 4.5, grams: 260 }),
    Object.freeze({ name: 'Astelpaju-ingveri terviseshot', price: 2.5, grams: 55 }),
    Object.freeze({ name: 'Mango-kookose smuuti', price: 5.0, grams: 340 }),
    Object.freeze({ name: 'Kodune rabarberilimonaad', price: 3.5, grams: 330 }),
    Object.freeze({ name: 'Pistaatsiamakroon', price: 2.0, grams: 25 }),
    Object.freeze({ name: 'Käsitöö šokolaaditrühvel', price: 1.5, grams: 20 }),
    Object.freeze({ name: 'Võine prantsuse sarvesai', price: 2.5, grams: 75 }),
    Object.freeze({ name: 'Kardemonisaiake', price: 3.0, grams: 95 }),
    Object.freeze({ name: 'Sooja glasuuriga kaneelirull', price: 3.0, grams: 115 }),
    Object.freeze({ name: 'Mandlikreemiga sarvesai', price: 3.5, grams: 125 }),
    Object.freeze({ name: 'Martsipani-õunastruudel', price: 4.0, grams: 155 }),
    Object.freeze({ name: 'Mustikamuffin purukattega', price: 3.5, grams: 130 }),
    Object.freeze({ name: 'Kaerahelbe-jõhvikaküpsis', price: 1.5, grams: 45 }),
    Object.freeze({ name: 'Tummine šokolaadiruut', price: 3.5, grams: 105 }),
    Object.freeze({ name: 'Kohupiima-vaarika tuuletasku', price: 3.0, grams: 85 }),
    Object.freeze({ name: 'Kreemjas toorjuustukook', price: 5.0, grams: 150 }),
    Object.freeze({ name: 'Meekook hapukoorekreemiga', price: 4.5, grams: 140 }),
    Object.freeze({ name: 'Porgandikook kreeka pähklitega', price: 5.0, grams: 165 }),
    Object.freeze({ name: 'Sidruni-beseekorvike', price: 4.0, grams: 90 }),
    Object.freeze({ name: 'Pavlova värskete marjadega', price: 5.5, grams: 135 }),
    Object.freeze({ name: 'Banaanileiva viil pähklivõiga', price: 3.5, grams: 120 }),
    Object.freeze({ name: 'Spinati-fetajuustu lehttaignapirukas', price: 3.0, grams: 110 }),
    Object.freeze({ name: 'Ahjusoe lihapirukas', price: 2.5, grams: 100 }),
    Object.freeze({ name: 'Kukeseene-porru lahtine pirukas', price: 5.5, grams: 195 }),
    Object.freeze({ name: 'Suitsukana ja tomati panini', price: 6.5, grams: 245 }),
    Object.freeze({ name: 'Külmsuitsulõhe rukkivõiku', price: 6.0, grams: 185 }),
    Object.freeze({ name: 'Avokaado ja munaga hapusaia röst', price: 7.5, grams: 230 }),
    Object.freeze({ name: 'Kitsejuustu ja röstpeedi ciabatta', price: 6.5, grams: 220 }),
    Object.freeze({ name: 'Hummuse ja röstköögiviljade vrapp', price: 6.0, grams: 275 }),
    Object.freeze({ name: 'Kreemjas kõrvitsapüreesupp', price: 6.5, grams: 380 }),
    Object.freeze({ name: 'Selge kalasupp tilli ja munaga', price: 7.5, grams: 410 }),
    Object.freeze({ name: 'Tomati-läätse vürtsikas pada', price: 7.0, grams: 395 }),
    Object.freeze({ name: 'Soe kinoa-röstkana kauss', price: 9.5, grams: 450 }),
    Object.freeze({ name: 'Lõhe-avokaado riisikauss', price: 11.0, grams: 470 }),
    Object.freeze({ name: 'Krõbekana salat juustulaastudega', price: 9.0, grams: 325 }),
    Object.freeze({ name: 'Röstitud bataadi ja praejuustu salat', price: 8.5, grams: 350 }),
    Object.freeze({ name: 'Kohupiimapannkoogid maasikamoosiga', price: 7.0, grams: 285 }),
    Object.freeze({ name: 'Kaerahelbepuder marjade ja mandlitega', price: 5.5, grams: 320 }),
    Object.freeze({ name: 'Kohviku hommikueine taldrik kahele', price: 14.0, grams: 580 })
  ]);

  /**
   * Teisendab suvalise seemne (arv või sõne) 32-bitiseks täisarvuks.
   */
  function seedToUint32(seed) {
    if (typeof seed === 'number' && Number.isFinite(seed)) {
      return seed >>> 0;
    }
    var str = String(seed === undefined || seed === null ? '0' : seed);
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /**
   * Deterministlik juhuarvugeneraator Mulberry32, tagastab väärtuse lõigus [0, 1).
   */
  function mulberry32(seed) {
    var a = seedToUint32(seed);
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Tagastab vooru (0..9) raskusastme piirid.
   * 1.–3. paar: suhe >= 1,6
   * 4.–7. paar: suhe >= 1,3 (eelistatult < 1,6, et raskus kasvaks sujuvalt)
   * 8.–10. paar: suhe >= 1,12 (eelistatult < 1,3)
   */
  function getDifficultyBounds(roundIndex) {
    if (roundIndex < 3) {
      return { minRatio: 1.6, preferredMaxRatio: 3.5 };
    }
    if (roundIndex < 7) {
      return { minRatio: 1.3, preferredMaxRatio: 1.6 };
    }
    return { minRatio: 1.12, preferredMaxRatio: 1.3 };
  }

  /**
   * Korrastab ja järjestab auhinnatasemed.
   */
  function normalizePrizes(prizes) {
    if (!Array.isArray(prizes) || prizes.length === 0) {
      return DEFAULT_PRIZES;
    }
    var cleaned = [];
    for (var i = 0; i < prizes.length; i += 1) {
      var p = prizes[i];
      if (p && typeof p === 'object') {
        var codeStr = String(p.code || p.rewardCode || 'PICK5').trim() || 'PICK5';
        cleaned.push(
          Object.freeze({
            min: typeof p.min === 'number' && Number.isFinite(p.min) ? p.min : 0,
            label: String(p.label !== undefined ? p.label : codeStr),
            prize: String(p.prize !== undefined ? p.prize : p.label || codeStr),
            code: codeStr,
            note: String(p.note !== undefined ? p.note : '')
          })
        );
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

  /**
   * Otsib sobiva tootepaari etteantud kriteeriumide järgi.
   */
  function collectCandidatePairs(metric, minRatio, maxRatio, usedItems, usedPairs, requireUnusedItems) {
    var candidates = [];
    var count = ITEMS.length;

    for (var i = 0; i < count; i += 1) {
      if (requireUnusedItems && usedItems[i]) {
        continue;
      }
      var valI = ITEMS[i][metric];

      for (var j = i + 1; j < count; j += 1) {
        if (requireUnusedItems && usedItems[j]) {
          continue;
        }
        var pairKey = i + ':' + j;
        if (usedPairs[pairKey]) {
          continue;
        }

        var valJ = ITEMS[j][metric];
        if (valI === valJ) {
          continue;
        }

        var hi = valI > valJ ? valI : valJ;
        var lo = valI > valJ ? valJ : valI;
        var ratio = hi / lo;

        if (ratio >= minRatio && ratio < maxRatio) {
          candidates.push({ i: i, j: j, key: pairKey, ratio: ratio });
        }
      }
    }

    return candidates;
  }

  /**
   * Koostab ühe mängu kõik 10 paari deterministlikult.
   */
  function buildPairs(random) {
    var pairs = [];
    var usedItems = Object.create(null);
    var usedPairs = Object.create(null);
    var firstMetric = random() < 0.5 ? 'price' : 'grams';

    for (var r = 0; r < TOTAL_ROUNDS; r += 1) {
      var metric = r % 2 === 0
        ? firstMetric
        : (firstMetric === 'price' ? 'grams' : 'price');
      var bounds = getDifficultyBounds(r);

      // 1. katse: kasutamata tooted ja täpne raskusvahemik
      var candidates = collectCandidatePairs(
        metric,
        bounds.minRatio,
        bounds.preferredMaxRatio,
        usedItems,
        usedPairs,
        true
      );

      // 2. katse: kasutamata tooted ja ainult alampiir
      if (candidates.length === 0) {
        candidates = collectCandidatePairs(
          metric,
          bounds.minRatio,
          Infinity,
          usedItems,
          usedPairs,
          true
        );
      }

      // 3. katse: unikaalne paar täpses raskusvahemikus
      if (candidates.length === 0) {
        candidates = collectCandidatePairs(
          metric,
          bounds.minRatio,
          bounds.preferredMaxRatio,
          usedItems,
          usedPairs,
          false
        );
      }

      // 4. katse: unikaalne paar vähemalt nõutud alampiiriga
      if (candidates.length === 0) {
        candidates = collectCandidatePairs(
          metric,
          bounds.minRatio,
          Infinity,
          usedItems,
          usedPairs,
          false
        );
      }

      var pickIdx = Math.floor(random() * candidates.length);
      if (pickIdx < 0 || pickIdx >= candidates.length) {
        pickIdx = 0;
      }
      var chosen = candidates[pickIdx];
      usedItems[chosen.i] = true;
      usedItems[chosen.j] = true;
      usedPairs[chosen.key] = true;

      var swapOrder = random() < 0.5;
      var itemA = swapOrder ? ITEMS[chosen.j] : ITEMS[chosen.i];
      var itemB = swapOrder ? ITEMS[chosen.i] : ITEMS[chosen.j];

      pairs.push(
        Object.freeze({
          index: r,
          round: r + 1,
          metric: metric,
          unit: metric === 'price' ? '€' : 'g',
          question: metric === 'price' ? 'Kumb on kallim?' : 'Kumb on raskem?',
          minRatio: bounds.minRatio,
          ratio: chosen.ratio,
          a: itemA,
          b: itemB
        })
      );
    }

    return Object.freeze(pairs);
  }

  /**
   * Loob uue mänguoleku.
   * @param {Object} [options] - { seed, rng, prizes }
   */
  function createGame(options) {
    var opts = options || {};
    var hasSeed = opts.seed !== undefined && opts.seed !== null;
    var hasRng = typeof opts.rng === 'function';

    var resolvedSeed;
    if (hasSeed) {
      resolvedSeed = opts.seed;
    } else if (hasRng) {
      resolvedSeed = 0;
    } else {
      resolvedSeed = ((Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0);
    }

    var random = hasRng ? opts.rng : mulberry32(resolvedSeed);
    var prizes = normalizePrizes(opts.prizes);
    var pairs = buildPairs(random);

    return {
      seed: resolvedSeed,
      totalRounds: TOTAL_ROUNDS,
      roundIndex: 0,
      streak: 0,
      score: 0,
      over: false,
      completed: false,
      prizes: prizes,
      pairs: pairs,
      history: []
    };
  }

  /**
   * Registreerib mängija vastuse ('a' või 'b') aktiivsele paarile.
   * Tagastab { correct, values, over }.
   */
  function answer(game, side) {
    if (!game || typeof game !== 'object' || !Array.isArray(game.pairs)) {
      throw new TypeError('Vigane mänguolek.');
    }
    if (side !== 'a' && side !== 'b') {
      throw new TypeError('Valik peab olema "a" või "b".');
    }
    if (game.over) {
      throw new Error('Mäng on juba lõppenud.');
    }

    var pair = game.pairs[game.roundIndex];
    if (!pair) {
      game.over = true;
      game.completed = true;
      return {
        correct: false,
        values: { a: 0, b: 0 },
        over: true
      };
    }

    var metric = pair.metric;
    var valA = pair.a[metric];
    var valB = pair.b[metric];
    var winner = valA > valB ? 'a' : 'b';
    var correct = side === winner;
    var values = { a: valA, b: valB };

    game.history.push({
      round: pair.round,
      metric: metric,
      side: side,
      winner: winner,
      correct: correct,
      values: values
    });

    if (correct) {
      game.streak += 1;
      game.score = game.streak * POINTS_PER_CORRECT;
      game.roundIndex += 1;
      if (game.roundIndex >= game.pairs.length) {
        game.over = true;
        game.completed = true;
      }
    } else {
      game.over = true;
      game.completed = true;
    }

    return {
      correct: correct,
      values: values,
      over: game.over
    };
  }

  /**
   * Arvutab mängu lõpp- või hetketulemuse ning vastava sooduskoodi.
   */
  function outcome(game) {
    if (!game || typeof game !== 'object') {
      throw new TypeError('Vigane mänguolek.');
    }

    var streak = typeof game.streak === 'number' ? game.streak : 0;
    var score = streak * POINTS_PER_CORRECT;
    var prizes = normalizePrizes(game.prizes);

    var matched = prizes[0];
    for (var i = 0; i < prizes.length; i += 1) {
      if (prizes[i].min <= streak) {
        matched = prizes[i];
      }
    }

    var code = String((matched && matched.code) || 'PICK5');

    return {
      streak: streak,
      score: score,
      label: matched ? matched.label : '-5%',
      prize: matched ? matched.prize : '-5% soodustus kogu kohviku menüült',
      code: code,
      rewardCode: code,
      note: matched ? matched.note : '',
      seed: game.seed,
      completed: Boolean(game.over)
    };
  }

  var AdModules = (root.AdModules = root.AdModules || {});
  AdModules.PickEngine = Object.freeze({
    ITEMS: ITEMS,
    createGame: createGame,
    answer: answer,
    outcome: outcome,
    mulberry32: mulberry32
  });
})(typeof window !== 'undefined' ? window : this);
