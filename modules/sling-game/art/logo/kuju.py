# Logo tükkide pinnakuju läike jaoks: img/logo-kuju.webp. Kolm halli paani kõrvuti (normaal x, normaal y, läige), sama paigutus kui img/logo-osad.webp, pool suurust.
# Kuppel ja torn on pöördkehad, tähtedel ja numbril on kaldserv ning kergelt kumer pind omas kaldes, viisnurkadel tahud, ragulkad on ümarad, müür saab reljeefi maalist.
import cv2, numpy as np, os, re, json
from scipy.ndimage import gaussian_filter1d as g1, gaussian_filter as g2
D = os.path.dirname(os.path.abspath(__file__)); M = os.path.join(D, '..', '..')
A = cv2.imread(os.path.join(M, 'img', 'logo-osad.webp'), cv2.IMREAD_UNCHANGED).astype(np.float32); R = json.loads(re.search(r'/\*<LOGO>\*/(.*?)/\*</LOGO>\*/', open(os.path.join(M, 'js', 'sling-shell.js'), encoding='utf8').read())[1])
N = np.zeros(A.shape[:2] + (3,), np.float32)
dt = lambda m: cv2.distanceTransform(m.astype(np.uint8), cv2.DIST_L2, 5)
def grad(h, s=1.2): h = g2(h, s); return np.gradient(h, axis=1), np.gradient(h, axis=0)
def unit(x, y): q = np.sqrt(x * x + y * y) + 1e-6; return x / q, y / q
def bump(c, m, k): l = c[..., :3].mean(-1) / 255; w = g2(m.astype(np.float32), 5) + 1e-3; l = np.where(m, l, g2(l * m, 5) / w); l = g2(l, .8) - g2(l, 6); return tuple(-np.clip(q * k, -.5, .5) * m for q in grad(l, .6))
def bevel(m, w, k):   # kaldserv kujundi sees: servas kõige järsem, w piksliga siledaks
    d = dt(m); x, y = unit(*grad(d, 1.6)); t = np.clip(1 - d / w, 0, 1) * m; t = t * t * (3 - 2 * t); return -x * t * k, -y * t * k
def lathe(m, k=1.0, s=3):   # pöördkeha: iga rea raadius ja selle muutus annavad normaali
    ys = np.nonzero(m.any(1))[0]; h, w = m.shape; xs = np.arange(w); cx = np.zeros(h); r = np.ones(h)
    for y in ys: q = np.nonzero(m[y])[0]; cx[y] = (q[0] + q[-1]) / 2; r[y] = (q[-1] - q[0]) / 2 + 1
    c = np.median(cx[ys]); r[:ys[0]] = r[ys[0]]; r[ys[-1]:] = r[ys[-1]]; rs = g1(r, s); u = np.clip((xs[None] - c) / rs[:, None], -1, 1); dy = np.clip(np.gradient(rs), -1.6, 1.6)[:, None]; z = np.sqrt(1 - u * u); q = np.sqrt(1 + dy * dy + 0 * z); return u / q * k * m, np.broadcast_to(-dy, u.shape) / q * k * m
def star(m, k=.62):   # kümme tahku: iga tahk vaatab oma välisserva poole
    y, x = np.nonzero(m); cx, cy = x.mean(), y.mean(); tip = y.min(); cy = tip + (y.max() - tip) / 1.809; r1 = cy - tip; r2 = r1 * .5; Y, X = np.mgrid[:m.shape[0], :m.shape[1]]; a = np.arctan2(X - cx, -(Y - cy)) % (2 * np.pi); i = np.floor(a / (np.pi / 5)).astype(int) % 10; nx = np.zeros(10); ny = np.zeros(10)
    for j in range(10): a0, a1 = j * np.pi / 5, (j + 1) * np.pi / 5; q0, q1 = (r1, r2) if j % 2 == 0 else (r2, r1); p0 = np.array([np.sin(a0) * q0, -np.cos(a0) * q0]); p1 = np.array([np.sin(a1) * q1, -np.cos(a1) * q1]); e = p1 - p0; v = np.array([-e[1], e[0]]); v = v if v @ (p0 + p1) > 0 else -v; v /= np.hypot(*v); nx[j], ny[j] = v * k
    return nx[i] * m, ny[i] * m
