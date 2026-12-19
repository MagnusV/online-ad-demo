# Steven Seagali (foe-8) kihid rigi jaoks viiest lehest (idle, talk, hurt, scared, angry; igal 6 pead). Kõik osad on Magnus Vulpi kaadritest lõigatud, joondus on failis align.py.
# Käivita: python3 cut.py  -> img/foe-8-rig.webp ja andmeplokk failis js/sling-rig.js. Tähed, piisad ja aur tulevad Peskovi lehelt (foe-1-rig.webp).
from align import *
from PIL import Image
import json, re
MOD = os.path.join(HERE, '../../..'); ID = 'foe-8'
lab = lambda c: cv2.cvtColor(c, cv2.COLOR_BGR2LAB).astype(int)
blur = lambda m, s: cv2.GaussianBlur(m.astype(np.float32), (0, 0), s)
smooth = lambda m: np.clip((blur(m, 1.2) - .5) * 1.7 + .5, 0, 1)
dil = lambda m, n=1: nd.binary_dilation(m, iterations=n)
ero = lambda m, n=1: nd.binary_erosion(m, iterations=n)
def biggest(m): l, n = nd.label(m); return l == 1 + int(np.argmax(nd.sum(m, l, range(1, n + 1))))
def bleed(c, ok):
    i = nd.distance_transform_edt(~ok, return_distances=False, return_indices=True); n = cv2.GaussianBlur(c[i[0], i[1]].astype(np.float32), (0, 0), 1.4); return np.where(ok[..., None], c, n).astype(np.uint8)
def rgba(c, a): return np.dstack([c, np.clip(a * 255, 0, 255).astype(np.uint8)])
def box(x0, x1, y0, y1, f): m = np.zeros((H, W)); m[y0:y1, x0:x1] = 1; return np.clip((blur(m, f) - .04) / .92, 0, 1)
def inpaint(c, m, r=4): return cv2.inpaint(c, m.astype(np.uint8), r, cv2.INPAINT_TELEA)

# 2. Kulmud
BH = lambda L: cv2.morphologyEx(L[..., 0].astype(np.uint8), cv2.MORPH_BLACKHAT, np.ones((9, 9), np.uint8))
def brows(c):
    L = lab(c); res = []
    for x0, x1 in ((74, 142), (160, 260)):
        b = np.zeros((H, W), bool); R = (slice(180, 259), slice(x0, x1)); b[R] = ((L[..., 0] < 160) & (L[..., 1] < 141) & (L[..., 2] < 147))[R]; b = nd.binary_opening(b, np.ones((4, 4))); l, n = nd.label(dil(b, 2)); g = b & (l == 1 + int(np.argmax([nd.sum(b, l, k + 1) for k in range(n)])))
        z = np.zeros((H, W), bool); z[R[0], x0 - 6:x1] = 1
        for _ in range(3): g |= dil(g, 2) & z & (L[..., 0] < 140) & (L[..., 1] < 145)
        g = nd.binary_fill_holes(nd.binary_closing(g, iterations=5)); res.append(blur(biggest(g), 1.0) > .5)
    return res
def strip(c):
    m = np.zeros((H, W), bool); L = lab(c)
    for b in brows(c): m |= dil(b, 4) | (nd.binary_dilation(b, np.ones((9, 27))) & (L[..., 0] < 120) & (L[..., 1] < 142) & (ys < 250))
    f = inpaint(c, m, 5); s = np.minimum(1, blur(m, 1.2) * 2)[..., None]; soft = cv2.GaussianBlur(f, (0, 0), 1.8)
    return (np.where(m[..., None], soft, f) * s + c * (1 - s)).astype(np.uint8)
xs = np.arange(W)[None, :]; ys = np.arange(H)[:, None]

