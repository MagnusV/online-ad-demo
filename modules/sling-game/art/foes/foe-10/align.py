# Kosmonaudi kaadrid ühte lahtrisse (440x530): leht A on aluseks, leht B on veidi teise nurga all ja viiakse punktide järgi (õhuke plaat) samale kujule.
import cv2, os
import numpy as np
from scipy.interpolate import RBFInterpolator
HERE = os.path.dirname(os.path.abspath(__file__)); W, H = 440, 530
S = {n: cv2.imread(os.path.join(HERE, n + '.jpg')) for n in 'abc'}
def heads(im):
    bg = np.median(im[:200].reshape(-1, 3), 0); m = (np.sqrt(((im - bg) ** 2).sum(-1)) > 60).astype(np.uint8)
    _, _, s, _ = cv2.connectedComponentsWithStats(m); return sorted(tuple(int(v) for v in r[:2]) for r in s[1:] if r[4] > 20000)
G = {n: heads(S[n]) for n in S}
def cell(n, k):   # pea lahtris: vasak serv 30, ülaserv 40
    x, y = G[n][k]; return cv2.warpAffine(S[n], np.float32([[1, 0, x - 30], [0, 1, y - 40]]), (W, 580), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
GR = lambda c: cv2.cvtColor(c, cv2.COLOR_BGR2GRAY)
MASK = np.full((580, W), 255, np.uint8); MASK[170:420, 90:290] = 0   # joondus kiivri järgi, nägu jääb välja
def fit(n, k):
    c = cell(n, k)
    if k == 0 and n != 'c': return c
    cc, M = cv2.findTransformECC(GR(cell('a' if n == 'c' else n, 0)), GR(c), np.eye(2, 3, dtype=np.float32), cv2.MOTION_AFFINE, (3, 300, 1e-6), MASK, 7)
    return cv2.warpAffine(c, M, (W, 580), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
# samad kohad lehel A ja lehel B (lõike koordinaadid + 20, 30): silmad, nina, vuntsid, suu, näo servad, habe, rihm
PA = np.float32([(112, 214), (190, 214), (103, 262), (178, 262), (52, 278), (235, 283), (138, 290), (152, 316), (85, 214), (160, 142), (250, 214), (100, 478), (205, 378), (22, 370), (250, 290), (15, 130), (380, 240), (190, 14)]) + (20, 30)
PB = np.float32([(131, 232), (216, 232), (138, 295), (215, 295), (78, 312), (273, 318), (170, 310), (178, 340), (90, 232), (180, 155), (276, 232), (135, 522), (248, 405), (56, 410), (290, 318), (15, 150), (372, 250), (195, 14)]) + (20, 30)
yy, xx = np.mgrid[:H, :W]; Q = RBFInterpolator(PA, PB, kernel='thin_plate_spline', smoothing=4)(np.c_[xx.ravel(), yy.ravel()]).astype(np.float32); MX, MY = Q[:, 0].reshape(H, W), Q[:, 1].reshape(H, W)
memo = {}
def al(n, k):
    if (n, k) not in memo: c = fit(n, k); memo[n, k] = c[:H].copy() if n != 'b' else cv2.remap(c, MX, MY, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    return memo[n, k]
