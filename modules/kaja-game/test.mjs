import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/* Lihtne teekideta testiraamistik */
let passedAssertions = 0;
let passedGroups = 0;

function assert(condition, message) {
  if (!condition) {
    throw new Error('Test ebaõnnestus: ' + message);
  }
  passedAssertions += 1;
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(
      'Test ebaõnnestus: ' + message +
      ' (oodati ' + JSON.stringify(expected) + ', saadi ' + JSON.stringify(actual) + ')'
    );
  }
  passedAssertions += 1;
}

function assertDeepEqual(actual, expected, message) {
  const actualJson = JSON.stringify(actual);
  const expectedJson = JSON.stringify(expected);
  if (actualJson !== expectedJson) {
    throw new Error(
      'Test ebaõnnestus: ' + message +
      ' (oodati ' + expectedJson + ', saadi ' + actualJson + ')'
    );
  }
  passedAssertions += 1;
}

function assertThrows(fn, expectedErrorName, message) {
  let threw = false;
  let caught = null;
  try {
    fn();
  } catch (err) {
    threw = true;
    caught = err;
  }
  if (!threw) {
    throw new Error('Test ebaõnnestus: ' + message + ' (oodati viga ' + expectedErrorName + ', kuid viga ei visatud)');
  }
  if (expectedErrorName && (!caught || caught.name !== expectedErrorName)) {
    throw new Error(
      'Test ebaõnnestus: ' + message +
      ' (oodati viga ' + expectedErrorName + ', saadi ' + (caught ? caught.name : 'tundmatu') + ')'
    );
  }
  passedAssertions += 1;
}

function runGroup(title, fn) {
  fn();
  passedGroups += 1;
  console.log('[KORRAS] ' + title);
}

/* Failide lugemine fs.readFileSync abil */
const enginePath = path.join(__dirname, 'kaja-engine.js');
const gamePath = path.join(__dirname, 'kaja-game.js');
const cssPath = path.join(__dirname, 'kaja-game.css');

const engineCode = fs.readFileSync(enginePath, 'utf8');
const gameCode = fs.readFileSync(gamePath, 'utf8');
const cssCode = fs.readFileSync(cssPath, 'utf8');

/* Laeb mootori täiesti DOM-ivabas VM kontekstis */
function loadEngineIsolated() {
  const sandbox = { window: {} };
  sandbox.window.window = sandbox.window;
  const context = vm.createContext(sandbox);
  vm.runInContext(engineCode, context, { filename: 'kaja-engine.js' });
  return sandbox.window.AdModules && sandbox.window.AdModules.KajaEngine;
}

const Engine = loadEngineIsolated();

