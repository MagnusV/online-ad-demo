/**
 * Automaattestid mängule "See või teine" (test.mjs)
 * Käivitamine: node test.mjs
 * Ei kasuta ühtegi välist teeki (ainult Node'i sisseehitatud moodulid fs, vm, path, url, assert).
 */

import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const enginePath = path.join(__dirname, 'pick-engine.js');
const gamePath = path.join(__dirname, 'pick-game.js');
const cssPath = path.join(__dirname, 'pick-game.css');

const engineCode = fs.readFileSync(enginePath, 'utf8');
const gameCode = fs.readFileSync(gamePath, 'utf8');
const cssCode = fs.readFileSync(cssPath, 'utf8');

let passed = 0;
let failed = 0;

function runTest(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  [OK] ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  [VIGA] ${name}`);
    console.error(`         ${err && err.message ? err.message : String(err)}`);
  }
}

/**
 * Loob puhta VM konteksti ja käivitab pick-engine.js faili.
 */
function loadEngineInVm() {
  const sandbox = {
    Date,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Error,
    TypeError
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  const context = vm.createContext(sandbox);
  vm.runInContext(engineCode, context, { filename: 'pick-engine.js' });
  return sandbox.window.AdModules.PickEngine;
}

/**
 * Kerge DOM-i ja Core'i makett pick-game.js testimiseks VM-is ilma väliste teekideta.
 */
function createDomHarness() {
  const windowListeners = new Map();
  const emittedEvents = [];
  const playedSounds = [];
  let soundEnabled = true;
  let reducedMotion = false;

  const mockDocument = {
    activeElement: null
  };

  function createClassList(initialClasses = '') {
    const set = new Set(
      initialClasses
        .split(/\s+/)
        .map((s) => s.trim())
        .filter(Boolean)
    );
    return {
      add(...tokens) {
        for (const t of tokens) {
          if (t) set.add(t);
        }
      },
      remove(...tokens) {
        for (const t of tokens) {
          set.delete(t);
        }
      },
      toggle(token, force) {
        if (force === true) {
          set.add(token);
          return true;
        }
        if (force === false) {
          set.delete(token);
          return false;
        }
        if (set.has(token)) {
          set.delete(token);
          return false;
        }
        set.add(token);
        return true;
      },
      contains(token) {
        return set.has(token);
      },
      toString() {
        return Array.from(set).join(' ');
      }
    };
  }

  function createMockElement(tagName = 'div', attrs = {}, getRoot = () => null) {
    const listeners = new Map();
    const attrMap = new Map(Object.entries(attrs));
    const classList = createClassList(attrs.class || '');

    const el = {
      tagName: tagName.toUpperCase(),
      textContent: '',
      hidden: Boolean(attrs.hidden),
      disabled: Boolean(attrs.disabled),
      isContentEditable: false,
      style: { width: '' },
      classList,
      get className() {
        return classList.toString();
      },
      set className(val) {
        const next = String(val || '').split(/\s+/).filter(Boolean);
        for (const existing of classList.toString().split(/\s+/).filter(Boolean)) {
          classList.remove(existing);
        }
        for (const token of next) {
          classList.add(token);
        }
      },
      setAttribute(name, value) {
        attrMap.set(name, String(value));
      },
      getAttribute(name) {
        return attrMap.has(name) ? attrMap.get(name) : null;
      },
      addEventListener(type, handler) {
        if (!listeners.has(type)) {
          listeners.set(type, new Set());
        }
        listeners.get(type).add(handler);
      },
      removeEventListener(type, handler) {
        if (listeners.has(type)) {
          listeners.get(type).delete(handler);
        }
      },
      click() {
        if (el.disabled) return;
        const handlers = listeners.get('click');
        if (handlers) {
          for (const fn of Array.from(handlers)) {
            fn({ type: 'click', target: el, preventDefault() {} });
          }
        }
      },
      focus() {
        if (el.disabled) return;
        mockDocument.activeElement = el;
        const handlers = listeners.get('focus');
        if (handlers) {
          for (const fn of Array.from(handlers)) {
            fn({ type: 'focus', target: el });
          }
        }
      },
      closest(selector) {
        if (selector === '.pk-root') {
          return getRoot();
        }
        return null;
      }
    };

    return el;
  }

  function createHostContainer() {
    const elementsByPk = new Map();
    let htmlValue = '';

    const host = createMockElement('div', {});

    Object.defineProperty(host, 'innerHTML', {
      get() {
        return htmlValue;
      },
      set(html) {
        htmlValue = String(html || '');
        elementsByPk.clear();
        if (!htmlValue) {
          return;
        }

        const tagRegex = /<([a-z0-9]+)\b([^>]*)>/gi;
        let match;
        while ((match = tagRegex.exec(htmlValue)) !== null) {
          const tag = match[1];
          const attrText = match[2];
          const pkMatch = attrText.match(/\bdata-pk="([^"]+)"/);
          if (!pkMatch) continue;

          const pkKey = pkMatch[1];
          const classMatch = attrText.match(/\bclass="([^"]*)"/);
          const ariaPressedMatch = attrText.match(/\baria-pressed="([^"]*)"/);
          const ariaLabelMatch = attrText.match(/\baria-label="([^"]*)"/);

          const attrs = {
            'data-pk': pkKey,
            class: classMatch ? classMatch[1] : '',
            hidden: /\bhidden\b/.test(attrText)
          };
          if (ariaPressedMatch) attrs['aria-pressed'] = ariaPressedMatch[1];
          if (ariaLabelMatch) attrs['aria-label'] = ariaLabelMatch[1];

          const child = createMockElement(tag, attrs, () => elementsByPk.get('root') || null);
          elementsByPk.set(pkKey, child);
        }
      }
    });

    host.querySelector = function (selector) {
      const m = selector.match(/^\[data-pk="([^"]+)"\]$/);
      if (m) {
        return elementsByPk.get(m[1]) || null;
      }
      return null;
    };

    host.dispatchEvent = function (evt) {
      emittedEvents.push({ name: evt.type, detail: evt.detail });
      return true;
    };

    return host;
  }

  class MockCustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail;
      this.bubbles = Boolean(init.bubbles);
    }
  }

  const Core = {
    resolveContainer(target) {
      return target;
    },
    escapeHtml(str) {
      return String(str === undefined || str === null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },
    emit(host, eventName, detail, callback) {
      host.dispatchEvent(new MockCustomEvent(eventName, { detail, bubbles: true }));
      if (typeof callback === 'function') {
        callback(detail);
      }
    },
    prefersReducedMotion() {
      return reducedMotion;
    },
    Sound: {
      play(name) {
        playedSounds.push(name);
      },
      isEnabled() {
        return soundEnabled;
      },
      toggle() {
        soundEnabled = !soundEnabled;
        return soundEnabled;
      }
    }
  };

  const sandbox = {
    Date,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Error,
    TypeError,
    CustomEvent: MockCustomEvent,
    document: mockDocument,
    setTimeout,
    clearTimeout,
    AdModules: { Core },
    addEventListener(type, handler) {
      if (!windowListeners.has(type)) {
        windowListeners.set(type, new Set());
      }
      windowListeners.get(type).add(handler);
    },
    removeEventListener(type, handler) {
      if (windowListeners.has(type)) {
        windowListeners.get(type).delete(handler);
      }
    },
    dispatchKeyDown(key, target = null) {
      const handlers = windowListeners.get('keydown');
      if (!handlers) return;
      let prevented = false;
      const evt = {
        key,
        target: target || mockDocument.activeElement,
        altKey: false,
        ctrlKey: false,
        metaKey: false,
        get defaultPrevented() {
          return prevented;
        },
        preventDefault() {
          prevented = true;
        }
      };
      for (const fn of Array.from(handlers)) {
        fn(evt);
      }
    }
  };

  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  const context = vm.createContext(sandbox);
  vm.runInContext(engineCode, context, { filename: 'pick-engine.js' });
  vm.runInContext(gameCode, context, { filename: 'pick-game.js' });

  return {
    PickEngine: sandbox.AdModules.PickEngine,
    PickGame: sandbox.AdModules.PickGame,
    createHostContainer,
    emittedEvents,
    playedSounds,
    windowListeners,
    setReducedMotion(val) {
      reducedMotion = Boolean(val);
    }
  };
}

console.log('=== 1. Mootori (pick-engine.js) testid ===');
const PickEngine = loadEngineInVm();

runTest('Eksport ja ITEMS andmestik (vähemalt 40 toodet, 0,5 € samm, usutavad kaalud)', () => {
  assert.ok(PickEngine, 'PickEngine peab olema defineeritud');
  assert.equal(Object.isFrozen(PickEngine), true, 'PickEngine peab olema külmutatud');
  assert.equal(Object.isFrozen(PickEngine.ITEMS), true, 'ITEMS peab olema külmutatud');
  assert.ok(PickEngine.ITEMS.length >= 40, `Oodati vähemalt 40 toodet, leiti ${PickEngine.ITEMS.length}`);

  const names = new Set();
  for (const item of PickEngine.ITEMS) {
    assert.equal(typeof item.name, 'string');
    assert.ok(item.name.trim().length > 2, 'Tootel peab olema nimi');
    assert.equal(names.has(item.name), false, `Korduv tootenimi: ${item.name}`);
    names.add(item.name);

    assert.equal(typeof item.price, 'number');
    assert.ok(item.price >= 1 && item.price <= 25, `Ebatavaline hind tootel ${item.name}: ${item.price}`);
    assert.equal((item.price * 2) % 1, 0, `Hind peab olema 0,5 sammuga: ${item.name} (${item.price})`);

    assert.equal(typeof item.grams, 'number');
    assert.ok(item.grams >= 15 && item.grams <= 1000, `Ebatavaline kaal tootel ${item.name}: ${item.grams}`);
  }
});

runTest('Sama seeme annab alati samad paarid samas järjekorras ja sama küsimuse', () => {
  const seeds = [1, 42, 2026, 'kohvik-tallinn', 'see-voi-teine'];
  for (const seed of seeds) {
    const g1 = PickEngine.createGame({ seed });
    const g2 = PickEngine.createGame({ seed });

    assert.equal(g1.pairs.length, 10);
    assert.equal(g2.pairs.length, 10);

    for (let i = 0; i < 10; i += 1) {
      assert.equal(g1.pairs[i].a.name, g2.pairs[i].a.name, `Paari ${i + 1} toode A erineb seemnega ${seed}`);
      assert.equal(g1.pairs[i].b.name, g2.pairs[i].b.name, `Paari ${i + 1} toode B erineb seemnega ${seed}`);
      assert.equal(g1.pairs[i].metric, g2.pairs[i].metric, `Paari ${i + 1} küsimuse liik erineb`);
      assert.equal(g1.pairs[i].question, g2.pairs[i].question, `Paari ${i + 1} küsimus erineb`);
    }
  }
});

runTest('Paarid ei kordu, võrdseid väärtusi ei paaritata ja küsimuse liik vahetub', () => {
  for (let seed = 1; seed <= 300; seed += 1) {
    const game = PickEngine.createGame({ seed });
    assert.equal(game.pairs.length, 10);

    const seenPairs = new Set();
    for (let i = 0; i < game.pairs.length; i += 1) {
      const p = game.pairs[i];
      assert.notEqual(p.a.name, p.b.name, 'Toodet ei tohi iseendaga paaritada');

      const canonicalKey = [p.a.name, p.b.name].sort().join(' || ');
      assert.equal(seenPairs.has(canonicalKey), false, `Korduv paar seemnega ${seed}: ${canonicalKey}`);
      seenPairs.add(canonicalKey);

      const valA = p.a[p.metric];
      const valB = p.b[p.metric];
      assert.notEqual(valA, valB, `Võrdsed väärtused paaris (${p.metric}): ${valA} vs ${valB}`);

      if (i > 0) {
        assert.notEqual(
          p.metric,
          game.pairs[i - 1].metric,
          `Küsimuse liik peab vahetuma paarist paari (voor ${i} ja ${i + 1})`
        );
      }
    }
  }
});

runTest('Raskuse piirid kehtivad (1.–3. >= 1,6; 4.–7. >= 1,3; 8.–10. >= 1,12)', () => {
  const epsilon = 1e-9;
  for (let seed = 1; seed <= 300; seed += 1) {
    const game = PickEngine.createGame({ seed });

    for (let i = 0; i < 10; i += 1) {
      const p = game.pairs[i];
      const valA = p.a[p.metric];
      const valB = p.b[p.metric];
      const ratio = Math.max(valA, valB) / Math.min(valA, valB);

      let expectedMin;
      if (i < 3) {
        expectedMin = 1.6;
      } else if (i < 7) {
        expectedMin = 1.3;
      } else {
        expectedMin = 1.12;
      }

      assert.ok(
        ratio + epsilon >= expectedMin,
        `Seeme ${seed}, paar ${i + 1}: suhe ${ratio.toFixed(4)} on väiksem kui nõutud ${expectedMin}`
      );
    }
  }
});

runTest('Vale vastus lõpetab mängu kohe ja edasised vastused viskavad vea', () => {
  const game = PickEngine.createGame({ seed: 77 });

  // Vastame 2 esimest õigesti
  for (let i = 0; i < 2; i += 1) {
    const pair = game.pairs[game.roundIndex];
    const rightSide = pair.a[pair.metric] > pair.b[pair.metric] ? 'a' : 'b';
    const step = PickEngine.answer(game, rightSide);
    assert.equal(step.correct, true);
    assert.equal(step.over, false);
  }
  assert.equal(game.streak, 2);

  // 3. paaris valime meelega väiksema väärtuse
  const thirdPair = game.pairs[game.roundIndex];
  const wrongSide = thirdPair.a[thirdPair.metric] < thirdPair.b[thirdPair.metric] ? 'a' : 'b';
  const res = PickEngine.answer(game, wrongSide);

  assert.equal(res.correct, false);
  assert.equal(res.over, true);
  assert.equal(game.over, true);
  assert.equal(game.streak, 2);
  assert.equal(game.score, 200);

  assert.throws(() => PickEngine.answer(game, 'a'), /lõppenud/i);
});

runTest('10 õiget vastust annab peaauhinna (1000 punkti, kood PEAAUHIND)', () => {
  const game = PickEngine.createGame({ seed: 1234 });

  for (let i = 0; i < 10; i += 1) {
    const pair = game.pairs[game.roundIndex];
    const rightSide = pair.a[pair.metric] > pair.b[pair.metric] ? 'a' : 'b';
    const step = PickEngine.answer(game, rightSide);
    assert.equal(step.correct, true);
    assert.equal(step.over, i === 9);
  }

  const out = PickEngine.outcome(game);
  assert.equal(out.streak, 10);
  assert.equal(out.score, 1000);
  assert.equal(out.label, 'Peaauhind');
  assert.equal(out.code, 'PEAAUHIND');
  assert.equal(out.rewardCode, 'PEAAUHIND');
  assert.equal(out.completed, true);
});

runTest('Iga võimalik seeria (0..10) annab kehtiva auhinnataseme ja sooduskoodi', () => {
  const expectedByStreak = [
    { streak: 0, code: 'PICK5', label: '-5%' },
    { streak: 1, code: 'PICK5', label: '-5%' },
    { streak: 2, code: 'PICK5', label: '-5%' },
    { streak: 3, code: 'PICK10', label: '-10%' },
    { streak: 4, code: 'PICK10', label: '-10%' },
    { streak: 5, code: 'PICK10', label: '-10%' },
    { streak: 6, code: 'PICK15', label: '-15%' },
    { streak: 7, code: 'PICK15', label: '-15%' },
    { streak: 8, code: 'PICK15', label: '-15%' },
    { streak: 9, code: 'PICK15', label: '-15%' },
    { streak: 10, code: 'PEAAUHIND', label: 'Peaauhind' }
  ];

  for (const exp of expectedByStreak) {
    const game = PickEngine.createGame({ seed: 500 + exp.streak });
    for (let i = 0; i < exp.streak; i += 1) {
      const p = game.pairs[game.roundIndex];
      const rightSide = p.a[p.metric] > p.b[p.metric] ? 'a' : 'b';
      PickEngine.answer(game, rightSide);
    }
    if (!game.over) {
      const p = game.pairs[game.roundIndex];
      const wrongSide = p.a[p.metric] < p.b[p.metric] ? 'a' : 'b';
      PickEngine.answer(game, wrongSide);
    }

    const out = PickEngine.outcome(game);
    assert.equal(out.streak, exp.streak);
    assert.equal(out.score, exp.streak * 100);
    assert.equal(out.code, exp.code);
    assert.equal(out.rewardCode, exp.code);
    assert.equal(out.label, exp.label);
    assert.ok(out.code.length > 0, 'Kood ei tohi olla tühi');
    assert.equal(out.completed, true);
  }
});

console.log('\n=== 2. Robotite simulatsioonid ===');

runTest('Robot 1 (juhuslik 50/50 robot, 2000 mängu): keskmine seeria ~1,0 ja alati kehtiv kood', () => {
  const botRng = PickEngine.mulberry32(9001);
  const gamesCount = 2000;
  let totalStreak = 0;
  let jackpots = 0;

  for (let g = 0; g < gamesCount; g += 1) {
    const game = PickEngine.createGame({ seed: 10000 + g });
    while (!game.over) {
      const side = botRng() < 0.5 ? 'a' : 'b';
      PickEngine.answer(game, side);
    }
    const out = PickEngine.outcome(game);
    assert.ok(out.code && out.code.length >= 4, 'Iga mäng peab andma koodi');
    totalStreak += out.streak;
    if (out.streak === 10) {
      jackpots += 1;
    }
  }

  const avgStreak = totalStreak / gamesCount;
  // Teoreetiline keskmine seeria 50/50 puhul on ~0.999
  assert.ok(
    avgStreak > 0.85 && avgStreak < 1.15,
    `Juhusliku roboti keskmine seeria oli ootamatu: ${avgStreak.toFixed(3)}`
  );
  assert.ok(jackpots <= 15, `Juhuslik robot võitis liiga sageli peaauhinna: ${jackpots}`);
});

runTest('Robot 2 (ebatäpne/inimlik robot, 2000 mängu): edestab juhuslikku ja eksib lõpus rohkem', () => {
  const botRng = PickEngine.mulberry32(202604);
  const gamesCount = 2000;
  let totalStreak = 0;

  const stageStats = {
    early: { asked: 0, correct: 0 }, // 1.–3. paar
    mid: { asked: 0, correct: 0 },   // 4.–7. paar
    late: { asked: 0, correct: 0 }   // 8.–10. paar
  };

  for (let g = 0; g < gamesCount; g += 1) {
    const game = PickEngine.createGame({ seed: 50000 + g });
    while (!game.over) {
      const idx = game.roundIndex;
      const pair = game.pairs[idx];
      // Robot hindab toote väärtust +-28% tajumüraga
      const estA = pair.a[pair.metric] * (0.72 + botRng() * 0.56);
      const estB = pair.b[pair.metric] * (0.72 + botRng() * 0.56);
      const pick = estA >= estB ? 'a' : 'b';
      const step = PickEngine.answer(game, pick);

      const bucket = idx < 3 ? stageStats.early : (idx < 7 ? stageStats.mid : stageStats.late);
      bucket.asked += 1;
      if (step.correct) {
        bucket.correct += 1;
      }
    }
    totalStreak += PickEngine.outcome(game).streak;
  }

  const avgStreak = totalStreak / gamesCount;
  const accEarly = stageStats.early.correct / stageStats.early.asked;
  const accMid = stageStats.mid.correct / stageStats.mid.asked;
  const accLate = stageStats.late.correct / stageStats.late.asked;

  assert.ok(avgStreak > 3.0, `Oskuslik robot peab ületama juhuslikku (keskmine: ${avgStreak.toFixed(2)})`);
  assert.ok(
    accEarly > accMid && accMid > accLate,
    `Raskus peab kasvama: varane=${accEarly.toFixed(3)}, keskmine=${accMid.toFixed(3)}, hiline=${accLate.toFixed(3)}`
  );
});

runTest('Robot 3 (täiuslik robot, 200 mängu): võidab alati 10/10 ja saab peaauhinna', () => {
  for (let g = 1; g <= 200; g += 1) {
    const game = PickEngine.createGame({ seed: 80000 + g });
    while (!game.over) {
      const p = game.pairs[game.roundIndex];
      const best = p.a[p.metric] > p.b[p.metric] ? 'a' : 'b';
      PickEngine.answer(game, best);
    }
    const out = PickEngine.outcome(game);
    assert.equal(out.streak, 10);
    assert.equal(out.code, 'PEAAUHIND');
  }
});

console.log('\n=== 3. UI (pick-game.js) ja kujunduse (pick-game.css) testid ===');

runTest('UI mount, klaviatuur, sündmused, forceWin, reset ja destroy töötavad VM-is', () => {
  const harness = createDomHarness();
  const host = harness.createHostContainer();

  let scoreCalls = 0;
  let completeResult = null;
  let continuePayload = null;
  let closeCalled = false;

  const instance = harness.PickGame.mount(host, {
    title: 'Kohviku duell',
    closable: true,
    seed: 321,
    revealDelay: 0,
    onScoreChange() {
      scoreCalls += 1;
    },
    onComplete(res) {
      completeResult = res;
    },
    onContinue(payload) {
      continuePayload = payload;
    },
    onClose() {
      closeCalled = true;
    }
  });

  assert.equal(host.classList.contains('pk-host'), true);
  assert.equal(instance.getState().module, 'pick-game');
  assert.equal(instance.getState().streak, 0);

  // Leiame esimese paari õige klahvi ('1' või '2') ja vajutame klaviatuuril
  const refGame = harness.PickEngine.createGame({ seed: 321 });
  const firstPair = refGame.pairs[0];
  const firstRightKey = firstPair.a[firstPair.metric] > firstPair.b[firstPair.metric] ? '1' : '2';

  harness.windowListeners.get('keydown');
  instance.getState();
  // Simuleerime klahvivajutust
  const cardA = host.querySelector('[data-pk="card-a"]');
  cardA.focus();
  // Vajutame õiget numbriklahvi
  const winRef = harness.PickEngine;
  assert.ok(winRef);
  // Kasutame rakenduse akna keydown-sündmust
  const overlay = host.querySelector('[data-pk="overlay"]');
  assert.equal(overlay.hidden, true);

  // Kutsume klahvi 1 või 2
  const keyEventTarget = host.querySelector('[data-pk="root"]');
  for (const fn of harness.windowListeners.get('keydown')) {
    let prevented = false;
    fn({
      key: firstRightKey,
      target: keyEventTarget,
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      get defaultPrevented() {
        return prevented;
      },
      preventDefault() {
        prevented = true;
      }
    });
  }

  assert.equal(instance.getState().streak, 1);
  assert.equal(instance.getState().score, 100);
  assert.equal(scoreCalls, 1);

  // Testime forceWin() ja lõpukaarti
  const wonState = instance.forceWin();
  assert.equal(wonState.streak, 10);
  assert.equal(wonState.code, 'PEAAUHIND');
  assert.equal(overlay.hidden, false);
  assert.equal(host.querySelector('[data-pk="end-code"]').textContent, 'PEAAUHIND');
  assert.ok(completeResult && completeResult.code === 'PEAAUHIND');

  // "Saada kood endale" saadab 'continue' sündmuse
  host.querySelector('[data-pk="continue"]').click();
  assert.ok(continuePayload && continuePayload.module === 'pick-game');
  assert.equal(continuePayload.code, 'PEAAUHIND');

  // "Veel üks kord" lähtestab mängu
  host.querySelector('[data-pk="retry"]').click();
  assert.equal(instance.getState().streak, 0);
  assert.equal(instance.getState().score, 0);
  assert.equal(overlay.hidden, true);

  // Sulgemisnupp saadab 'close' sündmuse
  host.querySelector('[data-pk="close"]').click();
  assert.equal(closeCalled, true);

  // destroy() puhastab konteineri ja kuulajad
  instance.destroy();
  assert.equal(host.innerHTML, '');
  assert.equal(host.classList.contains('pk-host'), false);
  assert.equal(harness.windowListeners.get('keydown').size, 0);
});

runTest('CSS reeglid: pk- prefiks, tekst >= 15px, container query ja väliseid ressursse pole', () => {
  assert.equal(/url\s*\(/i.test(cssCode), false, 'CSS ei tohi sisaldada väliseid pilte ega fonte (url)');
  assert.equal(/@import/i.test(cssCode), false, 'CSS ei tohi sisaldada @import lauseid');
  assert.ok(cssCode.includes('var(--qg-bg, #1f3a5f)'), 'Taustavärv var(--qg-bg, #1f3a5f) puudub');
  assert.ok(cssCode.toLowerCase().includes('#ffd36b'), 'Kuldne rõhuvärv #ffd36b puudub');
  assert.ok(cssCode.includes('@container'), 'Container query reeglid puuduvad');
  assert.ok(cssCode.includes('prefers-reduced-motion'), 'prefers-reduced-motion tugi puudub');

  // Kontrollime, et kõik font-size väärtused on vähemalt 15px
  const fontRegex = /font-size\s*:\s*([0-9.]+)px/gi;
  let fm;
  let fontChecks = 0;
  while ((fm = fontRegex.exec(cssCode)) !== null) {
    fontChecks += 1;
    const px = Number(fm[1]);
    assert.ok(px >= 15, `Leiti lubatust väiksem tekstisuurus: ${px}px`);
  }
  assert.ok(fontChecks >= 10, 'CSS-is peaks olema defineeritud tekstisuurused');

  // Kontrollime, et kõik klassinimed algavad eesliitega .pk-
  const strippedCss = cssCode.replace(/\/\*[\s\S]*?\*\//g, '');
  const selectorBlocks = strippedCss.split('{');
  for (let i = 0; i < selectorBlocks.length - 1; i += 1) {
    const rawPart = selectorBlocks[i].split('}').pop().trim();
    if (!rawPart || rawPart.startsWith('@')) continue;
    const classMatches = rawPart.match(/\.[a-zA-Z_-][a-zA-Z0-9_-]*/g) || [];
    for (const cls of classMatches) {
      assert.ok(cls.startsWith('.pk-'), `Klassinimi ei alga eesliitega ".pk-": ${cls}`);
    }
  }
});

console.log(`\nKokkuvõte: ${passed} läbitud, ${failed} ebaõnnestunud.`);
if (failed > 0) {
  process.exit(1);
}
