# Gerassimovi (foe-3) kihid rigi jaoks kuuest lehest (idle, talk, hurt, scared, angry, death; igal 6 pead). Kõik osad on Magnus Vulpi kaadritest lõigatud.
# Müts on eraldi kiht (terve ja katkine); selle all on "death" lehe mütsita pea, sealt on ka keerlevad silmad. Joondus on failis align.py.
# Käivita: python3 cut.py  -> img/foe-3-rig.webp ja andmeplokk failis js/sling-rig.js. Tähed, piisad ja aur tulevad Peskovi lehelt (foe-1-rig.webp).
from align import *
from PIL import Image
import json, re
MOD = os.path.join(HERE, '../../..'); ID = 'foe-3'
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

xs = np.arange(W)[None, :]; ys = np.arange(H)[:, None]
# 1. Müts: siluett ülalpool noka ja paela alumist joont
def solidof(c):
    bg = np.median(c[4:14, 4:60].reshape(-1, 3), 0); d = np.sqrt(((c.astype(float) - bg) ** 2).sum(-1)); l, _ = nd.label(d < 20); z = np.ones((H, W), bool)
    for e in np.unique(np.r_[l[0], l[-1], l[:, 0], l[:, -1]]): z &= ~((l == e) & (e > 0))
    return biggest(nd.binary_opening(z, iterations=2)), bg
def silof(c, solid, bg):
    core = ero(solid, 2); BC = bleed(c, core); ink = BC.astype(float) - bg; p = np.clip(((c.astype(float) - bg) * ink).sum(-1) / np.maximum((ink ** 2).sum(-1), 1), 0, 1)
    return BC, np.where(core, 1, blur(np.where(core, 1, np.clip((p - .12) / .76, 0, 1) * dil(solid)), .6))
EDGE = [(40, 236), (64, 243), (76, 248), (100, 249), (150, 251), (200, 251), (250, 246), (284, 239), (297, 233), (318, 243), (342, 260), (358, 273), (363, 262), (364, 251), (390, 251), (440, 251)]
EDGEH = [(40, 240), (52, 253), (64, 252), (76, 247), (86, 241), (100, 239), (150, 243), (200, 247), (240, 244), (280, 236)] + EDGE[8:]
def capof(c, EDGE=EDGE):
    sol, bg = solidof(c); up = np.zeros((H, W), np.uint8); cv2.fillPoly(up, [np.int32([(0, 0), (0, 236)] + EDGE + [(440, 0)])], 1); L = lab(c); m = sol & (up > 0)
    m |= dil(m, 2) & sol & (L[..., 0] < 45); m &= ~(dil(~(up > 0), 2) & (L[..., 1] > 146) & (L[..., 0] > 110) & (ys > 225)); m &= ~((xs < 296) & (ys > 230) & (L[..., 1] > 141) & (L[..., 2] < 158)); m = biggest(nd.binary_opening(m, iterations=2)); m = blur(m, 1.4) > .5; BC, sil = silof(c, sol, bg); ok = ero(m)
    return m, rgba(np.where(ok[..., None], BC, bleed(c, ok)), np.where(dil(~sol, 3), np.minimum(smooth(m), np.maximum(sil, 0)), smooth(m)))
CAP, cap = capof(B); CAPH, caph = capof(al('hurt', 0), EDGEH); CAP2 = dil(CAP, 2)