/* 1. Staatilised lepingukontrollid kolmele moodulifailile */
runGroup('Staatiline leping: failid, märgid, eesliited ja DOM-ivabadus', () => {
  const files = [
    { name: 'kaja-engine.js', content: engineCode },
    { name: 'kaja-game.js', content: gameCode },
    { name: 'kaja-game.css', content: cssCode }
  ];

  const emDash = '\u2014';
  const emojiRegex = /\p{Extended_Pictographic}/u;

  for (const file of files) {
    assert(file.content.length > 100, file.name + ' ei tohi olla tühi');
    assert(!file.content.includes(emDash), file.name + ' ei tohi sisaldada mõttekriipsu');
    assert(!emojiRegex.test(file.content), file.name + ' ei tohi sisaldada emojisid');
  }

  /* Mootor ei tohi viidata DOM-ile */
  assert(!/\bdocument\b/.test(engineCode), 'kaja-engine.js ei tohi kasutada document objekti');
  assert(!/\bquerySelector\b/.test(engineCode), 'kaja-engine.js ei tohi kasutada querySelector meetodit');
  assert(!/\binnerHTML\b/.test(engineCode), 'kaja-engine.js ei tohi kasutada innerHTML omadust');

  /* CSS leping: konteineri tüüpi hostile ei seata, kõik klassid algavad .kaja- eesliitega */
  assert(!/container-type\s*:/.test(cssCode), 'kaja-game.css ei tohi seada container-type omadust');
  assert(/@container\s*\(/.test(cssCode), 'kaja-game.css peab kasutama anonüümseid @container päringuid');

  const classMatches = cssCode.match(/\.[a-zA-Z_-][a-zA-Z0-9_-]*/g) || [];
  assert(classMatches.length > 10, 'kaja-game.css peab sisaldama mängu klasse');
  for (const cls of classMatches) {
    /* Välista kümnendmurrud nagu .12s või .55 */
    if (/^\.\d/.test(cls)) {
      continue;
    }
    assert(cls.startsWith('.kaja-'), 'Kõik CSS klassid peavad algama .kaja- eesliitega, leiti: ' + cls);
  }
});

/* 2. Mootori eksport ja külmutamine */
runGroup('Mootori leping: window.AdModules.KajaEngine struktuur ja Object.freeze', () => {
  assert(Boolean(Engine), 'KajaEngine peab olema registreeritud window.AdModules all');
  assert(Object.isFrozen(Engine), 'KajaEngine peab olema külmutatud (Object.freeze)');
  assert(Object.isFrozen(Engine.BUTTONS), 'BUTTONS massiiv peab olema külmutatud');
  assert(Object.isFrozen(Engine.DEFAULT_PRIZES), 'DEFAULT_PRIZES massiiv peab olema külmutatud');

  assertEqual(Engine.MODULE_ID, 'kaja-game', 'Mooduli ID peab olema kaja-game');
  assertEqual(Engine.BUTTON_COUNT, 4, 'Mängul peab olema täpselt 4 nuppu');
  assertEqual(Engine.BUTTONS.length, 4, 'BUTTONS pikkus peab olema 4');

  const shapes = new Set();
  const keys = new Set();
  const freqs = new Set();
  for (let i = 0; i < Engine.BUTTONS.length; i += 1) {
    const btn = Engine.BUTTONS[i];
    assert(Object.isFrozen(btn), 'Iga nupu kirjeldus peab olema külmutatud');
    assertEqual(btn.id, i, 'Nupu id peab vastama indeksile');
    assertEqual(btn.number, i + 1, 'Nupu number peab olema 1..4');
    shapes.add(btn.shape);
    keys.add(btn.key);
    freqs.add(btn.frequency);
  }
  assertEqual(shapes.size, 4, 'Kõigil neljal nupul peab olema erinev kujund');
  assertEqual(keys.size, 4, 'Kõigil neljal nupul peab olema erinev klahv 1..4');
  assertEqual(freqs.size, 4, 'Kõigil neljal nupul peab olema erinev helisagedus');

  assertEqual(typeof Engine.createGame, 'function', 'createGame peab olema funktsioon');
  assertEqual(typeof Engine.sequence, 'function', 'sequence peab olema funktsioon');
  assertEqual(typeof Engine.check, 'function', 'check peab olema funktsioon');
  assertEqual(typeof Engine.outcome, 'function', 'outcome peab olema funktsioon');
});

/* 3. Determinism seemnega */
runGroup('Determinism: mulberry32 ja sama seeme annavad alati täpselt sama mängu', () => {
  const rngA = Engine.mulberry32(987654321);
  const rngB = Engine.mulberry32(987654321);
  for (let i = 0; i < 100; i += 1) {
    const valA = rngA();
    const valB = rngB();
    assertEqual(valA, valB, 'mulberry32 peab andma sama seemnega identse väärtuse sammul ' + i);
    assert(valA >= 0 && valA < 1, 'mulberry32 väärtus peab jääma lõiku [0, 1)');
  }

  const game1 = Engine.createGame({ seed: 424242 });
  const game2 = Engine.createGame({ seed: 424242 });
  const seq1 = Engine.sequence(game1, 40);
  const seq2 = Engine.sequence(game2, 40);
  assertEqual(seq1.length, 40, 'Järjekorra pikkus peab olema küsitud 40');
  assertDeepEqual(seq1, seq2, 'Sama arvuline seeme peab andma identse järjekorra');

  const directSeq = Engine.sequence(424242, 40);
  assertDeepEqual(seq1, directSeq, 'Otse seemnest küsitud sequence(seed, n) peab ühtima mängu järjekorraga');

  const strGame1 = Engine.createGame({ seed: 'pohja-tallinn-2026' });
  const strGame2 = Engine.createGame({ seed: 'pohja-tallinn-2026' });
  assertDeepEqual(
    Engine.sequence(strGame1, 30),
    Engine.sequence(strGame2, 30),
    'Sama tekstiline seeme peab andma identse järjekorra'
  );

  /* Järjekorra pikendamine ei tohi muuta varasemaid samme ja peab tagastama koopia */
  const prefix5 = Engine.sequence(strGame1, 5);
  prefix5[0] = 999;
  const full12 = Engine.sequence(strGame1, 12);
  assert(full12[0] >= 0 && full12[0] < 4, 'Tagastatud järjekorra muutmine ei tohi rikkuda mängu sisemist olekut');
  assertDeepEqual(
    full12.slice(0, 5),
    Engine.sequence(strGame2, 5),
    'Pikema järjekorra algus peab ühtima lühema järjekorraga'
  );

  const otherGame = Engine.createGame({ seed: 424243 });
  assert(
    JSON.stringify(seq1) !== JSON.stringify(Engine.sequence(otherGame, 40)),
    'Erinevad seemned peavad andma erineva 40-sammulise järjekorra'
  );
});

/* 4. Mängureeglid: voorud, kiiruse kasv 8. ja 14. sammul, vale vajutus */
runGroup('Mängureeglid: voorude kasv, kiiruse hüpped (8 ja 14) ning mängu lõpp', () => {
  const game = Engine.createGame({ seed: 2026 });
  assertEqual(game.round, 1, 'Algvoor peab olema 1');
  assertEqual(game.score, 0, 'Algskoor peab olema 0');
  assertEqual(game.completed, false, 'Mäng ei tohi alguses olla lõppenud');

  /* Mängi läbi esimesed 5 vooru */
  for (let round = 1; round <= 5; round += 1) {
    const seq = Engine.sequence(game, round);
    assertEqual(seq.length, round, 'Vooru ' + round + ' järjekorra pikkus peab olema ' + round);

    for (let step = 0; step < round; step += 1) {
      const res = Engine.check(game, seq[step]);
      assertEqual(res.ignored, false, 'Kehtivat vajutust ei tohi ignoreerida');
      assertEqual(res.correct, true, 'Õige nupu vajutus peab olema märgitud õigeks');

      if (step < round - 1) {
        assertEqual(res.roundCompleted, false, 'Voor ei tohi lõppeda enne viimast sammu');
        assertEqual(res.delta, 0, 'Skoor ei muutu keset vooru');
        assertEqual(res.score, round - 1, 'Skoor püsib eelmise läbitud vooru juures');
      } else {
        assertEqual(res.roundCompleted, true, 'Viimane samm peab lõpetama vooru');
        assertEqual(res.score, round, 'Skoor peab võrduma pikima korratud järjekorraga');
        assertEqual(res.delta, 1, 'Vooru läbimisel kasvab skoor 1 võrra');
        assertEqual(res.completed, false, '5. vooru järel mäng veel kestab');
      }
    }
  }

  /* 6. voorus tee 2 õiget vajutust ja kolmandal vajuta meelega valet nuppu */
  const seq6 = Engine.sequence(game, 6);
  Engine.check(game, seq6[0]);
  Engine.check(game, seq6[1]);
  const wrongPress = (seq6[2] + 1) % 4;
  const failRes = Engine.check(game, wrongPress);

  assertEqual(failRes.correct, false, 'Vale vajutus peab andma correct: false');
  assertEqual(failRes.completed, true, 'Vale vajutus peab lõpetama mängu kohe');
  assertEqual(failRes.expected, seq6[2], 'Tagastama peab oodatud õige nupu');
  assertEqual(failRes.score, 5, 'Tulemuseks jääb pikim täielikult korratud järjekord (5)');
  assertEqual(failRes.outcome.code, 'KAJA10', 'Skoor 5 peab andma koodi KAJA10');
  assertEqual(failRes.outcome.completed, true, 'Outcome completed peab olema true');

  /* Pärast mängu lõppu uusi vajutusi ignoreeritakse */
  const afterEnd = Engine.check(game, 0);
  assertEqual(afterEnd.ignored, true, 'Lõppenud mäng peab järgmisi vajutusi ignoreerima');
  assertEqual(afterEnd.score, 5, 'Skoor ei tohi pärast mängu lõppu muutuda');

  /* Kiirus kasvab 8. ja 14. sammul */
  const t1 = Engine.timingForRound(1);
  const t7 = Engine.timingForRound(7);
  const t8 = Engine.timingForRound(8);
  const t13 = Engine.timingForRound(13);
  const t14 = Engine.timingForRound(14);
  const t20 = Engine.timingForRound(20);

  assertEqual(t1.flashMs, t7.flashMs, 'Sammudel 1 kuni 7 on sama algkiirus');
  assert(t8.flashMs < t7.flashMs, '8. sammul peab nupu süttimisaeg lühenema (kiirus kasvab)');
  assert(t8.gapMs < t7.gapMs, '8. sammul peab paus sammude vahel lühenema');
  assertEqual(t8.flashMs, t13.flashMs, 'Sammudel 8 kuni 13 püsib teine kiirusaste');
  assert(t14.flashMs < t13.flashMs, '14. sammul peab kiirus uuesti kasvama');
  assert(t14.gapMs < t13.gapMs, '14. sammul peab paus uuesti lühenema');
  assertEqual(t14.flashMs, t20.flashMs, 'Alates 14. sammust püsib kolmas kiirusaste');

  /* Kõigi maxRounds voorude läbimine lõpetab mängu võidukalt */
  const shortMaxGame = Engine.createGame({ seed: 77, maxRounds: 4 });
  for (let r = 1; r <= 4; r += 1) {
    const s = Engine.sequence(shortMaxGame, r);
    for (let idx = 0; idx < s.length; idx += 1) {
      Engine.check(shortMaxGame, s[idx]);
    }
  }
  assertEqual(shortMaxGame.completed, true, 'maxRounds saavutamisel peab mäng lõppema');
  assertEqual(shortMaxGame.score, 4, 'maxRounds = 4 korral on lõppskoor 4');
});

/* 5. Äärmused ja veakäsitlus */
runGroup('Äärmused: erikujulised seemned, vigased sisendid ja kohandatud auhinnad', () => {
  /* Äärmuslikud seemned: 0, −1, −999999, NaN, tühisõne, null, undefined, Unicode */
  const edgeSeeds = [0, -1, -999999, 4294967295, Number.NaN, '', null, undefined, 'üõöä-2026'];
  for (const s of edgeSeeds) {
    const g = Engine.createGame({ seed: s });
    const seq = Engine.sequence(g, 10);
    assertEqual(seq.length, 10, 'Iga seeme peab genereerima kehtiva 10-elemendilise järjekorra');
    for (const step of seq) {
      assert(Number.isInteger(step) && step >= 0 && step < 4, 'Iga samm peab olema täisarv 0..3');
    }
    const out = Engine.outcome(g);
    assert(typeof out.code === 'string' && out.code.length > 0, 'Iga algolek peab andma kehtiva koodi');
  }

  /* sequence mittenaturaalarvuliste pikkustega */
  const g0 = Engine.createGame({ seed: 11 });
  assertDeepEqual(Engine.sequence(g0, 0), [], 'sequence pikkusega 0 peab tagastama tühja massiivi');
  assertDeepEqual(Engine.sequence(g0, -5), [], 'sequence negatiivse pikkusega peab tagastama tühja massiivi');
  assertDeepEqual(Engine.sequence(g0, Number.NaN), [], 'sequence NaN pikkusega peab tagastama tühja massiivi');

  /* Vigased argumendid peavad viskama selge vea */
  assertThrows(() => Engine.check(g0, -1), 'RangeError', 'Negatiivne nupu indeks peab viskama RangeError');
  assertThrows(() => Engine.check(g0, 4), 'RangeError', 'Nupu indeks 4 peab viskama RangeError');
  assertThrows(() => Engine.check(g0, 1.5), 'RangeError', 'Murdosa nupu indeks peab viskama RangeError');
  assertThrows(() => Engine.check(g0, '1'), 'RangeError', 'Tekstiline nupu indeks peab viskama RangeError');
  assertThrows(() => Engine.check(null, 0), 'TypeError', 'Puuduv mänguolek check kutses peab viskama TypeError');
  assertThrows(() => Engine.sequence(null, 3), 'TypeError', 'Puuduv mänguolek sequence kutses peab viskama TypeError');
  assertThrows(() => Engine.outcome(null), 'TypeError', 'Puuduv mänguolek outcome kutses peab viskama TypeError');

  /* Sorteerimata kohandatud prizes massiiv */
  const customPrizes = [
    { min: 10, label: 'Kuld', prize: '20% alla', code: 'KULD20', note: 'Tubli' },
    { min: 0, label: 'Pronks', prize: '5% alla', code: 'PRONKS5', note: 'Algus' },
    { min: 4, label: 'Hõbe', prize: '12% alla', rewardCode: 'HOBE12', note: 'Hea' }
  ];
  const customGame = Engine.createGame({ seed: 55, prizes: customPrizes });
  assertEqual(Engine.resolvePrize(0, customGame.prizes).code, 'PRONKS5', 'Kohandatud min 0 peab kehtima skooril 0');
  assertEqual(Engine.resolvePrize(3, customGame.prizes).code, 'PRONKS5', 'Kohandatud min 0 peab kehtima skooril 3');
  assertEqual(Engine.resolvePrize(4, customGame.prizes).code, 'HOBE12', 'Kohandatud min 4 peab kehtima skooril 4');
  assertEqual(Engine.resolvePrize(15, customGame.prizes).code, 'KULD20', 'Kohandatud min 10 peab kehtima skooril 15');

  /* forceWin viib mängu kõrgeimale tasemele */
  const fwGame = Engine.createGame({ seed: 101 });
  const fwRes = Engine.forceWin(fwGame);
  assert(fwRes.score >= 14, 'forceWin peab viima skoori vähemalt 14 peale');
  assertEqual(fwRes.outcome.code, 'PEAAUHIND', 'forceWin peab andma PEAAUHIND koodi');
  assertEqual(fwRes.outcome.completed, true, 'forceWin peab märkima mängu lõppenuks');
});

/* 6. Iga tulemus annab sooduskoodi */
runGroup('Auhinnaleping: iga võimalik tulemus annab õige taseme ja sooduskoodi', () => {
  const expectedCodeForScore = (score) => {
    if (score >= 14) return 'PEAAUHIND';
    if (score >= 9) return 'KAJA15';
    if (score >= 5) return 'KAJA10';
    return 'KAJA5';
  };

  /* Kontrolli otse resolvePrize funktsiooni ka äärmusväärtustel (sh −10 ja 999) */
  const testScores = [-10, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 20, 999, Number.NaN];
  for (const s of testScores) {
    const tier = Engine.resolvePrize(s, Engine.DEFAULT_PRIZES);
    const effective = Number.isFinite(s) ? Math.max(0, s) : 0;
    assertEqual(tier.code, expectedCodeForScore(effective), 'Vale kood skooril ' + String(s));
    assert(tier.label.length > 0 && tier.prize.length > 0, 'Tasemel peavad olema label ja prize');
  }

  /* Mängi päriselt läbi mängud, mis lõpevad igal täisarvulisel skooril 0..20 */
  for (let targetScore = 0; targetScore <= 20; targetScore += 1) {
    const g = Engine.createGame({ seed: 5000 + targetScore, maxRounds: 20 });
    for (let r = 1; r <= targetScore; r += 1) {
      const seq = Engine.sequence(g, r);
      for (let i = 0; i < seq.length; i += 1) {
        Engine.check(g, seq[i]);
      }
    }
    if (!g.completed) {
      const nextSeq = Engine.sequence(g, g.round);
      Engine.check(g, (nextSeq[0] + 2) % 4);
    }
    const out = Engine.outcome(g);
    assertEqual(out.module, 'kaja-game', 'Outcome module peab olema kaja-game');
    assertEqual(out.score, targetScore, 'Outcome score peab võrduma saavutatud tulemusega');
    assertEqual(out.code, expectedCodeForScore(targetScore), 'Vale outcome.code skooril ' + targetScore);
    assertEqual(out.rewardCode, out.code, 'rewardCode peab alati võrduma code väljaga');
    assertEqual(out.completed, true, 'Lõpetatud mängu completed peab olema true');
  }
});

/* 7. UI mooduli (kaja-game.js) lepingu ja sündmuste kontroll vm.runInContext abil */
runGroup('UI leping (kaja-game.js): mount, sündmused, klaviatuur 1..4 ja heli lüliti', () => {
  /* Virtuaalne kell taimerite deterministlikuks kerimiseks */
  let nowMs = 1000;
  let nextTimerId = 1;
  const timers = new Map();

  function fakeSetTimeout(fn, delay) {
    const id = nextTimerId;
    nextTimerId += 1;
    timers.set(id, { id, fn, runAt: nowMs + Math.max(0, Number(delay) || 0) });
    return id;
  }

  function fakeClearTimeout(id) {
    timers.delete(id);
  }

  function advanceTime(ms) {
    const limit = nowMs + Math.max(0, Number(ms) || 0);
    while (true) {
      let nextTask = null;
      for (const task of timers.values()) {
        if (task.runAt <= limit) {
          if (!nextTask || task.runAt < nextTask.runAt || (task.runAt === nextTask.runAt && task.id < nextTask.id)) {
            nextTask = task;
          }
        }
      }
      if (!nextTask) {
        break;
      }
      timers.delete(nextTask.id);
      nowMs = nextTask.runAt;
      nextTask.fn();
    }
    nowMs = limit;
  }

  /* Minimaalne DOM-i ja Web Audio makett UI lepingu testimiseks ilma väliste teekideta */
  const mockDoc = {
    body: { tagName: 'BODY' },
    documentElement: { tagName: 'HTML' },
    activeElement: null,
    _listeners: {},
    addEventListener(type, fn) {
      this._listeners[type] = this._listeners[type] || [];
      this._listeners[type].push(fn);
    },
    removeEventListener(type, fn) {
      const list = this._listeners[type] || [];
      const idx = list.indexOf(fn);
      if (idx !== -1) list.splice(idx, 1);
    },
    dispatchKeyDown(key) {
      const list = (this._listeners.keydown || []).slice();
      for (const fn of list) {
        fn({
          key,
          ctrlKey: false,
          altKey: false,
          metaKey: false,
          preventDefault() {}
        });
      }
    }
  };
  mockDoc.activeElement = mockDoc.body;

  function createMockElement(tagName, parent) {
    const classes = new Set();
    const attrs = new Map();
    const listeners = {};
    const childrenBySelector = new Map();
    let padsCache = null;

    const el = {
      nodeType: 1,
      tagName: tagName || 'DIV',
      parentNode: parent || null,
      innerHTML: '',
      textContent: '',
      isContentEditable: false,
      classList: {
        add(c) { classes.add(c); },
        remove(c) { classes.delete(c); },
        contains(c) { return classes.has(c); }
      },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      hasAttribute(k) { return attrs.has(k); },
      addEventListener(type, fn) {
        listeners[type] = listeners[type] || [];
        listeners[type].push(fn);
      },
      removeEventListener(type, fn) {
        const list = listeners[type] || [];
        const idx = list.indexOf(fn);
        if (idx !== -1) list.splice(idx, 1);
      },
      click(customTarget) {
        const list = (listeners.click || []).slice();
        for (const fn of list) {
          fn({ target: customTarget || el, preventDefault() {} });
        }
      },
      focus() {
        mockDoc.activeElement = el;
      },
      contains() {
        return true;
      },
      querySelector(sel) {
        if (!childrenBySelector.has(sel)) {
          childrenBySelector.set(sel, createMockElement('DIV', el));
        }
        return childrenBySelector.get(sel);
      },
      querySelectorAll(sel) {
        if (sel === '.kaja-pad') {
          if (!padsCache) {
            const board = el.querySelector('.kaja-board');
            padsCache = [0, 1, 2, 3].map((idx) => {
              const pad = createMockElement('BUTTON', board);
              pad.setAttribute('data-pad', String(idx));
              return pad;
            });
          }
          return padsCache;
        }
        return [];
      }
    };
    return el;
  }

  let playedOscillators = 0;
  function MockAudioContext() {
    this.state = 'running';
    this.currentTime = 0;
    this.destination = {};
  }
  MockAudioContext.prototype.resume = function () { return Promise.resolve(); };
  MockAudioContext.prototype.close = function () { return Promise.resolve(); };
  MockAudioContext.prototype.createGain = function () {
    return {
      gain: {
        setValueAtTime() {},
        linearRampToValueAtTime() {},
        exponentialRampToValueAtTime() {}
      },
      connect() {},
      disconnect() {}
    };
  };
  MockAudioContext.prototype.createOscillator = function () {
    return {
      type: 'triangle',
      frequency: { setValueAtTime() {} },
      onended: null,
      connect() {},
      disconnect() {},
      start() { playedOscillators += 1; },
      stop() {}
    };
  };

  let soundEnabled = true;
  const emittedEvents = [];
  const playedCoreSounds = [];

  const mockCore = {
    resolveContainer(target) { return target; },
    escapeHtml(s) {
      return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },
    emit(hostEl, eventName, detail, callback) {
      emittedEvents.push({ eventName, detail });
      if (typeof callback === 'function') {
        callback(detail);
      }
    },
    prefersReducedMotion() { return false; },
    Sound: {
      play(name) { if (soundEnabled) playedCoreSounds.push(name); },
      isEnabled() { return soundEnabled; },
      toggle() { soundEnabled = !soundEnabled; }
    }
  };

  const uiSandbox = {
    setTimeout: fakeSetTimeout,
    clearTimeout: fakeClearTimeout,
    window: {
      document: mockDoc,
      AudioContext: MockAudioContext,
      AdModules: { Core: mockCore }
    }
  };
  uiSandbox.window.window = uiSandbox.window;

  const uiContext = vm.createContext(uiSandbox);
  vm.runInContext(engineCode, uiContext, { filename: 'kaja-engine.js' });
  vm.runInContext(gameCode, uiContext, { filename: 'kaja-game.js' });

  const KajaGame = uiSandbox.window.AdModules.KajaGame;
  const UiEngine = uiSandbox.window.AdModules.KajaEngine;
  assert(Boolean(KajaGame) && Object.isFrozen(KajaGame), 'KajaGame peab olema külmutatud objekt');
  assertEqual(typeof KajaGame.mount, 'function', 'KajaGame.mount peab olema funktsioon');

  const hostEl = createMockElement('DIV', null);
  let callbackScore = null;
  let callbackComplete = null;
  let callbackContinue = null;
  let callbackCloseCount = 0;

  const api = KajaGame.mount(hostEl, {
    title: 'Kaja <Test>',
    closable: true,
    seed: 1234,
    onScoreChange(d) { callbackScore = d; },
    onComplete(d) { callbackComplete = d; },
    onContinue(d) { callbackContinue = d; },
    onClose() { callbackCloseCount += 1; }
  });

  assert(Object.isFrozen(api), 'mount tagastusobjekt peab olema külmutatud');
  assertEqual(typeof api.reset, 'function', 'mount peab tagastama reset funktsiooni');
  assertEqual(typeof api.destroy, 'function', 'mount peab tagastama destroy funktsiooni');
  assertEqual(typeof api.forceWin, 'function', 'mount peab tagastama forceWin funktsiooni');
  assertEqual(typeof api.getState, 'function', 'mount peab tagastama getState funktsiooni');
  assert(hostEl.innerHTML.includes('Kaja &lt;Test&gt;'), 'Pealkiri peab olema HTML-ohutult ekraniseeritud');
  assert(hostEl.innerHTML.includes('<svg'), 'Ikoonid ja kujundid peavad olema inline SVG kujul');
  assert(hostEl.innerHTML.includes('aria-live="polite"'), 'Olekuteatel peab olema aria-live');

  const rootEl = hostEl.querySelector('.kaja-root');
  const startBtn = rootEl.querySelector('[data-role="start"]');
  const soundBtn = rootEl.querySelector('.kaja-sound-btn');
  const closeBtn = rootEl.querySelector('.kaja-close-btn');
  const continueBtn = rootEl.querySelector('[data-role="continue-btn"]');
  const overlayEl = rootEl.querySelector('[data-role="overlay"]');
  const endCodeEl = rootEl.querySelector('[data-role="end-code"]');
  const boardEl = rootEl.querySelector('.kaja-board');
  const pads = rootEl.querySelectorAll('.kaja-pad');

  const expectedSeq = UiEngine.sequence(1234, 3);

  /* Alusta mängu: 1. voor näitab ühe nupu ja mängib tooni */
  startBtn.click();
  advanceTime(400);
  assert(pads[expectedSeq[0]].classList.contains('kaja-pad-lit'), '1. vooru nupp peab ettenäitamisel süttima');
  assertEqual(playedOscillators, 1, 'Heli sees olles peab Web Audio ostsillaator mängima tooni');

  advanceTime(700);
  /* Nüüd on mängija kord: vajuta klaviatuuril klahvi 1..4 */
  mockDoc.dispatchKeyDown(String(expectedSeq[0] + 1));
  assertEqual(api.getState().score, 1, 'Õige klahvivajutus 1..4 peab tõstma skoori 1 peale');
  assert(Boolean(callbackScore) && callbackScore.score === 1 && callbackScore.delta === 1, 'scorechange sündmus peab käivituma');

  /* Lülita heli välja: 2. vooru ettenäitamisel ei tohi ostsillaator käivituda, aga nupp peab ikka süttima */
  soundBtn.click();
  assertEqual(soundEnabled, false, 'Heli lüliti peab muutma Core.Sound oleku väljalülitatuks');
  const tonesBeforeSilentPlayback = playedOscillators;

  advanceTime(1050);
  assert(pads[expectedSeq[0]].classList.contains('kaja-pad-lit'), 'Ka hääletus režiimis peab nupp ettenäitamisel süttima');
  assertEqual(playedOscillators, tonesBeforeSilentPlayback, 'Hääletus režiimis ei tohi Web Audio tooni mängida');

  advanceTime(1500);
  /* Tee 2. voorus vale vajutus mängulaual */
  const wrongPadIdx = (expectedSeq[0] + 1) % 4;
  boardEl.click(pads[wrongPadIdx]);
  advanceTime(800);

  assert(Boolean(callbackComplete), 'Vale vajutus peab käivitama complete sündmuse');
  assertEqual(callbackComplete.score, 1, 'Lõpptulemus peab olema 1');
  assertEqual(callbackComplete.code, 'KAJA5', 'Lõpptulemus 1 peab andma koodi KAJA5');
  assert(!overlayEl.classList.contains('kaja-hidden'), 'Lõpukaart peab muutuma nähtavaks');
  assertEqual(endCodeEl.textContent, 'KAJA5', 'Lõpukaardil peab olema näha sooduskood KAJA5');

  /* "Saada kood endale" nupp saadab continue sündmuse */
  continueBtn.click();
  assert(Boolean(callbackContinue) && callbackContinue.module === 'kaja-game', 'continue tulemus peab sisaldama mooduli nime');
  assertEqual(callbackContinue.code, 'KAJA5', 'continue tulemus peab sisaldama koodi');

  /* reset ja forceWin */
  api.reset(5555);
  assertEqual(api.getState().score, 0, 'reset peab nullima skoori');
  assertEqual(api.getState().completed, false, 'reset peab taastama aktiivse oleku');
  assert(overlayEl.classList.contains('kaja-hidden'), 'reset peab peitma lõpukaardi');

  const winOutcome = api.forceWin();
  assertEqual(winOutcome.code, 'PEAAUHIND', 'forceWin peab andma PEAAUHIND koodi');
  assertEqual(endCodeEl.textContent, 'PEAAUHIND', 'Lõpukaart peab kuvama PEAAUHIND koodi');

  /* Sulgemisnupp ja destroy */
  closeBtn.click();
  assertEqual(callbackCloseCount, 1, 'Sulgemisnupp peab käivitama onClose/close sündmuse');

  api.destroy();
  assertEqual(timers.size, 0, 'destroy peab tühistama kõik aktiivsed taimerid');
  assertEqual(hostEl.innerHTML, '', 'destroy peab tühjendama konteineri');

  const eventNames = emittedEvents.map((e) => e.eventName);
  assert(eventNames.includes('scorechange'), 'Core.emit pidi saatma scorechange sündmuse');
  assert(eventNames.includes('complete'), 'Core.emit pidi saatma complete sündmuse');
  assert(eventNames.includes('continue'), 'Core.emit pidi saatma continue sündmuse');
  assert(eventNames.includes('close'), 'Core.emit pidi saatma close sündmuse');
  assert(playedCoreSounds.length > 0, 'Core.Sound.play pidi saama helisündmusi');
});

/* 8. Robotite simulatsioon (200 mängu iga robotiga) */
function calculateMedian(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

function simulateRobot(robotName, gameCount, chooseButton) {
  const scores = [];
  const tierCounts = {};
  for (const tier of Engine.DEFAULT_PRIZES) {
    tierCounts[tier.code] = 0;
  }

  for (let i = 0; i < gameCount; i += 1) {
    const gameSeed = 100000 + i * 37;
    const botRng = Engine.mulberry32(800000 + i * 97);
    const game = Engine.createGame({ seed: gameSeed });

    let safetyCounter = 0;
    while (!game.completed) {
      safetyCounter += 1;
      if (safetyCounter > 2000) {
        throw new Error('Robot ' + robotName + ' jäi lõpmatusse tsüklisse');
      }
      const seq = Engine.sequence(game, game.round);
      const expected = seq[game.stepIndex];
      const press = chooseButton(expected, botRng, game);
      Engine.check(game, press);
    }

    const out = Engine.outcome(game);
    assert(typeof out.code === 'string' && out.code.length > 0, 'Roboti mäng peab alati lõppema sooduskoodiga');
    scores.push(out.score);
    tierCounts[out.code] = (tierCounts[out.code] || 0) + 1;
  }

  const sum = scores.reduce((acc, v) => acc + v, 0);
  const minScore = Math.min(...scores);
  const maxScore = Math.max(...scores);
  const median = calculateMedian(scores);
  const mean = sum / gameCount;

  return {
    robotName,
    gameCount,
    minScore,
    maxScore,
    median,
    mean,
    tierCounts
  };
}

let robotReports = [];

runGroup('Robotid (200 mängu): juhuslik, hea (90% täpne) ja täiuslik', () => {
  const GAME_COUNT = 200;

  /* 1. Juhuslik robot: valib igal sammul ühtlaselt juhusliku nupu 0..3 */
  const randomBot = simulateRobot('Juhuslik', GAME_COUNT, (_expected, rng) => {
    return Math.floor(rng() * Engine.BUTTON_COUNT);
  });

  /* 2. Hea robot (90% täpne): vajutab 90% tõenäosusega õiget ja 10% tõenäosusega valet nuppu */
  const goodBot = simulateRobot('Hea (90% täpne)', GAME_COUNT, (expected, rng) => {
    if (rng() < 0.90) {
      return expected;
    }
    const offset = 1 + Math.floor(rng() * (Engine.BUTTON_COUNT - 1));
    return (expected + offset) % Engine.BUTTON_COUNT;
  });

  /* 3. Täiuslik robot: vajutab igal sammul oodatud õiget nuppu */
  const perfectBot = simulateRobot('Täiuslik', GAME_COUNT, (expected) => {
    return expected;
  });

  assert(randomBot.median < goodBot.median, '90% täpse roboti mediaan peab ületama juhusliku roboti mediaani');
  assert(goodBot.median < perfectBot.median, 'Täiusliku roboti mediaan peab ületama 90% täpse roboti mediaani');
  assertEqual(perfectBot.median, Engine.DEFAULT_MAX_ROUNDS, 'Täiuslik robot peab saavutama maksimaalse skoori');
  assertEqual(perfectBot.tierCounts.PEAAUHIND, GAME_COUNT, 'Täiuslik robot peab võitma 100% mängudest peaauhinna');

  for (const report of [randomBot, goodBot, perfectBot]) {
    const totalCounted = Object.values(report.tierCounts).reduce((a, b) => a + b, 0);
    assertEqual(totalCounted, GAME_COUNT, report.robotName + ' auhinnatasemete summa peab võrduma mängude arvuga');
  }

  robotReports = [randomBot, goodBot, perfectBot];
});

/* Kokkuvõte ja robotite statistika */
console.log('');
console.log('Robotite statistika (200 mängu roboti kohta):');
for (const r of robotReports) {
  const tierParts = Engine.DEFAULT_PRIZES.map((t) => {
    const count = r.tierCounts[t.code] || 0;
    const pct = ((count / r.gameCount) * 100).toFixed(1);
    return t.code + ': ' + pct + '% (' + count + ')';
  });
  console.log(
    '  * ' + r.robotName +
    ' | mediaan: ' + r.median +
    ' | keskmine: ' + r.mean.toFixed(2) +
    ' | vahemik: ' + r.minScore + ' kuni ' + r.maxScore +
    ' | tasemed -> ' + tierParts.join(', ')
  );
}

console.log('');
console.log('Kõik testirühmad (' + passedGroups + ') ja kontrollid (' + passedAssertions + ') läbisid edukalt.');
