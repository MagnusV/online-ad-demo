# Traktorist (projectile:heavy) kihid rigi jaoks viielt näolehelt (idle, talk, angry, hurt, fly; igal 6 pead) ja osade lehelt (parts: paljas pea, müts, määrdunud müts). Kõik osad on Magnus Vulpi kaadritest lõigatud, joondus on failis align.py.
# Käivita: python3 cut.py  -> img/char-heavy-rig.webp ja andmeplokk failis js/sling-rig.js. Tähed, piisad ja aur tulevad Peskovi lehelt (foe-1-rig.webp).
from align import *
from PIL import Image
import json, re
MOD = os.path.join(HERE, '../../..'); ID = 'char-heavy'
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
YEL = lambda c: (lambda L: (L[..., 2] > 160) & (L[..., 1] < 146) & (L[..., 0] > 70))(lab(c))      # kõrre kuldne toon
STRAW = poly([(256, 294), (276, 295), (312, 305), (345, 306), (402, 345), (402, 380), (366, 376), (330, 354), (314, 332), (262, 314)])
solid, BC, SA = sil(B)

# 1. Müts: alumine serv käsitsi, kest on terve kaadrist endast; paljas pea selle alla
HELM = poly([(40, 217), (49, 218), (56, 212), (105, 180), (106, 186), (125, 193), (150, 196), (175, 190), (195, 181), (215, 167), (235, 156), (248, 153), (258, 157), (269, 168), (285, 183), (305, 188), (325, 183), (342, 165), (340, 40), (30, 40)])
hm = biggest(HELM & solid); bs, bc, ba = sil(bald()); ds, dc, da = sil(np.where((xs < 345)[..., None], dirty(), np.median(dirty()[:20].reshape(-1, 3), 0).astype(np.uint8)))
cover = ero(hm | (solid & ~HELM), 5) & HELM; base = np.where(HELM[..., None], bc, BC); tip = (xs > 301) & (ys > 262) & (ys < 305)     # vuntsi ots väljaspool nägu tuleb suu kihiga
sprites, imgs, data = {}, {}, {}
def add(name, im):
    y, x = np.nonzero(im[..., 3] > 3); x0, x1, y0, y1 = x.min(), x.max() + 1, y.min(), y.max() + 1; imgs[name] = im[y0:y1, x0:x1]; sprites[name] = [0, 0, int(x1 - x0), int(y1 - y0), int(x0), int(y0)]
lower = soft(~HELM); add('base', rgba(base, np.where(tip, 0, np.maximum(SA * lower, np.minimum(ba, blur(cover, 1.2))))))
add('helm', rgba(bleed(BC, ero(hm)), np.where(dil(~solid, 4), SA * blur(dil(hm, 2), .8), soft(hm))))
hole = (np.abs(dirty().astype(int) - np.median(dirty()[:20].reshape(-1, 3), 0)).max(-1) < 22) & nd.binary_fill_holes(da > .5); dc = np.where(dil(hole, 2)[..., None], np.array([38, 46, 40]), dc)
add('helm_hurt', rgba(dc, da * blur(dil(HELM, 5), 1)))
add('hair', rgba(bc, ba * np.maximum(soft(dil(HELM, 2)), np.clip(blur(dil(HELM, 10), 4), 0, 1) * ((xs > 118) & (xs < 290)))))      # laup ulatub pehmelt kulmudeni, et nokamüts varju ei jätaks

# 2. Kõrs: ootel kaadri ja kõrreta kõnekaadri vahe
I0 = al('idle', 0); df = np.sqrt(((I0.astype(float) - B) ** 2).sum(-1)) * STRAW; st = biggest(nd.binary_closing(df > 46, iterations=2) & STRAW); st = nd.binary_fill_holes(st)
add('straw', rgba(bleed(I0, ero(st) | (st & YEL(I0))), soft(st)))

