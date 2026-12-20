# NAFO (projectile:basic) kihid rigi jaoks neljalt näolehelt (idle, happy, fly, after; igal 6 pead) ja osade lehelt (parts). Kõik osad on Magnus Vulpi kaadritest lõigatud, joondus on failis align.py.
# Käivita: python3 cut.py  -> img/char-basic-rig.webp ja andmeplokk failis js/sling-rig.js. Tähed, piisad ja aur tulevad Peskovi lehelt (foe-1-rig.webp).
from align import *
from PIL import Image
import json, re
MOD = os.path.join(HERE, '../../..'); ID = 'char-basic'
blur = lambda m, s: cv2.GaussianBlur(m.astype(np.float32), (0, 0), s)
dil = lambda m, n=1: nd.binary_dilation(m, iterations=n)
ero = lambda m, n=1: nd.binary_erosion(m, iterations=n)
lab = lambda c: cv2.cvtColor(c, cv2.COLOR_BGR2LAB).astype(int)
def biggest(m): l, n = nd.label(m); return l == 1 + int(np.argmax(nd.sum(m, l, range(1, n + 1))))
def bleed(c, ok):
    i = nd.distance_transform_edt(~ok, return_distances=False, return_indices=True); n = cv2.GaussianBlur(c[i[0], i[1]].astype(np.float32), (0, 0), 1.4); return np.where(ok[..., None], c, n).astype(np.uint8)
def rgba(c, a): return np.dstack([c, np.clip(a * 255, 0, 255).astype(np.uint8)])
def poly(P): z = np.zeros((H, W), np.uint8); cv2.fillPoly(z, [np.int32(np.array(P) * 16)], 1, cv2.LINE_8, 4); return z > 0
soft = lambda m: np.clip((blur(m, 1.0) - .5) * 1.8 + .5, 0, 1)
ys, xs = np.mgrid[:H, :W]
def sil(c):       # kontuur: taustavaba värv ja läbipaistvus
    bg = np.median(c[:20].reshape(-1, 3), 0); d = np.sqrt(((c.astype(float) - bg) ** 2).sum(-1)); l, _ = nd.label(d < 18); so = biggest(l != l[2, 2]); co = ero(so, 2); bc = bleed(c, co)
    ink = bc.astype(float) - bg; p = np.clip(((c.astype(float) - bg) * ink).sum(-1) / np.maximum((ink ** 2).sum(-1), 1), 0, 1); return so, bc, np.where(co, 1, blur(np.where(co, 1, np.clip((p - .12) / .76, 0, 1) * dil(so)), .6))
solid, BC, SA = sil(B)

# 1. Kiiver ja kõrvad
HELM = poly([(40, 283), (48, 291), (71, 289), (90, 278), (105, 259), (113, 234), (126, 216), (150, 201), (183, 188.5), (225, 180), (267, 178), (308, 180), (319, 186), (326, 206), (335, 214), (345, 200), (400, 190), (400, 0), (0, 0), (0, 283)])
EL = poly([(50, 186), (68, 196), (74, 196), (102, 178), (125, 168), (138, 151), (146, 136), (104, 97), (80, 80), (50, 90)]) & solid
ER = poly([(264, 88), (270, 88), (287, 97), (300, 111), (310, 131), (319, 150), (330, 140), (320, 60), (300, 50), (262, 70)]) & solid
DOME = poly([(112, 94), (92, 109), (77, 128), (66, 148), (59, 170), (53, 196), (60, 290), (340, 290), (345, 60), (200, 60)])      # kiivri kontuur kõrva taga
helm = HELM & solid & ~EL & ~ER; hid = EL & DOME; gap = poly([(48, 188), (72, 204), (104, 186), (131, 174), (143, 158), (152, 138), (110, 92), (60, 80)])   # kõrva alt täidame kiivri mustriga
hc = cv2.inpaint(BC, gap.astype(np.uint8), 5, cv2.INPAINT_TELEA); g0 = np.median(BC[140:170, 160:200].reshape(-1, 3), 0); dp = np.clip((nd.distance_transform_edt(gap) - 4) / 12, 0, 1)[..., None]; hc = hc * (1 - dp) + g0 * dp
edge = np.zeros((H, W, 1), np.uint8); cv2.polylines(edge, [np.int32(np.array([(112, 94), (92, 109), (77, 128), (66, 148), (59, 170), (54, 192)]) * 16)], False, 255, 5, cv2.LINE_AA, 4); e = (edge[..., 0] / 255. * (dil(EL, 4)))[..., None]; hc = (hc * (1 - e) + np.median(BC[65:70, 190:210].reshape(-1, 3), 0) * e).astype(np.uint8)
hm = biggest(nd.binary_closing(helm | hid, iterations=2)); ha = np.where(EL, soft(hm), np.minimum(soft(hm), np.where(dil(hm) & ~ero(solid), SA, 1)))
tl = ER | (dil(ER, 22) & helm & poly([(262, 86), (330, 150), (326, 172), (262, 130)])); ear_r = rgba(bleed(BC, ero(ER, 4) | (ero(ER) & (xs > 296) & (lab(BC)[..., 0] > 90)) | (ER & (dil(~solid, 5)))), np.where(dil(~solid, 4), SA * blur(dil(ER, 2), .8), soft(nd.binary_closing(tl, iterations=8))))

