(function (root) {
  'use strict';

  var MODULE_ID = 'td-quiz';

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

  /*
   * Demoandmestik: 24 fiktiivset brändiküsimust kolmes raskusastmes (level 1-3).
   * Fiktiivsed tootjad: Põhjavalgus, Tuuleveski Pagar, Männisalu, Kivikoda, Rannatuul, Sammaltee.
   */
  var DEMO_QUESTIONS = freezeDeep([
    /* Tase 1 (8 küsimust): põhitooted, värvid ja brändi tunnusjooned */
    {
      q: 'Millise tootegrupi poolest on tuntud fiktiivne disainistuudio Põhjavalgus?',
      choices: ['Puitraamiga lauavalgustid', 'Spordijalatsid', 'Aiatööriistad', 'Jalgrattarehvid'],
      answer: 0,
      topic: 'pohjavalgus',
      level: 1
    },
    {
      q: 'Mis on Tuuleveski Pagari kõige populaarsem hommikune küpsetis?',
      choices: ['Kardemonisai seemnekattega', 'Soolakurk meega', 'Külmutatud pitsapõhi', 'Vürtsikas maisikrõps'],
      answer: 0,
      topic: 'tuuleveski',
      level: 1
    },
    {
      q: 'Millest valmistab Männisalu oma klassikalised saunaseebid?',
      choices: ['Taimsetest õlidest ja okkaekstraktist', 'Sünteetilisest vahust', 'Mootoriõli jääkidest', 'Plastgraanulitest'],
      answer: 0,
      topic: 'mannisalu',
      level: 1
    },
    {
      q: 'Millist toorainet kasutab Kivikoda oma käsitöötasside vormimiseks?',
      choices: ['Kivikeraamilist savi', 'Alumiiniumplekki', 'Pehmet vahtkummi', 'Õhukest pappi'],
      answer: 0,
      topic: 'kivikoda',
      level: 1
    },
    {
      q: 'Mis värvi on rõivabrändi Rannatuul tunnusmärk pakenditel?',
      choices: ['Mereroheline', 'Neoonroosa', 'Erkkollane', 'Lillakaspruun'],
      answer: 0,
      topic: 'rannatuul',
      level: 1
    },
    {
      q: 'Millist jooki toodab taimemaja Sammaltee?',
      choices: ['Kuivatatud ürditeesid', 'Energiajooke', 'Gaseeritud koolat', 'Piimakokteile'],
      answer: 0,
      topic: 'sammaltee',
      level: 1
    },
    {
      q: 'Kuhu paneb Põhjavalgus iga valgusti seerianumbri?',
      choices: ['Põhja all olevale messingplaadile', 'Lambipirni klaasile', 'Toitejuhtme keskele', 'Ainult paberkviitungile'],
      answer: 0,
      topic: 'pohjavalgus',
      level: 1
    },
    {
      q: 'Millist pakendit eelistab Sammaltee oma lahtiste teesegude hoidmiseks?',
      choices: ['Õhukindlat metallpurki', 'Lahtist võrkkotti', 'Õhukest kileümbrist', 'Klaasita paberitoru'],
      answer: 0,
      topic: 'sammaltee',
      level: 1
    },

    /* Tase 2 (8 küsimust): materjalid, hooldus ja jätkusuutlikkus */
    {
      q: 'Millist puitu kasutab Põhjavalgus oma Kuma-sarja lambijalgade tegemiseks?',
      choices: ['Sertifitseeritud kasepuitu', 'Troopilist mahagoni', 'Värvitud vineerijääki', 'Immutatud männipalki'],
      answer: 0,
      topic: 'pohjavalgus',
      level: 2
    },
    {
      q: 'Miks kasutab Tuuleveski Pagar rukkileivas 18-tunnist juuretist?',
      choices: ['See annab sügavama maitse ja pikema säilivuse', 'See muudab taina siniseks', 'See välistab ahjus küpsetamise', 'See asendab täielikult jahu'],
      answer: 0,
      topic: 'tuuleveski',
      level: 2
    },
    {
      q: 'Kuidas soovitab Rannatuul hooldada oma linasest kangast särke?',
      choices: ['Pesta 30 kraadi juures ja kuivatada riidepuul', 'Keeta 95 kraadi juures', 'Kuivatada kuumas trumlis kaks tundi', 'Triikida ainult kuivalt maksimumkuumusel'],
      answer: 0,
      topic: 'rannatuul',
      level: 2
    },
    {
      q: 'Millise loodusliku lisandiga koorib Männisalu sügissarja kehakoorija?',
      choices: ['Peenestatud kadakamarja ja kaerakliiga', 'Peene kvartsliivaga', 'Plastist mikrohelmestega', 'Purustatud kriidiga'],
      answer: 0,
      topic: 'mannisalu',
      level: 2
    },
    {
      q: 'Mis temperatuuri taluvad Kivikoja glasuuritud ahjuvormid?',
      choices: ['Kuni 240 kraadi Celsiuse järgi', 'Kuni 60 kraadi Celsiuse järgi', 'Ainult toatemperatuuri', 'Kuni 95 kraadi Celsiuse järgi'],
      answer: 0,
      topic: 'kivikoda',
      level: 2
    },
    {
      q: 'Milline on Sammaltee kofeiinivaba õhtusegu põhikoostisosa?',
      choices: ['Meliss ja kummel', 'Must tee ja guaraana', 'Röstitud kohviuba', 'Roheline matcha'],
      answer: 0,
      topic: 'sammaltee',
      level: 2
    },
    {
      q: 'Mida teeb Rannatuul kanga lõikamisel tekkivate linajääkidega?',
      choices: ['Õmbleb neist väikesed hoiukotid ja pajalapid', 'Põletab need laos ära', 'Visatakse segaolmesse', 'Liimib neist pappkaste'],
      answer: 0,
      topic: 'rannatuul',
      level: 2
    },
    {
      q: 'Kuidas toimib Männisalu klaaspudelite tagastusprogramm?',
      choices: ['Tagastatud puhas pudel annab uuelt ostult soodustuse', 'Pudelid tuleb saata välismaale', 'Tagastada saab ainult katkisi pudeleid', 'Tagastus kehtib vaid esmaspäeva hommikuti'],
      answer: 0,
      topic: 'mannisalu',
      level: 2
    },

    /* Tase 3 (8 küsimust): tootmisdetailid, garantiid, arvud ja protsessid */
    {
      q: 'Kui pikk on Põhjavalguse parandatavusgarantii oma moodulvalgustitele?',
      choices: ['5 aastat koos varuosade kättesaadavusega', '30 päeva ainult pakendi olemasolul', '6 kuud ilma pirnipesata', '1 aasta vaid sisehoovis kasutades'],
      answer: 0,
      topic: 'pohjavalgus',
      level: 3
    },
    {
      q: 'Mitu kraadi kuumutatakse Kivikoja kivikeraamikat teisel põletusel?',
      choices: ['1240 kraadi juures', '350 kraadi juures', '520 kraadi juures', '180 kraadi juures'],
      answer: 0,
      topic: 'kivikoda',
      level: 3
    },
    {
      q: 'Kui suur osa Tuuleveski Pagari jahust pärineb lähipiirkonna veskitest?',
      choices: ['Vähemalt 85 protsenti', 'Täpselt 10 protsenti', 'Alla 5 protsendi', 'Mitte ühtegi protsenti'],
      answer: 0,
      topic: 'tuuleveski',
      level: 3
    },
    {
      q: 'Kui kaua laseb Sammaltee taimetõmmisel õige maitse saamiseks tõmmata?',
      choices: ['7 kuni 9 minutit kaane all', '15 sekundit jäävees', '45 minutit keetes', '1 minut ilma kaaneta'],
      answer: 0,
      topic: 'sammaltee',
      level: 3
    },
    {
      q: 'Mitu grammi on Rannatuule paksema sügismantli villasegu kanga ruutmeetrikaal?',
      choices: ['420 grammi ruutmeetri kohta', '45 grammi ruutmeetri kohta', '95 grammi ruutmeetri kohta', '1200 grammi ruutmeetri kohta'],
      answer: 0,
      topic: 'rannatuul',
      level: 3
    },
    {
      q: 'Mitu nädalat kuivab Männisalu külmpressmeetodil valmistatud seep enne pakendamist?',
      choices: ['4 kuni 6 nädalat', '2 tundi soojas ahjus', '1 ööpäev külmkapis', '18 kuud pimedas keldris'],
      answer: 0,
      topic: 'mannisalu',
      level: 3
    },
    {
      q: 'Kliendil on Põhjavalguse 3 LED-valgustit, igaüks võimsusega 8 W. Kui suur on nende koguvõimsus?',
      choices: ['24 W', '11 W', '16 W', '32 W'],
      answer: 0,
      topic: 'pohjavalgus',
      level: 3
    },
    {
      q: 'Tuuleveski Pagar pakib 6 karpi, igas karbis on 4 rukkikuklit. Mitu kuklit on kokku?',
      choices: ['24 kuklit', '10 kuklit', '18 kuklit', '28 kuklit'],
      answer: 0,
      topic: 'tuuleveski',
      level: 3
    }
  ]);

  function normalizeQuestion(raw, fallbackIndex) {
    var choices, i, ansIdx, levelVal, topicStr;
    if (!raw || typeof raw !== 'object') {
      return null;
    }
    var qText = typeof raw.q === 'string'
      ? raw.q.trim()
      : (typeof raw.prompt === 'string' ? raw.prompt.trim() : '');
    if (!qText || !Array.isArray(raw.choices) || raw.choices.length < 2) {
      return null;
    }

    choices = [];
    for (i = 0; i < raw.choices.length; i += 1) {
      choices.push(String(raw.choices[i]));
    }

    ansIdx = isFiniteNumber(raw.answer)
      ? Math.floor(raw.answer)
      : (isFiniteNumber(raw.correctIndex) ? Math.floor(raw.correctIndex) : 0);
    ansIdx = clamp(ansIdx, 0, choices.length - 1);

    levelVal = isFiniteNumber(raw.level) ? clamp(Math.floor(raw.level), 1, 3) : null;
    topicStr = (typeof raw.topic === 'string' && raw.topic.trim()) ? raw.topic.trim() : 'quiz';

    return {
      index: fallbackIndex,
      q: qText,
      choices: choices,
      answer: ansIdx,
      topic: topicStr,
      level: levelVal
    };
  }

  function normalizeQuestions(input) {
    var source = (Array.isArray(input) && input.length > 0) ? input : DEMO_QUESTIONS;
    var out = [];
    var i, norm;

    for (i = 0; i < source.length; i += 1) {
      norm = normalizeQuestion(source[i], out.length);
      if (norm) {
        out.push(norm);
      }
    }

    if (out.length === 0) {
      for (i = 0; i < DEMO_QUESTIONS.length; i += 1) {
        out.push(normalizeQuestion(DEMO_QUESTIONS[i], i));
      }
    }

    return out;
  }

  function targetLevelForWave(wave, ctxDifficulty) {
    var w = isFiniteNumber(wave) ? Math.max(1, Math.floor(wave)) : 1;
    if (w <= 3) { return 1; }
    if (w <= 6) { return 2; }
    if (w >= 7) { return 3; }
    if (isFiniteNumber(ctxDifficulty)) {
      return clamp(Math.floor(ctxDifficulty), 1, 3);
    }
    return 1;
  }

  function shuffleChoices(rng, choices, originalCorrectIndex) {
    var pairs = [];
    var i, idx, tmp, outChoices, newCorrectIndex;

    for (i = 0; i < choices.length; i += 1) {
      pairs.push({
        text: choices[i],
        isCorrect: i === originalCorrectIndex
      });
    }

    for (i = pairs.length - 1; i > 0; i -= 1) {
      idx = Math.floor(rng() * (i + 1));
      tmp = pairs[i];
      pairs[i] = pairs[idx];
      pairs[idx] = tmp;
    }

    outChoices = [];
    newCorrectIndex = 0;
    for (i = 0; i < pairs.length; i += 1) {
      outChoices.push(pairs[i].text);
      if (pairs[i].isCorrect) {
        newCorrectIndex = i;
      }
    }

    return {
      choices: outChoices,
      correctIndex: newCorrectIndex
    };
  }

  function create(options) {
    var opts = (options && typeof options === 'object') ? options : {};
    var pool = normalizeQuestions(opts.questions);
    var enabled = opts.enabled !== false;
    var id = (typeof opts.id === 'string' && opts.id.trim()) ? opts.id.trim() : 'quiz';
    var baseReward = isFiniteNumber(opts.baseReward) ? Math.max(1, Math.floor(opts.baseReward)) : 8;
    var rewardPerLevel = isFiniteNumber(opts.rewardPerLevel) ? Math.max(0, Math.floor(opts.rewardPerLevel)) : 4;
    var rewardPerWave = isFiniteNumber(opts.rewardPerWave) ? Math.max(0, Math.floor(opts.rewardPerWave)) : 2;
    var hasLeveledQuestions = false;
    var usedMap = {};
    var usedCount = 0;
    var i;

    for (i = 0; i < pool.length; i += 1) {
      if (pool[i].level !== null) {
        hasLeveledQuestions = true;
        break;
      }
    }

    function resetUsed() {
      usedMap = {};
      usedCount = 0;
    }

    function collectUnusedCandidates(desiredLevel) {
      var exact = [];
      var allUnused = [];
      var closest = [];
      var bestDist = 99;
      var k, item, dist;

      for (k = 0; k < pool.length; k += 1) {
        if (usedMap[k]) {
          continue;
        }
        item = pool[k];
        allUnused.push(k);
        if (hasLeveledQuestions && item.level !== null) {
          dist = Math.abs(item.level - desiredLevel);
          if (dist === 0) {
            exact.push(k);
          } else if (dist < bestDist) {
            bestDist = dist;
            closest = [k];
          } else if (dist === bestDist) {
            closest.push(k);
          }
        }
      }

      if (exact.length > 0) {
        return exact;
      }
      if (closest.length > 0) {
        return closest;
      }
      return allUnused;
    }

    function next(rng, ctx) {
      var safeRng = (typeof rng === 'function') ? rng : Math.random;
      var safeCtx = (ctx && typeof ctx === 'object') ? ctx : {};
      var wave = isFiniteNumber(safeCtx.wave) ? Math.max(1, Math.floor(safeCtx.wave)) : 1;
      var targetLevel = targetLevelForWave(wave, safeCtx.difficulty);
      var candidates, pickPos, chosenIdx, question, shuffled, effectiveDifficulty, reward;

      if (usedCount >= pool.length) {
        resetUsed();
      }

      candidates = collectUnusedCandidates(targetLevel);
      if (candidates.length === 0) {
        resetUsed();
        candidates = collectUnusedCandidates(targetLevel);
      }

      pickPos = Math.floor(safeRng() * candidates.length);
      chosenIdx = candidates[clamp(pickPos, 0, candidates.length - 1)];
      usedMap[chosenIdx] = true;
      usedCount += 1;

      question = pool[chosenIdx];
      shuffled = shuffleChoices(safeRng, question.choices, question.answer);
      effectiveDifficulty = question.level !== null ? question.level : targetLevel;
      reward = baseReward + effectiveDifficulty * rewardPerLevel + wave * rewardPerWave;

      return {
        prompt: question.q,
        choices: shuffled.choices,
        correctIndex: shuffled.correctIndex,
        reward: reward,
        difficulty: effectiveDifficulty,
        kind: question.topic,
        topic: question.topic
      };
    }

    return Object.freeze({
      id: id,
      enabled: enabled,
      next: next,
      reset: resetUsed,
      getQuestionCount: function () {
        return pool.length;
      }
    });
  }

  var TdQuiz = Object.freeze({
    MODULE_ID: MODULE_ID,
    DEMO_QUESTIONS: DEMO_QUESTIONS,
    DEFAULT_QUESTIONS: DEMO_QUESTIONS,
    create: create,
    createChallenge: create,
    normalizeQuestions: function (input) {
      return cloneDeep(normalizeQuestions(input));
    }
  });

  root.AdModules = root.AdModules || {};
  root.AdModules.TdQuiz = TdQuiz;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
