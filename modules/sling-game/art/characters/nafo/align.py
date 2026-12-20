# Kaadrite joondus: kõik pead ootel kaadri (idle 0) kohale. Lahter 400x440, pea koos kiivriga 320 px lai, põhi y=410
import cv2, os
import numpy as np
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); W, H = 400, 440; SH = ['idle', 'happy', 'fly', 'after']; FL = cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP; K = .85
S = {n: cv2.imread(os.path.join(HERE, n + '.jpg')) for n in SH}
X0 = [76, 486, 896, 1304, 1714, 2124]     # pea vasak serv kaadris
def warp(im, M): return cv2.warpAffine(cv2.GaussianBlur(im, (0, 0), .45 / K), np.float32(M), (W, H), flags=FL, borderMode=cv2.BORDER_REPLICATE)
def init(k): s = 1 / K; return np.float32([[s, 0, X0[k] + 188 - s * 200], [0, s, 925 - s * 410]])
B = warp(S['idle'], init(0)); GR = lambda c: cv2.cvtColor(c, cv2.COLOR_BGR2GRAY); M0 = np.full((H, W), 255, np.uint8); M0[178:, 100:] = 0; memo = {('idle', 0): B}
def al(n, k):       # joondus kiivri järgi, see on kõigis kaadrites sama
    if (n, k) not in memo:
        M = init(k); cc, E = cv2.findTransformECC(GR(B), GR(warp(S[n], M)), np.eye(2, 3, dtype=np.float32), cv2.MOTION_AFFINE, (3, 300, 1e-6), M0, 7); memo['cc', n, k] = cc
        memo[n, k] = warp(S[n], (np.vstack([M, [0, 0, 1]]) @ np.vstack([E, [0, 0, 1]]))[:2])
    return memo[n, k]