# 3. Siluett ja juuksed
bg = np.median(B[:40].reshape(-1, 3), 0); d = np.sqrt(((B.astype(float) - bg) ** 2).sum(-1)); l, _ = nd.label(d < 18); solid = biggest(l != l[5, 5])
NG = strip(B); core = ero(solid, 2); BC = bleed(NG, core)
ink = BC.astype(float) - bg; proj = np.clip(((B.astype(float) - bg) * ink).sum(-1) / np.maximum((ink ** 2).sum(-1), 1), 0, 1)
sil = np.where(core, 1, blur(np.where(core, 1, np.clip((proj - .12) / .76, 0, 1) * dil(solid)), .6))
L = lab(NG); hm = solid & (L[..., 1] < 143) & (L[..., 2] < 144) & (L[..., 0] < 205); hm[294:] = 0; hm[158:, 96:262] = 0; hm[200:, 66:262] = 0; hm = nd.binary_opening(hm); l, n = nd.label(hm); sz = nd.sum(hm, l, range(1, n + 1)); hm = np.isin(l, [i + 1 for i, s in enumerate(sz) if s > 200])
hm |= dil(hm, 5) & solid & (L[..., 0] < 112) & (L[..., 1] < 148) & (ys < 294) & ((ys < 200) | (xs < 66) | (xs > 262)); hm = nd.binary_closing(hm, iterations=2) & solid
# patsike on omaette kiht juuste taga: peidetud ots on tume ja ulatub juuste alla
tz = np.zeros((H, W), np.uint8); cv2.fillPoly(tz, [np.int32([(229, 63), (250, 67), (270, 76), (290, 90), (307, 107), (320, 124), (331, 140), (399, 140), (399, 10), (229, 10)])], 1); tz = tz > 0
tail = hm & tz; tb = dil(tail, 16) & hm & ~tz & (ys < 112); tin = ero(tail) & core; hairT = rgba(np.where((tz | dil(tail, 2))[..., None], bleed(BC, tin), np.uint8([36, 33, 34])), np.where(tz, sil * dil(tail, 2), smooth(tb | tail))); hm0 = hm; hm = hm & ~tz
hin = ero(hm) & core; hair = rgba(np.where(hin[..., None], BC, bleed(BC, hin)), np.minimum(smooth(hm), np.where(dil(solid), np.where(hm, np.where(dil(tail, 3), 1, sil), 1), 0)))

# sassis juuksed pekstud kaadrist (pea küljes olev tükk, ka peenikesed salgud)
def messy(rk):
    c = al(*rk); bg = np.median(c[:12].reshape(-1, 3), 0); d = np.sqrt(((c.astype(float) - bg) ** 2).sum(-1)); l, _ = nd.label(d < 18); so = biggest(l != l[2, 2]); co = ero(so, 2); bc = bleed(c, co)
    ink = bc.astype(float) - bg; p = np.clip(((c.astype(float) - bg) * ink).sum(-1) / np.maximum((ink ** 2).sum(-1), 1), 0, 1); L = lab(c)
    h = so & (L[..., 1] < 145) & (L[..., 2] < 145) & (L[..., 0] < 205); h[294:] = 0; h[178:, 88:262] = 0; h[200:, 66:262] = 0; h = biggest(h); h |= dil(h, 3) & so & (L[..., 0] < 100) & (L[..., 1] < 148) & (ys < 294); h = nd.binary_closing(h) & so
    hi = ero(h) & co; hi = hi if hi.any() else h; edge = dil(so) & ~co; a = np.where(edge & dil(h, 2), np.clip((p - .12) / .76, 0, 1), smooth(h)); return rgba(np.where(hi[..., None], bc, bleed(bc, hi)), a * dil(h, 2)), h
# pea kontuur igas kaadris: lahtine suu viib lõua põhjast allapoole
def jaw(c):
    bg = np.median(c[:12].reshape(-1, 3), 0); d = np.sqrt(((c.astype(float) - bg) ** 2).sum(-1)); l, _ = nd.label(d < 18); so = biggest(l != l[2, 2]); co = ero(so, 2); bc = bleed(c, co)
    ink = bc.astype(float) - bg; p = np.clip(((c.astype(float) - bg) * ink).sum(-1) / np.maximum((ink ** 2).sum(-1), 1), 0, 1); return bc, np.where(co, 1, blur(np.where(co, 1, np.clip((p - .12) / .76, 0, 1) * dil(so)), .6))

