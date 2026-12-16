#!/usr/bin/env node
/**
 * Võrdleb kahe kausta modules/game/game.js käitumist ilma npm pakettideta.
 * Kasutus: node tools/vordle.mjs <vana kaust> <uus kaust>
 */
import { readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import vm from 'node:vm';

const args = process.argv.slice(2);
if (args.length < 2) {
  console.error('Kasutus: node tools/vordle.mjs <vana kaust> <uus kaust>');
  process.exit(2);
}

const oldDir = resolve(args[0]);
const newDir = resolve(args[1]);

const TARGET_GAMES = [
  'match', 'bubble', 'block', 'word', 'tower', 'merge', 'parceltetris',
  'drinksort', 'drinkbar', 'lockmaze', 'connect', 'solitaire', 'bookquote',
  'sudoku', 'memory', 'checkers', 'twin'
];

const EXTRA_GAMES = ['quiz', 'wheel', 'timing', 'pump', 'catch', 'scratch', 'book-3d'];
const ALL_GAMES = [...TARGET_GAMES, ...EXTRA_GAMES];

const MODULE_NAMES = [
  'CatchGame', 'ScratchCardGame', 'TwinGame', 'CheckersGame', 'MemoryGame',
  'SudokuGame', 'LockMazeGame', 'SortGame', 'ConnectGame', 'DrinkBarGame',
  'Solitaire', 'SolitaireGame', 'BookQuoteGame', 'MergeGame', 'TowerGame',
  'WordGame', 'BlockGame', 'BubbleGame', 'MatchGame', 'ParcelTetris', 'Book3DGame'
];

// Lihtne võlts-DOM Node vm jaoks (toetab innerHTML, classList, atribuute, querySelector-it ja sündmusi)
function createFakeDom() {
  class FakeClassList {
    constructor(el) {
      this._el = el;
    }
    _list() {
      const cls = this._el._attrs.class || '';
      return cls.trim() ? cls.trim().split(/\s+/) : [];
    }
    _save(arr) {
      this._el._attrs.class = arr.join(' ');
    }
    add(...names) {
      const set = new Set(this._list());
      for (const n of names) if (n) set.add(n);
      this._save([...set]);
    }
    remove(...names) {
      const rm = new Set(names);
      this._save(this._list().filter((n) => !rm.has(n)));
    }
    toggle(name, force) {
      const has = this.contains(name);
      const next = force === undefined ? !has : Boolean(force);
      if (next) this.add(name); else this.remove(name);
      return next;
    }
    contains(name) {
      return this._list().includes(name);
    }
  }

  class FakeElement {
    constructor(tagName) {
      this.tagName = String(tagName || 'DIV').toUpperCase();
      this.nodeType = 1;
      this._attrs = Object.create(null);
      this._children = [];
      this._rawHtml = '';
      this._text = '';
      this._listeners = Object.create(null);
      this.style = Object.create(null);
      this.parentNode = null;
      this.hidden = false;
      this.disabled = false;
      this.value = '';
      this.checked = false;
      this.classList = new FakeClassList(this);
    }
    get className() { return this._attrs.class || ''; }
    set className(v) { this._attrs.class = String(v || ''); }
    get textContent() { return this._text; }
    set textContent(v) {
      this._text = String(v == null ? '' : v);
      this._rawHtml = this._text;
      this._children = [];
    }
    get innerHTML() {
      if (this._children.length > 0) {
        return this._children.map((c) => c.outerHTML).join('');
      }
      return this._rawHtml;
    }
    set innerHTML(html) {
      this._rawHtml = String(html == null ? '' : html);
      this._children = [];
      this._text = '';
      parseInto(this, this._rawHtml);
    }
    get outerHTML() {
      const tag = this.tagName.toLowerCase();
      const attrParts = [];
      for (const k of Object.keys(this._attrs)) {
        attrParts.push(`${k}="${this._attrs[k]}"`);
      }
      const attrStr = attrParts.length ? ' ' + attrParts.join(' ') : '';
      return `<${tag}${attrStr}>${this.innerHTML}</${tag}>`;
    }
    setAttribute(k, v) { this._attrs[k] = String(v); }
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; }
    removeAttribute(k) { delete this._attrs[k]; }
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k); }
    appendChild(child) {
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      this._children.push(child);
      return child;
    }
    removeChild(child) {
      const idx = this._children.indexOf(child);
      if (idx >= 0) {
        this._children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    }
    remove() {
      if (this.parentNode) this.parentNode.removeChild(this);
    }
    addEventListener(type, fn) {
      if (!this._listeners[type]) this._listeners[type] = [];
      this._listeners[type].push(fn);
    }
    removeEventListener(type, fn) {
      if (!this._listeners[type]) return;
      this._listeners[type] = this._listeners[type].filter((f) => f !== fn);
    }
    dispatchEvent(ev) {
      const list = this._listeners[ev.type] || [];
      for (const fn of list) fn.call(this, ev);
      return true;
    }
    matches(sel) {
      if (sel.startsWith('[') && sel.endsWith(']')) {
        const inner = sel.slice(1, -1);
        const eq = inner.indexOf('=');
        if (eq === -1) return this.hasAttribute(inner);
        const k = inner.slice(0, eq);
        const v = inner.slice(eq + 1).replace(/^['"]|['"]$/g, '');
        return this.getAttribute(k) === v;
      }
      if (sel.startsWith('.')) {
        return this.classList.contains(sel.slice(1));
      }
      return this.tagName.toLowerCase() === sel.toLowerCase();
    }
    querySelectorAll(sel) {
      const out = [];
      const walk = (node) => {
        for (const c of node._children) {
          if (c.matches(sel)) out.push(c);
          walk(c);
        }
      };
      walk(this);
      return out;
    }
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    }
  }

  // Minimaalne HTML-parser, et querySelector('[data-...]') ja className töötaksid
  function parseInto(parent, html) {
    const stack = [parent];
    const voidTags = new Set(['input', 'br', 'hr', 'img', 'path', 'circle', 'line', 'stop', 'meta', 'link']);
    const re = /<(\/?)([a-zA-Z0-9-]+)([^>]*?)(\/?)>/g;
    let m;
    while ((m = re.exec(html)) !== null) {
      const isClose = m[1] === '/';
      const tag = m[2].toLowerCase();
      const attrRaw = m[3] || '';
      const selfClose = m[4] === '/' || voidTags.has(tag);

      if (isClose) {
        for (let i = stack.length - 1; i >= 1; i -= 1) {
          if (stack[i].tagName.toLowerCase() === tag) {
            stack.length = i;
            break;
          }
        }
        continue;
      }

      const el = new FakeElement(tag);
      const attrRe = /([a-zA-Z0-9_-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
      let am;
      while ((am = attrRe.exec(attrRaw)) !== null) {
        const k = am[1];
        const v = am[2] !== undefined ? am[2] : (am[3] !== undefined ? am[3] : (am[4] !== undefined ? am[4] : ''));
        el._attrs[k] = v;
        if (k === 'value') el.value = v;
        if (k === 'checked') el.checked = true;
        if (k === 'hidden') el.hidden = true;
        if (k === 'disabled') el.disabled = true;
      }
      const cur = stack[stack.length - 1];
      cur._children.push(el);
      el.parentNode = cur;
      if (!selfClose) {
        stack.push(el);
      }
    }
    // Säilita ka algne HTML täpseks võrdluseks
    parent._rawHtml = html;
  }

  // Lisa outerHTML/innerHTML täpsus: kui lapsi ei muudetud, kasuta _rawHtml-i;
  // kui laps lisati või muudeti, kombineeri.
  const origInnerGet = Object.getOwnPropertyDescriptor(FakeElement.prototype, 'innerHTML').get;
  Object.defineProperty(FakeElement.prototype, 'innerHTML', {
    get() {
      if (this._rawHtml && this._children.length === 0) return this._rawHtml;
      if (this._rawHtml && !this._dirtyChildren) return this._rawHtml;
      return origInnerGet.call(this);
    },
    set(v) {
      this._dirtyChildren = false;
      this._rawHtml = String(v == null ? '' : v);
      this._children = [];
      this._text = '';
      parseInto(this, this._rawHtml);
    }
  });
  const origAppend = FakeElement.prototype.appendChild;
  FakeElement.prototype.appendChild = function (c) {
    this._dirtyChildren = true;
    return origAppend.call(this, c);
  };
  const origRemoveChild = FakeElement.prototype.removeChild;
  FakeElement.prototype.removeChild = function (c) {
    this._dirtyChildren = true;
    return origRemoveChild.call(this, c);
  };
  const origClassSet = Object.getOwnPropertyDescriptor(FakeElement.prototype, 'className').set;
  Object.defineProperty(FakeElement.prototype, 'className', {
    get() { return this._attrs.class || ''; },
    set(v) {
      if (this.parentNode) this.parentNode._dirtyChildren = true;
      origClassSet.call(this, v);
    }
  });
  const origTextSet = Object.getOwnPropertyDescriptor(FakeElement.prototype, 'textContent').set;
  Object.defineProperty(FakeElement.prototype, 'textContent', {
    get() { return this._text; },
    set(v) {
      if (this.parentNode) this.parentNode._dirtyChildren = true;
      this._dirtyChildren = false;
      origTextSet.call(this, v);
    }
  });

  const document = {
    createElement: (tag) => new FakeElement(tag),
    querySelector: () => null
  };

  return { FakeElement, document };
}

function createStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(String(k), String(v)); },
    removeItem: (k) => { map.delete(String(k)); },
    clear: () => { map.clear(); }
  };
}

