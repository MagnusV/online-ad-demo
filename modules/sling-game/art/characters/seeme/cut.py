# Päevalilleseeme (projectile:split): püstine seeme (idle), lendav seeme (fly), kest (shell) ja terav must tuum (kern), igal 6 kaadrit.
# Iga kaader on terve joonistus Magnus Vulpi lehelt, sama suure aknaga, nii et näovahetus ei nihuta keha.
# Käivita: python3 cut.py  -> img/char-split-rig.webp ja andmeplokk failis js/sling-rig.js. Täht tuleb Peskovi lehelt.
import cv2, os, json, re
import numpy as np
from scipy import ndimage as nd
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); MOD = os.path.join(HERE, '../../..'); ID = 'char-split'; K = .55
blur = lambda m, s: cv2.GaussianBlur(m.astype(np.float32), (0, 0), s)
dil = lambda m, n=1: nd.binary_dilation(m, iterations=n)
ero = lambda m, n=1: nd.binary_erosion(m, iterations=n)
def bleed(c, ok):
    i = nd.distance_transform_edt(~ok, return_distances=False, return_indices=True); n = blur(c[i[0], i[1]], 1.2); return np.where(ok[..., None], c, n).astype(np.uint8)
def sil(c, th=20, holes=False):
    bg = np.median(c[:4].reshape(-1, 3), 0); d = np.sqrt(((c.astype(float) - bg) ** 2).sum(-1)); l, _ = nd.label(d < th); so = l != l[1, 1]; l, n = nd.label(so); sz = nd.sum(so, l, range(1, n + 1)); so = l == 1 + int(np.argmax(sz))
    if holes: h, n = nd.label(d < th); so &= ~np.isin(h, [i for i in range(1, n + 1) if (h == i).sum() > 8 and np.median(d[h == i]) < 7])
    co = ero(so, 2); bc = bleed(c, co); ink = bc.astype(float) - bg; p = np.clip(((c.astype(float) - bg) * ink).sum(-1) / np.maximum((ink ** 2).sum(-1), 1), 0, 1)
    return np.dstack([bc, np.clip(np.where(co, 1, blur(np.where(co, 1, np.clip((p - .12) / .76, 0, 1) * dil(so)), .5)) * 255, 0, 255).astype(np.uint8)])
S = {n: cv2.imread(os.path.join(HERE, n + '.jpg')) for n in ('idle', 'fly', 'shell', 'kern')}
def boxes(im):      # kehade servad lehel, vasakult paremale
    bg = np.median(im[:20].reshape(-1, 3), 0); l, n = nd.label(nd.binary_closing(np.abs(im.astype(float) - bg).max(-1) > 40, iterations=2)); o = [(s[1].start, s[0].start, s[1].stop, s[0].stop) for s in nd.find_objects(l)]; return sorted(b for b in o if (b[2] - b[0]) * (b[3] - b[1]) > 2500)
imgs, sprites = {}, {}
def cut(sheet, i, x, y, w, h): return sil(cv2.resize(S[sheet][y:y + h, x:x + w], None, fx=K, fy=K, interpolation=cv2.INTER_AREA))
def strip(sheet, names, pre):
    B = boxes(S[sheet]); assert len(B) == 6, B; w = max(b[2] - b[0] for b in B) + 16; h = max(b[3] - b[1] for b in B) + 16
    for n, b in zip(names, B): imgs[pre + n] = cut(sheet, 0, b[0] - 8, b[1] - 8, w, h)
strip('idle', ['idle', 'shut', 'up', 'grin', 'aim', 'laugh'], 'up_'); strip('fly', ['joy', 'wind', 'puff', 'hit', 'dizzy', 'proud'], 'side_'); strip('kern', ['cry', 'aim', 'grin', 'hit', 'dizzy', 'proud'], 'kern_')
B = boxes(S['shell']); print(len(B), B); X0, Y0, WW, HH = B[0][0] - 8, B[0][1] - 16, B[0][2] - B[0][0] + 16, B[0][3] - B[0][1] + 24
for n, b in zip(['crack', 'beak', 'top', 'low'], B[1:5]): imgs['shell_' + n] = cut('shell', 0, b[0] - 8, Y0, WW, HH)
for i, b in enumerate(B[5:9]): imgs['bit%d' % i] = cut('shell', 0, b[0] - 8, b[1] - 8, b[2] - b[0] + 16, b[3] - b[1] + 16)
# lill, mis kasvab mahajäänud tuumast: ankur on varre põhi, joonistatud maapind jääb välja
L = cv2.imread(os.path.join(HERE, 'flower.jpg')); LX = [286, 668, 1066, 1460, 1856, 2238]; LB = [(170, 400, 900), (500, 832, 720), (890, 1222, 570), (1300, 1622, 500), (1676, 2014, 436), (2062, 2478, 360)]; KF = .30; anch = {}
for i, (x, (x0, x1, y0)) in enumerate(zip(LX, LB)):
    c = L[y0:1083, x0:x1]; bg = np.median(L[:20].reshape(-1, 3), 0); c = cv2.copyMakeBorder(c, 6, 6, 6, 6, cv2.BORDER_CONSTANT, value=bg.tolist()); imgs['lill%d' % i] = sil(cv2.resize(c, None, fx=KF, fy=KF, interpolation=cv2.INTER_AREA), 24, True); anch['lill%d' % i] = [(x - x0 + 6) * KF, (1083 - y0 + 6) * KF]
J = os.path.join(MOD, 'js/sling-rig.js'); T = open(J, encoding='utf8').read(); Q = json.loads(re.search(r'/\*<foe-1>\*/(.*?)/\*</foe-1>\*/', T, re.S)[1]); PA = cv2.cvtColor(np.array(Image.open(os.path.join(MOD, 'img', Q['sheet'])).convert('RGBA')), cv2.COLOR_RGBA2BGRA)
x, y, w, h = Q['s']['star'][:4]; imgs['star'] = PA[y:y + h, x:x + w]
AW = 1280; x = y = sh = 0
for n in sorted(imgs, key=lambda n: -imgs[n].shape[0]):
    h, w = imgs[n].shape[:2]
    if x + w + 10 > AW: x = 0; y += sh + 10; sh = 0
    sprites[n] = [x, y, w, h] + [round(v, 1) for v in anch.get(n, [0, 0])]; x += w + 10; sh = max(sh, h)
atlas = np.zeros((y + sh, AW, 4), np.uint8)
for n, im in imgs.items(): X, Y = sprites[n][:2]; atlas[Y:Y + im.shape[0], X:X + im.shape[1]] = im
OUT = os.path.join(MOD, 'img', ID + '-rig.webp'); Image.fromarray(cv2.cvtColor(atlas, cv2.COLOR_BGRA2RGBA)).save(OUT, quality=85, alpha_quality=90, method=6)
data = dict(sheet=ID + '-rig.webp', w=300, h=300, s=sprites, open={}, iris={}, brow={'idle': [[0, 0, 0], [0, 0, 0]]}, head=[0, 0, 200, 260], body=200, proj=1, seed=1, noShadow=1, tall=1.1)
js = json.dumps(data, separators=(',', ':'), default=float); T, c = re.subn(r'(/\*<split>\*/).*?(/\*</split>\*/)', lambda m: m[1] + js + m[2], T, flags=re.S); assert c == 1; open(J, 'w', encoding='utf8').write(T)
print(atlas.shape, os.path.getsize(OUT) // 1024, 'kB')