# 5. Silmaavad
EB = ((76, 136, 227, 284), (178, 244, 227, 284))
def opening(c, b):
    L = lab(c); x0, x1, y0, y1 = b; R = np.zeros((H, W), bool); R[y0:y1, x0:x1] = 1
    wh = nd.binary_opening(R & (L[..., 1] < 141) & (L[..., 0] > 165) & (L[..., 2] < 143), structure=np.ones((2, 2))); blue = nd.binary_opening(R & (L[..., 2] < 125) & (L[..., 0] > 38), structure=np.ones((2, 2))) & dil(wh, 12); w = wh | blue; l, n = nd.label(dil(w, 2))
    if not n: return None
    sz = nd.sum(w, l, range(1, n + 1)); w &= np.isin(l, [i + 1 for i, s in enumerate(sz) if s > 12])
    if w.sum() < 25: return None
    p = np.argwhere(w)[:, ::-1]; a, b2 = p.min(0), p.max(0); pts = p.astype(np.int32)
    if b2[1] - a[1] < 22: cx = (a[0] + b2[0]) / 2; hw = (b2[0] - a[0]) / 2; pts = np.vstack([pts, np.int32([[cx - hw * .45, a[1] - 2], [cx, a[1] - 3], [cx + hw * .45, a[1] - 2]])])   # poolsuletud silm: iiris ulatub launi
    h = cv2.convexHull(pts); z = np.zeros((H, W), np.uint8); cv2.fillConvexPoly(z, h, 1); return z > 0, h[:, 0], wh & w
def whiten(c, op):
    m, _, w = op; c = c.copy(); ysr = np.nonzero(m.any(1))[0]; rows = {y: np.median(c[y][w[y]], 0) for y in ysr if w[y].sum() > 2}; ky = sorted(rows)
    med = nd.gaussian_filter1d(np.array([[np.interp(y, ky, [rows[q][i] for q in ky]) for i in range(3)] for y in ysr]), 1.5, axis=0); f = c.astype(float); f[ysr] = med[:, None]
    L = lab(c); ir = dil(m & (L[..., 0] < 178), 2) & dil(m); s = np.minimum(1, blur(ir, .8) * 1.6)[..., None] * (blur(m, .6)[..., None] > .4); return (f * s + c * (1 - s)).astype(np.uint8)

face = ero(core & ~dil(hm, 3), 5); NECK = np.clip(blur(face, 2), 0, 1)
EYE = box(60, 262, 180, 291, 4) * NECK; MB = np.maximum(box(60, 246, 345, 490, 4), box(78, 228, 296, 490, 4)); fm = face.copy(); fm[:236] = 0; fm[:, 300:] = 0; DMG = np.clip(blur(ero(fm, 2), 3), 0, 1)
sprites, imgs, data = {}, {}, {'open': {}, 'brow': {}, 'iris': {}}
def add(name, im):
    y, x = np.nonzero(im[..., 3] > 3); x0, x1, y0, y1 = x.min(), x.max() + 1, y.min(), y.max() + 1; imgs[name] = im[y0:y1, x0:x1]; sprites[name] = [0, 0, int(x1 - x0), int(y1 - y0), int(x0), int(y0)]
under = inpaint(BC, dil(hm, 5), 5); dk = np.median(B[hm & (L[..., 0] < 70) & (L[..., 0] > 20)], 0); deep = np.clip((nd.distance_transform_edt(hm) - 7) / 7, 0, 1)[..., None]
hk = np.clip(blur(dil(hm, 4), 1), 0, 1)[..., None]; base = ((under * (1 - deep) + dk * deep) * hk + BC * (1 - hk)).astype(np.uint8); inner = ero(solid & ~dil(tail, 5), 5); low = ~dil(hm, 2); low[236:] = 1
add('base', rgba(base, np.where(low, sil, np.minimum(sil, blur(inner, 1))))); hm = hm0; add('hair', hair); hh = messy(('hurt', 3))[0]; hh[..., 3] = np.where(tz, 0, hh[..., 3]); add('hair_hurt', hh); add('tail', hairT)

