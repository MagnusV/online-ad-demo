# Kosmonaudi (foe-10) kihid rigi jaoks: leht A (ilmed), B (viha, hirm, vigastused), C (kõne). Kõik osad on Magnus Vulpi piltidelt lõigatud, joondus on failis align.py.
# Kiiver ja habe on põhikihil, habeme loksumise teeb rigi koolutus. Käivita: python3 cut.py -> img/foe-10-rig.webp, img/foe-10.webp ja andmeplokk failis js/sling-rig.js
from align import *
from scipy import ndimage as nd
from PIL import Image
import json, re, sys
MOD = os.path.join(HERE, '../../..'); ID = 'foe-10'; DBG = len(sys.argv) > 1
lab = lambda c: cv2.cvtColor(c, cv2.COLOR_BGR2LAB).astype(int)
blur = lambda m, s: cv2.GaussianBlur(m.astype(np.float32), (0, 0), s)
smooth = lambda m: np.clip((blur(m, 1.2) - .5) * 1.7 + .5, 0, 1)
dil = lambda m, n=1: nd.binary_dilation(m, iterations=n)
ero = lambda m, n=1: nd.binary_erosion(m, iterations=n)
def biggest(m): l, n = nd.label(m); return l == 1 + int(np.argmax(nd.sum(m, l, range(1, n + 1))))
def bleed(c, ok):
    i = nd.distance_transform_edt(~ok, return_distances=False, return_indices=True); n = cv2.GaussianBlur(c[i[0], i[1]].astype(np.float32), (0, 0), 1.4); return np.where(ok[..., None], c, n).astype(np.uint8)
def rgba(c, a): return np.dstack([c, np.clip(a * 255, 0, 255).astype(np.uint8)])
def poly(p, f): m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.int32(p)], 1); return np.clip((blur(m, f) - .04) / .92, 0, 1)
def box(x0, x1, y0, y1, f): return poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], f)
B = al('a', 0)

# 1. Siluett
def outline(c):
    bg = np.median(c[2:20].reshape(-1, 3), 0); d = np.sqrt(((c.astype(float) - bg) ** 2).sum(-1)); l, _ = nd.label(blur(d, .8) < 15); z = np.ones((H, W), bool)
    for e in np.unique(np.r_[l[0], l[-1], l[:, 0], l[:, -1]]): z &= ~((l == e) & (e > 0))
    sol = biggest(nd.binary_opening(z, iterations=1)); core = ero(sol, 2); BC = bleed(c, core); ink = BC.astype(float) - bg; p = np.clip(((c.astype(float) - bg) * ink).sum(-1) / np.maximum((ink ** 2).sum(-1), 1), 0, 1)
    return sol, core, BC, np.where(core, 1, blur(np.where(core, 1, np.clip((p - .12) / .76, 0, 1) * dil(sol)), .6))
solid, core, BC, sil = outline(B)

# 2. Kulmud: hall karv naha peal
BB = ((90, 150, 176, 244), (166, 264, 172, 244))
def brows(c):
    L = lab(c); res = []; turned = any(c is memo.get(('b', k)) for k in range(6))   # leht B: vasaku kulmu kõrval on juuksesalk
    for x0, x1, y0, y1 in BB:
        if turned and x0 < 100: x0 = 105
        z = np.zeros((H, W), bool); z[y0:y1, x0:x1] = 1; b = nd.binary_opening(z & (L[..., 1] < 137) & (L[..., 0] > 120), np.ones((3, 3))); l, n = nd.label(b); best = None
        for i in range(1, n + 1):       # kulm on kõige ülemine suur laik, silmavalge jääb alla
            q = l == i; a = q.sum(); cy = np.argwhere(q)[:, 0].mean()
            if a > 150 and (best is None or a * (1 if cy < 222 else .3) > best[0]): best = (a * (1 if cy < 222 else .3), q)
        g = best[1]
        for _ in range(3): g = g | (dil(g, 1) & z & (L[..., 1] < 146) & (L[..., 0] < 200))
        g = nd.binary_opening(nd.binary_fill_holes(nd.binary_closing(g, iterations=2)), np.ones((4, 4))); res.append(blur(biggest(g), 1.0) > .5)
    return res
