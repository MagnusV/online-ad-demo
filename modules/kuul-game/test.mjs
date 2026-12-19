/* test.mjs
 * Kolme kuuli tihvtilaua (kuul-engine.js, kuul-game.js, kuul-game.css) automaattestid.
 * Käivitamine: node test.mjs (või node --test test.mjs)
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

/* -------------------------------------------------------------------------
 * Zero-dependency minimaalne DOM + Canvas 2D keskkond UI-mooduli testimiseks
 * ------------------------------------------------------------------------- */
class MockClassList {
  constructor(owner) {
    this._owner = owner;
    this._set = new Set();
  }
  _syncFromString(str) {
    this._set.clear();
    String(str || '')
      .split(/\s+/)
      .filter(Boolean)
      .forEach((c) => this._set.add(c));
  }
  _syncToOwner() {
    this._owner._className = Array.from(this._set).join(' ');
  }
  add(...tokens) {
    tokens.forEach((t) => {
      if (t) this._set.add(String(t));
    });
    this._syncToOwner();
  }
  remove(...tokens) {
    tokens.forEach((t) => this._set.delete(String(t)));
    this._syncToOwner();
  }
  toggle(token, force) {
    const key = String(token);
    const shouldAdd = force !== undefined ? Boolean(force) : !this._set.has(key);
    if (shouldAdd) this._set.add(key);
    else this._set.delete(key);
    this._syncToOwner();
    return shouldAdd;
  }
  contains(token) {
    return this._set.has(String(token));
  }
}

function createMockCanvas2DContext(canvas) {
  const calls = [];
  const record = (method) => (...args) => {
    calls.push({ method, args });
  };
  return {
    canvas,
    calls,
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    font: '12px sans-serif',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    save: record('save'),
    restore: record('restore'),
    setTransform: record('setTransform'),
    clearRect: record('clearRect'),
    fillRect: record('fillRect'),
    strokeRect: record('strokeRect'),
    beginPath: record('beginPath'),
    closePath: record('closePath'),
    moveTo: record('moveTo'),
    lineTo: record('lineTo'),
    arc: record('arc'),
    arcTo: record('arcTo'),
    fill: record('fill'),
    stroke: record('stroke'),
    setLineDash: record('setLineDash'),
    fillText: record('fillText'),
    createLinearGradient() {
      return { addColorStop() {} };
    },
    createRadialGradient() {
      return { addColorStop() {} };
    }
  };
}

class MockElement {
  constructor(tagName, ownerDocument) {
    this.tagName = String(tagName).toUpperCase();
    this.ownerDocument = ownerDocument;
    this.parentNode = null;
    this.children = [];
    this._className = '';
    this.classList = new MockClassList(this);
    this._attrs = new Map();
    this._listeners = new Map();
    this.style = {};
    this.hidden = false;
    this.disabled = false;
    this.value = '';
    this.textContent = '';
    this.width = 0;
    this.height = 0;
    this.clientWidth = 360;
    this.clientHeight = 418;
    this._rect = { left: 0, top: 0, width: 360, height: 417.6, right: 360, bottom: 417.6 };
    this._ctx2d = null;
  }

  get className() {
    return this._className;
  }
  set className(val) {
    this._className = String(val || '');
    this.classList._syncFromString(this._className);
  }

  get id() {
    return this._attrs.get('id') || '';
  }
  set id(val) {
    this.setAttribute('id', val);
  }

  get firstChild() {
    return this.children[0] || null;
  }

  setAttribute(name, value) {
    const key = String(name);
    const str = String(value);
    this._attrs.set(key, str);
    if (key === 'class') this.className = str;
    if (key === 'value') this.value = str;
  }

  getAttribute(name) {
    const key = String(name);
    return this._attrs.has(key) ? this._attrs.get(key) : null;
  }

  removeAttribute(name) {
    this._attrs.delete(String(name));
  }

  hasAttribute(name) {
    return this._attrs.has(String(name));
  }

  appendChild(child) {
    if (child.parentNode) {
      child.parentNode.removeChild(child);
    }
    child.parentNode = this;
    this.children.push(child);
    return child;
  }

  removeChild(child) {
    const idx = this.children.indexOf(child);
    if (idx === -1) {
      throw new Error('Eemaldatav alamnode ei kuulu siia elementi.');
    }
    this.children.splice(idx, 1);
    child.parentNode = null;
    return child;
  }

