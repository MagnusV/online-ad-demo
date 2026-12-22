# Teler, silt ja kast Magnus Vulpi lehtedelt (src/): neli olekut (terve, pragunenud, katki, maas), joondatud üksteise peale.
# Käivita: python3 cut.py -> img/tv-*.webp, img/sign-*.webp, img/crate-*.webp ja mõõdud faili img/props2.json
import cv2, os, json
import numpy as np
from scipy import ndimage as nd
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); IMG = os.path.join(HERE, '../../img')
def load(n, hollow=False):
    im = cv2.imread(os.path.join(HERE, 'src', n)).astype(np.float32); bg = np.median(np.concatenate([im[:30].reshape(-1, 3), im[-30:].reshape(-1, 3)]), 0)
    d = np.sqrt(((im - bg) ** 2).sum(-1)); m = nd.binary_closing(d > 22, iterations=2)
    if not hollow: m = nd.binary_fill_holes(m)   # puur: vahed jäävad läbipaistvaks
    m = m; l, k = nd.label(m); sz = nd.sum(m, l, range(1, k + 1))
    big = sorted([i + 1 for i in range(k) if sz[i] > 20000], key=lambda i: nd.find_objects(l)[i - 1][1].start)
    a = np.clip((d - 10) / 26, 0, 1); col = np.clip((im - (1 - a[..., None]) * bg) / np.maximum(a[..., None], 0.05), 0, 255)
    out = []
    for i in big:
        sel = nd.binary_dilation(l == i, iterations=2); al = (np.where(nd.binary_erosion(l == i, iterations=2), 1.0, a * sel) if not hollow else a * sel).astype(np.float32)
        ys, xs = np.nonzero(l == i); out.append(dict(rgb=col[..., ::-1], a=al, x0=xs.min(), x1=xs.max(), y0=ys.min(), y1=ys.max(), m=(l == i)))
    return out
def foot(o, frac=0.12):   # alumise riba keskpunkt (jalad, põhi)
    m = o['m']; ys, xs = np.nonzero(m); y1 = ys.max(); sel = ys > y1 - (y1 - ys.min()) * frac; return xs[sel].mean(), y1
def gray(o): return cv2.cvtColor((o['rgb'] * o['a'][..., None] + 230 * (1 - o['a'][..., None])).astype(np.uint8), cv2.COLOR_RGB2GRAY)
def corner_shift(ref, o, S=130):   # vasaku ja parema ülemise nurgaraua järgi (mallisobitus)
    R, I = gray(ref), gray(o); res = []
    for cx in (ref['x0'], ref['x1'] - S):
        T = R[ref['y0']:ref['y0'] + S, cx:cx + S]; ox = cx - ref['x0'] + o['x0']; sx0, sy0 = max(0, ox - 120), max(0, o['y0'] - 120)
        A = I[sy0:o['y0'] + S + 120, sx0:ox + S + 120]; mm = cv2.matchTemplate(A, T, cv2.TM_CCOEFF_NORMED); _, v, _, p = cv2.minMaxLoc(mm)
        res.append((sx0 + p[0] - cx, sy0 + p[1] - ref['y0'], v))
    return np.mean([q[0] for q in res]), np.mean([q[1] for q in res]), min(q[2] for q in res)
