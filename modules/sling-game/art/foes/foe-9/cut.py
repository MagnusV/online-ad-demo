# Sõduri (foe-9) kihid rigi jaoks: seitse näolehte (idle, worry, fear, terror, angry, clench, shout) ja kaks peakatete lehte (hats1, hats2).
# Iga peakate on kahes kihis: tagumine (sisemus, pea taga) ja eesmine (kest ja lähem rihm, pea ees). Kõik osad on Magnus Vulpi kaadritest lõigatud, joondus on failis align.py.
# Käivita: python3 cut.py  -> img/foe-9-rig.webp ja andmeplokk failis js/sling-rig.js. Tähed, piisad ja aur tulevad Peskovi lehelt (foe-1-rig.webp).
from align import *
from PIL import Image
import json, re
MOD = os.path.join(HERE, '../../..'); ID = 'foe-9'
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
    for x0, x1 in ((76, 136), (166, 258)):
        b = np.zeros((H, W), bool); R = (slice(218, 262), slice(x0, x1)); b[R] = ((L[..., 0] < 135) & (L[..., 1] < 142))[R]; b = nd.binary_opening(b, np.ones((4, 4))); l, n = nd.label(dil(b, 2)); g = b & (l == 1 + int(np.argmax([nd.sum(b, l, k + 1) for k in range(n)])))
        z = np.zeros((H, W), bool); z[R[0], x0 - 3:x1] = 1
        for _ in range(3): g |= dil(g, 2) & z & (L[..., 0] < 110) & (L[..., 1] < 146)
        g = nd.binary_fill_holes(nd.binary_closing(g, iterations=5)); res.append(blur(biggest(g), 1.0) > .5)
    return res
def strip(c):
    m = np.zeros((H, W), bool); L = lab(c)
    for b in brows(c): m |= dil(b, 4) | (nd.binary_dilation(b, np.ones((9, 27))) & (L[..., 0] < 100) & (L[..., 1] < 142) & (ys < 250))
    f = inpaint(c, m, 5); s = np.minimum(1, blur(m, 1.2) * 2)[..., None]; soft = cv2.GaussianBlur(f, (0, 0), 1.8)
    return (np.where(m[..., None], soft, f) * s + c * (1 - s)).astype(np.uint8)
xs = np.arange(W)[None, :]; ys = np.arange(H)[:, None]

# 3. Siluett ja juuksed
bg = np.median(B[:40].reshape(-1, 3), 0); d = np.sqrt(((B.astype(float) - bg) ** 2).sum(-1)); l, _ = nd.label(d < 18); solid = biggest(l != l[5, 5])
NG = strip(B); core = ero(solid, 2); BC = bleed(NG, core)
ink = BC.astype(float) - bg; proj = np.clip(((B.astype(float) - bg) * ink).sum(-1) / np.maximum((ink ** 2).sum(-1), 1), 0, 1)
sil = np.where(core, 1, blur(np.where(core, 1, np.clip((proj - .12) / .76, 0, 1) * dil(solid)), .6))
L = lab(NG); hp = np.zeros((H, W), np.uint8); cv2.fillPoly(hp, [np.int32([(0, 0), (399, 0), (399, 262), (345, 258), (325, 257), (303, 280), (297, 302), (284, 300), (283, 252), (266, 232), (272, 203), (258, 208), (246, 190), (243, 208), (236, 160), (212, 183), (168, 196), (188, 172), (135, 212), (148, 172), (97, 212), (104, 176), (86, 196), (82, 208), (77, 242), (60, 246), (0, 246)])], 1); hp = blur(hp, 1) > .5
hm = solid & hp & (((L[..., 1] < 143) & (L[..., 0] < 150)) | (L[..., 0] < 75)); hm = nd.binary_closing(hm, iterations=2) & solid; hm = biggest(nd.binary_opening(hm)); hm = nd.binary_fill_holes(hm)
hin = ero(hm) & core; hair = rgba(np.where(hin[..., None], BC, bleed(BC, hin)), np.minimum(smooth(hm), np.where(dil(solid), np.where(hm, np.maximum(sil, 0), 1), 0)))

# pea kontuur igas kaadris: lahtine suu viib lõua põhjast allapoole
def jaw(c):
    bg = np.median(c[:12].reshape(-1, 3), 0); d = np.sqrt(((c.astype(float) - bg) ** 2).sum(-1)); l, _ = nd.label(d < 18); so = biggest(l != l[2, 2]); co = ero(so, 2); bc = bleed(c, co)
    ink = bc.astype(float) - bg; p = np.clip(((c.astype(float) - bg) * ink).sum(-1) / np.maximum((ink ** 2).sum(-1), 1), 0, 1); return bc, np.where(co, 1, blur(np.where(co, 1, np.clip((p - .12) / .76, 0, 1) * dil(so)), .6))

