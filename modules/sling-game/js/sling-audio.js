/* SlingAudio: helid mootori sündmustele.
 * Seni sünteesitud kohatäitjad (WebAudio), failid asendavad need võtme kaupa.
 * SlingAudio.create({ sounds: { 'break:glass': 'snd/glass.ogg', ... }, volume: 0.7 })
 *   -> { onEvent(type, d), unlock(), setMuted(bool), isMuted(), play(key, gain) }
 * Võtmed: pull, launch, ability, blast, hit:wood|glass|stone|fixed, break:wood|glass|stone,
 *         target:hit, target:down, won, lost
 */
(function (root) {
  'use strict';
  function create(opts) {
    opts = opts || {};
    var AC = root.AudioContext || root.webkitAudioContext;
    var ctx = null, master = null, buffers = {}, noise = null, lastHit = {};
    var muted = false;
    try { muted = root.localStorage.getItem('sling:muted') === '1'; } catch (e) {}

    function init() {
      if (ctx || !AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : (opts.volume == null ? 0.7 : opts.volume);
      master.connect(ctx.destination);
      var len = ctx.sampleRate, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      var seed = 7;
      for (var i = 0; i < len; i++) { seed = (seed * 16807) % 2147483647; d[i] = seed / 1073741823.5 - 1; }
      noise = buf;
      Object.keys(opts.sounds || {}).forEach(function (k) {
        fetch(opts.sounds[k]).then(function (r) { return r.arrayBuffer(); })
          .then(function (ab) { return ctx.decodeAudioData(ab); })
          .then(function (b) { buffers[k] = b; })
          .catch(function () {});
      });
    }

    function env(g, t, a, peak, dec) {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
    }
    function tone(type, f0, f1, dur, peak, delay) {
      var t = ctx.currentTime + (delay || 0), o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, t);
      if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      env(g, t, 0.005, peak, dur); o.connect(g); g.connect(master);
      o.start(t); o.stop(t + dur + 0.05);
    }
    function burst(freq, q, dur, peak, type) {
      var t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise; s.playbackRate.value = 0.8 + Math.random() * 0.4;
      f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q;
      env(g, t, 0.003, peak, dur); s.connect(f); f.connect(g); g.connect(master);
      s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
    }

    // kohatäitjad
    var SYNTH = {
      'pull': function (k) { tone('triangle', 180, 260, 0.18, 0.15 * k); },
      'launch': function (k) { burst(900, 0.7, 0.25, 0.35 * k, 'highpass'); tone('sine', 420, 140, 0.2, 0.2 * k); },
      'ability': function (k) { tone('square', 500, 1200, 0.12, 0.12 * k); },
      'blast': function (k) { burst(140, 0.6, 0.9, 1 * k, 'lowpass'); tone('sine', 90, 30, 0.6, 0.6 * k); },
      'hit:wood': function (k) { burst(600, 4, 0.08, 0.5 * k); tone('triangle', 220, 160, 0.08, 0.15 * k); },
      'hit:glass': function (k) { tone('sine', 2400, 2200, 0.12, 0.15 * k); tone('sine', 3300, 3100, 0.1, 0.08 * k); },
      'hit:stone': function (k) { burst(250, 3, 0.1, 0.6 * k); },
      'hit:fixed': function (k) { burst(250, 3, 0.1, 0.5 * k); },
      'break:wood': function (k) { burst(500, 1.5, 0.25, 0.7 * k); tone('triangle', 180, 90, 0.2, 0.2 * k); },
      'break:glass': function (k) { burst(4500, 1, 0.35, 0.5 * k, 'highpass'); for (var i = 0; i < 4; i++) tone('sine', 2500 + i * 700, 0, 0.15, 0.06 * k, i * 0.03); },
      'break:stone': function (k) { burst(180, 1, 0.45, 0.9 * k, 'lowpass'); },
      'target:hit': function (k) { tone('sawtooth', 320, 220, 0.15, 0.12 * k); },
      'target:down': function (k) { tone('sawtooth', 380, 90, 0.45, 0.2 * k); burst(800, 1, 0.2, 0.3 * k); },
      'won': function (k) { [523, 659, 784, 1047].forEach(function (f, i) { tone('triangle', f, 0, 0.25, 0.25 * k, i * 0.12); }); },
      'lost': function (k) { [392, 330, 262].forEach(function (f, i) { tone('triangle', f, f * 0.97, 0.3, 0.22 * k, i * 0.18); }); }
    };

    function play(key, gain) {
      if (!ctx || muted) return;
      var k = gain == null ? 1 : Math.max(0.05, Math.min(1, gain));
      if (buffers[key]) {
        var s = ctx.createBufferSource(), g = ctx.createGain();
        s.buffer = buffers[key]; g.gain.value = k; s.connect(g); g.connect(master); s.start();
      } else if (SYNTH[key]) SYNTH[key](k);
    }
    // sama heli kõige rohkem kord 60 ms jooksul (virn kukub korraga)
    function throttled(key, gain) {
      var now = ctx ? ctx.currentTime : 0;
      if (lastHit[key] && now - lastHit[key] < 0.06) return;
      lastHit[key] = now; play(key, gain);
    }

    function onEvent(type, d) {
      if (!ctx) return;
      switch (type) {
        case 'pull': play('pull'); break;
        case 'launch': play('launch'); break;
        case 'ability': if (d.ability !== 'bomb') play('ability'); break;
        case 'blast': play('blast'); break;
        case 'hit': throttled(d.kind === 'target' ? 'target:hit' : 'hit:' + d.mat, d.strength / 60); break;
        case 'break': throttled('break:' + d.mat, 1); break;
        case 'targetDown': throttled('target:down', 1); break;
        case 'won': play('won'); break;
        case 'lost': play('lost'); break;
      }
    }

    return {
      onEvent: onEvent, play: play,
      unlock: function () { init(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
      setMuted: function (m) {
        muted = !!m;
        try { root.localStorage.setItem('sling:muted', muted ? '1' : '0'); } catch (e) {}
        if (master) master.gain.value = muted ? 0 : (opts.volume == null ? 0.7 : opts.volume);
      },
      isMuted: function () { return muted; }
    };
  }
  root.SlingAudio = { create: create };
})(typeof window !== 'undefined' ? window : globalThis);