# 2. Nägu: silmade ja koonu laigud, äär igast kaadrist endast
FACE = poly([(113, 262), (112, 292), (122, 329), (147, 358), (180, 388), (203, 402), (260, 430), (399, 430), (399, 170), (112, 170), (106, 262)]); FL_ = np.where(xs + ys * 0 > 290, blur(FACE, .8), np.clip(blur(ero(FACE, 2), 1.6) * 1.2, 0, 1))
def patch(rk, y0, y1, eye=0):
    so, bc, a = sil(al(*rk)); r = np.clip((ys - y0) / 8 + .5, 0, 1) * np.clip((y1 - ys) / 8 + .5, 0, 1); m = FL_ * np.clip((322 - xs) / 6 + .5, 0, 1) * (1 - np.clip(blur(HELM, 1) * 1.3, 0, 1)) if eye else FL_; return rgba(bc, a * m * r)
sprites, imgs, data = {}, {}, {}
def add(name, im):
    y, x = np.nonzero(im[..., 3] > 3); x0, x1, y0, y1 = x.min(), x.max() + 1, y.min(), y.max() + 1; imgs[name] = im[y0:y1, x0:x1]; sprites[name] = [0, 0, int(x1 - x0), int(y1 - y0), int(x0), int(y0)]
orange = np.median(BC[195:215, 170:185].reshape(-1, 3), 0); dk = np.clip((nd.distance_transform_edt(HELM & solid) - 3) / 4, 0, 1)[..., None]; under = cv2.inpaint(BC, (dil(HELM & solid, 4)).astype(np.uint8), 4, cv2.INPAINT_TELEA); base = np.where((HELM | dil(helm, 4))[..., None] & solid[..., None], under * (1 - dk) + orange * dk, BC).astype(np.uint8)
keep = poly([(60, 300), (80, 200), (120, 150), (170, 118), (235, 108), (290, 125), (336, 150), (342, 215), (360, 260), (399, 300), (399, 439), (0, 439), (0, 300)]); add('base', rgba(base, np.where(HELM, SA * blur(keep, 1.5), SA)))
# kõrvad: liigend on joon p-q, sellest allapoole jääv karvane alus on kiivri küljes paigal, ülemine osa paindub (leht on pööratud nii, et kõrv on püsti)
def ear(im, p, q, up, dn):
    p, q = np.array(p, float), np.array(q, float); o = (p + q) / 2; u = (q - p) / np.linalg.norm(q - p); v = np.array([u[1], -u[0]]); w = int(np.linalg.norm(q - p)) + 26; h = up + dn      # u piki liigendit, v tipu poole
    pm = im.astype(np.float32); pm[..., :3] *= pm[..., 3:] / 255; M = np.float32([[u[0], -v[0], o[0] - u[0] * w / 2 + v[0] * up], [u[1], -v[1], o[1] - u[1] * w / 2 + v[1] * up]])
    s = cv2.warpAffine(pm, M, (w, h), flags=FL, borderMode=cv2.BORDER_CONSTANT); s[..., :3] /= np.maximum(s[..., 3:] / 255, 1e-3); return np.clip(s, 0, 255).astype(np.uint8), [float(o[0]), float(o[1]), float(np.arctan2(v[0], -v[1])), w, up, dn]
