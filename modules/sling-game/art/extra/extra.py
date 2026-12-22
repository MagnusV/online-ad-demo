# Lisakaadrid olemasolevatele rigidele: terve pea korraga (rõõm võidul, Putin viimasena, Kirill ilma peakatteta, lendav peakate).
# Kõik pildid on Magnus Vulpi lehtedelt (src/), siin ainult lõigatakse, joondatakse rigi lahtrisse ja lisatakse atlase alla.
# Käivita: python3 extra.py  (korduvalt ohutu: atlas taastatakse orig/ koopiast, vanad lisakaadrid eemaldatakse)
import cv2, os, re, json, shutil
import numpy as np
from scipy import ndimage as nd
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); MOD = os.path.join(HERE, '../..'); J = os.path.join(MOD, 'js/sling-rig.js')
PRE = ('cheer_', 'last_', 'bald_', 'mitre', 'up_cheer', 'st_cheer')

def block(T, k): return json.loads(re.search(r'/\*<%s>\*/(.*?)/\*</%s>\*/' % (k, k), T, re.S)[1])
def put_block(T, k, d): js = json.dumps(d, separators=(',', ':'), default=float); return re.sub(r'(/\*<%s>\*/).*?(/\*</%s>\*/)' % (k, k), lambda m: m[1] + js + m[2], T, flags=re.S)

def atlas(d):
    p = os.path.join(MOD, 'img', d['sheet']); o = os.path.join(HERE, 'orig', d['sheet'])
    if not os.path.exists(o): os.makedirs(os.path.dirname(o), exist_ok=True); shutil.copy(p, o)
    return np.array(Image.open(o).convert('RGBA'))

def ref(d, A, names):   # rigi pilt lahtris (RGBA), joondamise sihtmärk
    C = np.zeros((d['h'], d['w'], 4), np.float32)
    for n in names:
        q = d['s'].get(n)
        if not q: continue
        x, y, w, h = [int(v) for v in q[:4]]; dx, dy = int(round(q[4])), int(round(q[5])); s = A[y:y + h, x:x + w].astype(np.float32) / 255
        x0, y0, x1, y1 = max(dx, 0), max(dy, 0), min(dx + w, d['w']), min(dy + h, d['h']); s = s[y0 - dy:y1 - dy, x0 - dx:x1 - dx]; a = s[..., 3:]
        C[y0:y1, x0:x1, :3] = s[..., :3] * a + C[y0:y1, x0:x1, :3] * (1 - a); C[y0:y1, x0:x1, 3:] = a + C[y0:y1, x0:x1, 3:] * (1 - a)
    return C

def objects(path, n, small=400):   # lehelt n kujutist vasakult paremale: värv ilma taustata ja sujuv alfa
    im = cv2.imread(path).astype(np.float32); bg = np.median(np.concatenate([im[:40].reshape(-1, 3), im[-40:].reshape(-1, 3)]), 0)
    d = np.sqrt(((im - bg) ** 2).sum(-1)); m = d > 22; l, k = nd.label(m); sz = nd.sum(m, l, range(1, k + 1)); keep = np.isin(l, 1 + np.flatnonzero(sz >= small))
    keep = nd.binary_fill_holes(nd.binary_closing(keep, iterations=2)); l, k = nd.label(keep); sz = nd.sum(keep, l, range(1, k + 1)); big = sorted(np.flatnonzero(sz > 20000), key=lambda i: nd.find_objects(l)[i][1].start)
    assert len(big) == n, (path, len(big)); runs = [(i + 1,) for i in big]
    a = np.clip((d - 10) / 26, 0, 1); a = np.where(nd.binary_erosion(keep, iterations=2), 1, np.where(keep, a, 0)).astype(np.float32)
    a = cv2.GaussianBlur(a, (0, 0), 0.6) * nd.binary_dilation(keep, iterations=1)
    col = np.where(a[..., None] > 0.05, (im - (1 - a[..., None]) * bg) / np.maximum(a[..., None], 0.05), im); col = np.clip(col, 0, 255)
    out = []
    for (li,) in runs:
        sel = nd.binary_dilation(l == li, iterations=2); ys, xs = np.nonzero(l == li); y0, y1, c0, c1 = ys.min(), ys.max(), xs.min(), xs.max()
        out.append(dict(x0=c0, x1=c1, y0=y0, y1=y1, rgb=col[..., ::-1], a=a * sel, bg=bg[::-1]))
    return out

