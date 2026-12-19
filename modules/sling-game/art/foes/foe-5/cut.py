# Putini (foe-5) kihid rigi jaoks seitsmest lehest (idle, talk, hurt, scared, scared2, panic, angry; igal 6 pead). Kõik osad on Magnus Vulpi kaadritest lõigatud.
# Käivita: python3 cut.py  -> img/foe-5-rig.webp ja andmeplokk failis js/sling-rig.js. Tähed, piisad ja aur tulevad Peskovi lehelt (foe-1-rig.webp).
from PIL import Image
import cv2, json, os, re
import numpy as np
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); MOD = os.path.join(HERE, '../../..'); ID = 'foe-5'
W, H = 400, 500; SH = ['idle', 'talk', 'hurt', 'scared', 'scared2', 'panic', 'angry']; FL = cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP
S = {n: cv2.imread(os.path.join(HERE, n + '.jpg')) for n in SH}

# 1. Joondus: pea laius ja põhi annavad alguse, ECC kontuuri järgi viimistleb
def heads(im):
    bg = np.median(im[:200].reshape(-1, 3), 0); m = np.sqrt(((im - bg) ** 2).sum(-1)) > 60; m[:700] = 0; l, _ = nd.label(m)
    return sorted((s[1].start, s[1].stop, s[0].stop) for s in nd.find_objects(l) if s[1].stop - s[1].start > 250)
G = {n: heads(S[n]) for n in SH}
def warp(im, M): return cv2.warpAffine(cv2.GaussianBlur(im, (0, 0), .45 * M[0, 0]) if M[0, 0] > 1.05 else im, np.float32(M), (W, H), flags=FL, borderMode=cv2.BORDER_REPLICATE)
def init(g): s = (g[1] - g[0]) / 313; return np.float32([[s, 0, (g[0] + g[1]) / 2 - s * 200.5], [0, s, g[2] - s * 464]])
B = warp(S['idle'], init(G['idle'][0])); G0 = cv2.cvtColor(B, cv2.COLOR_BGR2GRAY)
M0 = np.full((H, W), 255, np.uint8); M0[180:420, 60:290] = 0; M0[:70] = 0; memo = {('idle', 0): B}
def al(n, k):
    if (n, k) not in memo:
        M = init(G[n][k]); cc, E = cv2.findTransformECC(G0, cv2.cvtColor(warp(S[n], M), cv2.COLOR_BGR2GRAY), np.eye(2, 3, dtype=np.float32), cv2.MOTION_AFFINE, (3, 200, 1e-6), M0, 7)
        memo[n, k] = warp(S[n], (np.vstack([M, [0, 0, 1]]) @ np.vstack([E, [0, 0, 1]]))[:2])
    return memo[n, k]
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
    for x0, x1 in ((64, 134), (163, 250)):
        b = np.zeros((H, W), bool); R = (slice(204, 258), slice(x0, x1)); b[R] = ((L[..., 0] < 162) & (L[..., 1] < 146))[R]; b = nd.binary_opening(b); l, n = nd.label(dil(b, 2)); g = b & (l == 1 + int(np.argmax([nd.sum(b, l, k + 1) for k in range(n)])))
        z = np.zeros((H, W), bool); z[R] = 1
        for _ in range(3): g |= dil(g, 2) & z & (L[..., 0] < 186) & (L[..., 1] < 147)
        g = nd.binary_fill_holes(nd.binary_closing(g, iterations=2)); res.append(blur(biggest(g), 1.0) > .5)
    return res
def strip(c):
    m = np.zeros((H, W), bool); L = lab(c)
    for b in brows(c): m |= dil(b, 4) | (nd.binary_dilation(b, np.ones((9, 27))) & (L[..., 0] < 175) & (L[..., 1] < 147) & (ys < 252))
    f = inpaint(c, m, 5); s = np.minimum(1, blur(m, 1.2) * 2)[..., None]; soft = cv2.GaussianBlur(f, (0, 0), 1.8)
    return (np.where(m[..., None], soft, f) * s + c * (1 - s)).astype(np.uint8)
