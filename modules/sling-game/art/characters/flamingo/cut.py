# Roosa flamingo (projectile:boost) ja tema muna (projectile:egg). Lehed: idle (seisab), fly (lend, tiib koos), hit (sasitud), parts (tiivad, sall, suled), egg.
# Iga kaader on terve joonistus Magnus Vulpi lehelt, joondatud saba ja põhja järgi. Lennul katab "nowing" kokkupandud tiiva kinni ja lahtised tiivad lehvivad eraldi.
# Käivita: python3 cut.py  -> img/char-boost-rig.webp, img/char-egg-rig.webp, img/fx-egg.webp ja andmeplokid failis js/sling-rig.js
import cv2, os, json, re
import numpy as np
from scipy import ndimage as nd
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); MOD = os.path.join(HERE, '../../..')
blur = lambda m, s: cv2.GaussianBlur(m.astype(np.float32), (0, 0), s)
dil = lambda m, n=1: nd.binary_dilation(m, iterations=n)
ero = lambda m, n=1: nd.binary_erosion(m, iterations=n)
def bleed(c, ok):
    i = nd.distance_transform_edt(~ok, return_distances=False, return_indices=True); n = blur(c[i[0], i[1]], 1.2); return np.where(ok[..., None], c, n).astype(np.uint8)
def sil(c, th=20, big=12):      # kõik tükid (ka lahtine kulm ja karv), taust välja; taustavärvi augud keha sees jäävad auguks ainult siis, kui on päris taust
    bg = np.median(c[:3].reshape(-1, 3), 0); d = np.sqrt(((c.astype(float) - bg) ** 2).sum(-1)); l, _ = nd.label(d < th); so = l != l[1, 1]; l, n = nd.label(so, np.ones((3, 3))); sz = nd.sum(so, l, range(1, n + 1)); so = np.isin(l, 1 + np.nonzero(sz > big)[0])
    h, n = nd.label(d < th); so &= ~np.isin(h, [i for i in range(1, n + 1) if (h == i).sum() > 12 and np.median(d[h == i]) < 6])      # taust jalgade ja lehtede vahel
    co = ero(so, 2); bc = bleed(c, co if co.any() else so); ink = bc.astype(float) - bg; p = np.clip(((c.astype(float) - bg) * ink).sum(-1) / np.maximum((ink ** 2).sum(-1), 1), 0, 1)
    return np.dstack([bc, np.clip(np.where(co, 1, blur(np.where(co, 1, np.clip((p - .12) / .76, 0, 1) * dil(so)), .5)) * 255, 0, 255).astype(np.uint8)])
S = {n: cv2.imread(os.path.join(HERE, n + '.jpg')) for n in ('idle', 'fly', 'hit', 'parts', 'egg')}; BG = {n: np.median(s[:20].reshape(-1, 3), 0) for n, s in S.items()}
def boxes(n, mn=9000):
    l, _ = nd.label(nd.binary_closing(np.abs(S[n].astype(float) - BG[n]).max(-1) > 40, iterations=2)); return sorted((s[1].start, s[0].start, s[1].stop, s[0].stop) for s in nd.find_objects(l) if (s[1].stop - s[1].start) * (s[0].stop - s[0].start) > mn)
LAB = {n: nd.label(nd.binary_closing(np.abs(S[n].astype(float) - BG[n]).max(-1) > 24, iterations=2))[0] for n in S}
def alone(n, b):      # ainult see kuju, naabrid (nokk ja saba ulatuvad üksteise kohale) taustaks
    l = LAB[n]; w = l[b[1]:b[3], b[0]:b[2]]; me = np.argmax(np.bincount(w[w > 0])); im = S[n].copy(); sz = np.bincount(l.ravel()); far = np.ones(l.shape, bool); far[max(0, b[1] - 12):b[3] + 12, b[0] - 8:b[2] + 12] = False
    im[dil((l > 0) & (l != me) & ((sz[l] > 700) | far), 4) & ~dil(l == me, 2)] = BG[n]; return im
