# Bavovna (projectile:bomb) kihid rigi jaoks kahelt näolehelt (idle, fly; 12 nägu), osade lehelt (parts: sädemed) ja tossu ribalt (smoke).
# Kõik osad on Magnus Vulpi kaadritest lõigatud, joondus on failis align.py. Punane variant (enne plahvatust) on samade kihtide toonimine.
# Käivita: python3 cut.py  -> img/char-bomb-rig.webp ja andmeplokk failis js/sling-rig.js. Tähed tulevad Peskovi lehelt.
from align import *
from PIL import Image
import json, re
MOD = os.path.join(HERE, '../../..'); ID = 'char-bomb'
blur = lambda m, s: cv2.GaussianBlur(m.astype(np.float32), (0, 0), s)
dil = lambda m, n=1: nd.binary_dilation(m, iterations=n)
ero = lambda m, n=1: nd.binary_erosion(m, iterations=n)
def biggest(m): l, n = nd.label(m); return l == 1 + int(np.argmax(nd.sum(m, l, range(1, n + 1))))
def bleed(c, ok):
    i = nd.distance_transform_edt(~ok, return_distances=False, return_indices=True); n = cv2.GaussianBlur(c[i[0], i[1]].astype(np.float32), (0, 0), 1.4); return np.where(ok[..., None], c, n).astype(np.uint8)
def rgba(c, a): return np.dstack([c, np.clip(a * 255, 0, 255).astype(np.uint8)])
def poly(P): z = np.zeros((H, W), np.uint8); cv2.fillPoly(z, [np.int32(np.array(P) * 16)], 1, cv2.LINE_8, 4); return z > 0
soft = lambda m: np.clip((blur(m, 1.0) - .5) * 1.8 + .5, 0, 1)
ys, xs = np.mgrid[:H, :W]
def sil(c, one=True, th=18):       # kontuur: taustavaba värv ja läbipaistvus; augud (taust keset tossu) jäävad auguks
    bg = np.median(c[:12].reshape(-1, 3), 0); d = np.sqrt(((c.astype(float) - bg) ** 2).sum(-1)); l, n = nd.label(d < th); so = l != l[2, 2]
    if one: so = biggest(so)
    else:
        for i in range(1, n + 1):
            q = l == i
            if q.sum() > 25 and np.median(d[q]) < 7: so &= ~q
    co = ero(so, 2); bc = bleed(c, co if co.any() else so); ink = bc.astype(float) - bg; p = np.clip(((c.astype(float) - bg) * ink).sum(-1) / np.maximum((ink ** 2).sum(-1), 1), 0, 1)
    return so, bc, np.where(co, 1, blur(np.where(co, 1, np.clip((p - .12) / .76, 0, 1) * dil(so)), .6))
sprites, imgs = {}, {}
def add(name, im):
    y, x = np.nonzero(im[..., 3] > 3); x0, x1, y0, y1 = x.min(), x.max() + 1, y.min(), y.max() + 1; imgs[name] = im[y0:y1, x0:x1]; sprites[name] = [0, 0, int(x1 - x0), int(y1 - y0), int(x0), int(y0)]
def red(c, low=440):       # punane toon, silmavalged ja hambad jäävad valgeks
    f = c.astype(np.float32); l, n = nd.label((c.min(-1) > 178) & (ys > 180) & (ys < low) & (xs > 125) & (xs < 338)); top = set(np.unique(l[181:183])) | set(np.unique(l[:, 126])) | set(np.unique(l[:, 337])) | {0}; wh = blur(dil(~np.isin(l, list(top)), 1), .8)[..., None]     # pilve heledad laigud ulatuvad ülaservani, silmad ja hambad mitte
    r = np.clip(f * np.float32([.40, .42, 1.22]) + np.float32([4, 4, 22]) * (f / 255), 0, 255); return (r * (1 - wh) + f * wh).astype(np.uint8)

# 1. Keha ilma nöörita ja nöör eraldi
far = lambda c: np.where((xs > 375)[..., None], np.median(c[:12].reshape(-1, 3), 0), c).astype(np.uint8)
so, BC, SA = sil(far(B))
ROPE = poly([(58, 50), (140, 50), (157, 80), (160, 91), (157, 94), (152, 97), (139, 98), (136, 95), (126, 86), (105, 84), (88, 102), (58, 102)]); CAP = poly([(138, 95), (158, 92), (158, 101), (139, 103)])
add('base', rgba(BC, SA * (1 - ROPE))); add('base_r', rgba(red(BC), SA * (1 - ROPE)))
add('rope', rgba(BC, SA * np.clip(blur(ROPE | CAP, .7), 0, 1)))

