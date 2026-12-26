# Logo Magnus Vulpi tükilehelt (src/leht-2.jpg, torn ilma akendeta lehelt 1): img/logo-osad.webp (tükid animatsiooniks, asukohad js/sling-shell.js plokki LOGO)
# ja img/logo.webp (samast paigutusest kokku pandud terve logo). Torn, müür, tellised ja number 2 on lehelt 3. 2 on logo teljel all keskel.
import cv2, numpy as np, os, re, json, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from voti import key
D = os.path.dirname(os.path.abspath(__file__)); M = os.path.join(D, '..', '..'); W, H, S, D0 = 438, 386, 2.6, 36   # D0: ruum torni jaoks sõna kohal
f = cv2.imread(os.path.join(D, 'src', 'leht-2.jpg')).astype(np.float32); f[60:600, 1140:1452] = cv2.imread(os.path.join(D, 'src', 'leht-1.jpg'))[60:600, 1140:1452]; K = key(f.astype(np.uint8))
K3 = key(cv2.imread(os.path.join(D, 'src', 'leht-3.jpg')))   # torn, müür ja number 2
def kaks(w):   # maalitud number 2, tumedam äär ümber nagu tähtedel
    c = K3[92:535, 700:1025].astype(np.float32); c[..., :3] *= c[..., 3:] / 255; pw = round(w * S); c = cv2.resize(c, (pw, round(pw * c.shape[0] / c.shape[1])), interpolation=cv2.INTER_AREA); e = round(3.2 * S); c = np.pad(c, ((e, e), (e, e), (0, 0)))
    a = np.clip(e - cv2.distanceTransform((c[..., 3] < 128).astype(np.uint8), cv2.DIST_L2, 5) + .5, 0, 1); a = np.maximum(cv2.GaussianBlur(a, (0, 0), .8), c[..., 3] / 255); r = np.dstack([np.broadcast_to(np.float32([20, 4, 72]), c.shape[:2] + (3,)) * a[..., None], a * 255]); return c + r * (1 - c[..., 3:] / 255)
# tükk: kast lähtelehel [x0, y0, x1, y1], laius ja asukoht logos (ühik 1/438 laiust); järjekord tagant ette
P = {'t': ((2070, 398, 2490, 975), 110, 164.5, 88), 'd': ((2130, 70, 2420, 424), 76, 180.2, 2), 'wa': ((105, 615, 705, 950), 222, 0, 178), 'wb': ((105, 615, 705, 950), 222, 216, 178), 'l': ((258, 150, 692, 682), 104, -1, 54 + D0), 'r': ((1885, 150, 2322, 682), 104, 335, 54 + D0), 'a': ((745, 632, 1860, 976), 274, 83, 93 + D0), 'k': ((402, 975, 2192, 1406), 434, 2, 163 + D0), 'b0': ((343, 463, 427, 528), 40, 147, 341), 'b1': ((505, 440, 575, 498), 34, 257, 343), 'b2': ((298, 503, 334, 528), 17, 128, 363), 'b3': ((420, 500, 472, 534), 25, 292, 361)}
MASK = {'b0': [(345, 489), (396, 465), (429, 476), (427, 506), (379, 527), (345, 513)], 'b1': [(507, 449), (537, 441), (573, 463), (571, 487), (543, 496), (508, 477)], 'b3': [(424, 516), (438, 501), (464, 504), (472, 516), (467, 533), (426, 531)]}
C = np.zeros((round(H * S), round(W * S), 4), np.float32); out = []; SW_ = round(W * S)
def letters(c, n):   # sõna tähtedeks: iga täht = oma täidis ja sellele lähim osa kontuurist (kokku pannes tekib täpselt sama sõna)
    rgb = c[..., :3] / np.maximum(c[..., 3:] / 255, .02); fill = ((rgb.max(-1) > 150) & (c[..., 3] > 200)).astype(np.uint8); fill = cv2.morphologyEx(fill, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); q, L, st, ce = cv2.connectedComponentsWithStats(fill)
    big = sorted([i for i in range(1, q) if st[i, 4] > 900 and not (n == 9 and rgb[L == i][:, 1].mean() > 150)], key=lambda i: ce[i][0]); dist = [cv2.distanceTransform((L != i).astype(np.uint8), cv2.DIST_L2, 5) for i in big]
    if n == 9:   # täht (kuldne) i kohal kuulub i juurde
        for k in range(1, q):
            if st[k, 4] > 300 and rgb[L == k][:, 1].mean() > 150: t = min(range(len(big)), key=lambda e: abs(ce[big[e]][0] - ce[k][0]) if ce[big[e]][1] > ce[k][1] else 1e9); dist[t] = np.minimum(dist[t], cv2.distanceTransform((L != k).astype(np.uint8), cv2.DIST_L2, 5))
    # iga täht on omaette tervik: sile tume kontuur (13 px, all sügavam nagu originaalil) tähe enda kujust ja selle peal maalitud täht; naabri täidist ei kata
    dd = np.stack(dist); mn = dd.min(0); res = []; ink = np.median(c[(c[..., 3] > 250) & (mn > 5) & (rgb.max(-1) < 110)][:, :3], axis=0)
    for k in range(len(big)):
        a = (dd[k] < 12.5).astype(np.float32); low = np.zeros_like(a)
        for d in range(1, 9): low[d:] = np.maximum(low[d:], a[:-d])
        a = np.clip((cv2.GaussianBlur(np.maximum(a, low), (0, 0), 3) - .5) * 5 + .5, 0, 1); oth = np.min(np.delete(dd, k, 0), 0); a *= np.clip(oth - 1.5, 0, 1)
        top = cv2.GaussianBlur(((dd[k] == mn) & (dd[k] < 5)).astype(np.float32), (0, 0), .7)[..., None]; e = np.dstack([np.broadcast_to(ink, c.shape[:2] + (3,)) * a[..., None], a * 255]); res.append(c * top + e * (1 - top))
    return res
