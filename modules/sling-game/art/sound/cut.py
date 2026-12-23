# helid: lõikab src/ failidest valitud löögid, ühtlustab valjuse, paneb ühte faili snd/helid.mp3 ja kirjutab kaardi js/sling-audio.js plokki SPRITE
import subprocess, numpy as np, os, json, re, wave
D = os.path.dirname(os.path.abspath(__file__)); M = os.path.join(D, '..', '..'); SR = 44100
P = {'ui': 'comic_button_click', 'tre': 'old_diesel_tractor_e', 'trd': 'old_diesel_tractor_d', 'tri': 'old_Soviet_diesel_tr', 'rub': 'thick_rubber_and_web', 'sl': 'heavy_slingshot_rele', 'kn': 'dull_knock_on_a_thic', 'cr': 'wooden_crate_smashed', 'cl': 'light_clink_on_thick', 'gl': 'thick_glass_pane_sha', 'th': 'heavy_stone_thud', 'st': 'stone_block_crumblin',
     'cg': 'metal_cage_bars_bend', 'tv': 'old_tube_television_', 'ex': 'short_punchy_cartoon', 'nu': 'nut_shell_cracking_o', 'eg': 'cartoon_egg_drop__pl', 'bo': 'cartoon_hollow_bonk_', 'he': 'tin_helmet_falling_a', 'ba': 'deflating_balloon_en', 'wo': 'short_triumphant_bra', 'lo': 'sad_comic_trombone__'}
# võti: (valjus dB, [(fail, nr, algus, pikkus)])
C = {
 'truck:rev': (-17, [('tre', 1, .95, 1.5), ('tre', 2, 3.0, 1.1)]),
 'truck:go': (-18, [('trd', 1, .9, 3.2), ('trd', 2, .05, 2.6)]),
 'ui': (-19, [('ui', 2, 1.1, .2), ('ui', 3, .69, .26)]),
 'ui:main': (-16, [('ui', 4, .68, .36)]),
 'ui:pop': (-20, [('ui', 1, .73, .4)]),
 'pull': (-25, [('rub', 1, .75, .9), ('rub', 2, .55, .9), ('rub', 3, .9, .9)]),
 'launch': (-13, [('sl', 2, 3.58, .45), ('sl', 4, 1.72, .36), ('sl', 1, .08, .3)]),
 'hit:wood': (-15, [('kn', 1, .57, .35), ('kn', 1, 1.22, .35), ('kn', 1, 2.16, .35), ('kn', 2, 1.41, .45), ('kn', 2, 3.58, .4)]),
 'break:wood': (-11, [('cr', 1, 3.06, 1.05), ('cr', 3, 1.22, .92), ('cr', 3, 3.13, .86), ('cr', 2, 1.59, 1.1)]),
 'hit:glass': (-18, [('cl', 1, 3.08, .31), ('cl', 2, .56, .38), ('cl', 1, 1.29, .17), ('cl', 2, 2.85, .17)]),
 'break:glass': (-12, [('gl', 1, 2.51, 1.2), ('gl', 2, 2.61, .85), ('gl', 3, 1.2, .79), ('gl', 3, 2.7, 1.1)]),
 'hit:stone': (-14, [('th', 1, 1.36, .5), ('th', 2, 2.36, .5)]),
 'break:stone': (-11, [('st', 1, 2.3, .95), ('st', 2, 1.73, 1.17), ('st', 3, 3.34, .8), ('st', 3, 1.12, .81)]),
 'hit:cage': (-18, [('cg', 1, 0, .45), ('cg', 2, .1, .45), ('cg', 2, 1.67, .45)]),
 'break:cage': (-12, [('cg', 1, 1.79, 1.1), ('cg', 3, 1.67, 1.05), ('cg', 4, 3.02, .58)]),
 'break:tv': (-12, [('tv', 4, 1.43, 1.4), ('tv', 1, 2.4, 1.3), ('tv', 3, 1.44, 1.3)]),
 'blast': (-8, [('ex', 1, 1.85, 1.8), ('ex', 2, 1.27, 1.9), ('ex', 3, 1.62, 1.9), ('ex', 4, 1.36, 1.9)]),
 'ability:split': (-14, [('nu', 1, .95, .45), ('nu', 4, .37, .43), ('nu', 2, .95, .36)]),
 'ability:egg': (-14, [('eg', 2, 2.67, .8), ('eg', 3, 2.65, .74), ('eg', 4, 2.8, .8)]),
 'bonk': (-12, [('bo', 1, 1.5, .7), ('bo', 2, 2.34, .7), ('bo', 3, 1.88, .7), ('bo', 4, 2.18, .8)]),
 'target:down:soldier': (-13, [('he', 1, 2.47, .72), ('he', 2, 1.95, .87), ('he', 3, 2.79, .62), ('he', 4, 1.52, .95)]),
 'target:down': (-16, [('ba', 2, 0, .85), ('ba', 3, 0, .85), ('ba', 4, 0, .85)]),
 'target:down:boss': (-12, [('ba', 3, 1.1, 2.1)]),
 'won': (-13, [('wo', 3, 1.72, 2.4), ('wo', 2, 2.0, 2.1)]),
 'lost': (-14, [('lo', 1, 1.3, 2.72), ('lo', 3, 1.42, 2.7)]),
}
src = {}
def load(k, n):
    f = os.path.join(D, 'src', '%s_%d.mp3' % (P[k], n))
    if f not in src: src[f] = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-af', 'highpass=f=45', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32)
    return src[f]
