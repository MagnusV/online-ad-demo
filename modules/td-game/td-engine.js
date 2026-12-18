(function (root) {
  'use strict';

  var MODULE_ID = 'td-game';
  var TICK_MS = 50;
  var SCHEMA_VERSION = 2;

  var imul = Math.imul || function (a, b) {
    var ah = (a >>> 16) & 0xffff;
    var al = a & 0xffff;
    var bh = (b >>> 16) & 0xffff;
    var bl = b & 0xffff;
    return ((al * bl) + (((ah * bl + al * bh) << 16) >>> 0)) | 0;
  };

  function isFiniteNumber(val) {
    return typeof val === 'number' && isFinite(val);
  }

  function clamp(val, min, max) {
    if (val < min) { return min; }
    if (val > max) { return max; }
    return val;
  }

  function cloneDeep(value) {
    var i, keys, out;
    if (value === null || typeof value !== 'object') {
      return value;
    }
    if (Array.isArray(value)) {
      out = new Array(value.length);
      for (i = 0; i < value.length; i += 1) {
        out[i] = cloneDeep(value[i]);
      }
      return out;
    }
    out = {};
    keys = Object.keys(value);
    for (i = 0; i < keys.length; i += 1) {
      out[keys[i]] = cloneDeep(value[keys[i]]);
    }
    return out;
  }

  function freezeDeep(value) {
    var i, keys;
    if (value === null || typeof value !== 'object') {
      return value;
    }
    if (Array.isArray(value)) {
      for (i = 0; i < value.length; i += 1) {
        freezeDeep(value[i]);
      }
    } else {
      keys = Object.keys(value);
      for (i = 0; i < keys.length; i += 1) {
        freezeDeep(value[keys[i]]);
      }
    }
    return Object.freeze(value);
  }

  /* FNV-1a 32-bitine räsifunktsioon */
  function hashString(input) {
    var str = String(input === undefined || input === null ? '' : input);
    var hash = 2166136261 >>> 0;
    var i;
    for (i = 0; i < str.length; i += 1) {
      hash ^= str.charCodeAt(i);
      hash = imul(hash, 16777619) >>> 0;
    }
    return hash >>> 0;
  }

  function seedToUint32(seed) {
    if (typeof seed === 'number' && isFinite(seed)) {
      return (seed >>> 0) || 1;
    }
    if (typeof seed === 'string' && seed.length > 0) {
      return hashString(seed) || 1;
    }
    return hashString('kaitseliin-vaikimisi-seeme');
  }

  /* Deterministlik mulberry32 PRNG koos oleku lugemise ja taastamisega */
  function mulberry32(seed) {
    var state = (typeof seed === 'number' && isFinite(seed))
      ? (seed >>> 0)
      : seedToUint32(seed);

    var next = function () {
      var t;
      state = (state + 0x6D2B79F5) >>> 0;
      t = state;
      t = imul(t ^ (t >>> 15), t | 1);
      t ^= t + imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    next.getState = function () {
      return state >>> 0;
    };

    next.setState = function (newState) {
      if (isFiniteNumber(newState)) {
        state = newState >>> 0;
      }
    };

    return next;
  }

  var DEFAULT_PRIZES = freezeDeep([
    {
      min: 0,
      label: 'Tubli katse',
      prize: '−5%',
      code: 'TD5',
      note: 'Hea algus! Proovi paigutada tornid raja käänakutesse.'
    },
    {
      min: 4,
      label: 'Kindel kaitsja',
      prize: '−10%',
      code: 'TD10',
      note: 'Kindel kaitse! Mitmed rünnakulained said edukalt tõrjutud.'
    },
    {
      min: 7,
      label: 'Kogenud kaitsja',
      prize: '−15%',
      code: 'TD15',
      note: 'Väga tugev tulemus! Peavõit oli juba käeulatuses.'
    },
    {
      min: 10,
      label: 'Peakaitsja',
      prize: '−25%',
      code: 'PEAAUHIND',
      note: 'Täiuslik kaitse! Kõik kümme lainet said edukalt tõrjutud.'
    }
  ]);

  function normalizePrizes(input) {
    var i, item, cleaned, byMin, keys, out, minVal, label, prize, rawCode, code, note;
    if (!Array.isArray(input) || input.length === 0) {
      return cloneDeep(DEFAULT_PRIZES);
    }

    cleaned = [];
    for (i = 0; i < input.length; i += 1) {
      item = input[i];
      if (!item || typeof item !== 'object') {
        return cloneDeep(DEFAULT_PRIZES);
      }
      if (!isFiniteNumber(item.min) || item.min < 0) {
        return cloneDeep(DEFAULT_PRIZES);
      }
      label = typeof item.label === 'string' ? item.label.trim() : '';
      prize = typeof item.prize === 'string' ? item.prize.trim() : '';
      if (!label || !prize) {
        return cloneDeep(DEFAULT_PRIZES);
      }
      minVal = Math.floor(item.min);
      rawCode = typeof item.code === 'string'
        ? item.code.trim()
        : (typeof item.rewardCode === 'string' ? item.rewardCode.trim() : '');
      code = rawCode || ('TD' + String(Math.max(5, minVal * 2 + 5)));
      note = (typeof item.note === 'string' && item.note.trim())
        ? item.note.trim()
        : (label + ' (' + prize + ')');

      cleaned.push({
        min: minVal,
        label: label,
        prize: prize,
        code: code,
        note: note
      });
    }

    if (cleaned.length === 0) {
      return cloneDeep(DEFAULT_PRIZES);
    }

    cleaned.sort(function (a, b) {
      return a.min - b.min;
    });

    byMin = {};
    for (i = 0; i < cleaned.length; i += 1) {
      byMin[cleaned[i].min] = cleaned[i];
    }

    keys = Object.keys(byMin).sort(function (a, b) {
      return Number(a) - Number(b);
    });

    out = [];
    for (i = 0; i < keys.length; i += 1) {
      out.push(byMin[keys[i]]);
    }

    if (out[0].min > 0) {
      out.unshift(cloneDeep(DEFAULT_PRIZES[0]));
    }

    return out;
  }

  function resolvePrize(wavesCleared, prizesInput) {
    var list = normalizePrizes(prizesInput);
    var score = isFiniteNumber(wavesCleared) ? Math.max(0, Math.floor(wavesCleared)) : 0;
    var chosen = list[0];
    var i;
    for (i = 0; i < list.length; i += 1) {
      if (score >= list[i].min) {
        chosen = list[i];
      }
    }
    return {
      min: chosen.min,
      label: chosen.label,
      prize: chosen.prize,
      code: chosen.code || 'TD5',
      note: chosen.note || chosen.label
    };
  }

  /*
   * ==========================================================================
   * SAAVUTUSTE ANDMETABEL (andmepõhine, ilma localStorage'ita)
   * ==========================================================================
   */
  var ACHIEVEMENTS = freezeDeep([
    {
      id: 'first_blood',
      name: 'Esimene tõrje',
      description: 'Alista oma esimene vaenlane.',
      check: function (stats) {
        return stats.kills >= 1;
      }
    },
    {
      id: 'hunter_50',
      name: 'Kogenud kütt',
      description: 'Alista ühe mängu jooksul vähemalt 50 vaenlast.',
      check: function (stats) {
        return stats.kills >= 50;
      }
    },
    {
      id: 'slayer_150',
      name: 'Rinde kaitsja',
      description: 'Alista ühe mängu jooksul vähemalt 150 vaenlast.',
      check: function (stats) {
        return stats.kills >= 150;
      }
    },
    {
      id: 'no_leak',
      name: 'Ilma lekketa',
      description: 'Võida tase nii, et ükski vaenlane ei pääse kaitseliinist läbi.',
      check: function (stats, outcome) {
        return Boolean(outcome && outcome.completed && outcome.solved && stats.leaks === 0);
      }
    },
    {
      id: 'perfect_3',
      name: 'Kindel müür',
      description: 'Kaitse vähemalt 3 lainet ilma ühegi lekketa.',
      check: function (stats) {
        return stats.perfectWaves >= 3;
      }
    },
    {
      id: 'perfect_5',
      name: 'Murdmata liin',
      description: 'Kaitse vähemalt 5 lainet ilma ühegi lekketa.',
      check: function (stats) {
        return stats.perfectWaves >= 5;
      }
    },
    {
      id: 'math_streak_10',
      name: 'Matemaatik: 10 õiget järjest',
      description: 'Vasta õigesti vähemalt 10 lisaülesandele järjest ilma eksimata.',
      check: function (stats) {
        return (stats.maxCorrectStreak || 0) >= 10;
      }
    },
    {
      id: 'scholar_20',
      name: 'Nutikas strateeg',
      description: 'Vasta mängu jooksul õigesti vähemalt 20 lisaülesandele.',
      check: function (stats) {
        return stats.correctAnswers >= 20;
      }
    },
    {
      id: 'architect_6',
      name: 'Ehitusmeister',
      description: 'Ehita ühe mängu jooksul vähemalt 6 torni.',
      check: function (stats) {
        return stats.towersBuilt >= 6;
      }
    },
    {
      id: 'tier2_master',
      name: 'Spetsialist',
      description: 'Arenda vähemalt üks torn 4. taseme eriharuni.',
      check: function (stats) {
        return stats.maxTowerLevel >= 4 || (Array.isArray(stats.branchesChosen) && stats.branchesChosen.length >= 1);
      }
    },
    {
      id: 'all_branches',
      name: 'Kõik harud',
      description: 'Vali ühe mängu jooksul nii A- kui ka B-haru.',
      check: function (stats) {
        var slots = Array.isArray(stats.branchSlotsChosen) ? stats.branchSlotsChosen : [];
        var chosen = Array.isArray(stats.branchesChosen) ? stats.branchesChosen : [];
        if (slots.indexOf('A') !== -1 && slots.indexOf('B') !== -1) {
          return true;
        }
        return slots.length === 0 && chosen.length >= 2;
      }
    },
    {
      id: 'empty_wallet',
      name: 'Tühi rahakott',
      description: 'Kuluta kõik mündid nii, et kontojäägiks jääb täpselt 0.',
      check: function (stats) {
        return stats.reachedZeroCoins === true || (isFiniteNumber(stats.minCoins) && stats.minCoins === 0);
      }
    },
    {
      id: 'coin_hoarder',
      name: 'Varakamber',
      description: 'Teeni ühe mängu jooksul kokku vähemalt 500 münti.',
      check: function (stats) {
        return stats.coinsEarned >= 500;
      }
    },
    {
      id: 'halfway_hero',
      name: 'Pool teed seljataga',
      description: 'Kaitse ühe mängu jooksul vähemalt 5 lainet.',
      check: function (stats, outcome) {
        var cleared = Math.max(stats.wavesCleared || 0, outcome && isFiniteNumber(outcome.waves) ? outcome.waves : 0);
        return cleared >= 5;
      }
    },
    {
      id: 'full_victory',
      name: 'Kaitseliini meister',
      description: 'Kaitse kõik taseme lained ja võida mäng.',
      check: function (stats, outcome) {
        return Boolean(outcome && outcome.completed && outcome.solved);
      }
    }
  ]);

  /*
   * ==========================================================================
   * KESKNE TASAKAALU- JA ANDMETABEL
   * Kõik tornide, uuenduste, tier2 harude, vaenlaste ja viie taseme arvud
   * asuvad ühes kohas. Olemasolevate üksuste (rapid, heavy, frost, grunt,
   * scout, tank) ja 1. taseme (piiripost) põhiarvud on muutmata.
   * ==========================================================================
   */
  var BALANCE_DATA = freezeDeep({
    /* Tornide arvulised näitajad: baastase, 2 tavauuendust (u1, u2) ning tier2 harud (branchA, branchB) */
    towers: {
      /* 1. Kiire tulega kergetorn (olemasolevad baas- ja uuendusarvud muutmata) */
      rapid: {
        base: { cost: 50, damage: 9, range: 2.3, rate: 2.4 },
        u1: { cost: 45, damage: 14, range: 2.5, rate: 2.8 },
        u2: { cost: 70, damage: 20, range: 2.7, rate: 3.2 },
        branchA: { cost: 110, damage: 24, range: 2.8, rate: 4.8 },
        branchB: { cost: 115, damage: 36, range: 3.4, rate: 2.8, pierceCount: 2, pierceLength: 3.6, pierceWidth: 0.35 }
      },
      /* 2. Aeglane ja tugev kindlusetorn (olemasolevad baas- ja uuendusarvud muutmata) */
      heavy: {
        base: { cost: 75, damage: 34, range: 2.6, rate: 0.75 },
        u1: { cost: 65, damage: 56, range: 2.8, rate: 0.85 },
        u2: { cost: 95, damage: 85, range: 3.1, rate: 0.95 },
        branchA: { cost: 145, damage: 145, range: 3.4, rate: 1.0, stunMs: 350 },
        branchB: { cost: 140, damage: 105, range: 3.2, rate: 0.95, splashRadius: 1.35, splashFactor: 0.65 }
      },
      /* 3. Aeglustav külmalainetorn (olemasolevad baas- ja uuendusarvud muutmata) */
      frost: {
        base: { cost: 55, damage: 5, range: 2.3, rate: 1.4, slowFactor: 0.58, slowMs: 2000, splashRadius: 0.9, splashFactor: 0.6 },
        u1: { cost: 50, damage: 9, range: 2.5, rate: 1.6, slowFactor: 0.48, slowMs: 2400, splashRadius: 1.15, splashFactor: 0.7 },
        u2: { cost: 75, damage: 14, range: 2.8, rate: 1.8, slowFactor: 0.40, slowMs: 2800, splashRadius: 1.35, splashFactor: 0.8 },
        branchA: { cost: 120, damage: 22, range: 3.2, rate: 2.0, slowFactor: 0.30, slowMs: 3400, splashRadius: 1.7, splashFactor: 0.85 },
        branchB: { cost: 125, damage: 30, range: 2.9, rate: 1.7, slowFactor: 0.36, slowMs: 2800, stunMs: 250, splashRadius: 1.25, splashFactor: 0.75 }
      },
      /* 4. Uus torn: Välgujaam (chain - ahellöök läbi lähimate vaenlaste, -25% hüppe kohta) */
      arc: {
        base: { cost: 65, damage: 18, range: 2.4, rate: 1.35, chainCount: 3, jumpRange: 2.2 },
        u1: { cost: 55, damage: 28, range: 2.6, rate: 1.5, chainCount: 3, jumpRange: 2.4 },
        u2: { cost: 85, damage: 40, range: 2.8, rate: 1.65, chainCount: 4, jumpRange: 2.6 },
        branchA: { cost: 130, damage: 52, range: 3.1, rate: 1.85, chainCount: 6, jumpRange: 3.0 },
        branchB: { cost: 135, damage: 74, range: 3.0, rate: 1.55, chainCount: 3, jumpRange: 2.5, stunMs: 220 }
      },
      /* 5. Uus torn: Mürgiprits (poison - ajas tiksuv mürgikahju, mis eirab soomust) */
      toxin: {
        base: { cost: 60, damage: 7, range: 2.3, rate: 1.3, durationMs: 3000, tickMs: 500, damagePerTick: 6 },
        u1: { cost: 55, damage: 12, range: 2.5, rate: 1.45, durationMs: 3500, tickMs: 500, damagePerTick: 10 },
        u2: { cost: 80, damage: 18, range: 2.7, rate: 1.6, durationMs: 4000, tickMs: 500, damagePerTick: 16 },
        branchA: { cost: 125, damage: 24, range: 2.9, rate: 1.7, durationMs: 4500, tickMs: 500, damagePerTick: 22, splashRadius: 1.3, splashFactor: 0.6 },
        branchB: { cost: 130, damage: 32, range: 2.9, rate: 1.8, durationMs: 4500, tickMs: 400, damagePerTick: 24, maxStacks: 2, slowFactor: 0.72, slowMs: 2000 }
      },
      /* 6. Uus torn: Piigipatarei (pierce - sirgjooneliselt mitut vaenlast läbistav kiir) */
      lance: {
        base: { cost: 70, damage: 24, range: 3.0, rate: 0.95, pierceCount: 3, pierceLength: 3.4, pierceWidth: 0.38 },
        u1: { cost: 60, damage: 38, range: 3.2, rate: 1.05, pierceCount: 4, pierceLength: 3.7, pierceWidth: 0.40 },
        u2: { cost: 90, damage: 58, range: 3.5, rate: 1.15, pierceCount: 5, pierceLength: 4.1, pierceWidth: 0.42 },
        branchA: { cost: 135, damage: 82, range: 4.0, rate: 1.3, pierceCount: 8, pierceLength: 4.8, pierceWidth: 0.48 },
        branchB: { cost: 140, damage: 128, range: 3.8, rate: 1.05, pierceCount: 3, pierceLength: 4.2, pierceWidth: 0.40 }
      }
    },

    /* Vaenlaste arvulised näitajad: hp, liikumiskiirus (ruutu/s), tasu, leke, soomus, taastumine (hp/s), lendamine */
    enemies: {
      /* Olemasolevad 3 vaenlast (arvud muutmata) */
      grunt: { hp: 84, speed: 1.3, reward: 6, damage: 1, armor: 0, regen: 0, flying: false },
      scout: { hp: 52, speed: 2.15, reward: 5, damage: 1, armor: 0, regen: 0, flying: false },
      tank: { hp: 270, speed: 0.85, reward: 12, damage: 1, armor: 0, regen: 0, flying: false },
      /* Uued 3 vaenlast */
      plated: { hp: 155, speed: 1.0, reward: 9, damage: 1, armor: 8, regen: 0, flying: false },
      mender: { hp: 130, speed: 1.15, reward: 9, damage: 1, armor: 0, regen: 12, flying: false },
      glider: { hp: 72, speed: 1.55, reward: 8, damage: 1, armor: 0, regen: 0, flying: true }
    },

    /* Sünergia: kui vaenlasel on nõutud olekuefekt (requires) aktiivne, saab selle torni (tower) kahju kordajaga.
       arc vs aeglustatud: +40%, frost vs mürgitatud: +25%. Ainult andmed, loogika loeb seda nimekirja. */
    synergy: [
      { tower: 'arc', requires: 'slow', multiplier: 1.4 },
      { tower: 'frost', requires: 'poison', multiplier: 1.25 }
    ],

    /* Tähed: 1 = tase läbitud, 2 = elusid alles vähemalt livesRatio, 3 = lisaks ühtegi torni pole müüdud */
    stars: {
      livesRatio: 0.7
    },

    /* Lainete eelvaade: millised vaenlase omadused saavad märke */
    preview: {
      defaultCount: 3
    },

    /* 1. taseme majandus- ja ruudustikuparameetrid (arvud muutmata) */
    level1: {
      gridW: 12,
      gridH: 8,
      startCoins: 110,
      startLives: 10,
      sellRefundRatio: 0.7,
      passiveIntervalMs: 2500,
      passiveCoins: 9
    },

    /* Tasemete 2 kuni 5 majandus- ja ruudustikuparameetrid */
    levels: {
      kivisild: {
        gridW: 12,
        gridH: 8,
        startCoins: 125,
        startLives: 10,
        sellRefundRatio: 0.7,
        passiveIntervalMs: 2500,
        passiveCoins: 9
      },
      lahkmekula: {
        gridW: 12,
        gridH: 8,
        startCoins: 135,
        startLives: 10,
        sellRefundRatio: 0.7,
        passiveIntervalMs: 2500,
        passiveCoins: 10
      },
      tuuleharja: {
        gridW: 13,
        gridH: 8,
        startCoins: 140,
        startLives: 10,
        sellRefundRatio: 0.7,
        passiveIntervalMs: 2500,
        passiveCoins: 10
      },
      raudkants: {
        gridW: 14,
        gridH: 8,
        startCoins: 150,
        startLives: 10,
        sellRefundRatio: 0.7,
        passiveIntervalMs: 2500,
        passiveCoins: 11,
        bossHpMultiplier: 8
      }
    }
  });

  /* Ühine 6 tornitüübi kataloog kõigile tasemetele */
  var SHARED_TOWER_TYPES = freezeDeep([
    {
      id: 'rapid',
      name: 'Valvetorn',
      description: 'Kiire tulega kergetorn parvede tõrjumiseks.',
      cost: BALANCE_DATA.towers.rapid.base.cost,
      damage: BALANCE_DATA.towers.rapid.base.damage,
      range: BALANCE_DATA.towers.rapid.base.range,
      rate: BALANCE_DATA.towers.rapid.base.rate,
      effects: [],
      upgrades: [
        {
          cost: BALANCE_DATA.towers.rapid.u1.cost,
          damage: BALANCE_DATA.towers.rapid.u1.damage,
          range: BALANCE_DATA.towers.rapid.u1.range,
          rate: BALANCE_DATA.towers.rapid.u1.rate,
          effects: []
        },
        {
          cost: BALANCE_DATA.towers.rapid.u2.cost,
          damage: BALANCE_DATA.towers.rapid.u2.damage,
          range: BALANCE_DATA.towers.rapid.u2.range,
          rate: BALANCE_DATA.towers.rapid.u2.rate,
          effects: []
        }
      ],
      tier2: {
        A: {
          id: 'rapid_a',
          name: 'Tormivalvur',
          description: 'Ülikiire tulega valangutorn tihedate parvede vastu.',
          cost: BALANCE_DATA.towers.rapid.branchA.cost,
          damage: BALANCE_DATA.towers.rapid.branchA.damage,
          range: BALANCE_DATA.towers.rapid.branchA.range,
          rate: BALANCE_DATA.towers.rapid.branchA.rate,
          effects: []
        },
        B: {
          id: 'rapid_b',
          name: 'Täpsusvalvur',
          description: 'Kauge ulatusega raskem lask, mis läbistab kahte sihtmärki.',
          cost: BALANCE_DATA.towers.rapid.branchB.cost,
          damage: BALANCE_DATA.towers.rapid.branchB.damage,
          range: BALANCE_DATA.towers.rapid.branchB.range,
          rate: BALANCE_DATA.towers.rapid.branchB.rate,
          effects: [
            {
              type: 'pierce',
              count: BALANCE_DATA.towers.rapid.branchB.pierceCount,
              length: BALANCE_DATA.towers.rapid.branchB.pierceLength,
              width: BALANCE_DATA.towers.rapid.branchB.pierceWidth
            }
          ]
        }
      }
    },
    {
      id: 'heavy',
      name: 'Raskekahur',
      description: 'Aeglane, kuid purustava lasuga kindlusetorn.',
      cost: BALANCE_DATA.towers.heavy.base.cost,
      damage: BALANCE_DATA.towers.heavy.base.damage,
      range: BALANCE_DATA.towers.heavy.base.range,
      rate: BALANCE_DATA.towers.heavy.base.rate,
      effects: [],
      upgrades: [
        {
          cost: BALANCE_DATA.towers.heavy.u1.cost,
          damage: BALANCE_DATA.towers.heavy.u1.damage,
          range: BALANCE_DATA.towers.heavy.u1.range,
          rate: BALANCE_DATA.towers.heavy.u1.rate,
          effects: []
        },
        {
          cost: BALANCE_DATA.towers.heavy.u2.cost,
          damage: BALANCE_DATA.towers.heavy.u2.damage,
          range: BALANCE_DATA.towers.heavy.u2.range,
          rate: BALANCE_DATA.towers.heavy.u2.rate,
          effects: []
        }
      ],
      tier2: {
        A: {
          id: 'heavy_a',
          name: 'Piiramiskahur',
          description: 'Purustav üksiklask, mis uimastab sihtmärgi hetkeks.',
          cost: BALANCE_DATA.towers.heavy.branchA.cost,
          damage: BALANCE_DATA.towers.heavy.branchA.damage,
          range: BALANCE_DATA.towers.heavy.branchA.range,
          rate: BALANCE_DATA.towers.heavy.branchA.rate,
          effects: [
            { type: 'stun', durationMs: BALANCE_DATA.towers.heavy.branchA.stunMs }
          ]
        },
        B: {
          id: 'heavy_b',
          name: 'Killukahur',
          description: 'Plahvatav mürsk, mis kahjustab kogu vaenlaste rühma.',
          cost: BALANCE_DATA.towers.heavy.branchB.cost,
          damage: BALANCE_DATA.towers.heavy.branchB.damage,
          range: BALANCE_DATA.towers.heavy.branchB.range,
          rate: BALANCE_DATA.towers.heavy.branchB.rate,
          effects: [
            {
              type: 'splash',
              radius: BALANCE_DATA.towers.heavy.branchB.splashRadius,
              factor: BALANCE_DATA.towers.heavy.branchB.splashFactor
            }
          ]
        }
      }
    },
    {
      id: 'frost',
      name: 'Pakasetorn',
      description: 'Aeglustab vaenlasi külmalainega.',
      cost: BALANCE_DATA.towers.frost.base.cost,
      damage: BALANCE_DATA.towers.frost.base.damage,
      range: BALANCE_DATA.towers.frost.base.range,
      rate: BALANCE_DATA.towers.frost.base.rate,
      effects: [
        {
          type: 'slow',
          factor: BALANCE_DATA.towers.frost.base.slowFactor,
          durationMs: BALANCE_DATA.towers.frost.base.slowMs
        },
        {
          type: 'splash',
          radius: BALANCE_DATA.towers.frost.base.splashRadius,
          factor: BALANCE_DATA.towers.frost.base.splashFactor
        }
      ],
      upgrades: [
        {
          cost: BALANCE_DATA.towers.frost.u1.cost,
          damage: BALANCE_DATA.towers.frost.u1.damage,
          range: BALANCE_DATA.towers.frost.u1.range,
          rate: BALANCE_DATA.towers.frost.u1.rate,
          effects: [
            {
              type: 'slow',
              factor: BALANCE_DATA.towers.frost.u1.slowFactor,
              durationMs: BALANCE_DATA.towers.frost.u1.slowMs
            },
            {
              type: 'splash',
              radius: BALANCE_DATA.towers.frost.u1.splashRadius,
              factor: BALANCE_DATA.towers.frost.u1.splashFactor
            }
          ]
        },
        {
          cost: BALANCE_DATA.towers.frost.u2.cost,
          damage: BALANCE_DATA.towers.frost.u2.damage,
          range: BALANCE_DATA.towers.frost.u2.range,
          rate: BALANCE_DATA.towers.frost.u2.rate,
          effects: [
            {
              type: 'slow',
              factor: BALANCE_DATA.towers.frost.u2.slowFactor,
              durationMs: BALANCE_DATA.towers.frost.u2.slowMs
            },
            {
              type: 'splash',
              radius: BALANCE_DATA.towers.frost.u2.splashRadius,
              factor: BALANCE_DATA.towers.frost.u2.splashFactor
            }
          ]
        }
      ],
      tier2: {
        A: {
          id: 'frost_a',
          name: 'Lumetorm',
          description: 'Laia ulatusega sügavkülm, mis pidurdab suuri rühmi.',
          cost: BALANCE_DATA.towers.frost.branchA.cost,
          damage: BALANCE_DATA.towers.frost.branchA.damage,
          range: BALANCE_DATA.towers.frost.branchA.range,
          rate: BALANCE_DATA.towers.frost.branchA.rate,
          effects: [
            {
              type: 'slow',
              factor: BALANCE_DATA.towers.frost.branchA.slowFactor,
              durationMs: BALANCE_DATA.towers.frost.branchA.slowMs
            },
            {
              type: 'splash',
              radius: BALANCE_DATA.towers.frost.branchA.splashRadius,
              factor: BALANCE_DATA.towers.frost.branchA.splashFactor
            }
          ]
        },
        B: {
          id: 'frost_b',
          name: 'Jäävangla',
          description: 'Jäine lööklaine, mis aeglustab ja hetkeks külmutab paigale.',
          cost: BALANCE_DATA.towers.frost.branchB.cost,
          damage: BALANCE_DATA.towers.frost.branchB.damage,
          range: BALANCE_DATA.towers.frost.branchB.range,
          rate: BALANCE_DATA.towers.frost.branchB.rate,
          effects: [
            {
              type: 'slow',
              factor: BALANCE_DATA.towers.frost.branchB.slowFactor,
              durationMs: BALANCE_DATA.towers.frost.branchB.slowMs
            },
            {
              type: 'stun',
              durationMs: BALANCE_DATA.towers.frost.branchB.stunMs
            },
            {
              type: 'splash',
              radius: BALANCE_DATA.towers.frost.branchB.splashRadius,
              factor: BALANCE_DATA.towers.frost.branchB.splashFactor
            }
          ]
        }
      }
    },
    {
      id: 'arc',
      name: 'Välgujaam',
      description: 'Tulistab välgukaare, mis hüppab järjest lähimatele vaenlastele.',
      cost: BALANCE_DATA.towers.arc.base.cost,
      damage: BALANCE_DATA.towers.arc.base.damage,
      range: BALANCE_DATA.towers.arc.base.range,
      rate: BALANCE_DATA.towers.arc.base.rate,
      effects: [
        {
          type: 'chain',
          count: BALANCE_DATA.towers.arc.base.chainCount,
          jumpRange: BALANCE_DATA.towers.arc.base.jumpRange
        }
      ],
      upgrades: [
        {
          cost: BALANCE_DATA.towers.arc.u1.cost,
          damage: BALANCE_DATA.towers.arc.u1.damage,
          range: BALANCE_DATA.towers.arc.u1.range,
          rate: BALANCE_DATA.towers.arc.u1.rate,
          effects: [
            {
              type: 'chain',
              count: BALANCE_DATA.towers.arc.u1.chainCount,
              jumpRange: BALANCE_DATA.towers.arc.u1.jumpRange
            }
          ]
        },
        {
          cost: BALANCE_DATA.towers.arc.u2.cost,
          damage: BALANCE_DATA.towers.arc.u2.damage,
          range: BALANCE_DATA.towers.arc.u2.range,
          rate: BALANCE_DATA.towers.arc.u2.rate,
          effects: [
            {
              type: 'chain',
              count: BALANCE_DATA.towers.arc.u2.chainCount,
              jumpRange: BALANCE_DATA.towers.arc.u2.jumpRange
            }
          ]
        }
      ],
      tier2: {
        A: {
          id: 'arc_a',
          name: 'Kõrgpingevõrk',
          description: 'Ahelvälk hüppab kuni kuue vaenlase vahel pikal distantsil.',
          cost: BALANCE_DATA.towers.arc.branchA.cost,
          damage: BALANCE_DATA.towers.arc.branchA.damage,
          range: BALANCE_DATA.towers.arc.branchA.range,
          rate: BALANCE_DATA.towers.arc.branchA.rate,
          effects: [
            {
              type: 'chain',
              count: BALANCE_DATA.towers.arc.branchA.chainCount,
              jumpRange: BALANCE_DATA.towers.arc.branchA.jumpRange
            }
          ]
        },
        B: {
          id: 'arc_b',
          name: 'Pikselöök',
          description: 'Võimas elektrilöök suurema kahju ja lühikese šokiga.',
          cost: BALANCE_DATA.towers.arc.branchB.cost,
          damage: BALANCE_DATA.towers.arc.branchB.damage,
          range: BALANCE_DATA.towers.arc.branchB.range,
          rate: BALANCE_DATA.towers.arc.branchB.rate,
          effects: [
            {
              type: 'chain',
              count: BALANCE_DATA.towers.arc.branchB.chainCount,
              jumpRange: BALANCE_DATA.towers.arc.branchB.jumpRange
            },
            {
              type: 'stun',
              durationMs: BALANCE_DATA.towers.arc.branchB.stunMs
            }
          ]
        }
      }
    },
    {
      id: 'toxin',
      name: 'Mürgiprits',
      description: 'Külvab mürki, mis teeb püsivat ajakahju ja eirab soomust.',
      cost: BALANCE_DATA.towers.toxin.base.cost,
      damage: BALANCE_DATA.towers.toxin.base.damage,
      range: BALANCE_DATA.towers.toxin.base.range,
      rate: BALANCE_DATA.towers.toxin.base.rate,
      effects: [
        {
          type: 'poison',
          durationMs: BALANCE_DATA.towers.toxin.base.durationMs,
          tickMs: BALANCE_DATA.towers.toxin.base.tickMs,
          damagePerTick: BALANCE_DATA.towers.toxin.base.damagePerTick
        }
      ],
      upgrades: [
        {
          cost: BALANCE_DATA.towers.toxin.u1.cost,
          damage: BALANCE_DATA.towers.toxin.u1.damage,
          range: BALANCE_DATA.towers.toxin.u1.range,
          rate: BALANCE_DATA.towers.toxin.u1.rate,
          effects: [
            {
              type: 'poison',
              durationMs: BALANCE_DATA.towers.toxin.u1.durationMs,
              tickMs: BALANCE_DATA.towers.toxin.u1.tickMs,
              damagePerTick: BALANCE_DATA.towers.toxin.u1.damagePerTick
            }
          ]
        },
        {
          cost: BALANCE_DATA.towers.toxin.u2.cost,
          damage: BALANCE_DATA.towers.toxin.u2.damage,
          range: BALANCE_DATA.towers.toxin.u2.range,
          rate: BALANCE_DATA.towers.toxin.u2.rate,
          effects: [
            {
              type: 'poison',
              durationMs: BALANCE_DATA.towers.toxin.u2.durationMs,
              tickMs: BALANCE_DATA.towers.toxin.u2.tickMs,
              damagePerTick: BALANCE_DATA.towers.toxin.u2.damagePerTick
            }
          ]
        }
      ],
      tier2: {
        A: {
          id: 'toxin_a',
          name: 'Katkupilv',
          description: 'Mürgipilv levib plahvatusena korraga mitmele vaenlasele.',
          cost: BALANCE_DATA.towers.toxin.branchA.cost,
          damage: BALANCE_DATA.towers.toxin.branchA.damage,
          range: BALANCE_DATA.towers.toxin.branchA.range,
          rate: BALANCE_DATA.towers.toxin.branchA.rate,
          effects: [
            {
              type: 'poison',
              durationMs: BALANCE_DATA.towers.toxin.branchA.durationMs,
              tickMs: BALANCE_DATA.towers.toxin.branchA.tickMs,
              damagePerTick: BALANCE_DATA.towers.toxin.branchA.damagePerTick
            },
            {
              type: 'splash',
              radius: BALANCE_DATA.towers.toxin.branchA.splashRadius,
              factor: BALANCE_DATA.towers.toxin.branchA.splashFactor
            }
          ]
        },
        B: {
          id: 'toxin_b',
          name: 'Söövitaja',
          description: 'Kahekordselt kuhjuv hape, mis aeglustab sitkeid vastaseid.',
          cost: BALANCE_DATA.towers.toxin.branchB.cost,
          damage: BALANCE_DATA.towers.toxin.branchB.damage,
          range: BALANCE_DATA.towers.toxin.branchB.range,
          rate: BALANCE_DATA.towers.toxin.branchB.rate,
          effects: [
            {
              type: 'poison',
              durationMs: BALANCE_DATA.towers.toxin.branchB.durationMs,
              tickMs: BALANCE_DATA.towers.toxin.branchB.tickMs,
              damagePerTick: BALANCE_DATA.towers.toxin.branchB.damagePerTick,
              maxStacks: BALANCE_DATA.towers.toxin.branchB.maxStacks
            },
            {
              type: 'slow',
              factor: BALANCE_DATA.towers.toxin.branchB.slowFactor,
              durationMs: BALANCE_DATA.towers.toxin.branchB.slowMs
            }
          ]
        }
      }
    },
    {
      id: 'lance',
      name: 'Piigipatarei',
      description: 'Kauge ulatusega sirglask, mis läbistab mitut vaenlast reas.',
      cost: BALANCE_DATA.towers.lance.base.cost,
      damage: BALANCE_DATA.towers.lance.base.damage,
      range: BALANCE_DATA.towers.lance.base.range,
      rate: BALANCE_DATA.towers.lance.base.rate,
      effects: [
        {
          type: 'pierce',
          count: BALANCE_DATA.towers.lance.base.pierceCount,
          length: BALANCE_DATA.towers.lance.base.pierceLength,
          width: BALANCE_DATA.towers.lance.base.pierceWidth
        }
      ],
      upgrades: [
        {
          cost: BALANCE_DATA.towers.lance.u1.cost,
          damage: BALANCE_DATA.towers.lance.u1.damage,
          range: BALANCE_DATA.towers.lance.u1.range,
          rate: BALANCE_DATA.towers.lance.u1.rate,
          effects: [
            {
              type: 'pierce',
              count: BALANCE_DATA.towers.lance.u1.pierceCount,
              length: BALANCE_DATA.towers.lance.u1.pierceLength,
              width: BALANCE_DATA.towers.lance.u1.pierceWidth
            }
          ]
        },
        {
          cost: BALANCE_DATA.towers.lance.u2.cost,
          damage: BALANCE_DATA.towers.lance.u2.damage,
          range: BALANCE_DATA.towers.lance.u2.range,
          rate: BALANCE_DATA.towers.lance.u2.rate,
          effects: [
            {
              type: 'pierce',
              count: BALANCE_DATA.towers.lance.u2.pierceCount,
              length: BALANCE_DATA.towers.lance.u2.pierceLength,
              width: BALANCE_DATA.towers.lance.u2.pierceWidth
            }
          ]
        }
      ],
      tier2: {
        A: {
          id: 'lance_a',
          name: 'Valgusoda',
          description: 'Pikk energiakiir läbistab sirgel kuni kaheksat vaenlast.',
          cost: BALANCE_DATA.towers.lance.branchA.cost,
          damage: BALANCE_DATA.towers.lance.branchA.damage,
          range: BALANCE_DATA.towers.lance.branchA.range,
          rate: BALANCE_DATA.towers.lance.branchA.rate,
          effects: [
            {
              type: 'pierce',
              count: BALANCE_DATA.towers.lance.branchA.pierceCount,
              length: BALANCE_DATA.towers.lance.branchA.pierceLength,
              width: BALANCE_DATA.towers.lance.branchA.pierceWidth
            }
          ]
        },
        B: {
          id: 'lance_b',
          name: 'Soomusemurdja',
          description: 'Üliraske piigilask soomustatud vastaste purustamiseks.',
          cost: BALANCE_DATA.towers.lance.branchB.cost,
          damage: BALANCE_DATA.towers.lance.branchB.damage,
          range: BALANCE_DATA.towers.lance.branchB.range,
          rate: BALANCE_DATA.towers.lance.branchB.rate,
          effects: [
            {
              type: 'pierce',
              count: BALANCE_DATA.towers.lance.branchB.pierceCount,
              length: BALANCE_DATA.towers.lance.branchB.pierceLength,
              width: BALANCE_DATA.towers.lance.branchB.pierceWidth
            }
          ]
        }
      }
    }
  ]);

  /* Ühine 6 vaenlasetüübi kataloog kõigile tasemetele */
  var SHARED_ENEMY_TYPES = freezeDeep([
    {
      id: 'grunt',
      name: 'Ründaja',
      hp: BALANCE_DATA.enemies.grunt.hp,
      speed: BALANCE_DATA.enemies.grunt.speed,
      reward: BALANCE_DATA.enemies.grunt.reward,
      damage: BALANCE_DATA.enemies.grunt.damage,
      armor: BALANCE_DATA.enemies.grunt.armor,
      regen: BALANCE_DATA.enemies.grunt.regen,
      flying: BALANCE_DATA.enemies.grunt.flying
    },
    {
      id: 'scout',
      name: 'Luuraja',
      hp: BALANCE_DATA.enemies.scout.hp,
      speed: BALANCE_DATA.enemies.scout.speed,
      reward: BALANCE_DATA.enemies.scout.reward,
      damage: BALANCE_DATA.enemies.scout.damage,
      armor: BALANCE_DATA.enemies.scout.armor,
      regen: BALANCE_DATA.enemies.scout.regen,
      flying: BALANCE_DATA.enemies.scout.flying
    },
    {
      id: 'tank',
      name: 'Soomuk',
      hp: BALANCE_DATA.enemies.tank.hp,
      speed: BALANCE_DATA.enemies.tank.speed,
      reward: BALANCE_DATA.enemies.tank.reward,
      damage: BALANCE_DATA.enemies.tank.damage,
      armor: BALANCE_DATA.enemies.tank.armor,
      regen: BALANCE_DATA.enemies.tank.regen,
      flying: BALANCE_DATA.enemies.tank.flying
    },
    {
      id: 'plated',
      name: 'Kilbikandja',
      hp: BALANCE_DATA.enemies.plated.hp,
      speed: BALANCE_DATA.enemies.plated.speed,
      reward: BALANCE_DATA.enemies.plated.reward,
      damage: BALANCE_DATA.enemies.plated.damage,
      armor: BALANCE_DATA.enemies.plated.armor,
      regen: BALANCE_DATA.enemies.plated.regen,
      flying: BALANCE_DATA.enemies.plated.flying
    },
    {
      id: 'mender',
      name: 'Taastaja',
      hp: BALANCE_DATA.enemies.mender.hp,
      speed: BALANCE_DATA.enemies.mender.speed,
      reward: BALANCE_DATA.enemies.mender.reward,
      damage: BALANCE_DATA.enemies.mender.damage,
      armor: BALANCE_DATA.enemies.mender.armor,
      regen: BALANCE_DATA.enemies.mender.regen,
      flying: BALANCE_DATA.enemies.mender.flying
    },
    {
      id: 'glider',
      name: 'Liugur',
      hp: BALANCE_DATA.enemies.glider.hp,
      speed: BALANCE_DATA.enemies.glider.speed,
      reward: BALANCE_DATA.enemies.glider.reward,
      damage: BALANCE_DATA.enemies.glider.damage,
      armor: BALANCE_DATA.enemies.glider.armor,
      regen: BALANCE_DATA.enemies.glider.regen,
      flying: BALANCE_DATA.enemies.glider.flying
    }
  ]);

  /* Taseme raskuse tõus: laine hp kasvab lineaarselt 1.0-kordsest K-kordseni (K on tasemeti, robotitega häälestatud) */
  var LEVEL_HP_RAMP = freezeDeep({
    piiripost: 7,
    kivisild: 16,
    lahkmekula: 17,
    tuuleharja: 8,
    raudkants: 18
  });

  function applyHpRamp(level) {
    var k = LEVEL_HP_RAMP[level.id];
    var last = level.waves.length - 1;
    var i;
    if (!isFiniteNumber(k) || last < 1) {
      return level;
    }
    for (i = 0; i <= last; i += 1) {
      level.waves[i].hpMultiplier = level.waves[i].hpMultiplier * (1 + (k - 1) * (i / last));
    }
    return level;
  }

  var DEFAULT_LEVELS = freezeDeep([
    /* Tase 1: olemasolev algtase, kõik mänguarvud muutmata */
    {
      id: 'piiripost',
      name: 'Piiripost',
      unlockAfter: null,
      difficulty: 1,
      grid: { w: BALANCE_DATA.level1.gridW, h: BALANCE_DATA.level1.gridH },
      path: [
        { x: 0, y: 1 },
        { x: 4, y: 1 },
        { x: 4, y: 6 },
        { x: 8, y: 6 },
        { x: 8, y: 2 },
        { x: 11, y: 2 }
      ],
      buildSpots: [
        { x: 1, y: 0 },
        { x: 3, y: 2 },
        { x: 5, y: 2 },
        { x: 3, y: 5 },
        { x: 5, y: 5 },
        { x: 6, y: 4 },
        { x: 7, y: 5 },
        { x: 6, y: 7 },
        { x: 7, y: 3 },
        { x: 9, y: 3 },
        { x: 9, y: 5 },
        { x: 10, y: 1 }
      ],
      startCoins: BALANCE_DATA.level1.startCoins,
      startLives: BALANCE_DATA.level1.startLives,
      sellRefundRatio: BALANCE_DATA.level1.sellRefundRatio,
      passiveIncome: {
        intervalMs: BALANCE_DATA.level1.passiveIntervalMs,
        coins: BALANCE_DATA.level1.passiveCoins
      },
      towerTypes: cloneDeep(SHARED_TOWER_TYPES),
      enemyTypes: cloneDeep(SHARED_ENEMY_TYPES),
      waves: [
        {
          hpMultiplier: 1.0,
          groups: [
            { enemy: 'grunt', count: 6, gap: 1100, delay: 0 }
          ]
        },
        {
          hpMultiplier: 1.15,
          groups: [
            { enemy: 'grunt', count: 8, gap: 950, delay: 0 }
          ]
        },
        {
          hpMultiplier: 1.3,
          groups: [
            { enemy: 'grunt', count: 6, gap: 850, delay: 0 },
            { enemy: 'scout', count: 6, gap: 650, delay: 3500 }
          ]
        },
        {
          hpMultiplier: 1.5,
          groups: [
            { enemy: 'grunt', count: 7, gap: 800, delay: 0 },
            { enemy: 'tank', count: 2, gap: 1600, delay: 2500 },
            { enemy: 'scout', count: 7, gap: 600, delay: 5000 }
          ]
        },
        {
          hpMultiplier: 1.7,
          groups: [
            { enemy: 'grunt', count: 8, gap: 750, delay: 0 },
            { enemy: 'tank', count: 3, gap: 1500, delay: 2000 },
            { enemy: 'scout', count: 8, gap: 550, delay: 5500 }
          ]
        },
        {
          hpMultiplier: 1.95,
          groups: [
            { enemy: 'grunt', count: 10, gap: 700, delay: 0 },
            { enemy: 'tank', count: 4, gap: 1400, delay: 2000 },
            { enemy: 'scout', count: 10, gap: 500, delay: 6000 }
          ]
        },
        {
          hpMultiplier: 2.25,
          groups: [
            { enemy: 'grunt', count: 11, gap: 650, delay: 0 },
            { enemy: 'tank', count: 5, gap: 1350, delay: 1800 },
            { enemy: 'scout', count: 12, gap: 480, delay: 5500 }
          ]
        },
        {
          hpMultiplier: 2.65,
          groups: [
            { enemy: 'grunt', count: 12, gap: 620, delay: 0 },
            { enemy: 'tank', count: 7, gap: 1250, delay: 1500 },
            { enemy: 'scout', count: 14, gap: 450, delay: 5500 }
          ]
        },
        {
          hpMultiplier: 3.1,
          groups: [
            { enemy: 'grunt', count: 14, gap: 580, delay: 0 },
            { enemy: 'tank', count: 8, gap: 1150, delay: 1500 },
            { enemy: 'scout', count: 16, gap: 420, delay: 5000 }
          ]
        },
        {
          hpMultiplier: 3.6,
          groups: [
            { enemy: 'grunt', count: 15, gap: 540, delay: 0 },
            { enemy: 'tank', count: 10, gap: 1050, delay: 1200 },
            { enemy: 'scout', count: 18, gap: 380, delay: 5000 }
          ]
        }
      ]
    },

    /* Tase 2: Kivisild - kiired luurajad ja soomustatud kilbikandjad (plated) */
    {
      id: 'kivisild',
      name: 'Kivisild',
      unlockAfter: 'piiripost',
      difficulty: 2,
      grid: { w: BALANCE_DATA.levels.kivisild.gridW, h: BALANCE_DATA.levels.kivisild.gridH },
      path: [
        { x: 0, y: 6 },
        { x: 3, y: 6 },
        { x: 3, y: 1 },
        { x: 6, y: 1 },
        { x: 6, y: 5 },
        { x: 9, y: 5 },
        { x: 9, y: 2 },
        { x: 11, y: 2 }
      ],
      buildSpots: [
        { x: 2, y: 5 },
        { x: 2, y: 3 },
        { x: 4, y: 2 },
        { x: 5, y: 2 },
        { x: 4, y: 4 },
        { x: 5, y: 4 },
        { x: 4, y: 6 },
        { x: 7, y: 4 },
        { x: 8, y: 4 },
        { x: 7, y: 2 },
        { x: 8, y: 6 },
        { x: 10, y: 3 }
      ],
      startCoins: BALANCE_DATA.levels.kivisild.startCoins,
      startLives: BALANCE_DATA.levels.kivisild.startLives,
      sellRefundRatio: BALANCE_DATA.levels.kivisild.sellRefundRatio,
      passiveIncome: {
        intervalMs: BALANCE_DATA.levels.kivisild.passiveIntervalMs,
        coins: BALANCE_DATA.levels.kivisild.passiveCoins
      },
      towerTypes: cloneDeep(SHARED_TOWER_TYPES),
      enemyTypes: cloneDeep(SHARED_ENEMY_TYPES),
      waves: [
        {
          hpMultiplier: 1.0,
          groups: [
            { enemy: 'grunt', count: 6, gap: 1000, delay: 0 },
            { enemy: 'scout', count: 3, gap: 750, delay: 3200 }
          ]
        },
        {
          hpMultiplier: 1.1,
          groups: [
            { enemy: 'scout', count: 7, gap: 650, delay: 0 },
            { enemy: 'grunt', count: 5, gap: 900, delay: 2400 }
          ]
        },
        {
          hpMultiplier: 1.2,
          groups: [
            { enemy: 'plated', count: 3, gap: 1400, delay: 0 },
            { enemy: 'scout', count: 6, gap: 620, delay: 2200 }
          ]
        },
        {
          hpMultiplier: 1.35,
          groups: [
            { enemy: 'grunt', count: 7, gap: 800, delay: 0 },
            { enemy: 'plated', count: 4, gap: 1300, delay: 1800 },
            { enemy: 'scout', count: 7, gap: 580, delay: 4800 }
          ]
        },
        {
          hpMultiplier: 1.5,
          groups: [
            { enemy: 'plated', count: 5, gap: 1250, delay: 0 },
            { enemy: 'scout', count: 9, gap: 540, delay: 2500 },
            { enemy: 'grunt', count: 6, gap: 750, delay: 5200 }
          ]
        },
        {
          hpMultiplier: 1.7,
          groups: [
            { enemy: 'grunt', count: 7, gap: 720, delay: 0 },
            { enemy: 'plated', count: 5, gap: 1200, delay: 1800 },
            { enemy: 'tank', count: 2, gap: 1700, delay: 3800 },
            { enemy: 'scout', count: 8, gap: 520, delay: 5600 }
          ]
        },
        {
          hpMultiplier: 1.9,
          groups: [
            { enemy: 'plated', count: 6, gap: 1150, delay: 0 },
            { enemy: 'scout', count: 11, gap: 480, delay: 2200 },
            { enemy: 'tank', count: 2, gap: 1600, delay: 4800 }
          ]
        },
        {
          hpMultiplier: 2.15,
          groups: [
            { enemy: 'grunt', count: 8, gap: 680, delay: 0 },
            { enemy: 'plated', count: 6, gap: 1100, delay: 1500 },
            { enemy: 'tank', count: 3, gap: 1500, delay: 3600 },
            { enemy: 'scout', count: 10, gap: 460, delay: 5800 }
          ]
        },
        {
          hpMultiplier: 2.35,
          groups: [
            { enemy: 'plated', count: 7, gap: 1050, delay: 0 },
            { enemy: 'tank', count: 3, gap: 1450, delay: 2400 },
            { enemy: 'scout', count: 12, gap: 440, delay: 4600 },
            { enemy: 'grunt', count: 8, gap: 620, delay: 6200 }
          ]
        },
        {
          hpMultiplier: 2.55,
          groups: [
            { enemy: 'grunt', count: 8, gap: 600, delay: 0 },
            { enemy: 'plated', count: 7, gap: 1000, delay: 1400 },
            { enemy: 'tank', count: 4, gap: 1400, delay: 3400 },
            { enemy: 'scout', count: 12, gap: 420, delay: 5600 }
          ]
        }
      ]
    },

    /* Tase 3: Lahkmeküla - kaks ühinevat rada (paths) ja taastuvad vaenlased (mender) */
    {
      id: 'lahkmekula',
      name: 'Lahkmeküla',
      unlockAfter: 'kivisild',
      difficulty: 3,
      grid: { w: BALANCE_DATA.levels.lahkmekula.gridW, h: BALANCE_DATA.levels.lahkmekula.gridH },
      path: [
        { x: 0, y: 1 },
        { x: 4, y: 1 },
        { x: 4, y: 4 },
        { x: 7, y: 4 },
        { x: 7, y: 1 },
        { x: 10, y: 1 },
        { x: 10, y: 5 },
        { x: 11, y: 5 }
      ],
      paths: [
        [
          { x: 0, y: 1 },
          { x: 4, y: 1 },
          { x: 4, y: 4 },
          { x: 7, y: 4 },
          { x: 7, y: 1 },
          { x: 10, y: 1 },
          { x: 10, y: 5 },
          { x: 11, y: 5 }
        ],
        [
          { x: 0, y: 6 },
          { x: 4, y: 6 },
          { x: 4, y: 4 },
          { x: 7, y: 4 },
          { x: 7, y: 1 },
          { x: 10, y: 1 },
          { x: 10, y: 5 },
          { x: 11, y: 5 }
        ]
      ],
      buildSpots: [
        { x: 2, y: 2 },
        { x: 3, y: 2 },
        { x: 2, y: 5 },
        { x: 3, y: 5 },
        { x: 3, y: 4 },
        { x: 5, y: 3 },
        { x: 6, y: 3 },
        { x: 5, y: 5 },
        { x: 6, y: 5 },
        { x: 6, y: 2 },
        { x: 8, y: 2 },
        { x: 9, y: 2 },
        { x: 8, y: 3 },
        { x: 9, y: 4 }
      ],
      startCoins: BALANCE_DATA.levels.lahkmekula.startCoins,
      startLives: BALANCE_DATA.levels.lahkmekula.startLives,
      sellRefundRatio: BALANCE_DATA.levels.lahkmekula.sellRefundRatio,
      passiveIncome: {
        intervalMs: BALANCE_DATA.levels.lahkmekula.passiveIntervalMs,
        coins: BALANCE_DATA.levels.lahkmekula.passiveCoins
      },
      towerTypes: cloneDeep(SHARED_TOWER_TYPES),
      enemyTypes: cloneDeep(SHARED_ENEMY_TYPES),
      waves: [
        {
          hpMultiplier: 1.0,
          groups: [
            { enemy: 'grunt', count: 4, gap: 1100, delay: 0, pathIndex: 0 },
            { enemy: 'grunt', count: 4, gap: 1100, delay: 550, pathIndex: 1 }
          ]
        },
        {
          hpMultiplier: 1.1,
          groups: [
            { enemy: 'grunt', count: 5, gap: 950, delay: 0, pathIndex: 0 },
            { enemy: 'scout', count: 5, gap: 750, delay: 1400, pathIndex: 1 }
          ]
        },
        {
          hpMultiplier: 1.2,
          groups: [
            { enemy: 'mender', count: 3, gap: 1400, delay: 0, pathIndex: 0 },
            { enemy: 'grunt', count: 6, gap: 850, delay: 1200, pathIndex: 1 }
          ]
        },
        {
          hpMultiplier: 1.35,
          groups: [
            { enemy: 'mender', count: 4, gap: 1300, delay: 0 },
            { enemy: 'plated', count: 3, gap: 1400, delay: 1800, pathIndex: 0 },
            { enemy: 'scout', count: 6, gap: 650, delay: 3600, pathIndex: 1 }
          ]
        },
        {
          hpMultiplier: 1.5,
          groups: [
            { enemy: 'grunt', count: 8, gap: 780, delay: 0 },
            { enemy: 'mender', count: 4, gap: 1250, delay: 1600 },
            { enemy: 'plated', count: 3, gap: 1350, delay: 3400 }
          ]
        },
        {
          hpMultiplier: 1.7,
          groups: [
            { enemy: 'mender', count: 5, gap: 1200, delay: 0 },
            { enemy: 'tank', count: 2, gap: 1700, delay: 1800, pathIndex: 0 },
            { enemy: 'scout', count: 8, gap: 580, delay: 3000, pathIndex: 1 }
          ]
        },
        {
          hpMultiplier: 1.9,
          groups: [
            { enemy: 'plated', count: 5, gap: 1200, delay: 0, pathIndex: 0 },
            { enemy: 'mender', count: 5, gap: 1150, delay: 1200, pathIndex: 1 },
            { enemy: 'tank', count: 2, gap: 1650, delay: 4200 }
          ]
        },
        {
          hpMultiplier: 2.1,
          groups: [
            { enemy: 'grunt', count: 8, gap: 700, delay: 0 },
            { enemy: 'mender', count: 5, gap: 1100, delay: 1400 },
            { enemy: 'plated', count: 4, gap: 1200, delay: 3000 },
            { enemy: 'tank', count: 3, gap: 1550, delay: 4800 }
          ]
        },
        {
          hpMultiplier: 2.3,
          groups: [
            { enemy: 'mender', count: 6, gap: 1050, delay: 0 },
            { enemy: 'plated', count: 5, gap: 1150, delay: 1600 },
            { enemy: 'scout', count: 10, gap: 500, delay: 3400 },
            { enemy: 'tank', count: 3, gap: 1500, delay: 5000 }
          ]
        },
        {
          hpMultiplier: 2.45,
          groups: [
            { enemy: 'grunt', count: 8, gap: 650, delay: 0 },
            { enemy: 'mender', count: 6, gap: 1000, delay: 1200 },
            { enemy: 'plated', count: 5, gap: 1100, delay: 2800 },
            { enemy: 'tank', count: 4, gap: 1450, delay: 4500 },
            { enemy: 'scout', count: 10, gap: 480, delay: 6200 }
          ]
        }
      ]
    },

    /* Tase 4: Tuuleharja - lendavad liugurid (glider) sirgjoonel üle keskala */
    {
      id: 'tuuleharja',
      name: 'Tuuleharja',
      unlockAfter: 'lahkmekula',
      difficulty: 4,
      grid: { w: BALANCE_DATA.levels.tuuleharja.gridW, h: BALANCE_DATA.levels.tuuleharja.gridH },
      path: [
        { x: 0, y: 4 },
        { x: 2, y: 4 },
        { x: 2, y: 1 },
        { x: 6, y: 1 },
        { x: 6, y: 6 },
        { x: 10, y: 6 },
        { x: 10, y: 4 },
        { x: 12, y: 4 }
      ],
      buildSpots: [
        { x: 1, y: 3 },
        { x: 1, y: 5 },
        { x: 3, y: 2 },
        { x: 4, y: 2 },
        { x: 3, y: 3 },
        { x: 5, y: 3 },
        { x: 5, y: 5 },
        { x: 7, y: 3 },
        { x: 7, y: 5 },
        { x: 8, y: 5 },
        { x: 9, y: 5 },
        { x: 8, y: 3 },
        { x: 11, y: 3 },
        { x: 11, y: 5 }
      ],
      startCoins: BALANCE_DATA.levels.tuuleharja.startCoins,
      startLives: BALANCE_DATA.levels.tuuleharja.startLives,
      sellRefundRatio: BALANCE_DATA.levels.tuuleharja.sellRefundRatio,
      passiveIncome: {
        intervalMs: BALANCE_DATA.levels.tuuleharja.passiveIntervalMs,
        coins: BALANCE_DATA.levels.tuuleharja.passiveCoins
      },
      towerTypes: cloneDeep(SHARED_TOWER_TYPES),
      enemyTypes: cloneDeep(SHARED_ENEMY_TYPES),
      waves: [
        {
          hpMultiplier: 1.0,
          groups: [
            { enemy: 'grunt', count: 7, gap: 980, delay: 0 },
            { enemy: 'scout', count: 3, gap: 720, delay: 3200 }
          ]
        },
        {
          hpMultiplier: 1.1,
          groups: [
            { enemy: 'grunt', count: 5, gap: 900, delay: 0 },
            { enemy: 'glider', count: 4, gap: 1150, delay: 2200 }
          ]
        },
        {
          hpMultiplier: 1.2,
          groups: [
            { enemy: 'glider', count: 5, gap: 1050, delay: 0 },
            { enemy: 'plated', count: 3, gap: 1350, delay: 1800 }
          ]
        },
        {
          hpMultiplier: 1.35,
          groups: [
            { enemy: 'grunt', count: 6, gap: 800, delay: 0 },
            { enemy: 'glider', count: 5, gap: 1000, delay: 2000 },
            { enemy: 'mender', count: 3, gap: 1350, delay: 3800 }
          ]
        },
        {
          hpMultiplier: 1.5,
          groups: [
            { enemy: 'plated', count: 4, gap: 1250, delay: 0 },
            { enemy: 'glider', count: 6, gap: 950, delay: 1600 },
            { enemy: 'scout', count: 8, gap: 580, delay: 4200 }
          ]
        },
        {
          hpMultiplier: 1.7,
          groups: [
            { enemy: 'mender', count: 4, gap: 1200, delay: 0 },
            { enemy: 'glider', count: 6, gap: 900, delay: 1800 },
            { enemy: 'tank', count: 2, gap: 1650, delay: 3600 }
          ]
        },
        {
          hpMultiplier: 1.9,
          groups: [
            { enemy: 'grunt', count: 8, gap: 720, delay: 0 },
            { enemy: 'plated', count: 4, gap: 1200, delay: 1400 },
            { enemy: 'glider', count: 7, gap: 880, delay: 3200 },
            { enemy: 'mender', count: 3, gap: 1250, delay: 4800 }
          ]
        },
        {
          hpMultiplier: 2.1,
          groups: [
            { enemy: 'glider', count: 8, gap: 820, delay: 0 },
            { enemy: 'tank', count: 3, gap: 1550, delay: 1600 },
            { enemy: 'plated', count: 4, gap: 1150, delay: 3600 },
            { enemy: 'scout', count: 8, gap: 520, delay: 5400 }
          ]
        },
        {
          hpMultiplier: 2.3,
          groups: [
            { enemy: 'mender', count: 5, gap: 1100, delay: 0 },
            { enemy: 'glider', count: 8, gap: 780, delay: 1800 },
            { enemy: 'plated', count: 5, gap: 1100, delay: 3400 },
            { enemy: 'tank', count: 3, gap: 1500, delay: 5200 }
          ]
        },
        {
          hpMultiplier: 2.45,
          groups: [
            { enemy: 'grunt', count: 8, gap: 650, delay: 0 },
            { enemy: 'glider', count: 9, gap: 750, delay: 1400 },
            { enemy: 'plated', count: 5, gap: 1050, delay: 2800 },
            { enemy: 'mender', count: 4, gap: 1150, delay: 4200 },
            { enemy: 'tank', count: 3, gap: 1500, delay: 5600 }
          ]
        }
      ]
    },

    /* Tase 5: Raudkants - kõik 6 vaenlasetüüpi ja lõpuboss (üks tank, hpMultiplier 8) */
    {
      id: 'raudkants',
      name: 'Raudkants',
      unlockAfter: 'tuuleharja',
      difficulty: 5,
      grid: { w: BALANCE_DATA.levels.raudkants.gridW, h: BALANCE_DATA.levels.raudkants.gridH },
      path: [
        { x: 0, y: 2 },
        { x: 3, y: 2 },
        { x: 3, y: 6 },
        { x: 6, y: 6 },
        { x: 6, y: 1 },
        { x: 10, y: 1 },
        { x: 10, y: 5 },
        { x: 13, y: 5 }
      ],
      buildSpots: [
        { x: 2, y: 1 },
        { x: 2, y: 3 },
        { x: 4, y: 2 },
        { x: 4, y: 4 },
        { x: 4, y: 5 },
        { x: 5, y: 3 },
        { x: 5, y: 5 },
        { x: 7, y: 2 },
        { x: 7, y: 4 },
        { x: 8, y: 2 },
        { x: 8, y: 4 },
        { x: 9, y: 2 },
        { x: 9, y: 4 },
        { x: 9, y: 5 },
        { x: 11, y: 4 },
        { x: 12, y: 4 }
      ],
      startCoins: BALANCE_DATA.levels.raudkants.startCoins,
      startLives: BALANCE_DATA.levels.raudkants.startLives,
      sellRefundRatio: BALANCE_DATA.levels.raudkants.sellRefundRatio,
      passiveIncome: {
        intervalMs: BALANCE_DATA.levels.raudkants.passiveIntervalMs,
        coins: BALANCE_DATA.levels.raudkants.passiveCoins
      },
      towerTypes: cloneDeep(SHARED_TOWER_TYPES),
      enemyTypes: cloneDeep(SHARED_ENEMY_TYPES),
      waves: [
        {
          hpMultiplier: 1.0,
          groups: [
            { enemy: 'grunt', count: 7, gap: 920, delay: 0 },
            { enemy: 'scout', count: 4, gap: 680, delay: 2800 }
          ]
        },
        {
          hpMultiplier: 1.15,
          groups: [
            { enemy: 'plated', count: 3, gap: 1300, delay: 0 },
            { enemy: 'grunt', count: 6, gap: 820, delay: 2000 }
          ]
        },
        {
          hpMultiplier: 1.25,
          groups: [
            { enemy: 'mender', count: 3, gap: 1300, delay: 0 },
            { enemy: 'glider', count: 4, gap: 1050, delay: 1800 },
            { enemy: 'scout', count: 6, gap: 600, delay: 4200 }
          ]
        },
        {
          hpMultiplier: 1.4,
          groups: [
            { enemy: 'plated', count: 4, gap: 1250, delay: 0 },
            { enemy: 'mender', count: 3, gap: 1250, delay: 1600 },
            { enemy: 'tank', count: 2, gap: 1700, delay: 3600 }
          ]
        },
        {
          hpMultiplier: 1.55,
          groups: [
            { enemy: 'grunt', count: 8, gap: 740, delay: 0 },
            { enemy: 'glider', count: 6, gap: 920, delay: 1500 },
            { enemy: 'plated', count: 4, gap: 1200, delay: 3400 }
          ]
        },
        {
          hpMultiplier: 1.75,
          groups: [
            { enemy: 'mender', count: 4, gap: 1180, delay: 0 },
            { enemy: 'tank', count: 3, gap: 1600, delay: 1800 },
            { enemy: 'scout', count: 10, gap: 520, delay: 3800 }
          ]
        },
        {
          hpMultiplier: 1.95,
          groups: [
            { enemy: 'plated', count: 5, gap: 1150, delay: 0 },
            { enemy: 'glider', count: 7, gap: 860, delay: 1600 },
            { enemy: 'mender', count: 4, gap: 1150, delay: 3400 },
            { enemy: 'tank', count: 2, gap: 1600, delay: 5200 }
          ]
        },
        {
          hpMultiplier: 2.2,
          groups: [
            { enemy: 'grunt', count: 10, gap: 650, delay: 0 },
            { enemy: 'plated', count: 5, gap: 1100, delay: 1400 },
            { enemy: 'mender', count: 4, gap: 1150, delay: 3200 },
            { enemy: 'glider', count: 7, gap: 820, delay: 4600 }
          ]
        },
        {
          hpMultiplier: 2.4,
          groups: [
            { enemy: 'tank', count: 4, gap: 1450, delay: 0 },
            { enemy: 'mender', count: 5, gap: 1100, delay: 1600 },
            { enemy: 'plated', count: 5, gap: 1050, delay: 3400 },
            { enemy: 'glider', count: 8, gap: 780, delay: 5000 },
            { enemy: 'scout', count: 10, gap: 480, delay: 6200 }
          ]
        },
        {
          hpMultiplier: 1.0,
          groups: [
            { enemy: 'grunt', count: 8, gap: 650, delay: 0, hpMultiplier: 2.4 },
            { enemy: 'plated', count: 4, gap: 1150, delay: 1400, hpMultiplier: 2.2 },
            { enemy: 'mender', count: 3, gap: 1350, delay: 2400, hpMultiplier: 2.2 },
            { enemy: 'glider', count: 6, gap: 880, delay: 3400, hpMultiplier: 2.2 },
            { enemy: 'scout', count: 8, gap: 500, delay: 4800, hpMultiplier: 2.4 },
            { enemy: 'tank', count: 1, gap: 1000, delay: 5200, hpMultiplier: BALANCE_DATA.levels.raudkants.bossHpMultiplier, boss: true }
          ]
        }
      ]
    }
  ].map(applyHpRamp));

  var DEFAULT_THEME = freezeDeep({
    name: 'Põhjapiir',
    colors: {
      bg: '#1f3a5f',
      boardBg: '#182c47',
      gridLine: 'rgba(255, 255, 255, 0.07)',
      pathOuter: '#354f6e',
      pathInner: '#4b6b8f',
      spotFill: 'rgba(120, 194, 164, 0.18)',
      spotStroke: '#78c2a4',
      spotFocus: '#ffd166',
      rangeFill: 'rgba(255, 209, 102, 0.14)',
      rangeStroke: 'rgba(255, 209, 102, 0.65)',
      hpBg: '#2b1924',
      hpFill: '#5ad18a',
      hpLow: '#ef6461',
      rapid: '#6ec6ff',
      heavy: '#f4a261',
      frost: '#80ed99',
      arc: '#c77dff',
      toxin: '#aacc00',
      lance: '#ff758f',
      grunt: '#e76f51',
      scout: '#ffd166',
      tank: '#b5838d',
      plated: '#90a4ae',
      mender: '#2ec4b6',
      glider: '#e0fbfc'
    },
    towerNames: {
      rapid: 'Valvetorn',
      heavy: 'Raskekahur',
      frost: 'Pakasetorn',
      arc: 'Välgujaam',
      toxin: 'Mürgiprits',
      lance: 'Piigipatarei'
    },
    enemyNames: {
      grunt: 'Ründaja',
      scout: 'Luuraja',
      tank: 'Soomuk',
      plated: 'Kilbikandja',
      mender: 'Taastaja',
      glider: 'Liugur'
    },
    icons: {
      rapid: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><polygon points="12,2 20,19 12,15 4,19" fill="currentColor"/></svg>',
      heavy: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="4" y="10" width="16" height="10" rx="2" fill="currentColor"/><rect x="9" y="3" width="6" height="9" rx="1" fill="currentColor"/></svg>',
      frost: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><polygon points="12,2 17,9 22,12 17,15 12,22 7,15 2,12 7,9" fill="currentColor"/></svg>',
      arc: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><polygon points="13,2 4,14 11,14 10,22 20,10 13,10" fill="currentColor"/></svg>',
      toxin: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 2C12 2 5 10 5 15a7 7 0 0 0 14 0c0-5-7-13-7-13zm0 16a3 3 0 0 1-3-3h6a3 3 0 0 1-3 3z" fill="currentColor"/></svg>',
      lance: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><polygon points="12,2 18,10 14,10 14,22 10,22 10,10 6,10" fill="currentColor"/></svg>'
    }
  });

  function randInt(rng, min, max) {
    return min + Math.floor(rng() * (max - min + 1));
  }

  function computeChallengeDifficulty(wave) {
    var w = isFiniteNumber(wave) ? Math.max(1, Math.floor(wave)) : 1;
    if (w <= 3) { return 1; }
    if (w <= 6) { return 2; }
    if (w <= 8) { return 3; }
    return 4;
  }

  function buildUniqueChoices(rng, correctValue) {
    var offsets = [-3, -2, -1, 1, 2, 3, -5, 5, -4, 4, -8, 8, -10, 10, 6, -6];
    var values = [correctValue];
    var i, idx, candidate, stepVal, tmp, correctStr, choices, correctIndex;

    for (i = offsets.length - 1; i > 0; i -= 1) {
      idx = Math.floor(rng() * (i + 1));
      tmp = offsets[i];
      offsets[i] = offsets[idx];
      offsets[idx] = tmp;
    }

    for (i = 0; i < offsets.length && values.length < 4; i += 1) {
      candidate = correctValue + offsets[i];
      if (correctValue >= 0 && candidate < 0) {
        candidate = correctValue - offsets[i];
      }
      if (values.indexOf(candidate) === -1) {
        values.push(candidate);
      }
    }

    stepVal = 1;
    while (values.length < 4) {
      candidate = correctValue + stepVal;
      if (values.indexOf(candidate) === -1) {
        values.push(candidate);
      }
      stepVal += 1;
    }

    for (i = values.length - 1; i > 0; i -= 1) {
      idx = Math.floor(rng() * (i + 1));
      tmp = values[i];
      values[i] = values[idx];
      values[idx] = tmp;
    }

    correctStr = String(correctValue);
    choices = [];
    correctIndex = 0;
    for (i = 0; i < values.length; i += 1) {
      choices.push(String(values[i]));
      if (choices[i] === correctStr) {
        correctIndex = i;
      }
    }

    return {
      choices: choices,
      correctIndex: correctIndex
    };
  }

  var DEFAULT_CHALLENGE = freezeDeep({
    id: 'math',
    enabled: true,
    next: function (rng, ctx) {
      var safeCtx = ctx || {};
      var wave = isFiniteNumber(safeCtx.wave) ? Math.max(1, Math.floor(safeCtx.wave)) : 1;
      var difficulty = isFiniteNumber(safeCtx.difficulty)
        ? Math.max(1, Math.floor(safeCtx.difficulty))
        : computeChallengeDifficulty(wave);
      var roll = rng();
      var a, b, x, c, answer, prompt, kind, reward, built;

      if (difficulty === 1) {
        if (roll < 0.55) {
          a = randInt(rng, 4, 15 + wave * 2);
          b = randInt(rng, 3, 14 + wave * 2);
          answer = a + b;
          prompt = a + ' + ' + b + ' = ?';
          kind = 'add';
          reward = 11 + wave;
        } else {
          b = randInt(rng, 3, 12 + wave);
          answer = randInt(rng, 3, 15 + wave);
          a = answer + b;
          prompt = a + ' - ' + b + ' = ?';
          kind = 'sub';
          reward = 12 + wave;
        }
      } else if (difficulty === 2) {
        if (roll < 0.5) {
          a = randInt(rng, 3, 9);
          b = randInt(rng, 4, 9);
          answer = a * b;
          prompt = a + ' * ' + b + ' = ?';
          kind = 'mul';
          reward = 15 + wave * 2;
        } else if (roll < 0.75) {
          a = randInt(rng, 18, 45);
          b = randInt(rng, 14, 38);
          answer = a + b;
          prompt = a + ' + ' + b + ' = ?';
          kind = 'add';
          reward = 13 + wave * 2;
        } else {
          b = randInt(rng, 12, 32);
          answer = randInt(rng, 11, 35);
          a = answer + b;
          prompt = a + ' - ' + b + ' = ?';
          kind = 'sub';
          reward = 14 + wave * 2;
        }
      } else if (difficulty === 3) {
        if (roll < 0.45) {
          a = randInt(rng, 6, 12);
          b = randInt(rng, 6, 12);
          answer = a * b;
          prompt = a + ' * ' + b + ' = ?';
          kind = 'mul';
          reward = 17 + wave * 2;
        } else if (roll < 0.75) {
          x = randInt(rng, 7, 26);
          a = randInt(rng, 8, 24);
          b = x + a;
          answer = x;
          prompt = 'x + ' + a + ' = ' + b + ', x = ?';
          kind = 'eq';
          reward = 19 + wave * 2;
        } else {
          a = randInt(rng, 3, 9);
          x = randInt(rng, 4, 12);
          b = a * x;
          answer = x;
          prompt = a + 'x = ' + b + ', x = ?';
          kind = 'eq';
          reward = 20 + wave * 2;
        }
      } else {
        if (roll < 0.55) {
          a = randInt(rng, 2, 8);
          x = randInt(rng, 3, 12);
          b = randInt(rng, 3, 19);
          c = a * x + b;
          answer = x;
          prompt = a + 'x + ' + b + ' = ' + c + ', x = ?';
          kind = 'eq2';
          reward = 22 + wave * 2;
        } else {
          a = randInt(rng, 3, 9);
          x = randInt(rng, 4, 12);
          b = randInt(rng, 2, 12);
          c = a * x - b;
          answer = x;
          prompt = a + 'x - ' + b + ' = ' + c + ', x = ?';
          kind = 'eq2';
          reward = 23 + wave * 2;
        }
      }

      built = buildUniqueChoices(rng, answer);
      return {
        prompt: prompt,
        choices: built.choices,
        correctIndex: built.correctIndex,
        reward: reward,
        difficulty: difficulty,
        kind: kind
      };
    }
  });

  var challengeProviders = {
    math: DEFAULT_CHALLENGE
  };
  var providerSeq = 1;

  function registerChallengeProvider(input) {
    var enabled, id, key, provider;
    if (input === false) {
      return {
        key: 'disabled',
        id: 'disabled',
        enabled: false,
        next: null
      };
    }
    if (!input || typeof input !== 'object') {
      return {
        key: 'math',
        id: DEFAULT_CHALLENGE.id,
        enabled: true,
        next: DEFAULT_CHALLENGE.next
      };
    }
    enabled = input.enabled !== false;
    id = typeof input.id === 'string' && input.id.trim() ? input.id.trim() : 'math';
    if (!enabled) {
      return {
        key: 'disabled',
        id: id,
        enabled: false,
        next: typeof input.next === 'function' ? input.next : DEFAULT_CHALLENGE.next
      };
    }
    if (typeof input.next === 'function') {
      providerSeq += 1;
      key = id + '#' + String(providerSeq);
      provider = {
        key: key,
        id: id,
        enabled: true,
        next: input.next
      };
      challengeProviders[key] = provider;
      challengeProviders[id] = provider;
      return provider;
    }
    return {
      key: 'math',
      id: id,
      enabled: true,
      next: DEFAULT_CHALLENGE.next
    };
  }

  function getChallengeProvider(challengeState) {
    if (!challengeState || !challengeState.enabled) {
      return null;
    }
    if (challengeState.providerKey && challengeProviders[challengeState.providerKey]) {
      return challengeProviders[challengeState.providerKey];
    }
    if (challengeState.id && challengeProviders[challengeState.id]) {
      return challengeProviders[challengeState.id];
    }
    return DEFAULT_CHALLENGE;
  }

  function generateNextChallengeItem(rng, challengeState, wave, wavesTotal) {
    var provider = getChallengeProvider(challengeState);
    var effectiveWave = Math.max(1, wave || 1);
    var difficulty = computeChallengeDifficulty(effectiveWave);
    var raw, choices, i, correctIdx, reward;

    if (!provider || typeof provider.next !== 'function') {
      return null;
    }

    raw = provider.next(rng, {
      wave: effectiveWave,
      wavesTotal: wavesTotal,
      difficulty: difficulty
    });

    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.choices) || raw.choices.length === 0) {
      return null;
    }

    choices = [];
    for (i = 0; i < raw.choices.length; i += 1) {
      choices.push(String(raw.choices[i]));
    }

    correctIdx = isFiniteNumber(raw.correctIndex) ? Math.floor(raw.correctIndex) : 0;
    correctIdx = clamp(correctIdx, 0, choices.length - 1);
    reward = isFiniteNumber(raw.reward) ? Math.max(0, Math.floor(raw.reward)) : 10;

    return {
      prompt: String(raw.prompt || ''),
      choices: choices,
      correctIndex: correctIdx,
      reward: reward,
      difficulty: isFiniteNumber(raw.difficulty) ? raw.difficulty : difficulty,
      kind: typeof raw.kind === 'string' ? raw.kind : 'custom'
    };
  }

  /* Torni harutee (tier2) normaliseerimine: toetab nii objekti {A, B} kui massiivi [A, B] */
  function normalizeBranchOption(rawBranch, fallbackSlot) {
    var out, slot, id;
    if (!rawBranch || typeof rawBranch !== 'object') {
      return null;
    }
    slot = (typeof rawBranch.slot === 'string' && rawBranch.slot.trim())
      ? rawBranch.slot.trim()
      : fallbackSlot;
    id = (typeof rawBranch.id === 'string' && rawBranch.id.trim())
      ? rawBranch.id.trim()
      : slot;
    out = cloneDeep(rawBranch);
    out.id = id;
    out.slot = slot;
    out.name = (typeof rawBranch.name === 'string' && rawBranch.name.trim()) ? rawBranch.name.trim() : id;
    out.description = typeof rawBranch.description === 'string' ? rawBranch.description : '';
    out.cost = isFiniteNumber(rawBranch.cost) ? Math.max(0, Math.floor(rawBranch.cost)) : 0;
    if (isFiniteNumber(rawBranch.damage)) {
      out.damage = rawBranch.damage;
    }
    if (isFiniteNumber(rawBranch.range)) {
      out.range = rawBranch.range;
    }
    if (isFiniteNumber(rawBranch.rate)) {
      out.rate = rawBranch.rate;
    }
    out.effects = Array.isArray(rawBranch.effects) ? cloneDeep(rawBranch.effects) : [];
    return out;
  }

  function getTowerBranches(towerType) {
    var raw, slotLabels, out, i, keys, item;
    if (!towerType || !towerType.tier2 || typeof towerType.tier2 !== 'object') {
      return [];
    }
    raw = towerType.tier2;
    slotLabels = ['A', 'B'];
    out = [];
    if (Array.isArray(raw)) {
      for (i = 0; i < raw.length; i += 1) {
        item = normalizeBranchOption(raw[i], slotLabels[i] || ('B' + String(i + 1)));
        if (item) {
          out.push(item);
        }
      }
    } else {
      keys = Object.keys(raw);
      for (i = 0; i < keys.length; i += 1) {
        item = normalizeBranchOption(raw[keys[i]], keys[i]);
        if (item) {
          out.push(item);
        }
      }
    }
    return out;
  }

  function findMatchingBranch(branches, branchId) {
    var i, needle, upper;
    if (!Array.isArray(branches) || branches.length === 0) {
      return null;
    }
    if (branchId === undefined || branchId === null || branchId === '') {
      return null;
    }
    needle = String(branchId);
    for (i = 0; i < branches.length; i += 1) {
      if (branches[i].id === needle) {
        return branches[i];
      }
    }
    upper = needle.toUpperCase();
    for (i = 0; i < branches.length; i += 1) {
      if (String(branches[i].slot).toUpperCase() === upper) {
        return branches[i];
      }
    }
    return null;
  }

  function normalizeTowerType(rawTower) {
    var t = cloneDeep(rawTower);
    var branches, mapped, i;
    t.effects = Array.isArray(t.effects) ? t.effects : [];
    t.upgrades = Array.isArray(t.upgrades) ? t.upgrades : [];
    if (t.tier2 && typeof t.tier2 === 'object') {
      branches = getTowerBranches(t);
      if (branches.length === 0) {
        t.tier2 = null;
      } else if (Array.isArray(rawTower.tier2)) {
        t.tier2 = branches;
      } else {
        mapped = {};
        for (i = 0; i < branches.length; i += 1) {
          mapped[branches[i].slot] = branches[i];
        }
        t.tier2 = mapped;
      }
    } else {
      t.tier2 = null;
    }
    return t;
  }

  function normalizeEnemyType(rawEnemy) {
    var e = cloneDeep(rawEnemy);
    e.armor = isFiniteNumber(e.armor) ? Math.max(0, e.armor) : 0;
    e.regen = isFiniteNumber(e.regen) ? Math.max(0, e.regen) : 0;
    e.flying = e.flying === true;
    return e;
  }

  function normalizePaths(rawPath, rawPaths) {
    var paths = [];
    var i;
    if (Array.isArray(rawPaths) && rawPaths.length > 0) {
      for (i = 0; i < rawPaths.length; i += 1) {
        if (Array.isArray(rawPaths[i]) && rawPaths[i].length >= 2) {
          paths.push(cloneDeep(rawPaths[i]));
        }
      }
    }
    if (paths.length === 0) {
      if (Array.isArray(rawPath) && rawPath.length >= 2) {
        paths.push(cloneDeep(rawPath));
      } else {
        paths.push(cloneDeep(DEFAULT_LEVELS[0].path));
      }
    }
    return paths;
  }

  function normalizeLevel(raw, fallbackIndex) {
    var src = (raw && typeof raw === 'object') ? cloneDeep(raw) : cloneDeep(DEFAULT_LEVELS[0]);
    var gridW = (src.grid && isFiniteNumber(src.grid.w) && src.grid.w >= 2) ? Math.floor(src.grid.w) : 12;
    var gridH = (src.grid && isFiniteNumber(src.grid.h) && src.grid.h >= 2) ? Math.floor(src.grid.h) : 8;
    var paths = normalizePaths(src.path, src.paths);
    var rawTowers = Array.isArray(src.towerTypes) && src.towerTypes.length > 0
      ? src.towerTypes
      : cloneDeep(DEFAULT_LEVELS[0].towerTypes);
    var rawEnemies = Array.isArray(src.enemyTypes) && src.enemyTypes.length > 0
      ? src.enemyTypes
      : cloneDeep(DEFAULT_LEVELS[0].enemyTypes);
    var towerTypes = [];
    var enemyTypes = [];
    var defaultDiff = isFiniteNumber(fallbackIndex) ? clamp(Math.floor(fallbackIndex) + 1, 1, 5) : 1;
    var i;

    for (i = 0; i < rawTowers.length; i += 1) {
      towerTypes.push(normalizeTowerType(rawTowers[i]));
    }
    for (i = 0; i < rawEnemies.length; i += 1) {
      enemyTypes.push(normalizeEnemyType(rawEnemies[i]));
    }

    return {
      id: typeof src.id === 'string' && src.id ? src.id : ('level-' + String(defaultDiff)),
      name: typeof src.name === 'string' && src.name ? src.name : ('Tase ' + String(defaultDiff)),
      unlockAfter: (typeof src.unlockAfter === 'string' && src.unlockAfter.trim())
        ? src.unlockAfter.trim()
        : null,
      difficulty: isFiniteNumber(src.difficulty) ? clamp(Math.floor(src.difficulty), 1, 5) : defaultDiff,
      grid: { w: gridW, h: gridH },
      path: cloneDeep(paths[0]),
      paths: paths,
      buildSpots: Array.isArray(src.buildSpots) ? src.buildSpots : cloneDeep(DEFAULT_LEVELS[0].buildSpots),
      startCoins: isFiniteNumber(src.startCoins) ? Math.max(0, Math.floor(src.startCoins)) : 110,
      startLives: isFiniteNumber(src.startLives) ? Math.max(1, Math.floor(src.startLives)) : 10,
      sellRefundRatio: isFiniteNumber(src.sellRefundRatio) ? clamp(src.sellRefundRatio, 0, 1) : 0.7,
      passiveIncome: (src.passiveIncome && typeof src.passiveIncome === 'object')
        ? {
            intervalMs: isFiniteNumber(src.passiveIncome.intervalMs) && src.passiveIncome.intervalMs >= TICK_MS
              ? Math.floor(src.passiveIncome.intervalMs)
              : 2500,
            coins: isFiniteNumber(src.passiveIncome.coins) ? Math.max(0, Math.floor(src.passiveIncome.coins)) : 2,
            always: src.passiveIncome.always === true
          }
        : { intervalMs: 2500, coins: 2, always: false },
      towerTypes: towerTypes,
      enemyTypes: enemyTypes,
      waves: Array.isArray(src.waves) && src.waves.length > 0
        ? src.waves
        : cloneDeep(DEFAULT_LEVELS[0].waves)
    };
  }

  function normalizeLevels(levelsInput) {
    var i, out, source;
    if (!Array.isArray(levelsInput) || levelsInput.length === 0) {
      source = DEFAULT_LEVELS;
    } else {
      source = levelsInput;
    }
    out = [];
    for (i = 0; i < source.length; i += 1) {
      out.push(normalizeLevel(source[i], i));
    }
    return out;
  }

  function findById(list, id) {
    var i;
    if (!Array.isArray(list)) { return null; }
    for (i = 0; i < list.length; i += 1) {
      if (list[i] && list[i].id === id) {
        return list[i];
      }
    }
    return null;
  }

  function isBuildSpot(level, x, y) {
    var i, spot;
    for (i = 0; i < level.buildSpots.length; i += 1) {
      spot = level.buildSpots[i];
      if (spot.x === x && spot.y === y) {
        return true;
      }
    }
    return false;
  }

  function getTowerAt(game, x, y) {
    var i, t;
    for (i = 0; i < game.towers.length; i += 1) {
      t = game.towers[i];
      if (t.x === x && t.y === y) {
        return t;
      }
    }
    return null;
  }

  function normalizeStringList(list) {
    var out = [];
    var i, val;
    if (!Array.isArray(list)) {
      return out;
    }
    for (i = 0; i < list.length; i += 1) {
      if (typeof list[i] === 'string' && list[i].trim()) {
        val = list[i].trim();
        if (out.indexOf(val) === -1) {
          out.push(val);
        }
      }
    }
    return out;
  }

  /* Parimad tähed tasemeti: {tasemeId: 0..3}. Puuduv või vigane sisend annab {} */
  function normalizeLevelStars(raw) {
    var out = {};
    var keys, i, v;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return out;
    }
    keys = Object.keys(raw);
    for (i = 0; i < keys.length; i += 1) {
      v = raw[keys[i]];
      if (isFiniteNumber(v)) {
        out[keys[i]] = clamp(Math.floor(v), 0, 3);
      }
    }
    return out;
  }

  /* Tähtede arvutus: 0 = pole läbitud, 1 = läbitud, 2 = elusid >= livesRatio, 3 = lisaks ühtegi torni pole müüdud */
  function computeStars(game) {
    var maxLives, ratio, sold;
    if (!game || game.won !== true) {
      return 0;
    }
    maxLives = isFiniteNumber(game.maxLives) && game.maxLives > 0
      ? game.maxLives
      : ((game.level && isFiniteNumber(game.level.startLives) && game.level.startLives > 0) ? game.level.startLives : 1);
    ratio = (isFiniteNumber(game.lives) ? game.lives : 0) / maxLives;
    if (ratio + 1e-9 < BALANCE_DATA.stars.livesRatio) {
      return 1;
    }
    sold = (game.stats && isFiniteNumber(game.stats.towersSold)) ? game.stats.towersSold : 0;
    return sold === 0 ? 3 : 2;
  }

  function recordLevelStars(game) {
    var stars, id, prev;
    if (!game || !game.level || !game.level.id) {
      return;
    }
    stars = computeStars(game);
    game.levelStars = normalizeLevelStars(game.levelStars);
    id = game.level.id;
    prev = isFiniteNumber(game.levelStars[id]) ? game.levelStars[id] : 0;
    if (stars > prev) {
      game.levelStars[id] = stars;
    }
  }

  function recordCompletedLevel(game) {
    if (!game || !game.level || !game.level.id) {
      return;
    }
    if (!Array.isArray(game.completedLevels)) {
      game.completedLevels = [];
    }
    if (game.completedLevels.indexOf(game.level.id) === -1) {
      game.completedLevels.push(game.level.id);
    }
  }

  /* Kontrollib, kas tase on avatud vastavalt valikulisele unlockAfter väljale */
  function isLevelUnlocked(gameOrLevels, levelIdOrIndex, completedLevelsOpt) {
    var levels, completed, targetLevel, i;
    if (Array.isArray(gameOrLevels)) {
      levels = normalizeLevels(gameOrLevels);
      completed = normalizeStringList(completedLevelsOpt);
    } else if (gameOrLevels && typeof gameOrLevels === 'object') {
      levels = Array.isArray(gameOrLevels.levels) && gameOrLevels.levels.length > 0
        ? gameOrLevels.levels
        : (gameOrLevels.level ? [gameOrLevels.level] : normalizeLevels(DEFAULT_LEVELS));
      completed = completedLevelsOpt !== undefined
        ? normalizeStringList(completedLevelsOpt)
        : normalizeStringList(gameOrLevels.completedLevels);
    } else {
      return false;
    }

    targetLevel = null;
    if (typeof levelIdOrIndex === 'number' && isFinite(levelIdOrIndex)) {
      i = Math.floor(levelIdOrIndex);
      if (i >= 0 && i < levels.length) {
        targetLevel = levels[i];
      }
    } else if (typeof levelIdOrIndex === 'string') {
      targetLevel = findById(levels, levelIdOrIndex);
    } else if (levelIdOrIndex === undefined && gameOrLevels && gameOrLevels.level) {
      targetLevel = gameOrLevels.level;
    }

    if (!targetLevel) {
      return false;
    }
    if (!targetLevel.unlockAfter) {
      return true;
    }
    return completed.indexOf(targetLevel.unlockAfter) !== -1;
  }

  function normalizeStats(rawStats, gameContext) {
    var s = (rawStats && typeof rawStats === 'object') ? cloneDeep(rawStats) : {};
    var enemiesDefeated = isFiniteNumber(s.enemiesDefeated)
      ? s.enemiesDefeated
      : (isFiniteNumber(s.kills) ? s.kills : 0);
    var kills = isFiniteNumber(s.kills) ? Math.max(s.kills, enemiesDefeated) : enemiesDefeated;
    var enemiesLeaked = isFiniteNumber(s.enemiesLeaked)
      ? s.enemiesLeaked
      : (isFiniteNumber(s.leaks) ? s.leaks : 0);
    var leaks = isFiniteNumber(s.leaks) ? Math.max(s.leaks, enemiesLeaked) : enemiesLeaked;
    var coinsEarnedKills = isFiniteNumber(s.coinsEarnedKills) ? s.coinsEarnedKills : 0;
    var coinsEarnedChallenges = isFiniteNumber(s.coinsEarnedChallenges) ? s.coinsEarnedChallenges : 0;
    var coinsEarnedPassive = isFiniteNumber(s.coinsEarnedPassive) ? s.coinsEarnedPassive : 0;
    var sumEarned = coinsEarnedKills + coinsEarnedChallenges + coinsEarnedPassive;
    var coinsEarned = isFiniteNumber(s.coinsEarned) ? Math.max(s.coinsEarned, sumEarned) : sumEarned;
    var chCorrect = (gameContext && gameContext.challenge && isFiniteNumber(gameContext.challenge.answeredCorrect))
      ? gameContext.challenge.answeredCorrect
      : 0;
    var chWrong = (gameContext && gameContext.challenge && isFiniteNumber(gameContext.challenge.answeredWrong))
      ? gameContext.challenge.answeredWrong
      : 0;
    var correctAnswers = isFiniteNumber(s.correctAnswers) ? Math.max(s.correctAnswers, chCorrect) : chCorrect;
    var wrongAnswers = isFiniteNumber(s.wrongAnswers) ? Math.max(s.wrongAnswers, chWrong) : chWrong;
    var correctStreak = isFiniteNumber(s.correctStreak) ? Math.max(0, Math.floor(s.correctStreak)) : 0;
    var maxCorrectStreak = isFiniteNumber(s.maxCorrectStreak)
      ? Math.max(correctStreak, Math.floor(s.maxCorrectStreak))
      : correctStreak;
    var maxTowerLevel = isFiniteNumber(s.maxTowerLevel) ? Math.max(0, Math.floor(s.maxTowerLevel)) : 0;
    var wavesCleared = isFiniteNumber(s.wavesCleared)
      ? Math.max(0, Math.floor(s.wavesCleared))
      : ((gameContext && isFiniteNumber(gameContext.wavesCleared)) ? Math.max(0, Math.floor(gameContext.wavesCleared)) : 0);
    var perfectWaves = isFiniteNumber(s.perfectWaves) ? Math.max(0, Math.floor(s.perfectWaves)) : 0;
    var minCoins = isFiniteNumber(s.minCoins) ? s.minCoins : null;
    var reachedZeroCoins = s.reachedZeroCoins === true;
    var i;

    if (gameContext && Array.isArray(gameContext.towers)) {
      for (i = 0; i < gameContext.towers.length; i += 1) {
        if (gameContext.towers[i] && isFiniteNumber(gameContext.towers[i].level)) {
          maxTowerLevel = Math.max(maxTowerLevel, Math.floor(gameContext.towers[i].level));
        }
      }
    }

    if (gameContext && isFiniteNumber(gameContext.coins)) {
      if (minCoins === null || gameContext.coins < minCoins) {
        minCoins = gameContext.coins;
      }
      if (gameContext.coins === 0) {
        reachedZeroCoins = true;
      }
    }

    return {
      enemiesSpawned: isFiniteNumber(s.enemiesSpawned) ? s.enemiesSpawned : 0,
      enemiesDefeated: kills,
      enemiesLeaked: leaks,
      kills: kills,
      leaks: leaks,
      coinsEarnedKills: coinsEarnedKills,
      coinsEarnedChallenges: coinsEarnedChallenges,
      coinsEarnedPassive: coinsEarnedPassive,
      coinsEarned: coinsEarned,
      correctAnswers: correctAnswers,
      wrongAnswers: wrongAnswers,
      correctStreak: correctStreak,
      maxCorrectStreak: maxCorrectStreak,
      towersBuilt: isFiniteNumber(s.towersBuilt) ? s.towersBuilt : 0,
      towersUpgraded: isFiniteNumber(s.towersUpgraded) ? s.towersUpgraded : 0,
      towersBranched: isFiniteNumber(s.towersBranched) ? s.towersBranched : 0,
      towersSold: isFiniteNumber(s.towersSold) ? s.towersSold : 0,
      maxTowerLevel: maxTowerLevel,
      branchesChosen: normalizeStringList(s.branchesChosen),
      branchSlotsChosen: normalizeStringList(s.branchSlotsChosen),
      wavesCleared: wavesCleared,
      perfectWaves: perfectWaves,
      minCoins: minCoins,
      reachedZeroCoins: reachedZeroCoins
    };
  }

  function trackSpentCoins(game) {
    if (!game || !game.stats || !isFiniteNumber(game.coins)) {
      return;
    }
    if (game.stats.minCoins === null || !isFiniteNumber(game.stats.minCoins) || game.coins < game.stats.minCoins) {
      game.stats.minCoins = game.coins;
    }
    if (game.coins <= 0) {
      game.stats.reachedZeroCoins = true;
    }
  }

  function recordKill(game, reward) {
    var gain = isFiniteNumber(reward) ? Math.max(0, reward) : 0;
    game.coins += gain;
    game.stats.coinsEarnedKills += gain;
    game.stats.coinsEarned = (game.stats.coinsEarned || 0) + gain;
    game.stats.enemiesDefeated += 1;
    game.stats.kills = game.stats.enemiesDefeated;
  }

  function normalizeTowerEntity(rawTower) {
    var t = cloneDeep(rawTower);
    t.effects = Array.isArray(t.effects) ? t.effects : [];
    t.branch = (typeof t.branch === 'string' && t.branch) ? t.branch : null;
    t.branchSlot = (typeof t.branchSlot === 'string' && t.branchSlot) ? t.branchSlot : null;
    t.branchName = (typeof t.branchName === 'string' && t.branchName) ? t.branchName : null;
    t.description = typeof t.description === 'string' ? t.description : '';
    return t;
  }

  function normalizeEnemyEntity(rawEnemy) {
    var e = cloneDeep(rawEnemy);
    e.armor = isFiniteNumber(e.armor) ? Math.max(0, e.armor) : 0;
    e.regen = isFiniteNumber(e.regen) ? Math.max(0, e.regen) : 0;
    e.flying = e.flying === true;
    e.routeIndex = isFiniteNumber(e.routeIndex) ? Math.max(0, Math.floor(e.routeIndex)) : 0;
    e.effects = Array.isArray(e.effects) ? e.effects : [];
    return e;
  }

  function normalizeShotEntity(rawShot) {
    var sh = cloneDeep(rawShot);
    sh.effect = typeof sh.effect === 'string' && sh.effect ? sh.effect : 'normal';
    if (Array.isArray(sh.points)) {
      sh.points = cloneDeep(sh.points);
    }
    return sh;
  }

  /* Tagab, et serialiseeritud ja taastatud olek sisaldab kõiki skeemivälju */
  function normalizeGameSnapshot(rawGame) {
    var snap, i;
    if (!rawGame || typeof rawGame !== 'object') {
      return rawGame;
    }
    snap = cloneDeep(rawGame);
    snap.schemaVersion = SCHEMA_VERSION;
    snap.completedLevels = normalizeStringList(snap.completedLevels);
    snap.waveLeaks = isFiniteNumber(snap.waveLeaks) ? Math.max(0, Math.floor(snap.waveLeaks)) : 0;
    snap.levelStars = normalizeLevelStars(snap.levelStars);

    if (Array.isArray(snap.levels) && snap.levels.length > 0) {
      snap.levels = normalizeLevels(snap.levels);
    }
    if (snap.level && typeof snap.level === 'object') {
      snap.level = normalizeLevel(snap.level, snap.levelIndex);
    }

    snap.towers = Array.isArray(snap.towers) ? snap.towers : [];
    for (i = 0; i < snap.towers.length; i += 1) {
      snap.towers[i] = normalizeTowerEntity(snap.towers[i]);
    }

    snap.enemies = Array.isArray(snap.enemies) ? snap.enemies : [];
    for (i = 0; i < snap.enemies.length; i += 1) {
      snap.enemies[i] = normalizeEnemyEntity(snap.enemies[i]);
    }

    snap.shots = Array.isArray(snap.shots) ? snap.shots : [];
    for (i = 0; i < snap.shots.length; i += 1) {
      snap.shots[i] = normalizeShotEntity(snap.shots[i]);
    }

    snap.stats = normalizeStats(snap.stats, snap);
    return snap;
  }

  function createGame(options) {
    var opts = (options && typeof options === 'object') ? options : {};
    var provider, snapshot, levels, levelIndex, level, seed, rng, prizes, challengeState, completedLevels, initialStats;

    if (opts.snapshot && typeof opts.snapshot === 'object') {
      snapshot = normalizeGameSnapshot(opts.snapshot);
      if (opts.completedLevels !== undefined) {
        snapshot.completedLevels = normalizeStringList(opts.completedLevels);
      }
      if (opts.levelStars !== undefined) {
        snapshot.levelStars = normalizeLevelStars(opts.levelStars);
      }
      if (opts.challenge !== undefined) {
        provider = registerChallengeProvider(opts.challenge);
        if (snapshot.challenge) {
          snapshot.challenge.providerKey = provider.key;
          snapshot.challenge.id = provider.id;
          snapshot.challenge.enabled = provider.enabled;
          if (!provider.enabled) {
            snapshot.challenge.current = null;
            snapshot.challenge.cooldownMs = 0;
          } else if (!snapshot.challenge.current && snapshot.challenge.cooldownMs <= 0) {
            rng = mulberry32(snapshot.rngState);
            snapshot.challenge.current = generateNextChallengeItem(
              rng,
              snapshot.challenge,
              Math.max(1, snapshot.wave || (snapshot.wavesCleared + 1)),
              snapshot.wavesTotal
            );
            snapshot.rngState = rng.getState();
          }
        }
      }
      if (opts.prizes !== undefined) {
        snapshot.prizes = normalizePrizes(opts.prizes);
      }
      return snapshot;
    }

    levels = normalizeLevels(opts.levels);
    levelIndex = isFiniteNumber(opts.levelIndex)
      ? clamp(Math.floor(opts.levelIndex), 0, levels.length - 1)
      : 0;
    level = cloneDeep(levels[levelIndex]);
    seed = (opts.seed !== undefined && opts.seed !== null && opts.seed !== '')
      ? opts.seed
      : 'kaitseliin-1';
    rng = mulberry32(seed);
    prizes = normalizePrizes(opts.prizes);
    provider = registerChallengeProvider(opts.challenge);
    completedLevels = normalizeStringList(opts.completedLevels);

    challengeState = {
      id: provider.id,
      providerKey: provider.key,
      enabled: provider.enabled,
      current: null,
      cooldownMs: 0,
      answeredCorrect: 0,
      answeredWrong: 0
    };

    if (challengeState.enabled) {
      challengeState.current = generateNextChallengeItem(rng, challengeState, 1, level.waves.length);
    }

    initialStats = normalizeStats({ minCoins: level.startCoins, reachedZeroCoins: false }, null);

    return {
      module: MODULE_ID,
      schemaVersion: SCHEMA_VERSION,
      seed: seed,
      rngState: rng.getState(),
      levels: levels,
      levelIndex: levelIndex,
      level: level,
      completedLevels: completedLevels,
      levelStars: normalizeLevelStars(opts.levelStars),
      prizes: prizes,
      tick: 0,
      tickMs: TICK_MS,
      timeMs: 0,
      waveTimeMs: 0,
      waveLeaks: 0,
      passiveTimerMs: 0,
      status: 'idle',
      waveActive: false,
      wave: 0,
      wavesCleared: 0,
      wavesTotal: level.waves.length,
      score: 0,
      coins: level.startCoins,
      lives: level.startLives,
      maxLives: level.startLives,
      completed: false,
      solved: false,
      won: false,
      lost: false,
      nextEntityId: 1,
      towers: [],
      enemies: [],
      spawnQueue: [],
      shots: [],
      challenge: challengeState,
      stats: initialStats
    };
  }

  function changeLevel(game, nextLevelIndex) {
    var levels = (game && Array.isArray(game.levels) && game.levels.length > 0)
      ? game.levels
      : normalizeLevels(DEFAULT_LEVELS);
    var idx = isFiniteNumber(nextLevelIndex)
      ? clamp(Math.floor(nextLevelIndex), 0, levels.length - 1)
      : 0;
    var challengeOpt = (game && game.challenge)
      ? (getChallengeProvider(game.challenge) || { enabled: false, id: game.challenge.id })
      : DEFAULT_CHALLENGE;

    return createGame({
      seed: game ? game.seed : 'kaitseliin-1',
      levels: levels,
      levelIndex: idx,
      completedLevels: game ? game.completedLevels : [],
      levelStars: game ? game.levelStars : {},
      prizes: game ? game.prizes : DEFAULT_PRIZES,
      challenge: game && game.challenge && !game.challenge.enabled ? { enabled: false } : challengeOpt
    });
  }

  function parseBuildArgs(arg1, arg2, arg3) {
    if (arg1 && typeof arg1 === 'object') {
      return {
        x: arg1.x,
        y: arg1.y,
        typeId: arg1.type || arg1.towerType || arg1.id
      };
    }
    return {
      x: arg1,
      y: arg2,
      typeId: arg3
    };
  }

  function canBuild(game, arg1, arg2, arg3) {
    var parsed = parseBuildArgs(arg1, arg2, arg3);
    var x = parsed.x;
    var y = parsed.y;
    var typeId = parsed.typeId;
    var towerType;

    if (!game || game.completed) {
      return { ok: false, reason: 'game_over', cost: 0 };
    }
    if (!isFiniteNumber(x) || !isFiniteNumber(y)) {
      return { ok: false, reason: 'invalid_coords', cost: 0 };
    }
    if (x < 0 || y < 0 || x >= game.level.grid.w || y >= game.level.grid.h) {
      return { ok: false, reason: 'out_of_bounds', cost: 0 };
    }
    if (!isBuildSpot(game.level, x, y)) {
      return { ok: false, reason: 'invalid_spot', cost: 0 };
    }
    if (getTowerAt(game, x, y)) {
      return { ok: false, reason: 'occupied', cost: 0 };
    }
    towerType = findById(game.level.towerTypes, typeId);
    if (!towerType) {
      return { ok: false, reason: 'unknown_tower', cost: 0 };
    }
    if (game.coins < towerType.cost) {
      return { ok: false, reason: 'not_enough_coins', cost: towerType.cost };
    }
    return { ok: true, reason: null, cost: towerType.cost, towerType: towerType };
  }

  function build(game, arg1, arg2, arg3) {
    var parsed = parseBuildArgs(arg1, arg2, arg3);
    var check = canBuild(game, parsed.x, parsed.y, parsed.typeId);
    var next, tt, tower;

    if (!check.ok) {
      return game;
    }

    next = cloneDeep(game);
    tt = check.towerType;
    tower = {
      id: 't' + String(next.nextEntityId),
      type: tt.id,
      name: tt.name || tt.id,
      description: typeof tt.description === 'string' ? tt.description : '',
      x: parsed.x,
      y: parsed.y,
      level: 1,
      maxLevel: 1 + (Array.isArray(tt.upgrades) ? tt.upgrades.length : 0),
      branch: null,
      branchSlot: null,
      branchName: null,
      cost: tt.cost,
      invested: tt.cost,
      damage: tt.damage,
      range: tt.range,
      rate: tt.rate,
      effects: Array.isArray(tt.effects) ? cloneDeep(tt.effects) : [],
      cooldownMs: 0
    };

    next.nextEntityId += 1;
    next.coins -= tt.cost;
    next.towers.push(tower);
    next.stats.towersBuilt += 1;
    next.stats.maxTowerLevel = Math.max(next.stats.maxTowerLevel || 0, tower.level);
    trackSpentCoins(next);
    return next;
  }

  function canUpgrade(game, towerId) {
    var tower, towerType, upgrades, upgIndex, upg;
    if (!game || game.completed) {
      return { ok: false, reason: 'game_over', cost: 0 };
    }
    tower = findById(game.towers, towerId);
    if (!tower) {
      return { ok: false, reason: 'not_found', cost: 0 };
    }
    if (tower.branch) {
      return { ok: false, reason: 'max_level', cost: 0 };
    }
    towerType = findById(game.level.towerTypes, tower.type);
    if (!towerType) {
      return { ok: false, reason: 'unknown_tower', cost: 0 };
    }
    upgrades = Array.isArray(towerType.upgrades) ? towerType.upgrades : [];
    upgIndex = tower.level - 1;
    if (upgIndex < 0 || upgIndex >= upgrades.length) {
      return { ok: false, reason: 'max_level', cost: 0 };
    }
    upg = upgrades[upgIndex];
    if (game.coins < upg.cost) {
      return { ok: false, reason: 'not_enough_coins', cost: upg.cost, upgrade: upg };
    }
    return { ok: true, reason: null, cost: upg.cost, upgrade: upg };
  }

  function upgrade(game, towerId) {
    var check = canUpgrade(game, towerId);
    var next, tower, upg, keys, i, k;

    if (!check.ok) {
      return game;
    }

    next = cloneDeep(game);
    tower = findById(next.towers, towerId);
    upg = check.upgrade;

    next.coins -= upg.cost;
    tower.level += 1;
    tower.invested += upg.cost;

    keys = Object.keys(upg);
    for (i = 0; i < keys.length; i += 1) {
      k = keys[i];
      if (k !== 'cost') {
        tower[k] = cloneDeep(upg[k]);
      }
    }

    next.stats.towersUpgraded += 1;
    next.stats.maxTowerLevel = Math.max(next.stats.maxTowerLevel || 0, tower.level);
    trackSpentCoins(next);
    return next;
  }

  /* Torni haruvalik (tier2), kui tavauuendused on tehtud */
  function canBranch(game, towerId, branchId) {
    var tower, towerType, upgrades, requiredLevel, branches, chosen, minCost, i;
    if (!game || game.completed) {
      return { ok: false, reason: 'game_over', cost: 0, branches: [] };
    }
    tower = findById(game.towers, towerId);
    if (!tower) {
      return { ok: false, reason: 'not_found', cost: 0, branches: [] };
    }
    if (tower.branch) {
      return { ok: false, reason: 'already_branched', cost: 0, branches: [] };
    }
    towerType = findById(game.level.towerTypes, tower.type);
    if (!towerType) {
      return { ok: false, reason: 'unknown_tower', cost: 0, branches: [] };
    }
    upgrades = Array.isArray(towerType.upgrades) ? towerType.upgrades : [];
    requiredLevel = 1 + upgrades.length;
    if (tower.level < requiredLevel) {
      return { ok: false, reason: 'not_max_level', cost: 0, branches: [] };
    }
    branches = getTowerBranches(towerType);
    if (branches.length === 0) {
      return { ok: false, reason: 'no_tier2', cost: 0, branches: [] };
    }

    if (branchId !== undefined && branchId !== null) {
      chosen = findMatchingBranch(branches, branchId);
      if (!chosen) {
        return { ok: false, reason: 'unknown_branch', cost: 0, branches: branches };
      }
      if (game.coins < chosen.cost) {
        return { ok: false, reason: 'not_enough_coins', cost: chosen.cost, branches: branches, branch: chosen };
      }
      return { ok: true, reason: null, cost: chosen.cost, branches: branches, branch: chosen };
    }

    minCost = branches[0].cost;
    for (i = 1; i < branches.length; i += 1) {
      if (branches[i].cost < minCost) {
        minCost = branches[i].cost;
      }
    }
    if (game.coins < minCost) {
      return { ok: false, reason: 'not_enough_coins', cost: minCost, branches: branches };
    }
    return { ok: true, reason: null, cost: minCost, branches: branches };
  }

  function branch(game, towerId, branchId) {
    var check, next, tower, br, keys, i, k, branchToken, slotUpper;
    if (branchId === undefined || branchId === null || branchId === '') {
      return game;
    }
    check = canBranch(game, towerId, branchId);
    if (!check.ok || !check.branch) {
      return game;
    }

    next = cloneDeep(game);
    tower = findById(next.towers, towerId);
    br = check.branch;

    next.coins -= br.cost;
    tower.level += 1;
    tower.maxLevel = tower.level;
    tower.invested += br.cost;
    tower.branch = br.id;
    tower.branchSlot = br.slot;
    tower.branchName = br.name;

    keys = Object.keys(br);
    for (i = 0; i < keys.length; i += 1) {
      k = keys[i];
      if (k !== 'cost' && k !== 'id' && k !== 'slot') {
        tower[k] = cloneDeep(br[k]);
      }
    }

    next.stats.towersBranched = (next.stats.towersBranched || 0) + 1;
    next.stats.maxTowerLevel = Math.max(next.stats.maxTowerLevel || 0, tower.level);
    if (!Array.isArray(next.stats.branchesChosen)) {
      next.stats.branchesChosen = [];
    }
    branchToken = tower.type + ':' + br.id;
    if (next.stats.branchesChosen.indexOf(branchToken) === -1) {
      next.stats.branchesChosen.push(branchToken);
    }
    if (!Array.isArray(next.stats.branchSlotsChosen)) {
      next.stats.branchSlotsChosen = [];
    }
    slotUpper = String(br.slot || '').toUpperCase();
    if (slotUpper && next.stats.branchSlotsChosen.indexOf(slotUpper) === -1) {
      next.stats.branchSlotsChosen.push(slotUpper);
    }
    trackSpentCoins(next);
    return next;
  }

  function getSellRefund(game, towerId) {
    var tower, ratio;
    if (!game) { return 0; }
    tower = findById(game.towers, towerId);
    if (!tower) { return 0; }
    ratio = isFiniteNumber(game.level.sellRefundRatio) ? game.level.sellRefundRatio : 0.7;
    return Math.max(0, Math.floor(tower.invested * ratio));
  }

  function sell(game, towerId) {
    var refund, next, i, idx;
    if (!game || game.completed) {
      return game;
    }
    idx = -1;
    for (i = 0; i < game.towers.length; i += 1) {
      if (game.towers[i].id === towerId) {
        idx = i;
        break;
      }
    }
    if (idx === -1) {
      return game;
    }

    refund = getSellRefund(game, towerId);
    next = cloneDeep(game);
    next.towers.splice(idx, 1);
    next.coins += refund;
    next.stats.towersSold += 1;
    return next;
  }

  function startWave(game) {
    var next, waveIndex, waveDef, groups, queue, g, i, group, baseHpMult, groupHpMult, delay, gap, count, routeIdx, pathsCount;
    if (!game || game.completed || game.waveActive) {
      return game;
    }
    waveIndex = game.wavesCleared;
    if (waveIndex < 0 || waveIndex >= game.level.waves.length) {
      return game;
    }

    next = cloneDeep(game);
    waveDef = next.level.waves[waveIndex];
    baseHpMult = isFiniteNumber(waveDef.hpMultiplier) && waveDef.hpMultiplier > 0 ? waveDef.hpMultiplier : 1;
    groups = Array.isArray(waveDef.groups) ? waveDef.groups : [];
    pathsCount = (Array.isArray(next.level.paths) && next.level.paths.length > 0) ? next.level.paths.length : 1;
    queue = [];

    for (g = 0; g < groups.length; g += 1) {
      group = groups[g];
      if (!group || !findById(next.level.enemyTypes, group.enemy)) {
        continue;
      }
      count = isFiniteNumber(group.count) ? Math.max(0, Math.floor(group.count)) : 0;
      delay = isFiniteNumber(group.delay) ? Math.max(0, group.delay) : 0;
      gap = isFiniteNumber(group.gap) ? Math.max(0, group.gap) : 800;
      groupHpMult = isFiniteNumber(group.hpMultiplier) && group.hpMultiplier > 0
        ? (baseHpMult * group.hpMultiplier)
        : baseHpMult;
      routeIdx = isFiniteNumber(group.pathIndex)
        ? clamp(Math.floor(group.pathIndex), 0, pathsCount - 1)
        : -1;

      for (i = 0; i < count; i += 1) {
        queue.push({
          enemyTypeId: group.enemy,
          spawnAtMs: delay + i * gap,
          hpMultiplier: groupHpMult,
          routeIndex: routeIdx >= 0 ? routeIdx : (i % pathsCount),
          order: queue.length
        });
      }
    }

    queue.sort(function (a, b) {
      if (a.spawnAtMs !== b.spawnAtMs) {
        return a.spawnAtMs - b.spawnAtMs;
      }
      return a.order - b.order;
    });

    next.wave = waveIndex + 1;
    next.waveActive = true;
    next.waveTimeMs = 0;
    next.waveLeaks = 0;
    next.status = 'running';
    next.spawnQueue = queue;
    return next;
  }

  function answerChallenge(game, choiceIndex) {
    var next, cur, rng, effectiveWave;
    if (!game || game.completed || !game.challenge || !game.challenge.enabled) {
      return game;
    }
    cur = game.challenge.current;
    if (!cur || !isFiniteNumber(choiceIndex)) {
      return game;
    }

    next = cloneDeep(game);
    if (Math.floor(choiceIndex) === cur.correctIndex) {
      next.coins += cur.reward;
      next.stats.coinsEarnedChallenges += cur.reward;
      next.stats.coinsEarned = (next.stats.coinsEarned || 0) + cur.reward;
      next.challenge.answeredCorrect += 1;
      next.stats.correctAnswers = next.challenge.answeredCorrect;
      next.stats.correctStreak = (next.stats.correctStreak || 0) + 1;
      next.stats.maxCorrectStreak = Math.max(next.stats.maxCorrectStreak || 0, next.stats.correctStreak);
      rng = mulberry32(next.rngState);
      effectiveWave = Math.max(1, next.wave || (next.wavesCleared + 1));
      next.challenge.current = generateNextChallengeItem(rng, next.challenge, effectiveWave, next.wavesTotal);
      next.challenge.cooldownMs = 0;
      next.rngState = rng.getState();
    } else {
      next.challenge.answeredWrong += 1;
      next.stats.wrongAnswers = next.challenge.answeredWrong;
      next.stats.correctStreak = 0;
      next.challenge.current = null;
      next.challenge.cooldownMs = 3000;
    }
    return next;
  }

  function resolveEffectDurationMs(effect) {
    if (isFiniteNumber(effect.durationMs)) {
      return Math.max(0, effect.durationMs);
    }
    if (isFiniteNumber(effect.duration)) {
      return effect.duration <= 20 ? Math.max(0, effect.duration * 1000) : Math.max(0, effect.duration);
    }
    return 1500;
  }

  function findEffectByType(effects, typeName) {
    var i;
    if (!Array.isArray(effects)) { return null; }
    for (i = 0; i < effects.length; i += 1) {
      if (effects[i] && effects[i].type === typeName) {
        return effects[i];
      }
    }
    return null;
  }

  function resolveTargetCount(effect, defaultCount) {
    if (!effect || typeof effect !== 'object') {
      return defaultCount;
    }
    if (isFiniteNumber(effect.count)) {
      return Math.max(1, Math.floor(effect.count));
    }
    if (isFiniteNumber(effect.maxTargets)) {
      return Math.max(1, Math.floor(effect.maxTargets));
    }
    if (isFiniteNumber(effect.targets)) {
      return Math.max(1, Math.floor(effect.targets));
    }
    if (isFiniteNumber(effect.jumps)) {
      return 1 + Math.max(0, Math.floor(effect.jumps));
    }
    if (isFiniteNumber(effect.pierce)) {
      return Math.max(1, Math.floor(effect.pierce));
    }
    return defaultCount;
  }

  /* Lameda soomuse (armor) arvestamine igal tabamusel, minimaalselt 1 kahju */
  function getSynergyMultiplier(tower, enemy) {
    var list = BALANCE_DATA.synergy;
    var mult = 1;
    var i, j, rule, eff;
    if (!tower || !enemy || !Array.isArray(enemy.effects) || enemy.effects.length === 0) {
      return 1;
    }
    for (i = 0; i < list.length; i += 1) {
      rule = list[i];
      if (tower.type !== rule.tower) {
        continue;
      }
      for (j = 0; j < enemy.effects.length; j += 1) {
        eff = enemy.effects[j];
        if (eff && eff.type === rule.requires && eff.remainingMs > 0) {
          mult *= rule.multiplier;
          break;
        }
      }
    }
    return mult;
  }

  /* tower on valikuline: kui antud, arvestatakse sünergiat (BALANCE_DATA.synergy) */
  function computeHitDamage(rawDamage, enemy, tower) {
    var dmg = isFiniteNumber(rawDamage) ? rawDamage : 0;
    var armor;
    if (dmg <= 0) {
      return 0;
    }
    if (tower) {
      dmg = dmg * getSynergyMultiplier(tower, enemy);
    }
    armor = (enemy && isFiniteNumber(enemy.armor) && enemy.armor > 0) ? enemy.armor : 0;
    if (armor > 0) {
      return Math.max(1, dmg - armor);
    }
    return dmg;
  }

  function applyStatusEffectsToEnemy(enemy, effects) {
    var i, eff, durMs, j, existing, factor, dps, tickMs, dmgPerTick, maxStacks;
    if (!Array.isArray(effects) || effects.length === 0) {
      return;
    }
    for (i = 0; i < effects.length; i += 1) {
      eff = effects[i];
      if (!eff || typeof eff !== 'object') {
        continue;
      }
      if (eff.type === 'slow') {
        durMs = resolveEffectDurationMs(eff);
        factor = isFiniteNumber(eff.factor) ? clamp(eff.factor, 0.1, 1) : 0.6;
        existing = null;
        for (j = 0; j < enemy.effects.length; j += 1) {
          if (enemy.effects[j].type === 'slow') {
            existing = enemy.effects[j];
            break;
          }
        }
        if (existing) {
          existing.factor = Math.min(existing.factor, factor);
          existing.remainingMs = Math.max(existing.remainingMs, durMs);
        } else {
          enemy.effects.push({
            type: 'slow',
            factor: factor,
            remainingMs: durMs
          });
        }
      } else if (eff.type === 'stun') {
        durMs = resolveEffectDurationMs(eff);
        enemy.effects.push({
          type: 'stun',
          remainingMs: durMs
        });
      } else if (eff.type === 'poison') {
        durMs = resolveEffectDurationMs(eff);
        tickMs = (isFiniteNumber(eff.tickMs) && eff.tickMs >= TICK_MS)
          ? Math.floor(eff.tickMs)
          : 500;
        dmgPerTick = isFiniteNumber(eff.damagePerTick)
          ? Math.max(0, eff.damagePerTick)
          : (isFiniteNumber(eff.damage)
              ? Math.max(0, eff.damage)
              : (isFiniteNumber(eff.dps) ? Math.max(0, eff.dps * (tickMs / 1000)) : 5));
        maxStacks = (isFiniteNumber(eff.maxStacks) && eff.maxStacks >= 1)
          ? Math.floor(eff.maxStacks)
          : 1;
        existing = null;
        for (j = 0; j < enemy.effects.length; j += 1) {
          if (enemy.effects[j].type === 'poison') {
            existing = enemy.effects[j];
            break;
          }
        }
        if (existing) {
          existing.remainingMs = Math.max(existing.remainingMs, durMs);
          if (maxStacks > 1) {
            existing.stacks = Math.min(maxStacks, (existing.stacks || 1) + 1);
          }
          if (dmgPerTick / tickMs >= existing.damagePerTick / existing.tickMs) {
            existing.damagePerTick = dmgPerTick;
            existing.tickMs = tickMs;
          }
        } else {
          enemy.effects.push({
            type: 'poison',
            remainingMs: durMs,
            tickMs: tickMs,
            elapsedMs: 0,
            damagePerTick: dmgPerTick,
            stacks: 1
          });
        }
      } else if (eff.type === 'dot' || eff.type === 'burn') {
        durMs = resolveEffectDurationMs(eff);
        dps = isFiniteNumber(eff.dps) ? Math.max(0, eff.dps) : (isFiniteNumber(eff.damage) ? Math.max(0, eff.damage) : 4);
        enemy.effects.push({
          type: 'dot',
          dps: dps,
          remainingMs: durMs
        });
      }
    }
  }

  function getRouteForEnemy(level, enemy) {
    var baseRoute, idx;
    if (Array.isArray(level.paths) && level.paths.length > 0) {
      idx = (enemy && isFiniteNumber(enemy.routeIndex))
        ? clamp(Math.floor(enemy.routeIndex), 0, level.paths.length - 1)
        : 0;
      baseRoute = level.paths[idx];
    } else {
      baseRoute = level.path;
    }
    if (enemy && enemy.flying && baseRoute.length >= 2) {
      return [baseRoute[0], baseRoute[baseRoute.length - 1]];
    }
    return baseRoute;
  }

  function advanceEnemyAlongPath(enemy, path, moveDistance) {
    var remaining = moveDistance;
    var p0, p1, dx, dy, segLen, leftInSeg, ratio;

    while (remaining > 0 && enemy.pathIndex < path.length - 1) {
      p0 = path[enemy.pathIndex];
      p1 = path[enemy.pathIndex + 1];
      dx = p1.x - p0.x;
      dy = p1.y - p0.y;
      segLen = Math.sqrt(dx * dx + dy * dy);

      if (segLen <= 1e-9) {
        enemy.pathIndex += 1;
        enemy.segOffset = 0;
        enemy.x = p1.x;
        enemy.y = p1.y;
        continue;
      }

      leftInSeg = segLen - enemy.segOffset;
      if (remaining < leftInSeg - 1e-9) {
        enemy.segOffset += remaining;
        enemy.distanceTraveled += remaining;
        remaining = 0;
        ratio = enemy.segOffset / segLen;
        enemy.x = p0.x + dx * ratio;
        enemy.y = p0.y + dy * ratio;
      } else {
        enemy.distanceTraveled += leftInSeg;
        remaining = Math.max(0, remaining - leftInSeg);
        enemy.pathIndex += 1;
        enemy.segOffset = 0;
        enemy.x = p1.x;
        enemy.y = p1.y;
      }
    }

    return enemy.pathIndex >= path.length - 1;
  }

  /* Ahellöök (chain): tabab kuni N lähimat vaenlast järjest, iga hüpe -25% kahju */
  function executeChainAttack(next, tower, bestTarget, chainEff) {
    var maxTargets = resolveTargetCount(chainEff, 3);
    var dropRatio = isFiniteNumber(chainEff.drop)
      ? clamp(chainEff.drop, 0, 0.95)
      : (isFiniteNumber(chainEff.falloff) ? clamp(chainEff.falloff, 0, 0.95) : 0.25);
    var hopFactor = isFiniteNumber(chainEff.factor)
      ? clamp(chainEff.factor, 0.05, 1)
      : (1 - dropRatio);
    var jumpRange = isFiniteNumber(chainEff.jumpRange)
      ? Math.max(0.1, chainEff.jumpRange)
      : (isFiniteNumber(chainEff.range) ? Math.max(0.1, chainEff.range) : Math.max(2.5, tower.range));
    var jumpRangeSq = jumpRange * jumpRange;
    var currentRawDmg = tower.damage;
    var hitIds = [bestTarget.id];
    var points = [
      { x: tower.x, y: tower.y },
      { x: bestTarget.x, y: bestTarget.y }
    ];
    var prevTarget = bestTarget;
    var j, cand, dx, dy, distSq, nearest, nearestDistSq;

    bestTarget.hp -= computeHitDamage(currentRawDmg, bestTarget, tower);
    applyStatusEffectsToEnemy(bestTarget, tower.effects);

    while (hitIds.length < maxTargets) {
      nearest = null;
      nearestDistSq = Infinity;
      for (j = 0; j < next.enemies.length; j += 1) {
        cand = next.enemies[j];
        if (cand.hp <= 0 || hitIds.indexOf(cand.id) !== -1) {
          continue;
        }
        dx = cand.x - prevTarget.x;
        dy = cand.y - prevTarget.y;
        distSq = dx * dx + dy * dy;
        if (distSq <= jumpRangeSq + 1e-9) {
          if (
            !nearest ||
            distSq < nearestDistSq - 1e-9 ||
            (Math.abs(distSq - nearestDistSq) <= 1e-9 && cand.distanceTraveled > nearest.distanceTraveled)
          ) {
            nearest = cand;
            nearestDistSq = distSq;
          }
        }
      }

      if (!nearest) {
        break;
      }

      currentRawDmg = currentRawDmg * hopFactor;
      nearest.hp -= computeHitDamage(currentRawDmg, nearest, tower);
      applyStatusEffectsToEnemy(nearest, tower.effects);
      hitIds.push(nearest.id);
      points.push({ x: nearest.x, y: nearest.y });
      prevTarget = nearest;
    }

    next.shots.push({
      fromX: tower.x,
      fromY: tower.y,
      toX: bestTarget.x,
      toY: bestTarget.y,
      type: tower.type,
      effect: 'chain',
      points: points,
      ttlMs: 180
    });
  }

  /* Läbistav lask (pierce): kuul läbib kuni N vaenlast sirgjoones */
  function executePierceAttack(next, tower, bestTarget, pierceEff) {
    var maxTargets = resolveTargetCount(pierceEff, 3);
    var dirX = bestTarget.x - tower.x;
    var dirY = bestTarget.y - tower.y;
    var dirLen = Math.sqrt(dirX * dirX + dirY * dirY);
    var ux = dirLen > 1e-9 ? (dirX / dirLen) : 1;
    var uy = dirLen > 1e-9 ? (dirY / dirLen) : 0;
    var pierceLength = isFiniteNumber(pierceEff.length)
      ? Math.max(dirLen, pierceEff.length)
      : (isFiniteNumber(pierceEff.range) ? Math.max(dirLen, pierceEff.range) : Math.max(dirLen, tower.range));
    var hitWidth = isFiniteNumber(pierceEff.width)
      ? Math.max(0.05, pierceEff.width)
      : (isFiniteNumber(pierceEff.radius) ? Math.max(0.05, pierceEff.radius) : 0.35);
    var falloff = isFiniteNumber(pierceEff.falloff) ? clamp(pierceEff.falloff, 0, 0.95) : 0;
    var candidates = [];
    var j, cand, vx, vy, proj, perp, hitCount, rawDmg;

    for (j = 0; j < next.enemies.length; j += 1) {
      cand = next.enemies[j];
      if (cand.hp <= 0) {
        continue;
      }
      if (cand.id === bestTarget.id) {
        candidates.push({ enemy: cand, proj: dirLen });
        continue;
      }
      vx = cand.x - tower.x;
      vy = cand.y - tower.y;
      proj = vx * ux + vy * uy;
      perp = Math.abs(vx * uy - vy * ux);
      if (proj >= -0.05 && proj <= pierceLength + hitWidth + 1e-9 && perp <= hitWidth + 1e-9) {
        candidates.push({ enemy: cand, proj: proj });
      }
    }

    candidates.sort(function (a, b) {
      if (Math.abs(a.proj - b.proj) > 1e-9) {
        return a.proj - b.proj;
      }
      return b.enemy.distanceTraveled - a.enemy.distanceTraveled;
    });

    hitCount = Math.min(maxTargets, candidates.length);
    for (j = 0; j < hitCount; j += 1) {
      cand = candidates[j].enemy;
      rawDmg = falloff > 0 ? (tower.damage * Math.pow(1 - falloff, j)) : tower.damage;
      cand.hp -= computeHitDamage(rawDmg, cand, tower);
      applyStatusEffectsToEnemy(cand, tower.effects);
    }

    next.shots.push({
      fromX: tower.x,
      fromY: tower.y,
      toX: tower.x + ux * pierceLength,
      toY: tower.y + uy * pierceLength,
      type: tower.type,
      effect: 'pierce',
      ttlMs: 180
    });
  }

  function stepOnce(game) {
    var next, rng, effectiveWave, i, j, item, et, spawnRoute, startPt, maxHp, routeIdx;
    var enemy, nextEffects, eff, speedFactor, stunned, reachedEnd, activePath;
    var surviving, tower, rangeSq, bestTarget, dx, dy, distSq, splash, splashRadiusSq, splashFactor, other;
    var chainEff, pierceEff, poisonEff, shotEffect;
    var passiveCfg, remainingShots;

    if (!game || game.completed) {
      return game;
    }

    next = cloneDeep(game);

    /* Aeguvad visuaalsed lasud */
    remainingShots = [];
    for (i = 0; i < next.shots.length; i += 1) {
      next.shots[i].ttlMs -= TICK_MS;
      if (next.shots[i].ttlMs > 0) {
        remainingShots.push(next.shots[i]);
      }
    }
    next.shots = remainingShots;

    /* Ülesande ooteaja tiksumine */
    if (next.challenge && next.challenge.enabled && !next.challenge.current && next.challenge.cooldownMs > 0) {
      next.challenge.cooldownMs = Math.max(0, next.challenge.cooldownMs - TICK_MS);
      if (next.challenge.cooldownMs === 0) {
        rng = mulberry32(next.rngState);
        effectiveWave = Math.max(1, next.wave || (next.wavesCleared + 1));
        next.challenge.current = generateNextChallengeItem(rng, next.challenge, effectiveWave, next.wavesTotal);
        next.rngState = rng.getState();
      }
    }

    if (!next.waveActive) {
      return next;
    }

    next.tick += 1;
    next.timeMs += TICK_MS;
    next.waveTimeMs += TICK_MS;

    /* Passiivne sissetulek, kui ülesanded on välja lülitatud või tase lubab alati */
    passiveCfg = next.level.passiveIncome;
    if (passiveCfg && ((!next.challenge || !next.challenge.enabled) || passiveCfg.always)) {
      next.passiveTimerMs += TICK_MS;
      while (next.passiveTimerMs >= passiveCfg.intervalMs) {
        next.passiveTimerMs -= passiveCfg.intervalMs;
        next.coins += passiveCfg.coins;
        next.stats.coinsEarnedPassive += passiveCfg.coins;
        next.stats.coinsEarned = (next.stats.coinsEarned || 0) + passiveCfg.coins;
      }
    }

    /* Vaenlaste sündimine järjekorrast */
    while (next.spawnQueue.length > 0 && next.spawnQueue[0].spawnAtMs <= next.waveTimeMs) {
      item = next.spawnQueue.shift();
      et = findById(next.level.enemyTypes, item.enemyTypeId);
      if (!et) {
        continue;
      }
      routeIdx = isFiniteNumber(item.routeIndex) ? Math.max(0, Math.floor(item.routeIndex)) : 0;
      spawnRoute = (Array.isArray(next.level.paths) && next.level.paths[routeIdx])
        ? next.level.paths[routeIdx]
        : next.level.path;
      startPt = spawnRoute[0];
      maxHp = Math.max(1, Math.round(et.hp * item.hpMultiplier));
      next.enemies.push({
        id: 'e' + String(next.nextEntityId),
        type: et.id,
        name: et.name || et.id,
        x: startPt.x,
        y: startPt.y,
        routeIndex: routeIdx,
        pathIndex: 0,
        segOffset: 0,
        distanceTraveled: 0,
        hp: maxHp,
        maxHp: maxHp,
        baseSpeed: et.speed,
        armor: isFiniteNumber(et.armor) ? Math.max(0, et.armor) : 0,
        regen: isFiniteNumber(et.regen) ? Math.max(0, et.regen) : 0,
        flying: et.flying === true,
        reward: isFiniteNumber(et.reward) ? et.reward : 5,
        damage: isFiniteNumber(et.damage) ? Math.max(1, Math.floor(et.damage)) : 1,
        effects: []
      });
      next.nextEntityId += 1;
      next.stats.enemiesSpawned += 1;
    }

    /* Olekuefektid, taastumine (regen) ja vaenlaste liikumine */
    surviving = [];
    for (i = 0; i < next.enemies.length; i += 1) {
      enemy = next.enemies[i];
      speedFactor = 1;
      stunned = false;
      nextEffects = [];

      for (j = 0; j < enemy.effects.length; j += 1) {
        eff = enemy.effects[j];
        if (eff.type === 'poison') {
          eff.elapsedMs = (isFiniteNumber(eff.elapsedMs) ? eff.elapsedMs : 0) + TICK_MS;
          while (eff.elapsedMs >= eff.tickMs - 1e-9) {
            enemy.hp -= eff.damagePerTick * (eff.stacks || 1);
            eff.elapsedMs -= eff.tickMs;
          }
        } else if (eff.type === 'dot') {
          enemy.hp -= eff.dps * (TICK_MS / 1000);
        } else if (eff.type === 'stun' && eff.remainingMs > 0) {
          stunned = true;
        } else if (eff.type === 'slow' && eff.remainingMs > 0) {
          speedFactor = Math.min(speedFactor, eff.factor);
        }
        eff.remainingMs -= TICK_MS;
        if (eff.remainingMs > 0) {
          nextEffects.push(eff);
        }
      }
      enemy.effects = nextEffects;

      if (enemy.hp <= 0) {
        recordKill(next, enemy.reward);
        continue;
      }

      if (isFiniteNumber(enemy.regen) && enemy.regen > 0 && enemy.hp < enemy.maxHp) {
        enemy.hp = Math.min(enemy.maxHp, enemy.hp + enemy.regen * (TICK_MS / 1000));
      }

      if (stunned) {
        speedFactor = 0;
      }

      activePath = getRouteForEnemy(next.level, enemy);
      reachedEnd = advanceEnemyAlongPath(
        enemy,
        activePath,
        enemy.baseSpeed * speedFactor * (TICK_MS / 1000)
      );

      if (reachedEnd) {
        next.lives = Math.max(0, next.lives - enemy.damage);
        next.waveLeaks = (next.waveLeaks || 0) + 1;
        next.stats.enemiesLeaked += 1;
        next.stats.leaks = next.stats.enemiesLeaked;
        if (next.lives <= 0) {
          next.lives = 0;
          next.waveActive = false;
          next.completed = true;
          next.solved = false;
          next.won = false;
          next.lost = true;
          next.status = 'lost';
          next.spawnQueue = [];
          next.enemies = [];
          return next;
        }
      } else {
        surviving.push(enemy);
      }
    }
    next.enemies = surviving;

    /* Tornide tulistamine */
    for (i = 0; i < next.towers.length; i += 1) {
      tower = next.towers[i];
      tower.cooldownMs = Math.max(0, tower.cooldownMs - TICK_MS);
      if (tower.cooldownMs > 0 || next.enemies.length === 0) {
        continue;
      }

      rangeSq = tower.range * tower.range;
      bestTarget = null;
      for (j = 0; j < next.enemies.length; j += 1) {
        enemy = next.enemies[j];
        if (enemy.hp <= 0) {
          continue;
        }
        if (enemy.flying && tower.groundOnly === true) {
          continue;
        }
        dx = enemy.x - tower.x;
        dy = enemy.y - tower.y;
        distSq = dx * dx + dy * dy;
        if (distSq <= rangeSq + 1e-9) {
          if (!bestTarget || enemy.distanceTraveled > bestTarget.distanceTraveled) {
            bestTarget = enemy;
          }
        }
      }

      if (!bestTarget) {
        continue;
      }

      tower.cooldownMs = tower.rate > 0 ? Math.max(TICK_MS, Math.round(1000 / tower.rate)) : 1000;
      chainEff = findEffectByType(tower.effects, 'chain');
      pierceEff = findEffectByType(tower.effects, 'pierce');

      if (pierceEff) {
        executePierceAttack(next, tower, bestTarget, pierceEff);
      } else if (chainEff) {
        executeChainAttack(next, tower, bestTarget, chainEff);
      } else {
        splash = findEffectByType(tower.effects, 'splash');
        poisonEff = findEffectByType(tower.effects, 'poison');
        shotEffect = poisonEff ? 'poison' : (splash ? 'splash' : 'normal');

        next.shots.push({
          fromX: tower.x,
          fromY: tower.y,
          toX: bestTarget.x,
          toY: bestTarget.y,
          type: tower.type,
          effect: shotEffect,
          ttlMs: 150
        });

        bestTarget.hp -= computeHitDamage(tower.damage, bestTarget, tower);
        applyStatusEffectsToEnemy(bestTarget, tower.effects);

        if (splash && isFiniteNumber(splash.radius) && splash.radius > 0) {
          splashRadiusSq = splash.radius * splash.radius;
          splashFactor = isFiniteNumber(splash.factor) ? clamp(splash.factor, 0, 2) : 0.5;
          for (j = 0; j < next.enemies.length; j += 1) {
            other = next.enemies[j];
            if (other.id === bestTarget.id || other.hp <= 0) {
              continue;
            }
            if (other.flying && tower.groundOnly === true) {
              continue;
            }
            dx = other.x - bestTarget.x;
            dy = other.y - bestTarget.y;
            if (dx * dx + dy * dy <= splashRadiusSq + 1e-9) {
              other.hp -= computeHitDamage(tower.damage * splashFactor, other, tower);
              applyStatusEffectsToEnemy(other, tower.effects);
            }
          }
        }
      }

      surviving = [];
      for (j = 0; j < next.enemies.length; j += 1) {
        enemy = next.enemies[j];
        if (enemy.hp <= 0) {
          recordKill(next, enemy.reward);
        } else {
          surviving.push(enemy);
        }
      }
      next.enemies = surviving;
    }

    /* Laine lõpu kontroll */
    if (next.spawnQueue.length === 0 && next.enemies.length === 0 && next.lives > 0) {
      next.waveActive = false;
      next.wavesCleared += 1;
      next.score = next.wavesCleared;
      next.stats.wavesCleared = next.wavesCleared;
      if ((next.waveLeaks || 0) === 0) {
        next.stats.perfectWaves = (next.stats.perfectWaves || 0) + 1;
      }
      if (next.wavesCleared >= next.wavesTotal) {
        next.completed = true;
        next.solved = true;
        next.won = true;
        next.lost = false;
        next.status = 'won';
        recordCompletedLevel(next);
        recordLevelStars(next);
      } else {
        next.status = 'between_waves';
      }
    }

    return next;
  }

  function step(game, ticks) {
    var count = isFiniteNumber(ticks) ? Math.max(1, Math.floor(ticks)) : 1;
    var state = game;
    var i;
    for (i = 0; i < count; i += 1) {
      state = stepOnce(state);
      if (!state || state.completed) {
        break;
      }
    }
    return state;
  }

  function forceWin(game) {
    var next;
    if (!game) { return game; }
    next = cloneDeep(game);
    next.wave = next.wavesTotal;
    next.wavesCleared = next.wavesTotal;
    next.score = next.wavesTotal;
    next.stats = normalizeStats(next.stats, next);
    next.stats.wavesCleared = next.wavesTotal;
    next.lives = Math.max(1, next.lives);
    next.waveActive = false;
    next.enemies = [];
    next.spawnQueue = [];
    next.shots = [];
    next.completed = true;
    next.solved = true;
    next.won = true;
    next.lost = false;
    next.status = 'won';
    recordCompletedLevel(next);
    recordLevelStars(next);
    return next;
  }

  function buildBaseOutcome(game, prizesOverride) {
    var wavesCleared = (game && isFiniteNumber(game.wavesCleared)) ? game.wavesCleared : 0;
    var wavesTotal = (game && isFiniteNumber(game.wavesTotal)) ? game.wavesTotal : DEFAULT_LEVELS[0].waves.length;
    var lives = (game && isFiniteNumber(game.lives)) ? game.lives : 0;
    var prizesList = prizesOverride !== undefined
      ? prizesOverride
      : (game && game.prizes ? game.prizes : DEFAULT_PRIZES);
    var prizeInfo = resolvePrize(wavesCleared, prizesList);
    var code = prizeInfo.code || 'TD5';

    return {
      module: MODULE_ID,
      score: wavesCleared,
      waves: wavesCleared,
      wavesTotal: wavesTotal,
      lives: lives,
      label: prizeInfo.label,
      prize: prizeInfo.prize,
      code: code,
      rewardCode: code,
      note: prizeInfo.note,
      solved: Boolean(game && game.solved),
      completed: Boolean(game && game.completed),
      seed: game ? game.seed : 'kaitseliin-1'
    };
  }

  function getAchievements(game, achievementsOverride) {
    var list = (Array.isArray(achievementsOverride) && achievementsOverride.length > 0)
      ? achievementsOverride
      : ACHIEVEMENTS;
    var stats = normalizeStats(game && game.stats, game);
    var outcome = buildBaseOutcome(game);
    var out = [];
    var i, item, unlocked;

    for (i = 0; i < list.length; i += 1) {
      item = list[i];
      if (!item || typeof item !== 'object' || typeof item.id !== 'string') {
        continue;
      }
      unlocked = false;
      if (typeof item.check === 'function') {
        try {
          unlocked = Boolean(item.check(stats, outcome));
        } catch (e) {
          unlocked = false;
        }
      }
      out.push({
        id: item.id,
        name: String(item.name || item.id),
        description: String(item.description || ''),
        unlocked: unlocked
      });
    }

    return out;
  }

  function getOutcome(game, prizesOverride) {
    var outcome = buildBaseOutcome(game, prizesOverride);
    var achList = getAchievements(game);
    var unlockedIds = [];
    var i;

    for (i = 0; i < achList.length; i += 1) {
      if (achList[i].unlocked) {
        unlockedIds.push(achList[i].id);
      }
    }

    outcome.achievements = unlockedIds;
    outcome.stars = computeStars(game);
    outcome.bestStars = (game && game.level && game.levelStars && isFiniteNumber(game.levelStars[game.level.id]))
      ? clamp(Math.floor(game.levelStars[game.level.id]), 0, 3)
      : 0;
    return outcome;
  }

  /* Lainete eelvaade (ainult lugemine): järgmised count lainet, mida pole veel alustatud.
     waveIndex on 0-põhine. groups koondab vaenlasetüübi järgi, traits: flying, armor, regen, boss. */
  function getWavePreview(game, count) {
    var out = [];
    var level, waves, from, n, wi, wave, groups, g, grp, et, byType, order, k, traits, t, c;
    if (!game || !game.level || !Array.isArray(game.level.waves)) {
      return out;
    }
    level = game.level;
    waves = level.waves;
    n = isFiniteNumber(count) ? Math.max(0, Math.floor(count)) : BALANCE_DATA.preview.defaultCount;
    from = isFiniteNumber(game.wavesCleared) ? Math.max(0, Math.floor(game.wavesCleared)) : 0;
    if (game.waveActive) {
      from += 1;
    }
    for (wi = from; wi < waves.length && out.length < n; wi += 1) {
      wave = waves[wi];
      groups = (wave && Array.isArray(wave.groups)) ? wave.groups : [];
      byType = {};
      order = [];
      traits = [];
      for (g = 0; g < groups.length; g += 1) {
        grp = groups[g];
        et = grp ? findById(level.enemyTypes, grp.enemy) : null;
        if (!et) {
          continue;
        }
        c = isFiniteNumber(grp.count) ? Math.max(0, Math.floor(grp.count)) : 0;
        if (c <= 0) {
          continue;
        }
        if (!byType[et.id]) {
          byType[et.id] = { type: et.id, count: 0 };
          order.push(et.id);
        }
        byType[et.id].count += c;
        if (et.flying === true) { traits.push('flying'); }
        if (isFiniteNumber(et.armor) && et.armor > 0) { traits.push('armor'); }
        if (isFiniteNumber(et.regen) && et.regen > 0) { traits.push('regen'); }
        if (grp.boss === true) { traits.push('boss'); }
      }
      t = [];
      for (k = 0; k < traits.length; k += 1) {
        if (t.indexOf(traits[k]) === -1) {
          t.push(traits[k]);
        }
      }
      out.push({
        waveIndex: wi,
        groups: order.map(function (id) { return byType[id]; }),
        traits: t
      });
    }
    return out;
  }

  function serialize(game) {
    return normalizeGameSnapshot(game);
  }

  var TdEngine = Object.freeze({
    MODULE_ID: MODULE_ID,
    TICK_MS: TICK_MS,
    BALANCE_DATA: BALANCE_DATA,
    ACHIEVEMENTS: ACHIEVEMENTS,
    DEFAULT_PRIZES: DEFAULT_PRIZES,
    DEFAULT_LEVELS: DEFAULT_LEVELS,
    DEFAULT_THEME: DEFAULT_THEME,
    DEFAULT_CHALLENGE: DEFAULT_CHALLENGE,
    hashString: hashString,
    mulberry32: mulberry32,
    normalizePrizes: normalizePrizes,
    resolvePrize: resolvePrize,
    normalizeLevels: normalizeLevels,
    isLevelUnlocked: isLevelUnlocked,
    createGame: createGame,
    changeLevel: changeLevel,
    canBuild: canBuild,
    build: build,
    buildTower: build,
    canUpgrade: canUpgrade,
    upgrade: upgrade,
    upgradeTower: upgrade,
    canBranch: canBranch,
    branch: branch,
    branchTower: branch,
    getSellRefund: getSellRefund,
    sell: sell,
    sellTower: sell,
    startWave: startWave,
    answerChallenge: answerChallenge,
    step: step,
    forceWin: forceWin,
    getAchievements: getAchievements,
    getOutcome: getOutcome,
    getWavePreview: getWavePreview,
    serialize: serialize
  });

  root.AdModules = root.AdModules || {};
  root.AdModules.TdEngine = TdEngine;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