# 3. Nägu: silmade ja suu laigud, äär igast kaadrist endast (kõrreta)
def face_of(rk):
    c = al(*rk).copy(); bg = np.median(c[:20].reshape(-1, 3), 0); ext = (xs > 258) & (ys > 290)
    if rk[0] not in ('talk', 'fly'):      # joonistatud kõrs maha: näo peal täidame ümbrusega, väljas on taust
        y = dil(YEL(c) & (xs > 236) & (ys > 280), 4)
        if rk == ('hurt', 1): c = cv2.inpaint(c, (y & (xs <= 327)).astype(np.uint8), 4, cv2.INPAINT_TELEA); c[(xs > 327) & (ys > 290)] = bg
        else: c = cv2.inpaint(c, (y & (xs <= 282)).astype(np.uint8), 4, cv2.INPAINT_TELEA); z = ext & (xs > 280) & (y | (xs > 309)); c[z] = B[z]; c = cv2.inpaint(c, (dil(z, 2) & ~ero(z, 2) & (xs < 304)).astype(np.uint8), 3, cv2.INPAINT_TELEA)     # põse serv kõrre all tuleb kõrreta kaadrist
    if rk == ('fly', 1): z = (xs < 104) & (ys > 285) & (ys < 362); c[z] = B[z]      # joonistatud tuulejutid maha
    c[(xs > 340) | (xs < 24)] = bg; return sil(c)
FC = {}
def patch(rk, eye):
    if rk not in FC: FC[rk] = face_of(rk)
    so, b, a = FC[rk]
    if eye: m = np.clip(blur(poly([(108, 180), (320, 130), (306, 262), (108, 262)]), 2.2) * 1.15 - .05, 0, 1) * (1 - np.clip(blur(HELM, 1) * 1.3, 0, 1)) * np.clip((253 - ys) / 8 + .5, 0, 1); m = m * np.clip((292 - xs) / 8 + .5, 0, 1)
    else: m = np.clip((ys - 250) / 8 + .5, 0, 1) * np.where(ys > 296, np.clip((xs - 60) / 6, 0, 1), np.clip((xs - 106) / 8 + .5, 0, 1))
    return rgba(b, a * m)
EYES = {'idle': ('idle', 5), 'wide': ('fly', 4), 'smug': ('idle', 3), 'shut': ('idle', 2), 'joy': ('fly', 3), 'wow': ('fly', 2), 'wink': ('fly', 5), 'aim': ('angry', 1), 'spark': ('fly', 0), 'fly': ('fly', 0), 'wind': ('fly', 1), 'cry': ('angry', 3), 'hit': ('hurt', 0), 'squash': ('hurt', 1), 'dizzy': ('hurt', 2), 'daze': ('hurt', 3), 'proud': ('hurt', 5)}
MOUTHS = {'idle': ('talk', 0), 'open': ('talk', 4), 'tongue': ('talk', 1), 'laugh': ('fly', 3), 'wow': ('fly', 2), 'aim': ('angry', 1), 'clench': ('hurt', 0), 'joy': ('fly', 0), 'wind': ('fly', 1), 'cry': ('talk', 2), 'hit': ('hurt', 0), 'squash': ('hurt', 1), 'dizzy': ('hurt', 2), 'daze': ('hurt', 3), 'proud': ('hurt', 5)}
for n, rk in EYES.items(): add('eye_' + n, patch(rk, 1))
for n, rk in MOUTHS.items(): add('mouth_' + n, patch(rk, 0))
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
data = dict(sheet=ID + '-rig.webp', w=W, h=H, s=sprites, open={}, iris={}, brow={n: Z for n in ('idle',)}, head=[30, 65, 314, 400], body=326, mz=[250, 396], half=2.5, sit=.2, foot=.85, proj=1, noShadow=1, hopUp=74, pivot=[180, 190], strawAt=[266, 303])
js = json.dumps(data, separators=(',', ':'), default=float); T = re.sub(r'(/\*<heavy>\*/).*?(/\*</heavy>\*/)', lambda m: m[1] + js + m[2], T, flags=re.S); open(J, 'w', encoding='utf8').write(T)
print(atlas.shape, os.path.getsize(OUT) // 1024, 'kB')