for n, (q, w, X, Y) in P.items():
    c = (K3 if n in ('t', 'd', 'wa', 'wb') or n[0] == 'b' else K)[q[1]:q[3], q[0]:q[2]].astype(np.float32); c[..., :3] *= .88 if n[0] == 'w' else 1
    if n in MASK: m = np.zeros(c.shape[:2], np.uint8); cv2.fillPoly(m, [np.int32(MASK[n]) - [q[0], q[1]]], 255, cv2.LINE_AA); c[..., 3] *= m / 255.   # tellis on lehel müüri küljes, lõigatakse kontuuri järgi
    c[..., :3] *= c[..., 3:] / 255; pw = round(w * S); ph = round(pw * c.shape[0] / c.shape[1]); c = cv2.resize(c, (pw, ph), interpolation=cv2.INTER_AREA); px, py = max(0, round(X * S)), round(Y * S); c = c[:min(ph, C.shape[0] - py), :min(pw, C.shape[1] - px)]
    word = n in 'ak'
    if word: pad = 16; py -= pad; x0 = min(pad, px); px -= x0; c = np.pad(c, ((pad, pad), (x0, min(pad, C.shape[1] - px - x0 - c.shape[1])), (0, 0)))
    for k, e in enumerate(letters(c, 5 if n == 'a' else 9) if word else [c]):
        t = C[py:py + c.shape[0], px:px + c.shape[1]]; t[:] = e + t * (1 - e[..., 3:] / 255); ys, xs = np.nonzero(e[..., 3] > 8); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1; out.append((n + (str(k) if word else ''), e[y0:y1, x0:x1], px + x0, py + y0))
c = kaks(74); px, py = round(219 * S - c.shape[1] / 2), C.shape[0] - c.shape[0] - 2; t = C[py:py + c.shape[0], px:px + c.shape[1]]; t[:] = c + t * (1 - c[..., 3:] / 255); out.append(('two', c, px, py)); print('kaks', c.shape)
SERV = [[(46, 134), (52, 146), (64, 157), (77, 167), (92, 176.5), (105, 184.5), (121, 191.5), (137, 197), (150, 201)],
        [(73, 104), (80, 114), (88, 125), (96, 134.5), (104, 141.5), (113, 147), (126, 153.5), (139, 158), (150, 159), (159.5, 153), (164.5, 141), (166, 125), (165, 110), (162, 92), (159, 76)]]   # puu kontuuri keskjoon riba lõikekohas (vasaku ragulka kast)
