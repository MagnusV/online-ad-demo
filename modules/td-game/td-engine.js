(function (root) {
  'use strict';

  var MODULE_ID = 'td-game';
  var TICK_MS = 50;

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

  var DEFAULT_LEVELS = freezeDeep([
    {
      id: 'piiripost',
      name: 'Piiripost',
      grid: { w: 12, h: 8 },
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
      startCoins: 110,
      startLives: 10,
      sellRefundRatio: 0.7,
      passiveIncome: {
        intervalMs: 2500,
        coins: 9
      },
      towerTypes: [
        {
          id: 'rapid',
          name: 'Valvetorn',
          description: 'Kiire tulega kergetorn parvede tõrjumiseks.',
          cost: 50,
          damage: 9,
          range: 2.3,
          rate: 2.4,
          effects: [],
          upgrades: [
            {
              cost: 45,
              damage: 14,
              range: 2.5,
              rate: 2.8,
              effects: []
            },
            {
              cost: 70,
              damage: 20,
              range: 2.7,
              rate: 3.2,
              effects: []
            }
          ]
        },
        {
          id: 'heavy',
          name: 'Raskekahur',
          description: 'Aeglane, kuid purustava lasuga kindlusetorn.',
          cost: 75,
          damage: 34,
          range: 2.6,
          rate: 0.75,
          effects: [],
          upgrades: [
            {
              cost: 65,
              damage: 56,
              range: 2.8,
              rate: 0.85,
              effects: []
            },
            {
              cost: 95,
              damage: 85,
              range: 3.1,
              rate: 0.95,
              effects: []
            }
          ]
        },
        {
          id: 'frost',
          name: 'Pakasetorn',
          description: 'Aeglustab vaenlasi külmalainega.',
          cost: 55,
          damage: 5,
          range: 2.3,
          rate: 1.4,
          effects: [
            { type: 'slow', factor: 0.58, durationMs: 2000 },
            { type: 'splash', radius: 0.9, factor: 0.6 }
          ],
          upgrades: [
            {
              cost: 50,
              damage: 9,
              range: 2.5,
              rate: 1.6,
              effects: [
                { type: 'slow', factor: 0.48, durationMs: 2400 },
                { type: 'splash', radius: 1.15, factor: 0.7 }
              ]
            },
            {
              cost: 75,
              damage: 14,
              range: 2.8,
              rate: 1.8,
              effects: [
                { type: 'slow', factor: 0.40, durationMs: 2800 },
                { type: 'splash', radius: 1.35, factor: 0.8 }
              ]
            }
          ]
        }
      ],
      enemyTypes: [
        {
          id: 'grunt',
          name: 'Ründaja',
          hp: 84,
          speed: 1.3,
          reward: 6,
          damage: 1
        },
        {
          id: 'scout',
          name: 'Luuraja',
          hp: 52,
          speed: 2.15,
          reward: 5,
          damage: 1
        },
        {
          id: 'tank',
          name: 'Soomuk',
          hp: 270,
          speed: 0.85,
          reward: 12,
          damage: 1
        }
      ],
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
    }
  ]);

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
      grunt: '#e76f51',
      scout: '#ffd166',
      tank: '#b5838d'
    },
    towerNames: {
      rapid: 'Valvetorn',
      heavy: 'Raskekahur',
      frost: 'Pakasetorn'
    },
    enemyNames: {
      grunt: 'Ründaja',
      scout: 'Luuraja',
      tank: 'Soomuk'
    },
    icons: {
      rapid: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><polygon points="12,2 20,19 12,15 4,19" fill="currentColor"/></svg>',
      heavy: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="4" y="10" width="16" height="10" rx="2" fill="currentColor"/><rect x="9" y="3" width="6" height="9" rx="1" fill="currentColor"/></svg>',
      frost: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><polygon points="12,2 17,9 22,12 17,15 12,22 7,15 2,12 7,9" fill="currentColor"/></svg>'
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

  function normalizeLevel(raw) {
    var src = (raw && typeof raw === 'object') ? cloneDeep(raw) : cloneDeep(DEFAULT_LEVELS[0]);
    var gridW = (src.grid && isFiniteNumber(src.grid.w) && src.grid.w >= 2) ? Math.floor(src.grid.w) : 12;
    var gridH = (src.grid && isFiniteNumber(src.grid.h) && src.grid.h >= 2) ? Math.floor(src.grid.h) : 8;

    return {
      id: typeof src.id === 'string' && src.id ? src.id : 'level-1',
      name: typeof src.name === 'string' && src.name ? src.name : 'Tase 1',
      grid: { w: gridW, h: gridH },
      path: Array.isArray(src.path) && src.path.length >= 2 ? src.path : cloneDeep(DEFAULT_LEVELS[0].path),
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
      towerTypes: Array.isArray(src.towerTypes) && src.towerTypes.length > 0
        ? src.towerTypes
        : cloneDeep(DEFAULT_LEVELS[0].towerTypes),
      enemyTypes: Array.isArray(src.enemyTypes) && src.enemyTypes.length > 0
        ? src.enemyTypes
        : cloneDeep(DEFAULT_LEVELS[0].enemyTypes),
      waves: Array.isArray(src.waves) && src.waves.length > 0
        ? src.waves
        : cloneDeep(DEFAULT_LEVELS[0].waves)
    };
  }

  function normalizeLevels(levelsInput) {
    var i, out;
    if (!Array.isArray(levelsInput) || levelsInput.length === 0) {
      return [normalizeLevel(DEFAULT_LEVELS[0])];
    }
    out = [];
    for (i = 0; i < levelsInput.length; i += 1) {
      out.push(normalizeLevel(levelsInput[i]));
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

  function createGame(options) {
    var opts = (options && typeof options === 'object') ? options : {};
    var provider, snapshot, levels, levelIndex, level, seed, rng, prizes, challengeState;

    if (opts.snapshot && typeof opts.snapshot === 'object') {
      snapshot = cloneDeep(opts.snapshot);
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

    return {
      module: MODULE_ID,
      seed: seed,
      rngState: rng.getState(),
      levels: levels,
      levelIndex: levelIndex,
      level: level,
      prizes: prizes,
      tick: 0,
      tickMs: TICK_MS,
      timeMs: 0,
      waveTimeMs: 0,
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
      stats: {
        enemiesSpawned: 0,
        enemiesDefeated: 0,
        enemiesLeaked: 0,
        coinsEarnedKills: 0,
        coinsEarnedChallenges: 0,
        coinsEarnedPassive: 0,
        towersBuilt: 0,
        towersUpgraded: 0,
        towersSold: 0
      }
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
      x: parsed.x,
      y: parsed.y,
      level: 1,
      maxLevel: 1 + (Array.isArray(tt.upgrades) ? tt.upgrades.length : 0),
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
    var next, waveIndex, waveDef, groups, queue, g, i, group, hpMult, delay, gap, count;
    if (!game || game.completed || game.waveActive) {
      return game;
    }
    waveIndex = game.wavesCleared;
    if (waveIndex < 0 || waveIndex >= game.level.waves.length) {
      return game;
    }

    next = cloneDeep(game);
    waveDef = next.level.waves[waveIndex];
    hpMult = isFiniteNumber(waveDef.hpMultiplier) && waveDef.hpMultiplier > 0 ? waveDef.hpMultiplier : 1;
    groups = Array.isArray(waveDef.groups) ? waveDef.groups : [];
    queue = [];

    for (g = 0; g < groups.length; g += 1) {
      group = groups[g];
      if (!group || !findById(next.level.enemyTypes, group.enemy)) {
        continue;
      }
      count = isFiniteNumber(group.count) ? Math.max(0, Math.floor(group.count)) : 0;
      delay = isFiniteNumber(group.delay) ? Math.max(0, group.delay) : 0;
      gap = isFiniteNumber(group.gap) ? Math.max(0, group.gap) : 800;
      for (i = 0; i < count; i += 1) {
        queue.push({
          enemyTypeId: group.enemy,
          spawnAtMs: delay + i * gap,
          hpMultiplier: hpMult,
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
      next.challenge.answeredCorrect += 1;
      rng = mulberry32(next.rngState);
      effectiveWave = Math.max(1, next.wave || (next.wavesCleared + 1));
      next.challenge.current = generateNextChallengeItem(rng, next.challenge, effectiveWave, next.wavesTotal);
      next.challenge.cooldownMs = 0;
      next.rngState = rng.getState();
    } else {
      next.challenge.answeredWrong += 1;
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

  function applyStatusEffectsToEnemy(enemy, effects) {
    var i, eff, durMs, j, existing, factor, dps;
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
      } else if (eff.type === 'dot' || eff.type === 'burn' || eff.type === 'poison') {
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

  function findSplashEffect(effects) {
    var i;
    if (!Array.isArray(effects)) { return null; }
    for (i = 0; i < effects.length; i += 1) {
      if (effects[i] && effects[i].type === 'splash') {
        return effects[i];
      }
    }
    return null;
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

  function stepOnce(game) {
    var next, rng, effectiveWave, i, j, item, et, startPt, maxHp;
    var enemy, nextEffects, eff, speedFactor, stunned, reachedEnd;
    var surviving, tower, rangeSq, bestTarget, dx, dy, distSq, splash, splashRadiusSq, splashFactor, other;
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
      }
    }

    /* Vaenlaste sündimine järjekorrast */
    startPt = next.level.path[0];
    while (next.spawnQueue.length > 0 && next.spawnQueue[0].spawnAtMs <= next.waveTimeMs) {
      item = next.spawnQueue.shift();
      et = findById(next.level.enemyTypes, item.enemyTypeId);
      if (!et) {
        continue;
      }
      maxHp = Math.max(1, Math.round(et.hp * item.hpMultiplier));
      next.enemies.push({
        id: 'e' + String(next.nextEntityId),
        type: et.id,
        name: et.name || et.id,
        x: startPt.x,
        y: startPt.y,
        pathIndex: 0,
        segOffset: 0,
        distanceTraveled: 0,
        hp: maxHp,
        maxHp: maxHp,
        baseSpeed: et.speed,
        reward: isFiniteNumber(et.reward) ? et.reward : 5,
        damage: isFiniteNumber(et.damage) ? Math.max(1, Math.floor(et.damage)) : 1,
        effects: []
      });
      next.nextEntityId += 1;
      next.stats.enemiesSpawned += 1;
    }

    /* Olekuefektid ja vaenlaste liikumine */
    surviving = [];
    for (i = 0; i < next.enemies.length; i += 1) {
      enemy = next.enemies[i];
      speedFactor = 1;
      stunned = false;
      nextEffects = [];

      for (j = 0; j < enemy.effects.length; j += 1) {
        eff = enemy.effects[j];
        if (eff.type === 'dot') {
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
        next.coins += enemy.reward;
        next.stats.coinsEarnedKills += enemy.reward;
        next.stats.enemiesDefeated += 1;
        continue;
      }

      if (stunned) {
        speedFactor = 0;
      }

      reachedEnd = advanceEnemyAlongPath(
        enemy,
        next.level.path,
        enemy.baseSpeed * speedFactor * (TICK_MS / 1000)
      );

      if (reachedEnd) {
        next.lives = Math.max(0, next.lives - enemy.damage);
        next.stats.enemiesLeaked += 1;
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
      next.shots.push({
        fromX: tower.x,
        fromY: tower.y,
        toX: bestTarget.x,
        toY: bestTarget.y,
        type: tower.type,
        ttlMs: 150
      });

      bestTarget.hp -= tower.damage;
      applyStatusEffectsToEnemy(bestTarget, tower.effects);

      splash = findSplashEffect(tower.effects);
      if (splash && isFiniteNumber(splash.radius) && splash.radius > 0) {
        splashRadiusSq = splash.radius * splash.radius;
        splashFactor = isFiniteNumber(splash.factor) ? clamp(splash.factor, 0, 2) : 0.5;
        for (j = 0; j < next.enemies.length; j += 1) {
          other = next.enemies[j];
          if (other.id === bestTarget.id || other.hp <= 0) {
            continue;
          }
          dx = other.x - bestTarget.x;
          dy = other.y - bestTarget.y;
          if (dx * dx + dy * dy <= splashRadiusSq + 1e-9) {
            other.hp -= tower.damage * splashFactor;
            applyStatusEffectsToEnemy(other, tower.effects);
          }
        }
      }

      surviving = [];
      for (j = 0; j < next.enemies.length; j += 1) {
        enemy = next.enemies[j];
        if (enemy.hp <= 0) {
          next.coins += enemy.reward;
          next.stats.coinsEarnedKills += enemy.reward;
          next.stats.enemiesDefeated += 1;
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
      if (next.wavesCleared >= next.wavesTotal) {
        next.completed = true;
        next.solved = true;
        next.won = true;
        next.lost = false;
        next.status = 'won';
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
    return next;
  }

  function getOutcome(game, prizesOverride) {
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

  function serialize(game) {
    return cloneDeep(game);
  }

  var TdEngine = Object.freeze({
    MODULE_ID: MODULE_ID,
    TICK_MS: TICK_MS,
    DEFAULT_PRIZES: DEFAULT_PRIZES,
    DEFAULT_LEVELS: DEFAULT_LEVELS,
    DEFAULT_THEME: DEFAULT_THEME,
    DEFAULT_CHALLENGE: DEFAULT_CHALLENGE,
    hashString: hashString,
    mulberry32: mulberry32,
    normalizePrizes: normalizePrizes,
    resolvePrize: resolvePrize,
    normalizeLevels: normalizeLevels,
    createGame: createGame,
    changeLevel: changeLevel,
    canBuild: canBuild,
    build: build,
    buildTower: build,
    canUpgrade: canUpgrade,
    upgrade: upgrade,
    upgradeTower: upgrade,
    getSellRefund: getSellRefund,
    sell: sell,
    sellTower: sell,
    startWave: startWave,
    answerChallenge: answerChallenge,
    step: step,
    forceWin: forceWin,
    getOutcome: getOutcome,
    serialize: serialize
  });

  root.AdModules = root.AdModules || {};
  root.AdModules.TdEngine = TdEngine;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