  addEventListener(type, fn) {
    if (!this._listeners.has(type)) {
      this._listeners.set(type, new Set());
    }
    this._listeners.get(type).add(fn);
  }

  removeEventListener(type, fn) {
    const set = this._listeners.get(type);
    if (set) set.delete(fn);
  }

  dispatchEvent(event) {
    const evt = event || {};
    if (!evt.target) evt.target = this;
    if (typeof evt.preventDefault !== 'function') {
      evt.preventDefault = () => {
        evt.defaultPrevented = true;
      };
    }
    let cur = this;
    while (cur) {
      const set = cur._listeners.get(evt.type);
      if (set) {
        for (const listener of Array.from(set)) {
          listener.call(cur, evt);
        }
      }
      cur = evt.bubbles ? cur.parentNode : null;
    }
    return !evt.defaultPrevented;
  }

  getBoundingClientRect() {
    return { ...this._rect };
  }

  getContext(kind) {
    if (this.tagName === 'CANVAS' && kind === '2d') {
      if (!this._ctx2d) {
        this._ctx2d = createMockCanvas2DContext(this);
      }
      return this._ctx2d;
    }
    return null;
  }

  select() {}

  _matchesSelector(sel) {
    const s = sel.trim();
    if (!s) return false;
    if (s.startsWith('#')) return this.id === s.slice(1);
    if (s.startsWith('.')) return this.classList.contains(s.slice(1));
    const attrMatch = s.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);
    if (attrMatch) {
      const [, attrName, attrVal] = attrMatch;
      if (!this.hasAttribute(attrName)) return false;
      return attrVal === undefined ? true : this.getAttribute(attrName) === attrVal;
    }
    return this.tagName === s.toUpperCase();
  }

  querySelectorAll(selector) {
    const parts = selector.split(',').map((p) => p.trim()).filter(Boolean);
    const results = [];
    const visit = (node) => {
      for (const child of node.children) {
        if (parts.some((p) => child._matchesSelector(p))) {
          results.push(child);
        }
        visit(child);
      }
    };
    visit(this);
    return results;
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
}

function createMockEnvironment({ withRaf = false } = {}) {
  const doc = {
    body: null,
    createElement(tag) {
      return new MockElement(tag, doc);
    },
    querySelector(sel) {
      return doc.body.querySelector(sel);
    },
    querySelectorAll(sel) {
      return doc.body.querySelectorAll(sel);
    },
    execCommand() {
      return true;
    }
  };
  doc.body = new MockElement('body', doc);

  let rafSeq = 0;
  const rafCallbacks = new Map();
  let lastCopiedText = null;

  globalThis.window = globalThis;
  globalThis.document = doc;
  globalThis.CustomEvent = class CustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.bubbles = Boolean(init.bubbles);
      this.detail = init.detail;
    }
  };

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      clipboard: {
        async writeText(txt) {
          lastCopiedText = String(txt);
        }
      }
    }
  });

  if (withRaf) {
    globalThis.requestAnimationFrame = (cb) => {
      rafSeq += 1;
      rafCallbacks.set(rafSeq, cb);
      return rafSeq;
    };
    globalThis.cancelAnimationFrame = (id) => {
      rafCallbacks.delete(id);
    };
  } else {
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  }

  return {
    doc,
    getCopiedText: () => lastCopiedText,
    stepRaf(timestampMs) {
      const entries = Array.from(rafCallbacks.entries());
      rafCallbacks.clear();
      for (const [, fn] of entries) {
        fn(timestampMs);
      }
      return rafCallbacks.size;
    },
    pendingRafCount: () => rafCallbacks.size
  };
}

/* Laadime mootori ja UI-mooduli */
createMockEnvironment({ withRaf: false });
await import(new URL('./kuul-engine.js', import.meta.url));
await import(new URL('./kuul-game.js', import.meta.url));

const { KuulEngine, KuulGame } = globalThis.AdModules;

/* -------------------------------------------------------------------------
 * 1. KuulEngine ühiktestid
 * ------------------------------------------------------------------------- */
test('KuulEngine ekspordib oodatud konstandid ja külmutatud struktuurid', () => {
  assert.ok(KuulEngine, 'AdModules.KuulEngine peab eksisteerima');
  assert.equal(KuulEngine.MODULE_ID, 'kuul-game');
  assert.equal(KuulEngine.DT, 1 / 120);
  assert.equal(KuulEngine.ROWS, 11);
  assert.equal(KuulEngine.MAX_BALLS, 3);
  assert.deepEqual(Array.from(KuulEngine.SLOT_POINTS), [9, 6, 3, 0, 0, 0, 3, 6, 9]);
  assert.equal(Object.isFrozen(KuulEngine), true);
  assert.equal(Object.isFrozen(KuulEngine.DEFAULT_PRIZES), true);
});

