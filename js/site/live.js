/*
 * Ülekanne reklaami all: otsevoog (.m3u8), videofail, jagatud aken või joonistatud stseen.
 *   const live = Live.mount(wrap, onState); live.set({ id, u | stream }); live.scene(true); live.sound(on)
 * Üks <video> elab kogu aja, nii et reklaamiformaadi vahetamine pilti ei katkesta.
 */
(function (window) {
  'use strict';
  let lib = null;
  function hls() {
    return lib || (lib = new Promise(function (ok, no) { const s = document.createElement('script'); s.src = 'js/vendor/hls.light.min.js'; s.onload = function () { ok(window.Hls); }; s.onerror = function () { lib = null; no(); }; document.head.appendChild(s); }));
  }
  function mount(wrap, onState) {
    wrap.innerHTML = '<video class="live" muted autoplay playsinline loop></video><div class="live__scene"></div><p class="live__wait">Ülekanne avaneb</p>';
    const v = wrap.querySelector('video'), scene = wrap.querySelector('.live__scene');
    let h = null, seq = 0, timer = 0, failed = false, forced = false, cur = null, tries = 0;
    v.muted = true;
    const say = function (state) { if (onState) onState(state, cur); };
    function drawn() { return forced || failed || Boolean(cur && cur.id === 'stseen'); }
    function paint() {
      const d = drawn(); if (d && !scene.firstChild) scene.innerHTML = window.stageScene();
      wrap.classList.toggle('is-scene', d); wrap.classList.toggle('is-live', !d && v.readyState > 2);
    }
    function fail(my) { if (my !== seq) return; clearTimeout(timer); if (h) { h.destroy(); h = null; } failed = true; paint(); say('viga'); }
    function play() { const p = v.play(); if (p) p.catch(function () { if (!v.muted) { v.muted = true; v.play().catch(function () {}); say('vaigistatud'); } }); }
    v.addEventListener('playing', function () { clearTimeout(timer); failed = false; paint(); say('otse'); });
    v.addEventListener('error', function () { if (v.getAttribute('src') && !h) fail(seq); });

    function set(src) {
      const my = ++seq; cur = src; failed = false; tries = 0; clearTimeout(timer);
      if (h) { h.destroy(); h = null; } v.pause(); v.srcObject = null; v.removeAttribute('src'); v.load(); paint();
      if (src.id === 'stseen') { say('otse'); return; }
      say('avaneb'); timer = setTimeout(function () { fail(my); }, 14000);
      if (src.stream) { v.srcObject = src.stream; play(); return; }
      if (!/\.m3u8(\?|$)/i.test(src.u)) { v.src = src.u; play(); return; }
      hls().then(function (Hls) {
        if (my !== seq) return;
        if (!Hls || !Hls.isSupported()) { if (v.canPlayType('application/vnd.apple.mpegurl')) { v.src = src.u; play(); } else fail(my); return; }
        h = new Hls({ capLevelToPlayerSize: true, maxBufferLength: 20, backBufferLength: 10 }); h.loadSource(src.u); h.attachMedia(v);
        h.on(Hls.Events.MANIFEST_PARSED, play);
        h.on(Hls.Events.ERROR, function (_, d) {
          if (!d.fatal || my !== seq) return; tries += 1;
          if (tries > 3 || /^manifest/.test(d.details)) fail(my); else if (d.type === Hls.ErrorTypes.MEDIA_ERROR) h.recoverMediaError(); else setTimeout(function () { if (my === seq && h) h.startLoad(); }, 800 * tries);
        });
      }, function () { fail(my); });
    }
    return { set: set, scene: function (on) { forced = Boolean(on); paint(); }, sound: function (on) { v.muted = !on; if (on) play(); return !v.muted; }, video: v };
  }
  window.Live = { mount: mount };
})(window);