def strip(c):
    m = np.zeros((H, W), bool)
    for b in brows(c): m |= dil(b, 4)
    f = cv2.inpaint(c, m.astype(np.uint8), 5, cv2.INPAINT_TELEA); s = np.minimum(1, blur(m, 1.2) * 2)[..., None]; f = np.where(m[..., None], cv2.GaussianBlur(f, (0, 0), 1.8), f)
    return (f * s + c * (1 - s)).astype(np.uint8)

# 3. Silmaavad
EB = ((112, 156, 224, 268), (186, 236, 224, 268))
def opening(c, b):
    L = lab(c); x0, x1, y0, y1 = b; R = np.zeros((H, W), bool); R[y0:y1, x0:x1] = 1
    for q in brows(c): R &= ~dil(q, 2)
    wh = nd.binary_opening(R & (L[..., 1] < 137) & (L[..., 0] > 165), structure=np.ones((2, 2))); ir = nd.binary_opening(R & (L[..., 1] < 137) & (L[..., 2] < 137), structure=np.ones((3, 3))); w = wh | ir; l, n = nd.label(dil(w, 2))
    if not n: return None
    sz = nd.sum(w, l, range(1, n + 1)); w &= l == 1 + int(np.argmax(sz))
    if w.sum() < 25: return None
    h = cv2.convexHull(np.argwhere(w)[:, ::-1].astype(np.int32)); z = np.zeros((H, W), np.uint8); cv2.fillConvexPoly(z, h, 1); return z > 0, h[:, 0], wh & w
def whiten(c, op):
    m, _, w = op; c = c.copy(); r = np.nonzero(m.any(1))[0]; rows = {y: np.median(c[y][w[y]], 0) for y in r if w[y].sum() > 2}; ky = sorted(rows)
    if not ky: return c
    med = nd.gaussian_filter1d(np.array([[np.interp(y, ky, [rows[q][i] for q in ky]) for i in range(3)] for y in r]), 1.5, axis=0); f = c.astype(float); f[r] = med[:, None]
    ir = dil(m & (lab(c)[..., 0] < 178), 2) & dil(m); s = np.minimum(1, blur(ir, .8) * 1.6)[..., None] * (blur(m, .6)[..., None] > .4); return (f * s + c * (1 - s)).astype(np.uint8)

# 4. Laigud: silmad (kuni ninajuureni), alanägu (nina, vuntsid, suu, habeme algus), sinikad
EYE = poly([(112, 176), (256, 176), (262, 200), (262, 272), (232, 284), (205, 272), (190, 254), (142, 254), (126, 272), (110, 268), (106, 250), (112, 230)], 3.5)
MOUTH = poly([(140, 262), (188, 262), (208, 284), (250, 290), (272, 306), (274, 340), (258, 366), (216, 392), (208, 440), (170, 458), (110, 450), (78, 410), (66, 350), (66, 304), (100, 300), (116, 284)], 5)
DMG = poly([(122, 178), (250, 178), (262, 200), (262, 300), (116, 300), (110, 270), (112, 230)], 4)
sprites, imgs, data = {}, {}, {'open': {}, 'brow': {}, 'iris': {}}
def add(name, im):
    y, x = np.nonzero(im[..., 3] > 3); x0, x1, y0, y1 = x.min(), x.max() + 1, y.min(), y.max() + 1; imgs[name] = im[y0:y1, x0:x1]; sprites[name] = [0, 0, int(x1 - x0), int(y1 - y0), int(x0), int(y0)]
def under(c):   # vasak kulm ulatub üle näo serva: nahk ja kiivri sisemus täidetakse eraldi, vahele jääb kontuur
    m = np.zeros((H, W), bool)
    for b in brows(B): m |= dil(b, 4)
    yy, xx = np.mgrid[:H, :W]; e = np.interp(yy[:, 0], [176, 196, 214, 236, 250], [113, 108, 104, 103, 100])[:, None]; z = m & (xx < 150); out = c.copy(); src = cv2.cvtColor(c, cv2.COLOR_BGR2LAB).astype(int)
    dark = np.median(c[(xx > 82) & (xx < 92) & (yy > 190) & (yy < 225) & ~m & (src[..., 0] < 110)], 0); f = np.where((xx < e)[..., None], dark, strip(c)); ln = np.clip(2.2 - np.abs(xx - e), 0, 1)[..., None]; f = f * (1 - ln) + np.array([28, 36, 74]) * ln
    skin = strip(np.where((xx < e + 3)[..., None] & z[..., None], np.median(c[(yy > 180) & (yy < 190) & (xx > 125) & (xx < 140)], 0), c).astype(np.uint8)); f = np.where((xx > e + 1.2)[..., None], skin, f)
    s = np.clip(blur(z, 1) * 2 - .5, 0, 1)[..., None]; return (f * s + strip(c) * (1 - s)).astype(np.uint8)