# 5. Silmaavad
EB = ((86, 134, 246, 296), (182, 242, 246, 296))
def opening(c, b):
    L = lab(c); x0, x1, y0, y1 = b; R = np.zeros((H, W), bool); R[y0:y1, x0:x1] = 1
    wh = nd.binary_opening(R & (L[..., 1] < 139) & (L[..., 0] > 165) & (L[..., 2] < 141), structure=np.ones((2, 2))); blue = nd.binary_opening(R & (L[..., 2] < 125) & (L[..., 0] > 38), structure=np.ones((2, 2))) & dil(wh, 12); w = wh | blue; l, n = nd.label(dil(w, 2))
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
EYE = box(60, 264, 190, 318, 4) * NECK; MB = np.maximum(box(60, 310, 366, 496, 4), box(100, 238, 338, 496, 4)); fm = face.copy(); fm[:236] = 0; fm[:, 300:] = 0; DMG = np.clip(blur(ero(fm, 2), 3), 0, 1)
sprites, imgs, data = {}, {}, {'open': {}, 'brow': {}, 'iris': {}}
def add(name, im):
    y, x = np.nonzero(im[..., 3] > 3); x0, x1, y0, y1 = x.min(), x.max() + 1, y.min(), y.max() + 1; imgs[name] = im[y0:y1, x0:x1]; sprites[name] = [0, 0, int(x1 - x0), int(y1 - y0), int(x0), int(y0)]
# juuksed, mis jäävad peakatte serva alla nähtavaks
UNDER = np.zeros((H, W), np.float32); cv2.fillPoly(UNDER, [np.int32([(0, 214), (62, 208), (102, 198), (160, 194), (212, 198), (262, 214), (308, 238), (345, 260), (399, 282), (399, 499), (0, 499)])], 1)
under = inpaint(BC, dil(hm, 5), 5); dk = np.median(B[hm & (L[..., 0] < 110) & (L[..., 0] > 60)], 0); deep = np.clip((nd.distance_transform_edt(hm) - 7) / 7, 0, 1)[..., None]
hk = np.clip(blur(dil(hm, 4), 1), 0, 1)[..., None]; base = ((under * (1 - deep) + dk * deep) * hk + BC * (1 - hk)).astype(np.uint8); inner = ero(biggest(nd.binary_opening(solid, iterations=16)), 11); low = ~dil(hm, 2); low[236:] = 1
add('base', rgba(base, np.where(low, sil, np.minimum(sil, blur(inner, 1))))); add('hair', hair); add('hair_low', np.dstack([hair[..., :3], (hair[..., 3] * np.clip(blur(UNDER, 1), 0, 1)).astype(np.uint8)]))

EYES = {'idle': ('idle', 0), 'wide': ('idle', 1), 'smug': ('idle', 2), 'hit': ('clench', 3), 'hurt': ('fear', 2), 'ko': ('fear', 3), 'scared': ('terror', 0), 'fear': ('fear', 1), 'angry': ('clench', 0), 'rage': ('shout', 0)}
BROWS = {n: (v, v) for n, v in EYES.items()}; BROWS.update(smug=(('angry', 0), ('worry', 0))); IRIS = (('terror', 0), EB[1])
MOUTHS = {'idle': ('idle', 0), 'smug': ('worry', 0), 'laugh': ('worry', 0), 'hit': ('clench', 0), 'hurt': ('fear', 0), 'ko': ('fear', 0), 'fear': ('fear', 0), 'scared': ('terror', 0), 'angry': ('angry', 0), 'clench': ('clench', 0), 'shout': ('shout', 0)}
for n, rk in EYES.items():
    c = strip(al(*rk)); ops = [opening(al(*rk), b) for b in EB]
    if n == 'ko': ops = [None, None]
    if n == 'hit': ops = [None, None]
    for o in ops:
        if o: c = whiten(c, o)
    data['open'][n] = [None if o is None else [[int(v) for v in p] for p in o[1]] for o in ops]; add('eye_' + n, rgba(c, EYE))
for n, rks in BROWS.items():
    data['brow'][n] = []
    for s in (0, 1):
        c = al(*rks[s]); b = brows(c)[s]; ok = ero(b); add('brow_%s_%d' % (n, s), rgba(bleed(c, ok), smooth(b)))
        p = np.argwhere(b)[:, ::-1].astype(float); m = p.mean(0); w, v = np.linalg.eigh(np.cov((p - m).T)); v = v[:, 1] * np.sign(v[0, 1]); data['brow'][n].append([round(float(m[0]), 1), round(float(m[1]), 1), round(float(np.arctan2(v[1], v[0])), 3)])