function serializeOptions(obj) {
  if (obj == null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(serializeOptions);
  const out = {};
  for (const k of Object.keys(obj).sort()) {
    const v = obj[k];
    if (typeof v === 'function') out[k] = '[Function]';
    else if (v && typeof v === 'object') out[k] = serializeOptions(v);
    else out[k] = v;
  }
  return out;
}

function loadEnv(folder) {
  const { FakeElement, document } = createFakeDom();
  let randSeed = 123456789;
  const fixedNow = 1760000000000;
  const FixedDate = class extends Date {
    constructor(...a) {
      super(...(a.length ? a : [fixedNow]));
    }
    static now() { return fixedNow; }
  };

  const sandbox = {
    Math: Object.create(Math),
    Date: FixedDate,
    performance: { now: () => 1000 },
    console: { log: () => {}, warn: () => {}, error: (...a) => { sandbox._errors.push(a.join(' ')); } },
    setTimeout: () => 1,
    clearTimeout: () => {},
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    CustomEvent: function CustomEvent(type, init) {
      this.type = type;
      this.detail = init && init.detail;
    },
    Element: FakeElement,
    document,
    localStorage: createStorage(),
    sessionStorage: createStorage(),
    matchMedia: () => ({ matches: false }),
    addEventListener: () => {},
    removeEventListener: () => {},
    _errors: []
  };
  sandbox.Math.random = () => {
    randSeed = (randSeed + 0x6D2B79F5) >>> 0;
    let t = Math.imul(randSeed ^ (randSeed >>> 15), 1 | randSeed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;

  vm.createContext(sandbox);
  vm.runInContext(readFileSync(join(folder, 'modules/core/core.js'), 'utf8'), sandbox, { filename: 'core.js' });
  vm.runInContext(readFileSync(join(folder, 'modules/game/game.js'), 'utf8'), sandbox, { filename: 'game.js' });

  const mountedCalls = [];
  for (const name of MODULE_NAMES) {
    sandbox.AdModules[name] = {
      mount(slot, opts) {
        const rec = {
          moduleName: name,
          opts: opts,
          serializedOpts: serializeOptions(opts),
          destroyed: false
        };
        mountedCalls.push(rec);
        slot.innerHTML = `<div class="mock-sub" data-mock="${name}"></div>`;
        return {
          destroy() { rec.destroyed = true; },
          forceWin() { rec.forcedWin = true; }
        };
      }
    };
  }

  return { sandbox, FakeElement, mountedCalls };
}

function sampleResultFor(gameType) {
  return {
    module: gameType,
    score: 1234,
    moves: 12,
    lines: 4,
    floors: 9,
    matches: 6,
    ordersServed: 5,
    roundsCompleted: 5,
    totalRounds: 5,
    captures: 4,
    kings: 1,
    winner: 'coffee',
    matchedPairs: 4,
    pairCount: 4,
    accuracyPct: 88,
    maxMultiplier: 3,
    bestStreak: 4,
    avgReactionMs: 320,
    tierTitle: 'Tipp',
    foundCount: 3,
    totalSymbols: 3,
    prize: gameType === 'scratch' ? 'Auhind' : undefined,
    label: gameType === 'scratch' ? '-15%' : undefined,
    code: gameType === 'scratch' ? 'VIP15' : undefined,
    rewardCode: 'KOOD15'
  };
}

function snapshotGame(folder, gameType, variant = 'squeeze') {
  const { sandbox, FakeElement, mountedCalls } = loadEnv(folder);
  const container = new FakeElement('div');
  const stageEl = new FakeElement('div');
  const events = [];

  const optionKeyMap = {
    parceltetris: 'parcelTetrisOptions',
    'book-3d': 'book3dOptions'
  };
  const optKey = optionKeyMap[gameType] || (gameType + 'Options');

  const mountOpts = {
    gameType,
    variant,
    stageElement: stageEl,
    devTools: true,
    [optKey]: { customFlag: 'test-' + gameType, seed: 77 },
    onScoreChange: (d) => events.push({ type: 'scorechange', detail: d }),
    onStateChange: (d) => events.push({ type: 'statechange', detail: d }),
    onSubmit: (d) => events.push({ type: 'submit', detail: d }),
    onComplete: (d) => events.push({ type: 'complete', detail: d })
  };

  const inst = sandbox.AdModules.Game.mount(container, mountOpts);
  const playHtml = container.innerHTML;
  const hostVariant = stageEl.getAttribute('data-ad-game-variant');
  const lastMount = mountedCalls[mountedCalls.length - 1] || null;
  const subOpts = lastMount ? lastMount.serializedOpts : null;
  const subModuleName = lastMount ? lastMount.moduleName : null;

  // Simuleeri mängu aega (onScoreChange + onComplete)
  let afterProgressHtml = playHtml;
  if (lastMount && lastMount.opts) {
    if (typeof lastMount.opts.onScoreChange === 'function') {
      lastMount.opts.onScoreChange({
        score: 420,
        delta: 120,
        streak: 3,
        multiplier: 2,
        reactionMs: 280,
        captures: 2,
        kings: 1,
        matchedPairs: 2
      });
    }
    if (typeof lastMount.opts.onComplete === 'function') {
      lastMount.opts.onComplete(sampleResultFor(gameType));
    }
    afterProgressHtml = container.innerHTML;
  }

  // Liigu kontaktivaatesse (onContinue või setStep('capture'))
  if (lastMount && lastMount.opts && typeof lastMount.opts.onContinue === 'function') {
    lastMount.opts.onContinue(sampleResultFor(gameType));
  } else {
    inst.setStep('capture');
  }
  const destroyedOnCapture = lastMount ? lastMount.destroyed : null;
  const captureHtml = container.innerHTML;

  // Simuleeri vormi saatmist -> done vaade
  const form = container.querySelector('[data-gm-form]');
  if (form) {
    form.name = { value: 'Mari Maasikas' };
    form.email = { value: 'mari@naide.ee' };
    form.website = { value: '' };
    form.consent = { checked: true };
    form.marketingConsent = { checked: false };
    form.dispatchEvent({ type: 'submit', preventDefault: () => {} });
  } else {
    inst.setStep('done');
  }
  const doneHtml = container.innerHTML;
  const leaderboard = inst.getLeaderboard(gameType);
  inst.destroy();

  return {
    errors: sandbox._errors,
    hostVariant,
    subModuleName,
    subOpts,
    destroyedOnCapture,
    playHtml,
    afterProgressHtml,
    captureHtml,
    doneHtml,
    leaderboard,
    events
  };
}

function firstDiff(a, b) {
  const sa = String(a);
  const sb = String(b);
  const len = Math.min(sa.length, sb.length);
  for (let i = 0; i < len; i += 1) {
    if (sa[i] !== sb[i]) {
      return {
        index: i,
        oldSnippet: sa.slice(Math.max(0, i - 30), i + 60),
        newSnippet: sb.slice(Math.max(0, i - 30), i + 60)
      };
    }
  }
  if (sa.length !== sb.length) {
    return {
      index: len,
      oldSnippet: sa.slice(Math.max(0, len - 30), len + 60),
      newSnippet: sb.slice(Math.max(0, len - 30), len + 60)
    };
  }
  return null;
}

let checked = 0;
for (const gameType of ALL_GAMES) {
  const variants = gameType === 'checkers' ? ['squeeze', 'overlay16x9'] : ['squeeze'];
  for (const variant of variants) {
    const oldSnap = snapshotGame(oldDir, gameType, variant);
    const newSnap = snapshotGame(newDir, gameType, variant);
    checked += 1;

    const checks = [
      ['errors', JSON.stringify(oldSnap.errors), JSON.stringify(newSnap.errors)],
      ['hostVariant', oldSnap.hostVariant, newSnap.hostVariant],
      ['subModuleName', oldSnap.subModuleName, newSnap.subModuleName],
      ['subOpts', JSON.stringify(oldSnap.subOpts), JSON.stringify(newSnap.subOpts)],
      ['destroyedOnCapture', String(oldSnap.destroyedOnCapture), String(newSnap.destroyedOnCapture)],
      ['playHtml', oldSnap.playHtml, newSnap.playHtml],
      ['afterProgressHtml', oldSnap.afterProgressHtml, newSnap.afterProgressHtml],
      ['captureHtml', oldSnap.captureHtml, newSnap.captureHtml],
      ['doneHtml', oldSnap.doneHtml, newSnap.doneHtml],
      ['leaderboard', JSON.stringify(oldSnap.leaderboard), JSON.stringify(newSnap.leaderboard)],
      ['events', JSON.stringify(oldSnap.events), JSON.stringify(newSnap.events)]
    ];

    for (const [view, a, b] of checks) {
      if (a !== b) {
        const diff = firstDiff(a, b);
        console.error(`ERINEVUS: mäng="${gameType}" (${variant}), vaade="${view}", indeks=${diff.index}`);
        console.error('  VANA:', diff.oldSnippet);
        console.error('  UUS :', diff.newSnippet);
        process.exit(1);
      }
    }
  }
}

console.log(`Võrdlus korras: ${checked} vaatekomplekti (${ALL_GAMES.length} mängu) ühtivad täielikult.`);