EYES = {'idle': ('idle', 0), 'wide': ('idle', 1), 'smug': ('idle', 2), 'hit': ('hurt', 0), 'hurt': ('hurt', 2), 'ko': ('hurt', 5), 'scared': ('scared', 5), 'fear': ('scared', 1), 'angry': ('angry', 2), 'rage': ('angry', 3)}
BROWS = {n: (v, v) for n, v in EYES.items()}; BROWS.update(smug=(('idle', 0), ('hurt', 2)), fear=(('scared', 3),) * 2, scared=(('scared', 4),) * 2); IRIS = (('scared', 1), EB[1])     # muie: üks kulm kõrgel
MOUTHS = {'idle': ('idle', 0), 'smug': ('talk', 1), 'laugh': ('talk', 4), 'hit': ('hurt', 0), 'hurt': ('hurt', 2), 'ko': ('hurt', 5), 'fear': ('scared', 2), 'scared': ('scared', 4), 'angry': ('angry', 1), 'clench': ('angry', 2), 'shout': ('angry', 3),
          'M': ('talk', 0), 'S': ('talk', 1), 'A': ('talk', 2), 'O': ('talk', 3), 'E': ('talk', 4), 'U': ('talk', 5)}
for n, rk in EYES.items():
    c = strip(al(*rk)); ops = [opening(al(*rk), b) for b in EB]
    if n in ('ko', 'hurt'): ops[1] = None
    if n == 'hit': ops = [None, None]
    for o in ops:
        if o: c = whiten(c, o)
    data['open'][n] = [None if o is None else [[int(v) for v in p] for p in o[1]] for o in ops]; add('eye_' + n, rgba(c, EYE * box(60, 244, 206, 284, 3) if n == 'hit' else box(60, 280, 163, 291, 4) * NECK if n in ('hurt', 'ko') else EYE))   # plaaster otsmikul jääb terveks
    if n == 'hurt': add('dmg_hurt', rgba(c, DMG))
for n, rks in BROWS.items():
    data['brow'][n] = []
    for s in (0, 1):
        c = al(*rks[s]); b = brows(c)[s]; ok = ero(b); add('brow_%s_%d' % (n, s), rgba(bleed(c, ok), smooth(b)))
        p = np.argwhere(b)[:, ::-1].astype(float); m = p.mean(0); w, v = np.linalg.eigh(np.cov((p - m).T)); v = v[:, 1] * np.sign(v[0, 1]); data['brow'][n].append([round(float(m[0]), 1), round(float(m[1]), 1), round(float(np.arctan2(v[1], v[0])), 3)])
done = {}
for n, rk in MOUTHS.items():
    if rk in done: continue
    done[rk] = n; mc, js = jaw(al(*rk)); lo = np.clip((ys - 400) / 14, 0, 1); MOUTH = MB * (NECK * (1 - lo) + js * lo); add('mouth_' + n, rgba(mc, MOUTH * box(70, 226, 290, 490, 4) if n == 'hit' else MOUTH))   # tabamuse kaadris jäävad põsesinikad välja
c = strip(al('idle', 3)); lc = []
for s, (x0, x1, y0, y1) in enumerate(EB): add('lid_%d' % s, rgba(c, box(x0, x1 + 4, y0 - 2, y1 - 2, 2.5)))
# iirised: ootel silmast (lau all olev osa on peegeldatud alumisest) ja hirmu silmast
# iiris: ümar tume laik avali silmas
def circ(rk, e):
    c = al(*rk); o = opening(c, e); m = ero(o[0], 1) & (lab(c)[..., 0] < 150); p = np.argwhere(biggest(nd.binary_opening(m))); a, b = p.min(0), p.max(0); return float(a[1] + b[1]) / 2, float(a[0] + b[0]) / 2, float(max(b - a)) / 2 + .4