def cut(k, n, t, d, lv):
    a = load(k, n); i = int(t * SR); lead = min(i, int(.006 * SR)); w = a[i - lead:i + int(d * SR)].copy()
    fi = max(1, int((.03 if k in ('rub', 'ba') else .004) * SR)); fo = int(min(.35, d * .4) * SR); w[:fi] *= np.linspace(0, 1, fi); w[-fo:] *= np.cos(np.linspace(0, np.pi / 2, fo)) ** 2
    h = int(.05 * SR); r = max(np.sqrt((w[j:j + h] ** 2).mean()) for j in range(0, max(1, len(w) - h), h // 2))
    w *= 10 ** (lv / 20) / r; p = np.abs(w).max(); lim = .89
    if p > lim: w = np.where(np.abs(w) > lim * .7, np.sign(w) * (lim * .7 + lim * .3 * np.tanh((np.abs(w) - lim * .7) / (lim * .3))), w)   # pehme piiraja
    return w
out = [np.zeros(int(.05 * SR)), np.r_[.8, -.8, .8, -.8] , np.zeros(int(.25 * SR))]; pos = sum(map(len, out)); mp = {}
for key, (lv, L) in C.items():
    mp[key] = []
    for c in L:
        w = cut(*c, lv); mp[key].append([round(pos / SR, 3), round(len(w) / SR, 3)]); g = np.zeros(int(.12 * SR)); out += [w, g]; pos += len(w) + len(g)
# traktori tühikäik: katkematu silmus (lõpp sulatatud algusesse), kummalgi pool varu, et mp3 nihe silmust ei lõhuks
w = load('tri', 2)[int(.2 * SR):int(4.05 * SR)].copy(); X = int(.6 * SR); f = np.linspace(0, np.pi / 2, X); l = w[:-X].copy(); l[:X] = w[:X] * np.sin(f) + w[-X:] * np.cos(f)
l *= .1 / np.sqrt((l ** 2).mean()); l = np.tanh(l / .6) * .6; pad = int(.12 * SR); w = np.r_[l[-pad:], l, l[:pad]]; mp['truck:idle'] = [[round((pos + pad) / SR, 4), round(len(l) / SR, 4)]]; gp = np.zeros(int(.12 * SR)); out += [w, gp]; pos += len(w) + len(gp)
# vastaste pobin: terved salvestused (hääl: failid) ja kohad, kust saab lõigata (vaikseim hetk kahe silbi vahel)
B = {'kindral': ['Grumpy_old_general_m_%d' % i for i in (1, 2, 3, 4)], 'ametnik': ['Bored_middle-aged_cl_%d' % i for i in (1, 2, 3, 4)],
     'pealik': ['Quiet_dry_nasal_mi_%d' % i for i in (1, 2, 3)], 'preester': ['Deep-voiced_priest_%d' % i for i in (1, 2, 3, 4)],
     'sodur': ['nervous_young_man_h_%d' % i for i in (1, 2, 3, 4)], 'uudised': ['Excited_news_present_%d' % i for i in (1, 2, 3, 4)]}; bank = {}
def tihe(w):   # pikad pausid välja: vaikusest jääb alles kuni 0,07 s, liitekohad sulatatakse 10 ms jooksul
    h = 441; n = len(w) // h; db = 20 * np.log10(np.convolve(np.sqrt((w[:n * h].reshape(n, h) ** 2).mean(1)), np.ones(5) / 5, 'same') + 1e-6); on = db > np.percentile(db, 95) - 21
    keep = np.zeros(n, bool)
    for i in np.flatnonzero(on): keep[max(0, i - 3):i + 5] = True
    E = np.flatnonzero(np.diff(np.r_[0, keep.astype(int), 0])); r = np.zeros(0, np.float32); f = np.linspace(0, 1, h, dtype=np.float32)
    for x, y in zip(E[::2], E[1::2]):
        q = w[x * h:y * h].copy()
        if len(q) < 3 * h: continue
        if len(r): r[-h:] = r[-h:] * (1 - f) + q[:h] * f; q = q[h:]
        r = np.r_[r, q]
    return r
for name, L in B.items():
    bank[name] = []
    for f in L:
        w = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(D, 'src', f + '.mp3'), '-af', 'highpass=f=75,lowpass=f=7000', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).copy()
        L0 = len(w); w = tihe(w); print(f, '%.2f -> %.2f s' % (L0 / SR, len(w) / SR))
        w *= .1 / np.sqrt((w ** 2).mean()); h = 441; n = len(w) // h; e = np.sqrt((w[:n * h].reshape(n, h) ** 2).mean(1)); sm = np.convolve(e, np.hanning(21) / np.hanning(21).sum(), 'same')   # ühtlane valjus lause ulatuses
        g = np.interp(np.arange(len(w)), np.arange(n) * h, np.clip((.13 / np.maximum(sm, 1e-4)) ** .85, .3, 6)); w = np.tanh(w * g / .8) * .8
        e = np.convolve(np.sqrt((w[:n * h].reshape(n, h) ** 2).mean(1)), np.ones(3) / 3, 'same'); db = 20 * np.log10(e + 1e-5); c = [.03]
        for i in range(6, n - 6):
            if db[i] == db[i - 5:i + 6].min() and db[i] < max(db[max(0, i - 14):i + 15].max() - 3.5, -60) and i * .01 - c[-1] > .14: c.append(round(i * .01, 2))
        c.append(round(len(w) / SR - .04, 2)); bank[name].append([round(pos / SR, 3)] + c); gp = np.zeros(int(.15 * SR)); out += [w, gp]; pos += len(w) + len(gp)
a = (np.concatenate(out).clip(-1, 1) * 32767).astype(np.int16)
with wave.open('/tmp/helid.wav', 'wb') as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes(a.tobytes())
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/helid.wav', '-c:a', 'libmp3lame', '-b:a', '64k', '-map_metadata', '-1', os.path.join(M, 'snd', 'helid.mp3')], check=True)
js = os.path.join(M, 'js', 'sling-audio.js'); s = open(js).read()
s = re.sub(r'/\*<SPRITE>\*/.*?/\*</SPRITE>\*/', lambda m: '/*<SPRITE>*/' + json.dumps(mp, separators=(',', ':')) + '/*</SPRITE>*/', s, flags=re.S); s = re.sub(r'/\*<BANK>\*/.*?/\*</BANK>\*/', lambda m: '/*<BANK>*/' + json.dumps(bank, separators=(',', ':')) + '/*</BANK>*/', s, flags=re.S); open(js, 'w').write(s); print({k: [len(x) - 1 for x in v] for k, v in bank.items()})
print('%.1f s, %d heli' % (len(a) / SR, sum(map(len, mp.values()))))
