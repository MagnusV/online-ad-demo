# Kaadrite joondus mütsi järgi (see on kõigis kaadrites sama). Lahter 440x440, skaala 0,85, pea kõrvast lõuani 271 px lai, põhi y=400
import cv2, os
import numpy as np
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); W, H = 440, 440; SH = ['idle', 'talk', 'angry', 'hurt', 'fly']; FL = cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP; K = .85
S = {n: cv2.imread(os.path.join(HERE, n + '.jpg')) for n in SH + ['parts']}
X0 = [64, 478, 893, 1307, 1720, 2132]     # kõrva vasak serv kaadris
def warp(im, M, k=K): return cv2.warpAffine(cv2.GaussianBlur(im, (0, 0), .45 / k), np.float32(M), (W, H), flags=FL, borderMode=cv2.BORDER_REPLICATE)
def init(k): s = 1 / K; return np.float32([[s, 0, X0[k] - s * 30], [0, s, 927 - s * 400]])
B = warp(S['talk'], init(0)); GR = lambda c: cv2.cvtColor(c, cv2.COLOR_BGR2GRAY); M0 = np.zeros((H, W), np.uint8); M0[50:180, 20:345] = 255; memo = {('talk', 0): B}
def ecc(M, im, mask, k=K): cc, E = cv2.findTransformECC(GR(B), GR(warp(im, M, k)), np.eye(2, 3, dtype=np.float32), cv2.MOTION_AFFINE, (3, 400, 1e-6), mask, 7); return cc, (np.vstack([M, [0, 0, 1]]) @ np.vstack([E, [0, 0, 1]]))[:2]
def al(n, k):
    if (n, k) not in memo: cc, M = ecc(init(k), S[n], M0); memo['cc', n, k] = cc; memo[n, k] = warp(S[n], M)
    return memo[n, k]
def bald():       # paljas pea on lehel suurem: joondus näo alumise osa järgi
    if 'bald' not in memo:
        s = 1.49 / K; m = np.zeros((H, W), np.uint8); m[205:410, 25:318] = 255; cc, M = ecc(np.float32([[s, 0, 107 - s * 30], [0, s, 1043 - s * 400]]), S['parts'], m, K / 1.49); memo['cc', 'bald', 0] = cc; memo['bald'] = warp(S['parts'], M, K / 1.49)
    return memo['bald']
def dirty():      # määrdunud müts: terve üksiku mütsi joondus pea mütsiga, sama nihkega kõrval
    if 'dirty' not in memo:
        s = 1.56 / K; M = np.float32([[s, 0, 1317 - s * 43], [0, s, 568 - s * 65]]); cc, M = ecc(M, S['parts'], M0, K / 1.56); memo['cc', 'cap', 0] = cc; memo['cap'] = warp(S['parts'], M, K / 1.56); M = M.copy(); M[0, 2] += 618; M[1, 2] += 4; memo['dirty'] = warp(S['parts'], M, K / 1.56)
    return memo['dirty']