done = {}
for n, rk in MOUTHS.items():
    if rk in done: continue
    done[rk] = n; mc, js = jaw(al(*rk)); lo = np.clip((ys - 366) / 12, 0, 1); MOUTH = MB * (NECK * (1 - lo) + js * lo); add('mouth_' + n, rgba(mc, MOUTH))   # tabamuse kaadris jäävad põsesinikad välja
c = strip(al('idle', 3)); lc = []
for s, (x0, x1, y0, y1) in enumerate(EB): add('lid_%d' % s, rgba(c, box(x0, x1 + 4, y0 - 2, y1 - 2, 2.5)))
# iirised: ootel silmast (lau all olev osa on peegeldatud alumisest) ja hirmu silmast
# iiris: ümar tume laik avali silmas
def circ(rk, e):
    c = al(*rk); o = opening(c, e); m = ero(o[0], 1) & (lab(c)[..., 0] < 150); p = np.argwhere(biggest(nd.binary_opening(m))); a, b = p.min(0), p.max(0); return float(a[1] + b[1]) / 2, float(a[0] + b[0]) / 2, float(max(b - a)) / 2 + .4
y, x = np.mgrid[:H, :W]; rk, e = IRIS; cx, cy, rr = circ(rk, e); add('iris', rgba(al(*rk), np.clip(rr + .5 - np.hypot(x - cx, y - cy), 0, 1))); data['iris']['iris'] = [cx, cy, rr]
# 6. Peakatted: [nimi, leht, lahtri algus x (terve, lömmis), serva joon (selle all on sisemus), lähema rihma x-vahemik, rihma lühendus alates y, nihe]
HS = {n: cv2.imread(os.path.join(HERE, n + '.jpg')) for n in ('hats1', 'hats2')}; KS = 313 / 348; Y0, Y1 = 440, 1060
HATS = [('kiiver', 'hats1', (30, 451), [(20, 688), (57, 688), (86, 667), (130, 658), (191, 656), (252, 663), (308, 681), (358, 711), (391, 734), (430, 750), (460, 760)], (325, 375), (780, .80), (2, 10)),
        ('pott', 'hats1', (865, 1283), [(850, 690), (895, 672), (930, 664), (985, 661), (1060, 663), (1130, 672), (1190, 688), (1230, 706), (1255, 730), (1262, 745), (1310, 760)], (1060, 1235), (720, .82), (8, 12)),
        ('karvamüts', 'hats1', (1705, 2120), [(1690, 690), (1750, 692), (1765, 682), (1800, 674), (1860, 669), (1920, 674), (1960, 684), (1994, 692), (2150, 694)], (1994, 2150), (800, .72), (14, 14)),
        ('kauss', 'hats2', (35, 867), [(20, 690), (62, 676), (90, 680), (130, 678), (190, 685), (260, 697), (330, 715), (380, 738), (410, 762), (420, 775), (475, 785)], (230, 395), (720, .84), (8, 8)),
        ('roheline', 'hats2', (1290, 1708), [(1280, 692), (1312, 692), (1345, 670), (1390, 661), (1450, 661), (1515, 669), (1570, 690), (1615, 718), (1655, 735), (1690, 752), (1730, 760)], (1545, 1660), (780, .90), (2, 10))]