xs = np.arange(W)[None, :]; ys = np.arange(H)[:, None]

# 3. Siluett ja juuksed
bg = np.median(B[:40].reshape(-1, 3), 0); d = np.sqrt(((B.astype(float) - bg) ** 2).sum(-1)); l, _ = nd.label(d < 18); solid = biggest(l != l[5, 5])
NG = strip(B); core = ero(solid, 2); BC = bleed(NG, core)
ink = BC.astype(float) - bg; proj = np.clip(((B.astype(float) - bg) * ink).sum(-1) / np.maximum((ink ** 2).sum(-1), 1), 0, 1)
sil = np.where(core, 1, blur(np.where(core, 1, np.clip((proj - .12) / .76, 0, 1) * dil(solid)), .6))
L = lab(NG); hm = solid & (L[..., 1] < 143) & (L[..., 0] < 205); hm[278:] = 0; hm[140:170, 112:262] = 0; hm[170:, 82:280] = 0; hm = nd.binary_opening(hm); l, n = nd.label(hm); sz = nd.sum(hm, l, range(1, n + 1)); hm = np.isin(l, [i + 1 for i, s in enumerate(sz) if s > 200])
hm |= dil(hm, 5) & solid & (L[..., 0] < 112) & (L[..., 1] < 148) & (ys < 278); hm = nd.binary_closing(hm, iterations=2) & solid
hin = ero(hm) & core; hair = rgba(np.where(hin[..., None], BC, bleed(BC, hin)), np.minimum(smooth(hm), np.where(dil(solid), np.where(hm, np.maximum(sil, 0), 1), 0)))

# 5. Silmaavad
EB = ((82, 134, 240, 282), (172, 242, 240, 284))
def opening(c, b):
    L = lab(c); x0, x1, y0, y1 = b; R = np.zeros((H, W), bool); R[y0:y1, x0:x1] = 1
    wh = nd.binary_opening(R & (L[..., 1] < 142) & (L[..., 0] > 172) & (L[..., 2] < 141), structure=np.ones((2, 2))); blue = nd.binary_opening(R & (L[..., 2] < 125) & (L[..., 0] > 38), structure=np.ones((2, 2))) & dil(wh, 12); w = wh | blue; l, n = nd.label(dil(w, 2))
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
EYE = box(68, 258, 206, 297, 4) * NECK; MOUTH = np.maximum(box(70, 250, 352, 441, 4), box(90, 214, 306, 441, 4)) * NECK; fm = face.copy(); fm[:202] = 0; fm[:, 296:] = 0; DMG = np.clip(blur(ero(fm, 2), 3), 0, 1)
sprites, imgs, data = {}, {}, {'open': {}, 'brow': {}, 'iris': {}}
def add(name, im):
    y, x = np.nonzero(im[..., 3] > 3); x0, x1, y0, y1 = x.min(), x.max() + 1, y.min(), y.max() + 1; imgs[name] = im[y0:y1, x0:x1]; sprites[name] = [0, 0, int(x1 - x0), int(y1 - y0), int(x0), int(y0)]
under = inpaint(BC, dil(hm, 5), 5); dk = np.median(B[hm & (L[..., 0] < 110) & (L[..., 0] > 60)], 0); deep = np.clip((nd.distance_transform_edt(hm) - 7) / 7, 0, 1)[..., None]
hk = np.clip(blur(dil(hm, 4), 1), 0, 1)[..., None]; base = ((under * (1 - deep) + dk * deep) * hk + BC * (1 - hk)).astype(np.uint8); inner = ero(solid, 5); low = ~dil(hm, 2); low[236:] = 1
add('base', rgba(base, np.where(low, sil, np.minimum(sil, blur(inner, 1))))); add('hair', hair)

