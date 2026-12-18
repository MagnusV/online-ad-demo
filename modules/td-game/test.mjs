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

  var sources = {
    'td-engine.js': read('td-engine.js'),
    'td-game.js': read('td-game.js'),
    'td-game.css': read('td-game.css'),
    'proovi.html': read('proovi.html')
  };

  /* Lihtne DOM-i asendaja td-game.js laadimiseks ja lepingu testimiseks VM-is */
  function createMockDomEnv() {
    var rafId = 1;

    function createCtxStub() {
      return {
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 1,
        lineCap: 'butt',
        lineJoin: 'miter',
        save: function () {},
        restore: function () {},
        setTransform: function () {},
        fillRect: function () {},
        strokeRect: function () {},
        beginPath: function () {},
        moveTo: function () {},
        lineTo: function () {},
        closePath: function () {},
        stroke: function () {},
        fill: function () {},
        arc: function () {},
        ellipse: function () {}
      };
    }

    var doc = {
      body: null,
      createElement: function (tag) {
        return createNode(String(tag || 'div').toUpperCase());
      },
      querySelector: function () {
        return null;
      },
      execCommand: function () {
        return true;
      }
    };

    function createNode(tagName) {
      var attrs = {};
      var listeners = {};
      var htmlStr = '';
      var node = {
        nodeType: 1,
        tagName: tagName,
        className: '',
        id: '',
        type: '',
        textContent: '',
        value: '',
        hidden: false,
        disabled: false,
        width: 360,
        height: 240,
        parentNode: null,
        ownerDocument: doc,
        children: [],
        style: {
          width: '',
          height: '',
          position: '',
          top: '',
          opacity: '',
          setProperty: function (k, v) {
            this[k] = v;
          }
        },
        classList: {
          add: function (cls) {
            var parts = node.className ? node.className.split(/\s+/) : [];
            if (parts.indexOf(cls) === -1) {
              parts.push(cls);
              node.className = parts.join(' ').trim();
            }
          },
          remove: function (cls) {
            var parts = node.className ? node.className.split(/\s+/) : [];
            var next = [];
            var i;
            for (i = 0; i < parts.length; i += 1) {
              if (parts[i] && parts[i] !== cls) {
                next.push(parts[i]);
              }
            }
            node.className = next.join(' ');
          },
          contains: function (cls) {
            var parts = node.className ? node.className.split(/\s+/) : [];
            return parts.indexOf(cls) !== -1;
          }
        },
        setAttribute: function (k, v) {
          attrs[k] = String(v);
        },
        getAttribute: function (k) {
          return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null;
        },
        appendChild: function (child) {
          if (child && typeof child === 'object') {
            child.parentNode = node;
            node.children.push(child);
          }
          return child;
        },
        removeChild: function (child) {
          var idx = node.children.indexOf(child);
          if (idx !== -1) {
            node.children.splice(idx, 1);
            child.parentNode = null;
          }
          return child;
        },
        addEventListener: function (name, fn) {
          if (!listeners[name]) {
            listeners[name] = [];
          }
          listeners[name].push(fn);
        },
        removeEventListener: function (name, fn) {
          var list = listeners[name];
          var i;
          if (!list) {
            return;
          }
          for (i = list.length - 1; i >= 0; i -= 1) {
            if (list[i] === fn) {
              list.splice(i, 1);
            }
          }
        },
        dispatchEvent: function (evt) {
          var list = listeners[evt.type] ? listeners[evt.type].slice() : [];
          var i;
          for (i = 0; i < list.length; i += 1) {
            list[i].call(node, evt);
          }
          return true;
        },
        click: function () {
          node.dispatchEvent({
            type: 'click',
            clientX: 40,
            clientY: 40,
            preventDefault: function () {}
          });
        },
        focus: function () {},
        select: function () {},
        getBoundingClientRect: function () {
          return { left: 0, top: 0, width: 720, height: 480 };
        },
        getContext: function () {
          return createCtxStub();
        }
      };

      Object.defineProperty(node, 'innerHTML', {
        get: function () {
          return htmlStr;
        },
        set: function (val) {
          htmlStr = String(val);
          if (htmlStr === '') {
            node.children = [];
          }
        }
      });

      return node;
    }

    doc.body = createNode('BODY');

    function CustomEventStub(type, init) {
      this.type = type;
      this.detail = (init && init.detail !== undefined) ? init.detail : null;
    }

    var win = {
      AdModules: {},
      document: doc,
      CustomEvent: CustomEventStub,
      devicePixelRatio: 1,
      addEventListener: function () {},
      removeEventListener: function () {},
      requestAnimationFrame: function () {
        rafId += 1;
        return rafId;
      },
      cancelAnimationFrame: function () {},
      matchMedia: function () {
        return { matches: false };
      },
      setTimeout: setTimeout,
      clearTimeout: clearTimeout,
      Date: Date,
      Math: Math,
      Object: Object,
      Array: Array,
      String: String,
      Number: Number,
      Boolean: Boolean,
      Error: Error,
      JSON: JSON,
      isFinite: isFinite
    };
    win.window = win;
    win.globalThis = win;

    return {
      window: win,
      createNode: createNode
    };
  }

  function findByClass(node, cls) {
    var i, found;
    if (!node) {
      return null;
    }
    if (node.classList && node.classList.contains(cls)) {
      return node;
    }
    if (Array.isArray(node.children)) {
      for (i = 0; i < node.children.length; i += 1) {
        found = findByClass(node.children[i], cls);
        if (found) {
          return found;
        }
      }
    }
    return null;
  }

  function assertOutcomeShape(o) {
    assert.strictEqual(o.module, 'td-game');
    assert.strictEqual(typeof o.score, 'number');
    assert.ok(typeof o.code === 'string' && o.code.trim().length > 0, 'iga tulemus vajab koodi');
    assert.strictEqual(o.rewardCode, o.code);
    assert.strictEqual(typeof o.solved, 'boolean');
    assert.strictEqual(typeof o.completed, 'boolean');
    assert.ok(o.label && o.prize && typeof o.note === 'string');
    assert.ok(Array.isArray(o.achievements), 'tulemusel peab olema achievements massiiv');
  }

  /* 1. Laadimine, mõttekriipsu puudumine, CSS ja UI leping */
  Object.keys(sources).forEach(function (fileName) {
    assert.strictEqual(
      sources[fileName].indexOf('\u2014'),
      -1,
      fileName + ' ei tohi sisaldada mõttekriipsu'
    );
  });
  assert.ok(sources['td-game.css'].indexOf('.td-root') !== -1, 'CSS peab sisaldama .td-root');
  assert.ok(sources['td-game.css'].indexOf('@container') !== -1, 'CSS peab kasutama @container');
  assert.strictEqual(sources['td-game.css'].indexOf('@media'), -1, 'CSS ei tohi kasutada @media');

  var pureSb = { AdModules: {} };
  pureSb.window = pureSb;
  pureSb.globalThis = pureSb;
  vm.createContext(pureSb);
  vm.runInContext(sources['td-engine.js'], pureSb, { filename: 'td-engine.js' });
  assert.ok(pureSb.AdModules.TdEngine && Object.isFrozen(pureSb.AdModules.TdEngine));

  var domEnv = createMockDomEnv();
  vm.createContext(domEnv.window);
  vm.runInContext(sources['td-engine.js'], domEnv.window, { filename: 'td-engine.js' });
  vm.runInContext(sources['td-game.js'], domEnv.window, { filename: 'td-game.js' });

  var E = domEnv.window.AdModules.TdEngine;
  var G = domEnv.window.AdModules.TdGame;

  assert.ok(E && G && Object.isFrozen(E) && Object.isFrozen(G));
  assert.strictEqual(E.MODULE_ID, 'td-game');
  assert.strictEqual(G.MODULE_ID, 'td-game');
  assert.strictEqual(typeof G.mount, 'function');

  /* Kontrolli mount: vaikimisi tasemevalik avatud, closable false vs true, onContinue otse-objekt */
  var hostA = domEnv.createNode('DIV');
  var continuePayload = null;
  var continueEvtDetail = null;
  hostA.addEventListener('continue', function (evt) {
    continueEvtDetail = evt.detail;
  });
  var instA = G.mount(hostA, {
    seed: 'ui-leping',
    onContinue: function (res) {
      continuePayload = res;
    }
  });
  assert.ok(Object.isFrozen(instA), 'mount tagastus peab olema külmutatud');
  assert.strictEqual(findByClass(hostA, 'td-btn-close'), null, 'closable:false korral sulgemisnupp puudub');
  var levelOverlay = findByClass(hostA, 'td-level-overlay');
  assert.ok(levelOverlay && levelOverlay.hidden === false, 'mitme tasemega ja ilma levelIndexita avaneb tasemevalik');

  var fwRes = instA.forceWin();
  assertOutcomeShape(fwRes);
  assert.strictEqual(fwRes.code, 'PEAAUHIND');
  var contBtn = findByClass(hostA, 'td-btn-continue');
  assert.ok(contBtn, 'lõpukaardil peab olema jätkamise nupp');
  contBtn.click();
  assert.ok(continuePayload && continuePayload.code === 'PEAAUHIND', 'onContinue peab saama tulemuse objekti otse');
  assert.strictEqual(continuePayload.result, undefined, 'onContinue ei tohi saada ümbrist');
  assert.ok(continueEvtDetail && continueEvtDetail.module === 'td-game' && continueEvtDetail.result.code === 'PEAAUHIND');
  instA.destroy();

  var hostB = domEnv.createNode('DIV');
  var closedPayload = null;
  var instB = G.mount(hostB, {
    levelIndex: 0,
    closable: true,
    onClose: function (res) {
      closedPayload = res;
    }
  });
  var lvOverlayB = findByClass(hostB, 'td-level-overlay');
  assert.ok(lvOverlayB && lvOverlayB.hidden === true, 'levelIndex määramisel jäetakse tasemevalik vahele');
  var closeBtnB = findByClass(hostB, 'td-btn-close');
  assert.ok(closeBtnB, 'closable:true korral on sulgemisnupp olemas');
  closeBtnB.click();
  assert.ok(closedPayload && closedPayload.code, 'onClose peab saama tulemuse objekti');
  instB.destroy();

  console.log('[KORRAS] 1. Laadimine, CSS ja mooduli leping');

  /* 2. Determinism sama seemnega (koos uute tornide, harude ja serialiseerimisega) */
  function runScriptedGame(seedTag) {
    var g = E.createGame({ seed: seedTag, levelIndex: 2 });
    var rng = E.mulberry32('act-' + seedTag);
    var spots = g.level.buildSpots;
    var types = g.level.towerTypes;
    var i, s, tt, t;

    for (i = 0; i < 320 && !g.completed; i += 1) {
      if (g.challenge.enabled && g.challenge.current && rng() < 0.35) {
        g = E.answerChallenge(g, g.challenge.current.correctIndex);
      }
      if (rng() < 0.25) {
        s = spots[Math.floor(rng() * spots.length)];
        tt = types[Math.floor(rng() * types.length)];
        g = E.build(g, s.x, s.y, tt.id);
      }
      if (g.towers.length > 0 && rng() < 0.25) {
        t = g.towers[Math.floor(rng() * g.towers.length)];
        if (E.canUpgrade(g, t.id).ok) {
          g = E.upgrade(g, t.id);
        } else if (E.canBranch(g, t.id, 'A').ok) {
          g = E.branch(g, t.id, 'A');
        }
      }
      if (!g.waveActive) {
        g = E.startWave(g);
      }
      g = E.step(g, 10);
    }
    return g;
  }

  var det1 = runScriptedGame('seeme-2026');
  var det2 = runScriptedGame('seeme-2026');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(det1)), JSON.parse(JSON.stringify(det2)), 'sama seeme peab andma identse oleku');

  var snapMid = E.serialize(det1);
  var cont1 = E.step(det1, 80);
  var cont2 = E.step(E.createGame({ snapshot: snapMid }), 80);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(cont1)), JSON.parse(JSON.stringify(cont2)), 'snapshot taastamine peab olema deterministlik');
  console.log('[KORRAS] 2. Determinism ja serialiseerimine');

  /* 3. Uued efektid: chain, poison, pierce */
  function makeCustomTestLevel(cfg) {
    return {
      id: cfg.id || 'test-kaart',
      name: cfg.name || 'Testkaart',
      grid: cfg.grid || { w: 12, h: 6 },
      path: cfg.path || [{ x: 0, y: 2 }, { x: 11, y: 2 }],
      paths: cfg.paths || undefined,
      buildSpots: cfg.buildSpots || [{ x: 2, y: 1 }],
      startCoins: cfg.startCoins !== undefined ? cfg.startCoins : 500,
      startLives: cfg.startLives !== undefined ? cfg.startLives : 10,
      towerTypes: cfg.towerTypes,
      enemyTypes: cfg.enemyTypes,
      waves: cfg.waves
    };
  }

  /* 3a. chain: tabab kuni N lähimat vaenlast järjest, iga hüpe -25% kahju */
  var chainLevel = makeCustomTestLevel({
    id: 'chain-test',
    buildSpots: [{ x: 2, y: 1 }],
    towerTypes: [{
      id: 'arc_t',
      name: 'Testvälk',
      cost: 50,
      damage: 100,
      range: 3.0,
      rate: 0.2,
      effects: [{ type: 'chain', count: 3, jumpRange: 3.0 }],
      upgrades: []
    }],
    enemyTypes: [{ id: 'e', name: 'Sihtmärk', hp: 500, speed: 1.0, reward: 5, damage: 1 }],
    waves: [{ hpMultiplier: 1, groups: [{ enemy: 'e', count: 4, gap: 500, delay: 0 }] }]
  });
  var gChain = E.createGame({ seed: 'chain', levels: [chainLevel], challenge: { enabled: false } });
  gChain = E.startWave(gChain);
  gChain = E.step(gChain, 50); /* 4 vaenlast rajal: x = 2.5, 2.0, 1.5, 1.0 */
  assert.strictEqual(gChain.enemies.length, 4);
  gChain = E.build(gChain, 2, 1, 'arc_t');
  gChain = E.step(gChain, 1);
  assert.strictEqual(gChain.enemies[0].hp, 400, 'chain 1. sihtmärk peab saama 100% kahju');
  assert.strictEqual(gChain.enemies[1].hp, 425, 'chain 2. sihtmärk peab saama 75% kahju');
  assert.strictEqual(gChain.enemies[2].hp, 443.75, 'chain 3. sihtmärk peab saama 56.25% kahju');
  assert.strictEqual(gChain.enemies[3].hp, 500, 'chain ei tohi tabada üle N sihtmärgi');
  assert.ok(gChain.shots.length === 1 && gChain.shots[0].effect === 'chain' && gChain.shots[0].points.length === 4);

  /* 3b. poison: tiksuv kahju ajas (durationMs, tickMs, damagePerTick), eirab soomust */
  var poisonLevel = makeCustomTestLevel({
    id: 'poison-test',
    buildSpots: [{ x: 1, y: 1 }],
    towerTypes: [{
      id: 'tox_t',
      name: 'Testmürk',
      cost: 50,
      damage: 5,
      range: 3.0,
      rate: 0.05,
      effects: [{ type: 'poison', durationMs: 2000, tickMs: 500, damagePerTick: 10 }],
      upgrades: []
    }],
    enemyTypes: [{ id: 'arm', name: 'Soomus', hp: 200, speed: 0.5, armor: 20, reward: 5, damage: 1 }],
    waves: [{ hpMultiplier: 1, groups: [{ enemy: 'arm', count: 1, gap: 500, delay: 0 }] }]
  });
  var gPoison = E.createGame({ seed: 'poison', levels: [poisonLevel], challenge: { enabled: false } });
  gPoison = E.build(gPoison, 1, 1, 'tox_t');
  gPoison = E.startWave(gPoison);
  gPoison = E.step(gPoison, 1); /* Otsetabamus: max(1, 5 - 20) = 1 -> hp 199 */
  assert.strictEqual(gPoison.enemies[0].hp, 199, 'soomus peab jätma otsetabamusele minimaalselt 1 kahju');
  gPoison = E.step(gPoison, 10); /* 500 ms -> 1. mürgitiks -10 -> hp 189 */
  assert.strictEqual(gPoison.enemies[0].hp, 189, '1. poison tiks peab tegema 10 kahju');
  gPoison = E.step(gPoison, 30); /* Kokku 2000 ms -> 4 tiksu (-40) -> hp 159 */
  assert.strictEqual(gPoison.enemies[0].hp, 159, 'poison peab tegema kokku 4 tiksu');
  gPoison = E.step(gPoison, 15); /* Efekt lõppenud -> hp ei lange enam */
  assert.strictEqual(gPoison.enemies[0].hp, 159, 'poison ei tohi pärast durationMs lõppu jätkuda');

  /* 3c. pierce: läbib sirgjoones kuni N vaenlast ja ei taba kõrvalrajal olijat */
  var pierceLevel = makeCustomTestLevel({
    id: 'pierce-test',
    paths: [
      [{ x: 0, y: 2 }, { x: 11, y: 2 }],
      [{ x: 0, y: 5 }, { x: 11, y: 5 }]
    ],
    buildSpots: [{ x: 6, y: 2 }],
    towerTypes: [{
      id: 'ln_t',
      name: 'Testpiik',
      cost: 50,
      damage: 40,
      range: 6.0,
      rate: 0.2,
      effects: [{ type: 'pierce', count: 3, length: 6.0, width: 0.35 }],
      upgrades: []
    }],
    enemyTypes: [{ id: 'e', name: 'Sihtmärk', hp: 500, speed: 1.0, reward: 5, damage: 1 }],
    waves: [{
      hpMultiplier: 1,
      groups: [
        { enemy: 'e', count: 4, gap: 500, delay: 0, pathIndex: 0 },
        { enemy: 'e', count: 1, gap: 500, delay: 200, pathIndex: 1 }
      ]
    }]
  });
  var gPierce = E.createGame({ seed: 'pierce', levels: [pierceLevel], challenge: { enabled: false } });
  gPierce = E.startWave(gPierce);
  gPierce = E.step(gPierce, 50);
  gPierce = E.build(gPierce, 6, 2, 'ln_t');
  gPierce = E.step(gPierce, 1);
  var lineEnemies = gPierce.enemies.filter(function (e) { return e.routeIndex === 0; });
  var sideEnemies = gPierce.enemies.filter(function (e) { return e.routeIndex === 1; });
  assert.strictEqual(lineEnemies[0].hp, 460, 'pierce peab tabama 1. vaenlast sirgel');
  assert.strictEqual(lineEnemies[1].hp, 460, 'pierce peab tabama 2. vaenlast sirgel');
  assert.strictEqual(lineEnemies[2].hp, 460, 'pierce peab tabama 3. vaenlast sirgel');
  assert.strictEqual(lineEnemies[3].hp, 500, 'pierce ei tohi tabada 4. vaenlast kui N=3');
  assert.strictEqual(sideEnemies[0].hp, 500, 'pierce ei tohi tabada kõrvalrajal olevat vaenlast');
  assert.ok(gPierce.shots.length === 1 && gPierce.shots[0].effect === 'pierce');
  console.log('[KORRAS] 3. Uued efektid (chain, poison, pierce)');

  /* 4. Uued vaenlase omadused: armor, regen, flying */
  var enemyPropLevel = makeCustomTestLevel({
    id: 'enemy-props',
    grid: { w: 10, h: 8 },
    path: [{ x: 0, y: 0 }, { x: 0, y: 6 }, { x: 8, y: 6 }],
    buildSpots: [{ x: 1, y: 1 }],
    towerTypes: [{
      id: 'hit30',
      name: 'Kahur',
      cost: 50,
      damage: 30,
      range: 3.0,
      rate: 0.05,
      effects: [],
      upgrades: []
    }],
    enemyTypes: [
      { id: 'pl', name: 'Kilp', hp: 200, speed: 0.5, armor: 8, regen: 0, flying: false, reward: 5, damage: 1 },
      { id: 'mn', name: 'Taastaja', hp: 200, speed: 0.5, armor: 0, regen: 20, flying: false, reward: 5, damage: 1 },
      { id: 'fl', name: 'Liugur', hp: 100, speed: 2.0, armor: 0, regen: 0, flying: true, reward: 5, damage: 1 }
    ],
    waves: [
      { hpMultiplier: 1, groups: [{ enemy: 'pl', count: 1, gap: 500, delay: 0 }] },
      { hpMultiplier: 1, groups: [{ enemy: 'mn', count: 1, gap: 500, delay: 0 }] },
      { hpMultiplier: 1, groups: [{ enemy: 'fl', count: 1, gap: 500, delay: 0 }] }
    ]
  });

  /* 4a. armor: 30 - 8 = 22 kahju */
  var gArm = E.createGame({ seed: 'arm', levels: [enemyPropLevel], challenge: { enabled: false } });
  gArm = E.build(gArm, 1, 1, 'hit30');
  gArm = E.startWave(gArm);
  gArm = E.step(gArm, 1);
  assert.strictEqual(gArm.enemies[0].hp, 178, 'armor 8 peab vähendama 30 kahju 22 peale');

  /* 4b. regen: taastab 20 hp/s kuni maxHp piirini */
  var gReg = E.createGame({ seed: 'reg', levels: [enemyPropLevel], challenge: { enabled: false } });
  gReg.wavesCleared = 1;
  gReg = E.build(gReg, 1, 1, 'hit30');
  gReg = E.startWave(gReg);
  gReg = E.step(gReg, 1); /* 200 - 30 = 170 */
  assert.strictEqual(gReg.enemies[0].hp, 170);
  gReg = E.step(gReg, 20); /* 1 sekund -> +20 hp -> 190 */
  assert.ok(Math.abs(gReg.enemies[0].hp - 190) < 0.01, 'regen peab taastama 20 hp sekundis');
  gReg = E.step(gReg, 20); /* Veel 1 sekund -> piirdub maxHp = 200 */
  assert.strictEqual(gReg.enemies[0].hp, 200, 'regen ei tohi ületada maxHp väärtust');

  /* 4c. flying: lendab otse algusest (0,0) lõppu (8,6), eirates nurgapunkti (0,6) */
  var gFly = E.createGame({ seed: 'fly', levels: [enemyPropLevel], challenge: { enabled: false } });
  gFly.wavesCleared = 2;
  gFly = E.startWave(gFly);
  gFly = E.step(gFly, 20); /* 1 sekund kiirusega 2.0 piki vektorit (8,6) -> (1.6, 1.2) */
  assert.strictEqual(gFly.enemies.length, 1);
  assert.ok(Math.abs(gFly.enemies[0].x - 1.6) < 0.01, 'lendav vaenlane peab liikuma diagonaalis x-teljel');
  assert.ok(Math.abs(gFly.enemies[0].y - 1.2) < 0.01, 'lendav vaenlane peab liikuma diagonaalis y-teljel');
  gFly = E.step(gFly, 85); /* Lõppkaugus 10 ruutu -> jõuab baasi ja võtab elu */
  assert.strictEqual(gFly.lives, 9, 'lendav vaenlane peab otseteed pidi lõppu jõudma');
  console.log('[KORRAS] 4. Vaenlase omadused (armor, regen, flying)');

  /* 5. Haru valik (canBranch / branch) */
  var gBr = E.createGame({ seed: 'harud', challenge: { enabled: false } });
  gBr.coins = 2000;
  var bSpot0 = gBr.level.buildSpots[0];
  var bSpot1 = gBr.level.buildSpots[1];
  gBr = E.build(gBr, bSpot0.x, bSpot0.y, 'rapid');
  var tId1 = gBr.towers[0].id;
  assert.strictEqual(E.canBranch(gBr, tId1).ok, false);
  assert.strictEqual(E.canBranch(gBr, tId1).reason, 'not_max_level');
  gBr = E.upgrade(gBr, tId1);
  assert.strictEqual(E.canBranch(gBr, tId1).reason, 'not_max_level');
  gBr = E.upgrade(gBr, tId1);
  assert.strictEqual(gBr.towers[0].level, 3);

  var brCheck = E.canBranch(gBr, tId1);
  assert.strictEqual(brCheck.ok, true, 'tasemel 3 peab canBranch olema tõene');
  assert.strictEqual(brCheck.branches.length, 2, 'tornil peab olema 2 haru (A ja B)');

  var coinsBeforeBr = gBr.coins;
  gBr = E.branch(gBr, tId1, 'A');
  assert.strictEqual(gBr.towers[0].level, 4, 'haru valik peab tõstma taseme 4 peale');
  assert.strictEqual(gBr.towers[0].branch, 'rapid_a');
  assert.strictEqual(gBr.towers[0].branchSlot, 'A');
  assert.strictEqual(gBr.coins, coinsBeforeBr - 110);
  assert.strictEqual(E.canUpgrade(gBr, tId1).reason, 'max_level');
  assert.strictEqual(E.canBranch(gBr, tId1).reason, 'already_branched');

  /* Haru B valimine teisel tornil ID järgi */
  gBr = E.build(gBr, bSpot1.x, bSpot1.y, 'toxin');
  var tId2 = gBr.towers[1].id;
  gBr = E.upgrade(gBr, tId2);
  gBr = E.upgrade(gBr, tId2);
  gBr = E.branch(gBr, tId2, 'toxin_b');
  assert.strictEqual(gBr.towers[1].branch, 'toxin_b');
  assert.strictEqual(gBr.towers[1].branchSlot, 'B');
  assert.strictEqual(gBr.towers[1].level, 4);

  var brSnap = E.serialize(gBr);
  assert.strictEqual(brSnap.towers[0].branch, 'rapid_a');
  assert.strictEqual(brSnap.towers[1].branch, 'toxin_b');
  console.log('[KORRAS] 5. Torni haruvalik (canBranch / branch)');

  /* 6. Viis taset ja unlockAfter ahel */
  assert.strictEqual(E.DEFAULT_LEVELS.length, 5, 'vaikimisi peab olema 5 taset');
  assert.strictEqual(E.DEFAULT_LEVELS[0].unlockAfter, null);
  assert.strictEqual(E.DEFAULT_LEVELS[1].unlockAfter, E.DEFAULT_LEVELS[0].id);
  assert.strictEqual(E.DEFAULT_LEVELS[2].unlockAfter, E.DEFAULT_LEVELS[1].id);
  assert.strictEqual(E.DEFAULT_LEVELS[3].unlockAfter, E.DEFAULT_LEVELS[2].id);
  assert.strictEqual(E.DEFAULT_LEVELS[4].unlockAfter, E.DEFAULT_LEVELS[3].id);
  assert.ok(Array.isArray(E.DEFAULT_LEVELS[2].paths) && E.DEFAULT_LEVELS[2].paths.length === 2, '3. tase peab olema kahe rajaga');

  var gUnlock = E.createGame({ seed: 'lukud' });
  assert.strictEqual(E.isLevelUnlocked(gUnlock, 0), true);
  assert.strictEqual(E.isLevelUnlocked(gUnlock, 1), false);
  assert.strictEqual(E.isLevelUnlocked(gUnlock, 4), false);

  var gUnlockWon1 = E.forceWin(gUnlock);
  assert.ok(gUnlockWon1.completedLevels.indexOf(E.DEFAULT_LEVELS[0].id) !== -1);
  assert.strictEqual(E.isLevelUnlocked(gUnlockWon1, 1), true, 'pärast 1. taseme võitu avaneb 2. tase');
  assert.strictEqual(E.isLevelUnlocked(gUnlockWon1, 2), false, '3. tase peab veel lukus olema');

  var gUnlockLv2 = E.changeLevel(gUnlockWon1, 1);
  assert.strictEqual(gUnlockLv2.level.id, E.DEFAULT_LEVELS[1].id);
  assert.strictEqual(E.isLevelUnlocked(gUnlockLv2, 1), true, 'changeLevel peab säilitama completedLevels');
  var gUnlockWon2 = E.forceWin(gUnlockLv2);
  assert.strictEqual(E.isLevelUnlocked(gUnlockWon2, 2), true, 'pärast 2. taseme võitu avaneb 3. tase');
  console.log('[KORRAS] 6. Viis taset ja unlockAfter lukustusahel');

  /* 7. Saavutused (ACHIEVEMENTS, getAchievements, getOutcome.achievements) */
  assert.ok(Array.isArray(E.ACHIEVEMENTS) && E.ACHIEVEMENTS.length >= 12, 'peab olema vähemalt 12 saavutust');

  function hasAch(list, id) {
    var i;
    for (i = 0; i < list.length; i += 1) {
      if (list[i].id === id) {
        return list[i].unlocked === true;
      }
    }
    return false;
  }

  /* 7a. Tühi rahakott + 10 õiget vastust järjest */
  var gAch = E.createGame({ seed: 'saavutus-1' });
  var initList = E.getAchievements(gAch);
  assert.strictEqual(initList.length, E.ACHIEVEMENTS.length);
  assert.strictEqual(typeof initList[0].id, 'string');
  assert.strictEqual(typeof initList[0].name, 'string');
  assert.strictEqual(typeof initList[0].description, 'string');
  assert.strictEqual(typeof initList[0].unlocked, 'boolean');

  /* Kulutame mündid täpselt 0 peale */
  gAch.coins = 50;
  gAch = E.build(gAch, gAch.level.buildSpots[0].x, gAch.level.buildSpots[0].y, 'rapid');
  assert.strictEqual(gAch.coins, 0);
  assert.strictEqual(hasAch(E.getAchievements(gAch), 'empty_wallet'), true, 'Tühi rahakott peab avanema');

  /* 10 õiget ülesannet järjest */
  for (var st = 0; st < 10; st += 1) {
    gAch = E.answerChallenge(gAch, gAch.challenge.current.correctIndex);
  }
  assert.strictEqual(hasAch(E.getAchievements(gAch), 'math_streak_10'), true, 'Matemaatik: 10 õiget järjest peab avanema');

  /* Kõik harud (A ja B) eelmises gBr olekus */
  assert.strictEqual(hasAch(E.getAchievements(gBr), 'tier2_master'), true, 'Spetsialist peab avanema');
  assert.strictEqual(hasAch(E.getAchievements(gBr), 'all_branches'), true, 'Kõik harud peab avanema');

  /* Ilma lekketa + getOutcome().achievements */
  var gNoLeak = E.forceWin(gAch);
  var outAch = E.getOutcome(gNoLeak);
  assertOutcomeShape(outAch);
  assert.ok(outAch.achievements.indexOf('no_leak') !== -1, 'Ilma lekketa peab olema outcome.achievements sees');
  assert.ok(outAch.achievements.indexOf('full_victory') !== -1, 'Kaitseliini meister peab olema outcome.achievements sees');
  assert.ok(outAch.achievements.indexOf('math_streak_10') !== -1);
  console.log('[KORRAS] 7. Saavutused (' + String(E.ACHIEVEMENTS.length) + ' saavutust)');

  /* 8. Auhinnapiirid ja ülesandekiht */
  var prizeExpect = { 0: 'TD5', 3: 'TD5', 4: 'TD10', 6: 'TD10', 7: 'TD15', 9: 'TD15', 10: 'PEAAUHIND' };
  Object.keys(prizeExpect).forEach(function (wStr) {
    var wNum = Number(wStr);
    var out = E.getOutcome({
      wavesCleared: wNum,
      wavesTotal: 10,
      lives: 5,
      solved: wNum === 10,
      completed: true,
      seed: 'p',
      prizes: E.DEFAULT_PRIZES
    });
    assertOutcomeShape(out);
    assert.strictEqual(out.code, prizeExpect[wStr], 'vale kood lainel ' + wStr);
  });
  [null, undefined, [], [{}], 'vigane'].forEach(function (bad) {
    var outBad = E.getOutcome({ wavesCleared: 7, wavesTotal: 10, lives: 4, completed: true, prizes: bad }, bad);
    assertOutcomeShape(outBad);
    assert.strictEqual(outBad.code, 'TD15');
  });
  console.log('[KORRAS] 8. Auhinnapiirid ja vigaste sisendite varuvariant');

  /* 9. Robotid kõigil viiel tasemel */
  function levelHasFlying(level) {
    var w, g, grp, et, i;
    for (w = 0; w < level.waves.length; w += 1) {
      for (g = 0; g < level.waves[w].groups.length; g += 1) {
        grp = level.waves[w].groups[g];
        for (i = 0; i < level.enemyTypes.length; i += 1) {
          et = level.enemyTypes[i];
          if (et.id === grp.enemy && et.flying) {
            return true;
          }
        }
      }
    }
    return false;
  }

  function scoreSpotCoverage(level, spot) {
    var routes = (Array.isArray(level.paths) && level.paths.length > 0) ? level.paths : [level.path];
    var total = 0;
    var r, route, i, a, b, k, x, y, dx, dy;
    var rangeSq = 2.85 * 2.85;

    for (r = 0; r < routes.length; r += 1) {
      route = routes[r];
      for (i = 0; i < route.length - 1; i += 1) {
        a = route[i];
        b = route[i + 1];
        for (k = 0; k <= 16; k += 1) {
          x = a.x + (b.x - a.x) * (k / 16);
          y = a.y + (b.y - a.y) * (k / 16);
          dx = x - spot.x;
          dy = y - spot.y;
          if (dx * dx + dy * dy <= rangeSq) {
            total += 1;
          }
        }
      }
    }

    if (levelHasFlying(level)) {
      for (r = 0; r < routes.length; r += 1) {
        route = routes[r];
        a = route[0];
        b = route[route.length - 1];
        for (k = 0; k <= 24; k += 1) {
          x = a.x + (b.x - a.x) * (k / 24);
          y = a.y + (b.y - a.y) * (k / 24);
          dx = x - spot.x;
          dy = y - spot.y;
          if (dx * dx + dy * dy <= rangeSq) {
            total += 1.4;
          }
        }
      }
    }

    return total;
  }

  function playRandomBot(levelIdx, seedStr) {
    var g = E.createGame({ seed: seedStr, levelIndex: levelIdx });
    var rng = E.mulberry32('rnd-' + seedStr);
    var spots = g.level.buildSpots;
    var types = g.level.towerTypes;
    var guard = 0;

    while (!g.completed && guard < 15000) {
      guard += 1;
      if (g.challenge.enabled && g.challenge.current && rng() < 0.12) {
        var c = g.challenge.current;
        g = E.answerChallenge(g, rng() < 0.25 ? c.correctIndex : (c.correctIndex + 1) % c.choices.length);
      }
      if (rng() < 0.25) {
        var sp = spots[Math.floor(rng() * spots.length)];
        var tt = types[Math.floor(rng() * types.length)];
        g = E.build(g, sp.x, sp.y, tt.id);
      }
      if (!g.waveActive) {
        g = E.startWave(g);
      }
      g = E.step(g, 20);
    }

    assert.ok(g.completed, 'juhuslik robot peab mängu lõpetama');
    return E.getOutcome(g);
  }

  function playSmartBot(levelIdx, seedStr) {
    var g = E.createGame({ seed: seedStr, levelIndex: levelIdx });
    var rankedSpots = g.level.buildSpots.slice().sort(function (a, b) {
      return scoreSpotCoverage(g.level, b) - scoreSpotCoverage(g.level, a);
    });
    var buildPlan = ['arc', 'frost', 'heavy', 'toxin', 'lance', 'arc', 'heavy', 'frost', 'lance', 'toxin', 'arc', 'heavy'];
    var branchChoiceByType = {
      arc: 'A',
      frost: 'A',
      heavy: 'A',
      toxin: 'B',
      lance: 'B',
      rapid: 'B'
    };

    function hasTowerAtSpot(state, spot) {
      var i;
      for (i = 0; i < state.towers.length; i += 1) {
        if (state.towers[i].x === spot.x && state.towers[i].y === spot.y) {
          return true;
        }
      }
      return false;
    }

    function spendSmart(state) {
      var next = state;
      var changed = true;
      var i, s, wantType, t, brSlot;

      while (changed) {
        changed = false;

        /* Alguses loo 4 põhitornist koosnev tuumik parimatele kohtadele */
        if (next.towers.length < Math.min(4, rankedSpots.length)) {
          for (i = 0; i < rankedSpots.length; i += 1) {
            s = rankedSpots[i];
            if (hasTowerAtSpot(next, s)) {
              continue;
            }
            wantType = buildPlan[next.towers.length % buildPlan.length];
            if (E.canBuild(next, s.x, s.y, wantType).ok) {
              next = E.build(next, s.x, s.y, wantType);
              changed = true;
            }
            break;
          }
          if (changed) {
            continue;
          }
          break;
        }

        /* Täienda ja haruta olemasolevaid torne */
        for (i = 0; i < next.towers.length; i += 1) {
          t = next.towers[i];
          if (E.canUpgrade(next, t.id).ok) {
            next = E.upgrade(next, t.id);
            changed = true;
            break;
          }
          brSlot = branchChoiceByType[t.type] || 'A';
          if (E.canBranch(next, t.id, brSlot).ok) {
            next = E.branch(next, t.id, brSlot);
            changed = true;
            break;
          }
        }
        if (changed) {
          continue;
        }

        /* Kui olemasolevad tornid on tugevad või raha on varuga, laienda uutele kohtadele */
        if (next.coins >= 140) {
          for (i = 0; i < rankedSpots.length; i += 1) {
            s = rankedSpots[i];
            if (hasTowerAtSpot(next, s)) {
              continue;
            }
            wantType = buildPlan[next.towers.length % buildPlan.length];
            if (E.canBuild(next, s.x, s.y, wantType).ok) {
              next = E.build(next, s.x, s.y, wantType);
              changed = true;
            }
            break;
          }
        }
      }

      return next;
    }

    var guard = 0;
    while (!g.completed && guard < 20000) {
      guard += 1;
      if (g.challenge.enabled && g.challenge.current) {
        g = E.answerChallenge(g, g.challenge.current.correctIndex);
      }
      g = spendSmart(g);
      if (!g.waveActive) {
        g = E.startWave(g);
      }
      g = E.step(g, 16);
    }

    assert.ok(g.completed, 'nutikas robot peab mängu lõpetama (tase ' + String(levelIdx + 1) + ')');
    return E.getOutcome(g);
  }

  console.log('\n=== Robotite simulatsioon (5 taset) ===');
  var RANDOM_RUNS_PER_LEVEL = 6;
  var SMART_RUNS_PER_LEVEL = 5;
  var totalRandomTop = 0;
  var totalRandomGames = 0;

  for (var lv = 0; lv < E.DEFAULT_LEVELS.length; lv += 1) {
    var lvDef = E.DEFAULT_LEVELS[lv];
    var rndTop = 0;
    var rndWaveSum = 0;
    var smTop = 0;
    var smWaveSum = 0;
    var run, outR, outS;

    for (run = 0; run < RANDOM_RUNS_PER_LEVEL; run += 1) {
      outR = playRandomBot(lv, 'r-' + lvDef.id + '-' + String(run));
      assertOutcomeShape(outR);
      rndWaveSum += outR.waves;
      totalRandomGames += 1;
      if (outR.code === 'PEAAUHIND') {
        rndTop += 1;
        totalRandomTop += 1;
      }
    }

    for (run = 0; run < SMART_RUNS_PER_LEVEL; run += 1) {
      outS = playSmartBot(lv, 's-' + lvDef.id + '-' + String(run));
      assertOutcomeShape(outS);
      smWaveSum += outS.waves;
      if (outS.code === 'PEAAUHIND') {
        smTop += 1;
      }
    }

    console.log(
      'Tase ' + String(lv + 1) + ' (' + lvDef.name + '): ' +
      'juhuslik keskm. ' + (rndWaveSum / RANDOM_RUNS_PER_LEVEL).toFixed(1) + ' lainet (PEAAUHIND ' + String(rndTop) + '/' + String(RANDOM_RUNS_PER_LEVEL) + ') | ' +
      'nutikas 100% keskm. ' + (smWaveSum / SMART_RUNS_PER_LEVEL).toFixed(1) + ' lainet (PEAAUHIND ' + String(smTop) + '/' + String(SMART_RUNS_PER_LEVEL) + ')'
    );

    assert.strictEqual(rndTop, 0, 'Juhuslik ehitaja ei tohi saada peaauhinda tasemel ' + lvDef.name);
    assert.strictEqual(smTop, SMART_RUNS_PER_LEVEL, 'Nutikas ehitaja 100% vastustega peab saama peaauhinna tasemel ' + lvDef.name);
  }

  assert.strictEqual(totalRandomTop, 0, 'Juhuslik ehitaja ei tohi saada peaauhinda (' + String(totalRandomGames) + ' mängust)');
  console.log('[KORRAS] 9. Robotite testid kõigil viiel tasemel');

  /* 10. Lainete eelvaade: ainult lugemine, ei muuda olekut */
  var gPrev = E.createGame({ seed: 'eelvaade', challenge: { enabled: false } });
  var prevBefore = JSON.stringify(gPrev);
  var pv3 = E.getWavePreview(gPrev, 3);
  assert.strictEqual(JSON.stringify(gPrev), prevBefore, 'getWavePreview ei tohi olekut muuta');
  assert.strictEqual(pv3.length, 3, 'eelvaade annab küsitud arvu laineid');
  assert.strictEqual(pv3.map(function (w) { return w.waveIndex; }).join(','), '0,1,2');
  assert.ok(Array.isArray(pv3[0].groups) && pv3[0].groups.length > 0, 'laine peab sisaldama gruppe');
  assert.ok(pv3[0].groups.every(function (grp) { return typeof grp.type === 'string' && grp.count > 0; }));
  assert.ok(Array.isArray(pv3[0].traits));
  assert.strictEqual(E.getWavePreview(gPrev, 0).length, 0);
  assert.strictEqual(E.getWavePreview(gPrev, 999).length, gPrev.wavesTotal, 'eelvaade ei lähe üle viimase laine');
  assert.strictEqual(E.getWavePreview(null, 3).length, 0);
  var gPrevRun = E.startWave(gPrev);
  assert.strictEqual(E.getWavePreview(gPrevRun, 2)[0].waveIndex, 1, 'käimasoleva laine järel algab eelvaade järgmisest');
  var gBossPrev = E.createGame({ seed: 'boss-eelvaade', levelIndex: 4, challenge: { enabled: false } });
  var pvAll = E.getWavePreview(gBossPrev, 99);
  var pvLast = pvAll[pvAll.length - 1];
  ['flying', 'armor', 'regen', 'boss'].forEach(function (tr) {
    assert.ok(pvLast.traits.indexOf(tr) !== -1, 'viimasel lainel peab olema omadus ' + tr);
  });
  assert.strictEqual(pvAll[0].traits.indexOf('boss'), -1, 'esimesel lainel pole bossi');
  console.log('[KORRAS] 10. Lainete eelvaade');

  /* 11. Sünergia: arc vs aeglustatud +40%, frost vs mürgitatud +25% */
  function synergyHit(towerId, effectOrNull) {
    var lv = makeCustomTestLevel({
      id: 'sun-test',
      buildSpots: [{ x: 2, y: 1 }],
      towerTypes: [{ id: towerId, name: 'Test', cost: 50, damage: 100, range: 6.0, rate: 0.05, effects: [], upgrades: [] }],
      enemyTypes: [{ id: 'e', name: 'Sihtmärk', hp: 1000, speed: 0.5, reward: 5, damage: 1 }],
      waves: [{ hpMultiplier: 1, groups: [{ enemy: 'e', count: 1, gap: 500, delay: 0 }] }]
    });
    var g = E.createGame({ seed: 'sun', levels: [lv], challenge: { enabled: false } });
    g = E.startWave(g);
    g = E.step(g, 2);
    assert.strictEqual(g.enemies.length, 1);
    if (effectOrNull) {
      g.enemies[0].effects.push(effectOrNull);
    }
    g = E.build(g, 2, 1, towerId);
    g = E.step(g, 1);
    return 1000 - g.enemies[0].hp;
  }
  var slowEff = function () { return { type: 'slow', factor: 0.5, remainingMs: 5000 }; };
  var poisEff = function () { return { type: 'poison', remainingMs: 5000, tickMs: 500, elapsedMs: 0, damagePerTick: 0, stacks: 1 }; };
  assert.strictEqual(synergyHit('arc', null), 100, 'arc ilma aeglustuseta: tavakahju');
  assert.strictEqual(synergyHit('arc', slowEff()), 140, 'arc vs aeglustatud: +40%');
  assert.strictEqual(synergyHit('arc', poisEff()), 100, 'arc vs mürgitatud: bonust pole');
  assert.strictEqual(synergyHit('frost', null), 100, 'frost ilma mürgita: tavakahju');
  assert.strictEqual(synergyHit('frost', poisEff()), 125, 'frost vs mürgitatud: +25%');
  assert.strictEqual(synergyHit('frost', slowEff()), 100, 'frost vs aeglustatud: bonust pole');
  assert.strictEqual(synergyHit('rapid', slowEff()), 100, 'teised tornid sünergiat ei saa');
  var slowExpired = { type: 'slow', factor: 0.5, remainingMs: 0 };
  assert.strictEqual(synergyHit('arc', slowExpired), 100, 'lõppenud aeglustus ei anna bonust');
  assert.ok(Array.isArray(E.BALANCE_DATA.synergy) && E.BALANCE_DATA.synergy.length === 2, 'sünergia on andmetes');
  console.log('[KORRAS] 11. Sünergia (arc vs aeglustatud, frost vs mürgitatud)');

  /* 12. Tähed: 0 kuni 3 */
  var gSt = E.createGame({ seed: 'tahed', challenge: { enabled: false } });
  assert.strictEqual(E.getOutcome(gSt).stars, 0, 'läbimata tase: 0 tähte');
  assert.strictEqual(E.getOutcome(gSt).bestStars, 0);
  var winWith = function (lives, sell) {
    var g = E.createGame({ seed: 'tahed', challenge: { enabled: false } });
    if (sell) {
      g.coins = 500;
      g = E.build(g, g.level.buildSpots[0].x, g.level.buildSpots[0].y, 'rapid');
      g = E.sell(g, g.towers[0].id);
    }
    g.lives = lives;
    return E.forceWin(g);
  };
  assert.strictEqual(E.getOutcome(winWith(10, false)).stars, 3, 'läbitud, 100% elusid, müümata: 3 tähte');
  assert.strictEqual(E.getOutcome(winWith(7, false)).stars, 3, 'täpselt 70% elusid, müümata: 3 tähte');
  assert.strictEqual(E.getOutcome(winWith(10, true)).stars, 2, 'müüdud torn: kuni 2 tähte');
  assert.strictEqual(E.getOutcome(winWith(6, false)).stars, 1, 'alla 70% elusid: 1 täht');
  assert.strictEqual(E.getOutcome(winWith(6, true)).stars, 1, 'alla 70% ja müüdud: 1 täht');
  var gLost = E.createGame({ seed: 'kaotus', challenge: { enabled: false } });
  gLost.lost = true;
  gLost.completed = true;
  assert.strictEqual(E.getOutcome(gLost).stars, 0, 'kaotatud tase: 0 tähte');

  /* Parimad tähed tasemeti: säilivad serialize, changeLevel ja uue võidu korral (ainult kasvavad) */
  var gBest = winWith(10, false);
  assert.strictEqual(gBest.levelStars.piiripost, 3);
  assert.strictEqual(E.getOutcome(gBest).bestStars, 3);
  var snapBest = JSON.parse(JSON.stringify(E.serialize(gBest)));
  assert.strictEqual(snapBest.levelStars.piiripost, 3, 'serialize säilitab tähed');
  var gRest = E.createGame({ snapshot: snapBest });
  assert.strictEqual(gRest.levelStars.piiripost, 3, 'taastatud snapshot säilitab tähed');
  var gNext = E.changeLevel(gBest, 0);
  assert.strictEqual(gNext.levelStars.piiripost, 3, 'changeLevel kannab tähed edasi');
  gNext.lives = 6;
  gNext = E.forceWin(gNext);
  assert.strictEqual(E.getOutcome(gNext).stars, 1, 'selle mängu tulemus on 1 täht');
  assert.strictEqual(gNext.levelStars.piiripost, 3, 'parim tulemus ei vähene');
  var gLow = E.createGame({ seed: 'madal', challenge: { enabled: false }, levelStars: { piiripost: 1 } });
  gLow.lives = 10;
  gLow = E.forceWin(gLow);
  assert.strictEqual(gLow.levelStars.piiripost, 3, 'parem tulemus kirjutab madalama üle');
  assert.strictEqual(E.createGame({ seed: 'x', challenge: { enabled: false }, levelStars: { piiripost: 99, a: 'x' } }).levelStars.piiripost, 3, 'tähed piiratakse 0..3');
  console.log('[KORRAS] 12. Tähed ja parimad tähed tasemeti');

  /* 13. Tagasiühilduvus: vana snapshot ilma levelStars väljata */
  var oldSnap = JSON.parse(JSON.stringify(E.serialize(E.createGame({ seed: 'vana', challenge: { enabled: false } }))));
  delete oldSnap.levelStars;
  var gOld = E.createGame({ snapshot: oldSnap });
  assert.strictEqual(JSON.stringify(gOld.levelStars), '{}', 'puuduv levelStars annab tühja objekti');
  assert.strictEqual(JSON.stringify(E.serialize(gOld).levelStars), '{}');
  console.log('[KORRAS] 13. Vana snapshot ilma tähtedeta');

  console.log('\nKõik testid läbisid edukalt.');
})();
