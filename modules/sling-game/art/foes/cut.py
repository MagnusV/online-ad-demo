# Vastased: lõikab lähtepildi (src.webp, Magnus Vulpi kunst) 6 tegelaseks x 4 olekuks, eemaldab tausta, teeb lehed.
# Read: 1..6 tegelane, veerud: ootel, hirmul, pekstud, KO. Käivita: python3 cut.py <väljundkaust>
from PIL import Image
import numpy as np
from scipy import ndimage as nd
import sys, os
OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'; os.makedirs(OUT, exist_ok=True)
A = np.asarray(Image.open('src.webp').convert('RGB')).astype(np.float32)
bg = A[5, 5]
COLS = [(120, 440), (460, 860), (860, 1275), (1275, 1690)]
ROWS = [(20, 400), (400, 765), (765, 1160), (1160, 1530), (1530, 1876), (1876, 2290)]
C, BODY = 256, 256 / 1.6
def cut(c):
    d = np.sqrt(((c - bg) ** 2).sum(-1)); mx = c.max(-1); mn = c.min(-1)
    shadow = (mx - mn < 16) & (mx > 150) & (mx < 224)
    lab, n = nd.label((d <= 18) | shadow)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    trans = np.isin(lab, list(border)); alpha = (~trans).astype(np.float32)
    edge = nd.binary_dilation(trans, iterations=1) & ~trans
    alpha[edge] = np.clip((d[edge] - 8) / 40, 0.25, 1)
    lab2, n2 = nd.label(alpha > 0); sizes = nd.sum(np.ones_like(alpha), lab2, range(1, n2 + 1))
    for i, sz in enumerate(sizes):
        if sz < 40: alpha[lab2 == i + 1] = 0
    return Image.fromarray(np.dstack([c, alpha * 255]).astype(np.uint8), 'RGBA')
def prem(im, size):
    a = np.asarray(im).astype(np.float32); al = a[..., 3:4] / 255
    pm = Image.fromarray(np.concatenate([a[..., :3] * al, a[..., 3:4]], -1).clip(0, 255).astype(np.uint8), 'RGBA').resize(size, Image.LANCZOS)
    b = np.asarray(pm).astype(np.float32); al = np.maximum(b[..., 3:4] / 255, 1e-4)
    return Image.fromarray(np.concatenate([b[..., :3] / al, b[..., 3:4]], -1).clip(0, 255).astype(np.uint8), 'RGBA')
for r, (y0, y1) in enumerate(ROWS):
    sheet = Image.new('RGBA', (C, C * 4), (0, 0, 0, 0))
    # pea suurus ootel kaadrist: näo laius (ilma mütsita) ~ alpha veergude 60. protsentiil
    base = cut(A[y0:y1, COLS[0][0]:COLS[0][1]])
    al = np.asarray(base)[..., 3] > 128; widths = al.sum(1); faceW = np.percentile(widths[widths > 0], 85)
    S = BODY / faceW
    for k, (x0, x1) in enumerate(COLS):
        im = cut(A[y0:y1, x0:x1]); bb = im.getbbox(); im = im.crop(bb)
        s = min(S, (C - 4) / max(im.size)); im = prem(im, (max(1, round(im.width * s)), max(1, round(im.height * s))))
        # pea alumine osa kaadri keskel+r: joondame nii, et näo keskpunkt on kaadri keskel (bbox alt)
        sheet.alpha_composite(im, ((C - im.width) // 2, k * C + min(C - im.height, max(0, C // 2 + round(BODY / 2) - im.height + 4))))
    sheet.save(f'{OUT}/foe-{r + 1}.webp', quality=88, method=6)
    print(r + 1, round(faceW), os.path.getsize(f'{OUT}/foe-{r + 1}.webp'))