pL, qL = (70, 196), (147, 133); above = (qL[0] - pL[0]) * (ys - pL[1]) - (qL[1] - pL[1]) * (xs - pL[0]) < 0; stay = blur(EL & ~above, .7)[..., None]
hs = (np.where(hm[..., None], hc, bleed(hc, hm)) * (1 - stay) + BC * stay).astype(np.uint8); add('helm', rgba(hs, np.maximum(ha, np.where(EL & ~above, SA, 0)))); elm = ero(EL); EARS = {}; sL, EARS['earL'] = ear(rgba(bleed(BC, elm), np.where(dil(~solid, 4), SA * blur(dil(EL, 2), .8), soft(EL))), pL, qL, 100, 4); sR, EARS['earR'] = ear(ear_r, (258, 90), (324, 154), 84, 6)
for n, s in (('ear_l', sL), ('ear_r', sR)): imgs[n] = s; sprites[n] = [0, 0, s.shape[1], s.shape[0], 0, 0]
EYES = {'idle': ('idle', 0), 'wide': ('idle', 1), 'smug': ('idle', 2), 'shut': ('idle', 3), 'joy': ('happy', 1), 'wow': ('happy', 3), 'wink': ('happy', 4), 'aim': ('fly', 0), 'spark': ('fly', 2), 'fly': ('fly', 3), 'wind': ('fly', 4), 'cry': ('fly', 5), 'hit': ('after', 0), 'squash': ('after', 1), 'dizzy': ('after', 2), 'daze': ('after', 3), 'proud': ('after', 5)}
MOUTHS = {'idle': ('idle', 0), 'open': ('idle', 4), 'tongue': ('idle', 5), 'laugh': ('after', 4), 'wow': ('happy', 3), 'aim': ('fly', 0), 'clench': ('fly', 1), 'joy': ('fly', 3), 'wind': ('fly', 4), 'cry': ('fly', 5), 'hit': ('after', 0), 'squash': ('after', 1), 'dizzy': ('after', 2), 'daze': ('after', 3), 'proud': ('after', 5)}
for n, rk in EYES.items(): add('eye_' + n, patch(rk, 170, 252, 1))
for n, rk in MOUTHS.items(): add('mouth_' + n, patch(rk, 248, 430))
# lehviv keel (peegelpildis: lennu ajal puhub tuul selle kuklasse)
P = cv2.imread(os.path.join(HERE, 'parts.jpg'))[640:900, 2170:2500][:, ::-1]; L = lab(P); t = biggest(nd.binary_opening(nd.binary_closing((L[..., 1] > 148) | (L[..., 0] < 90), iterations=1), iterations=5)); t = dil(t, 1); tc = bleed(P, ero(t, 2)); im = rgba(tc, soft2) if False else np.dstack([tc, (np.clip((blur(t, 1.2) - .5) * 1.6 + .5, 0, 1) * 255).astype(np.uint8)])
pm = im.astype(np.float32); pm[..., :3] *= pm[..., 3:] / 255; pm = cv2.resize(pm, None, fx=.46, fy=.46, interpolation=cv2.INTER_AREA); pm[..., :3] /= np.maximum(pm[..., 3:] / 255, 1e-3); cell = np.zeros((H, W, 4), np.uint8); cell[100:100 + pm.shape[0], 100:100 + pm.shape[1]] = np.clip(pm, 0, 255); add('flap', cell)
J = os.path.join(MOD, 'js/sling-rig.js'); T = open(J, encoding='utf8').read(); Q = json.loads(re.search(r'/\*<foe-1>\*/(.*?)/\*</foe-1>\*/', T, re.S)[1]); PA = cv2.cvtColor(np.array(Image.open(os.path.join(MOD, 'img', Q['sheet'])).convert('RGBA')), cv2.COLOR_RGBA2BGRA)
for n in ('star', 'drop', 'puff'): x, y, w, h = Q['s'][n][:4]; imgs[n] = PA[y:y + h, x:x + w]; sprites[n] = [0, 0, w, h, 0, 0]
AW = 1024; x = y = sh = 0
for n in sorted(imgs, key=lambda n: -imgs[n].shape[0]):
    h, w = imgs[n].shape[:2]
    if x + w + 10 > AW: x = 0; y += sh + 10; sh = 0
    sprites[n][0], sprites[n][1] = x, y; x += w + 10; sh = max(sh, h)
atlas = np.zeros((y + sh, AW, 4), np.uint8)
for n, im in imgs.items(): X, Y = sprites[n][:2]; atlas[Y:Y + im.shape[0], X:X + im.shape[1]] = im
OUT = os.path.join(MOD, 'img', ID + '-rig.webp'); Image.fromarray(cv2.cvtColor(atlas, cv2.COLOR_BGRA2RGBA)).save(OUT, quality=84, alpha_quality=88, method=6)
Z = [[0, 0, 0], [0, 0, 0]]
data = dict(sheet=ID + '-rig.webp', w=W, h=H, s=sprites, open={}, iris={}, brow={n: Z for n in ('idle',)}, head=[40, 41, 360, 410], body=340, mz=[262, 404], half=2.3, sit=.3, foot=.85, proj=1, **EARS, flap=[252, 338])
js = json.dumps(data, separators=(',', ':'), default=float); T = re.sub(r'(/\*<basic>\*/).*?(/\*</basic>\*/)', lambda m: m[1] + js + m[2], T, flags=re.S); open(J, 'w', encoding='utf8').write(T)
print(atlas.shape, os.path.getsize(OUT) // 1024, 'kB', sprites['flap'])
