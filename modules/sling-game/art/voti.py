# Rohelise tausta puhastus, ühine kõigile lõikeskriptidele. JPG värviplokk veab rohelist 3-4 pikslit kujundi sisse, aga heledus jääb teravaks.
# Seega serva heledus jääb pildist ja värvitoon võetakse sügavamalt kujundi seest; kontuur jääb terveks ja rohelist äärt ei teki.
import cv2, numpy as np
def key(im, depth=4):
    f = im.astype(np.float32); b, g, r = cv2.split(f); m = np.maximum(r, b); a = 1 - np.clip((g - m - 20) / 200, 0, 1)
    solid = (a > .985).astype(np.uint8); K = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * n + 1,) * 2)
    core = cv2.erode(solid, K(depth)); thick = cv2.dilate(core, K(depth + 5)); rest = cv2.erode(solid, K(1)) & (1 - thick); core = core | rest   # peenikesed osad: südamik on õhem
    Y = .114 * b + .587 * g + .299 * r; gy = .587 * 255
    Y = np.where(a < .985, np.clip((Y - (1 - a) * gy) / np.maximum(a, .35), 0, 255), Y)
    spill = np.where((np.maximum(r, b) + 4 < g)[..., None], np.dstack([b, m, r]), f)
    _, lab = cv2.distanceTransformWithLabels(1 - core, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ys, xs = np.nonzero(core); lut = np.zeros((lab.max() + 1, 3), np.float32); lut[lab[ys, xs]] = spill[ys, xs]
    c = cv2.GaussianBlur(lut[lab], (0, 0), 1.2); Yc = c @ np.array([.114, .587, .299], np.float32); q = np.minimum(1, Y / np.maximum(Yc, 1)); out = c * q[..., None] + np.maximum(0, Y - Yc)[..., None]
    out = np.where((core > 0)[..., None], spill, out); return np.dstack([out, np.clip((a - .45) / .5, 0, 1) * 255]).clip(0, 255).astype(np.float32)

def grey(im, solid=(), glow=None):   # hall taust: üleujutus servadest ja suletud avad (toru juhe, sangad); solid: alad, mille sees on hele värv oma, glow: lambi kuma läheb taustaks
    bg = np.median(im[:60].reshape(-1, 3), 0); f = im.astype(np.float32); d = np.sqrt(((cv2.GaussianBlur(f, (0, 0), .8) - bg) ** 2).sum(-1)); b = (d < 13).astype(np.uint8)
    if glow: x0, y0, x1, y1 = glow; b[y0:y1, x0:x1] |= (im[y0:y1, x0:x1, 1] > 128).astype(np.uint8)
    n, L, S, _ = cv2.connectedComponentsWithStats(b, connectivity=4); out = L == L[2, 2]; free = np.ones(d.shape, bool)
    for x0, y0, x1, y1 in solid: free[y0:y1, x0:x1] = 0
    hole = np.isin(L, [i for i in range(1, n) if S[i, 4] > 40]) & free & (b > 0); out |= hole
    sol = (~out).astype(np.uint8); core = cv2.erode(sol, np.ones((3, 3)), iterations=2); _, lab = cv2.distanceTransformWithLabels(1 - core, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ys, xs = np.nonzero(core); lut = np.zeros((lab.max() + 1, 3), np.float32); lut[lab[ys, xs]] = f[ys, xs]
    c = np.where(core[..., None] > 0, f, lut[lab]); ink = c - bg; a = np.clip(((f - bg) * ink).sum(-1) / np.maximum((ink ** 2).sum(-1), 1), 0, 1); a = np.where(core > 0, 1, np.where(cv2.dilate(sol, np.ones((3, 3))) > 0, np.clip((a - .1) / .8, 0, 1), 0))
    return np.dstack([c, a * 255]).astype(np.float32)
