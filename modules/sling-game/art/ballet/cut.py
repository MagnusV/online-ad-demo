# balletikehad: src/ lehed -> img/ballett.webp (atlas) ja osad koos liigenditega js/sling-finale.js plokki KEHA
import cv2, numpy as np, os, re, json
D = os.path.dirname(os.path.abspath(__file__)); M = os.path.join(D, '..', '..'); W0 = 2576
def key(im):
    f = im.astype(np.float32); b, g, r = cv2.split(f); m = np.maximum(r, b); a = 1 - np.clip((g - m - 40) / 150, 0, 1)
    near = cv2.dilate((a < 0.98).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0; d = np.maximum(a, 0.15)
    r, g, b = r / d, (g - (1 - a) * 255) / d, b / d; g = np.where(near, np.minimum(g, np.maximum(r, b)), g)
    return np.dstack([b, g, r, a * 255]).clip(0, 255).astype(np.float32)
# nimi: kast lehe koordinaatides (2576 px lai), liigendid [ülemine, alumine], vähendus
P = {'keha': ((160, 36, 478, 446), [(325, 75), (325, 425)], .42), 'tutu': ((666, 118, 1264, 362), [(967, 165), (967, 300)], .42), 'tutuyles': ((1320, 134, 1898, 388), [(1610, 215), (1610, 330)], .42),
     'pael': ((2092, 102, 2418, 382), [(2262, 185), (2262, 300)], .36), 'reis': ((238, 518, 408, 928), [(320, 575), (325, 850)], .3), 'saar': ((896, 526, 1034, 922), [(985, 595), (972, 890)], .3),
     'kinga': ((1530, 534, 1688, 924), [(1598, 572), (1590, 912)], .3), 'olavars': ((244, 1010, 402, 1402), [(325, 1070), (305, 1345)], .3), 'kasi': ((890, 998, 1040, 1418), [(950, 1045), (955, 1240)], .3),
     'kaed': ((1436, 1052, 1784, 1364), [(1500, 1120), (1722, 1118)], .3), 'saabas': ((2072, 1032, 2436, 1384), [(2205, 1090), (2205, 1372)], .3)}
im = key(cv2.imread(os.path.join(D, 'src', 'leht-2.jpg'))); f = im.shape[1] / W0; out = {}
for n, ((x0, y0, x1, y1), J, k) in P.items():
    c = im[round(y0 * f):round(y1 * f), round(x0 * f):round(x1 * f)].copy(); q, L, S, _ = cv2.connectedComponentsWithStats((c[..., 3] > 90).astype(np.uint8)); big = max(range(1, q), key=lambda i: S[i, 4])
    c *= (cv2.dilate((L == big).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0)[..., None]; w, h = round((x1 - x0) * k), round((y1 - y0) * k)
    c[..., :3] *= c[..., 3:] / 255; c = cv2.resize(c, (w, h), interpolation=cv2.INTER_AREA); c[..., :3] /= np.maximum(c[..., 3:] / 255, .02); out[n] = (c.clip(0, 255).astype(np.uint8), [[round((a - x0) * k, 1), round((b - y0) * k, 1)] for a, b in J])
AW = 560; x = y = h = 0; R = {}; A = np.zeros((900, AW, 4), np.uint8)
for n, (c, J) in sorted(out.items(), key=lambda q: -q[1][0].shape[0]):
    ch, cw = c.shape[:2]
    if x + cw > AW: x = 0; y += h + 4; h = 0
    A[y:y + ch, x:x + cw] = c; R[n] = [x, y, cw, ch] + J[0] + J[1]; x += cw + 4; h = max(h, ch)
p = os.path.join(M, 'img', 'ballett.webp'); cv2.imwrite(p, A[:y + h], [cv2.IMWRITE_WEBP_QUALITY, 90]); print(A[:y + h].shape, os.path.getsize(p) // 1024, 'kB')
q = os.path.join(M, 'js', 'sling-finale.js'); s = open(q, encoding='utf8').read(); s = re.sub(r'/\*<KEHA>\*/.*?/\*</KEHA>\*/', lambda m: '/*<KEHA>*/' + json.dumps(R, separators=(',', ':')) + '/*</KEHA>*/', s); open(q, 'w', encoding='utf8').write(s)