def save(o, dx, dy, box, out, wpx):   # lõige kastist (ref koordinaadid) nihkega, mõõtu wpx laiuseks
    x0, y0, x1, y1 = box; M = np.float32([[1, 0, dx], [0, 1, dy]]); w, h = x1 - x0, y1 - y0
    M[0, 2] += x0; M[1, 2] += y0
    rgb = cv2.warpAffine(o['rgb'].astype(np.float32), M, (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    a = cv2.warpAffine(o['a'], M, (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
    s = wpx / w; im = np.dstack([rgb, a[..., None] * 255]).clip(0, 255).astype(np.uint8)
    im = cv2.resize(im, (wpx, max(1, round(h * s))), interpolation=cv2.INTER_AREA)
    Image.fromarray(im).save(os.path.join(IMG, out), quality=88, alpha_quality=92, method=6)
meta = {}
# teler: joondus jalgade järgi, kast = terve teleri piirid; keha (ilma antennideta) suhe salvestatakse
O = load('teler.png'); r = O[0]; pad = 30; box = (r['x0'] - pad, r['y0'] - pad, r['x1'] + pad, r['y1'] + pad)
wd = r['m'].sum(1); top = int(np.argmax(wd > wd.max() * 0.75))   # keha ülaserv: rida, kus laius hüppab
fx0, fy0 = foot(r)
for i, (o, nm) in enumerate(zip(O, ['tv-0', 'tv-1', 'tv-2', 'tv-3'])):
    fx, fy = foot(o); save(o, fx - fx0, fy - fy0, box, nm + '.webp', 320)
# ekraan: hele sinakas ala tervel teleril (animeeritud müra tuleb koodist)
g = r['rgb'][box[1]:box[3], box[0]:box[2]]; scr = (g[..., 2] > 170) & (g[..., 2] > g[..., 0] + 15) & (r['a'][box[1]:box[3], box[0]:box[2]] > 0.9); ys, xs = np.nonzero(nd.binary_opening(scr, iterations=3))
meta['tvScreen'] = [int(np.percentile(xs, 1)), int(np.percentile(ys, 1)), int(np.percentile(xs, 99)), int(np.percentile(ys, 99))]
meta['tv'] = dict(w=box[2] - box[0], h=box[3] - box[1], body=[r['x0'] - box[0], top - box[1], r['x1'] - box[0], r['y1'] - box[1]])
# silt: joondus jalgade järgi
O = load('silt.png'); r = O[0]; box = (r['x0'] - 110, r['y0'] - pad, r['x1'] + 110, r['y1'] + pad); fx0, fy0 = foot(r)
for o, nm in zip(O[:3], ['sign-0', 'sign-1', 'sign-2']):
    fx, fy = foot(o); save(o, fx - fx0, fy - fy0, box, nm + '.webp', 380)
f = O[3]; save(f, 0, 0, (f['x0'] - 8, f['y0'] - 8, f['x1'] + 8, f['y1'] + 8), 'sign-fallen.webp', 320)   # pikali: oma kitsas lõige
# laua ala (tekst): ridade järgi laiad read ülal (jalad on kitsad)
wd = r['m'].sum(1); rows = np.nonzero(wd > wd.max() * 0.8)[0]
meta['sign'] = dict(w=box[2] - box[0], h=box[3] - box[1], body=[r['x0'] - box[0], r['y0'] - box[1], r['x1'] - box[0], r['y1'] - box[1]], board=[r['x0'] - box[0], int(rows.min()) - box[1], r['x1'] - box[0], int(rows.max()) - box[1]])
# kast: joondus nurgaraudade järgi (ECC nihe), kast = terve kasti piirid
O = load('kast.png'); r = O[0]; pad = 12; box = (r['x0'] - pad, r['y0'] - pad, r['x1'] + pad, r['y1'] + pad)
for i, (o, nm) in enumerate(zip(O, ['crate-0', 'crate-1', 'crate-2', 'crate-3'])):
    if i == 0: dx = dy = 0
    else:
        bw = r['x1'] - r['x0']; edge = (r['x0'], r['y0'], r['x1'], r['y0'] + int(bw * 0.25))   # ülemine serv nurkadega
        dx, dy, cc = corner_shift(r, o); print(nm, round(dx, 1), round(dy, 1), round(cc, 3))
    save(o, dx, dy, box, nm + '.webp', 256)
meta['crate'] = dict(w=box[2] - box[0], h=box[3] - box[1], body=[r['x0'] - box[0], r['y0'] - box[1], r['x1'] - box[0], r['y1'] - box[1]])
# puur: joondus nurgaraudade järgi nagu kastil, vahed läbipaistvad
O = load('puur.png', hollow=True); r = O[0]; pad = 12; box = (r['x0'] - pad, r['y0'] - pad, r['x1'] + pad, r['y1'] + pad)
for i, (o, nm) in enumerate(zip(O, ['cage-0', 'cage-1', 'cage-2', 'cage-3'])):
    dx, dy = (0, 0) if i == 0 else corner_shift(r, o)[:2]; save(o, dx, dy, box, nm + '.webp', 300)
meta['cage'] = dict(w=box[2] - box[0], h=box[3] - box[1], body=[r['x0'] - box[0], r['y0'] - box[1], r['x1'] - box[0], r['y1'] - box[1]])
meta = json.loads(json.dumps(meta, default=int)); json.dump(meta, open(os.path.join(HERE, 'meta.json'), 'w')); print(meta)