BASE = under(BC); add('base', rgba(BASE, sil))
EYES = {'idle': ('a', 0), 'wide': ('a', 1), 'smug': ('a', 3), 'hit': ('b', 3), 'hurt': ('b', 4), 'ko': ('b', 5), 'scared': ('b', 2), 'fear': ('b', 2), 'angry': ('a', 5), 'rage': ('b', 0)}
MOUTHS = {'idle': ('a', 0), 'smile': ('a', 3), 'smug': ('a', 3), 'laugh': ('a', 4), 'hit': ('b', 3), 'hurt': ('b', 4), 'ko': ('b', 5), 'scared': ('b', 2), 'fear': ('b', 2), 'angry': ('a', 5), 'clench': ('b', 0), 'shout': ('b', 1),
          'M': ('c', 0), 'S': ('c', 1), 'A': ('c', 2), 'O': ('c', 3), 'E': ('c', 4), 'U': ('c', 5)}
same = {}
alias = {}
def reg(kind, n, rk, make):
    if (kind, rk) in same: alias[kind + n] = same[kind, rk]
    else: make(); same[kind, rk] = kind + n
for n, rk in EYES.items():
    c = strip(al(*rk)); ops = [opening(al(*rk), b) for b in EB]
    if n == 'hit': ops = [None, None]
    if n in ('hurt', 'ko'): ops[0] = None
    if n == 'ko': ops[1] = None
    for o in ops:
        if o: c = whiten(c, o)
    data['open'][n] = [None if o is None else [[int(v) for v in p] for p in o[1]] for o in ops]; reg('eye_', n, rk, lambda: add('eye_' + n, rgba(c, EYE)))
    if n == 'hurt': add('dmg_hurt', rgba(c, DMG))
    data['brow'][n] = []
    for s, b in enumerate(brows(al(*rk))):
        ok = ero(b); reg('brow_', '%s_%d' % (n, s), (rk, s), lambda: add('brow_%s_%d' % (n, s), rgba(bleed(al(*rk), ok), smooth(b))))
        p = np.argwhere(b)[:, ::-1].astype(float); m = p.mean(0); w, v = np.linalg.eigh(np.cov((p - m).T)); v = v[:, 1] * np.sign(v[0, 1]); data['brow'][n].append([round(float(m[0]), 1), round(float(m[1]), 1), round(float(np.arctan2(v[1], v[0])), 3)])
for n, rk in MOUTHS.items(): reg('mouth_', n, rk, lambda: add('mouth_' + n, rgba(al(*rk), MOUTH)))
c = strip(al('a', 2))
for s, (x0, x1, y0, y1) in enumerate(EB): add('lid_%d' % s, rgba(c, box(x0 - 3, x1 + 4, y0 - 2, y1 - 2, 2.5) * EYE))
def circ(rk, e, th, name):
    c = al(*rk); o = opening(c, e); m = ero(o[0], 1) & (lab(c)[..., 0] < th); p = np.argwhere(biggest(nd.binary_opening(m))); a, b = p.min(0), p.max(0); cx, cy, r = float(a[1] + b[1]) / 2, float(a[0] + b[0]) / 2, float(max(b - a)) / 2 + .4
    y, x = np.mgrid[:H, :W]; add(name, rgba(c, np.clip(r + .5 - np.hypot(x - cx, y - cy), 0, 1))); data['iris'][name] = [cx, cy, r]