test('KuulEngine ehitab 11-realise sümmeetrilise tihvtilaua 104 tihvti ja 9 lahtriga', () => {
  const game = KuulEngine.createGame({ seed: 2026 });
  const { board } = game;

  assert.equal(board.rows, 11);
  assert.equal(board.pegsByRow.length, 11);
  assert.equal(board.pegs.length, 104);
  assert.equal(board.pegs.filter((p) => p.isGuard).length, 10);
  assert.equal(board.slots.length, 9);
  assert.equal(board.dividers.length, 8);

  /* Kontrollime paaris- ja paaritute ridade sümmeetriat */
  for (let r = 0; r < board.rows; r += 1) {
    const row = board.pegsByRow[r];
    if (r % 2 === 0) {
      assert.equal(row.length, 9);
    } else {
      assert.equal(row.length, 10);
      assert.equal(row[0].isGuard, true);
      assert.equal(row[row.length - 1].isGuard, true);
    }
    for (let i = 0; i < row.length; i += 1) {
      const mirror = row[row.length - 1 - i];
      assert.ok(Math.abs(row[i].x + mirror.x - 1.0) < 1e-9, `Rida ${r} peab olema sümmeetriline`);
    }
  }
});

test('mulberry32 ja simulatsioon on sama seemnega täielikult deterministlikud', () => {
  const g1 = KuulEngine.createGame({ seed: 'tallinn-2026' });
  const g2 = KuulEngine.createGame({ seed: 'tallinn-2026' });
  const g3 = KuulEngine.createGame({ seed: 'tartu-2026' });

  const xs = [0.31, 0.5, 0.69];
  const drops1 = xs.map((x) => KuulEngine.drop(g1, x));
  const drops2 = xs.map((x) => KuulEngine.drop(g2, x));
  const drops3 = xs.map((x) => KuulEngine.drop(g3, x));

  assert.deepEqual(drops1, drops2);
  assert.deepEqual(KuulEngine.outcome(g1), KuulEngine.outcome(g2));

  /* Erinev seeme annab erineva trajektoori */
  const traj1 = drops1[0].frames.map((f) => f.x.toFixed(6)).join(',');
  const traj3 = drops3[0].frames.map((f) => f.x.toFixed(6)).join(',');
  assert.notEqual(traj1, traj3);
});

test('KuulEngine.drop piirab algkoordinaadi [0.26, 0.74] vahemikku ja lubab täpselt 3 kuuli', () => {
  const game = KuulEngine.createGame({ seed: 77 });

  const d1 = KuulEngine.drop(game, -10);
  assert.equal(d1.startX, 0.26);
  assert.equal(d1.ballNumber, 1);
  assert.equal(d1.ballsRemaining, 2);
  assert.equal(d1.completed, false);

  const d2 = KuulEngine.drop(game, 99);
  assert.equal(d2.startX, 0.74);
  assert.equal(d2.ballNumber, 2);
  assert.equal(d2.ballsRemaining, 1);
  assert.equal(d2.completed, false);

  const d3 = KuulEngine.drop(game, Number.NaN);
  assert.equal(d3.startX, 0.5);
  assert.equal(d3.ballNumber, 3);
  assert.equal(d3.ballsRemaining, 0);
  assert.equal(d3.completed, true);
  assert.equal(game.completed, true);

  /* Neljas katse tagastab null ega muuda skoori */
  const prevScore = game.score;
  const d4 = KuulEngine.drop(game, 0.5);
  assert.equal(d4, null);
  assert.equal(game.ballsDropped, 3);
  assert.equal(game.score, prevScore);
});