def crop(n, x, y, w, h, k, im=None): return sil(cv2.resize((S[n] if im is None else im)[y:y + h, x:x + w], None, fx=k, fy=k, interpolation=cv2.INTER_AREA))
imgs, anch = {}, {}
def strip(n, names, pre, k, ax, ay, top, wide):     # ankur (ax, ay) esimese kaadri lehe koordinaatides
    B = boxes(n); assert len(B) == len(names), (n, B); x0, bot = B[0][0], B[0][3]
    for nm, b in zip(names, B):
        im = alone(n, b)
        imgs[pre + nm] = crop(n, b[0] - 8, b[3] - top, wide, top + 10, k, im); anch[pre + nm] = [(ax - x0 + 8) * k, (ay - bot + top) * k]
strip('idle', ['bored', 'shut', 'side', 'yawn', 'angry', 'smug'], 'st_', .40, 262, 1068, 660, 440)
strip('fly', ['bored', 'wind', 'push', 'happy', 'shock', 'dizzy'], 'fl_', .80, 165, 728, 172, 408)
strip('hit', ['shock', 'dizzy', 'angry', 'bored'], 'ru_', .42, 372, 742, 500, 600)

# kokkupandud tiiva kate: keha sujuv värv tiiva kohal
F = S['fly']; y0, x0 = 630, 30; c = F[y0:y0 + 200, x0:x0 + 420].copy(); m = np.zeros(c.shape[:2], np.uint8); P = [(101, 679), (112, 668), (150, 660), (182, 663), (212, 688), (222, 712), (214, 738), (180, 750), (130, 750), (100, 738), (93, 722), (97, 704)]
cv2.fillPoly(m, [np.int32([(x - x0, y - y0) for x, y in P])], 1); m = m > 0; f = c.astype(np.float32); dark = cv2.cvtColor(c, cv2.COLOR_BGR2LAB)[..., 0] < 150; ring = dil(m, 5) & ~m & ~dil(dark, 2); i = nd.distance_transform_edt(~ring, return_distances=False, return_indices=True); g = f.copy(); g[m] = f[i[0], i[1]][m]
for s in (18, 12, 8, 5, 3): q = blur(np.where((m | ring)[..., None], g, 0), s) / np.maximum(blur(m | ring, s), 1e-3)[..., None]; g[m] = q[m]
im = np.dstack([g, blur(m, 1.6) * 255 * (dil(m, 2))]).clip(0, 255); im = cv2.resize(im, None, fx=.8, fy=.8, interpolation=cv2.INTER_AREA); imgs['nowing'] = im.astype(np.uint8); anch['nowing'] = [(165 - x0) * .8, (728 - y0) * .8]

# tiivad (kaugem tiib on sama, tumedam), sall, suled
KW = .36; yy, xx = np.mgrid[:F.shape[0], :F.shape[1]]
def wing(nm, b, sh, keep=None):
    im = S['parts'].copy()
    if keep is not None: im[~keep] = BG['parts']
    w = crop('parts', b[0] - 8, b[1] - 8, b[2] - b[0] + 16, b[3] - b[1] + 16, KW, im); imgs['w_' + nm] = w; d = w.copy(); d[..., :3] = (w[..., :3] * np.float32([.80, .76, .86])).astype(np.uint8); imgs['v_' + nm] = d; anch['w_' + nm] = anch['v_' + nm] = [(sh[0] - b[0] + 8) * KW, (sh[1] - b[1] + 8) * KW]
wing('up', (108, 458, 418, 900), (350, 858)); wing('back', (432, 604, 920, 840), (862, 772)); wing('down', (950, 568, 1245, 996), (1165, 650), (xx < np.where(yy < 680, 1245, np.minimum(1219, 1186 + (yy - 680) * .55))) & (xx > 945))
def one(nm, n, b, k, ax=.5, ay=.5):
    im = alone(n, b); w = crop(n, b[0] - 10, b[1] - 10, b[2] - b[0] + 20, b[3] - b[1] + 20, k, im); imgs[nm] = w; anch[nm] = [w.shape[1] * ax, w.shape[0] * ay]
