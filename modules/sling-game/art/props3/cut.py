# Mängu esemed ja finaali kulissid Magnus Vulpi lehtedelt (src/): img/esemed.webp (ristkülikud js/sling-engine.js plokki ESE)
# ja img/finaal.webp (ristkülikud js/sling-finale.js plokki KULISS). Kast = [x, y, w, h] lähtelehel, siis laius pikslites atlases.
import cv2, numpy as np, os, re, json, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from voti import key
D = os.path.dirname(os.path.abspath(__file__)); M = os.path.join(D, '..', '..')
SH = {}
def sheet(n):
    if n not in SH: SH[n] = key(cv2.imread(os.path.join(D, 'src', n + '.jpg')))
    return SH[n]
def cut(n, box, pw, small=60):
    x, y, w, h = box; c = sheet(n)[max(0, y - 3):y + h + 3, max(0, x - 3):x + w + 3].copy()
    q, L, S, _ = cv2.connectedComponentsWithStats((c[..., 3] > 70).astype(np.uint8)); keep = np.isin(L, [i for i in range(1, q) if S[i, 4] > small]).astype(np.uint8)
    c *= (cv2.dilate(keep, np.ones((5, 5), np.uint8)) > 0)[..., None]; ph = round(pw * c.shape[0] / c.shape[1])
    c[..., :3] *= c[..., 3:] / 255; c = cv2.resize(c, (pw, ph), interpolation=cv2.INTER_AREA); c[..., :3] /= np.maximum(c[..., 3:] / 255, .02); return c.clip(0, 255).astype(np.uint8)
HALUD = [[(31, 252), (46, 241), (69, 248), (72, 262), (84, 272), (60, 271), (32, 263)], [(2, 287), (62, 270), (82, 270), (98, 281), (80, 300), (20, 316), (2, 300)], [(139, 231), (151, 237), (151, 246), (161, 236), (171, 241), (174, 252), (100, 350), (55, 338), (55, 325)],
         [(166, 270), (176, 270), (183, 272), (193, 272), (200, 267), (264, 316), (263, 332), (230, 343), (164, 280)], [(238, 268), (311, 281), (311, 293), (296, 311), (245, 298), (218, 282), (232, 276)], [(249, 249), (270, 244), (287, 256), (285, 268), (262, 274), (237, 270), (246, 258)],
         [(140, 292), (150, 282), (165, 290), (180, 300), (200, 318), (215, 322), (195, 327), (125, 326), (118, 318)], [(127, 324), (160, 313), (179, 322), (178, 330), (146, 344)]]
def atlas(want, name, js, tag, AW, q=88):
    out = {k: cut(*v) for k, v in want.items()}
    if 'tuli' in out:   # leegist jäävad alles ainult halud ja söed (hulknurgad lähtelehe mõõdus); leek ise tuleb failist leek.webp
        q0 = out['tuli']; mk = np.zeros((351 * 4, 313 * 4), np.uint8)
        for p in HALUD: cv2.fillPoly(mk, [np.array(p, np.int32) * 4], 255)
        q0[..., 3] = (q0[..., 3] * (cv2.resize(mk, (q0.shape[1], q0.shape[0]), interpolation=cv2.INTER_AREA) / 255.)).astype(np.uint8)
    x = y = h = 0; R = {}; A = np.zeros((4000, AW, 4), np.uint8)
    for n, c in sorted(out.items(), key=lambda e: -e[1].shape[0]):
        ch, cw = c.shape[:2]
        if x + cw > AW: x = 0; y += h + 4; h = 0
        A[y:y + ch, x:x + cw] = c; R[n] = [x, y, cw, ch]; x += cw + 4; h = max(h, ch)
    p = os.path.join(M, 'img', name); cv2.imwrite(p, A[:y + h], [cv2.IMWRITE_WEBP_QUALITY, q]); print(name, A[:y + h].shape, os.path.getsize(p) // 1024, 'kB')
    f = os.path.join(M, 'js', js); s = open(f, encoding='utf8').read(); s2 = re.sub(r'/\*<%s>\*/.*?/\*</%s>\*/' % (tag, tag), lambda m: '/*<%s>*/' % tag + json.dumps(R, separators=(',', ':')) + '/*</%s>*/' % tag, s); assert '/*<%s>*/' % tag in s, 'plokk puudub: ' + tag
    if s2 != s: open(f, 'w', encoding='utf8').write(s2)
E = 'esemed-2'
atlas({'barrel': (E, (206, 75, 231, 358), 120), 'barrel1': (E, (194, 558, 250, 358), 130), 'tnt': (E, (801, 108, 331, 325), 140), 'tnt1': (E, (787, 581, 359, 335), 152),
       'fuel': (E, (1505, 74, 209, 359), 150), 'fuel1': (E, (1505, 561, 212, 354), 152), 'speaker': (E, (2108, 83, 286, 349), 190), 'speaker1': (E, (2107, 563, 285, 351), 190),
       'wire': (E, (49, 1182, 548, 201), 260), 'wire1': (E, (688, 1210, 552, 184), 262, 200), 'fence': (E, (1354, 1061, 512, 321), 330), 'fenceL': (E, (1988, 1081, 160, 302), 103), 'fenceR': (E, (2370, 1061, 142, 325), 92)},
      'esemed.webp', 'sling-engine.js', 'ESE', 720)
T, V = 'teler-2', 'lava-2'
atlas({'rusud': ('teler-1', (117, 608, 1129, 297), 1100), 'kuppel': (T, (1267, 581, 561, 327), 400), 'torn': (T, (1947, 548, 477, 364), 380), 'puru': (T, (1645, 113, 527, 359), 527, 900), 'post': (T, (335, 988, 332, 392), 332),
       'tuli': (T, (1406, 1036, 307, 345), 250), 'silt': (T, (1940, 1032, 308, 337), 300), 'pink': (V, (102, 650, 518, 259), 420), 'arbuus': (V, (167, 115, 389, 353), 200), 'arbuus1': (V, (785, 116, 390, 352), 200),
       'tuutu': (V, (1481, 86, 233, 409), 120), 'purk': (V, (2101, 88, 225, 407), 125), 'luik': (V, (759, 573, 440, 409), 250), 'puu': (V, (1448, 567, 297, 422), 170), 'pult': (V, (2058, 567, 309, 423), 300),
       'pistik': (V, (189, 1086, 352, 260), 130), 'muts': (V, (1948, 1131, 531, 170), 500)}, 'finaal.webp', 'sling-finale.js', 'KULISS', 1104)
