/* Angry Kremlinsi kest. Ehitab avaekraani, tasemete valiku, HUD-i, pausi ja lõpuakna ning käivitab mootori.
 * Vajab: Matter, Sling, SlingAudio, SLING_LEVELS. Seaded: window.SLING_SHELL = { sprites: {}, sounds: {} } (valikuline).
 */
document.addEventListener('DOMContentLoaded', function () {
  var HTML = '<div id="game"></div>\n' +
    '\n' +
    '<div id="hud">\n' +
    '  <button id="pauseB" aria-label="Paus">❚❚</button>\n' +
    '  <div class="box"><span id="lvlName"></span><span id="shots"></span></div>\n' +
    '  <span class="sp"></span>\n' +
    '  <div class="box" id="score">0</div>\n' +
    '</div>\n' +
    '<div id="hint"></div>\n' +
    '\n' +
    '<div class="screen on" id="title">\n' +
    '  <div class="card">\n' +
    '    <h1>Angry Kremlins</h1>\n' +
    '    <p>Tõmba ragulkat, lase lahti ja lõhu kindlus.</p>\n' +
    '    <p class="rot">Laiemalt on parem: pööra telefon.</p>\n' +
    '    <div class="acts"><button class="main" id="startB">Mängi</button></div>\n' +
    '    <div class="acts"><button id="muteB" aria-label="Heli">🔊</button></div>\n' +
    '  </div>\n' +
    '</div>\n' +
    '\n' +
    '<div class="screen" id="select">\n' +
    '  <div class="card">\n' +
    '    <h2>Vali tase</h2>\n' +
    '    <p id="totalStars"></p>\n' +
    '    <div id="levels"></div>\n' +
    '    <div class="acts"><button id="backTitle">Tagasi</button></div>\n' +
    '  </div>\n' +
    '</div>\n' +
    '\n' +
    '<div class="screen" id="pause">\n' +
    '  <div class="card">\n' +
    '    <h2>Paus</h2>\n' +
    '    <div class="acts" style="flex-direction:column">\n' +
    '      <button class="main" id="resumeB">Jätka</button>\n' +
    '      <button id="restartB">Alusta tase uuesti</button>\n' +
    '      <button id="toSelect1">Tasemed</button>\n' +
    '      <button id="muteB2">Heli</button>\n' +
    '    </div>\n' +
    '  </div>\n' +
    '</div>\n' +
    '\n' +
    '<div class="screen" id="end">\n' +
    '  <div class="card">\n' +
    '    <h2 id="endT"></h2>\n' +
    '    <div class="stars" id="endStars"><span>★</span><span>★</span><span>★</span></div>\n' +
    '    <p id="endS"></p>\n' +
    '    <div class="acts">\n' +
    '      <button id="toSelect2">Tasemed</button>\n' +
    '      <button id="againB">Uuesti</button>\n' +
    '      <button class="main" id="nextB">Järgmine</button>\n' +
    '    </div>\n' +
    '  </div>\n' +
    '</div>\n' +
    '';
  document.body.insertAdjacentHTML('afterbegin', HTML);
  var CFG = window.SLING_SHELL || {};
  var $ = function (id) { return document.getElementById(id); };
  var LEVELS = window.SLING_LEVELS;
  var q = new URLSearchParams(location.search);
  var direct = q.get('tase') ? Math.max(0, Math.min(LEVELS.length - 1, +q.get('tase') - 1)) : null;
  var hintShown = {};

  // Oma helid: { 'launch': 'snd/launch.ogg', 'break:glass': 'snd/glass.ogg', ... }
  var audio = SlingAudio.create({ sounds: CFG.sounds || {} });

  var api = Sling.mount($('game'), {
    levels: LEVELS,
    level: direct || 0,
    audio: audio,
    storageKey: 'angry-kremlins:best',
    intro: q.get('intro') !== '0',
    // Oma pildid: vt README.md
    sprites: CFG.sprites || {},
    characters: CFG.characters || {},
    onEvent: onEvent
  });
  window.__api = api;

  function show(id) {
    ['title', 'select', 'pause', 'end'].forEach(function (s) { $(s).classList.toggle('on', s === id); });
    $('hud').style.display = id ? 'none' : 'flex';
    api.pause(!!id);
    if (id) $('hint').style.display = 'none';
  }
  function hint(txt, key) {
    if (key && hintShown[key]) return;
    if (key) hintShown[key] = 1;
    $('hint').textContent = txt; $('hint').style.display = txt ? 'block' : 'none';
  }

  function unlocked(i, best) { return i === 0 || (best[i - 1] || 0) > 0 || q.get('koik') === '1'; }

  function buildSelect() {
    var best = api.getState().best, box = $('levels'), tot = 0;
    box.innerHTML = '';
    LEVELS.forEach(function (l, i) {
      var b = document.createElement('button'), st = best[i] || 0, open = unlocked(i, best);
      tot += st;
      b.disabled = !open;
      b.innerHTML = '<span>' + (open ? i + 1 : '🔒') + '</span><small></small><span class="st">' + '★★★'.slice(0, st) + '</span>';
      b.querySelector('small').textContent = l.name || '';
      b.onclick = function () { play(i); };
      box.appendChild(b);
    });
    $('totalStars').textContent = 'Tähti kokku ' + tot + ' / ' + LEVELS.length * 3;
  }

  function play(i) { api.loadLevel(i); show(null); }

  function onEvent(type, d) {
    (window.__ev = window.__ev || []).push(type);
    if (type === 'load') {
      $('lvlName').textContent = (d.level + 1) + '. ' + d.name;
      hint(d.level === 0 ? 'Tõmba ragulkast tagasi ja lase lahti' : '', d.level === 0 ? 'aim' : null);
    }
    if (type === 'launch') hint('');
    if (type === 'ready' && api.game.cfg.projectiles[d.type].ability) hint('Puuduta lennu ajal: ' + abilityName(api.game.cfg.projectiles[d.type].ability), 'ab:' + d.type);
    if (type === 'ability') hint('');
    if (type === 'won' || type === 'lost') setTimeout(function () { endScreen(type === 'won', d); }, 900);
  }
  function abilityName(a) { return { split: 'jaguneb kolmeks', boost: 'kiirendab', bomb: 'plahvatab' }[a] || a; }

  function endScreen(won, d) {
    var st = api.getState(), last = st.level >= LEVELS.length - 1;
    $('endT').textContent = won ? 'Tase läbitud' : 'Kuulid said otsa';
    $('endS').textContent = d.score + ' punkti' + (won && st.best[st.level] > d.stars ? ' (parim ' + st.best[st.level] + ' ★)' : '');
    var spans = $('endStars').children;
    for (var i = 0; i < 3; i++) spans[i].classList.remove('got');
    $('endStars').style.display = won ? 'block' : 'none';
    if (won) for (var k = 0; k < (d.stars || 0); k++) (function (k) { setTimeout(function () { spans[k].classList.add('got'); audio.play('target:hit', 0.6); }, 250 + k * 300); })(k);
    $('nextB').style.display = won && !last ? '' : 'none';
    $('againB').className = won && !last ? '' : 'main';
    show('end');
  }

  $('startB').onclick = function () { audio.unlock(); buildSelect(); show('select'); };
  $('backTitle').onclick = function () { show('title'); };
  $('pauseB').onclick = function () { show('pause'); };
  $('resumeB').onclick = function () { show(null); };
  $('restartB').onclick = $('againB').onclick = function () { api.reset(); show(null); };
  $('toSelect1').onclick = $('toSelect2').onclick = function () { buildSelect(); show('select'); };
  $('nextB').onclick = function () { api.next(); show(null); };
  function muteLabel() { var m = audio.isMuted(); $('muteB').textContent = m ? '🔇' : '🔊'; $('muteB2').textContent = m ? 'Heli sisse' : 'Heli välja'; }
  $('muteB').onclick = $('muteB2').onclick = function () { audio.unlock(); audio.setMuted(!audio.isMuted()); muteLabel(); };
  muteLabel();

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' || e.key === 'p') { if ($('pause').classList.contains('on')) show(null); else if ($('hud').style.display === 'flex') show('pause'); }
    if (e.key === 'r' && $('hud').style.display === 'flex') api.reset();
  });
  // vahelehelt lahkudes paus
  document.addEventListener('visibilitychange', function () { if (document.hidden && $('hud').style.display === 'flex') show('pause'); });

  setInterval(function () {
    if ($('hud').style.display !== 'flex') return;
    var s = api.getState();
    $('shots').textContent = '● '.repeat(s.shotsLeft).trim();
    $('score').textContent = s.score;
  }, 120);

  if (direct != null) show(null); else show('title');
});