EYES = {'idle': ('idle', 0), 'wide': ('scared2', 0), 'smug': ('idle', 1), 'hit': ('hurt', 0), 'hurt': ('hurt', 2), 'ko': ('hurt', 5), 'scared': ('panic', 0), 'fear': ('scared2', 4), 'angry': ('angry', 2), 'rage': ('angry', 3)}
BROWS = {n: (v, v) for n, v in EYES.items()}; BROWS.update(wide=(('idle', 1),) * 2, smug=(('idle', 0), ('scared', 1)), scared=(('panic', 2),) * 2)     # muie: üks kulm kõrgel
MOUTHS = {'idle': ('idle', 0), 'smug': ('talk', 1), 'laugh': ('talk', 4), 'hit': ('hurt', 0), 'hurt': ('hurt', 2), 'ko': ('hurt', 5), 'fear': ('scared', 2), 'scared': ('panic', 0), 'angry': ('angry', 1), 'clench': ('angry', 2), 'shout': ('angry', 3),
          'M': ('talk', 0), 'S': ('talk', 1), 'A': ('talk', 2), 'O': ('talk', 3), 'E': ('talk', 4), 'U': ('talk', 5)}
for n, rk in EYES.items():
    c = strip(al(*rk)); ops = [opening(al(*rk), b) for b in EB]
    if n in ('ko', 'hurt'): ops[1] = None
    if n == 'hit': ops = [None, None]
    for o in ops:
        if o: c = whiten(c, o)
    data['open'][n] = [None if o is None else [[int(v) for v in p] for p in o[1]] for o in ops]; add('eye_' + n, rgba(c, EYE * box(60, 290, 224, 282, 3) if n == 'hit' else EYE))
    if n == 'hurt': add('dmg_hurt', rgba(c, DMG))
for n, rks in BROWS.items():
    data['brow'][n] = []
    for s in (0, 1):
        c = al(*rks[s]); b = brows(c)[s]; ok = ero(b); add('brow_%s_%d' % (n, s), rgba(bleed(c, ok), smooth(b)))
        p = np.argwhere(b)[:, ::-1].astype(float); m = p.mean(0); w, v = np.linalg.eigh(np.cov((p - m).T)); v = v[:, 1] * np.sign(v[0, 1]); data['brow'][n].append([round(float(m[0]), 1), round(float(m[1]), 1), round(float(np.arctan2(v[1], v[0])), 3)])
done = {}
for n, rk in MOUTHS.items():
    if rk in done: continue
    done[rk] = n; add('mouth_' + n, rgba(al(*rk), MOUTH * box(88, 214, 290, 470, 4) if n == 'hit' else MOUTH))   # tabamuse kaadris jäävad põsesinikad välja
c = strip(al('idle', 3)); lc = []
for s, (x0, x1, y0, y1) in enumerate(EB): add('lid_%d' % s, rgba(c, box(x0, x1 + 4, y0 - 2, y1 - 2, 2.5)))
# iirised: ootel silmast (lau all olev osa on peegeldatud alumisest) ja hirmu silmast
c = al('scared2', 0).copy(); y, x = np.mgrid[:H, :W]; cx, cy, rr = 110, 262.6, 8.3       # sinine iiris; alumine serv on lau taga, peegeldatud ülemisest
for q in range(268, 274): c[q] = c[int(round(2 * cy)) - q]
add('iris', rgba(c, np.clip(rr + .5 - np.hypot(x - cx, y - cy), 0, 1))); data['iris']['iris'] = [cx, cy, rr]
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
y, x = np.nonzero(solid); wd = solid.sum(1); data.update(sheet=ID + '-rig.webp', w=W, h=H, s=sprites, head=[int(x.min()), int(y.min()), int(x.max()), int(y.max())], body=round(float(np.percentile(wd[wd > 0], 85)), 1), lid=[270, 272], soft=.3, dotFor=[])
js = json.dumps(data, separators=(',', ':'), default=float); T = re.sub(r'(/\*<%s>\*/).*?(/\*</%s>\*/)' % (ID, ID), lambda m: m[1] + js + m[2], T, flags=re.S); open(J, 'w', encoding='utf8').write(T)
print(atlas.shape, os.path.getsize(OUT) // 1024, 'kB', data['head'], data['body'], data['iris'], {k: [None if o is None else [int(min(p[1] for p in o)), int(max(p[1] for p in o))] for o in v] for k, v in data['open'].items()})
