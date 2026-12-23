# Logo Magnus Vulpi tükilehelt (src/leht-2.jpg, torn ilma akendeta lehelt 1): img/logo-osad.webp (tükid animatsiooniks, asukohad js/sling-shell.js plokki LOGO)
# ja img/logo.webp (samast paigutusest kokku pandud terve logo).
import cv2, numpy as np, os, re, json
D = os.path.dirname(os.path.abspath(__file__)); M = os.path.join(D, '..', '..'); W, H, S = 438, 268, 2.6
f = cv2.imread(os.path.join(D, 'src', 'leht-2.jpg')).astype(np.float32); f[60:600, 1140:1452] = cv2.imread(os.path.join(D, 'src', 'leht-1.jpg'))[60:600, 1140:1452]; b, g, r = cv2.split(f); m = np.maximum(r, b); a = 1 - np.clip((g - m - 40) / 150, 0, 1)
near = cv2.dilate((a < .98).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0; d = np.maximum(a, .15)
r, g, b = r / d, (g - (1 - a) * 255) / d, b / d; g = np.where(near, np.minimum(g, np.maximum(r, b)), g); K = np.dstack([b, g, r, a * 255]).clip(0, 255)
# tükk: kast lähtelehel [x0, y0, x1, y1], laius ja asukoht logos (ühik 1/438 laiust); järjekord tagant ette
P = {'d': ((1140, 65, 1452, 532), 78, 180.5, 0), 'l': ((258, 150, 692, 682), 104, -1, 60), 'r': ((1885, 150, 2322, 682), 104, 335, 60), 'a': ((745, 632, 1860, 976), 274, 83, 93), 'k': ((402, 975, 2192, 1406), 434, 2, 163)}
C = np.zeros((round(H * S), round(W * S), 4), np.float32); out = {}; A = np.zeros((1200, round(W * S) + 8, 4), np.float32); x = y = h = 0; R = {}
for n, (q, w, X, Y) in P.items():
    c = K[q[1]:q[3], q[0]:q[2]].copy(); c[..., :3] *= c[..., 3:] / 255; pw = round(w * S); ph = round(pw * c.shape[0] / c.shape[1]); c = cv2.resize(c, (pw, ph), interpolation=cv2.INTER_AREA); px, py = max(0, round(X * S)), round(Y * S); out[n] = c
    ph2, pw2 = min(ph, C.shape[0] - py), min(pw, C.shape[1] - px); c = c[:ph2, :pw2]; t = C[py:py + ph2, px:px + pw2]; t[:] = c + t * (1 - c[..., 3:] / 255); out[n] = (c, px, py)
for n in ('k', 'a', 'd', 'l', 'r'):
    c, px, py = out[n]; ch, cw = c.shape[:2]
    if x + cw > A.shape[1]: x = 0; y += h + 6; h = 0
    A[y:y + ch, x:x + cw] = c; R[n] = [x, y, cw, ch, px, py]; x += cw + 6; h = max(h, ch)
def save(im, n, q):
    im = im.copy(); im[..., :3] /= np.maximum(im[..., 3:] / 255, .02); p = os.path.join(M, 'img', n); cv2.imwrite(p, im.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q]); print(n, im.shape, os.path.getsize(p) // 1024, 'kB')
A = A[:y + h]; save(A, 'logo-osad.webp', 88); save(C, 'logo.webp', 88)
R = {'aw': A.shape[1], 'ah': A.shape[0], 'w': C.shape[1], 'h': C.shape[0], 'p': {n: R[n] for n in P}}
q = os.path.join(M, 'js', 'sling-shell.js'); s = open(q, encoding='utf8').read(); s2 = re.sub(r'/\*<LOGO>\*/.*?/\*</LOGO>\*/', lambda _: '/*<LOGO>*/' + json.dumps(R, separators=(',', ':')) + '/*</LOGO>*/', s)
if s2 != s: open(q, 'w', encoding='utf8').write(s2)
