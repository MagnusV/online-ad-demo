import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const dir = dirname(fileURLToPath(import.meta.url));
const rootDir = join(dir, '..', '..');

function createTestEnv(initialHref = 'https://naide.ee/mangud/taida-ruudustik.html?b=Kohvik&v=0B6E4F-FFC93C&ainult=mang') {
  class FakeClassList {
    constructor(el) { this._el = el; }
    _list() {
      const c = this._el._attrs.class || '';
      return c.trim() ? c.trim().split(/\s+/) : [];
    }
    _save(a) { this._el._attrs.class = a.join(' '); }
    add(...ns) { const s = new Set(this._list()); for (const n of ns) if (n) s.add(n); this._save([...s]); }
    remove(...ns) { const r = new Set(ns); this._save(this._list().filter((x) => !r.has(x))); }
    toggle(n, force) {
      const has = this.contains(n);
      const next = force === undefined ? !has : Boolean(force);
      if (next) this.add(n); else this.remove(n);
      return next;
    }
    contains(n) { return this._list().includes(n); }
  }

  function make2dCtx() {
    const grad = { addColorStop() {} };
    return new Proxy({
      canvas: null,
      getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
      measureText: (t) => ({ width: String(t || '').length * 8 }),
      createLinearGradient: () => grad,
      createRadialGradient: () => grad,
      getImageData: () => ({ data: new Uint8ClampedArray(4) })
    }, {
      get(target, prop) {
        if (prop in target) return target[prop];
        return () => {};
      },
      set(target, prop, val) {
        target[prop] = val;
        return true;
      }
    });
  }

  class FakeElement {
    constructor(tag) {
      this.tagName = String(tag || 'DIV').toUpperCase();
      this.nodeType = 1;
      this._attrs = Object.create(null);
      this._children = [];
      this._text = '';
      this._listeners = Object.create(null);
      this.style = { setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; } };
      this.dataset = new Proxy(Object.create(null), {
        get: (_, prop) => {
          const attr = 'data-' + String(prop).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
          return this._attrs[attr];
        },
        set: (_, prop, val) => {
          const attr = 'data-' + String(prop).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
          this._attrs[attr] = String(val);
          return true;
        }
      });
      this.parentNode = null;
      this.hidden = false;
      this.disabled = false;
      this.readOnly = false;
      this.value = '';
      this.width = 320;
      this.height = 420;
      this.offsetLeft = 0;
      this.offsetTop = 0;
      this.classList = new FakeClassList(this);
    }
    get className() { return this._attrs.class || ''; }
    set className(v) { this._attrs.class = String(v || ''); }
    get firstElementChild() { return this._children[0] || null; }
    get textContent() {
      if (this._children.length) return this._children.map((c) => c.textContent).join('');
      return this._text;
    }
    set textContent(v) {
      this._text = String(v == null ? '' : v);
      this._children = [];
    }
    get innerHTML() {
      if (!this._children.length) return this._text;
      return this._children.map((c) => c.outerHTML).join('');
    }
    set innerHTML(html) {
      this._children = [];
      this._text = '';
      parseHtml(this, String(html == null ? '' : html));
    }
    get outerHTML() {
      const t = this.tagName.toLowerCase();
      const attrs = Object.keys(this._attrs).map((k) => `${k}="${this._attrs[k]}"`).join(' ');
      return `<${t}${attrs ? ' ' + attrs : ''}>${this.innerHTML}</${t}>`;
    }
    setAttribute(k, v) {
      this._attrs[k] = String(v);
      if (k === 'hidden') this.hidden = true;
      if (k === 'disabled') this.disabled = true;
      if (k === 'value') this.value = String(v);
    }
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; }
    removeAttribute(k) {
      delete this._attrs[k];
      if (k === 'hidden') this.hidden = false;
      if (k === 'disabled') this.disabled = false;
    }
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k); }
    appendChild(c) {
      if (c.parentNode) c.parentNode.removeChild(c);
      c.parentNode = this;
      this._children.push(c);
      return c;
    }
    removeChild(c) {
      const i = this._children.indexOf(c);
      if (i >= 0) { this._children.splice(i, 1); c.parentNode = null; }
      return c;
    }
    focus() {}
    select() { this._selected = true; }
    getContext() { return make2dCtx(); }
    getBoundingClientRect() { return { left: 0, top: 0, right: 360, bottom: 460, width: 360, height: 460 }; }
    addEventListener(type, fn) {
      if (!this._listeners[type]) this._listeners[type] = [];
      this._listeners[type].push(fn);
    }
    removeEventListener(type, fn) {
      if (!this._listeners[type]) return;
      this._listeners[type] = this._listeners[type].filter((f) => f !== fn);
    }
    dispatchEvent(ev) {
      let cur = this;
      if (!ev.target) ev.target = this;
      while (cur) {
        const list = (cur._listeners && cur._listeners[ev.type]) || [];
        for (const fn of list.slice()) fn.call(cur, ev);
        if (!ev.bubbles) break;
        cur = cur.parentNode;
      }
      return true;
    }
    click() {
      this.dispatchEvent({ type: 'click', target: this, bubbles: true, preventDefault() {} });
    }
    matches(sel) {
      const parts = sel.trim().split(/(?=\[|\.)/);
      for (const part of parts) {
        if (!part) continue;
        if (part.startsWith('[') && part.endsWith(']')) {
          const inner = part.slice(1, -1);
          const eq = inner.indexOf('=');
          if (eq === -1) {
            if (!this.hasAttribute(inner)) return false;
          } else {
            const k = inner.slice(0, eq);
            const v = inner.slice(eq + 1).replace(/^['"]|['"]$/g, '');
            if (this.getAttribute(k) !== v) return false;
          }
        } else if (part.startsWith('.')) {
          if (!this.classList.contains(part.slice(1))) return false;
        } else if (this.tagName.toLowerCase() !== part.toLowerCase()) {
          return false;
        }
      }
      return true;
    }
    closest(sel) {
      let cur = this;
      while (cur && typeof cur.matches === 'function') {
        if (cur.matches(sel)) return cur;
        cur = cur.parentNode;
      }
      return null;
    }
    querySelectorAll(sel) {
      const groups = sel.split(',').map((s) => s.trim()).filter(Boolean);
      const out = [];
      const matchesChain = (node, chain) => {
        if (!node.matches(chain[chain.length - 1])) return false;
        let cur = node.parentNode;
        for (let i = chain.length - 2; i >= 0; i -= 1) {
          while (cur && typeof cur.matches === 'function' && !cur.matches(chain[i])) cur = cur.parentNode;
          if (!cur || typeof cur.matches !== 'function') return false;
          cur = cur.parentNode;
        }
        return true;
      };
      const parsed = groups.map((g) => g.split(/\s+/).filter(Boolean));
      const walk = (n) => {
        for (const c of n._children) {
          if (c.tagName !== '#TEXT' && parsed.some((ch) => matchesChain(c, ch))) out.push(c);
          walk(c);
        }
      };
      walk(this);
      return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  }

  function parseHtml(parent, html) {
    const voidTags = new Set(['input', 'br', 'hr', 'img', 'path', 'circle', 'line', 'stop', 'meta', 'link']);
    const stack = [parent];
    const tokenRe = /<(\/?)([a-zA-Z0-9-]+)([^>]*?)(\/?)>|([^<]+)/g;
    let m;
    while ((m = tokenRe.exec(html)) !== null) {
      if (m[5] !== undefined) {
        const cur = stack[stack.length - 1];
        if (cur._children.length === 0) cur._text += m[5];
        else {
          const tn = new FakeElement('#text');
          tn._text = m[5];
          cur._children.push(tn);
          tn.parentNode = cur;
        }
        continue;
      }
      const isClose = m[1] === '/';
      const tag = m[2].toLowerCase();
      const attrRaw = m[3] || '';
      const selfClose = m[4] === '/' || voidTags.has(tag);
      if (isClose) {
        for (let i = stack.length - 1; i >= 1; i -= 1) {
          if (stack[i].tagName.toLowerCase() === tag) { stack.length = i; break; }
        }
        continue;
      }
      const el = new FakeElement(tag);
      const attrRe = /([a-zA-Z0-9_:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
      let am;
      while ((am = attrRe.exec(attrRaw)) !== null) {
        const k = am[1];
        const v = am[2] ?? am[3] ?? am[4] ?? '';
        el.setAttribute(k, v);
      }
      const cur = stack[stack.length - 1];
      cur._children.push(el);
      el.parentNode = cur;
      if (!selfClose) stack.push(el);
    }
  }

  const storageMap = new Map();
  const localStorage = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => { storageMap.set(String(k), String(v)); },
    removeItem: (k) => { storageMap.delete(String(k)); },
    clear: () => { storageMap.clear(); }
  };

  const body = new FakeElement('body');
  const document = {
    body,
    hidden: false,
    createElement: (tag) => new FakeElement(tag),
    querySelector: (s) => body.querySelector(s),
    querySelectorAll: (s) => body.querySelectorAll(s),
    addEventListener() {},
    removeEventListener() {}
  };

  let locationObj = new URL(initialHref);
  const locationProxy = {
    get href() { return locationObj.href; },
    set href(v) { locationObj = new URL(v, locationObj.href); },
    get search() { return locationObj.search; },
    get pathname() { return locationObj.pathname; },
    get hash() { return locationObj.hash; }
  };

  class FakeImage {
    set src(v) {
      this._src = v;
      if (typeof this.onload === 'function') this.onload();
    }
    get src() { return this._src; }
  }

  const sandbox = {
    Date, Math, Array, Object, Number, String, Boolean, RegExp, Set, Map, Promise, Error, TypeError,
    Uint32Array, Uint8ClampedArray, URL, URLSearchParams,
    console,
    performance: { now: () => Date.now() },
    setTimeout, clearTimeout,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    CustomEvent: function CustomEvent(type, init) {
      this.type = type;
      this.detail = init && init.detail;
      this.bubbles = Boolean(init && init.bubbles);
    },
    Element: FakeElement,
    Image: FakeImage,
    document,
    localStorage,
    sessionStorage: localStorage,
    location: locationProxy,
    navigator: { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
    matchMedia: (q) => ({ matches: /prefers-reduced-motion/.test(String(q || '')) }),
    addEventListener() {},
    removeEventListener() {},
    devicePixelRatio: 1
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;
  vm.createContext(sandbox);

  const scripts = [
    'modules/core/core.js',
    'modules/challenge/challenge.js',
    'modules/block-game/block-engine.js',
    'modules/block-game/block-game.js',
    'modules/bubble-game/bubble-engine.js',
    'modules/bubble-game/jaatis-theme.js',
    'modules/bubble-game/bubble-game.js',
    'modules/match-game/match-engine.js',
    'modules/match-game/kommi-theme.js',
    'modules/match-game/match-game.js',
    'modules/game/game.js'
  ];
  for (const rel of scripts) {
    vm.runInContext(readFileSync(join(rootDir, rel), 'utf8'), sandbox, { filename: rel });
  }

  return {
    sandbox,
    AdModules: sandbox.AdModules,
    document,
    localStorage,
    FakeElement,
    setHref(url) { locationProxy.href = url; }
  };
}

let passed = 0;
const asyncQueue = [];
function test(name, fn) {
  asyncQueue.push({ name, fn });
}

console.log('Väljakutse (modules/challenge) testid:');

test('createSeed tagastab positiivse 32-bitise täisarvu', () => {
  const { AdModules } = createTestEnv();
  const { Challenge } = AdModules;
  for (let i = 0; i < 50; i += 1) {
    const s = Challenge.createSeed();
    assert.equal(typeof s, 'number');
    assert.ok(Number.isInteger(s) && s >= 1 && s <= 0xffffffff, 'vigane seeme: ' + s);
  }
});

test('encode ja decode töötavad edasi-tagasi täisarvuliste ja sõneliste seemnetega', () => {
  const { AdModules } = createTestEnv();
  const { Challenge } = AdModules;

  const cases = [
    { seed: 1, score: 0 },
    { seed: 42, score: 1 },
    { seed: 987654321, score: 820 },
    { seed: 0xffffffff, score: 24500 },
    { seed: Challenge.createSeed(), score: 515 },
    { seed: 'kampaania_2026', score: 1340 }
  ];

  for (const c of cases) {
    const link = Challenge.encode({
      seed: c.seed,
      score: c.score,
      url: 'https://naide.ee/mangud/taida-ruudustik.html?ainult=mang'
    });
    assert.ok(link.includes('vs='), 'vs parameeter puudub: ' + link);
    const parsed = new URL(link);
    const vs = parsed.searchParams.get('vs');
    assert.equal(vs.split('.').length, 3, 'vs peab koosnema 3 osast: ' + vs);

    const outFromUrl = Challenge.decode(link);
    assert.deepEqual({ ...outFromUrl }, c);

    const outFromToken = Challenge.decode(vs);
    assert.deepEqual({ ...outFromToken }, c);
  }
});

test('brändi ja vaate parameetrid säilivad ning isikuandmeid linki ei jää', () => {
  const { AdModules } = createTestEnv();
  const { Challenge } = AdModules;

  const startUrl = 'https://naide.ee/mangud/jaatisevitriin.html?b=Kohvik%20Kaja&v=0B6E4F-FFC93C&ainult=mang&vs=vana.1.0000000&name=Mari&email=mari%40naide.ee#l=data:image/webp;base64,AAAA';
  const encoded = Challenge.encode({ seed: 777111, score: 820, url: startUrl });
  const u = new URL(encoded);

  assert.equal(u.searchParams.get('b'), 'Kohvik Kaja');
  assert.equal(u.searchParams.get('v'), '0B6E4F-FFC93C');
  assert.equal(u.searchParams.get('ainult'), 'mang');
  assert.equal(u.hash, '#l=data:image/webp;base64,AAAA');
  assert.equal(u.searchParams.get('name'), null);
  assert.equal(u.searchParams.get('email'), null);
  assert.equal(u.searchParams.getAll('vs').length, 1);
  assert.deepEqual({ ...Challenge.decode(encoded) }, { seed: 777111, score: 820 });
});

test('vigased lingid tagastavad null ja avavad tavalise mängu ilma veateateta', () => {
  const env = createTestEnv();
  const { Challenge, BlockGame, BubbleGame, MatchGame } = env.AdModules;

  const valid = Challenge.encode({
    seed: 123456,
    score: 820,
    url: 'https://naide.ee/mangud/taida-ruudustik.html?ainult=mang'
  });
  const token = new URL(valid).searchParams.get('vs');
  const [seedPart, scorePart, sigPart] = token.split('.');
  const flippedSig = (sigPart[0] === 'a' ? 'b' : 'a') + sigPart.slice(1);

  const invalidInputs = [
    null,
    undefined,
    '',
    12345,
    {},
    'https://naide.ee/mangud/taida-ruudustik.html?ainult=mang',
    'https://naide.ee/mangud/taida-ruudustik.html?vs=',
    `https://naide.ee/mangud/taida-ruudustik.html?vs=${seedPart}.${scorePart}`,
    `https://naide.ee/mangud/taida-ruudustik.html?vs=${seedPart}.${scorePart}.${sigPart}.extra`,
    `https://naide.ee/mangud/taida-ruudustik.html?vs=${seedPart}.821.${sigPart}`,
    `https://naide.ee/mangud/taida-ruudustik.html?vs=123457.${scorePart}.${sigPart}`,
    `https://naide.ee/mangud/taida-ruudustik.html?vs=${seedPart}.${scorePart}.${flippedSig}`,
    `https://naide.ee/mangud/taida-ruudustik.html?vs=0.${scorePart}.${sigPart}`,
    `https://naide.ee/mangud/taida-ruudustik.html?vs=-5.${scorePart}.${sigPart}`,
    `https://naide.ee/mangud/taida-ruudustik.html?vs=${seedPart}.-10.${sigPart}`,
    `https://naide.ee/mangud/taida-ruudustik.html?vs=${seedPart}.0820.${sigPart}`,
    `https://naide.ee/mangud/taida-ruudustik.html?vs=99999999999.${scorePart}.${sigPart}`,
    `https://naide.ee/mangud/taida-ruudustik.html?vs=${token}&vs=${token}`,
    '?vs=%E0%A4%A'
  ];

  for (const bad of invalidInputs) {
    assert.equal(Challenge.decode(bad), null, 'pidi olema null: ' + String(bad));
  }

  // Vigane ?vs= avab kõigis kolmes mängus tavalise mängu ilma väljakutse tekstita ja ilma veata
  env.setHref(`https://naide.ee/mangud/taida-ruudustik.html?ainult=mang&vs=${seedPart}.9999.${sigPart}`);
  for (const Mod of [BlockGame, BubbleGame, MatchGame]) {
    const host = env.document.createElement('div');
    env.document.body.appendChild(host);
    const inst = Mod.mount(host, {});
    const statusEl = host.querySelector('[data-challenge-status]');
    assert.equal(statusEl.hidden, true);
    assert.equal(statusEl.textContent, '');
    assert.equal(typeof inst.getState().seed, 'number');
    inst.destroy();
  }
});

test('sama seeme annab kõigis kolmes mängus sama algseisu ja sama käigujadaga samad järgmised tükid', () => {
  const env = createTestEnv();
  const { BlockEngine, BlockGame, BubbleGame, MatchEngine, MatchGame } = env.AdModules;
  const seed = 20261216;

  // 1. Täida ruudustik
  function playBlock(s) {
    const host = env.document.createElement('div');
    env.document.body.appendChild(host);
    const g = BlockGame.mount(host, { seed: s });
    const trace = [];
    for (let step = 0; step < 9; step += 1) {
      let placed = false;
      for (let slot = 0; slot < 3 && !placed; slot += 1) {
        for (let r = 0; r < 8 && !placed; r += 1) {
          for (let c = 0; c < 8 && !placed; c += 1) {
            const res = g.place(slot, r, c);
            if (res && res.ok) {
              trace.push(`${slot}:${res.piece.id}@${r},${c}:${res.score}:${res.refilled}`);
              placed = true;
            }
          }
        }
      }
      if (!placed) break;
    }
    const st = g.getState();
    g.destroy();
    return { seed: st.seed, score: st.score, moves: st.moves, trace };
  }
  const bl1 = playBlock(seed);
  const bl2 = playBlock(seed);
  assert.deepEqual(bl1, bl2);
  assert.equal(bl1.seed, seed);
  assert.ok(bl1.moves >= 6);
  assert.deepEqual(
    BlockEngine.createGame(seed).tray.map((p) => p.id),
    BlockEngine.createGame(seed).tray.map((p) => p.id)
  );

  // 2. Jäätisevitriin
  function playBubble(s) {
    const host = env.document.createElement('div');
    env.document.body.appendChild(host);
    const g = BubbleGame.mount(host, { seed: s });
    const angles = [-1.57, -1.25, -1.85, -1.05, -2.05, -1.5, -1.7];
    const trace = [];
    for (const a of angles) {
      const res = g.shoot(a);
      trace.push(`${res.landing.row},${res.landing.col}:${res.score}:${res.misses}`);
    }
    const st = g.getState();
    g.destroy();
    return { seed: st.seed, score: st.score, shots: st.shots, popped: st.popped, trace };
  }
  const bb1 = playBubble(seed);
  const bb2 = playBubble(seed);
  assert.deepEqual(bb1, bb2);
  assert.equal(bb1.seed, seed);
  assert.equal(bb1.shots, 7);

  // 3. Kolm ritta
  function playMatch(s) {
    const host = env.document.createElement('div');
    env.document.body.appendChild(host);
    const g = MatchGame.mount(host, { seed: s });
    const st0 = MatchEngine.createLevel(1, s);
    const trace = [];
    for (let step = 0; step < 6; step += 1) {
      const hint = MatchEngine.findHint(st0);
      if (!hint) break;
      MatchEngine.swap(st0, hint.a, hint.b);
      g.swap(hint.a, hint.b);
      trace.push(`${hint.a.r},${hint.a.c}-${hint.b.r},${hint.b.c}:${g.getState().score}`);
    }
    const finalSt = g.getState();
    g.destroy();
    return { seed: finalSt.seed, score: finalSt.score, trace };
  }
  const mt1 = playMatch(seed);
  const mt2 = playMatch(seed);
  assert.deepEqual(mt1, mt2);
  assert.equal(mt1.seed, seed);
  assert.ok(mt1.trace.length > 0);
});

test('pooleli mäng jääb väljakutse ajal alles kõigis kolmes mängus', () => {
  const env = createTestEnv();
  const { Challenge, BlockGame, BubbleGame, MatchGame, MatchEngine } = env.AdModules;

  // 1. Täida ruudustik: tee pooleli tavamäng
  const blockHost1 = env.document.createElement('div');
  env.document.body.appendChild(blockHost1);
  const normalBlock = BlockGame.mount(blockHost1, {});
  let moved = false;
  for (let r = 0; r < 8 && !moved; r += 1) {
    for (let c = 0; c < 8 && !moved; c += 1) {
      if (normalBlock.place(0, r, c).ok) moved = true;
    }
  }
  assert.equal(moved, true);
  const savedBlockBefore = env.localStorage.getItem('ad_mod_block_game_v1');
  const normalBlockState = normalBlock.getState();
  normalBlock.destroy();
  assert.ok(savedBlockBefore && normalBlockState.moves === 1);

  // Ava väljakutse teise seemnega ja mängi lõpuni
  const blockLink = Challenge.encode({
    seed: 555666,
    score: 820,
    url: 'https://naide.ee/mangud/taida-ruudustik.html?ainult=mang'
  });
  env.setHref(blockLink);
  const blockHost2 = env.document.createElement('div');
  env.document.body.appendChild(blockHost2);
  const chBlock = BlockGame.mount(blockHost2, {});
  assert.equal(chBlock.getState().seed, 555666);
  assert.equal(chBlock.getState().moves, 0);
  chBlock.forceWin();
  chBlock.destroy();
  assert.equal(env.localStorage.getItem('ad_mod_block_game_v1'), savedBlockBefore);

  // Ava uuesti tavamäng: pooleli mäng taastub
  env.setHref('https://naide.ee/mangud/taida-ruudustik.html?ainult=mang');
  const blockHost3 = env.document.createElement('div');
  env.document.body.appendChild(blockHost3);
  const resumedBlock = BlockGame.mount(blockHost3, {});
  assert.equal(resumedBlock.getState().seed, normalBlockState.seed);
  assert.equal(resumedBlock.getState().moves, 1);
  resumedBlock.destroy();

  // 2. Jäätisevitriin: tee pooleli tavamäng ja kontrolli, et väljakutse ei kirjuta seda üle
  const bbNormalHost = env.document.createElement('div');
  env.document.body.appendChild(bbNormalHost);
  const normalBubble = BubbleGame.mount(bbNormalHost, {});
  normalBubble.shoot(-1.57);
  const savedBubbleRaw = env.localStorage.getItem('ad_mod_bubble_game_v1');
  const normalBubbleSeed = normalBubble.getState().seed;
  normalBubble.destroy();
  assert.ok(savedBubbleRaw);

  env.setHref(Challenge.encode({ seed: 777888, score: 400, url: 'https://naide.ee/mangud/jaatisevitriin.html?ainult=mang' }));
  const bbHost = env.document.createElement('div');
  env.document.body.appendChild(bbHost);
  const chBubble = BubbleGame.mount(bbHost, {});
  assert.equal(chBubble.getState().seed, 777888);
  assert.equal(chBubble.getState().shots, 0);
  chBubble.shoot(-1.4);
  chBubble.forceWin();
  chBubble.destroy();
  assert.equal(env.localStorage.getItem('ad_mod_bubble_game_v1'), savedBubbleRaw);

  env.setHref('https://naide.ee/mangud/jaatisevitriin.html?ainult=mang');
  const bbResumeHost = env.document.createElement('div');
  env.document.body.appendChild(bbResumeHost);
  const resumedBubble = BubbleGame.mount(bbResumeHost, {});
  assert.equal(resumedBubble.getState().seed, normalBubbleSeed);
  assert.equal(resumedBubble.getState().shots, 1);
  resumedBubble.destroy();

  // 3. Kolm ritta: tee pooleli tavamäng ja kontrolli, et väljakutse ei kirjuta seda üle
  env.setHref('https://naide.ee/mangud/kolm-ritta.html?ainult=mang');
  const mtHost1 = env.document.createElement('div');
  env.document.body.appendChild(mtHost1);
  const normalMatch = MatchGame.mount(mtHost1, {});
  const normalMatchSeed = normalMatch.getState().seed;
  const tmpLvl = MatchEngine.createLevel(1, normalMatchSeed);
  const hint = MatchEngine.findHint(tmpLvl);
  assert.ok(hint);
  normalMatch.swap(hint.a, hint.b);
  const savedMatchBefore = env.localStorage.getItem('ad_mod_match_game_v1');
  normalMatch.destroy();
  assert.ok(savedMatchBefore);

  env.setHref(Challenge.encode({ seed: 999111, score: 1500, url: 'https://naide.ee/mangud/kolm-ritta.html?ainult=mang' }));
  const mtHost2 = env.document.createElement('div');
  env.document.body.appendChild(mtHost2);
  const chMatch = MatchGame.mount(mtHost2, {});
  assert.equal(chMatch.getState().seed, 999111);
  assert.equal(chMatch.getState().moves, 18);
  chMatch.forceWin();
  chMatch.destroy();
  assert.equal(env.localStorage.getItem('ad_mod_match_game_v1'), savedMatchBefore);
});

test('tekstid (sh arvu 1 erijuht), lõpukaardi võit/kaotus/viik, nuppude järjekord ja sündmused', () => {
  const env = createTestEnv();
  const { Challenge, BlockGame } = env.AdModules;

  // Kontrolli sõnastust: algus, veel N punkti, 1 punkt, möödumine
  const c820 = Challenge.connect({ opts: { challenge: { seed: 10, score: 820 } } });
  assert.equal(c820.statusText(0, false), 'Sõber sai 820 punkti. Sinu kord.');
  assert.equal(c820.statusText(580, true), 'Veel 240 punkti sõbrani');
  assert.equal(c820.statusText(819, true), 'Veel 1 punkt sõbrani');
  assert.equal(c820.statusText(821, true), 'Oled sõbrast ees');

  const c1 = Challenge.connect({ opts: { challenge: { seed: 10, score: 1 } } });
  assert.equal(c1.statusText(0, false), 'Sõber sai 1 punkt. Sinu kord.');
  assert.equal(c1.statusText(0, true), 'Veel 1 punkt sõbrani');

  assert.equal(c820.outcome(900), 'win');
  assert.equal(c820.outcome(500), 'loss');
  assert.equal(c820.outcome(820), 'tie');
  assert.ok(c820.verdictHtml(900).includes('Võit'));
  assert.ok(c820.verdictHtml(500).includes('Kaotus'));
  assert.ok(c820.verdictHtml(820).includes('Viik'));

  // DOM, nuppude järjekord ja sündmused challenge-opened, challenge-finished, challenge-created
  const events = [];
  env.setHref(Challenge.encode({ seed: 424242, score: 10, url: 'https://naide.ee/mangud/taida-ruudustik.html?b=Test&ainult=mang' }));
  const host = env.document.createElement('div');
  env.document.body.appendChild(host);
  for (const name of ['challenge-opened', 'challenge-finished', 'challenge-created']) {
    host.addEventListener('ad-mod:' + name, (e) => events.push({ type: name, detail: e.detail }));
  }

  const cbEvents = [];
  const g = BlockGame.mount(host, {
    onChallengeOpened: (d) => cbEvents.push(['opened', d.targetScore]),
    onChallengeFinished: (d) => cbEvents.push(['finished', d.outcome]),
    onChallengeCreated: (d) => cbEvents.push(['created', d.seed])
  });

  assert.equal(host.querySelector('[data-challenge-status]').textContent, 'Sõber sai 10 punkti. Sinu kord.');
  assert.equal(events.length, 1);
  assert.equal(events[0].type, 'challenge-opened');

  // Tee üks käik: skoor < 10 -> "Veel ... sõbrani"
  let placed = false;
  for (let r = 0; r < 8 && !placed; r += 1) {
    for (let c = 0; c < 8 && !placed; c += 1) {
      if (g.place(0, r, c).ok) placed = true;
    }
  }
  const scAfter1 = g.getState().score;
  if (scAfter1 < 10) {
    const left = 10 - scAfter1;
    assert.equal(
      host.querySelector('[data-challenge-status]').textContent,
      `Veel ${left} ${left === 1 ? 'punkt' : 'punkti'} sõbrani`
    );
  }

  // Lõpeta võiduga (forceWin tõstab skoori >= 500 > 10)
  g.forceWin();
  assert.equal(events.some((e) => e.type === 'challenge-finished' && e.detail.outcome === 'win'), true);
  assert.ok(host.querySelector('[data-challenge-result]').textContent.includes('Võit'));

  // Koodi nupp on esimene, teine on "Kutsu sõber võistlema"
  const btns = host.querySelectorAll('.bg-card__actions button');
  assert.equal(btns[0].hasAttribute('data-bg-leaderboard'), true);
  assert.equal(btns[1].hasAttribute('data-challenge-share'), true);
  assert.equal(btns[1].textContent, 'Kutsu sõber võistlema');

  btns[1].click();
  assert.equal(events.some((e) => e.type === 'challenge-created'), true);
  assert.deepEqual(cbEvents, [['opened', 10], ['finished', 'win'], ['created', 424242]]);
  g.destroy();

  // Ka tavalise mängu lõpus on "Kutsu sõber võistlema" ja koodi nupp esimene
  env.setHref('https://naide.ee/mangud/taida-ruudustik.html?ainult=mang');
  const normalHost = env.document.createElement('div');
  env.document.body.appendChild(normalHost);
  const ng = BlockGame.mount(normalHost, {});
  ng.forceWin();
  const nBtns = normalHost.querySelectorAll('.bg-card__actions button');
  assert.equal(nBtns[0].hasAttribute('data-bg-leaderboard'), true);
  assert.equal(nBtns[1].textContent, 'Kutsu sõber võistlema');
  ng.destroy();
});

test('Kolm ritta väljakutse lõpeb kohe 1. taseme järel (ei lähe 2. tasemele)', () => {
  const env = createTestEnv();
  const { Challenge, MatchGame, MatchEngine } = env.AdModules;
  const seed = 101;
  env.setHref(Challenge.encode({ seed, score: 5000, url: 'https://naide.ee/mangud/kolm-ritta.html?ainult=mang' }));

  let finishedDetail = null;
  const host = env.document.createElement('div');
  env.document.body.appendChild(host);
  const g = MatchGame.mount(host, {
    onChallengeFinished: (d) => { finishedDetail = d; }
  });

  // Mängi 1. tase lõpuni (kas võidu või käikude lõppemiseni)
  const sim = MatchEngine.createLevel(1, seed);
  let guard = 0;
  while (!MatchEngine.isWon(sim) && !MatchEngine.isLost(sim) && guard < 40) {
    guard += 1;
    const h = MatchEngine.findHint(sim);
    if (!h) break;
    MatchEngine.swap(sim, h.a, h.b);
    g.swap(h.a, h.b);
  }

  const st = g.getState();
  assert.equal(st.level, 1);
  assert.equal(st.completed, true);
  assert.ok(finishedDetail, 'challenge-finished pidi käivituma 1. taseme lõpus');
  assert.equal(host.querySelector('[data-mt-next]'), null, '2. taseme nuppu ei tohi väljakutses olla');
  assert.ok(host.querySelector('[data-challenge-result]'));
  const btns = host.querySelectorAll('.mt-card__actions button');
  assert.equal(btns[0].hasAttribute('data-mt-submit'), true);
  assert.equal(btns[1].hasAttribute('data-challenge-share'), true);
  g.destroy();
});

test('share: telefonis navigator.share (katkestus veata), arvutis lõikelaud + "Link kopeeritud", varuväli tõrke korral', async () => {
  const env = createTestEnv();
  const { Challenge } = env.AdModules;

  // 1. Telefon: navigator.share avaneb
  let sharedPayload = null;
  const phoneNav = {
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148',
    share: async (data) => { sharedPayload = data; }
  };
  const r1 = await Challenge.share({
    seed: 1234,
    score: 820,
    baseUrl: 'https://naide.ee/mangud/taida-ruudustik.html?ainult=mang',
    navigator: phoneNav
  });
  assert.equal(r1.ok, true);
  assert.equal(r1.method, 'share');
  assert.ok(sharedPayload && sharedPayload.url.includes('vs=1234.820.'));

  // 2. Telefon: kasutaja katkestab jagamise (AbortError) -> viga ei teki, varuvälja ei avata
  const fbCancel = env.document.createElement('div');
  fbCancel.hidden = true;
  const cancelNav = {
    userAgent: phoneNav.userAgent,
    share: async () => {
      const e = new Error('Share canceled');
      e.name = 'AbortError';
      throw e;
    }
  };
  const r2 = await Challenge.share({
    seed: 1234,
    score: 820,
    baseUrl: 'https://naide.ee/mangud/taida-ruudustik.html?ainult=mang',
    navigator: cancelNav,
    fallbackContainer: fbCancel
  });
  assert.equal(r2.cancelled, true);
  assert.equal(fbCancel.hidden, true);

  // 3. Arvuti: isegi kui navigator.share eksisteerib, kasutatakse lõikelauda ja nupul on "Link kopeeritud"
  let copiedText = '';
  const btn = env.document.createElement('button');
  btn.textContent = 'Kutsu sõber võistlema';
  const deskNav = {
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0',
    share: async () => { throw new Error('Desktop ei tohi avada navigator.share'); },
    clipboard: { writeText: async (t) => { copiedText = t; } }
  };
  const r3 = await Challenge.share({
    seed: 555,
    score: 310,
    baseUrl: 'https://naide.ee/mangud/jaatisevitriin.html?ainult=mang',
    navigator: deskNav,
    window: { matchMedia: () => ({ matches: false }) },
    button: btn
  });
  assert.equal(r3.ok, true);
  assert.equal(r3.method, 'clipboard');
  assert.ok(copiedText.includes('vs=555.310.'));
  assert.equal(btn.textContent, 'Link kopeeritud');
  if (btn._chCopyTimer) clearTimeout(btn._chCopyTimer);

  // 4. Kui kopeerida ei saa, näidatakse linki tekstiväljas
  const fbBox = env.document.createElement('div');
  fbBox.hidden = true;
  const inp = env.document.createElement('input');
  fbBox.appendChild(inp);
  const failNav = {
    userAgent: deskNav.userAgent,
    clipboard: { writeText: async () => { throw new Error('Denied'); } }
  };
  const r4 = await Challenge.share({
    seed: 555,
    score: 310,
    baseUrl: 'https://naide.ee/mangud/jaatisevitriin.html?ainult=mang',
    navigator: failNav,
    window: { matchMedia: () => ({ matches: false }) },
    fallbackContainer: fbBox,
    document: env.document
  });
  assert.equal(r4.ok, false);
  assert.equal(r4.method, 'fallback');
  assert.equal(fbBox.hidden, false);
  assert.ok(inp.value.includes('vs=555.310.'));
});

test('AdModules.Game edastab väljakutse valikud ja Kolm ritta jagab tavamängus 1. taseme seemet ja skoori', () => {
  const env = createTestEnv();
  const { Challenge, MatchGame, MatchEngine, Game } = env.AdModules;

  // 1. Kolm ritta tavamäng: võida 1. tase, liigu 2. tasemele, lõpeta ja jaga väljakutse
  env.setHref('https://naide.ee/mangud/kolm-ritta.html?b=Maius&v=112233-FFEEDD&ainult=mang');
  let created = null;
  const host = env.document.createElement('div');
  env.document.body.appendChild(host);
  const g = MatchGame.mount(host, {
    seed: 7,
    onChallengeCreated: (d) => { created = d; }
  });
  const lvl1Seed = g.getState().seed;
  const sim = MatchEngine.createLevel(1, lvl1Seed);
  let guard = 0;
  while (!MatchEngine.isWon(sim) && !MatchEngine.isLost(sim) && guard < 40) {
    guard += 1;
    // Eelista käiku, mis korjab 1. liiki kommi
    let best = null;
    let bestScore = -1;
    for (let r = 0; r < MatchEngine.ROWS; r += 1) {
      for (let c = 0; c < MatchEngine.COLS; c += 1) {
        for (const [nr, nc] of [[r, c + 1], [r + 1, c]]) {
          if (nr >= MatchEngine.ROWS || nc >= MatchEngine.COLS) continue;
          const copy = MatchEngine.createLevel(1, 1);
          Object.assign(copy, {
            rng: sim.rng,
            moves: sim.moves,
            score: sim.score,
            targets: sim.targets.map((t) => ({ ...t })),
            jelly: sim.jelly.map((row) => row.slice()),
            jellyRemaining: sim.jellyRemaining,
            board: sim.board.map((row) => row.map((p) => (p ? { ...p } : null)))
          });
          const res = MatchEngine.swap(copy, { r, c }, { r: nr, c: nc });
          if (!res.ok) continue;
          const hit1 = res.steps[0].removed.filter((x) => x.kind === 1).length;
          const v = hit1 * 20 + res.steps[0].removed.length;
          if (v > bestScore) { bestScore = v; best = { a: { r, c }, b: { r: nr, c: nc } }; }
        }
      }
    }
    if (!best) break;
    MatchEngine.swap(sim, best.a, best.b);
    g.swap(best.a, best.b);
  }
  assert.equal(MatchEngine.isWon(sim), true, 'seeme pidi võitma 1. taseme');
  const lvl1FinalScore = g.getState().score;
  assert.ok(lvl1FinalScore > 0);

  // Liigu 2. tasemele ja tee seal veel punkte
  const nextBtn = host.querySelector('[data-mt-next]');
  assert.ok(nextBtn);
  nextBtn.click();
  assert.equal(g.getState().level, 2);
  g.forceWin();
  assert.ok(g.getState().score > lvl1FinalScore);

  const shareBtn = host.querySelector('[data-challenge-share]');
  assert.ok(shareBtn);
  shareBtn.click();
  assert.ok(created);
  assert.equal(created.seed, lvl1Seed);
  assert.equal(created.score, lvl1FinalScore);
  const decoded = Challenge.decode(created.url);
  assert.deepEqual({ ...decoded }, { seed: lvl1Seed, score: lvl1FinalScore });
  g.destroy();

  // 2. AdModules.Game.mount edastab challenge ja sündmused
  const gmEvents = [];
  const gmSlot = env.document.createElement('div');
  env.document.body.appendChild(gmSlot);
  const gm = Game.mount(gmSlot, {
    gameType: 'block',
    challenge: { seed: 314159, score: 120 },
    onChallengeOpened: (d) => gmEvents.push(['opened', d.seed, d.targetScore]),
    onChallengeFinished: (d) => gmEvents.push(['finished', d.outcome])
  });
  gm.setVariant('overlay16x9', false);
  assert.equal(gmSlot.querySelector('[data-challenge-status]').textContent, 'Sõber sai 120 punkti. Sinu kord.');
  assert.deepEqual(gmEvents, [['opened', 314159, 120]]);
  gm.destroy();
});

for (const item of asyncQueue) {
  await item.fn();
  passed += 1;
  console.log('  ok  ' + item.name);
}

console.log(`\nKõik ${passed} testi läbisid.`);
