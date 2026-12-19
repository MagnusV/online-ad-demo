# Peskovi (foe-1) animatsioonileht: 5 rida (ootel, muie, pekstud, hirmul, vihane) x 6 kaadrit, Magnus Vulpi kunst.
# Käivita: python3 cut.py <väljundfail.webp>
from PIL import Image
import numpy as np
from scipy import ndimage as nd
import sys
OUT = sys.argv[1] if len(sys.argv) > 1 else 'foe-1-anim.webp'
FILES = ['0-idle.jpg', '1-smug.jpg', '2-hurt.jpg', '3-scared.jpg', '4-angry.jpg']
C, BODY = 320, 160
def cut(c, bg):
    d = np.sqrt(((c - bg) ** 2).sum(-1))
    lab, n = nd.label(d <= 14)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    trans = np.isin(lab, list(border)); alpha = (~trans).astype(np.float32)
    edge = nd.binary_dilation(trans, iterations=1) & ~trans
    alpha[edge] = np.clip((d[edge] - 6) / 40, 0.25, 1)
    lab2, n2 = nd.label(alpha > 0); sizes = nd.sum(np.ones_like(alpha), lab2, range(1, n2 + 1))
    for i, sz in enumerate(sizes):
        if sz < 60: alpha[lab2 == i + 1] = 0
    head = lab2 == (1 + int(np.argmax(sizes)))
    return np.dstack([c, alpha * 255]).astype(np.uint8), head
def prem(im, size):
    a = np.asarray(im).astype(np.float32); al = a[..., 3:4] / 255
    pm = Image.fromarray(np.concatenate([a[..., :3] * al, a[..., 3:4]], -1).clip(0, 255).astype(np.uint8), 'RGBA').resize(size, Image.LANCZOS)
    b = np.asarray(pm).astype(np.float32); al = np.maximum(b[..., 3:4] / 255, 1e-4)
    return Image.fromarray(np.concatenate([b[..., :3] / al, b[..., 3:4]], -1).clip(0, 255).astype(np.uint8), 'RGBA')
sheet = Image.new('RGBA', (C * 6, C * len(FILES)), (0, 0, 0, 0)); S = None
for r, f in enumerate(FILES):
    A = np.asarray(Image.open(f).convert('RGB')).astype(np.float32)
    H, W = A.shape[:2]; bg = np.median(A[H // 2 - 100:H // 2 + 100, 5:40].reshape(-1, 3), 0)
    step = W / 6.2; x0s = [int(W * 0.0 + i * W / 6.2 + W * 0.016) for i in range(6)]
    for k in range(6):
        xa, xb = int(W * (0.024 + k * 0.1612) - 30), int(W * (0.024 + (k + 1) * 0.1612) - 30)
        xa = max(0, xa); y0, y1 = int(H * 0.29), int(H * 0.72)
        rgba, head = cut(A[y0:y1, xa:xb], bg)
        ys, xs = np.nonzero(head)
        if S is None:
            widths = head.sum(1); S = BODY / np.percentile(widths[widths > 0], 85)
        hb, hcx = ys.max(), (xs.min() + xs.max()) / 2
        im = Image.fromarray(rgba, 'RGBA'); w, h = round(im.width * S), round(im.height * S)
        im = prem(im, (w, h))
        # pea alaserv kaadris C/2+BODY/2+4, pea keskpunkt kaadri keskel
        px = round(k * C + C / 2 - hcx * S); py = round(r * C + C / 2 + BODY / 2 + 4 - hb * S)
        tile = Image.new('RGBA', (C, C), (0, 0, 0, 0)); tile.alpha_composite(im, (px - k * C, py - r * C)) if False else None
        cell = Image.new('RGBA', sheet.size, (0, 0, 0, 0)); cell.alpha_composite(im, (px, py)) if (px >= 0 and py >= 0) else cell.paste(im, (px, py), im)
        sheet.alpha_composite(cell.crop((k * C, r * C, k * C + C, r * C + C)), (k * C, r * C))
sheet.save(OUT, quality=88, method=6)
print('S', round(S, 3), OUT)
