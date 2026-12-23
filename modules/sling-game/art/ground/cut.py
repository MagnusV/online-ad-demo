# maapind ja maa-alused leiud: lõikab src/ lehed välja -> img/ground/
import cv2, numpy as np, os, json
D = os.path.dirname(os.path.abspath(__file__)); O = os.path.join(D, '..', '..', 'img', 'ground')
rd = lambda f: cv2.imread(os.path.join(D, 'src', f), cv2.IMREAD_UNCHANGED)
def key(im):   # roheline taust läbipaistvaks, rohelised trükkplaadid jäävad (need pole puhas roheline)
    f = im[..., :3].astype(np.float32); b, g, r = f[..., 0], f[..., 1], f[..., 2]; m = np.maximum(r, b)
    a = 1 - np.clip((g - m - 60) / 130, 0, 1)
    near = cv2.dilate((a < 0.98).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    g = (g - (1 - a) * 255) / np.maximum(a, 0.15); r = r / np.maximum(a, 0.15); b = b / np.maximum(a, 0.15); m = np.maximum(r, b)   # roheline segu lahutatud
    c = np.dstack([b, np.where(near, np.minimum(g, m * 0.92), g), r]).clip(0, 255)
    # serva värv ilma rohelise lisandita
    return np.dstack([c, a * 255]).clip(0, 255).astype(np.uint8)
def noise(h, w, c, seed):   # sujuv müra 0..1, c = laigu suurus pikslites
    r = np.random.default_rng(seed); n = sum(cv2.resize(r.random((max(3, int(h / q) + 3), max(3, int(w / q) + 3))).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC) * k for q, k in ((c, .65), (c / 2.6, .35)))
    return (n - n.min()) / (n.max() - n.min())
def bury(f, seed, cover, keep=None, size=46):   # maetud ese: mullane toon, tihe vari ümber, juhuslikud mullalaigud peal (auk pildis, mängu muld paistab läbi)
    p = 20; f = cv2.copyMakeBorder(f, p, p, p, p, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0)).astype(np.float32); h, w = f.shape[:2]; a = f[..., 3] / 255; c = f[..., :3] / np.maximum(a, .02)[..., None]
    l = c.mean(2, keepdims=True); c = c * .78 + l * .22; c = c * np.array([.74, .82, .9]) * .97 + np.array([24, 38, 58]) * .2
    st = noise(h, w, 13, seed + 9)[..., None]; c = c * (1 - .3 * np.clip(st * 2 - 1, 0, 1)) + np.array([30, 48, 74]) * .3 * np.clip(st * 2 - 1, 0, 1)   # mullaplekid
    n = noise(h, w, size, seed)
    if keep: x0, x1 = int(keep[0] * w), int(keep[1] * w); n[:, x0:x1] -= .35 * np.hanning(x1 - x0) ** .4; 
    t = np.quantile(n[a > .5], 1 - cover) if cover else 9; hole = np.clip((n - t) / .035, 0, 1); rim = np.clip((n - t + .1) / .1, 0, 1)
    c = c * (1 - .5 * rim[..., None]); a2 = a * (1 - hole)
    s = cv2.GaussianBlur(cv2.dilate(a2, np.ones((5, 5))), (0, 0), 4) * .85; oa = a2 + s * (1 - a2)
    out = c * a2[..., None] + np.array([14, 22, 34]) * (s * (1 - a2))[..., None]
    return np.dstack([out / np.maximum(oa, .02)[..., None], oa * 255]).clip(0, 255).astype(np.uint8)
def scale(cell, q):
    f = cell.astype(np.float32); f[..., :3] *= f[..., 3:] / 255; return cv2.resize(f, None, fx=q, fy=q, interpolation=cv2.INTER_AREA)