y, x = np.mgrid[:H, :W]; rk, e = IRIS; cx, cy, rr = circ(rk, e); add('iris', rgba(al(*rk), np.clip(rr + .5 - np.hypot(x - cx, y - cy), 0, 1))); data['iris']['iris'] = [cx, cy, rr]
# tähed, piisad, aur Peskovi lehelt
J = os.path.join(MOD, 'js/sling-rig.js'); T = open(J, encoding='utf8').read(); P = json.loads(re.search(r'/\*<foe-1>\*/(.*?)/\*</foe-1>\*/', T, re.S)[1]); PA = cv2.cvtColor(np.array(Image.open(os.path.join(MOD, 'img', P['sheet'])).convert('RGBA')), cv2.COLOR_RGBA2BGRA)
for n in ('star', 'drop', 'puff'): x, y, w, h = P['s'][n][:4]; imgs[n] = PA[y:y + h, x:x + w]; sprites[n] = [0, 0, w, h, 0, 0]

AW = 1024; x = y = sh = 0
for n in sorted(imgs, key=lambda n: -imgs[n].shape[0]):
    h, w = imgs[n].shape[:2]
    if x + w + 10 > AW: x = 0; y += sh + 10; sh = 0
    sprites[n][0], sprites[n][1] = x, y; x += w + 10; sh = max(sh, h)
atlas = np.zeros((y + sh, AW, 4), np.uint8)
for n, im in imgs.items(): X, Y = sprites[n][:2]; atlas[Y:Y + im.shape[0], X:X + im.shape[1]] = im
for n, rk in MOUTHS.items(): sprites['mouth_' + n] = sprites['mouth_' + done[rk]]
sprites['mouth_smile'] = sprites['mouth_idle']
OUT = os.path.join(MOD, 'img', ID + '-rig.webp'); Image.fromarray(cv2.cvtColor(atlas, cv2.COLOR_BGRA2RGBA)).save(OUT, quality=86, alpha_quality=90, method=6)
y, x = np.nonzero(solid); wd = solid.sum(1); data.update(sheet=ID + '-rig.webp', w=W, h=H, s=sprites, head=[int(x.min()), int(y.min()), int(x.max()), int(y.max())], body=round(float(np.percentile(wd[wd > 0], 85)), 1), lid=[264, 264], soft=.45, tailAt=[248, 74], dotFor=[])
js = json.dumps(data, separators=(',', ':'), default=float); T = re.sub(r'(/\*<%s>\*/).*?(/\*</%s>\*/)' % (ID, ID), lambda m: m[1] + js + m[2], T, flags=re.S); open(J, 'w', encoding='utf8').write(T)
print(atlas.shape, os.path.getsize(OUT) // 1024, 'kB', data['head'], data['body'], data['iris'], {k: [None if o is None else [int(min(p[1] for p in o)), int(max(p[1] for p in o))] for o in v] for k, v in data['open'].items()})
# varuleht (4 rida: ootel, hirm, pekstud, KO) juhuks, kui kihid pole veel laaditud
def still(rk):
    bc, js = jaw(al(*rk)); im = Image.fromarray(cv2.cvtColor(rgba(bc, js), cv2.COLOR_BGRA2RGBA)); k = 0.524; z = Image.new('RGBA', (256, 256)); im = im.resize((round(W * k), round(H * k)), Image.LANCZOS); z.alpha_composite(im.crop((round(200.5 * k) - 128, round(464 * k) - 218, round(200.5 * k) + 128, round(464 * k) - 218 + 256)).copy()); return z
z = Image.new('RGBA', (256, 1024))
for i, rk in enumerate((('idle', 0), ('scared', 4), ('hurt', 0), ('hurt', 5))): z.paste(still(rk), (0, 256 * i))
z.save(os.path.join(MOD, 'img', ID + '.webp'), quality=86, method=6)
