/* SlingAudio: helid mootori sündmustele.
 * Salvestatud helid on ühes failis (opts.sprite = 'snd/helid.mp3', kaart SPRITE, lõikab art/sound/cut.py), igal võtmel mitu varianti.
 * Enne faili laadimist ja puuduva võtme korral mängib sünteesitud kohatäitja. opts.sounds asendab üksikuid võtmeid.
 * SlingAudio.create({ sounds: { 'break:glass': 'snd/glass.ogg', ... }, volume: 0.7 })
 *   -> { onEvent(type, d), unlock(), setMuted(bool), isMuted(), play(key, gain), music(on), pauseMusic(bool) }
 * Taustamuusika: opts.music = url. Laaditakse alles pärast esimest puudutust, kordub 2 s risthajumisega,
 * vaikib korraks plahvatuse ja suure purunemise ajal ning pausi ajal on summutatud.
 * Võtmed: pull, launch, ability, ability:bonk|split|egg|boost, bonk, blast,
 *         hit:<materjal>, break:<materjal> (wood, glass, stone, fixed, brick, concrete, tv, speaker, wire, cage, sign, facade),
 *         target:hit, target:medal, target:down, target:down:soldier, target:down:boss, won, lost
 */
(function (root) {
  'use strict';
  // võti: [[algus s, pikkus s], ...] failis snd/helid.mp3
  var SPRITE = /*<SPRITE>*/{"truck:rev":[[0.3,1.506],[1.926,1.106]],"truck:go":[[3.152,3.206],[6.478,2.606]],"ui":[[9.204,0.206],[9.53,0.266]],"ui:main":[[9.916,0.366]],"ui:pop":[[10.402,0.406]],"pull":[[10.928,0.906],[11.954,0.906],[12.98,0.906]],"launch":[[14.006,0.456],[14.582,0.366],[15.068,0.306]],"hit:wood":[[15.494,0.356],[15.97,0.356],[16.446,0.356],[16.922,0.456],[17.498,0.406]],"break:wood":[[18.024,1.056],[19.2,0.926],[20.246,0.866],[21.232,1.106]],"hit:glass":[[22.458,0.316],[22.894,0.386],[23.4,0.176],[23.696,0.176]],"break:glass":[[23.992,1.206],[25.318,0.856],[26.294,0.796],[27.21,1.106]],"hit:stone":[[28.436,0.506],[29.062,0.506]],"break:stone":[[29.688,0.956],[30.764,1.176],[32.06,0.806],[32.986,0.816]],"hit:cage":[[33.922,0.45],[34.492,0.456],[35.068,0.456]],"break:cage":[[35.643,1.106],[36.869,1.056],[38.045,0.586]],"break:tv":[[38.751,0.706]],"blast":[[39.577,1.806],[41.503,1.906],[43.529,1.906],[45.555,1.906]],"ability:split":[[47.581,0.456],[48.157,0.436],[48.713,0.366]],"ability:egg":[[49.199,0.806],[50.125,0.746],[50.991,0.806]],"bonk":[[51.917,0.706],[52.743,0.706],[53.569,0.706],[54.395,0.806]],"target:down:soldier":[[55.321,0.726],[56.167,0.876],[57.163,0.626],[57.909,0.956]],"won":[[58.985,2.406],[61.511,2.106]],"lost":[[63.737,2.726],[66.583,2.706]],"truck:idle":[[69.529,3.25]]}/*</SPRITE>*/;
  // laenatud helid: [võti, kõrgus, valjus]
  var ALIAS = {
    'hit:crate': ['hit:wood', 1.1, 0.9], 'break:crate': ['break:wood', 1.08, 1], 'hit:sign': ['hit:wood', 1.25, 0.7], 'break:sign': ['break:wood', 1.25, 0.7], 'hit:facade': ['hit:wood', 0.8, 0.7], 'break:facade': ['break:wood', 0.85, 0.8],
    'hit:brick': ['hit:stone', 1.12, 0.9], 'break:brick': ['break:stone', 1.12, 1], 'hit:concrete': ['hit:stone', 0.82, 1], 'break:concrete': ['break:stone', 0.8, 1], 'hit:fixed': ['hit:stone', 0.95, 0.8],
    'hit:tv': ['hit:glass', 0.8, 0.9], 'hit:speaker': ['hit:wood', 0.9, 0.8], 'break:speaker': ['break:tv', 0.85, 0.9], 'hit:wire': ['hit:cage', 1.2, 0.6], 'break:wire': ['break:cage', 1.2, 0.7],
    'break:matr': ['break:wood', 1.3, 0.8], 'break:lumi': ['hit:stone', 0.7, 0.7], 'break:kohver': ['break:wood', 0.8, 0.8], 'break:valik': ['break:cage', 0.9, 0.8], 'break:maja': ['break:wood', 0.85, 0.9], 'break:majaT': ['break:wood', 1, 0.9], 'break:troll': ['break:tv', 0.9, 1], 'break:tel': ['break:cage', 1.25, 0.8], 'break:kohvrid': ['break:wood', 0.85, 0.8], 'break:taldrik': ['break:cage', 0.85, 1], 'break:myyk': ['break:wood', 1.1, 0.9], 'break:leping': ['break:glass', 0.85, 0.8], 'break:abi': ['break:wood', 0.9, 1], 'break:vabadus': ['break:stone', 1.3, 0.8],
    'hit:ground': ['hit:stone', 0.78, 0.85], 'hit:body': ['hit:wood', 0.72, 0.7], 'target:hit': ['hit:wood', 0.72, 0.7], 'target:medal': ['hit:cage', 1.35, 0.6],
    'target:down': ['target:down:soldier', 0.8, 0.95], 'target:down:boss': ['target:down:soldier', 0.6, 1.1]   // sama kiivrikolin, madalam
  };
  var STEADY = { won: 1, lost: 1, 'target:down:boss': 1 };   // meloodiad: kõrgust ei muudeta
  // Vastaste pobin: rütm, vokaalid ja kaashäälikute liik tulevad mulli tekstist, aga suu on kinni ja sõnadest aru ei saa. Kõik sünteesitud, kellegi häält ei jäljendata. Hääl: f põhitoon Hz, form kõneteede suurus,
  // rate kiirus, rough kähedus, vib värin, flat ühetoonilisus, long venitus, band raadiokõla, vow lemmikvokaalid
  var VOICE = {
    'foe-1': { f: 205, form: 1.12, rate: 1.2, rough: 0.15 }, 'foe-2': { f: 150, form: 0.98, rate: 0.9, rough: 0.3, vow: 'ouay' }, 'foe-3': { f: 128, form: 0.9, rate: 1, rough: 0.6 },
    'foe-4': { f: 138, form: 0.95, rate: 0.8, rough: 0.35, vow: 'oyea' }, 'foe-5': { f: 178, form: 1.08, rate: 0.95, rough: 0.1, flat: 0.45, g: 0.8 }, 'foe-6': { f: 118, form: 0.88, rate: 0.55, rough: 0.1, flat: 0.25, vib: 1, long: 1, vow: 'ooua' },
    'foe-7': { f: 135, form: 0.94, rate: 0.95, rough: 0.5, g: 0.75 }, 'foe-8': { f: 105, form: 0.86, rate: 0.7, rough: 0.7, flat: 0.5 }, 'foe-10': { f: 142, form: 0.96, rate: 0.72, rough: 0.45, band: 1, long: 1, vow: 'oaou' }, 'foe-9': { f: 262, form: 1.25, rate: 1.25, rough: 0.05, g: 0.62 },
    tv: { f: 225, form: 1.1, rate: 1.15, band: 1, flat: 0.7 }, speaker: { f: 165, form: 1, rate: 0.85, rough: 0.6, band: 1 }
  };
  var VOW = { a: [740, 1180], o: [470, 820], u: [330, 680], i: [300, 2300], y: [340, 1520], e: [520, 1850] };
  // silbi algus: [müra Hz, Q, kestus, valjus, pehme (i-libisemine), r-põrin]
  var CONS = [[2700, 1.6, 0.07, 0.5, 0, 0], [3600, 2, 0.06, 0.45, 1, 0], [1150, 1.3, 0.06, 0.5, 0, 0], [1800, 1, 0.018, 0.7, 0, 0], [500, 1, 0.02, 0.6, 0, 0], [0, 0, 0, 0, 1, 0], [0, 0, 0, 0, 0, 1], [0, 0, 0, 0, 0, 1], [2700, 1.6, 0.05, 0.4, 0, 1], [0, 0, 0, 0, 0, 0]];
  var LET = { 'aäая': 'a', 'oõöоё': 'o', 'uüую': 'u', 'iиіїй': 'i', 'yы': 'y', 'eэеє': 'e' }, CLS = [['sšzžcсшщзжцч', 0], ['hfхфгv', 2], ['kgtpdbктпдбґ', 3], ['rр', 6], ['mnlмнл', 5]];
  function letter(ch) { for (var k in LET) if (k.indexOf(ch) >= 0) return LET[k]; return null; }
  function onset(ch) { for (var i = 0; i < CLS.length; i++) if (CLS[i][0].indexOf(ch) >= 0) return CLS[i][1]; return 9; }
  // tekst -> silbid: [aeg s, pikkus s, vokaal, kaashääliku liik, rõhk, lause lõpp (0 | '.' | '!' | '?')]; aeg käib tähtede ilmumise taktis (cps tähte sekundis)
  function syllables(txt, cps, gap) {
    var T = txt.toLowerCase(), E = [], i, prev = -9, wordStart = true, on = 9;
    for (i = 0; i < T.length; i++) {
      var ch = T.charAt(i), v = letter(ch), t = i / cps;
      if (/[\s,.!?:;-]/.test(ch)) { if (E.length) { var L = E[E.length - 1]; if (!L[1]) L[1] = Math.max(0.06, t - L[0] - 0.015); if (/[.!?]/.test(ch)) L[5] = ch; else if (ch === ',') L[5] = L[5] || ','; } wordStart = true; on = 9; continue; }
      if (!v) { on = onset(ch); continue; }
      if (t - prev < gap && !(wordStart && t - prev > gap * 0.7)) continue;   // liiga tihe: jääb eelmise silbi sisse
      if (E.length && !E[E.length - 1][1]) E[E.length - 1][1] = Math.max(0.06, t - E[E.length - 1][0] - 0.012);
      E.push([t, 0, v, on, wordStart ? 1 : 0, 0]); prev = t; wordStart = false; on = 9;
    }
    if (E.length && !E[E.length - 1][1]) E[E.length - 1][1] = 0.16;
    return E;
  }
  // mood: '' | hit | near | hurt | last | gloat | idle; secs: teksti ilmumise aeg. Tagastab { stop, end }
  function babble(ac, dest, noise, t0, who, mood, secs, seed, txt) {
    var V = VOICE[who] || VOICE['foe-9'], sd = (seed || 1) * 7919 % 2147483647 || 1, rnd = function () { sd = sd * 16807 % 2147483647; return sd / 2147483647; };
    var fear = mood === 'last' ? 1.35 : mood === 'hit' || mood === 'hurt' || mood === 'near' || mood === 'fall' ? 1.2 : 1, laugh = mood === 'gloat';
    var out = ac.createGain(), f0 = V.f * fear * (who === 'foe-9' ? 0.88 + rnd() * 0.3 : 1), t = t0, end = t0 + Math.max(0.35, Math.min(1.9, secs)), nodes = [], head = out;
    if (V.band) { var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 1.1; out.gain.value = 1.5; out.connect(bp); bp.connect(dest); } else { var lp = ac.createBiquadFilter(), ns0 = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500 * V.form * fear; lp.Q.value = 0.4; ns0.type = 'peaking'; ns0.frequency.value = 270 * V.form; ns0.Q.value = 1; ns0.gain.value = 7; out.gain.value = 0.95 * (V.g || 1) * (fear > 1.3 ? 0.5 : fear > 1 ? 0.85 : 1); out.connect(lp); lp.connect(ns0); ns0.connect(dest); }   // kinnine suu ja ninakõla
    var step = (laugh ? 0.13 : V.long ? 0.3 : 0.125) / Math.sqrt(V.rate) / (fear > 1.3 ? 1.15 : 1), n = Math.max(2, Math.round((end - t0) / step)), stress = Math.floor(rnd() * Math.max(1, n - 1)), i = 0, SY = txt && !laugh ? syllables(txt, txt.length / secs, (V.long ? 0.27 : 0.12) / Math.sqrt(V.rate)) : null, vs = V.vow || 'aoeiyau';
    if (SY && SY.length) n = SY.length; else SY = null;
    for (; i < n; i++) {
      var pos = i / Math.max(1, n - 1), word = i % 4 === 3, len = step * (word ? 1.35 : 0.8 + rnd() * 0.35), last = i === n - 1;
      var c = laugh ? CONS[2] : CONS[Math.floor(rnd() * CONS.length)], v = VOW[laugh ? 'a' : last && !V.long && rnd() < 0.5 ? 'i' : vs[Math.floor(rnd() * vs.length)]], fl = V.flat || 1;
      var S = SY && SY[i]; if (S) { t = t0 + S[0]; len = S[1]; v = VOW[S[2]]; c = CONS[S[3]]; word = false; last = !!S[5] || last; if (S[4] && i % 3 === 0) stress = i; pos = (i % 7) / 6; }
      // kõnemeloodia: rõhk üles, lause lõpus alla; hirmuga üles
      var up = laugh ? 1.25 - pos * 0.45 : 1 + ((i === stress ? 0.32 : 0) + (rnd() - 0.5) * 0.18 + (fear > 1 ? 0.18 : -0.2) * pos + (S && S[5] === '?' ? 0.3 : S && S[5] === '!' ? 0.16 : 0)) * fl, f = f0 * up, ct = Math.min(c[2] * 0.8, len * 0.35), tv = t + ct, tvE = t + len * 0.94;
      if (c[3]) { var ns = ac.createBufferSource(), nf = ac.createBiquadFilter(), ng = ac.createGain(); ns.buffer = noise; nf.type = 'bandpass'; nf.frequency.value = c[0] * V.form; nf.Q.value = c[1]; ng.gain.setValueAtTime(0.0001, t); ng.gain.linearRampToValueAtTime(c[3] * 0.2, t + Math.min(0.012, c[2] / 2)); ng.gain.linearRampToValueAtTime(0.0001, t + c[2] + 0.02); ns.connect(nf); nf.connect(ng); ng.connect(head); ns.start(t, rnd() * 0.5, c[2] + 0.04); nodes.push(ns); }
      var o = ac.createOscillator(), o2 = ac.createOscillator(), mix = ac.createGain(), g = ac.createGain(), F1 = ac.createBiquadFilter(), F2 = ac.createBiquadFilter(), g2 = ac.createGain();
      o.type = 'sawtooth'; o2.type = 'square'; o.frequency.setValueAtTime(f * (last && !laugh ? 1.04 : 0.97), t); o.frequency.linearRampToValueAtTime(f * (last ? (fear > 1 ? 1.18 : 0.8) : 1.03), tvE); o2.frequency.setValueAtTime(f / 2, t); o2.frequency.linearRampToValueAtTime(f * 0.49, tvE);
      mix.gain.value = 0.4 * (V.rough || 0);
      F1.type = F2.type = 'bandpass'; F1.Q.value = 4; F2.Q.value = 7; F1.frequency.setValueAtTime(v[0] * V.form * (c[4] ? 0.6 : 0.85), t); F1.frequency.linearRampToValueAtTime(v[0] * V.form, tv + 0.045);
      F2.frequency.setValueAtTime(c[4] ? 2350 * V.form : v[1] * V.form * 0.85, t); F2.frequency.linearRampToValueAtTime(v[1] * V.form, tv + 0.055); g2.gain.value = 0.75;
      g.gain.setValueAtTime(0.0001, t); g.gain.setValueAtTime(0.0001, tv); g.gain.linearRampToValueAtTime(1, tv + 0.014); g.gain.setValueAtTime(0.9, Math.max(tv + 0.02, tvE - 0.04)); g.gain.linearRampToValueAtTime(0.0001, tvE);
      if (V.vib || c[5] || fear > 1.3) { var lf = ac.createOscillator(), lg = ac.createGain(); lf.frequency.value = c[5] ? 27 : fear > 1.3 ? 11 : 5.5; lg.gain.setValueAtTime(c[5] ? 0.45 : f * 0.035, t); if (c[5]) lg.gain.linearRampToValueAtTime(0, t + 0.09); lf.connect(lg); lg.connect(c[5] ? g.gain : o.frequency); lf.start(t); lf.stop(tvE); nodes.push(lf); }
      o.connect(F1); o.connect(F2); o2.connect(mix); mix.connect(F1); F2.connect(g2); F1.connect(g); g2.connect(g); g.connect(head); o.start(t); o.stop(tvE + 0.01); o2.start(t); o2.stop(tvE + 0.01); nodes.push(o, o2);
      t += len + (word && !laugh ? 0.05 : 0); if (!SY && t > end + 0.25) break; if (t > t0 + 3.2) break;
    }
    return { end: t, stop: function (at) { out.gain.cancelScheduledValues(at); out.gain.setValueAtTime(out.gain.value, at); out.gain.linearRampToValueAtTime(0, at + 0.05); nodes.forEach(function (x) { try { x.stop(at + 0.06); } catch (e) {} }); } };
  }
  // Salvestatud pobin: hääl -> [[algus failis, lõikekohad s ...], ...]. Lausele võetakse pidev lõik, mis kestab sama kaua kui tekst;
  // sõnavahede kohal vajub hääl hetkeks, nii et rütm tuleb tekstist. WHO: tegelane -> [hääl, kiirus ja kõrgus, valjus]
  var BANK = /*<BANK>*/{"kindral":[[73.019,0.03,0.18,0.42,0.59,0.82,1.01,1.4,1.55,1.74,1.94,2.21,2.62,3.12,3.49,4.04,4.12],[77.329,0.03,0.25,0.42,0.57,1.05,1.36,1.85,2.07,2.5,2.7,2.97,3.24,3.48,3.76],[81.279,0.03,0.23,0.68,0.86,1.42,1.73,2.04,2.23,2.38,2.69,3.32,3.5,3.67,3.82,4.0],[85.469,0.03,0.36,0.63,0.79,0.96,1.69,2.19,2.49,2.75,2.89,3.07,3.21,3.48,3.67,3.81,4.04,4.1]],"ametnik":[[89.759,0.03,0.33,0.58,0.73,3.62,3.93,4.09,4.12],[94.069,0.03,0.26,0.61,0.93,2.1,3.27,3.56,3.85,4.08],[98.339,0.03,0.21,0.55,0.73,1.09,1.47,1.68,1.88,2.04,2.69,3.0,3.28,3.44,3.6,3.77,3.91],[102.439,0.03,0.2,0.61,0.76,0.91,2.42,3.67,4.08,4.12]],"pealik":[[106.749,0.03,0.39,0.76,1.27,1.63,1.86,2.35,2.69,3.37,3.59,3.77],[110.709,0.03,0.52,0.92,1.44,1.59,1.75,1.99],[112.889,0.03,0.18,0.44,0.66,1.08,1.24,1.9,2.37,2.64,3.0,3.54,3.81]],"preester":[[116.889,0.03,0.56,0.77,1.65,1.84,2.79,3.29,4.12],[121.199,0.03,0.92,1.19,1.48,1.7,1.9,2.13,2.39,2.57,3.13,3.6,3.87,3.99],[125.379,0.03,0.65,0.9,2.95,3.61,4.12],[129.689,0.03,0.26,0.43,1.14,1.84,2.01,2.16,2.37,2.51,3.14,3.87,4.12]],"sodur":[[133.999,0.03,0.2,0.42,0.56,2.45,3.34],[137.529,0.03,0.39,0.68,0.96,1.2,1.74,2.12,2.74,3.15,3.3,3.51],[141.229,0.03,0.52,0.83,1.05,1.27,1.44,1.81,2.03,2.55,2.61],[144.029,0.03,0.46,0.82,3.59,4.0]],"uudised":[[148.219,0.03,0.26,0.54,0.8,1.03,1.25,1.42,1.58,1.8,2.0,2.17,2.39,2.83,3.07,3.25,3.4,3.58,3.72,3.94,4.12],[152.529,0.03,0.19,0.41,0.68,1.0,1.25,1.44,1.73,1.95,2.17,2.45,2.63,2.94,3.1,3.33,3.53,3.75,3.91,4.1],[156.819,0.03,0.33,0.61,0.82,1.09,1.25,1.43,1.65,1.9,2.13,2.28,2.57,2.82,2.97,3.12,3.26,3.43,3.64],[160.649,0.03,0.31,0.55,0.7,0.91,1.18,1.45,1.59,1.87,2.12,2.46,2.65,2.81,3.11,3.37,3.53]]}/*</BANK>*/;
  var WHO = { 'foe-1': ['ametnik', 1.14, 1], 'foe-2': ['kindral', 1.04, 1], 'foe-3': ['kindral', 0.94, 1.05], 'foe-4': ['ametnik', 0.92, 1], 'foe-5': ['pealik', 1.08, 1.1], 'foe-6': ['preester', 0.96, 1], 'foe-7': ['ametnik', 1.03, 1], 'foe-8': ['pealik', 0.88, 1.2], 'foe-9': ['sodur', 1.34, 1.1], 'foe-10': ['preester', 1.16, 1.1], tv: ['uudised', 1.14, 2], speaker: ['uudised', 1, 1.9] };
  var lastCut = {};
  function mumble(ac, dest, buf, off, t0, who, mood, secs, txt) {
    var W = WHO[who] || WHO['foe-9'], own = BANK[W[0]], L = own || BANK.kindral, fear = mood === 'last' ? 1.16 : mood === 'hit' || mood === 'hurt' || mood === 'near' || mood === 'fall' ? 1.09 : 1, rate = W[1] * fear, out = ac.createGain(), nodes = [], t = t0;
    if (!L) return null;
    if (who === 'tv' || who === 'speaker') { var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.9; out.connect(bp); bp.connect(dest); } else out.connect(dest);
    var cps = txt.length / secs, re = /[^.!?,:;]+[.!?,:;]*/g, m;
    while ((m = re.exec(txt))) {
      var ph = m[0], lead = ph.length - ph.replace(/^\s+/, '').length; ph = ph.slice(lead); if (!ph) continue;
      var ts = t0 + (m.index + lead) / cps, D = Math.max(0.28, ph.length / cps - 0.05), want = D * rate, best = null, tries = 0;
      // lähima pikkusega lõik; juhuslik valik parimate seast, eelmist ei korda
      for (var i = 0; i < L.length; i++) for (var a = 1; a < L[i].length - 1; a++) for (var b = a + 1; b < L[i].length; b++) { var d = L[i][b] - L[i][a]; if (d > want * 1.6 + 0.1) break; var sc = Math.abs(d - want) + Math.random() * 0.14 + (lastCut[W[0]] === i + ':' + a ? 1 : 0); if (!best || sc < best[0]) best = [sc, i, a, d]; }
      lastCut[W[0]] = best[1] + ':' + best[2];
      var s = ac.createBufferSource(), g = ac.createGain(), dur = Math.min(best[3], want * 1.25) / rate, up = /\?$/.test(ph) ? 1.1 : /!$/.test(ph) ? 1.04 : 0.95, lv = W[2] * (/!$/.test(ph) ? 1.15 : 1);
      s.buffer = buf; s.playbackRate.setValueAtTime(rate, ts); s.playbackRate.setValueAtTime(rate, ts + dur * 0.6); s.playbackRate.linearRampToValueAtTime(rate * up, ts + dur);   // küsimus üles, väide alla
      g.gain.setValueAtTime(0, ts); g.gain.linearRampToValueAtTime(lv, ts + 0.03);
      for (var q = 2; q < ph.length - 2; q++) if (ph.charAt(q) === ' ') { var tw = ts + q / cps; if (tw < ts + 0.08 || tw > ts + dur - 0.12) continue; g.gain.setValueAtTime(lv, tw - 0.03); g.gain.linearRampToValueAtTime(lv * 0.35, tw); g.gain.linearRampToValueAtTime(lv, tw + 0.035); }
      g.gain.setValueAtTime(lv, ts + dur - 0.06); g.gain.linearRampToValueAtTime(0, ts + dur);
      s.connect(g); g.connect(out); s.start(ts, L[best[1]][0] + off + L[best[1]][best[2]], dur * rate * 1.12 + 0.05); s.stop(ts + dur + 0.02); nodes.push(s); t = ts + dur;
    }
    return { end: t, stop: function (at) { out.gain.setValueAtTime(out.gain.value, at); out.gain.linearRampToValueAtTime(0, at + 0.05); nodes.forEach(function (x) { try { x.stop(at + 0.06); } catch (e) {} }); } };
  }
  function create(opts) {
    opts = opts || {};
    var AC = root.AudioContext || root.webkitAudioContext;
    var ctx = null, master = null, buffers = {}, noise = null, lastHit = {};
    var muted = false, mus = null, away = false;
    function wake() { if (ctx && !away && ctx.state !== 'running' && ctx.state !== 'closed') { var r = ctx.resume(); if (r && r.catch) r.catch(function () {}); } }
    try { muted = root.localStorage.getItem('sling:muted') === '1'; } catch (e) {}

    function init() {
      if (ctx || !AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : (opts.volume == null ? 0.7 : opts.volume);
      var lim = ctx.createDynamicsCompressor();   // suur purustus korraga: ei moonuta
      lim.threshold.value = -12; lim.knee.value = 10; lim.ratio.value = 5; lim.attack.value = 0.003; lim.release.value = 0.18;
      var outG = ctx.createGain(); outG.gain.value = 0.9; master.connect(lim); lim.connect(outG); outG.connect(ctx.destination);   // varu, et tipud ei lõikuks
      var len = ctx.sampleRate, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      var seed = 7;
      for (var i = 0; i < len; i++) { seed = (seed * 16807) % 2147483647; d[i] = seed / 1073741823.5 - 1; }
      noise = buf;
      musicInit();
      if (opts.sprite) fetch(opts.sprite).then(function (r) { return r.arrayBuffer(); }).then(function (ab) { return ctx.decodeAudioData(ab); }).then(function (b) {
        var ch = b.getChannelData(0), n = Math.min(ch.length, b.sampleRate * 0.25), i = 0; while (i < n && Math.abs(ch[i]) < 0.12) i++;   // märgisklõps kohal 0,05 s: mp3 algusvaikus on brauseriti erinev
        spr = { b: b, off: i < n ? i / b.sampleRate - 0.05 : 0 };
      }).catch(function () {});
      Object.keys(opts.sounds || {}).forEach(function (k) {
        fetch(opts.sounds[k]).then(function (r) { return r.arrayBuffer(); })
          .then(function (ab) { return ctx.decodeAudioData(ab); })
          .then(function (b) { buffers[k] = b; })
          .catch(function () {});
      });
    }

    // taustamuusika: oma heliliin (vali fail -> umbes neljandik), madalpääs pausiks, risthajumisega kordus
    var MUS_GAIN = 0.24, MUS_XF = 2.0;
    function musicInit() {
      if (!ctx || !opts.music || mus) return;
      mus = { on: true, buf: null, out: ctx.createGain(), duck: ctx.createGain(), lp: ctx.createBiquadFilter(), next: 0, timer: null };
      mus.lp.type = 'lowpass'; mus.lp.frequency.value = 18000; mus.out.gain.value = musicWanted ? MUS_GAIN : 0; mus.duck.gain.value = 1;
      mus.duck.connect(mus.lp); mus.lp.connect(mus.out); mus.out.connect(master);
      fetch(opts.music).then(function (r) { return r.arrayBuffer(); }).then(function (ab) { return ctx.decodeAudioData(ab); })
        .then(function (b) { mus.buf = b; mus.next = ctx.currentTime + 0.1; musicLoop(); }).catch(function () {});
    }
    function musicLoop() {   // järgmine kordus algab enne eelmise lõppu; mõlemad hajuvad MUS_XF sekundiga
      if (!mus || !mus.buf) return;
      var d = mus.buf.duration, t0 = mus.next, s = ctx.createBufferSource(), g = ctx.createGain(), first = !mus.started; mus.started = true;
      s.buffer = mus.buf; s.connect(g); g.connect(mus.duck);
      g.gain.setValueAtTime(first ? 1 : 0.0001, t0); if (!first) g.gain.linearRampToValueAtTime(1, t0 + MUS_XF);
      g.gain.setValueAtTime(1, t0 + d - MUS_XF); g.gain.linearRampToValueAtTime(0.0001, t0 + d);
      s.start(t0); s.stop(t0 + d + 0.05); mus.next = t0 + d - MUS_XF;
      mus.timer = setTimeout(musicLoop, Math.max(100, (mus.next - ctx.currentTime - 1) * 1000));
    }
    function duck(depth, len) {   // plahvatus ja suur purunemine jäävad peale, muusika tuleb pehmelt tagasi
      if (!mus) return; var g = mus.duck.gain, t = ctx.currentTime;
      g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(depth, t + 0.05); g.setValueAtTime(depth, t + len); g.linearRampToValueAtTime(1, t + len + 0.8);
    }
    var musicWanted = opts.musicOn !== false;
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
      'fin:vile': function (k) { var t = ctx.currentTime; [[2100, 540, 0.13], [2126, 549, 0.05]].forEach(function (q) { var o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(q[0], t); o.frequency.exponentialRampToValueAtTime(q[1], t + 0.99); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(q[2] * k, t + 0.9); g.gain.linearRampToValueAtTime(0.0001, t + 0.99); o.connect(g); g.connect(master); o.start(t); o.stop(t + 1); }); },   // kukkuva arbuusi vile: valjeneb ja lõpeb pauguga
      'blast': function (k) { burst(140, 0.6, 0.9, 1 * k, 'lowpass'); tone('sine', 90, 30, 0.6, 0.6 * k); },
      'hit:wood': function (k) { burst(600, 4, 0.08, 0.5 * k); tone('triangle', 220, 160, 0.08, 0.15 * k); },
      'hit:glass': function (k) { tone('sine', 2400, 2200, 0.12, 0.15 * k); tone('sine', 3300, 3100, 0.1, 0.08 * k); },
      'hit:stone': function (k) { burst(250, 3, 0.1, 0.6 * k); },
      'hit:fixed': function (k) { burst(250, 3, 0.1, 0.5 * k); },
      'break:wood': function (k) { burst(500, 1.5, 0.25, 0.7 * k); tone('triangle', 180, 90, 0.2, 0.2 * k); },
      'break:glass': function (k) { burst(4500, 1, 0.35, 0.5 * k, 'highpass'); for (var i = 0; i < 4; i++) tone('sine', 2500 + i * 700, 0, 0.15, 0.06 * k, i * 0.03); },
      'break:stone': function (k) { burst(180, 1, 0.45, 0.9 * k, 'lowpass'); },
      // uued materjalid: tellis ja betoon raskemad kui kivi, teler klaas + elektrisäde, metall kõliseb, papp summutatud
      'hit:brick': function (k) { burst(320, 2.5, 0.1, 0.6 * k); tone('triangle', 150, 110, 0.08, 0.12 * k); },
      'hit:concrete': function (k) { burst(160, 2, 0.12, 0.7 * k, 'lowpass'); },
      'hit:tv': function (k) { tone('sine', 1900, 1700, 0.1, 0.12 * k); burst(3000, 2, 0.06, 0.2 * k); },
      'hit:speaker': function (k) { tone('square', 110, 90, 0.12, 0.08 * k); burst(400, 3, 0.08, 0.3 * k); },
      'hit:wire': function (k) { tone('triangle', 880, 820, 0.25, 0.08 * k); tone('triangle', 1320, 1250, 0.2, 0.05 * k); },
      'hit:cage': function (k) { tone('triangle', 620, 600, 0.3, 0.12 * k); tone('sine', 1480, 1450, 0.25, 0.06 * k); burst(2000, 6, 0.05, 0.2 * k); },
      'hit:sign': function (k) { burst(300, 1.2, 0.07, 0.45 * k, 'lowpass'); },
      'hit:facade': function (k) { burst(260, 1.2, 0.08, 0.5 * k, 'lowpass'); },
      'break:brick': function (k) { burst(220, 1, 0.5, 0.9 * k, 'lowpass'); burst(700, 2, 0.2, 0.3 * k); },
      'break:concrete': function (k) { burst(120, 0.8, 0.6, 1 * k, 'lowpass'); tone('sine', 70, 40, 0.4, 0.3 * k); },
      'break:tv': function (k) { SYNTH['break:glass'](k); tone('sawtooth', 120, 60, 0.35, 0.12 * k); burst(5000, 3, 0.3, 0.25 * k, 'highpass'); },
      'break:speaker': function (k) { tone('square', 220, 40, 0.4, 0.15 * k); burst(300, 1, 0.3, 0.5 * k); },
      'break:wire': function (k) { tone('triangle', 1200, 300, 0.3, 0.12 * k); },
      'break:cage': function (k) { for (var i = 0; i < 3; i++) tone('triangle', 700 - i * 90, 0, 0.3, 0.1 * k, i * 0.05); burst(1800, 4, 0.2, 0.3 * k); },
      'break:sign': function (k) { burst(350, 0.8, 0.25, 0.6 * k, 'lowpass'); },
      'break:facade': function (k) { burst(250, 0.8, 0.35, 0.7 * k, 'lowpass'); },
      // oskused
      'bonk': function (k) { tone('sine', 520, 140, 0.32, 0.45 * k); tone('triangle', 260, 90, 0.2, 0.25 * k); burst(900, 3, 0.05, 0.4 * k); },
      'ability:bonk': function (k) { [660, 880, 1175].forEach(function (f, i) { tone('triangle', f, 0, 0.12, 0.12 * k, i * 0.05); }); },
      'ability:split': function (k) { tone('square', 900, 1800, 0.08, 0.08 * k); tone('square', 1100, 2200, 0.08, 0.06 * k, 0.04); },
      'ability:egg': function (k) { tone('sine', 900, 300, 0.09, 0.25 * k); tone('triangle', 500, 700, 0.12, 0.1 * k, 0.08); },
      'ability:boost': function (k) { burst(700, 0.6, 0.6, 0.6 * k, 'bandpass'); tone('sawtooth', 120, 260, 0.5, 0.08 * k); },
      // vastased
      'target:medal': function (k) { tone('sine', 2100, 2050, 0.18, 0.12 * k); tone('sine', 2800, 2750, 0.15, 0.08 * k, 0.04); },
      'target:down:soldier': function (k) { tone('square', 700, 300, 0.18, 0.08 * k); burst(900, 1, 0.12, 0.2 * k); },
      'target:down:boss': function (k) { burst(200, 0.8, 0.4, 0.5 * k, 'lowpass'); },
      'target:hit': function (k) { tone('sawtooth', 320, 220, 0.15, 0.12 * k); },
      'target:down': function (k) { burst(700, 2, 0.12, 0.3 * k); },
      'won': function (k) { [523, 659, 784, 1047].forEach(function (f, i) { tone('triangle', f, 0, 0.25, 0.25 * k, i * 0.12); }); },
      'lost': function (k) { [392, 330, 262].forEach(function (f, i) { tone('triangle', f, f * 0.97, 0.3, 0.22 * k, i * 0.18); }); }
    };

    SYNTH.ui = SYNTH['ui:pop'] = function (k) { tone('triangle', 620, 380, 0.06, 0.14 * k); }; SYNTH['ui:main'] = function (k) { tone('triangle', 420, 220, 0.09, 0.2 * k); };   // esimene vajutus, kui helifail veel laeb
    SYNTH.drop = function (k) { tone('sine', 1500, 380, 0.75, 0.09 * k); };   // last langeb: vaibuv vile
    SYNTH.splat = function (k) { burst(420, 0.8, 0.22, 0.9 * k, 'lowpass'); burst(1500, 0.9, 0.16, 0.4 * k); tone('sine', 190, 60, 0.2, 0.35 * k); };
    SYNTH.star = SYNTH['target:medal'];   // tähe kõlks tulemuse aknas
    SYNTH['hit:ground'] = SYNTH['hit:body'] = SYNTH['hit:stone']; SYNTH['hit:crate'] = SYNTH['hit:wood']; SYNTH['break:crate'] = SYNTH['break:wood'];   // kast kõlab nagu puit
    var spr = null, lastVar = {}, live = 0, pullN = null;
    function sprite(key, k) {
      var al = ALIAS[key], src = al ? al[0] : key, V = SPRITE[src]; if (!spr || !V || !V.length) return false;
      if (live > 18 && k < 0.5) return true;   // väga palju korraga: vaiksed löögid jäävad ära
      var i = Math.floor(Math.random() * V.length); if (V.length > 1 && i === lastVar[src]) i = (i + 1) % V.length; lastVar[src] = i;
      var s = ctx.createBufferSource(), g = ctx.createGain(), rate = (al ? al[1] : 1) * (STEADY[key] ? 1 : 0.94 + Math.random() * 0.12);
      s.buffer = spr.b; s.playbackRate.value = rate; g.gain.value = k * (al ? al[2] : 1); s.connect(g); g.connect(master);
      live++; s.onended = function () { live--; if (pullN && pullN.s === s) pullN = null; };
      s.start(ctx.currentTime, Math.max(0, V[i][0] + spr.off), V[i][1]); if (key === 'pull') pullN = { s: s, g: g };
      return true;
    }
    // traktori mootor: vaikne silmus, pöörded ja valjus lähevad koormusega kaasa (engine(rev) tuleb mootorist iga kaader)
    var mot = null, motOff = true;
    function engine(rev) {
      if (!ctx || !spr || !SPRITE['truck:idle']) return;
      if (!mot) { var q = SPRITE['truck:idle'][0], b = ctx.createBufferSource(), g = ctx.createGain(); b.buffer = spr.b; b.loop = true; b.loopStart = q[0] + spr.off; b.loopEnd = b.loopStart + q[1]; g.gain.value = 0; b.connect(g); g.connect(master); b.start(0, b.loopStart); mot = { b: b, g: g, v: -1 }; }
      var v = motOff ? 0 : 0.12 + rev * 0.3; if (Math.abs(v - mot.v) < 0.004) return; mot.v = v;
      mot.g.gain.setTargetAtTime(v, ctx.currentTime, 0.12); mot.b.playbackRate.setTargetAtTime(1 + rev * 0.45, ctx.currentTime, 0.15);
    }
    // droonide surin: kaks kergelt häälest ära saehammast läbi madalpääsu, tuleb mootorist iga kaader (v valjus 0..1, p kõrgus)
    var bz = null;
    function buzz(v, p) {
      if (!ctx || (!bz && v < 0.02)) return;
      if (!bz) { var f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 1100; f.Q.value = 0.8; g.gain.value = 0; bz = { g: g, o: [118, 121.5, 237].map(function (hz, i) { var o = ctx.createOscillator(), og = ctx.createGain(); o.type = i < 2 ? 'sawtooth' : 'triangle'; o.frequency.value = hz; og.gain.value = i < 2 ? 0.5 : 0.35; o.connect(og); og.connect(f); o.start(); return [o, hz]; }), v: 0, p: 1 }; f.connect(g); g.connect(master); }
      if (Math.abs(v - bz.v) < 0.01 && Math.abs(p - bz.p) < 0.005) return; bz.v = v; bz.p = p;
      bz.g.gain.setTargetAtTime(v * 0.075, ctx.currentTime, 0.08); bz.o.forEach(function (q) { q[0].frequency.setTargetAtTime(q[1] * p, ctx.currentTime, 0.06); });
    }
    // finaali muusika: Tšaikovski „Luikede järve“ teema (1877, vaba kasutus), kõik toonid sünteesitud. [midi, lööki]
    var SWAN = [[76, 2], [69, .5], [71, .5], [72, .5], [74, .5], [76, 1.5], [72, .5], [76, 1.5], [72, .5], [76, 1.5], [69, .5], [72, .5], [69, .5], [65, .5], [72, .5]], SEND = [[69, 2.5], [74, .5], [72, .5], [71, .5]],
      SCH = [[45, 57, 60, 64], [45, 57, 60, 64], [41, 57, 60, 65], [45, 57, 60, 64]], balN = null;
    // kaks korda teleri kõlarist, siis orkestri lõpulõik (url); kui faili ei saa, mängib ka kolmas kord sünteesitult
    function ballet(on, delay, beat, url) {
      if (balN) { var q = balN; balN = null; q.g.gain.cancelScheduledValues(ctx.currentTime); q.g.gain.setTargetAtTime(0, ctx.currentTime, 0.25); setTimeout(function () { q.n.forEach(function (o) { try { o.stop(); } catch (e) {} }); }, 1500); }
      if (mus) { mus.out.gain.cancelScheduledValues(ctx.currentTime); mus.out.gain.setTargetAtTime(on ? 0 : musicWanted ? MUS_GAIN : 0, ctx.currentTime, 0.3); }
      if (!on || !ctx) return;
      var B = balN = { g: ctx.createGain(), n: [] }, t0 = ctx.currentTime + delay, t = t0; B.g.gain.value = 0.5; B.g.connect(master);
      var tvh = ctx.createBiquadFilter(), tvl = ctx.createBiquadFilter(), tvg = ctx.createGain(), bus = tvh; tvh.type = 'highpass'; tvh.frequency.value = 420; tvl.type = 'lowpass'; tvl.frequency.value = 2300; tvl.Q.value = 2.5; tvg.gain.value = 1.9; tvh.connect(tvl); tvl.connect(tvg); tvg.connect(B.g);   // vana teleri kõlar
      function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
      function voice(type, m, at, len, peak, lp, atk, vib) {
        var o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = type; o.frequency.value = hz(m); f.type = 'lowpass'; f.frequency.value = lp; g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(peak, at + atk); g.gain.setValueAtTime(peak, Math.max(at + atk, at + len - 0.1)); g.gain.linearRampToValueAtTime(0.0001, at + len + 0.08);
        if (vib) { var l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.4; lg.gain.setValueAtTime(0, at); lg.gain.linearRampToValueAtTime(hz(m) * 0.007, at + 0.35); l.connect(lg); lg.connect(o.frequency); l.start(at); l.stop(at + len + 0.1); B.n.push(l); }
        o.connect(f); f.connect(g); g.connect(bus); o.start(at); o.stop(at + len + 0.12); B.n.push(o);
      }
      function drum(at, k, len) { var n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noise; n.loop = true; f.type = len > 0.5 ? 'highpass' : 'lowpass'; f.frequency.value = len > 0.5 ? 5200 : 130; g.gain.setValueAtTime(k, at); g.gain.exponentialRampToValueAtTime(0.0008, at + len); n.connect(f); f.connect(g); g.connect(B.g); n.start(at); n.stop(at + len + 0.05); B.n.push(n); }
      function verse(rep) {   // 1. oboe, 2. koos keelpillidega, 3. kvart kõrgemal kogu orkester; g-moll nagu orkestri lõigus
        bus = rep === 2 ? B.g : tvh; var up = rep === 2 ? 5 : 0, tail = rep === 0 ? SEND : [[69, 4]], bar0 = t0 + rep * 16 * beat; up -= 2; t = bar0;
        SWAN.concat(tail).forEach(function (q) { var len = q[1] * beat, m = q[0] + up; voice('sawtooth', m, t, len, rep === 2 ? 0.15 : 0.17, rep === 2 ? 2600 : 1700, 0.045, 1); if (rep) voice('sawtooth', m - 12, t, len, 0.13, 1300, 0.06, 1); if (rep === 2) { voice('square', m - 24, t, len, 0.07, 900, 0.05); voice('triangle', m + 12, t, len, 0.07, 4000, 0.05, 1); } t += len; });
        SCH.forEach(function (c, i) { var at = bar0 + i * 4 * beat; voice('triangle', c[0] + up, at, 4 * beat, rep === 2 ? 0.4 : 0.3, 500, 0.08); if (rep === 2) voice('sawtooth', c[0] + up - 12, at, 4 * beat, 0.16, 420, 0.06); for (var k = 0; k < 16; k++) voice('triangle', c[1 + k % 3] + up + (k % 6 > 2 ? 12 : 0), at + k * beat / 4, beat * 0.3, [0.06, 0.085, 0.1][rep], 2400, 0.008); if (rep === 2) { drum(at, 0.9, 0.4); drum(at + 2 * beat, 0.6, 0.4); drum(at + 3.5 * beat, 0.5, 0.3); } });
        if (rep === 2) drum(bar0, 0.22, 1.8);
      }
      function tutti() { if (balN !== B) return; verse(2); bus = B.g; t = t0 + 48 * beat; [38, 50, 57, 62, 66, 69, 74, 78].forEach(function (m, i) { voice(i < 2 ? 'triangle' : 'sawtooth', m - 2, t, 7 * beat, i < 2 ? 0.34 : 0.075, i < 2 ? 500 : 2400, 0.05, i > 4); }); drum(t, 0.28, 2.6); for (k = 0; k < 24; k++) drum(t + k * beat / 4, 0.35 + k * 0.012, 0.2); drum(t + 7 * beat, 1, 0.6); }   // lõpp mažooris, timpanid
      var k; verse(0); verse(1);
      if (url) fetch(url).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (ab) { return ctx.decodeAudioData(ab); }).then(function (b) { if (balN !== B) return; var at = t0 + 32 * beat, s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = 1.6; s.buffer = b; s.connect(g); g.connect(B.g); s.start(Math.max(at, ctx.currentTime), Math.max(0, ctx.currentTime - at)); B.n.push(s); }).catch(tutti); else tutti();
    }
    function endPull() { if (!pullN) return; var t = ctx.currentTime, p = pullN; pullN = null; p.g.gain.setValueAtTime(p.g.gain.value, t); p.g.gain.linearRampToValueAtTime(0, t + 0.04); p.s.stop(t + 0.05); }
    function play(key, gain) {
      if (!ctx || muted) return;
      var k = gain == null ? 1 : Math.max(0.05, Math.min(1, gain));
      if (buffers[key]) {
        var s = ctx.createBufferSource(), g = ctx.createGain();
        s.buffer = buffers[key]; g.gain.value = k; s.connect(g); g.connect(master); s.start();
      } else if (!sprite(key, k) && SYNTH[key]) SYNTH[key](k);
    }
    function known(key, alt) { return SYNTH[key] || buffers[key] ? key : alt; }
    // kukkumise koomiline saba: pehme langev toon, bossil kolm nooti (õhupalli susin ja saehammas kõlasid nagu elektrisärin)
    function fallTone(boss) {
      if (!ctx || muted) return;
      if (boss) [294, 247, 175].forEach(function (f, i) { tone('triangle', f, f * 0.94, 0.3, 0.13, 0.22 + i * 0.24); }); else tone('triangle', 430, 150, 0.3, 0.12, 0.05);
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
        case 'launch': endPull(); play('launch'); break;
        case 'ability': if (d.ability !== 'bomb') play(SYNTH['ability:' + d.ability] || buffers['ability:' + d.ability] ? 'ability:' + d.ability : 'ability'); break;
        case 'blast': play('blast'); duck(0.35, 0.5); break;
        case 'bonk': play('bonk', d.r > 100 ? 1 : 0.6); break;
        // iga põrge kostab: valjus löögi kiiruse järgi (ka maa, mägi ja sein, mis viga ei saa)
        case 'knock': throttled(known('hit:' + d.mat, 'hit:stone'), Math.min(0.75, 0.22 + d.v / 18)); break;
        case 'hit': throttled(d.kind === 'target' ? (d.type === 'tough' ? 'target:medal' : 'target:hit') : known('hit:' + d.mat, 'hit:stone'), 0.25 + d.strength / 60); break;
        case 'break': throttled(known('break:' + d.mat, 'break:stone'), 1); if (d.mat === 'stone' || d.mat === 'concrete' || d.mat === 'brick') duck(0.6, 0.25); break;
        case 'targetDown': throttled(d.type === 'soldier' || d.who === 'foe-9' ? 'target:down:soldier' : d.who === 'foe-5' ? 'target:down:boss' : 'target:down', 1); if (d.type !== 'soldier' && d.who !== 'foe-9') fallTone(d.who === 'foe-5'); break;
        case 'bossPhase': throttled('target:down:boss', 0.8); break;
        case 'won': play('won'); duck(0.3, 1.6); break;
        case 'lost': play('lost'); duck(0.3, 1.4); break;
      }
    }

    // vastase jutt mulli ajal: korraga räägib üks, uus katkestab vana; hukkunu vaikib
    var talking = null, voicesOn = opts.voicesOn !== false, talkBus = null, TALK_GAIN = 0.5;
    function talk(id, who, mood, secs, txt) {
      if (!ctx || muted || !voicesOn || ctx.state !== 'running') return;
      if (!talkBus) { talkBus = ctx.createGain(); talkBus.gain.value = TALK_GAIN; talkBus.connect(master); }
      hush(); talking = (spr && txt && mumble(ctx, talkBus, spr.b, spr.off, ctx.currentTime + 0.12, who, mood, secs, txt)) || babble(ctx, talkBus, noise, ctx.currentTime + 0.12, who, mood, secs, Math.floor(Math.random() * 1e6) + 1, txt); talking.id = id;
    }
    function hush(id) { if (!talking || (id != null && talking.id !== id)) return; if (talking.end > ctx.currentTime) talking.stop(ctx.currentTime); talking = null; }

    // punkri telefoni helin: kaks lühikest kellukest
    function ring() { if (!ctx || muted) return; for (var i = 0; i < 18; i++) if (i !== 8 && i !== 9) { tone('sine', i % 2 ? 1480 : 1175, i % 2 ? 1480 : 1175, 0.07, 0.07, i * 0.055); tone('triangle', i % 2 ? 2960 : 2350, i % 2 ? 2960 : 2350, 0.05, 0.02, i * 0.055); } }
    return {
      ring: ring, onEvent: onEvent, engine: engine, buzz: buzz, ballet: ballet, play: play, talk: talk, hush: hush, voices: function (on) { voicesOn = !!on; if (!on && ctx) hush(); },
      unlock: function () { init(); wake(); },
      endPull: function () { if (ctx) endPull(); },
      // peidetud vahekaart: kogu heli seisab (ka ette planeeritud finaalimuusika) ja jätkub samast kohast
      hidden: function (h) { away = !!h; if (!ctx) return; if (away) { if (ctx.state === 'running') ctx.suspend(); } else if (!muted || balN) wake(); },
      state: function () { return ctx ? ctx.state : 'none'; }, time: function () { return ctx ? ctx.currentTime : 0; },
      setMuted: function (m) {
        muted = !!m;
        try { root.localStorage.setItem('sling:muted', muted ? '1' : '0'); } catch (e) {}
        if (!muted && ctx) wake();
        if (master) master.gain.value = muted ? 0 : (opts.volume == null ? 0.7 : opts.volume);
      },
      isMuted: function () { return muted; },
      music: function (on) { musicWanted = !!on; if (mus) { var t = ctx.currentTime; mus.out.gain.cancelScheduledValues(t); mus.out.gain.setValueAtTime(mus.out.gain.value, t); mus.out.gain.linearRampToValueAtTime(on ? MUS_GAIN : 0, t + 0.6); } },
      pauseMusic: function (p) { motOff = !!p; if (mot) engine(0); if (!mus) return; var t = ctx.currentTime; mus.lp.frequency.cancelScheduledValues(t); mus.lp.frequency.setValueAtTime(mus.lp.frequency.value, t); mus.lp.frequency.exponentialRampToValueAtTime(p ? 700 : 18000, t + 0.4); }
    };
  }
  root.SlingAudio = { create: create, babble: babble, mumble: mumble, VOICE: VOICE };
})(typeof window !== 'undefined' ? window : globalThis);
