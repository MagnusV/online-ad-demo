# klotsid: src/ lehed (4 kahjuastet, tala ja ruut) -> img/block-*.webp. Igas reas tala 660x110, 6 px vahe, ruut 110x110; read 116 px sammuga
import cv2, numpy as np, os, importlib.util
D = os.path.dirname(os.path.abspath(__file__)); O = os.path.join(D, '..', '..', 'img')
def key(im):
    f = im.astype(np.float32); b, g, r = cv2.split(f); m = np.maximum(r, b); a = 1 - np.clip((g - m - 40) / 150, 0, 1)
    near = cv2.dilate((a < 0.98).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0; d = np.maximum(a, 0.15)
    r, g, b = r / d, (g - (1 - a) * 255) / d, b / d; g = np.where(near, np.minimum(g, np.maximum(r, b)), g)
    return np.dstack([b, g, r, a * 255]).clip(0, 255).astype(np.float32)
def bands(on):   # järjestikused täidetud vahemikud
    e = np.diff(np.r_[0, on.astype(int), 0]); return [(a, b) for a, b in zip(np.where(e == 1)[0], np.where(e == -1)[0]) if b - a > 60]
def fit(c, w, h):
    c = c.copy(); c[..., :3] *= c[..., 3:] / 255; c = cv2.resize(c, (w, h), interpolation=cv2.INTER_AREA); c[..., :3] /= np.maximum(c[..., 3:] / 255, 0.02); return c.clip(0, 255)
def atlas(src, out, tone=None):
    k = key(cv2.imread(os.path.join(D, 'src', src))); A = k[..., 3] > 60; at = np.zeros((116 * 4, 776, 4), np.float32)
    rows = bands(A[:, :].mean(1) > 0.2); assert len(rows) == 4, rows
    xs = bands(A[rows[0][0]:rows[0][1]].mean(0) > 0.3); assert len(xs) == 2, xs
    for i, (y0, y1) in enumerate(rows):
        y0 -= 3; y1 += 3
        for (x0, x1), px, pw in zip(xs, (0, 666), (660, 110)): at[i * 116:i * 116 + 110, px:px + pw] = fit(k[y0:y1, x0 - 2:x1 + 2], pw, 110)
    if tone: at[..., :3] = tone(at[..., :3])
    cv2.imwrite(os.path.join(O, out), at.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 86]); print(out, rows, xs)
def grey(c):   # punakas leht halliks külmaks kiviks
    l = c @ np.array([0.2, 0.45, 0.35]); l = np.clip((l - 30) * 1.12 + 34, 0, 255); return np.dstack([l * 1.05, l * 1.0, l * 0.955])
atlas('puit.jpg', 'block-wood.webp'); atlas('klaas.jpg', 'block-glass.webp', lambda c: c * 0.8 + np.array([246, 240, 226]) * 0.2); atlas('kivi.jpg', 'block-brick.webp'); atlas('kivi.jpg', 'block-stone.webp', grey)
