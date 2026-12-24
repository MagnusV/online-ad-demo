# Lumi nuppudel ja kaartidel, arvutatud kõrgusväljast (valgus ülalt vasakult, varjus sinakas): img/lumi-nupp.webp (3 osa: vasak ots 30, korduv keskosa 240, parem ots 30; css border-image)
# img/lumi-vaike.webp (sama, keskosa 60: väikesed nupud)
# ja img/lumi-kaart.webp (korduv riba kaardi ülaservale). Mõõdud css-pikslites, pilt 3x.
import cv2, numpy as np, os
M = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); S = 3; Q = 2; Z = S * Q
def wave(x, L, seed, ks):   # korduv laine perioodiga L
    r = np.random.default_rng(seed); return sum(w * np.sin(2 * np.pi * (k * x / L + r.random())) for k, w in ks)
def lumi(name, W, H, top, bot, L, ends):
    w, h = W * Z, H * Z; X = (np.arange(w) + .5) / Z; Y = ((np.arange(h) + .5) / Z)[:, None]; yt, yb = top(X), bot(X)
    if ends: e = np.minimum(X, W - X); q = np.sqrt(np.clip(1 - np.clip(1 - (e - 1.5) / 15, 0, 1) ** 2, 0, 1)); mid = 15.5; yt = mid + (yt - mid) * q; yb = mid + (yb - mid) * q ** .7
    m = ((Y > yt) & (Y < yb)).astype(np.uint8); p = 60 * Z // 6; mm = cv2.copyMakeBorder(m, 8 if ends else 0, 8, p, p, cv2.BORDER_CONSTANT if ends else cv2.BORDER_WRAP); n = 0 if not ends else 8
    if not ends: mm = np.vstack([np.ones((40, mm.shape[1]), np.uint8), mm]); n = 40
    d = cv2.distanceTransform(mm, cv2.DIST_L2, 5) / Z; R = 7.5; hf = R * np.sqrt(np.clip(1 - (1 - np.clip(d / R, 0, 1)) ** 2, 0, 1))
    tw = mm.shape[1]; xx = (np.arange(tw) - p) / Z; yy = (np.arange(mm.shape[0]) - n)[:, None] / Z   # pehmed mügarikud ja teraline pind
    hf = hf + .34 * np.sin(2 * np.pi * (3 * xx / L + .2) + yy * .2) * np.sin(yy * .3 + 2 * np.pi * 2 * xx / L) + .1 * np.sin(2 * np.pi * 11 * xx / L + yy * .5); hf = cv2.GaussianBlur(hf.astype(np.float32), (0, 0), 1.1 * Z / 2)
    g = np.random.default_rng(5).normal(0, 1, (mm.shape[0], L * Z)).astype(np.float32); g = np.tile(g, (1, tw // (L * Z) + 2))[:, -p % (L * Z):][:, :tw]; g = cv2.GaussianBlur(g, (0, 0), 1.4) * 1.6
    gx = cv2.Sobel(hf, cv2.CV_32F, 1, 0, ksize=3) * Z / 8; gy = cv2.Sobel(hf, cv2.CV_32F, 0, 1, ksize=3) * Z / 8; nz = 1 / np.sqrt(gx * gx + gy * gy + 1); li = (gx * .38 + gy * .74 + .62) * nz + g * .035; li = li[n:n + h, p:p + w]
    t = np.clip((li - .02) / .72, 0, 1)[..., None]; c = lambda *q: np.array(q[::-1], np.float32); t2 = np.clip(t * 2, 0, 1); col = c(128, 164, 206) + (c(205, 224, 243) - c(128, 164, 206)) * t2; col = col + (c(255, 255, 255) - col) * np.clip(t * 2 - 1, 0, 1) ** .7
    sp = np.random.default_rng(9).random((h, w)) > .99985; sp = cv2.GaussianBlur(sp.astype(np.float32), (0, 0), 1.6); col = col + (255 - col) * np.clip(sp / max(sp.max(), 1e-6), 0, 1)[..., None]
    mf = cv2.GaussianBlur(m.astype(np.float32), (0, 0), .8); ed = np.clip(1 - d[n:n + h, p:p + w] / .75, 0, 1)[..., None] * .55; col = col * (1 - ed) + c(92, 124, 168) * ed   # õhuke sinakas serv, mitte must
    sh = cv2.GaussianBlur(np.vstack([np.zeros((int(2.2 * Z), w), np.float32), m[:-int(2.2 * Z)].astype(np.float32)]), (0, 0), 1.3 * Z) * .42 * (Y > 12 if ends else 1); a = mf + sh * (1 - mf); rgb = (col * mf[..., None] + c(30, 20, 50) * (sh * (1 - mf))[..., None]) / np.maximum(a, 1e-3)[..., None]
    im = np.dstack([rgb * a[..., None], a * 255]).astype(np.float32); im = cv2.resize(im, (W * S, H * S), interpolation=cv2.INTER_AREA); im[..., :3] /= np.maximum(im[..., 3:] / 255, .02); p2 = os.path.join(M, 'img', name); cv2.imwrite(p2, im.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90]); print(name, im.shape, os.path.getsize(p2) // 1024, 'kB')
drip = lambda x, L, s, a: np.maximum(0, wave(x, L, s, ((3, .55), (5, .5), (8, .35)))) * a
lumi('lumi-nupp.webp', 300, 34, lambda x: 4.6 + wave(x - 30, 240, 3, ((2, 1.5), (3, 1.2), (5, .7))), lambda x: 18 + drip(x - 30, 240, 11, 4.6) + wave(x - 30, 240, 4, ((4, .9), (7, .6), (13, .3))), 240, True)
lumi('lumi-vaike.webp', 120, 34, lambda x: 4.8 + wave(x - 30, 60, 6, ((1, 1.6), (2, .7))), lambda x: 19 + wave(x - 30, 60, 4, ((1, 2.4), (2, 1.6), (3, .6))), 60, True)
lumi('lumi-kaart.webp', 240, 36, lambda x: x * 0 - 9, lambda x: 15 + drip(x, 240, 21, 9) + wave(x, 240, 8, ((2, 1.8), (5, 1.2), (9, .6))), 240, False)
