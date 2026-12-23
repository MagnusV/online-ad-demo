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
def snow(k, segs, th, seed):   # lumi ülemistele pindadele: siluett ülalt, otstes õhem, alumine serv laineline
    k = k.copy(); H, W = k.shape[:2]; yy = np.arange(H)[:, None]; r = np.random.default_rng(seed); A = k[..., 3] > 128
    for x0, x1, g in segs:
        xs = np.arange(x0, x1); top = np.array([np.argmax(A[:, x]) for x in xs], np.float32); w = max(5, (x1 - x0) // 12 * 2 + 1)
        md = np.median(np.lib.stride_tricks.sliding_window_view(np.pad(top, w // 2, 'edge'), w), axis=1); top = np.maximum(md, 0); u = (xs - x0) / (x1 - x0 - 1)
        end = np.clip(np.minimum(u, 1 - u) * (x1 - x0) / (th * 1.3), 0, 1) ** .5; ph = r.random(3) * 6.28
        wav = 1 + .28 * np.sin(xs / 17 + ph[0]) + .22 * np.sin(xs / 41 + ph[1]); up = top - th * .42 * g * end * (1 + .15 * np.sin(xs / 60 + ph[2])); lo = top + th * .62 * g * end * wav
        for c, d in (((58, 40, 38), 3.4), ((236, 214, 190), 0), ((255, 251, 247), None)):   # õhuke tume kontuur, sinakas alumine vari, valge
            a, b = (up - d, lo + d) if d is not None else (up, lo - 7 * end); m = np.clip(yy - a[None] + .5, 0, 1) * np.clip(b[None] - yy + .5, 0, 1); m = (m * (end > .02))[..., None]
            reg = k[:, x0:x1]; al = reg[..., 3:] / 255; na = m + al * (1 - m); reg[..., :3] = (np.array(c) * m + reg[..., :3] * al * (1 - m)) / np.maximum(na, .02); reg[..., 3:] = na * 255
    return k
def bb(S, m=4): return S[0] - m, S[1] - m, S[0] + S[2] + m, S[1] + S[3] + m
T, F = 0.25, 0.1155          # traktori ja hargi mõõt
U = 0.16                    # torni mõõt
t = parts(key(cv2.imread(os.path.join(D, 'src', 'traktor.jpg')))); a = parts(key(cv2.imread(os.path.join(D, 'src', 'alus.jpg'))))
assert len(t) == 3 and len(a) == 2, (len(t), len(a))
k0 = snow(t[0][1], [(664, 1048, 1.1), (190, 402, .85), (470, 520, .5), (580, 612, .45)], 30, 4); S0 = t[0][0].copy(); S0[1] -= 16; S0[3] += 16; t[0] = (S0, k0)
for (S, k), n in zip(t, ('sling-body.webp', 'sling-wheel.webp', 'sling-wheel2.webp')): save(n, k, bb(S), T); print('  kast', bb(S), 'keskpunkt', S[0] + S[2] / 2, S[1] + S[3] / 2)
kb = snow(a[0][1], [(372, 548, .8), (600, 806, .8), (812, 922, .7), (930, 1022, .7)], 34, 9); Sb = a[0][0].copy(); Sb[1] -= 14; Sb[3] += 14
save('sling-base.webp', kb, bb(Sb), U); print('  kast', bb(Sb))
S, k = a[1]; x0, y0, x1, y1 = bb(S); save('sling-fork.webp', k, (x0, y0, x1, y1), F); print('  kast', (x0, y0, x1, y1))
f = k.copy(); f[:, 1925:] = 0; f[700:] = 0; save('sling-arm.webp', f, (x0, y0, 1925, 704), F)   # eesmine (vasak) haru joonistatakse kuuli peale