test('Skoor võrdub kolme kuuli parima üksiktulemusega ja outcome tagab kehtiva sooduskoodi', () => {
  for (let seed = 1; seed <= 80; seed += 1) {
    const game = KuulEngine.createGame({ seed });
    const d1 = KuulEngine.drop(game, 0.28);
    const d2 = KuulEngine.drop(game, 0.50);
    const d3 = KuulEngine.drop(game, 0.72);

    const expectedMax = Math.max(d1.points, d2.points, d3.points);
    assert.equal(game.score, expectedMax);

    for (const rec of [d1, d2, d3]) {
      assert.ok(rec.frames.length >= 2 && rec.frames.length <= 721);
      for (const f of rec.frames) {
        assert.ok(Number.isFinite(f.x) && Number.isFinite(f.y));
        assert.ok(f.x >= game.config.ballRadius - 1e-9);
        assert.ok(f.x <= game.board.width - game.config.ballRadius + 1e-9);
        assert.ok(f.y <= game.board.floorY - game.config.ballRadius + 1e-9);
      }
      assert.ok(rec.slotIndex >= 0 && rec.slotIndex < 9);
      assert.equal(rec.points, KuulEngine.SLOT_POINTS[rec.slotIndex]);
    }

    const res = KuulEngine.outcome(game);
    assert.equal(res.module, 'kuul-game');
    assert.equal(res.completed, true);
    assert.equal(res.score, expectedMax);
    assert.ok(typeof res.code === 'string' && res.code.length > 0);
    assert.equal(res.rewardCode, res.code);
  }
});

test('normalizePrizes sorteerib tasemed ja forceWin annab kõrgeima auhinna', () => {
  const customPrizes = [
    { min: 9, label: 'Kuld', prize: '-30%', code: 'KULD30' },
    { min: 0, label: 'Algtase', prize: '-5%', code: '   ' },
    { min: 6, label: 'Hõbe', prize: '-15%', code: 'HOBE15' }
  ];

  const game = KuulEngine.createGame({ seed: 9, prizes: customPrizes });
  assert.deepEqual(
    game.prizes.map((p) => ({ min: p.min, code: p.code })),
    [
      { min: 0, code: 'KUUL5' },
      { min: 6, code: 'HOBE15' },
      { min: 9, code: 'KULD30' }
    ]
  );

  const win = KuulEngine.forceWin(game);
  assert.equal(win.completed, true);
  assert.equal(win.score, 9);
  assert.equal(win.code, 'KULD30');
  assert.equal(game.ballsRemaining, 0);
  assert.equal(KuulEngine.drop(game, 0.5), null);
});

/* -------------------------------------------------------------------------
 * 2. KuulGame kasutajaliidese ja kontrolleri integratsioonitestid
 * ------------------------------------------------------------------------- */
test('KuulGame registreerib end AdModules nimeruumis ja renderdab algse DOM-i ning lõuendi', () => {
  const env = createMockEnvironment({ withRaf: false });
  const container = env.doc.createElement('div');
  env.doc.body.appendChild(container);

  assert.equal(globalThis.AdModules['kuul-game'], KuulGame);

  const app = KuulGame.mount(container, { seed: 101, title: 'Testmäng' });
  assert.ok(container.querySelector('.kuul-game'));
  assert.equal(container.querySelector('.kuul-game__title').textContent, 'Testmäng');
  assert.equal(container.querySelector('[data-role="balls-remaining"]').textContent, '3 / 3');
  assert.equal(container.querySelector('[data-role="score"]').textContent, '0 p');
  assert.equal(container.querySelector('[data-role="result"]').hidden, true);

  const ctx = app.canvas.getContext('2d');
  assert.ok(ctx.calls.length > 10, 'Lõuendile peab olema joonistatud algkaader');

  app.destroy();
  assert.equal(container.children.length, 0);
});

