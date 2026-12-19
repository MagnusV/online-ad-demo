# Papist silt ja maalitud müür: lõikab lähtepildi (src.webp) kuueks kaadriks ja eemaldab tausta. python3 cut.py
from PIL import Image
import numpy as np
from scipy import ndimage as nd
import sys, os
SRC = sys.argv[1] if len(sys.argv) > 1 else 'src.webp'
A = np.asarray(Image.open(SRC).convert('RGB')).astype(np.float32)
bg = A[2, 2]
COLS = [(10, 160), (178, 330), (338, 512), (538, 705), (711, 880), (882, 1063)]
NAMES = ['sign-0', 'sign-1', 'sign-fallen', 'facade-0', 'facade-1', 'facade-fallen']
os.makedirs('out', exist_ok=True)
for (x0, x1), nm in zip(COLS, NAMES):
    c = A[:, x0:x1]; d = np.sqrt(((c - bg) ** 2).sum(-1))
    mx = c.max(-1); mn = c.min(-1)
    shadow = (mx - mn < 14) & (mx > 150) & (mx < 222)
    cand = (d <= 16) | shadow
    lab, n = nd.label(cand)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    trans = np.isin(lab, list(border))
    alpha = (~trans).astype(np.float32)
    edge = nd.binary_dilation(trans, iterations=1) & ~trans
    alpha[edge] = np.clip((d[edge] - 8) / 40, 0.25, 1)
    lab2, n2 = nd.label(alpha > 0)
    sizes = nd.sum(np.ones_like(alpha), lab2, range(1, n2 + 1))
    for i, sz in enumerate(sizes):
        if sz < 25: alpha[lab2 == i + 1] = 0
    im = Image.fromarray(np.dstack([c, alpha * 255]).astype(np.uint8), 'RGBA'); im = im.crop(im.getbbox())
    # 2x suuremaks (lähtepilt on väike), et mängus oleks terav
    im = im.resize((im.width * 2, im.height * 2), Image.LANCZOS)
    im.save(f'out/{nm}.webp', quality=90, method=6); print(nm, im.size)
