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
def sheet(im, names, H, meta):
    h, w = im.shape[:2]
    for i, n in enumerate(names):
        r, c = divmod(i, 3); cell = im[r * h // 2:(r + 1) * h // 2, c * w // 3:(c + 1) * w // 3].copy()
        m = (cell[..., 3] > 40).astype(np.uint8); k, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(m, np.ones((9, 9), np.uint8)))
        for j in range(1, k):
            if st[j, 4] < 260: cell[lab == j] = 0
        ys, xs = np.where(cell[..., 3] > 40); cell = cell[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        q = H[i] * 1.27 * 2 / cell.shape[0]                               # 2 pikslit maailma ühiku kohta
        f = cell.astype(np.float32); f[..., :3] *= f[..., 3:] / 255
        f = cv2.resize(f, None, fx=q, fy=q, interpolation=cv2.INTER_AREA)
        p = 24; f = cv2.copyMakeBorder(f, p, p, p, p, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0))
        a = f[..., 3:] / 255
        f[..., :3] = f[..., :3] * np.array([0.94, 0.96, 0.98])      # veidi mullane toon
        s = cv2.GaussianBlur(cv2.dilate(a[..., 0], np.ones((9, 9))), (0, 0), 7)[..., None] * 0.75   # tume õõnsus ümber
        out = f[..., :3] + np.array([18, 26, 38]) * s * (1 - a); oa = a + s * (1 - a)
        rgba = np.dstack([out / np.maximum(oa, 0.02), oa * 255]).clip(0, 255).astype(np.uint8)
        cv2.imwrite(os.path.join(O, n + '.webp'), rgba, [cv2.IMWRITE_WEBP_QUALITY, 84]); meta[n] = [rgba.shape[1] // 2, rgba.shape[0] // 2]
meta = {}
sheet(rd('luukered.png'), ['kindral', 'mitra', 'karate', 'gaas', 'laud', 'mikrofon'], [84, 80, 88, 84, 84, 78], meta)
sheet(key(rd('leiud-a.jpg')), ['pesumasinad', 'tankitorn', 'kohver', 'wc', 'metroo', 'matrjoskad'], [96, 74, 92, 96, 100, 84], meta)
sheet(key(rd('leiud-b.jpg')), ['punker', 'valimiskast', 'baleriinid', 'papimaja', 'mutt', 'mammut'], [104, 96, 96, 100, 92, 96], meta)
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