# Silmaavad
EB = ((98, 152, 260, 306), (196, 256, 260, 308))
def opening(c, b):
    L = lab(c); x0, x1, y0, y1 = b; R = np.zeros((H, W), bool); R[y0:y1, x0:x1] = 1
    wh = nd.binary_opening(R & (L[..., 1] < 143) & (L[..., 0] > 160) & (L[..., 2] < 141), structure=np.ones((2, 2))); blue = nd.binary_opening(R & (L[..., 2] < 126) & (L[..., 1] < 140) & (L[..., 0] > 38), structure=np.ones((2, 2))) & dil(wh, 12); w = wh | blue; l, n = nd.label(dil(w, 2))
    if not n: return None
    sz = nd.sum(w, l, range(1, n + 1)); w &= np.isin(l, [i + 1 for i, s in enumerate(sz) if s > 12])
    if w.sum() < 25: return None
    p = np.argwhere(w)[:, ::-1]; a, b2 = p.min(0), p.max(0); pts = p.astype(np.int32)
    if b2[1] - a[1] < 22: cx = (a[0] + b2[0]) / 2; hw = (b2[0] - a[0]) / 2; pts = np.vstack([pts, np.int32([[cx - hw * .45, a[1] - 2], [cx, a[1] - 3], [cx + hw * .45, a[1] - 2]])])   # poolsuletud silm: iiris ulatub launi
    h = cv2.convexHull(pts); z = np.zeros((H, W), np.uint8); cv2.fillConvexPoly(z, h, 1); return z > 0, h[:, 0], wh & w

# 2. Kulmud (nokk katab osa neist; vihasel ja tabamusel ulatuvad madalamale)
YR = lambda rk: (247, 296) if rk[0] == 'angry' or rk == ('hurt', 0) else (247, 269)
BH = lambda L: cv2.morphologyEx(L[..., 0].astype(np.uint8), cv2.MORPH_BLACKHAT, np.ones((9, 9), np.uint8))
def brows(c, yr=(247, 292), cut=None):
    L = lab(c); res = []; cut = CAP2 if cut is None else cut
    for e in EB:
        o = opening(c, e)
        if o and np.ptp(o[1][:, 0]) > 18 and (o[2] & ~cut).sum() > 45: cut = cut | dil(o[0], 3)
    for x0, x1 in ((84, 156), (164, 268)):
        b = np.zeros((H, W), bool); R = (slice(*yr), slice(x0, x1)); b[R] = ((L[..., 0] < 88) & (L[..., 1] < 148) & ~cut)[R]; b0 = b; b = nd.binary_opening(b, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)) > 0)
        if b.sum() < 60: b = nd.binary_opening(b0)
        l, n = nd.label(dil(b, 2)); g = b & (l == 1 + int(np.argmax([nd.sum(b, l, k + 1) for k in range(n)])))
        z = np.zeros((H, W), bool); z[R] = 1
        for _ in range(9 if yr[0] < 240 else 2): g |= dil(g, 2) & z & (L[..., 0] < (118 if yr[0] < 240 else 100)) & (L[..., 1] < 148) & (L[..., 2] > 117) & ~cut
        g = nd.binary_fill_holes(nd.binary_closing(g, iterations=2)); res.append(blur(biggest(g), 1.0) > .5)
    return res
def strip(c, yr=(247, 292), cut=None):
    m = np.zeros((H, W), bool); L = lab(c)
    for b in brows(c, yr, cut): m |= dil(b, 11 if yr[0] < 240 else 4) | (dil(b, 8) & (L[..., 0] < 95) & (L[..., 1] < 148))
    f = inpaint(c, m, 5); s = np.minimum(1, blur(m, 1.2) * 2)[..., None]; soft = cv2.GaussianBlur(f, (0, 0), 1.8)
    return (np.where(m[..., None], soft, f) * s + c * (1 - s)).astype(np.uint8)