def crop(cell): ys, xs = np.where(cell[..., 3] > 40); return cell[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
def put(n, cell, wide, seed, cover, keep=None):   # wide = laius maailmas, pildis 2 pikslit ühiku kohta
    cell = crop(cell); o = bury(scale(cell, wide * 2 / cell.shape[1]), seed, cover, keep); cv2.imwrite(os.path.join(O, n + '.webp'), o, [cv2.IMWRITE_WEBP_QUALITY, 84]); meta[n] = [o.shape[1] // 2, o.shape[0] // 2]
def cellof(im, i): h, w = im.shape[:2]; r, c = divmod(i, 3); return im[r * h // 2:(r + 1) * h // 2, c * w // 3:(c + 1) * w // 3].copy()
def clean(cell):
    k, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate((cell[..., 3] > 40).astype(np.uint8), np.ones((9, 9), np.uint8)))
    for j in range(1, k):
        if st[j, 4] < 260: cell[lab == j] = 0
    return cell
meta = {}
# fossiilide leht: kehad eraldi, lahtised luud ja esemed ühte atlasesse, mida mäng iga taseme mulda laiali puistab
fo = rd('fossiilid.png'); N, L, S, _ = cv2.connectedComponentsWithStats(cv2.dilate((fo[..., 3] > 60).astype(np.uint8), np.ones((5, 5), np.uint8)))
def at(x, y): return next(k for k in range(1, N) if abs(S[k, 0] - x) < 4 and abs(S[k, 1] - y) < 4)
def only(*xy): ids = [at(*q) for q in xy]; return np.where(np.isin(L, ids)[..., None], fo, 0)
put('boss', only((120, 261), (137, 476)), 236, 3, .2, (0, .3)); put('nahktagi', only((1022, 205)), 236, 5, .2, (0, .3)); put('agent', only((1874, 249)), 246, 8, .2, (0, .3))
put('ametnik', only((120, 1029)), 236, 11, .2, (0, .55)); put('kindral', only((979, 1002), (1023, 1197), (1094, 1199), (1138, 1233), (1166, 1249), (1048, 1257), (1162, 990)), 246, 14, .18, (0, .4)); put('gaasimask', only((1899, 1016)), 236, 17, .2, (0, .3))
lu = rd('luukered.png'); la = key(rd('leiud-a.jpg')); lb = key(rd('leiud-b.jpg'))
put('mitra', clean(cellof(lu, 1)), 222, 21, .2, (0, .3)); put('karate', clean(cellof(lu, 2)), 205, 23, .2, (.6, 1)); put('gaas', clean(cellof(lu, 3)), 232, 26, .2, (.1, .5)); put('mikrofon', clean(cellof(lu, 5)), 226, 29, .2, (0, .4))
put('tankitorn', clean(cellof(la, 1)), 226, 31, .24); put('kohver', clean(cellof(la, 2)), 128, 34, .16); put('wc', clean(cellof(la, 3)), 130, 37, .16); put('mammut', clean(cellof(lb, 5)), 210, 41, .24, (0, .4))
B = [(240, 256), (632, 256), (1030, 461), (574, 1010), (134, 1200), (392, 1270), (506, 1024), (1636, 1158), (137, 476), (1434, 242), (1023, 1197), (1094, 1199), (1166, 1249), (2394, 949)]   # 8 luud, kullakang, rahatäht, 3 medalit, samovar
P2 = [bury(scale(crop(only(q)), .62 if i < 13 else .54), 50 + i, .16 if i in (8, 13) else .1, size=22) for i, q in enumerate(B)]; x = 0; rc = []
for o in P2: rc.append([x, 0, o.shape[1], o.shape[0]]); x += o.shape[1]
at2 = np.zeros((max(o.shape[0] for o in P2), x, 4), np.uint8)
for o, q in zip(P2, rc): at2[:q[3], q[0]:q[0] + q[2]] = o
cv2.imwrite(os.path.join(O, 'puru.webp'), at2, [cv2.IMWRITE_WEBP_QUALITY, 84]); print('BITS', json.dumps(rc, separators=(',', ':')))
SH = os.path.join(D, '..', '..', 'js', 'sling-shell.js'); t0 = open(SH).read()
if '/*<PURU>*/' in t0: open(SH, 'w').write(t0[:t0.index('/*<PURU>*/') + 10] + json.dumps(rc, separators=(',', ':')) + t0[t0.index('/*</PURU>*/'):])
# maapind: üks kordus (1288 px), 0.55 ühikut pikslile. Lumi õhemaks: ainult alumine osa
g = rd('maa.jpg')[..., :3]; P = 1288; g = g[:, 300:300 + P + 60].astype(np.float32)
t = np.linspace(0, 1, 60)[None, :, None]; g[:, :60] = g[:, P:P + 60] * (1 - t) + g[:, :60] * t; g = g[:, :P]   # õmblus sulandatud
snow = cv2.resize(g[640:772], (P, 44), interpolation=cv2.INTER_AREA); soil = g[772:1440]
gr = np.vstack([snow, soil]); n = gr.shape[0]; end = gr[-1].mean(0)
k = np.clip((np.arange(n) - (n - 160)) / 150, 0, 1)[:, None, None]; gr = gr * (1 - k) + end * k      # põhi läheb ühtlaseks
cv2.imwrite(os.path.join(O, 'maa.webp'), gr.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 86])
# künka sisu: muld ilma lumeta, ülalt alla
cv2.imwrite(os.path.join(O, 'kyngas.webp'), g[802:1140].clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 84])
print(json.dumps({'maa': [P, n], 'end': '#%02x%02x%02x' % tuple(int(v) for v in end[::-1]), 'leiud': meta}))
# kontrollleht
cv = gr.copy(); cv = np.hstack([cv, cv])[:, :2400].copy(); x = y = 10; y = 60
for n in meta:
    im = cv2.imread(os.path.join(O, n + '.webp'), cv2.IMREAD_UNCHANGED).astype(np.float32); h, w = im.shape[:2]
    if x + w > 2390: x = 10; y += 215
    if y + h > cv.shape[0]: break
    a = im[..., 3:] / 255; cv[y:y + h, x:x + w] = cv[y:y + h, x:x + w] * (1 - a) + im[..., :3] * a; x += w
cv2.imwrite('/tmp/leiud.jpg', cv)