def hat(sheet, x0, sx, rim, st, sq, d, furry, loop):
    w = 440; c = HS[sheet][Y0:Y1, sx:sx + w].copy(); bg = np.median(c[:20].reshape(-1, 3), 0); df = np.sqrt(((c.astype(float) - bg) ** 2).sum(-1)); l, n = nd.label(df < 22); sz = nd.sum(df < 22, l, range(1, n + 1)); m = np.ones(l.shape, bool)
    edge = np.unique(np.r_[l[0], l[-1], l[:, 0], l[:, -1]])
    for i, s in enumerate(sz):
        if s > 60 and (i + 1 in edge or np.nonzero(l == i + 1)[0].mean() > 700 - Y0): m[l == i + 1] = 0
    l, n = nd.label(nd.binary_opening(m)); m = l == np.bincount(l[l > 0]).argmax()      # naaberkübara servad ja lahtised nööriotsad välja
    k = ero(m, 2); i = nd.distance_transform_edt(~k, return_distances=False, return_indices=True); c = c[i[0], i[1]]; al_ = cv2.GaussianBlur(ero(m).astype(np.float32), (0, 0), .9)
    z = np.zeros(m.shape, np.uint8); cv2.fillPoly(z, [np.int32([(x - x0, y - Y0) for x, y in rim] + [(w, Y1 - Y0), (0, Y1 - Y0)])], 1); inner = z > 0; yy, xx = np.mgrid[:m.shape[0], :w]
    near = inner & (((xx >= st[0] - x0) & (xx < st[1] - x0)) | ((yy > 905 - Y0) & loop)); la = lab(c)
    if not furry: near &= dil(nd.binary_opening((la[..., 1] > 131) & (la[..., 2] > 138)), 3); near |= inner & (yy > 790 - Y0) & (xx >= (176 if sq[0] == 720 else st[0] - x0 - 30))
    f = al_ * np.clip(cv2.GaussianBlur((~inner | near).astype(np.float32), (0, 0), .8), 0, 1); b = al_ * np.clip(cv2.GaussianBlur((inner & ~dil(near, 3)).astype(np.float32), (0, 0), .8) * 1.6, 0, 1)
    if loop: b = b * (yy < 905 - Y0)
    q = sq[0] - Y0; my = np.arange(m.shape[0], dtype=np.float32); my = np.where(my > q, q + (my - q) / sq[1], my); my = np.repeat(my[:, None], w, 1).astype(np.float32); mx = np.repeat(np.arange(w, dtype=np.float32)[None], m.shape[0], 0); out = []
    for a in (b, f):
        im = cv2.remap(np.dstack([c, a * 255]).astype(np.uint8), mx, my, cv2.INTER_LINEAR)     # rihmad lühemaks, et ei läheks maast läbi
        M = np.float32([[KS, 0, 44 + (30 - 66 + d[0]) * KS], [0, KS, 464 - (957 - Y0 - d[1]) * KS]]); pm = im.astype(np.float32); pm[..., :3] *= pm[..., 3:] / 255
        o = cv2.warpAffine(cv2.GaussianBlur(pm, (0, 0), .4), M, (W + 60, H), flags=cv2.INTER_LINEAR); o[..., :3] = o[..., :3] / np.maximum(o[..., 3:] / 255, 1e-3); out.append(np.clip(o, 0, 255).astype(np.uint8))
    return out
def small(o): p = o.astype(np.float32); p[..., :3] *= p[..., 3:] / 255; p = cv2.resize(p, None, fx=.7, fy=.7, interpolation=cv2.INTER_AREA); p[..., :3] /= np.maximum(p[..., 3:] / 255, 1e-3); p[p[..., 3] < 4] = 0; return np.clip(p, 0, 255).astype(np.uint8)   # peakatted 0,7 suuruses: leht jääb kergem
HN = []
for i, (nm, sheet, (xa, xb), rim, st, sq, d) in enumerate(HATS):
    for suf, sx in (('', xa), ('_hurt', xb)): bk, fr = hat(sheet, xa, sx, rim, st, sq, d, nm == 'karvamüts', nm in ('pott', 'kauss') and not suf); [add(a + '%d%s' % (i, suf), small(v)) for a, v in (('hb', bk), ('hf', fr))]
    HN.append(nm)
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
OUT = os.path.join(MOD, 'img', ID + '-rig.webp'); Image.fromarray(cv2.cvtColor(atlas, cv2.COLOR_BGRA2RGBA)).save(OUT, quality=82, alpha_quality=85, method=6)
y, x = np.nonzero(solid); wd = solid.sum(1); data['body'] = 0; data.update(sheet=ID + '-rig.webp', w=W, h=H, s=sprites, head=[int(x.min()), int(y.min()), int(x.max()), int(y.max())], body=300, lid=[282, 282], soft=.8, mz=[340, 452], half=3.05, tall=1.35, sit=.35, foot=.62, hats=HN, hatK=.7, dotFor=[])
js = json.dumps(data, separators=(',', ':'), default=float); T = re.sub(r'(/\*<%s>\*/).*?(/\*</%s>\*/)' % (ID, ID), lambda m: m[1] + js + m[2], T, flags=re.S); open(J, 'w', encoding='utf8').write(T)
print(atlas.shape, os.path.getsize(OUT) // 1024, 'kB', data['head'], data['body'], data['iris'], {k: [None if o is None else [int(min(p[1] for p in o)), int(max(p[1] for p in o))] for o in v] for k, v in data['open'].items()})
# varuleht (4 rida: ootel, hirm, pekstud, KO) juhuks, kui kihid pole veel laaditud
def still(rk):
    bc, js = jaw(al(*rk)); im = Image.fromarray(cv2.cvtColor(rgba(bc, js), cv2.COLOR_BGRA2RGBA)); k = 0.524; z = Image.new('RGBA', (256, 256)); im = im.resize((round(W * k), round(H * k)), Image.LANCZOS); z.alpha_composite(im.crop((round(200.5 * k) - 128, round(464 * k) - 218, round(200.5 * k) + 128, round(464 * k) - 218 + 256)).copy()); return z
z = Image.new('RGBA', (256, 1024))
for i, rk in enumerate((('idle', 0), ('terror', 0), ('clench', 3), ('fear', 3))): z.paste(still(rk), (0, 256 * i))
z.save(os.path.join(MOD, 'img', ID + '.webp'), quality=86, method=6)