test('KuulGame sihtimine, 3 kuuli kukutamine, sündmused, kopeerimine ja uuesti mängimine', async () => {
  const env = createMockEnvironment({ withRaf: false });
  const container = env.doc.createElement('div');
  env.doc.body.appendChild(container);

  const droppedRecords = [];
  const completedOutcomes = [];
  const domCompleteEvents = [];

  container.addEventListener('kuul-game:complete', (e) => domCompleteEvents.push(e.detail));

  const app = KuulGame.mount(container, {
    seed: 4242,
    instant: true,
    onDrop: (rec) => droppedRecords.push(rec),
    onComplete: (out) => completedOutcomes.push(out)
  });

  /* Sihtimise piiramine */
  assert.equal(app.setAim(0.05), 0.26);
  assert.equal(app.setAim(0.95), 0.74);
  assert.equal(app.setAim(0.40), 0.40);

  /* Klaviatuuriga sihtimine */
  app.canvas.dispatchEvent({ type: 'keydown', key: 'ArrowRight', bubbles: true });
  assert.ok(Math.abs(app.getAim() - 0.42) < 1e-6);

  /* Kolm kukutamist */
  app.drop(0.30);
  assert.equal(app.getState().ballsRemaining, 2);
  assert.equal(container.querySelector('[data-role="result"]').hidden, true);

  app.drop(0.50);
  assert.equal(app.getState().ballsRemaining, 1);

  app.drop(0.70);
  assert.equal(app.getState().ballsRemaining, 0);
  assert.equal(app.getState().completed, true);

  /* Neljas katse ei tee midagi */
  assert.equal(app.drop(0.50), null);

  assert.equal(droppedRecords.length, 3);
  assert.equal(completedOutcomes.length, 1);
  assert.equal(domCompleteEvents.length, 1);

  const finalOutcome = app.getOutcome();
  assert.deepEqual(completedOutcomes[0], finalOutcome);
  assert.equal(container.querySelector('[data-role="result"]').hidden, false);
  assert.equal(container.querySelector('[data-role="reward-code"]').textContent, finalOutcome.code);
  assert.equal(container.querySelector('[data-role="drop-button"]').disabled, true);

  /* Koodi kopeerimine */
  const copiedOk = await app.copyCode();
  assert.equal(copiedOk, true);
  assert.equal(env.getCopiedText(), finalOutcome.code);
  assert.equal(container.querySelector('[data-role="copy-code"]').textContent, 'Kopeeritud!');

  /* Uuesti mängimine (reset) */
  app.reset({ seed: 9001, aimX: 0.5 });
  assert.equal(app.getState().ballsRemaining, 3);
  assert.equal(app.getState().score, 0);
  assert.equal(app.getState().completed, false);
  assert.equal(container.querySelector('[data-role="result"]').hidden, true);
  assert.equal(container.querySelector('[data-role="drop-button"]').disabled, false);

  app.destroy();
});

test('KuulGame animeerib requestAnimationFrame režiimis ja toetab forceWin() kutset', () => {
  const env = createMockEnvironment({ withRaf: true });
  const container = env.doc.createElement('div');
  env.doc.body.appendChild(container);

  let completedResult = null;
  const app = KuulGame.mount(container, {
    seed: 5150,
    onComplete: (res) => {
      completedResult = res;
    }
  });

  const rec = app.drop(0.35);
  assert.ok(rec);
  assert.equal(app.getState().animating, true);
  assert.ok(env.pendingRafCount() > 0);

  /* Kerime ajas edasi kuni kuuli maandumiseni */
  env.stepRaf(0);
  env.stepRaf(7000);
  assert.equal(app.getState().animating, false);
  assert.equal(completedResult, null);

  /* forceWin lõpetab mängu kohe peaauhinnaga */
  const forced = app.forceWin();
  assert.equal(forced.code, 'PEAAUHIND');
  assert.equal(forced.score, 9);
  assert.ok(completedResult);
  assert.equal(completedResult.code, 'PEAAUHIND');
  assert.equal(container.querySelector('[data-role="result"]').hidden, false);

  app.destroy();
});

/* -------------------------------------------------------------------------
 * 3. kuul-game.css terviklikkuse kontroll
 * ------------------------------------------------------------------------- */
test('kuul-game.css sisaldab kõiki põhikomponentide stiile ja on süntaktiliselt tasakaalus', () => {
  const cssPath = fileURLToPath(new URL('./kuul-game.css', import.meta.url));
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.ok(css.length > 1000);

  let depth = 0;
  for (const ch of css) {
    if (ch === '{') depth += 1;
    else if (ch === '}') depth -= 1;
    assert.ok(depth >= 0, 'CSS sulgude sügavus ei tohi muutuda negatiivseks');
  }
  assert.equal(depth, 0, 'CSS loogelised sulud peavad olema tasakaalus');

  const requiredSelectors = [
    '.kuul-game',
    '.kuul-game__header',
    '.kuul-game__hud',
    '.kuul-game__board-wrap',
    '.kuul-game__canvas',
    '.kuul-game__controls',
    '.kuul-game__aim-input',
    '.kuul-game__drop-btn',
    '.kuul-game__prizes',
    '.kuul-game__result',
    '.kuul-game__code',
    '.kuul-game__copy-btn',
    '.kuul-game__replay-btn',
    'prefers-reduced-motion'
  ];

  for (const sel of requiredSelectors) {
    assert.ok(css.includes(sel), `kuul-game.css peab sisaldama selektorit või reeglit: ${sel}`);
  }
});
