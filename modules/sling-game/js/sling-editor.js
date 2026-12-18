/* Tasemeredaktor. Kasutab Sling.DEFAULTS-i värve ja mõõte, robot käib Workeris. */
(function () {
  'use strict';
  var D = Sling.DEFAULTS, W = Sling.W, H = Sling.H, GY = Sling.GROUND_Y, GRID = 10;
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('cv'), ctx = cv.getContext('2d');
  var STORE = 'sling:editor';

  var PRESETS = [
    { id: 'select', label: 'Vali' },
    { id: 'post', label: 'Post', kind: 'block', w: 24, h: 120 },
    { id: 'postS', label: 'Lühike post', kind: 'block', w: 24, h: 60 },
    { id: 'beam', label: 'Tala', kind: 'block', w: 200, h: 24 },
    { id: 'beamS', label: 'Lühike tala', kind: 'block', w: 120, h: 24 },
    { id: 'cube', label: 'Kuubik', kind: 'block', w: 60, h: 60 },
    { id: 'slab', label: 'Plaat', kind: 'block', w: 120, h: 40 },
    { id: 'tBasic', label: 'Sihtmärk', kind: 'target', type: 'basic' },
    { id: 'tTough', label: 'Sitke sihtm.', kind: 'target', type: 'tough' }
  ];
  var MATS = Object.keys(D.materials);
  var SHOTS = Object.keys(D.projectiles);

  var level, sel = null, tool = 'select', mat = 'wood', history = [], drag = null, s = 1;

  function blank() { return { name: 'Uus tase', shots: ['basic', 'basic', 'basic'], blocks: [], targets: [] }; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function snap(v) { return Math.round(v / GRID) * GRID; }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(level)); } catch (e) {} }
  function push() { history.push(JSON.stringify(level)); if (history.length > 100) history.shift(); }
  function undo() { if (!history.length) return; level = JSON.parse(history.pop()); sel = null; refresh(); }

  /* ---------- väljund ---------- */
  function num(v) { return Math.round(v * 10) / 10; }
  function fmtBlock(b) {
    return '{ x: ' + num(b.x) + ', y: ' + num(b.y) + ', w: ' + num(b.w) + ', h: ' + num(b.h) + ", mat: '" + b.mat + "'" + (b.angle ? ', angle: ' + num(b.angle) : '') + ' }';
  }
  function fmtTarget(t) { return '{ x: ' + num(t.x) + ', y: ' + num(t.y) + (t.type && t.type !== 'basic' ? ", type: '" + t.type + "'" : '') + ' }'; }
  function toText(l) {
    var out = '{\n  name: ' + JSON.stringify(l.name || '') + ',\n  shots: [' + l.shots.map(function (x) { return "'" + x + "'"; }).join(', ') + '],\n';
    if (l.stars) out += '  stars: [' + l.stars.join(', ') + '],\n';
    out += '  blocks: [\n' + l.blocks.map(function (b) { return '    ' + fmtBlock(b); }).join(',\n') + '\n  ],\n';
    out += '  targets: [\n' + l.targets.map(function (t) { return '    ' + fmtTarget(t); }).join(',\n') + '\n  ]\n}';
    return out;
  }
  function fromText(txt) {
    // lubab nii JSON-i kui levels.js stiili (võtmed ilma jutumärkideta, ühekordsed jutumärgid)
    var obj = Function('"use strict"; return (' + txt + ');')();
    if (!obj || !Array.isArray(obj.blocks) || !Array.isArray(obj.targets)) throw new Error('blocks või targets puudub');
    obj.shots = obj.shots || ['basic', 'basic', 'basic'];
    return obj;
  }

  /* ---------- geomeetria ---------- */
  function radius(t) { return t.r || D.targets[t.type || 'basic'].r; }
  function hitTest(wx, wy) {
    var i, t, b, dx, dy, a, lx, ly;
    for (i = level.targets.length - 1; i >= 0; i--) {
      t = level.targets[i]; dx = wx - t.x; dy = wy - t.y;
      if (dx * dx + dy * dy <= radius(t) * radius(t)) return { kind: 'target', i: i };
    }
    for (i = level.blocks.length - 1; i >= 0; i--) {
      b = level.blocks[i]; a = -(b.angle || 0) * Math.PI / 180; dx = wx - b.x; dy = wy - b.y;
      // y kasvab üles, seega pööre märgiga -
      lx = dx * Math.cos(a) + dy * Math.sin(a); ly = -dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(lx) <= b.w / 2 + 3 && Math.abs(ly) <= b.h / 2 + 3) return { kind: 'block', i: i };
    }
    return null;
  }
  function item(r) { return r ? (r.kind === 'block' ? level.blocks[r.i] : level.targets[r.i]) : null; }
  function toWorld(e) {
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) / (r.width / W), y: GY - (e.clientY - r.top) / (r.width / W) };
  }
  function halfH(it, kind) {
    if (kind === 'target') return radius(it);
    var a = (it.angle || 0) * Math.PI / 180;
    return Math.abs(it.w / 2 * Math.sin(a)) + Math.abs(it.h / 2 * Math.cos(a));
  }
  function clampItem(it, kind) { it.y = Math.max(halfH(it, kind), it.y); it.x = Math.max(0, Math.min(W, it.x)); }

  /* ---------- joonistamine ---------- */
  function resize() {
    var w = $('stage').clientWidth - 16;
    s = w / W;
    cv.style.height = (H * s) + 'px';
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(w * dpr); cv.height = Math.round(H * s * dpr);
    ctx.setTransform(dpr * s, 0, 0, dpr * s, 0, 0);
    draw();
  }
  function draw() {
    ctx.fillStyle = '#d9eef8'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(0,0,0,.06)'; ctx.lineWidth = 1;
    for (var gx = 0; gx <= W; gx += 50) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, GY); ctx.stroke(); }
    for (var gy = GY; gy >= 0; gy -= 50) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
    // ragulka ala, kuhu ei tasu ehitada
    ctx.fillStyle = 'rgba(255,80,60,.10)'; ctx.fillRect(0, 0, D.slingX + 120, GY);
    ctx.fillStyle = '#7fae5a'; ctx.fillRect(0, GY, W, H - GY);
    ctx.strokeStyle = '#6b4526'; ctx.lineWidth = 14; ctx.lineCap = 'round';
    var ax = D.slingX, ay = GY - D.slingH;
    ctx.beginPath(); ctx.moveTo(ax, GY); ctx.lineTo(ax, ay + 50); ctx.moveTo(ax - 22, ay - 6); ctx.lineTo(ax, ay + 50); ctx.lineTo(ax + 22, ay - 6); ctx.stroke();
    // maksimaalne lennukaugus (45°, täistõmme), et oleks näha, kuhu kuul ulatub
    var g = Sling.createGame({ blocks: [], targets: [] });
    var p = g.trajectory(-D.maxPull * Math.SQRT1_2, D.maxPull * Math.SQRT1_2, 200, 4);
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    p.forEach(function (q) { ctx.beginPath(); ctx.arc(q.x, q.y, 3, 0, 7); ctx.fill(); });

    level.blocks.forEach(function (b, i) {
      var m = D.materials[b.mat] || D.materials.wood;
      ctx.save(); ctx.translate(b.x, GY - b.y); ctx.rotate((b.angle || 0) * Math.PI / 180);
      ctx.fillStyle = m.color; ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      ctx.lineWidth = 3; ctx.strokeStyle = m.edge; ctx.strokeRect(-b.w / 2 + 1.5, -b.h / 2 + 1.5, b.w - 3, b.h - 3);
      if (sel && sel.kind === 'block' && sel.i === i) { ctx.lineWidth = 4; ctx.strokeStyle = '#4f7cff'; ctx.strokeRect(-b.w / 2 - 4, -b.h / 2 - 4, b.w + 8, b.h + 8); }
      ctx.restore();
    });
    level.targets.forEach(function (t, i) {
      var r = radius(t);
      ctx.fillStyle = D.targets[t.type || 'basic'].color;
      ctx.beginPath(); ctx.arc(t.x, GY - t.y, r, 0, 7); ctx.fill();
      if (sel && sel.kind === 'target' && sel.i === i) { ctx.lineWidth = 4; ctx.strokeStyle = '#4f7cff'; ctx.beginPath(); ctx.arc(t.x, GY - t.y, r + 5, 0, 7); ctx.stroke(); }
    });
  }

  /* ---------- paneelid ---------- */
  function el(tag, attrs, kids) {
    var e = document.createElement(tag), k;
    for (k in attrs || {}) { if (k === 'on') { for (var ev in attrs.on) e.addEventListener(ev, attrs.on[ev]); } else if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { e.appendChild(c); });
    return e;
  }
  function buildTools() {
    var box = $('tools'); box.innerHTML = '';
    PRESETS.forEach(function (p) {
      box.appendChild(el('button', { 'class': tool === p.id ? 'on' : '', text: p.label, on: { click: function () { tool = p.id; buildTools(); } } }));
    });
    var ms = el('select', { on: { change: function (e) { mat = e.target.value; } } });
    MATS.forEach(function (m) { var o = el('option', { value: m, text: 'Materjal: ' + m }); if (m === mat) o.selected = true; ms.appendChild(o); });
    ms.style.gridColumn = '1 / -1';
    box.appendChild(ms);
  }
  function field(label, value, onChange, type, opts) {
    var input;
    if (opts) {
      input = el('select');
      opts.forEach(function (o) { var op = el('option', { value: o, text: o }); if (o === value) op.selected = true; input.appendChild(op); });
    } else input = el('input', { type: type || 'number', value: value == null ? '' : value, step: '1' });
    input.addEventListener('change', function () { push(); onChange(opts ? input.value : parseFloat(input.value) || 0); refresh(); });
    return el('label', { text: label }, [input]);
  }
  function buildProps() {
    var row = $('propRow'); row.innerHTML = '';
    var it = item(sel);
    if (!it) { row.appendChild(el('span', { 'class': 'hint', text: 'Midagi pole valitud' })); return; }
    row.appendChild(field('x', num(it.x), function (v) { it.x = v; }));
    row.appendChild(field('y', num(it.y), function (v) { it.y = v; }));
    if (sel.kind === 'block') {
      row.appendChild(field('laius', it.w, function (v) { it.w = Math.max(6, v); }));
      row.appendChild(field('kõrgus', it.h, function (v) { it.h = Math.max(6, v); }));
      row.appendChild(field('nurk', it.angle || 0, function (v) { it.angle = v; }));
      row.appendChild(field('materjal', it.mat, function (v) { it.mat = v; }, null, MATS));
    } else {
      row.appendChild(field('tüüp', it.type || 'basic', function (v) { it.type = v; }, null, Object.keys(D.targets)));
    }
    row.appendChild(el('button', { text: 'Pööra', on: { click: function () { rotate(15); } } }));
    row.appendChild(el('button', { text: 'Koopia', on: { click: dup } }));
    row.appendChild(el('button', { text: 'Kustuta', on: { click: del } }));
  }
  function buildShots() {
    var box = $('shots'); box.innerHTML = '';
    level.shots.forEach(function (sh, i) {
      box.appendChild(el('button', { 'class': 'chip', title: 'Eemalda', text: (i + 1) + '. ' + sh + ' ✕', on: { click: function () { push(); level.shots.splice(i, 1); refresh(); } } }));
    });
    var add = $('addShot'); add.innerHTML = '';
    SHOTS.forEach(function (sh) {
      add.appendChild(el('button', { 'class': 'chip', text: '+ ' + sh, on: { click: function () { push(); level.shots.push(sh); refresh(); } } }));
    });
  }
  function readStars() {
    var v = [$('st1').value, $('st2').value, $('st3').value].map(function (x) { return x === '' ? null : +x; });
    if (v.every(function (x) { return x != null; })) level.stars = v; else delete level.stars;
  }
  function refresh() {
    $('name').value = level.name || '';
    var st = level.stars || [];
    $('st1').value = st[0] == null ? '' : st[0]; $('st2').value = st[1] == null ? '' : st[1]; $('st3').value = st[2] == null ? '' : st[2];
    $('out').value = toText(level);
    buildProps(); buildShots(); draw(); save();
  }

  /* ---------- tegevused ---------- */
  function rotate(d) { var it = item(sel); if (!it || sel.kind !== 'block') return; push(); it.angle = ((it.angle || 0) + d) % 360; clampItem(it, 'block'); refresh(); }
  function del() { if (!sel) return; push(); (sel.kind === 'block' ? level.blocks : level.targets).splice(sel.i, 1); sel = null; refresh(); }
  function dup() {
    var it = item(sel); if (!it) return; push();
    var c = clone(it); c.x = Math.min(W, c.x + 30);
    var list = sel.kind === 'block' ? level.blocks : level.targets;
    list.push(c); sel = { kind: sel.kind, i: list.length - 1 }; refresh();
  }
  function place(wx, wy) {
    var p = PRESETS.filter(function (x) { return x.id === tool; })[0];
    if (!p || !p.kind) return null;
    push();
    if (p.kind === 'block') {
      var b = { x: snap(wx), y: snap(wy), w: p.w, h: p.h, mat: mat };
      clampItem(b, 'block'); level.blocks.push(b); return { kind: 'block', i: level.blocks.length - 1 };
    }
    var t = { x: snap(wx), y: snap(wy), type: p.type };
    clampItem(t, 'target'); level.targets.push(t); return { kind: 'target', i: level.targets.length - 1 };
  }

  cv.addEventListener('pointerdown', function (e) {
    var w = toWorld(e), h = hitTest(w.x, w.y);
    if (h) push();
    else if (tool !== 'select') h = place(w.x, w.y);
    sel = h;
    if (h) {
      var it = item(h);
      drag = { dx: it.x - w.x, dy: it.y - w.y };
      cv.setPointerCapture(e.pointerId);
    }
    refresh();
  });
  cv.addEventListener('pointermove', function (e) {
    if (!drag || !sel) return;
    var w = toWorld(e), it = item(sel);
    it.x = snap(w.x + drag.dx); it.y = snap(w.y + drag.dy); clampItem(it, sel.kind);
    draw();
  });
  function endDrag() { if (drag) { drag = null; refresh(); } }
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', endDrag);

  document.addEventListener('keydown', function (e) {
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { undo(); e.preventDefault(); return; }
    var it = item(sel);
    if (e.key === 'Delete' || e.key === 'Backspace') { del(); e.preventDefault(); }
    else if (e.key.toLowerCase() === 'r') rotate(e.shiftKey ? -15 : 15);
    else if (e.key.toLowerCase() === 'd') dup();
    else if (e.key === 'Escape') { sel = null; tool = 'select'; buildTools(); refresh(); }
    else if (it && e.key.indexOf('Arrow') === 0) {
      push(); var st = e.shiftKey ? 10 : 1;
      if (e.key === 'ArrowLeft') it.x -= st; if (e.key === 'ArrowRight') it.x += st;
      if (e.key === 'ArrowUp') it.y += st; if (e.key === 'ArrowDown') it.y -= st;
      clampItem(it, sel.kind); refresh(); e.preventDefault();
    }
  });

  $('name').addEventListener('change', function () { push(); level.name = this.value; refresh(); });
  ['st1', 'st2', 'st3'].forEach(function (id) { $(id).addEventListener('change', function () { push(); readStars(); refresh(); }); });
  $('new').onclick = function () { push(); level = blank(); sel = null; refresh(); };
  $('undo').onclick = undo;
  SLING_LEVELS.forEach(function (l, i) { $('load').appendChild(el('option', { value: i, text: (i + 1) + '. ' + l.name })); });
  $('load').onchange = function () { if (this.value === '') return; push(); level = clone(SLING_LEVELS[+this.value]); sel = null; this.value = ''; refresh(); };
  $('copy').onclick = function () {
    var t = toText(level);
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { status('Tase kopeeritud. Kleebi see faili js/levels.js massiivi LEVELS.'); },
      function () { $('out').select(); status('Märgi tekst kastis ja kopeeri käsitsi (Ctrl+C).'); });
  };
  $('import').onclick = function () {
    try { var l = fromText($('out').value); push(); level = l; sel = null; refresh(); status('Sisse loetud.'); }
    catch (err) { status('Ei saanud lugeda: ' + err.message, true); }
  };

  /* ---------- mängi ja robot ---------- */
  var playApi = null;
  $('play-b').onclick = function () {
    $('play').style.display = 'block'; $('playMsg').style.display = 'none';
    playApi = Sling.mount($('playGame'), {
      levels: [clone(level)], audio: SlingAudio.create(),
      onEvent: function (type, d) {
        if (type === 'won' || type === 'lost') {
          $('playMsg').textContent = type === 'won' ? 'Läbitud, ' + d.score + ' p, ' + '★★★'.slice(0, d.stars) : 'Kuulid otsas, ' + d.score + ' p';
          $('playMsg').style.display = 'block';
        }
      }
    });
  };
  $('playClose').onclick = function () { if (playApi) playApi.destroy(); playApi = null; $('play').style.display = 'none'; };

  function status(msg, bad) { $('status').innerHTML = ''; $('status').appendChild(el('span', { 'class': bad ? 'bad' : '', text: msg })); }
  var worker = null;
  $('robot-b').onclick = function () {
    if (worker) { worker.terminate(); worker = null; $('robot-b').textContent = 'Robot'; status('Peatatud.'); return; }
    if (!level.targets.length) { status('Lisa vähemalt üks sihtmärk.', true); return; }
    if (!level.shots.length) { status('Lisa vähemalt üks kuul.', true); return; }
    try { worker = new Worker('js/sling-robot-worker.js'); }
    catch (err) { status('Worker ei käivitu (ava leht serveri kaudu, mitte failina).', true); return; }
    $('robot-b').textContent = 'Peata'; status('Robot mängib…');
    var t0 = Date.now();
    worker.onerror = function (e) {
      if (worker) worker.terminate(); worker = null; $('robot-b').textContent = 'Robot';
      status('Robot ei käivitunud: ' + (e.message || 'tundmatu viga'), true);
    };
    worker.postMessage({ level: clone(level) });
    worker.onmessage = function (e) {
      var m = e.data;
      if (m.type === 'progress') { $('bar').firstChild.style.width = (100 * m.done / m.total) + '%'; return; }
      worker.terminate(); worker = null; $('robot-b').textContent = 'Robot';
      if (m.type === 'error') { status('Viga: ' + m.message, true); return; }
      var r = m.res, box = $('status'); box.innerHTML = '';
      var line = function (good, txt) { box.appendChild(el('div', { 'class': good ? 'ok' : 'bad', text: (good ? '✓ ' : '✗ ') + txt })); };
      line(r.stable, r.stable ? 'Seisab paigal' : 'Laguneb ise kokku enne esimest viset');
      line(r.won, r.won ? 'Läbitav: ' + r.seq.length + '/' + r.shots + ' viset, ' + r.score + ' p, ' + r.stars + ' ★' : 'Robot ei saanud läbi (' + r.score + ' p)');
      line(r.weakLoses, r.weakLoses ? 'Nõrgad visked kaotavad' : 'Läheb läbi ka ilma sihtimata');
      if (r.won && r.seq.length === 1 && r.shots > 1) line(false, 'Liiga kerge? Üks vise piisab.');
      if (r.forgiving != null && r.won) {
        var fp = Math.round(r.forgiving * 100);
        line(fp >= 40, 'Andestavus ' + fp + '%: nii tihti võidab hea mängija väikese käeveaga' + (fp < 40 ? '. Tase on habras, õnnestub ainult täpse tabamusega.' : ''));
      }
      if (r.won) {
        // tähed roboti parima tulemuse järgi (sama valem mis tools/stars.mjs)
        var win = level.targets.length * D.scoreTarget, s2 = Math.max(win + 2000, Math.floor(r.score * 0.75 / 1000) * 1000), s3 = Math.max(s2 + 3000, Math.floor(r.score * 0.92 / 1000) * 1000);
        box.appendChild(el('button', { 'class': 'chip', text: 'Pane tähed: ' + s2 + ' / ' + s3, on: { click: function () { push(); level.stars = [1, s2, s3]; refresh(); } } }));
      }
      box.appendChild(el('div', { 'class': 'hint', text: 'Aeg ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s. Robot on ahne, osav inimene võib saada rohkem.' }));
    };
  };

  /* ---------- algus ---------- */
  try { level = JSON.parse(localStorage.getItem(STORE)) || null; } catch (e) { level = null; }
  if (!level || !Array.isArray(level.blocks)) level = clone(SLING_LEVELS[0] || blank());
  buildTools();
  window.addEventListener('resize', resize);
  resize(); refresh();
  window.__editor = { get level() { return level; }, set level(v) { level = v; refresh(); } };
})();