# 3. Põhi: nägu ootel kaadrist, mütsialune osa mütsita peast (kitsendatud sama laiuseks, nahatoon ühtlustatud)
Z = bare(); NO = np.zeros((H, W), bool); ZS, zbg = solidof(Z); Zc = strip(Z, (205, 252), NO); A2 = np.float32([[293 / 285, 0, 365 - 365 * 293 / 285], [0, 1, 0]])
wr = lambda c, f=cv2.INTER_CUBIC: cv2.warpAffine(c, A2, (W, H), flags=f | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
ZB, zs = silof(Zc, ZS, zbg); ZB = wr(ZB); zs = wr(zs.astype(np.float32), cv2.INTER_LINEAR); NG = strip(B, YR(('idle', 0))); FS, fbg = solidof(B); FB, fs = silof(NG, FS, fbg)
skin = lambda c, m: np.median(c[m & (lab(c)[..., 1] > 146) & (lab(c)[..., 0] > 150)], 0); dz = skin(FB, box(160, 290, 254, 300, .1) > .5) - skin(ZB, box(120, 270, 170, 240, .1) > .5); zsk = np.clip(blur((lab(ZB)[..., 1] > 143) & (lab(ZB)[..., 0] > 130), 2), 0, 1)[..., None]
ZB = np.clip(ZB + dz * zsk, 0, 255)
low = np.clip((ys - np.where(xs < 300, 256, 278)) / 12, 0, 1) * np.ones((H, W)); low = blur(low, 3); low = np.where(dil(CAP, 3), 0, low); low = np.minimum(low, np.clip(nd.distance_transform_edt(~dil(CAP, 3)) / 8, 0, 1))
base = (FB * low[..., None] + ZB * (1 - low[..., None])).astype(np.uint8); sil = np.clip(fs * low + zs * (1 - low), 0, 1); solid = sil > .5; core = ero(solid, 2)

# 5. Silmaavad
def whiten(c, op):
    m, _, w = op; c = c.copy(); ysr = np.nonzero(m.any(1))[0]; rows = {y: np.median(c[y][w[y]], 0) for y in ysr if w[y].sum() > 2}; ky = sorted(rows)
    med = nd.gaussian_filter1d(np.array([[np.interp(y, ky, [rows[q][i] for q in ky]) for i in range(3)] for y in ysr]), 1.5, axis=0); f = c.astype(float); f[ysr] = med[:, None]
    L = lab(c); ir = dil(m & (L[..., 0] < 178), 2) & dil(m); s = np.minimum(1, blur(ir, .8) * 1.6)[..., None] * (blur(m, .6)[..., None] > .4); return (f * s + c * (1 - s)).astype(np.uint8)

face = ero(core & ~dil(CAP, 2), 3); NECK = np.clip(blur(face, 2), 0, 1)
VIS = np.clip(nd.distance_transform_edt(~dil(CAP | CAPH, 2)) / 4, 0, 1); EYE = box(86, 262, 240, 326, 4) * NECK * VIS; MOUTH = box(88, 262, 352, 479, 4) * NECK
fm = face.copy(); fm[:250] = 0; fm[:, 314:] = 0; DMG = np.clip(blur(ero(fm, 2), 3), 0, 1) * VIS
sprites, imgs, data = {}, {}, {'open': {}, 'brow': {}, 'iris': {}}
def add(name, im):
    y, x = np.nonzero(im[..., 3] > 3); x0, x1, y0, y1 = x.min(), x.max() + 1, y.min(), y.max() + 1; imgs[name] = im[y0:y1, x0:x1]; sprites[name] = [0, 0, int(x1 - x0), int(y1 - y0), int(x0), int(y0)]
add('base', rgba(base, sil)); add('cap', cap); add('cap_hurt', caph)

EYES = {'idle': ('idle', 0), 'wide': ('idle', 1), 'smug': ('idle', 2), 'hit': ('hurt', 0), 'hurt': ('hurt', 2), 'ko': ('scared', 1), 'scared': ('scared', 4), 'fear': ('scared', 5), 'angry': ('angry', 2), 'rage': ('angry', 3)}
BROWS = {n: (v, v) for n, v in EYES.items()}; BROWS.update(smug=(('angry', 1), ('idle', 1)), ko=('bare', 'bare'))     # muie: üks kulm kõrgel
MOUTHS = {'idle': ('idle', 0), 'smug': ('talk', 1), 'laugh': ('talk', 4), 'hit': ('hurt', 0), 'hurt': ('hurt', 2), 'ko': ('hurt', 5), 'fear': ('scared', 2), 'scared': ('scared', 4), 'angry': ('angry', 1), 'clench': ('angry', 2), 'shout': ('angry', 3),
          'M': ('talk', 0), 'S': ('talk', 1), 'A': ('talk', 2), 'O': ('talk', 3), 'E': ('talk', 4), 'U': ('talk', 5)}
for n, rk in EYES.items():
    c = strip(al(*rk), YR(rk)); ops = [opening(al(*rk), b) for b in EB]
    if n == 'hurt': ops[1] = None
    if n == 'hit': ops = [None, None]
    for o in ops:
        if o: c = whiten(c, o)
    data['open'][n] = [None if o is None else [[int(v) for v in p] for p in o[1]] for o in ops]; add('eye_' + n, rgba(c, EYE * box(60, 252, 224, 300, 3) if n == 'hit' else EYE))
    if n == 'hurt': add('dmg_hurt', rgba(c, DMG))
for n, rks in BROWS.items():
    data['brow'][n] = []
    for s in (0, 1):
        c = Z if rks[s] == 'bare' else al(*rks[s]); b = brows(c, (205, 252), NO)[s] if rks[s] == 'bare' else brows(c, YR(rks[s]))[s]; ok = ero(b); add('brow_%s_%d' % (n, s), rgba(bleed(c, ok), smooth(b)))
        p = np.argwhere(b)[:, ::-1].astype(float); m = p.mean(0); w, v = np.linalg.eigh(np.cov((p - m).T)); v = v[:, 1] * np.sign(v[0, 1]); data['brow'][n].append([round(float(m[0]), 1), round(float(m[1]), 1), round(float(np.arctan2(v[1], v[0])), 3)])
done = {}
for n, rk in MOUTHS.items():
    if rk in done: continue
    done[rk] = n; add('mouth_' + n, rgba(al(*rk), MOUTH * box(88, 236, 290, 530, 4) if n == 'hit' else MOUTH))   # tabamuse kaadris jäävad põsesinikad välja
c = strip(al('idle', 3), YR(('idle', 3))); lc = []
for s, (x0, x1, y0, y1) in enumerate(EB): add('lid_%d' % s, rgba(c, box(x0, x1 + 4, y0 - 2, y1 - 2, 2.5)))
# iirised: ootel silmast (lau all olev osa on peegeldatud alumisest) ja hirmu silmast
y, x = np.mgrid[:H, :W]; disc = lambda cx, cy, rr: np.clip(rr + .5 - np.hypot(x - cx, y - cy), 0, 1)
c = al('talk', 2).copy(); m2 = c.copy()      # sinine iiris: lau all olev ülemine pool on peegeldatud alumisest
for q in range(270, 283): c[q] = m2[int(round(566.2 - q))]
add('iris', rgba(c, disc(130, 283.1, 9.9))); data['iris']['iris'] = [130, 283.1, 9.9]; add('dot', rgba(al('scared', 1), disc(225, 288, 7.8))); data['iris']['dot'] = [225, 288, 7.8]
# keerlev silm (death 3)
D = S['death']; cx, cy, rr = 1109, 806, 17; c = D[cy - 20:cy + 21, cx - 20:cx + 21]; yy, xx = np.mgrid[-20:21, -20:21]; imgs['swirl'] = rgba(c, np.clip(rr + .5 - np.hypot(xx, yy), 0, 1)); sprites['swirl'] = [0, 0, 41, 41, 0, 0]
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
wd = solid.sum(1); data.update(sheet=ID + '-rig.webp', w=W, h=H, s=sprites, head=[64, 86, 376, 500], body=round(float(np.percentile(wd[wd > 0], 85)), 1), lid=[291, 289], soft=.5, dotFor=['scared', 'fear'], mz=[338, 484], half=3.05, tall=1.3)
js = json.dumps(data, separators=(',', ':'), default=float); T = re.sub(r'(/\*<%s>\*/).*?(/\*</%s>\*/)' % (ID, ID), lambda m: m[1] + js + m[2], T, flags=re.S); open(J, 'w', encoding='utf8').write(T)
print(atlas.shape, os.path.getsize(OUT) // 1024, 'kB', data['head'], data['body'], data['iris'], {k: [None if o is None else [int(min(p[1] for p in o)), int(max(p[1] for p in o))] for o in v] for k, v in data['open'].items()})