for n, (sx, sy, w, h, px, py) in R['p'].items():
    c = A[sy:sy + h, sx:sx + w]; al = c[..., 3] > 128; hsv = cv2.cvtColor(c[..., :3].astype(np.uint8), cv2.COLOR_BGR2HSV); br = (c[..., :3].max(-1) > 145) & al; nx = np.zeros((h, w), np.float32); ny = nx.copy(); gl = nx.copy(); Y, X = np.mgrid[:h, :w].astype(np.float32)
    if n[0] in 'ak' or n == 'two':
        q, L, st, ce = cv2.connectedComponentsWithStats(cv2.morphologyEx(br.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))); f = np.zeros((h, w), bool); sm = f.copy()
        for i in range(1, q):
            if st[i, 4] > 250: gold = c[..., 1][L == i].mean() > 150 and n[0] == 'k'; (sm if gold else f)[L == i] = 1
        # tume kontuur on ümar randiga ääris ümber tähe
        o = al & ~f & ~sm; di, do = dt(~(f | sm)), dt(al); x, y = unit(*grad(di, 1.5)); t = np.clip(di / (di + do + .1), 0, 1) * 2 - 1; nx += x * t * .75 * o; ny += y * t * .75 * o; gl += .3 * o * np.clip(do / 3, 0, 1)
        fx, fy = bevel(f, 11 if n == 'two' else 9, .85); num = int(n[1]) if n != 'two' else 1; ys, xs = np.nonzero(f); u, v = (X - xs.mean()) / (np.ptp(xs) / 2 + 1), (Y - ys.mean()) / (np.ptp(ys) / 2 + 1); an = num * 2.4 + (1 if n[0] == 'a' else 0)
        bx, by = bump(c, f, 2.2); flat = np.clip(dt(f) / 9, 0, 1); nx += fx + f * flat * (.26 * u + .10 * np.cos(an)) + bx * flat; ny += fy + f * flat * (.20 * v + .12 * np.sin(an)) + by * flat; gl += f * 1.
        if sm.any(): sm = cv2.morphologyEx(sm.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5))) > 0; a, b = star(sm); nx = np.where(sm, a, nx); ny = np.where(sm, b, ny); gl = np.where(sm, 1, gl)
    elif n == 'd':
        rw = al.sum(1); rows = np.nonzero(rw > 0)[0]; neck = rows[0] + int(np.argmin(np.where(np.arange(len(rows)) < 30, 999, rw[rows])[:90])); top = al.copy(); top[neck - 4:] = 0; dome = al.copy(); dome[:neck - 4] = 0; a, b = lathe(dome); s1, s2 = star(top & br | cv2.erode(top.astype(np.uint8), np.ones((5, 5))) > 0); s = (s1 != 0) | (s2 != 0); nx, ny = np.where(s, s1, a), np.where(s, s2, b); gl = np.where(s, 1, dome * (.25 + .75 * br)).astype(np.float32); print('kupli kael', neck)
    elif n == 't': a, b = lathe(al, .8, 14); e, f = bump(c, al, 3.2); nx, ny = a + e, b * .3 + f; gl = al * (.16 + .3 * (hsv[..., 1] < 110) * br)
    elif n in 'lr': d = dt(al); hh = np.sqrt(np.clip(d, 0, 26)) * 4.2; gx, gy = grad(hh, 2.2); e, f = bump(c, al, 1.6); nx, ny = np.clip(-gx * .85, -.95, .95) * al + e, np.clip(-gy * .85, -.95, .95) * al + f; gl = al * (.15 + .5 * np.clip(c[..., :3].max(-1) / 200, 0, 1))
    else: a, b = bevel(al, 7, .6); e, f = bump(c, al, 3.4); nx, ny = a + e, b + f; gl = al * (.13 + .3 * (hsv[..., 1] < 110) * br)
    N[sy:sy + h, sx:sx + w] = np.dstack([g2(np.asarray(nx, np.float32), .7), g2(np.asarray(ny, np.float32), .7), g2(np.asarray(gl, np.float32), .6)])
H2, W2 = round(A.shape[0] / 2), round(A.shape[1] / 2); q = cv2.resize(N, (W2, H2), interpolation=cv2.INTER_AREA); o = np.hstack([q[..., 0] * 127 + 128, q[..., 1] * 127 + 128, q[..., 2] * 255]).clip(0, 255).astype(np.uint8)
p = os.path.join(M, 'img', 'logo-kuju.webp'); cv2.imwrite(p, cv2.merge([o] * 3), [cv2.IMWRITE_WEBP_QUALITY, 86]); print(o.shape, os.path.getsize(p) // 1024, 'kB')
