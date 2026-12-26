# Suur Sõber (kotkas) telefonikõnedesse: kaks pead samast lehest, nokk kinni ja lahti -> img/sober.webp (2 lahtrit kõrvuti)
import cv2, numpy as np, os, sys
D = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(D, '../..')); from voti import grey
I = cv2.imread(os.path.join(D, 'src.jpg')); K = grey(I); X, Y, S = 285, 195, 800; g = cv2.cvtColor(I, cv2.COLOR_BGR2GRAY)
T = g[230:620, 330:800]; q = cv2.matchTemplate(g[180:680, 1450:2150], T, cv2.TM_CCOEFF_NORMED); _, v, _, m = cv2.minMaxLoc(q); dx, dy = 1450 + m[0] - 330, 180 + m[1] - 230; print('nihe', dx, dy, round(v, 3))   # teine pea esimese kohale
out = []
for a, b in ((0, 0), (dx, dy)):
    c = K[Y + b:Y + b + S, X + a:X + a + S].copy(); c[..., :3] *= c[..., 3:] / 255; c = cv2.resize(c, (200, 200), interpolation=cv2.INTER_AREA); c[..., :3] /= np.maximum(c[..., 3:] / 255, .02); out.append(c.clip(0, 255).astype(np.uint8))
p = os.path.join(D, '../../../img/sober.webp'); cv2.imwrite(p, np.hstack(out), [cv2.IMWRITE_WEBP_QUALITY, 88]); print(os.path.getsize(p) // 1024, 'kB')