GR = lambda rgb, a, bg=228: cv2.cvtColor(np.clip(rgb * a[..., None] + bg * (1 - a[..., None]), 0, 255).astype(np.uint8), cv2.COLOR_RGB2GRAY)
def place(o, M, W, H):   # lahtri koordinaadist lehe koordinaati M; tagastab RGBA lahtris
    f = cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP
    rgb = cv2.warpAffine(o['rgb'], np.float32(M), (W, H), flags=f, borderMode=cv2.BORDER_REPLICATE); a = cv2.warpAffine(o['a'], np.float32(M), (W, H), flags=f)
    return rgb, np.clip(a, 0, 1)
def ecc(o, M, R, mask):
    W, H = R.shape[1], R.shape[0]; T = GR(R[..., :3] * 255, R[..., 3]); E = np.eye(2, 3, dtype=np.float32)
    for mode in (cv2.MOTION_AFFINE,):
        rgb, a = place(o, M, W, H); I = GR(rgb, a)
        cc, E = cv2.findTransformECC(T, I, np.eye(2, 3, dtype=np.float32), mode, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 400, 1e-6), mask.astype(np.uint8), 5)
        M = (np.vstack([M, [0, 0, 1]]) @ np.vstack([E, [0, 0, 1]]))[:2]
    return cc, M
def sim(s, cx, cy, ox, oy):   # lahtri punkt (cx, cy) -> lehe punkt (ox, oy), mõõt s lehe px lahtri px kohta
    return np.float32([[s, 0, ox - s * cx], [0, s, oy - s * cy]])

def trim(rgb, a, pad=2):
    ys, xs = np.nonzero(a > 0.01); y0, y1, x0, x1 = max(ys.min() - pad, 0), ys.max() + pad + 1, max(xs.min() - pad, 0), xs.max() + pad + 1
    return np.dstack([rgb[y0:y1, x0:x1], a[y0:y1, x0:x1] * 255]).clip(0, 255).astype(np.uint8), x0, y0

