import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert';
import { fileURLToPath } from 'node:url';

(function () {
  'use strict';

  var dir = path.dirname(fileURLToPath(import.meta.url));
  var read = function (name) {
    return fs.readFileSync(path.join(dir, name), 'utf8');
  };

  var engineSrc = read('td-engine.js');
  var quizSrc = read('td-quiz.js');

  /* 1. Laadimine, eksport ja mõttekriipsu puudumine */
  assert.strictEqual(quizSrc.indexOf('\u2014'), -1, 'td-quiz.js ei tohi sisaldada mõttekriipsu');

  var sb = { AdModules: {} };
  sb.window = sb;
  sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(engineSrc, sb, { filename: 'td-engine.js' });
  vm.runInContext(quizSrc, sb, { filename: 'td-quiz.js' });

  var E = sb.AdModules.TdEngine;
  var Q = sb.AdModules.TdQuiz;

  assert.ok(E && Q, 'TdEngine ja TdQuiz peavad laaduma');
  assert.ok(Object.isFrozen(Q), 'AdModules.TdQuiz peab olema külmutatud');
  assert.strictEqual(typeof Q.create, 'function', 'TdQuiz.create peab olema funktsioon');
  console.log('[KORRAS] 1. TdQuiz laadimine ja külmutatud eksport');

  /* 2. Demoandmestiku struktuur: 24 küsimust, 4 valikut, tasemed 1-3 */
  assert.ok(Array.isArray(Q.DEMO_QUESTIONS), 'DEMO_QUESTIONS peab olema massiiv');
  assert.strictEqual(Q.DEMO_QUESTIONS.length, 24, 'Demoandmestikus peab olema täpselt 24 küsimust');

  var levelCounts = { 1: 0, 2: 0, 3: 0 };
  var uniquePrompts = {};
  for (var i = 0; i < Q.DEMO_QUESTIONS.length; i += 1) {
    var item = Q.DEMO_QUESTIONS[i];
    assert.ok(typeof item.q === 'string' && item.q.length > 5, 'Küsimusel peab olema tekst');
    assert.strictEqual(uniquePrompts[item.q], undefined, 'Demoküsimused peavad olema unikaalsed');
    uniquePrompts[item.q] = true;
    assert.ok(Array.isArray(item.choices) && item.choices.length === 4, 'Igal küsimusel peab olema 4 valikut');
    assert.strictEqual(new Set(item.choices).size, 4, 'Vastusevariandid peavad olema erinevad');
    assert.ok(item.answer >= 0 && item.answer < 4, 'answer indeks peab olema 0 kuni 3');
    assert.ok(typeof item.topic === 'string' && item.topic.length > 0, 'topic peab olema määratud');
    assert.ok(item.level === 1 || item.level === 2 || item.level === 3, 'level peab olema 1 kuni 3');
    levelCounts[item.level] += 1;
  }
  assert.strictEqual(levelCounts[1], 8, 'Tasemel 1 peab olema 8 küsimust');
  assert.strictEqual(levelCounts[2], 8, 'Tasemel 2 peab olema 8 küsimust');
  assert.strictEqual(levelCounts[3], 8, 'Tasemel 3 peab olema 8 küsimust');
  console.log('[KORRAS] 2. 24 fiktiivset demoküsimust (8+8+8 raskustaset)');

  /* 3. Tagastuskuju (sama mis DEFAULT_CHALLENGE), kordusteta valik ja raskuse kasv laine järgi */
  var ch = Q.create();
  assert.strictEqual(ch.id, 'quiz');
  assert.strictEqual(ch.enabled, true);
  assert.strictEqual(typeof ch.next, 'function');

  var answerByPrompt = {};
  for (var k = 0; k < Q.DEMO_QUESTIONS.length; k += 1) {
    answerByPrompt[Q.DEMO_QUESTIONS[k].q] = Q.DEMO_QUESTIONS[k].choices[Q.DEMO_QUESTIONS[k].answer];
  }

  var rng = E.mulberry32('viktoriin-seeme-1');
  var seen = {};
  var seenPositions = {};
  var waveSequence = [
    1, 1, 2, 2, 2, 3, 3, 3,
    4, 4, 5, 5, 5, 6, 6, 6,
    7, 7, 8, 8, 9, 9, 10, 10
  ];

  for (var step = 0; step < 24; step += 1) {
    var waveNum = waveSequence[step];
    var expectedLevel = waveNum <= 3 ? 1 : (waveNum <= 6 ? 2 : 3);
    var res = ch.next(rng, { wave: waveNum, wavesTotal: 10 });

    assert.strictEqual(typeof res.prompt, 'string');
    assert.ok(Array.isArray(res.choices) && res.choices.length === 4);
    assert.ok(res.correctIndex >= 0 && res.correctIndex < 4);
    assert.ok(typeof res.reward === 'number' && res.reward > 0);
    assert.strictEqual(res.difficulty, expectedLevel, 'Lainel ' + String(waveNum) + ' peab raskusaste olema ' + String(expectedLevel));
    assert.ok(typeof res.kind === 'string' && res.kind.length > 0);
    assert.strictEqual(
      res.choices[res.correctIndex],
      answerByPrompt[res.prompt],
      'Segatud vastustes peab correctIndex viitama õigele vastusele'
    );
    assert.strictEqual(seen[res.prompt], undefined, 'Küsimus ei tohi korduda enne, kui kõik 24 on kasutatud');
    seen[res.prompt] = true;
    seenPositions[res.correctIndex] = true;
  }

  assert.strictEqual(Object.keys(seen).length, 24, 'Kõik 24 küsimust peavad enne kordumist läbi käima');
  assert.ok(Object.keys(seenPositions).length >= 3, 'Vastuste segamine peab jaotama correctIndex väärtusi');

  /* 25. küsimus lähtestab kasutusloenduri ja töötab edasi */
  var res25 = ch.next(rng, { wave: 1, wavesTotal: 10 });
  assert.strictEqual(res25.difficulty, 1, 'Pärast täisringi peab laine 1 jälle valima taseme 1 küsimuse');
  console.log('[KORRAS] 3. Kordusteta valik, vastuste segamine ja raskuse kasv lainetega');

  /* 4. Determinism sama seemnega */
  function collectTen(seedStr) {
    var inst = Q.create();
    var r = E.mulberry32(seedStr);
    var out = [];
    var idx;
    for (idx = 0; idx < 10; idx += 1) {
      out.push(inst.next(r, { wave: idx + 1, wavesTotal: 10 }));
    }
    return out;
  }

  var runA = collectTen('det-quiz-7');
  var runB = collectTen('det-quiz-7');
  var runC = collectTen('det-quiz-8');
  assert.deepStrictEqual(runA, runB, 'Sama seeme peab andma täpselt sama küsimuste ja valikute jada');
  assert.notDeepStrictEqual(runA, runC, 'Erinev seeme peab andma erineva jada');
  console.log('[KORRAS] 4. Determinism sama seemnega');

  /* 5. Kohandatud küsimused ilma level-väljata ja lõimumine TdEngine-ga */
  var customQuestions = [
    { q: 'Küsimus 1?', choices: ['Õige 1', 'Vale A', 'Vale B', 'Vale C'], answer: 0, topic: 'teema1' },
    { q: 'Küsimus 2?', choices: ['Vale A', 'Õige 2', 'Vale B', 'Vale C'], answer: 1, topic: 'teema2' },
    { q: 'Küsimus 3?', choices: ['Vale A', 'Vale B', 'Õige 3', 'Vale C'], answer: 2, topic: 'teema3' }
  ];

  var quizChallenge = Q.create({ questions: customQuestions });
  var game = E.createGame({ seed: 'engine-quiz', challenge: quizChallenge });
  assert.strictEqual(game.challenge.id, 'quiz');
  assert.strictEqual(game.challenge.enabled, true);
  assert.ok(game.challenge.current && typeof game.challenge.current.prompt === 'string');

  var askedInEngine = {};
  for (var turn = 0; turn < 3; turn += 1) {
    var cur = game.challenge.current;
    assert.strictEqual(askedInEngine[cur.prompt], undefined, 'Mootoris ei tohi kohandatud küsimus korduda enne täisringi');
    askedInEngine[cur.prompt] = true;
    var coinsBefore = game.coins;
    var expectedReward = cur.reward;
    game = E.answerChallenge(game, cur.correctIndex);
    assert.strictEqual(game.coins, coinsBefore + expectedReward, 'Õige vastus peab lisama münte');
  }
  assert.strictEqual(Object.keys(askedInEngine).length, 3);

  /* Vale vastus käivitab 3000 ms ooteaja ja ei anna münte */
  var curWrong = game.challenge.current;
  var coinsBeforeWrong = game.coins;
  game = E.answerChallenge(game, (curWrong.correctIndex + 1) % curWrong.choices.length);
  assert.strictEqual(game.coins, coinsBeforeWrong, 'Vale vastus ei tohi anda münte');
  assert.strictEqual(game.challenge.current, null);
  assert.strictEqual(game.challenge.cooldownMs, 3000);
  game = E.step(game, 60);
  assert.ok(game.challenge.current, 'Pärast 3 s ooteaega peab saabuma uus viktoriiniküsimus');

  /* Väljalülitamine */
  var disabledQuiz = Q.create({ enabled: false });
  var gOff = E.createGame({ seed: 'off-quiz', challenge: disabledQuiz });
  assert.strictEqual(gOff.challenge.enabled, false);
  assert.strictEqual(gOff.challenge.current, null);

  console.log('[KORRAS] 5. Kohandatud küsimused ja lõimumine TdEngine-ga');
  console.log('\nKõik viktoriini testid läbisid edukalt.');
})();
