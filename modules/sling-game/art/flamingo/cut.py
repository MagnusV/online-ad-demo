# Flamingo (boost-kuul): lõikab lähtepildi (src.png, Magnus Vulpi kunst) 5 kaadriks: ootel, sihib, lendab, kiirendab, tabamus.
# Keha pall joondatakse kaadri keskele (nagu teistel kuulidel). Käivita: python3 cut.py <väljund.webp>
from PIL import Image
import numpy as np
from scipy import ndimage as nd
import sys
OUT = sys.argv[1] if len(sys.argv) > 1 else 'char-boost.webp'
A = np.asarray(Image.open('src.png').convert('RGB')).astype(np.float32); H, W = A.shape[:2]
bg = np.median(A[5:40, 5:40].reshape(-1, 3), 0)
CUTS = [0, 255, 565, 905, 1315, 1630]
C, BODY = 416, 156
def cut(c):
    d = np.sqrt(((c - bg) ** 2).sum(-1))
    lab, n = nd.label(d <= 14)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    trans = np.isin(lab, list(border)); alpha = (~trans).astype(np.float32)
    edge = nd.binary_dilation(trans, iterations=1) & ~trans
    alpha[edge] = np.clip((d[edge] - 6) / 40, 0.25, 1)
    lab2, n2 = nd.label(alpha > 0); sizes = nd.sum(np.ones_like(alpha), lab2, range(1, n2 + 1))
    for i, sz in enumerate(sizes):
        if sz < 30: alpha[lab2 == i + 1] = 0
    return np.dstack([c, alpha * 255]).astype(np.uint8), alpha > 0.5
def prem(im, size):
    a = np.asarray(im).astype(np.float32); al = a[..., 3:4] / 255
    pm = Image.fromarray(np.concatenate([a[..., :3] * al, a[..., 3:4]], -1).clip(0, 255).astype(np.uint8), 'RGBA').resize(size, Image.LANCZOS)
    b = np.asarray(pm).astype(np.float32); al = np.maximum(b[..., 3:4] / 255, 1e-4)
    return Image.fromarray(np.concatenate([b[..., :3] / al, b[..., 3:4]], -1).clip(0, 255).astype(np.uint8), 'RGBA')
k = W / 1630; R = int(42 * k); yy, xx = np.mgrid[-R:R + 1, -R:R + 1]; disk = xx * xx + yy * yy <= R * R
sheet = Image.new('RGBA', (C, C * 5), (0, 0, 0, 0)); S = None
for i in range(5):
    x0, x1 = int(CUTS[i] * k), int(CUTS[i + 1] * k)
    rgba, m = cut(A[:, x0:x1])
    # keha pall = suurim sisse mahtuv ring (kaugusteisendus), pea, kael, jalad ja leek ei nihuta keskpunkti
    dt = nd.distance_transform_edt(nd.binary_fill_holes(m)); cy, cx = np.unravel_index(np.argmax(dt), dt.shape); rad = dt[cy, cx]
    if S is None: S = BODY / 2 / rad
    print(i, 'raadius', round(rad), 'kese', cx, cy)
    im = Image.fromarray(rgba, 'RGBA'); im = prem(im, (round(im.width * S), round(im.height * S)))
    cell = Image.new('RGBA', (C, C), (0, 0, 0, 0)); px, py = round(C / 2 - cx * S), round(C / 2 - cy * S)
    # ootel kaader: jalg seisab maas (kaadri alumine punkt = palli alumine serv), keha tõuseb jala võrra
    if i == 0: py = round(C / 2 + BODY / 2 + 2 - np.nonzero(m.any(1))[0].max() * S)
    tmp = Image.new('RGBA', (C * 3, C * 3), (0, 0, 0, 0)); tmp.alpha_composite(im, (px + C, py + C))
    sheet.alpha_composite(tmp.crop((C, C, 2 * C, 2 * C)), (0, i * C))
sheet.save(OUT, quality=88, method=6); print('S', round(S, 3))
