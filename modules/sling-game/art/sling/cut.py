# traktor ja ragulka alus: src/ lehed -> img/sling-*.webp (3 pikslit ühe maailma ühiku kohta) ja mõõdud js/sling-shell.js jaoks
import cv2, numpy as np, os
D = os.path.dirname(os.path.abspath(__file__)); O = os.path.join(D, '..', '..', 'img'); PX = 3
def key(im):
    f = im.astype(np.float32); b, g, r = cv2.split(f); m = np.maximum(r, b); a = 1 - np.clip((g - m - 40) / 150, 0, 1)
    near = cv2.dilate((a < 0.98).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0; d = np.maximum(a, 0.15)
    r, g, b = r / d, (g - (1 - a) * 255) / d, b / d; g = np.where(near, np.minimum(g, np.maximum(r, b)), g)
    return np.dstack([b, g, r, a * 255]).clip(0, 255).astype(np.float32)
def parts(k):
    n, L, S, _ = cv2.connectedComponentsWithStats((k[..., 3] > 60).astype(np.uint8)); big = [i for i in range(1, n) if S[i, 4] > 20000]
    return [(S[i], np.where((cv2.dilate((L == i).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0)[..., None], k, 0)) for i in sorted(big, key=lambda i: S[i, 0])]
def save(name, k, box, sc):   # box = x0, y0, x1, y1 lehe pikslites; sc = maailma ühikut ühe lehe piksli kohta
    x0, y0, x1, y1 = [int(v) for v in box]; c = k[y0:y1, x0:x1].copy(); w, h = round((x1 - x0) * sc * PX), round((y1 - y0) * sc * PX)
    c[..., :3] *= c[..., 3:] / 255; c = cv2.resize(c, (w, h), interpolation=cv2.INTER_AREA); c[..., :3] /= np.maximum(c[..., 3:] / 255, 0.02)
    cv2.imwrite(os.path.join(O, name), c.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88]); print(name, w, h, os.path.getsize(os.path.join(O, name)) // 1024, 'kB')
def bb(S, m=4): return S[0] - m, S[1] - m, S[0] + S[2] + m, S[1] + S[3] + m
T, F = 0.25, 0.1155          # traktori ja hargi mõõt
U = 0.16                    # torni mõõt
t = parts(key(cv2.imread(os.path.join(D, 'src', 'traktor.jpg')))); a = parts(key(cv2.imread(os.path.join(D, 'src', 'alus.jpg'))))
assert len(t) == 3 and len(a) == 2, (len(t), len(a))
for (S, k), n in zip(t, ('sling-body.webp', 'sling-wheel.webp', 'sling-wheel2.webp')): save(n, k, bb(S), T); print('  kast', bb(S), 'keskpunkt', S[0] + S[2] / 2, S[1] + S[3] / 2)
save('sling-base.webp', a[0][1], bb(a[0][0]), U); print('  kast', bb(a[0][0]))
S, k = a[1]; x0, y0, x1, y1 = bb(S); save('sling-fork.webp', k, (x0, y0, x1, y1), F); print('  kast', (x0, y0, x1, y1))
f = k.copy(); f[:, 1925:] = 0; f[700:] = 0; save('sling-arm.webp', f, (x0, y0, 1925, 704), F)   # eesmine (vasak) haru joonistatakse kuuli peale
