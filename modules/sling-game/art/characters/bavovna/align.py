# Kaadrite joondus korgi ja pilve ülaserva järgi (samad kõigis kaadrites). Lahter 440x440, skaala 0,85, pilve põhi y=400
import cv2, os
import numpy as np
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); W, H = 440, 440; SH = ['idle', 'fly']; FL = cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP; K = .85
S = {n: cv2.imread(os.path.join(HERE, n + '.jpg')) for n in SH + ['parts', 'smoke']}
X0 = [50, 468, 885, 1302, 1719, 2137]     # pilve vasak serv kaadris
def warp(im, M, k=K): return cv2.warpAffine(cv2.GaussianBlur(im, (0, 0), .45 / k), np.float32(M), (W, H), flags=FL, borderMode=cv2.BORDER_REPLICATE)
def init(k): s = 1 / K; return np.float32([[s, 0, X0[k] - s * 30], [0, s, 936 - s * 400]])
B = warp(S['idle'], init(0)); GR = lambda c: cv2.cvtColor(c, cv2.COLOR_BGR2GRAY); M0 = np.zeros((H, W), np.uint8); M0[50:165, 20:345] = 255; memo = {('idle', 0): B}
def al(n, k):
    if (n, k) not in memo: M = init(k); cc, E = cv2.findTransformECC(GR(B), GR(warp(S[n], M)), np.eye(2, 3, dtype=np.float32), cv2.MOTION_AFFINE, (3, 400, 1e-6), M0, 7); memo['cc', n, k] = cc; memo[n, k] = warp(S[n], (np.vstack([M, [0, 0, 1]]) @ np.vstack([E, [0, 0, 1]]))[:2])
    return memo[n, k]