# 2. Näod: terve nägu ühe laiguna, äärest sujuv
FACES = {'idle': ('idle', 0), 'shut': ('idle', 1), 'up': ('idle', 2), 'grin': ('idle', 3), 'aim': ('idle', 4), 'laugh': ('idle', 5), 'cry': ('fly', 0), 'wind': ('fly', 1), 'hit': ('fly', 2), 'dizzy': ('fly', 3), 'panic': ('fly', 4), 'puff': ('fly', 5)}
IN = ero(so, 9)
for n, rk in FACES.items():
    c = far(al(*rk)); m = poly([(84, 225), (112, 172), (150, 152), (190, 138), (330, 138), (352, 235), (352, 330), (300, 368), (130, 368), (86, 320)] if n == 'puff' else [(116, 182), (150, 152), (190, 138), (325, 138), (338, 230), (335, 330), (290, 374), (150, 374), (116, 320)]) & IN
    a = np.clip(blur(ero(m, 4), 3), 0, 1); add('eye_' + n, rgba(c, a))
    if n in ('hit', 'dizzy', 'panic', 'puff'): add('eye_' + n + '_r', rgba(red(c, 262 if n == 'puff' else 440), np.clip(blur(m, 3) * 1.7, 0, 1) * IN))     # punane laik on natuke laiem, et hall serv ei kumaks

# 3. Sädemed ja tossu riba (väikselt, ühise mõõtkavaga)
def grab(im, x0, x1, y0, y1, k, one, th=18):
    c = cv2.resize(S[im][y0:y1, x0:x1], None, fx=k, fy=k, interpolation=cv2.INTER_AREA); so, b, a = sil(c, one, th); return rgba(b, a)
def cen(name, im): imgs[name] = im; sprites[name] = [0, 0, im.shape[1], im.shape[0], 0, 0]
cen('spark0', grab('parts', 1460, 1780, 570, 890, .3, True)); cen('spark1', grab('parts', 1850, 2460, 420, 1030, .21, True, 75))
CX = [179, 408, 698, 1078, 1487, 1851, 2152, 2398]; HW = [100, 110, 150, 190, 172, 145, 110, 85]
for i, (x, w) in enumerate(zip(CX, HW)): cen('smk%d' % i, grab('smoke', x - w, x + w, 727 - w, 727 + w, .32, False))

J = os.path.join(MOD, 'js/sling-rig.js'); T = open(J, encoding='utf8').read(); Q = json.loads(re.search(r'/\*<foe-1>\*/(.*?)/\*</foe-1>\*/', T, re.S)[1]); PA = cv2.cvtColor(np.array(Image.open(os.path.join(MOD, 'img', Q['sheet'])).convert('RGBA')), cv2.COLOR_RGBA2BGRA)
for n in ('star',): x, y, w, h = Q['s'][n][:4]; imgs[n] = PA[y:y + h, x:x + w]; sprites[n] = [0, 0, w, h, 0, 0]
AW = 1024; x = y = sh = 0
for n in sorted(imgs, key=lambda n: -imgs[n].shape[0]):
    h, w = imgs[n].shape[:2]
    if x + w + 10 > AW: x = 0; y += sh + 10; sh = 0
    sprites[n][0], sprites[n][1] = x, y; x += w + 10; sh = max(sh, h)
atlas = np.zeros((y + sh, AW, 4), np.uint8)
for n, im in imgs.items(): X, Y = sprites[n][:2]; atlas[Y:Y + im.shape[0], X:X + im.shape[1]] = im
OUT = os.path.join(MOD, 'img', ID + '-rig.webp'); Image.fromarray(cv2.cvtColor(atlas, cv2.COLOR_BGRA2RGBA)).save(OUT, quality=84, alpha_quality=88, method=6)
Z = [[0, 0, 0], [0, 0, 0]]
data = dict(sheet=ID + '-rig.webp', w=W, h=H, s=sprites, open={}, iris={}, brow={'idle': Z}, head=[30, 100, 362, 400], body=312, mz=[270, 396], half=2.5, sit=.45, foot=.85, proj=1, bomb=1, noShadow=1, soft=1.4)
js = json.dumps(data, separators=(',', ':'), default=float); T, cnt = re.subn(r'(/\*<bomb>\*/).*?(/\*</bomb>\*/)', lambda m: m[1] + js + m[2], T, flags=re.S); assert cnt == 1; open(J, 'w', encoding='utf8').write(T)
print(atlas.shape, os.path.getsize(OUT) // 1024, 'kB')
