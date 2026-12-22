# taevas: lõikab rohelised ribad, võtab pilved eraldi spraitideks, täidab nende koha ja teeb servad korduvaks
import cv2, numpy as np, json, os
D = os.path.dirname(os.path.abspath(__file__)); O = os.path.join(D, '..', '..', 'img', 'bg')
im = cv2.imread(os.path.join(D, 'src', 'taevas.jpg'))
g = (im[:, :, 1] > 200) & (im[:, :, 0] < 80) & (im[:, :, 2] < 80)
rows = np.where(g.mean(1) < 0.5)[0]; im = im[rows.min() + 3: rows.max() - 2]
H, W = im.shape[:2]; s = 8; ws, hs = W // s, H // s
up = lambda a: cv2.resize(a, (W, H), interpolation=cv2.INTER_CUBIC)
L = lambda a: cv2.cvtColor(a, cv2.COLOR_BGR2LAB)[:, :, 0].astype(np.float32)
# taeva hinnang ilma pilvedeta: väikses mõõdus avamine (heledad laigud kaovad)
sm = cv2.resize(im, (ws, hs), interpolation=cv2.INTER_AREA)
est = up(cv2.GaussianBlur(cv2.morphologyEx(sm, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41))), (0, 0), 3))
diff = L(im) - L(est)
# pilved käsitsi kastidega (bokeh-valgused jäävad välja), igast kastist suurim tükk
BOX = [(170, 250, 930, 530), (1310, 125, 2065, 400), (1890, 505, 2420, 690)]
core = np.zeros((H, W), np.uint8)
for (a, b, c, d) in BOX:
    sub = np.zeros((H, W), np.uint8); sub[b:d, a:c] = (diff[b:d, a:c] > 7)
    sub = cv2.morphologyEx(sub, cv2.MORPH_CLOSE, np.ones((21, 21), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(sub)
    core[lab == 1 + int(np.argmax(st[1:, 4]))] = 255
reg = cv2.dilate(core, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31)))
# taevas pilvede alla: täide väikses mõõdus, siis tagasi suureks + peen müra
fill = up(cv2.GaussianBlur(cv2.inpaint(sm, cv2.resize(cv2.dilate(reg, np.ones((17, 17), np.uint8)), (ws, hs), interpolation=cv2.INTER_NEAREST), 9, cv2.INPAINT_TELEA), (0, 0), 2))
fr = (cv2.GaussianBlur(reg, (0, 0), 6) / 255.0)[..., None]
noise = np.random.default_rng(1).normal(0, 1.2, im.shape)
sky = (im * (1 - fr) + (fill + noise) * fr).clip(0, 255).astype(np.uint8)
# pilve alfa heleduse vahest taevaga, ainult pilve alas
lf = L(fill); a = np.clip((L(im) - lf - 2) / np.maximum(250 - lf, 8), 0, 1) ** 0.8
a = a * (cv2.GaussianBlur(reg, (0, 0), 4) / 255.0)
# pisikesed täpid pilve ümber välja: jäta ainult pilvega seotud ala
keep = cv2.dilate(((a > 0.12) * 255).astype(np.uint8), np.ones((3, 3), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(keep)
bigc = np.isin(lab, [i for i in range(1, n) if st[i, 4] > 3000])
a = a * cv2.GaussianBlur(bigc.astype(np.float32), (0, 0), 1.5)
meta = []
for k, (bx0, by0, bx1, by1) in enumerate(BOX):
    ys, xs = np.where(core[by0:by1, bx0:bx1] > 0); p = 24
    x0, y0 = max(0, bx0 + xs.min() - p), max(0, by0 + ys.min() - p)
    x1, y1 = min(W, bx0 + xs.max() + p), min(H, by0 + ys.max() + p)
    aa = a[y0:y1, x0:x1][..., None]
    c = ((im[y0:y1, x0:x1] - (1 - aa) * fill[y0:y1, x0:x1]) / np.maximum(aa, 0.08)).clip(0, 255)
    cv2.imwrite(os.path.join(O, 'pilv-%d.webp' % k), np.dstack([c.astype(np.uint8), (aa[..., 0] * 255).astype(np.uint8)]), [cv2.IMWRITE_WEBP_QUALITY, 88])
    meta.append({'f': 'pilv-%d.webp' % k, 'x': int(x0), 'y': int(y0), 'w': int(x1 - x0), 'h': int(y1 - y0)})
# servad korduvaks: parem ots sulandub vasakusse
ov = 360; t = np.linspace(0, 1, ov)[None, :, None]
out = sky[:, :W - ov].astype(np.float32); out[:, :ov] = sky[:, W - ov:] * (1 - t) + sky[:, :ov] * t
out = out.clip(0, 255).astype(np.uint8)
cv2.imwrite(os.path.join(O, 'taevas.webp'), out, [cv2.IMWRITE_WEBP_QUALITY, 96])
json.dump({'sky': [out.shape[1], out.shape[0]], 'clouds': meta}, open(os.path.join(D, 'meta.json'), 'w'), indent=1)
print(out.shape, meta)
# pilved mängu mõõtu ja kauge linn (src/linn.png, läbipaistev) maailma mõõtu
from PIL import Image
for k in range(3):
    f = os.path.join(O, 'pilv-%d.webp' % k); c = Image.open(f); c.resize((460, round(c.height * 460 / c.width)), Image.LANCZOS).save(f, quality=86)
l = Image.open(os.path.join(D, 'src', 'linn.png')); t = np.where((np.array(l)[..., 3] > 8).any(1))[0].min() - 4
l.crop((0, t, l.width, l.height)).resize((2660, round((l.height - t) * 2660 / l.width)), Image.LANCZOS).save(os.path.join(O, 'linn.webp'), quality=84)
