# Kaadrite joondus: kõik pead ootel kaadri (idle 0) kohale. Lahter 400x500, pea 313 px lai (juustega), põhi y=464
import cv2, os
import numpy as np
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); W, H = 400, 500; SH = ['idle', 'worry', 'fear', 'terror', 'angry', 'clench', 'shout']; FL = cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP
S = {n: cv2.imread(os.path.join(HERE, n + '.jpg')) for n in SH}
def heads(im):      # vasak serv, laius, põhi; tähtedega kaadritel sammu järgi
    bg = np.median(im[455:478].reshape(-1, 3), 0); m = np.sqrt(((im - bg) ** 2).sum(-1)) > 70; m[:470] = 0; m[990:] = 0; l, _ = nd.label(m)
    r = sorted((s[1].start, s[1].stop - s[1].start, s[0].stop) for s in nd.find_objects(l) if s[1].stop - s[1].start > 250); w = r[0][1]; g = [(i, q) for i, q in enumerate(r) if abs(q[1] - w) < 8]
    d = np.median([(b[0] - a[0]) / (j - i) for (i, a), (j, b) in zip(g, g[1:])]) if len(g) > 1 else 406.7; return [dict(g).get(k, (r[0][0] + d * k, w, r[0][2])) for k in range(6)]
G = {n: heads(S[n]) for n in SH}
def warp(im, M): return cv2.warpAffine(cv2.GaussianBlur(im, (0, 0), .45 * M[0, 0]) if M[0, 0] > 1.05 else im, np.float32(M), (W, H), flags=FL, borderMode=cv2.BORDER_REPLICATE)
def init(g): s = g[1] / 313; return np.float32([[s, 0, g[0] + g[1] / 2 - s * 200.5], [0, s, g[2] - s * 464]])
B = warp(S['idle'], init(G['idle'][0])); GR = lambda c: cv2.cvtColor(c, cv2.COLOR_BGR2GRAY); M0 = np.full((H, W), 255, np.uint8); M0[205:, 60:300] = 0; M0[340:] = 0; memo = {('idle', 0): B}
def fit(im, M, mask, mode=cv2.MOTION_AFFINE, ref=None):
    cc, E = cv2.findTransformECC(GR(B if ref is None else ref), GR(warp(im, M)), np.eye(2, 3, dtype=np.float32), mode, (3, 300, 1e-6), mask, 7); return cc, (np.vstack([M, [0, 0, 1]]) @ np.vstack([E, [0, 0, 1]]))[:2]
def al(n, k):
    if (n, k) not in memo: cc, M = fit(S[n], init(G[n][k]), M0); memo[n, k] = warp(S[n], M); memo['cc', n, k] = cc
    return memo[n, k]
