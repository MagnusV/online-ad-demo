# Logo Magnus Vulpi tükilehelt (src/leht-2.jpg, torn ilma akendeta lehelt 1): img/logo-osad.webp (tükid animatsiooniks, asukohad js/sling-shell.js plokki LOGO)
# ja img/logo.webp (samast paigutusest kokku pandud terve logo). Number 2 on arvutatud mängu kirjast (kaks()).
import cv2, numpy as np, os, re, json, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from voti import key
D = os.path.dirname(os.path.abspath(__file__)); M = os.path.join(D, '..', '..'); W, H, S = 516, 282, 2.6
f = cv2.imread(os.path.join(D, 'src', 'leht-2.jpg')).astype(np.float32); f[60:600, 1140:1452] = cv2.imread(os.path.join(D, 'src', 'leht-1.jpg'))[60:600, 1140:1452]; K = key(f.astype(np.uint8))
def kaks():   # teise osa number: sama kiri ja äär nagu sõnadel, kuld nagu kuplil (1:1 logo mõõdus, 2x suuremalt arvutatud)
    from fontTools.ttLib import TTFont; from PIL import Image, ImageDraw, ImageFont; import io
    b = io.BytesIO(); t = TTFont(os.path.join(M, 'fonts', 'LilitaOne-Regular.woff2')); t.flavor = None; t.save(b); b.seek(0); Q = 2; fs = round(172 * S * Q); fo = ImageFont.truetype(b, fs)
    n = round(190 * S * Q); im = Image.new('L', (n, n)); ImageDraw.Draw(im).text((n // 2, n // 2), '2', 255, font=fo, anchor='mm'); im = im.rotate(-5, Image.BICUBIC); m = np.array(im).astype(np.float32) / 255
    m = cv2.GaussianBlur(m, (0, 0), 5 * Q); m = np.clip((m - .5) * 9 + .5, 0, 1)   # nurgad ümaraks nagu maalitud tähtedel
    ys, xs = np.nonzero(m > .5); y0, y1 = ys.min(), ys.max(); inn = cv2.distanceTransform((m > .5).astype(np.uint8), cv2.DIST_L2, 5) / Q; out_ = cv2.distanceTransform((m <= .5).astype(np.uint8), cv2.DIST_L2, 5) / Q
    Y, X = np.mgrid[0:n, 0:n].astype(np.float32); v = (Y - y0) / (y1 - y0); rng = np.random.default_rng(2); no = sum(cv2.resize(rng.normal(0, 1, (k, k)).astype(np.float32), (n, n), interpolation=cv2.INTER_CUBIC) * w for k, w in ((9, 1), (24, .6), (70, .4)))
    c = lambda *q: np.array(q[::-1], np.float32); mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[..., None]
    col = mix(c(255, 226, 62), c(250, 184, 22), v * 1.5); col = mix(np.broadcast_to(col, (n, n, 3)), c(222, 122, 16), (v - .6 + no * .012) * 26); col = mix(col, c(196, 92, 14), (v - .86 + no * .02) * 5)   # all tumedam maaliline triip nagu sõnal KREMLINS
    col += no[..., None] * 3; g = cv2.GaussianBlur(np.exp(-(((X - xs.min() - (xs.max() - xs.min()) * .42) / (n * .075)) ** 2 + ((v - .1) / .035) ** 2)).astype(np.float32), (0, 0), 3); col = mix(col, c(255, 250, 214), g * .95)   # läige
    rim = np.clip((3.4 * S / 2.6 * 1.25 - inn) / 1.5 + .5, 0, 1); col = mix(col, c(255, 240, 150), rim * np.clip(1.25 - v, 0, 1)); col = mix(col, c(255, 176, 60), rim * np.clip(v - .35, 0, .8))
    ed = 7 * S; a = np.clip(ed - out_ + .5, 0, 1); k = round(4 * S * Q); a = cv2.dilate(np.pad(a, ((k, 0), (0, 0)))[:n], np.ones((k * 2 + 1, 1)), anchor=(0, k)); al = np.maximum(a, m)
    r = np.dstack([mix(np.broadcast_to(c(84, 6, 14), (n, n, 3)), col, m) * al[..., None], al * 255]); r = cv2.resize(r, (n // Q, n // Q), interpolation=cv2.INTER_AREA); ys, xs = np.nonzero(r[..., 3] > 8); return r[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
# tükk: kast lähtelehel [x0, y0, x1, y1], laius ja asukoht logos (ühik 1/438 laiust); järjekord tagant ette
P = {'d': ((1140, 65, 1452, 532), 78, 180.5, 0), 'l': ((258, 150, 692, 682), 104, -1, 60), 'r': ((1885, 150, 2322, 682), 104, 335, 60), 'a': ((745, 632, 1860, 976), 274, 83, 93), 'k': ((402, 975, 2192, 1406), 434, 2, 163)}
C = np.zeros((round(H * S), round(W * S), 4), np.float32); out = []; SW_ = round(W * S)
def letters(c, n):   # sõna tähtedeks: iga täht = oma täidis ja sellele lähim osa kontuurist (kokku pannes tekib täpselt sama sõna)
    rgb = c[..., :3] / np.maximum(c[..., 3:] / 255, .02); fill = ((rgb.max(-1) > 150) & (c[..., 3] > 200)).astype(np.uint8); fill = cv2.morphologyEx(fill, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); q, L, st, ce = cv2.connectedComponentsWithStats(fill)
    big = sorted([i for i in range(1, q) if st[i, 4] > 900 and not (n == 9 and rgb[L == i][:, 1].mean() > 150)], key=lambda i: ce[i][0]); dist = [cv2.distanceTransform((L != i).astype(np.uint8), cv2.DIST_L2, 5) for i in big]
    if n == 9:   # täht (kuldne) i kohal kuulub i juurde
        for k in range(1, q):
            if st[k, 4] > 300 and rgb[L == k][:, 1].mean() > 150: t = min(range(len(big)), key=lambda e: abs(ce[big[e]][0] - ce[k][0]) if ce[big[e]][1] > ce[k][1] else 1e9); dist[t] = np.minimum(dist[t], cv2.distanceTransform((L != k).astype(np.uint8), cv2.DIST_L2, 5))
    dd = np.stack(dist); mn = dd.min(0); return [((dd[k] < mn + 2.5) & ((dd[k] == mn) | (mn > 3))).astype(np.float32) for k in range(len(big))]   # õmblused kattuvad veidi
for n, (q, w, X, Y) in P.items():
    c = K[q[1]:q[3], q[0]:q[2]].copy(); c[..., :3] *= c[..., 3:] / 255; pw = round(w * S); ph = round(pw * c.shape[0] / c.shape[1]); c = cv2.resize(c, (pw, ph), interpolation=cv2.INTER_AREA); px, py = max(0, round(X * S)), round(Y * S); c = c[:min(ph, C.shape[0] - py), :min(pw, C.shape[1] - px)]
    t = C[py:py + c.shape[0], px:px + c.shape[1]]; t[:] = c + t * (1 - c[..., 3:] / 255)
    for k, m in enumerate(letters(c, 5 if n == 'a' else 9) if n in 'ak' else [None]):
        e = c if m is None else c * m[..., None]; ys, xs = np.nonzero(e[..., 3] > 8); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1; out.append((n + (str(k) if m is not None else ''), e[y0:y1, x0:x1], px + x0, py + y0))
c = kaks(); px, py = C.shape[1] - c.shape[1] - 2, C.shape[0] - c.shape[0] - 2; t = C[py:py + c.shape[0], px:px + c.shape[1]]; t[:] = c + t * (1 - c[..., 3:] / 255); out.append(('two', c, px, py)); print('kaks', c.shape)
A = np.zeros((2000, 1100, 4), np.float32); x = y = h = 0; R = {}
for n, c, px, py in sorted(out, key=lambda e: -e[1].shape[0]):
    ch, cw = c.shape[:2]
    if x + cw > A.shape[1]: x = 0; y += h + 6; h = 0
    A[y:y + ch, x:x + cw] = c; R[n] = [int(v) for v in (x, y, cw, ch, px, py)]; x += cw + 6; h = max(h, ch)
def save(im, n, q):
    im = im.copy(); im[..., :3] /= np.maximum(im[..., 3:] / 255, .02); p = os.path.join(M, 'img', n); cv2.imwrite(p, im.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q]); print(n, im.shape, os.path.getsize(p) // 1024, 'kB')
A = A[:y + h]; save(A, 'logo-osad.webp', 88); save(C, 'logo.webp', 88)
R = {'aw': A.shape[1], 'ah': A.shape[0], 'w': C.shape[1], 'h': C.shape[0], 'p': {e[0]: R[e[0]] for e in out}}
q = os.path.join(M, 'js', 'sling-shell.js'); s = open(q, encoding='utf8').read(); s2 = re.sub(r'/\*<LOGO>\*/.*?/\*</LOGO>\*/', lambda _: '/*<LOGO>*/' + json.dumps(R, separators=(',', ':')) + '/*</LOGO>*/', s)
if s2 != s: open(q, 'w', encoding='utf8').write(s2)
