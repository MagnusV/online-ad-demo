# Lõbusad tükid Magnus Vulpi lehtedelt (src/leht-1.jpg: matrjoška, lumememm, kohver; src/leht-2.jpg: valimiskast, Potjomkini maja, trollide laud): img/lobu.webp, ristkülikud js/sling-engine.js plokki LOBU. Matrjoška pooled, lumememme pea, kiiver ja hang on katkise pildi osad.
import cv2, numpy as np, os, re, json, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from voti import key
D = os.path.dirname(os.path.abspath(__file__)); M = os.path.join(D, '..', '..'); I = cv2.imread(os.path.join(D, 'src', 'leht-1.jpg')); K = key(I); H, W = I.shape[:2]
def mask(pl): m = np.zeros((H * 2, W * 2), np.uint8); [cv2.fillPoly(m, [np.int32(p) * 2], 255, cv2.LINE_AA) for p in pl]; return cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
def ell(cx, cy, a, b): t = np.linspace(0, 2 * np.pi, 60); return [(cx + a * np.cos(q), cy + b * np.sin(q)) for q in t]
CARROT = [(1355, 1205), (1390, 1198), (1425, 1222), (1474, 1300), (1462, 1306), (1385, 1270), (1358, 1240)]; HEAD = [ell(1356, 1188, 115, 107), CARROT]
def piece(m, pw, im=None):
    c = (K if im is None else im).copy(); c[..., 3] *= m; a = c[..., 3] > 60; q, L, S, _ = cv2.connectedComponentsWithStats(a.astype(np.uint8)); c[..., 3] *= cv2.dilate(np.isin(L, [i for i in range(1, q) if S[i, 4] > 900]).astype(np.uint8), np.ones((5, 5))) > 0
    ys, xs = np.nonzero(c[..., 3] > 40); c = c[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; c[..., :3] *= c[..., 3:] / 255; c = cv2.resize(c, (pw, round(pw * c.shape[0] / c.shape[1])), interpolation=cv2.INTER_AREA); c[..., :3] /= np.maximum(c[..., 3:] / 255, .02); return c.clip(0, 255).astype(np.uint8)
box = lambda x0, y0, x1, y1: mask([[(x0, y0), (x1, y0), (x1, y1), (x0, y1)]])
# hang ilma näota: silmad, suu ja porgand asendatakse lumega
hd = mask(HEAD); V = I.max(2).astype(np.int32); sat = V - I.min(2); face = ((hd > .3) & ((V < 170) | (sat > 70)) & (cv2.erode(mask([ell(1356, 1188, 121, 113)]), np.ones((13, 13))) > .5)) | (mask([CARROT]) > .02)
fm = cv2.dilate(face.astype(np.uint8), np.ones((9, 9))); P = K.copy(); P[..., :3] = np.where(fm[..., None] > 0, cv2.GaussianBlur(cv2.inpaint(K[..., :3].clip(0, 255).astype(np.uint8), fm, 9, cv2.INPAINT_TELEA), (0, 0), 3), P[..., :3])
KIIVER = [(1376, 980), (1440, 935), (1530, 922), (1625, 955), (1678, 1060), (1643, 1185), (1612, 1222), (1560, 1222), (1538, 1190), (1500, 1140), (1465, 1112), (1437, 1100), (1412, 1108), (1400, 1040)]
out = {'matr': piece(box(262, 125, 620, 690), 128), 'matrL': piece(mask([[(90, 985), (300, 985), (366, 1030), (362, 1120), (345, 1150), (336, 1190), (335, 1240), (344, 1312), (90, 1312)]]), 104), 'matrR': piece(mask([[(790, 985), (600, 985), (560, 1080), (532, 1110), (539, 1135), (551, 1165), (560, 1210), (557, 1262), (546, 1312), (790, 1312)]]), 92),
       'lumi': piece(box(975, 90, 1612, 705), 228), 'lumiP': piece(hd, 92), 'lumiK': piece(mask([KIIVER]) * (1 - cv2.dilate(((V > 165) & (I[..., 0] >= I[..., 2])).astype(np.uint8), np.ones((5, 5)))), 112), 'lumiH': piece(mask([[(862, 975), (1400, 975), (1470, 1090), (1482, 1200), (1530, 1225), (1600, 1290), (1600, 1355), (862, 1355)]]) * (1 - mask([KIIVER])), 230, P), 'kohver': piece(box(1850, 175, 2436, 670), 190), 'kohverA': piece(box(1805, 790, 2490, 1395), 222)}
# teine leht
I2 = cv2.imread(os.path.join(D, 'src', 'leht-2.jpg')); K2 = key(I2); g_ = I2[..., 1].astype(np.int32) - np.maximum(I2[..., 0], I2[..., 2]); tuft = np.zeros((H, W), np.uint8); tuft[1325:1400, 1395:1580] = 1
K2[..., 3] *= 1 - (tuft & (cv2.dilate((g_ > 8).astype(np.uint8), np.ones((3, 3))))).astype(np.float32)   # rohututid maja taga
GL = [(975, 55), (1150, 55), (1314, 226), (1284, 242), (1284, 700), (975, 700)]; TOOLID = mask([[(1795, 1229), (2375, 1229), (2375, 1302), (2442, 1312), (2442, 1400), (1755, 1400), (1755, 1318), (1795, 1300)]])
JALAD = np.maximum(box(1690, 1200, 1803, 1302), box(2374, 1200, 2492, 1304))   # laua jalad ulatuvad toolide lõikealasse
B = lambda m, pw: piece(m, pw, K2)
out.update({'valik': B(box(190, 172, 732, 682), 176), 'valikA': B(box(180, 800, 730, 1392), 180), 'maja': B(box(975, 55, 1592, 700), 330), 'majaL': B(mask([GL]), 176), 'majaR': B(box(975, 55, 1592, 700) * (1 - mask([GL])), 160), 'majaT': B(box(978, 745, 1588, 1392), 320),
  'majaTL': B(box(978, 745, 1292, 1392), 166), 'majaTR': B(box(1292, 745, 1588, 1392), 156), 'troll': B(box(1690, 262, 2492, 695), 390), 'trollA': B(box(1700, 930, 2480, 1345) * (1 - TOOLID), 380), 'tool1': B(box(1758, 1222, 1995, 1390) * (1 - JALAD), 104), 'tool2': B(box(2028, 1222, 2214, 1372), 84), 'tool3': B(box(2203, 1222, 2438, 1390) * (1 - JALAD), 104)})
AW = 900; A = np.zeros((1800, AW, 4), np.uint8); R = {}; x = y = h = 0
for n, c in sorted(out.items(), key=lambda e: -e[1].shape[0]):
    ch, cw = c.shape[:2]
    if x + cw > AW: x = 0; y += h + 4; h = 0
    A[y:y + ch, x:x + cw] = c; R[n] = [x, y, cw, ch]; x += cw + 4; h = max(h, ch)
A = A[:y + h]; p = os.path.join(M, 'img', 'lobu.webp'); cv2.imwrite(p, A, [cv2.IMWRITE_WEBP_QUALITY, 88]); print(A.shape, os.path.getsize(p) // 1024, 'kB', R)
f = os.path.join(M, 'js', 'sling-engine.js'); s = open(f, encoding='utf8').read(); s2 = re.sub(r'/\*<LOBU>\*/.*?/\*</LOBU>\*/', lambda _: '/*<LOBU>*/' + json.dumps(R, separators=(',', ':')) + '/*</LOBU>*/', s)
if s2 != s: open(f, 'w', encoding='utf8').write(s2)
if len(sys.argv) > 1: a = A[..., 3:] / 255.; cv2.imwrite(sys.argv[1], cv2.resize((A[..., :3] * a + np.float32([140, 90, 60]) * (1 - a)).astype(np.uint8), None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC))
