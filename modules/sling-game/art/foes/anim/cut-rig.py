# Peskovi (foe-1) kihid rigi jaoks. Kõik osad on lõigatud olemasolevatest kaadritest (*.jpg, Magnus Vulpi kunst), midagi uut ei joonistata.
# Põhi = ootel kaader ilma juuste ja kulmudeta. Iga ilme: silmapiirkond ja suu pehme servaga, kulmud, silmaava kontuur; iiris, laug ja juuksed eraldi.
# Käivita: python3 cut-rig.py   -> img/foe-1-rig.webp ja andmeplokk failis js/sling-rig.js (märkide vahel)
from PIL import Image
import cv2, json, os, re
import numpy as np
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); MOD = os.path.join(HERE, '../../..')
FILES = ['0-idle', '1-smug', '2-hurt', '3-scared', '4-angry', '5-talk']
CX = [255, 669, 1082, 1495, 1907, 2320]; W, H, Y0 = 400, 500, 470   # ühe kaadri lahter lehel

# 1. Kaadrid ühele joonele: kontuur ja juuksed joondatakse ootel kaadriga (afiinne ECC), nägu jääb välja
SRC = [cv2.imread(os.path.join(HERE, f + '.jpg')) for f in FILES]
TX = [258, 671, 1084, 1496, 1907, 2319]   # kõneleht: pead on 1,2 korda suuremad
def cell(r, k): x = CX[k] - W // 2; return SRC[r][Y0:Y0 + H, x:x + W]
M0 = np.full((H, W), 255, np.uint8); M0[195:420, 70:270] = 0
G0 = cv2.cvtColor(cell(0, 0), cv2.COLOR_BGR2GRAY); memo = {}
def al(r, k):
    if (r, k) in memo: return memo[r, k]
    if r == 5:
        x = max(0, TX[k] - 240); c = cv2.GaussianBlur(SRC[5][440:1040, x:TX[k] + 240], (0, 0), .45); M = np.float32([[1.199, 0, TX[k] - x - 240.4], [0, 1.196, -21.8]])
        fl = cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP; g = cv2.cvtColor(cv2.warpAffine(c, M, (W, H), flags=fl, borderMode=cv2.BORDER_REPLICATE), cv2.COLOR_BGR2GRAY)
        cc, E = cv2.findTransformECC(G0, g, np.eye(2, 3, dtype=np.float32), cv2.MOTION_AFFINE, (3, 200, 1e-6), M0, 7); print('kõne', k, round(float(cc), 3))
        M = (np.vstack([M, [0, 0, 1]]) @ np.vstack([E, [0, 0, 1]]))[:2].astype(np.float32)
        memo[r, k] = cv2.warpAffine(c, M, (W, H), flags=fl, borderMode=cv2.BORDER_REPLICATE); return memo[r, k]
    c = cell(r, k); g = cv2.cvtColor(c, cv2.COLOR_BGR2GRAY); best = None
    for dy in (0, -12):
        M = np.eye(2, 3, dtype=np.float32); M[1, 2] = dy
        try: cc, M = cv2.findTransformECC(G0, g, M, cv2.MOTION_AFFINE, (3, 200, 1e-6), M0, 7)
        except cv2.error: continue
        if best is None or cc > best[0]: best = (cc, M)
    memo[r, k] = c.copy() if (r, k) == (0, 0) else cv2.warpAffine(c, best[1], (W, H), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    return memo[r, k]
lab = lambda c: cv2.cvtColor(c, cv2.COLOR_BGR2LAB).astype(int)
blur = lambda m, s: cv2.GaussianBlur(m.astype(np.float32), (0, 0), s)
def biggest(m): l, n = nd.label(m); return l == 1 + int(np.argmax(nd.sum(m, l, range(1, n + 1))))
def bleed(c, ok):   # serva värv lähimast kindlast pikslist, et taust ega nahk servast läbi ei paistaks
    i = nd.distance_transform_edt(~ok, return_distances=False, return_indices=True); n = c[i[0], i[1]].astype(np.float32)
    n = cv2.GaussianBlur(n, (0, 0), 1.6); return np.where(ok[..., None], c, n).astype(np.uint8)   # silutud, muidu jäävad triibud ("karvad")
def rgba(c, a): return np.dstack([c, np.clip(a * 255, 0, 255).astype(np.uint8)])

# 2. Siluett, juuksed
B = al(0, 0); bg = np.median(B[:40].reshape(-1, 3), 0)
d = np.sqrt(((B.astype(float) - bg) ** 2).sum(-1)); l, _ = nd.label(d < 16); out = l == l[5, 5]
solid = biggest(~out); core = nd.binary_erosion(solid, iterations=2)
# siluetti servaalfa tuleb joonistuse enda antialiasist: kui palju on pikslis tausta, kui palju kontuuri
smooth = lambda m: np.clip((blur(m, 1.5) - .5) * 1.7 + .5, 0, 1)   # sujuv serv, ilma pikslitreppideta
ink = bleed(B, core).astype(float) - bg; proj = np.clip(((B.astype(float) - bg) * ink).sum(-1) / np.maximum((ink ** 2).sum(-1), 1), 0, 1)
sil = np.where(core, 1, np.clip((proj - .12) / .76, 0, 1) * nd.binary_dilation(solid)); sil = np.where(core, 1, blur(sil, .6))
BC = np.where(core[..., None], B, bleed(B, core))
L = lab(B); hm = solid & (L[..., 1] < 139); hm[320:] = 0; hm[200:, 75:270] = 0; hm = biggest(nd.binary_opening(hm, iterations=1)) 
hm |= nd.binary_dilation(hm, iterations=3) & solid & (L[..., 1] < 139); hm[:150] |= nd.binary_fill_holes(hm)[:150] & solid[:150] & (L[:150, :, 1] < 141)
hm |= nd.binary_dilation(hm, iterations=5) & solid & (L[..., 0] < 112) & (L[..., 1] < 152) & (np.arange(H)[:, None] < 310)   # tume kontuur naha vastas kuulub juuste juurde
hm = nd.binary_closing(hm, iterations=2) & solid
skin = solid & (L[..., 1] >= 139) & (L[..., 0] > 130); l, n = nd.label(hm | nd.binary_fill_holes(hm) & ~skin); hm = biggest(l > 0)
hin = nd.binary_erosion(hm, iterations=1) & core
hair = rgba(np.where(hin[..., None], B, bleed(B, hin)), np.minimum(smooth(hm), np.where(nd.binary_dilation(solid, iterations=1), np.maximum(sil, 0), 0)))

# 3. Kulmud ja silmaavad
def brows(c):
    L = lab(c); m = L[..., 1] < 139; res = []
    for x0, x1 in ((70, 138), (166, 252)):
        b = np.zeros((H, W), bool); b[178:256, x0:x1] = m[178:256, x0:x1]
        if x0 == 70:
            for y in range(178, 256): b[y, :78 + int(max(0, (212 - y)) * .35)] = 0
        ol = (L[..., 0] > 70) & (L[..., 0] < 165) & (L[..., 2] > 134) & b
        g = biggest(nd.binary_opening(ol))
        near = nd.binary_dilation(g, iterations=5); g = g | (near & b & (L[..., 0] < 190)) | (nd.binary_dilation(g, iterations=2) & (L[..., 0] < 115))
        g |= nd.binary_dilation(g, iterations=3) & (L[..., 0] < 118) & (L[..., 1] < 150)
        res.append(blur(nd.binary_fill_holes(nd.binary_closing(g, iterations=2)), 1.1) > .5)
    return res
def strip(c):       # nahk kulmude all
    m = np.zeros((H, W), np.uint8)
    for b in brows(c): m |= (nd.binary_dilation(b, iterations=3) | (nd.binary_dilation(b, iterations=7) & (lab(c)[..., 0] < 105) & (lab(c)[..., 1] < 146))).astype(np.uint8)
    f = cv2.inpaint(c, m, 4, cv2.INPAINT_TELEA); s = blur(m > 0, 1.2)[..., None]
    soft = cv2.GaussianBlur(f, (0, 0), 2.5); f = np.where((m > 0)[..., None], soft, f)
    return (f * np.minimum(1, s * 2) + c * (1 - np.minimum(1, s * 2))).astype(np.uint8)
EB = ((78, 134, 236, 276), (180, 246, 234, 282))
def opening(c, box):
    L = lab(c); x0, x1, y0, y1 = box; R = np.zeros((H, W), bool); R[y0:y1, x0:x1] = 1
    w = R & (L[..., 1] < 137) & (L[..., 0] > 165) & (L[..., 2] < 142); l, n = nd.label(nd.binary_dilation(w))
    if not n: return None
    sz = nd.sum(w, l, range(1, n + 1)); w &= np.isin(l, [i + 1 for i, s in enumerate(sz) if s > 25])
    if w.sum() < 60: return None
    def hull(m):
        h = cv2.convexHull(np.argwhere(m)[:, ::-1].astype(np.int32)); z = np.zeros((H, W), np.uint8); cv2.fillConvexPoly(z, h, 1); return z > 0, h[:, 0]
    h, _ = hull(w); up = nd.binary_dilation(h, structure=np.ones((7, 3)))
    ir = nd.binary_opening(up & (L[..., 1] < 138) & (L[..., 0] > 66) & (L[..., 0] < 178) & (L[..., 2] < 140))
    return (*hull(w | ir), w)
def whiten(c, op):  # silmavalge iirise alla: iga rea valge mediaan
    m, _, w = op; c = c.copy(); w = nd.binary_erosion(w); ys = np.nonzero(m.any(1))[0]; rows = {}
    for y in ys:
        v = c[y][w[y]]
        if len(v) > 5: rows[y] = np.median(v, 0)
    ky = sorted(rows); med = np.array([[np.interp(y, ky, [rows[q][i] for q in ky]) for i in range(3)] for y in ys]); med = nd.gaussian_filter1d(med, 1.5, axis=0)
    f = c.astype(float); f[ys] = med[:, None]; L = lab(c)
    iris = nd.binary_dilation(m & (L[..., 0] < 178), iterations=2) & nd.binary_dilation(m)
    s = np.minimum(1, blur(iris, .8) * 1.6)[..., None] * (blur(m, .6)[..., None] > .4)
    return (f * s + c * (1 - s)).astype(np.uint8)

def box(x0, x1, y0, y1, f):
    m = np.zeros((H, W)); m[y0:y1, x0:x1] = 1; return np.clip((blur(m, f) - .04) / .92, 0, 1)
face = nd.binary_erosion(core & ~nd.binary_dilation(hm, iterations=3), iterations=7)
EYE = box(80, 258, 208, 296, 5) * np.clip(blur(nd.binary_dilation(face, iterations=4), 1.5), 0, 1)
MOUTH = box(84, 256, 317, 440, 5) * np.clip(blur(face, 3), 0, 1)
fm = face.copy(); fm[:174] = 0; DMG = np.clip(blur(nd.binary_erosion(fm, iterations=3), 3), 0, 1)

sprites, imgs, data = {}, {}, {}
def add(name, im):
    ys, xs = np.nonzero(im[..., 3] > 3); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    imgs[name] = im[y0:y1, x0:x1]; sprites[name] = [0, 0, int(x1 - x0), int(y1 - y0), int(x0), int(y0)]
base = strip(BC)
under = cv2.inpaint(base, nd.binary_dilation(hm, iterations=5).astype(np.uint8), 5, cv2.INPAINT_TELEA)
dk = np.median(B[hm & (L[..., 0] < 150) & (L[..., 0] > 100)], 0)          # juuste all: ääre juures nahk, sügavamal juuste varjutoon
deep = np.clip((nd.distance_transform_edt(hm) - 9) / 8, 0, 1)[..., None]; skin2 = under * (1 - deep) + dk * deep
hmask = np.clip(blur(nd.binary_dilation(hm, iterations=4), 1), 0, 1)[..., None]; 
jaw = solid & ~hm & ~nd.binary_erosion(solid, iterations=9); jaw[:240] = 0; hmask = hmask * (1 - np.clip(blur(nd.binary_dilation(jaw), .8), 0, 1))[..., None]   # lõua kontuur jääb juuste all terveks
base = (skin2 * hmask + base * (1 - hmask)).astype(np.uint8)
inner = nd.binary_erosion(solid, iterations=7); lower = np.zeros((H, W), bool); lower[:] = ~nd.binary_dilation(hm, iterations=2); lower[236:] = 1
add('base', rgba(base, np.where(lower, sil, np.minimum(sil, blur(inner, 1)))))
add('hair', hair)

EYES = {'idle': (0, 0), 'wide': (0, 1), 'smug': (1, 3), 'hit': (2, 0), 'hurt': (2, 5), 'ko': (2, 2), 'scared': (3, 3), 'fear': (3, 4), 'angry': (4, 0), 'rage': (4, 1)}
BROWS = {**EYES, 'smug': (1, 1)}
MOUTHS = {'idle': (0, 0), 'smile': (0, 3), 'smug': (1, 3), 'laugh': (1, 2), 'hit': (2, 0), 'hurt': (2, 5), 'ko': (2, 2), 'fear': (3, 4), 'scared': (3, 3), 'angry': (4, 0), 'clench': (4, 1), 'shout': (4, 2),
          'M': (5, 0), 'S': (5, 1), 'A': (5, 2), 'O': (5, 3), 'E': (5, 4), 'U': (5, 5)}   # kõne: kinni, veidi lahti, A, O, E, U
data['open'] = {}; data['brow'] = {}
for n, rk in EYES.items():
    c = strip(al(*rk)); ops = [opening(al(*rk), b) for b in EB]
    if n == 'ko' or n == 'hurt': ops[1] = None
    for o in ops:
        if o: c = whiten(c, o)
    data['open'][n] = [None if o is None else [[int(v) for v in p] for p in o[1]] for o in ops]
    add('eye_' + n, rgba(c, EYE * box(60, 248, 219, 320, 3) if n == 'hit' else EYE))   # tabamuse kaadris jääb plaastri nurk välja
    if n in ('hurt', 'ko'): add('dmg_' + n, rgba(c, DMG)) if n == 'hurt' else None
for n, rk in BROWS.items():
    c = al(*rk); data['brow'][n] = []
    for s, b in enumerate(brows(c)):
        ok = nd.binary_erosion(b); add('brow_%s_%d' % (n, s), rgba(np.where(ok[..., None], c, bleed(c, ok)), smooth(b)))
        p = np.argwhere(b)[:, ::-1].astype(float); m = p.mean(0); w, v = np.linalg.eigh(np.cov((p - m).T)); v = v[:, 1] * np.sign(v[0, 1])
        data['brow'][n].append([round(float(m[0]), 1), round(float(m[1]), 1), round(float(np.arctan2(v[1], v[0])), 3)])
for n, rk in MOUTHS.items(): add('mouth_' + n, rgba(al(*rk), MOUTH * box(106, 300, 300, 460, 4) if n == 'laugh' else MOUTH))   # naeru kaadris jäävad õhujooned välja
# laud: suletud silmad (ootel, kaader 4), ka täislapp pilgutuse lõpuks
c = strip(al(0, 3))
for s, (x0, x1, y0, y1) in enumerate(EB): add('lid_%d' % s, rgba(c, box(x0 - 4, x1 + 6, y0 - 8, y1 + 2, 2.5)))
# iirised: hall (avali silm) ja hirmu täpp
def iris(rk, cx, cy, r, name):
    c = al(*rk); yy, xx = np.mgrid[:H, :W]; a = np.clip(r + .5 - np.hypot(xx - cx, yy - cy), 0, 1); add(name, rgba(c, a)); data.setdefault('iris', {})[name] = [cx, cy, r]
iris((0, 1), 211.5, 257.5, 10, 'iris'); iris((3, 3), 204.5, 256, 5, 'dot')
# efektid lehtedelt: tähed, higipiisad, aur (taust maha, värv jääb)
def fx(name, r, x0, y0, x1, y1):
    c = SRC[r][y0:y1, x0:x1]; b = np.median(SRC[r][:60].reshape(-1, 3), 0); dd = np.sqrt(((c.astype(float) - b) ** 2).sum(-1)); l, _ = nd.label(dd < 14)
    e = np.unique(np.r_[l[0], l[-1], l[:, 0], l[:, -1]]); o = np.isin(l, e[e > 0]); s = nd.binary_erosion(biggest(~o)); k = nd.binary_erosion(s)
    im = rgba(np.where(k[..., None], c, bleed(c, k)), np.clip(blur(s, .6), 0, 1)); ys, xs = np.nonzero(s); im = im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    imgs[name] = im; sprites[name] = [0, 0, im.shape[1], im.shape[0], 0, 0]
fx('star', 2, 1536, 484, 1584, 530); fx('drop', 3, 858, 638, 922, 684); fx('puff', 4, 1634, 536, 1688, 594)

# 4. Leht
AW = 1024; x = y = sh = 0
for n in sorted(imgs, key=lambda n: -imgs[n].shape[0]):
    h, w = imgs[n].shape[:2]
    if x + w + 10 > AW: x = 0; y += sh + 10; sh = 0
    sprites[n][0], sprites[n][1] = x, y; x += w + 10; sh = max(sh, h)
atlas = np.zeros((y + sh, AW, 4), np.uint8)
for n, im in imgs.items(): X, Y = sprites[n][:2]; atlas[Y:Y + im.shape[0], X:X + im.shape[1]] = im
OUT = os.path.join(MOD, 'img/foe-1-rig.webp'); Image.fromarray(cv2.cvtColor(atlas, cv2.COLOR_BGRA2RGBA)).save(OUT, quality=86, alpha_quality=90, method=6)
ys, xs = np.nonzero(solid); wd = solid.sum(1); data.update(sheet='foe-1-rig.webp', w=W, h=H, s=sprites, head=[int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())], body=round(float(np.percentile(wd[wd > 0], 85)), 1))
J = os.path.join(MOD, 'js/sling-rig.js'); js = json.dumps(data, separators=(',', ':'))
if os.path.exists(J):
    t = open(J, encoding='utf8').read(); t = re.sub(r"(/\*<foe-1>\*/).*?(/\*</foe-1>\*/)", lambda m: m[1] + js + m[2], t, flags=re.S); open(J, 'w', encoding='utf8').write(t)
else: print(js)
print(atlas.shape, os.path.getsize(OUT) // 1024, 'kB', data['head'], data['body'], len(js))