one('scarf', 'parts', (1758, 604, 2124, 846), .34)
for i, b in enumerate([(2204, 630, 2288, 748), (2306, 564, 2446, 776), (2188, 762, 2452, 888)]): one('fe%d' % i, 'parts', b, .34)
J = os.path.join(MOD, 'js/sling-rig.js'); T = open(J, encoding='utf8').read(); Q = json.loads(re.search(r'/\*<foe-1>\*/(.*?)/\*</foe-1>\*/', T, re.S)[1]); PA = cv2.cvtColor(np.array(Image.open(os.path.join(MOD, 'img', Q['sheet'])).convert('RGBA')), cv2.COLOR_RGBA2BGRA); x, y, w, h = Q['s']['star'][:4]; imgs['star'] = PA[y:y + h, x:x + w]; anch['star'] = [0, 0]

def save(ID, key, AW, extra):
    global T
    sp = {}; x = y = sh = 0
    for n in sorted(imgs, key=lambda n: -imgs[n].shape[0]):
        h, w = imgs[n].shape[:2]
        if x + w + 10 > AW: x = 0; y += sh + 10; sh = 0
        sp[n] = [x, y, w, h, round(anch[n][0], 1), round(anch[n][1], 1)]; x += w + 10; sh = max(sh, h)
    at = np.zeros((y + sh, AW, 4), np.uint8)
    for n, im in imgs.items(): X, Y = sp[n][:2]; at[Y:Y + im.shape[0], X:X + im.shape[1]] = im
    sp['star'] = sp['star'][:4] + [0, 0] if 'star' in sp else None
    if sp['star'] is None: del sp['star']
    OUT = os.path.join(MOD, 'img', ID + '-rig.webp'); Image.fromarray(cv2.cvtColor(at, cv2.COLOR_BGRA2RGBA)).save(OUT, quality=85, alpha_quality=90, method=6)
    data = dict(sheet=ID + '-rig.webp', w=300, h=300, s=sp, open={}, iris={}, brow={'idle': [[0, 0, 0], [0, 0, 0]]}, head=[0, 0, 200, 260], body=200, proj=1, noShadow=1, **extra)
    js = json.dumps(data, separators=(',', ':'), default=float); T, c = re.subn(r'(/\*<%s>\*/).*?(/\*</%s>\*/)' % (key, key), lambda m: m[1] + js + m[2], T, flags=re.S); assert c == 1; print(ID, at.shape, os.path.getsize(OUT) // 1024, 'kB')
save('char-boost', 'boost', 1400, dict(bird=1, tall=1.1))

# muna
imgs, anch = {}, {}; B = boxes('egg', 20000); print(len(B), B)
for nm, b in zip(['bored', 'scared', 'crack'], B[:3]): one('egg_' + nm, 'egg', b, .34)
save('char-egg', 'egg', 512, dict(egg=1)); open(J, 'w', encoding='utf8').write(T)
# plahvatuse tükid: ülemine koor, alumine koor, rebu (igaüks 128 px lahtris); mootor laseb need paugust välja lennata
one('a', 'egg', B[4], .34); one('b', 'egg', B[5], .34)
x, y = 1288, 560; c = S['egg'][y:946, x:1726].copy(); h = cv2.cvtColor(c, cv2.COLOR_BGR2HSV).astype(int); m = (h[..., 1] > 88) & (h[..., 0] > 9) & (h[..., 0] < 32) & (h[..., 2] > 130); l, n = nd.label(nd.binary_closing(m, iterations=2)); m = l == 1 + int(np.argmax(nd.sum(m, l, range(1, n + 1)))); m = nd.binary_fill_holes(dil(m, 2)); c[~m] = BG['egg']
c = cv2.copyMakeBorder(c, 8, 8, 8, 8, cv2.BORDER_CONSTANT, value=BG['egg'].tolist()); imgs['y'] = sil(cv2.resize(c, None, fx=.30, fy=.30, interpolation=cv2.INTER_AREA))
o = np.zeros((128, 384, 4), np.uint8)
for i, n in enumerate('aby'):
    w = imgs[n]; ay, ax = np.nonzero(w[..., 3] > 8); w = w[ay.min():ay.max() + 1, ax.min():ax.max() + 1][:128, :128]; X, Y = i * 128 + (128 - w.shape[1]) // 2, (128 - w.shape[0]) // 2; o[Y:Y + w.shape[0], X:X + w.shape[1]] = w
Image.fromarray(cv2.cvtColor(o, cv2.COLOR_BGRA2RGBA)).save(os.path.join(MOD, 'img/fx-egg.webp'), quality=88, method=6)