def riideta(c, flip):   # ragulka ilma riideribata: silmus kustutatakse puu kontuuri järgi, riiet joonistab ja liigutab koodis kangas() (js/sling-shell.js). Punktid on vasaku ragulka kastis
    h, w = c.shape[:2]; PG = [[(-5, 119), (19, 124), (27, 130), (33, 135.5), (39, 140), (49, 151), (62, 162.5), (75, 172), (90, 181.5), (103, 189.5), (120, 196.5), (136, 202), (146, 206), (146, 250), (-5, 250)],
      [(139, 48), (143, 56), (146, 63), (150, 73.5), (153.5, 75), (157, 92), (160, 110), (161, 125), (159, 139), (154.5, 151), (148, 154), (138, 151), (125, 146), (111, 138), (98, 129), (90, 100), (120, 50)]]
    m = np.zeros((h * 4, w * 4), np.uint8); [cv2.fillPoly(m, [np.int32([((w + 1 - x if flip else x) * 4, (y - 1 if flip else y) * 4) for x, y in q])], 255, cv2.LINE_AA) for q in PG]
    m = cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; Y, X = np.mgrid[:h, :w]; X = w + 1 - X if flip else X   # puu kontuuri äärest ka riide värvi jäägid (kontuur ise on tumepunane)
    near = (cv2.dilate(m, np.ones((9, 9))) > .5) & ~((X < 41) & (Y < 138)) & ~((X > 136) & (Y < 73)); m = np.maximum(m, cv2.GaussianBlur(cv2.dilate((near & (c[..., 1] > 42)).astype(np.uint8), np.ones((2, 2))).astype(np.float32), (0, 0), .8))
    c = c * (1 - np.clip(m, 0, 1)[..., None]); s = np.zeros((h * 4, w * 4), np.uint8)   # lõikekoha räsitud serv saab sileda tumeda kontuuri (sama lai kui mujal puul)
    for q in SERV:
        q = np.float32(q); u = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; v = np.linspace(0, u[-1], 80); g = np.stack([np.interp(v, u, q[:, i]) for i in (0, 1)], 1); g = np.stack([np.convolve(np.pad(g[:, i], 8, mode='reflect', reflect_type='odd'), np.ones(17) / 17, 'valid') for i in (0, 1)], 1)
        cv2.polylines(s, [np.int32(np.round([((w + 1 - x if flip else x) * 4, (y - 1 if flip else y) * 4) for x, y in g]))], False, 255, 22, cv2.LINE_AA)
    s = cv2.resize(s, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32)[..., None] / 255; c = c * (1 - s) + np.float32([10, 14, 62, 255]) * s
    E = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n)); f = cv2.GaussianBlur(cv2.erode(cv2.morphologyEx((c[..., 3] > 128).astype(np.uint8), cv2.MORPH_CLOSE, E(9)), np.ones((2, 2), np.uint8)).astype(np.float32), (0, 0), .6)[..., None] * (cv2.dilate(s, np.ones((13, 13)))[..., None] > .5); c = c + np.float32([10, 14, 62, 255]) * f * (1 - c[..., 3:] / 255)   # praod kontuuri ja puu vahel kinni
    o = cv2.morphologyEx((c[..., 3] > 128).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11))); o = cv2.GaussianBlur(cv2.dilate(o, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), .7); z = cv2.dilate((s[..., 0] > .5).astype(np.uint8), np.ones((17, 17), np.uint8)) & (np.hypot(X - 36, Y - 112) > 34).astype(np.uint8) & ((X < 135) | (Y > 74)).astype(np.uint8)   # üksikud värvitäpid serva kõrvalt ära
    return np.where(z[..., None] > 0, c * np.minimum(1, o)[..., None], c)
KEEP = C.copy(); out = [(n, riideta(c, n == 'r') if n in ('l', 'r') else c, px, py) for n, c, px, py in out]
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
