# Lõkke leek: joonistatud stiilis, arvutatud ja sujuvalt korduv kaadririda -> img/leek.webp (36 kaadrit, 24 kaadrit sekundis).
# Leek on mitu keelt, igaühel oma laine, mis jookseb alt üles; tippudest rebenevad lahti väikesed keeled.
import numpy as np, cv2, os
D = os.path.dirname(os.path.abspath(__file__)); W, H, N, COL, S = 200, 270, 36, 9, 2; P2 = 2 * np.pi
yy, xx = np.mgrid[0:H * S, 0:W * S].astype(np.float32); x = xx / S - W / 2; y = H - 6 - yy / S   # pikslites, y üles
# keeled: algus x, laius, kõrgus, laine tugevus, tsüklit korduses, faas, kaldumine keskele
T = [(0, 40, 205, 17, 2, .0, 0), (-34, 30, 132, 13, 3, .35, 6), (33, 31, 146, 14, 2, .62, -7), (-58, 20, 84, 9, 3, .8, 5), (57, 21, 92, 9, 3, .15, -5), (-15, 25, 168, 15, 3, .5, -8), (17, 24, 156, 15, 2, .28, 10)]
LAY = [(1.0, 0, (30, 58, 206)), (.93, 4, (30, 104, 243)), (.74, 8, (40, 172, 255)), (.5, 11, (125, 234, 255))]   # suurus, õhenemine, BGR
def shape(t, sc, thin):
    q = np.full_like(x, -99.); wide = 74 * sc; q = np.maximum(q, 27 * sc - np.hypot(x / (wide / (27 * sc)), y - 22 * sc))
    for x0, w0, h0, am, m, ph, lean in T:
        beat = np.sin(P2 * (t * m + ph)); h = h0 * sc ** 1.15 * (1 + .13 * beat); s = np.clip(y / h, 0, 1.2); w = (w0 * sc - thin * .5) * np.clip(1 - s, 0, 1) ** .78 * np.clip(.62 + s * 1.6, 0, 1)
        xc = x0 * sc ** .8 * (1 - .25 * s) + lean * s + am * s ** 1.2 * np.sin(P2 * (s * .95 - t * m + ph)); d = np.maximum(w, 0) - np.abs(x - xc) - np.maximum(0, y - h) * .8
        q = np.logaddexp(q / 3.2, np.maximum(d, -60) / 3.2) * 3.2
    q = np.minimum(q, (y - 16 * (x / 70) ** 2) * .9 - (0 if sc == 1 else 3))   # ümar põhi
    for x0, w0, h0, am, m, ph, lean in T[:3] + T[5:]:   # lahti rebenenud keel: tõuseb ja kahaneb
        a = (t * (m - 1 if m > 1 else 1) + ph + .4) % 1; cy = h0 * (1.0 + .42 * a); cx = x0 * .75 + lean + am * np.sin(P2 * (.9 - t * m + ph)) * (.8 + .5 * a); r = 10.5 * sc * np.sin(np.pi * min(1, a * 1.25 + .02)) ** .7 if a < .78 and sc > .7 else 0
        if r > 1.5: v = (y - cy) / (r * 2.1); q = np.maximum(q, np.where(np.abs(v) < 1, r * np.sqrt(np.clip(1 - v, 0, 2) / 2) * np.clip(1 + v, 0, 1) ** .6 - np.abs(x - cx - 3 * np.sin(v * 2 + a * 9)), -9))
    return q
A = np.zeros((H * ((N + COL - 1) // COL), W * COL, 4), np.uint8)
for f in range(N):
    img = np.zeros(x.shape + (3,), np.float32); al = np.zeros_like(x)
    for sc, th, c in LAY:
        m = np.clip(.5 + shape(f / N, sc, th) * S / 1.8, 0, 1); img = img * (1 - m[..., None]) + np.array(c, np.float32) * m[..., None]; al = np.maximum(al, m)
    pm = cv2.resize(np.dstack([img * al[..., None], al * 255]), (W, H), interpolation=cv2.INTER_AREA); pm[..., :3] /= np.maximum(pm[..., 3:] / 255, .02); A[f // COL * H:f // COL * H + H, f % COL * W:f % COL * W + W] = pm.clip(0, 255)
p = os.path.join(D, '..', '..', 'img', 'leek.webp'); cv2.imwrite(p, A, [cv2.IMWRITE_WEBP_QUALITY, 82]); print(A.shape, os.path.getsize(p) // 1024, 'kB')
