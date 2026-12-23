# droonid, potikahur ja last: src/ lehed -> img/drone.webp (üks atlas, 2.5 pikslit ühiku kohta) ja ristkülikud js/sling-shell.js plokki DROON
import cv2, numpy as np, os, re, json
D = os.path.dirname(os.path.abspath(__file__)); M = os.path.join(D, '..', '..'); PX = 2.5
def key(im):
    f = im.astype(np.float32); b, g, r = cv2.split(f); m = np.maximum(r, b); a = 1 - np.clip((g - m - 40) / 150, 0, 1)
    near = cv2.dilate((a < 0.98).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0; d = np.maximum(a, 0.15)
    r, g, b = r / d, (g - (1 - a) * 255) / d, b / d; g = np.where(near, np.minimum(g, np.maximum(r, b)), g)
    return np.dstack([b, g, r, a * 255]).clip(0, 255).astype(np.float32)
CX, CY = [0, .248, .512, .749, 1], [0, .331, .662, 1]
# nimi: leht, veerg, rida, laius maailma ühikutes
WANT = {'droon': (1, 0, 0, 112), 'tiivik': (1, 2, 0, 46), 'vineer': (2, 0, 1, 138), 'vrakk': (2, 1, 1, 138), 'kahur': (1, 3, 1, 112), 'arbuus': (2, 0, 2, 62), 'masin': (2, 1, 2, 62), 'pott': (2, 2, 2, 60), 'purk': (1, 3, 2, 46)}
K = {n: key(cv2.imread(os.path.join(D, 'src', 'leht-%d.jpg' % n))) for n in (1, 2)}; out = {}
for n, (l, cx, cy, w) in WANT.items():
    k = K[l]; H, W = k.shape[:2]; c = k[int(CY[cy] * H):int(CY[cy + 1] * H), int(CX[cx] * W):int(CX[cx + 1] * W)].copy()
    q, L, S, _ = cv2.connectedComponentsWithStats((c[..., 3] > 90).astype(np.uint8)); keep = np.isin(L, [i for i in range(1, q) if S[i, 4] > 120]).astype(np.uint8)
    c *= (cv2.dilate(keep, np.ones((5, 5), np.uint8)) > 0)[..., None]; ys, xs = np.nonzero(keep); c = c[max(0, ys.min() - 3):ys.max() + 4, max(0, xs.min() - 3):xs.max() + 4]
    pw = round(w * PX); ph = round(pw * c.shape[0] / c.shape[1]); c[..., :3] *= c[..., 3:] / 255; c = cv2.resize(c, (pw, ph), interpolation=cv2.INTER_AREA); c[..., :3] /= np.maximum(c[..., 3:] / 255, .02); out[n] = c.clip(0, 255).astype(np.uint8)
AW = 800; x = y = h = 0; R = {}; A = np.zeros((1200, AW, 4), np.uint8)
for n, c in sorted(out.items(), key=lambda q: -q[1].shape[0]):
    ch, cw = c.shape[:2]
    if x + cw > AW: x = 0; y += h + 4; h = 0
    A[y:y + ch, x:x + cw] = c; R[n] = [x, y, cw, ch]; x += cw + 4; h = max(h, ch)
p = os.path.join(M, 'img', 'drone.webp'); cv2.imwrite(p, A[:y + h], [cv2.IMWRITE_WEBP_QUALITY, 90]); print(A[:y + h].shape, os.path.getsize(p) // 1024, 'kB', R)
q = os.path.join(M, 'js', 'sling-shell.js'); s = open(q, encoding='utf8').read(); s2 = re.sub(r'/\*<DROON>\*/.*?/\*</DROON>\*/', lambda m: '/*<DROON>*/' + json.dumps(R, separators=(',', ':')) + '/*</DROON>*/', s)
if s2 != s: open(q, 'w', encoding='utf8').write(s2)