circ(('a', 1), EB[0], 165, 'iris'); circ(('b', 2), EB[1], 150, 'dot')
# tähed, piisad ja aur Peskovi lehelt
J = os.path.join(MOD, 'js/sling-rig.js'); T = open(J, encoding='utf8').read(); P = json.loads(re.search(r'/\*<foe-1>\*/(.*?)/\*</foe-1>\*/', T, re.S)[1]); PA_ = cv2.cvtColor(np.array(Image.open(os.path.join(MOD, 'img', P['sheet'])).convert('RGBA')), cv2.COLOR_RGBA2BGRA)
for n in ('star', 'drop', 'puff'): x, y, w, h = P['s'][n][:4]; imgs[n] = PA_[y:y + h, x:x + w]; sprites[n] = [0, 0, w, h, 0, 0]

AW = 1024; x = y = sh = 0
for n in sorted(imgs, key=lambda n: -imgs[n].shape[0]):
    h, w = imgs[n].shape[:2]
    if x + w + 10 > AW: x = 0; y += sh + 10; sh = 0
    sprites[n][0], sprites[n][1] = x, y; x += w + 10; sh = max(sh, h)
atlas = np.zeros((y + sh, AW, 4), np.uint8)
for n, im in imgs.items(): X, Y = sprites[n][:2]; atlas[Y:Y + im.shape[0], X:X + im.shape[1]] = im
for n, o in alias.items(): sprites[n] = sprites[o]
toP = lambda im: Image.fromarray(cv2.cvtColor(im, cv2.COLOR_BGRA2RGBA))
OUT = os.path.join(MOD, 'img', ID + '-rig.webp'); toP(atlas).save(OUT, quality=86, alpha_quality=90, method=6)
y, x = np.nonzero(solid); BODY = 350; head = [int(x.min()), int(y.min()), int(x.max()), int(y.max())]
data.update(sheet=ID + '-rig.webp', w=W, h=H, s=sprites, head=head, body=BODY, lid=[250, 250], soft=.35, red=.4, mz=[318, 470], half=2.75, tall=1.3, sit=.55, dotFor=['scared', 'fear'])
js = json.dumps(data, separators=(',', ':'), default=float); T = re.sub(r'(/\*<%s>\*/).*?(/\*</%s>\*/)' % (ID, ID), lambda m: m[1] + js + m[2], T, flags=re.S); open(J, 'w', encoding='utf8').write(T)
# lihtne leht (ootel, hirmul, pekstud, KO) varuks, 256 x 1024
S4 = Image.new('RGBA', (256, 1024), (0, 0, 0, 0)); k4 = 250 / (head[3] - head[1])
for i, rk in enumerate((('a', 0), ('b', 2), ('b', 4), ('b', 5))):
    so, co, bc, si = outline(al(*rk)); im = toP(rgba(bc, si)).crop((0, 30, W, 520)); im = im.convert('RGBa').resize((round(W * k4), round(490 * k4)), Image.LANCZOS).convert('RGBA'); S4.alpha_composite(im, (max(0, (256 - im.width) // 2), i * 256))
S4.save(os.path.join(MOD, 'img', ID + '.webp'), quality=88, method=6)
print(atlas.shape, os.path.getsize(OUT) // 1024, 'kB', head, data['iris'], {k: [None if o is None else [min(p[0] for p in o), max(p[0] for p in o), min(p[1] for p in o), max(p[1] for p in o)] for o in v] for k, v in data['open'].items()})
if DBG:
    g = []
    for n, rk in EYES.items():
        c = al(*rk).copy()
        for b in brows(al(*rk)): c[b ^ ero(b)] = (255, 0, 255)
        for o in data['open'][n]:
            if o: cv2.polylines(c, [np.int32(o)], True, (0, 255, 0), 1)
        f = BASE.astype(float)
        for q, M in ((strip(al(*rk)), EYE), (al(*MOUTHS[n if n in MOUTHS else 'O' if n == 'wide' else 'clench']), MOUTH)): f = f * (1 - M[..., None]) + q * M[..., None]
        for b in brows(al(*rk)): a = smooth(b)[..., None]; f = f * (1 - a) + al(*rk) * a
        g.append(np.vstack([c[150:460, 40:300], f.astype(np.uint8)[150:460, 40:300]]))
    cv2.imwrite(sys.argv[1], np.vstack([np.hstack(g[:5]), np.hstack(g[5:])]))