def run():
    T = open(J, encoding='utf8').read(); S = lambda n: os.path.join(HERE, 'src', n); report = {}
    jobs = {}
    def head(rig, sheet, n, names, idx=None, mask=None, refs=('base', 'hair', 'helm', 'straw', 'rope', 'eye_idle', 'brow_idle_0', 'brow_idle_1', 'mouth_idle', 'flap'), init=None):
        jobs.setdefault(rig, []).append(('head', sheet, n, names, idx, mask, refs, init))
    # Putin viimase ellujäänuna: kahvatu kõrvalpilk, higine irve, nukker, nutab, mures, karjub
    head('foe-5', 'putin_viimane.jpg', 6, ['last_%d' % i for i in range(6)])
    # Kirill: paljas pea (ootel, kokku pigistatud) ja peakate (terve, räsitud)
    head('foe-6', 'kirill_viimane.jpg', 4, ['bald_idle', 'bald_ko'], idx=[0, 1], mask='face', refs=('base',), init='bald')
    head('foe-6', 'kirill_viimane.jpg', 4, ['mitre', 'mitre_hurt'], idx=[2, 3], mask='top', refs=('hair',), init='mitre')
    for rig, sh in (('basic', 'nafo_cheer.jpg'), ('heavy', 'traktor_cheer.jpg'), ('bomb', 'bomb_cheer.jpg')): head(rig, sh, 6, ['cheer_%d' % i for i in range(6)])
    jobs['split'] = [('seed', 'seeme_cheer.jpg', 6, ['up_cheer%d' % i for i in range(6)])]
    jobs['boost'] = [('bird', 'flamingo_cheer.jpg', 6, ['st_cheer%d' % i for i in range(6)])]
    for rig, L in jobs.items():
        d = block(T, rig); A = atlas(d); d['s'] = {k: v for k, v in d['s'].items() if not k.startswith(PRE)}; new = {}
        for job in L:
            kind, sheet, n = job[:3]; O = objects(S(sheet), n)
            if kind == 'head':
                _, _, _, names, idx, mask, refs, init = job; R = ref(d, A, refs); W, H = d['w'], d['h']; al = R[..., 3] > 0.5
                ys, xs = np.nonzero(al); rx0, rx1, ry0, ry1 = xs.min(), xs.max(), ys.min(), ys.max()
                for nm, i in zip(names, idx or range(n)):
                    o = O[i]; ow, oh = o['x1'] - o['x0'], o['y1'] - o['y0']
                    if init == 'bald': s = 0.616 * oh / 225; M = sim(s, 222, 520, (o['x0'] + o['x1']) / 2, o['y1'])
                    elif init == 'mitre': s = ow / (rx1 - rx0); M = sim(s, (rx0 + rx1) / 2, ry0, (o['x0'] + o['x1']) / 2, o['y0'])
                    else: s = max(ow / (rx1 - rx0), oh / (ry1 - ry0)); M = sim(s, (rx0 + rx1) / 2, ry1, (o['x0'] + o['x1']) / 2, o['y1'])
                    mk = nd.binary_erosion(al, iterations=6)
                    if mask == 'face': yy, xx = np.mgrid[:H, :W]; mk = mk & (yy > 255) & (xx > 125) & (xx < 335)
                    if mask == 'top': yy = np.mgrid[:H, :W][0]; mk = mk & (yy < 300)
                    try: cc, M = ecc(o, M, R, mk)
                    except cv2.error: cc = -1
                    rgb, a = place(o, M, W, H); new[nm] = trim(rgb, a); report[rig + ':' + nm] = round(float(cc), 3)
            elif kind == 'seed':
                q = d['s']['up_idle']; s = (O[0]['x1'] - O[0]['x0']) / q[2]
                for nm, o in zip(job[3], O):
                    w, h = int(round((o['x1'] - o['x0']) / s)) + 6, int(round((o['y1'] - o['y0']) / s)) + 6; M = sim(s, w / 2, h / 2, (o['x0'] + o['x1']) / 2, (o['y0'] + o['y1']) / 2)
                    rgb, a = place(o, M, w, h); new[nm] = (np.dstack([rgb, a * 255]).clip(0, 255).astype(np.uint8), w / 2, h / 2)
            else:   # flamingo: sama mõõt kui seisval, jalg ankruks; ühine maajoon, nii et hüpe jääb õhku
                q = d['s']['st_bored']; s = (O[2]['y1'] - O[2]['y0']) / q[3]; base = float(np.median([o['y1'] for o in O]))
                for nm, o in zip(job[3], O):
                    a0 = o['a'] > 0.5; ys, xs = np.nonzero(a0); low = ys > o['y1'] - 14
                    fx = xs[low].mean() if o['y1'] > base - 12 else xs.mean()
                    w, h = int(round((o['x1'] - o['x0']) / s)) + 8, int(round((base - o['y0']) / s)) + 8
                    ax, ay = (fx - o['x0']) / s + 4, (base - o['y0']) / s + 4 - 2
                    M = sim(s, 4, 4, o['x0'], o['y0']); rgb, a = place(o, M, w, h); new[nm] = (np.dstack([rgb, a * 255]).clip(0, 255).astype(np.uint8), ax, ay)
        # atlase alla uued read
        AW = A.shape[1]; x = y = sh = 0; pos = {}
        for nm in sorted(new, key=lambda k: -new[k][0].shape[0]):
            im = new[nm][0]; h, w = im.shape[:2]
            if x + w + 4 > AW: x = 0; y += sh + 4; sh = 0
            pos[nm] = (x, y); x += w + 4; sh = max(sh, h)
        y0 = A.shape[0] + 4; out = np.zeros((y0 + y + sh, AW, 4), np.uint8); out[:A.shape[0]] = A
        for nm, (px, py) in pos.items():
            im, ox, oy = new[nm]; out[y0 + py:y0 + py + im.shape[0], px:px + im.shape[1]] = im; d['s'][nm] = [px, y0 + py, im.shape[1], im.shape[0], float(ox), float(oy)]
        if rig == 'basic': d['noShadow'] = 1
        Image.fromarray(out).save(os.path.join(MOD, 'img', d['sheet']), quality=90, alpha_quality=92, method=6)
        T = put_block(T, rig, d)
    open(J, 'w', encoding='utf8').write(T); print(report)

if __name__ == '__main__': run()
