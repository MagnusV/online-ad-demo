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
