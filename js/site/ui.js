/* Esitluse kest: valik, bränd, jagamine ja esitlusrežiim. Näidised ise jooksevad eraldi lehtedena raamis. */
(function () {
  'use strict';
  const $ = function (s) { return document.querySelector(s); }, $$ = function (s) { return Array.from(document.querySelectorAll(s)); };
  const LIVE = /^https?:/.test(location.protocol) && !/^localhost|^127\./.test(location.hostname) ? location.origin + '/' : 'https://online-ad-demo.vercel.app/';
  const frame = $('[data-frame]'); let i = 0, phone = true, opt = '', seq = 0, tm;
  const ask = new URLSearchParams(location.search); i = Math.max(0, ITEMS.findIndex(function (x) { return x.s === ask.get('n'); }));
  const it = function () { return ITEMS[i]; }, group = function () { return ITEMS.filter(function (x) { return x.k === it().k; }); };
  const q = function () { const b = Brand.get(); return 'b=' + encodeURIComponent(b.name) + '&v=' + (b.c1 + '-' + b.c2).replace(/#/g, ''); };
  const lg = function () { return Brand.get().logo ? '#l=' + encodeURIComponent(Brand.get().logo) : ''; };
  const small = function () { return innerWidth <= 720; };
  // Ülekanne reklaami all. Valik jääb meelde, fail ja jagatud aken ainult selle külastuse ajaks.
  const onair = function () { return it().k === 'video' || (it().k === 'banner' && opt === 'ule'); };
  const preset = function (id) { return SITE.streams.find(function (x) { return x.id === id; }); };
  const clean = function (u) { try { u = new URL(String(u).trim()); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch (_) { return ''; } };
  let feed = SITE.streams[0], sound = false, note = '';
  (function () { let id = ask.get('yle'); try { id = id || localStorage.getItem('site_yle_v1'); } catch (_) {} if (id) feed = preset(id) || (clean(id) ? { id: 'oma', n: 'Oma voog', u: clean(id) } : feed); })();
  window.liveSource = function () { return feed; };
  const stageWin = function () { const f = frame.lastElementChild; try { return f && f.contentWindow.Stage ? f.contentWindow : null; } catch (_) { return null; } };
  function setFeed(f) {
    if (feed.stream && feed.stream !== f.stream) feed.stream.getTracks().forEach(function (t) { t.stop(); });
    feed = f; note = ''; try { if (!f.stream && f.id !== 'fail') localStorage.setItem('site_yle_v1', f.id === 'oma' ? f.u : f.id); } catch (_) {}
    const w = stageWin(); if (w) w.Stage.live.set(f); paintFeed();
  }
  function paintFeed() {
    $('[data-srcs]').innerHTML = SITE.streams.map(function (x) { return '<button data-src="' + x.id + '" aria-pressed="' + (x.id === feed.id) + '">' + x.n + '</button>'; }).join('');
    $('[data-fn]').textContent = feed.n; $('[data-sm]').textContent = it().s === 'ostetav' ? 'Ostetava video punktid on joonistatud toodete küljes, seepärast ülekannet siin all ei ole.' : note; $('[data-snd]').setAttribute('aria-pressed', String(sound)); $('[data-snd]').textContent = sound ? 'Heli sees' : 'Heli väljas';
  }

  function src() { const x = it(); return x.k === 'mang' ? 'mangud/' + x.s + SITE.ext + '?' + q() + '&ainult=mang' + (x.o && opt && opt !== x.o[0][0] ? '&skin=' + opt : '') + lg() : x.k === 'video' ? 'vaade/video' + SITE.ext + '?f=' + x.s + '&o=' + opt + '&' + q() + lg() : x.k === 'special' ? 'vaade/' + x.s + SITE.ext + '?o=' + opt : onair() ? 'vaade/video' + SITE.ext + '?f=' + x.s + '&' + q() : 'vaade/banner' + SITE.ext; }
  function load(swap) {
    const w = onair() && stageWin();
    if (w && frame.children.length === 1) { w.Stage.play(it().s, opt, Brand.get()); return; }   // ülekanne jookseb edasi
    const my = ++seq, old = Array.from(frame.children), f = document.createElement('iframe');
    if (swap) { old.forEach(function (c) { c.remove(); }); frame.classList.remove('is-ready'); }
    f.title = it().n; f.src = src(); f.allow = 'fullscreen'; frame.appendChild(f);
    f.onload = function () {
      try { // sama lehe raamis: Esc ja hiire liikumine jõuavad ka kestani
        f.contentWindow.focus();
        f.contentWindow.addEventListener('keydown', function (e) { if (e.key === 'Escape') { open(''); present(false); } });
        f.contentWindow.addEventListener('mousemove', awake, { passive: true });
        f.contentWindow.onLive = function (st) { note = st === 'viga' ? feed.n + ' ei avane. Näitan joonistatud stseeni.' : st === 'avaneb' ? 'Ülekanne avaneb' : ''; if (st === 'vaigistatud') sound = false; if (st === 'otse' && sound) f.contentWindow.Stage.live.sound(true); paintFeed(); };
      } catch (_) {}
      safe();
      setTimeout(function () { if (my !== seq) return; f.classList.add('on'); frame.classList.add('is-ready'); setTimeout(function () { old.forEach(function (c) { c.remove(); }); }, 320); }, 90);
    };
  }
  // telefon külili: mäng täidab kogu lehe, päis ja riba tulevad tagasi, kui telefon püsti pöörata
  const lying = matchMedia('(orientation: landscape) and (max-height: 500px) and (pointer: coarse)');
  function safe() {   // sälgu laius raami sisse, sest iframe seda ise ei tea
    const c = getComputedStyle($('.stage')), full = document.body.classList.contains('is-full');
    Array.from(frame.children).forEach(function (f) { try { const st = f.contentDocument.documentElement.style; st.setProperty('--sal', full ? c.paddingLeft : '0px'); st.setProperty('--sar', full ? c.paddingRight : '0px'); } catch (_) {} });
  }
  function fit() {
    const full = lying.matches && it().k === 'mang'; document.body.classList.toggle('is-full', full); if (full) open('');
    const r = $('.stage').getBoundingClientRect(), x = it(); let w, h;
    if (full) {   // Angry Kremlins ulatub servast servani, teised mängud jäävad sälgu kõrvale
      const c = getComputedStyle($('.stage')), l = parseFloat(c.paddingLeft) || 0, rr = parseFloat(c.paddingRight) || 0, edge = x.s === 'angry-kremlins';
      frame.style.cssText = 'left:' + (edge ? 0 : l) + 'px;top:0;width:' + (r.width - (edge ? 0 : l + rr)) + 'px;height:' + r.height + 'px;transform:none;border-radius:0'; safe(); return;
    }
    if (x.k === 'banner' && !onair()) { const p = x.z; w = p[0]; h = p[1]; if (small() && w > r.width) { w = r.width - 32; h = 420; } }
    else if (onair()) { w = Math.min(1280, r.width, r.height * 16 / 9); h = w * 9 / 16; }
    else if (small()) { w = r.width; h = r.height; }
    else if (phone) { w = 390; h = 780; }
    else { w = Math.min(1180, r.width - 48); h = r.height; }
    const k = small() && x.k === 'mang' ? 1 : Math.min(1, r.height / h, r.width / w);
    frame.style.cssText = 'width:' + w + 'px;height:' + h + 'px;transform:scale(' + k + ') translate(-50%,-50%);border-radius:' + (small() ? 0 : x.k === 'mang' && phone ? 34 : x.k === 'banner' && !onair() ? 4 : 16) + 'px';
    document.body.classList.toggle('is-wide', x.k !== 'mang' || !phone);
  }
  function paint() {
    const x = it(), g = group();
    $$('[data-n]').forEach(function (e) { e.textContent = x.n; }); $('[data-t]').textContent = x.t; $('[data-c]').textContent = (g.indexOf(x) + 1) + '/' + g.length;
    $$('[data-k]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.k === x.k)); });
    $('[data-view]').hidden = x.k !== 'mang'; $('[data-open="brand"]').hidden = x.k === 'banner' || x.k === 'special'; $('[data-open="src"]').hidden = !onair(); paintFeed();
    $('[data-vi]').innerHTML = phone ? '<rect x="3.5" y="5" width="17" height="11.500" rx="1.800"/><path d="M9 19.500h6"/>' : '<rect x="7" y="3.500" width="10" height="17" rx="2.200"/><path d="M11 17.500h2"/>';
    const vs = x.o ? x.o.map(function (o) { return '<button data-o="' + o[0] + '" aria-pressed="' + (o[0] === opt) + '">' + o[1] + '</button>'; }).join('') : '';
    $$('[data-vars]').forEach(function (e) { e.innerHTML = vs; e.hidden = !vs; });
    // own: oma mäng, mitte müügiks: ainult kirjeldus, ilma pakkumise nuputa
    document.querySelectorAll('[data-ask]').forEach(function (e) { e.hidden = !!x.own; });
    if (x.own) { $('[data-open="brand"]').hidden = true; $('[data-info]').innerHTML = '<div><dt>Mis see on</dt><dd>' + x.t + '</dd></div><div><dt>Kestus</dt><dd>' + x.time + '</dd></div>'; }
    else $('[data-info]').innerHTML = '<div><dt>Mis see on</dt><dd>' + x.t + '</dd></div><div><dt>Sobib</dt><dd>' + x.fit + '</dd></div><div><dt>Sinu jaoks muudame</dt><dd>' + x.sees + '</dd></div><div><dt>Kestus</dt><dd>' + x.time + '</dd></div>' + (x.k === 'mang' && !x.b ? '<div><dt>Kujundus</dt><dd>näidis, sinu oma joonistame eraldi</dd></div>' : '') + (x.k === 'mang' ? '<div><dt>Vorm</dt><dd>demo, andmeid ei saadeta kuhugi</dd></div>' : '');
    $('[data-list]').innerHTML = g.map(function (y) { return '<button data-i="' + ITEMS.indexOf(y) + '"' + (y === x ? ' aria-current="true"' : '') + '>' + (y.k === 'mang' ? '<img loading="lazy" alt="" src="assets/mangud/' + y.s + '.webp">' : '') + y.n + '</button>'; }).join('');
    const b = Brand.get(); $('[data-lt]').textContent = b.logo ? 'Vaheta logo' : 'Lisa logo'; $('[data-bn]').textContent = Brand.isCustom() ? b.name : 'Pane oma bränd'; $('[data-c1]').value = b.c1; $('[data-c2]').value = b.c2;
    if (document.activeElement !== $('[data-name]')) $('[data-name]').value = Brand.isCustom() ? b.name : '';
    $('[data-sw]').innerHTML = Brand.swatches();
    const c = window.qrcode(0, 'M'); c.addData(link(true)); c.make(); $('[data-qr]').innerHTML = c.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  }
  function link(solo) { const x = it(); return LIVE + (x.k === 'mang' ? 'mangud/' + x.s + '?' : 'naidised?n=' + x.s + '&') + q() + (solo && x.k === 'mang' ? '&ainult=mang' : '') + (x.k === 'mang' && x.o && opt && opt !== x.o[0][0] ? '&skin=' + opt : '') + (onair() && !feed.stream && feed.id !== 'fail' && feed !== SITE.streams[0] ? '&yle=' + encodeURIComponent(feed.id === 'oma' ? feed.u : feed.id) : ''); }
  function go(n, want) { i = n; phone = !it().w; opt = it().o ? (it().o.some(function (o) { return o[0] === want; }) ? want : it().o[0][0]) : ''; try { history.replaceState(null, '', location.pathname + '?n=' + it().s); } catch (_) {} document.title = it().n + ' | Mängitav reklaam'; fit(); paint(); load(true); }
  function step(d) { const g = group(), n = g[(g.indexOf(it()) + d + g.length) % g.length]; go(ITEMS.indexOf(n)); }
  function open(name) {
    $$('[data-pop]').forEach(function (p) { p.hidden = !(p.dataset.pop === name && p.hidden); });
    $$('[data-open]').forEach(function (b) { const p = $('[data-pop="' + b.dataset.open + '"]'); b.setAttribute('aria-expanded', String(!p.hidden)); if (!p.hidden && name !== 'list') { const r = b.getBoundingClientRect(); const fr = frame.getBoundingClientRect(), beside = fr.right + 20; p.style.left = Math.max(16, Math.min(innerWidth - p.offsetWidth - 16, beside + p.offsetWidth + 16 < innerWidth ? beside : name === 'brand' ? r.left : r.right - p.offsetWidth / 2)) + 'px'; } });
    if (name === 'brand' && !$('[data-pop="brand"]').hidden && !small()) $('[data-name]').focus();
  }
  document.addEventListener('click', function (e) {
    const t = function (s) { return e.target.closest(s); }; let b;
    if ((b = t('[data-open]'))) return open(b.dataset.open);
    if ((b = t('[data-go]'))) { open(''); return step(Number(b.dataset.go)); }
    if ((b = t('[data-i]'))) { open(''); return go(Number(b.dataset.i)); }
    if ((b = t('[data-k]'))) { const keep = b.closest('.pop'); if (!keep) open(''); return go(ITEMS.findIndex(function (x) { return x.k === b.dataset.k; })); }
    if ((b = t('[data-p]'))) { const p = b.dataset.p.split('-'); clearTimeout(tm); return Brand.set({ c1: p[0], c2: p[1], name: $('[data-name]').value }); }
    if (t('[data-view]')) { phone = !phone; fit(); paint(); return; }
    if ((b = t('[data-o]'))) { const was = onair(); opt = b.dataset.o; fit(); paint(); load(was !== onair()); return; }
    if ((b = t('[data-src]'))) return setFeed(preset(b.dataset.src));
    if (t('[data-snd]')) { sound = !sound; const w = stageWin(); if (w) sound = w.Stage.live.sound(sound) && sound; return paintFeed(); }
    if (t('[data-cap]')) {
      navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: false, selfBrowserSurface: 'exclude' }).then(function (st) {
        st.getVideoTracks()[0].addEventListener('ended', function () { if (feed.stream === st) setFeed(SITE.streams[0]); }); setFeed({ id: 'aken', n: 'Jagatud aken', stream: st });
      }, function () {}); return;
    }
    if (t('[data-present]')) { open(''); return present(!document.body.classList.contains('is-present')); }
    if (t('[data-reset]')) { $('[data-name]').value = ''; return Brand.set(Object.assign({}, SITE.defaultBrand)); }
    if (t('[data-ask]')) { location.href = 'mailto:' + SITE.email + '?subject=' + encodeURIComponent('Pakkumise soov: ' + it().n) + '&body=' + encodeURIComponent('Tere!\n\nSoovin pakkumist: ' + it().n + '\nNäidis: ' + link()); return; }
    if ((b = t('[data-copy]'))) { const done = function () { b.textContent = 'Kopeeritud'; setTimeout(function () { b.textContent = 'Kopeeri link'; }, 1600); }; if (navigator.clipboard) navigator.clipboard.writeText(link() + lg()).then(done, function () { prompt('Kopeeri link:', link()); }); else prompt('Kopeeri link:', link()); return; }
    if (!t('[data-pop]')) open('');
  });
  let wake;
  function present(on) {
    const el = document.documentElement; document.body.classList.toggle('is-present', on);
    $('[data-present]').setAttribute('aria-pressed', String(on)); $('[data-present]').dataset.tip = on ? 'Lõpeta esitlus' : 'Esitle';
    if (on && el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(function () {}); else if (!on && document.fullscreenElement) document.exitFullscreen();
    setTimeout(fit, 60);
  }
  function awake() { document.body.classList.add('is-awake'); clearTimeout(wake); wake = setTimeout(function () { document.body.classList.remove('is-awake'); }, 1800); }
  let blob = '';
  document.addEventListener('submit', function (e) {
    if (!e.target.matches('[data-url]')) return; e.preventDefault(); const u = clean(e.target.elements.u.value);
    if (/youtu\.?be|vimeo|twitch|facebook/i.test(u)) { note = 'Sellelt lehelt ei saa videot otse võtta. Ava see eraldi aknas ja vajuta „Näita teist akent“.'; return paintFeed(); }
    if (!u) { note = 'Kleebi kogu aadress, see algab https://'; return paintFeed(); }
    setFeed({ id: 'oma', n: 'Oma voog', u: u });
  });
  document.addEventListener('change', function (e) {
    if (e.target.matches('[data-file]')) { const f = e.target.files[0]; if (f) { if (blob) URL.revokeObjectURL(blob); blob = URL.createObjectURL(f); setFeed({ id: 'fail', n: f.name.slice(0, 24), u: blob }); } e.target.value = ''; return; }
    if (!e.target.matches('[data-logo]') || !e.target.files[0]) return;
    Brand.readLogo(e.target.files[0], function (err) { $('[data-lm]').textContent = err; }); e.target.value = '';
  });
  document.addEventListener('input', function (e) { if (e.target.matches('[data-logo]')) return; const p = {}; if (e.target.matches('[data-name]')) p.name = e.target.value; else if (e.target.matches('[data-c1]')) p.c1 = e.target.value; else if (e.target.matches('[data-c2]')) p.c2 = e.target.value; clearTimeout(tm); tm = setTimeout(function () { Brand.set(p); }, 350); });
  document.addEventListener('mousemove', awake);
  document.addEventListener('keydown', function (e) { if (e.target.matches('input')) return; if (it().k !== 'mang') { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); } if (e.key === 'Escape') { open(''); present(false); } });
  document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement) present(false); else setTimeout(fit, 60); });
  window.addEventListener('blur', function () { setTimeout(function () { if (document.activeElement && document.activeElement.tagName === 'IFRAME') open(''); }, 0); });
  addEventListener('resize', fit); Brand.onChange(function () { paint(); if (it().k !== 'banner') load(); });
  if (!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia)) $('[data-cap]').hidden = true;
  if (document.fonts) document.fonts.ready.then(fit);
  go(i, ask.get('skin'));   // jagatud link avab sama variandi
})();
