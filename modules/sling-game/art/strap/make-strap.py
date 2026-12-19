# Ragulka rihma tekstuur: kootud nailonlint (relvarihm) Ukraina lipu värvides, kulumine, põletusjäljed, narmad.
# python3 make-strap.py <väljundkaust>  ->  strap-tex.webp (lint harust taskuni), pouch-tex.webp (tasku)
import sys, os, numpy as np
from PIL import Image, ImageFilter
OUT = sys.argv[1] if len(sys.argv) > 1 else '.'
rng = np.random.default_rng(7)
def smooth_noise(h, w, scale, seed):
    r = np.random.default_rng(seed); small = r.random((max(2, h // scale + 2), max(2, w // scale + 2))).astype(np.float32)
    im = Image.fromarray((small * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
    return np.asarray(im).astype(np.float32) / 255
def make(W, H, BAND, seed, wear_end, burns, fray_amt):
    pad = (H - BAND) // 2
    y = np.arange(H)[:, None].repeat(W, 1).astype(np.float32); x = np.arange(W)[None, :].repeat(H, 0).astype(np.float32)
    inb = (y >= pad) & (y < H - pad)
    top = y < H / 2
    col = np.zeros((H, W, 3), np.float32)
    col[top] = (0, 87, 183); col[~top] = (255, 213, 0)
    # toimne kude (twill): diagonaalsed ribid + põikniidid
    rib = 0.5 + 0.5 * np.sin(2 * np.pi * (x * 0.9 + y) / 5.0)
    weft = 0.5 + 0.5 * np.sin(2 * np.pi * x / 2.6)
    shade = 0.72 + 0.22 * rib + 0.08 * weft
    fib = 1 + (rng.random((H, W)).astype(np.float32) - 0.5) * 0.10
    col *= (shade * fib)[..., None]
    # keskel triipude piir: õmblus
    mid = np.abs(y - H / 2) < 0.8; col[mid] *= 0.75
    # servaääris: tumedam kahekordne kude ja õmblusjoon
    edge = inb & ((y - pad < 2.2) | (H - pad - 1 - y < 2.2)); col[edge] *= 0.62
    st = inb & ((np.abs(y - (pad + 4)) < 0.6) | (np.abs(y - (H - pad - 5)) < 0.6)) & ((x.astype(int) % 6) < 3); col[st] = col[st] * 0.55 + 255 * 0.2
    # kulumine: madalsageduslik müra, tugevam taskupoolses otsas -> pleekinud, heledam ja hallim
    n = smooth_noise(H, W, 14, seed); n2 = smooth_noise(H, W, 5, seed + 1)
    grad = np.clip((x / W - (1 - wear_end)) / wear_end, 0, 1) ** 1.3
    wear = np.clip((n * 0.6 + n2 * 0.4) * 0.35 + grad * 0.55 - 0.1, 0, 0.75)
    grey = col.mean(-1, keepdims=True)
    col = col * (1 - wear[..., None]) + (grey * 0.55 + 165 * 0.45) * wear[..., None]
    # kulunud ebemed: heledad täpid
    fuzz = (rng.random((H, W)) < 0.012 + 0.03 * grad) & inb; col[fuzz] = col[fuzz] * 0.5 + 200 * 0.5
    alpha = inb.astype(np.float32)
    # põletusjäljed: sulanud tume tuum, pruun halo, vahel väike auk
    for (bx, by, br) in burns:
        d = np.sqrt(((x - bx) / br) ** 2 + ((y - by) / (br * 0.7)) ** 2) + (smooth_noise(H, W, 3, int(bx)) - 0.5) * 0.5
        core = np.clip(1.15 - d * 1.3, 0, 1); halo = np.clip(1.6 - d, 0, 1) * 0.65
        col = col * (1 - halo[..., None]) + np.array([92, 55, 25], np.float32) * halo[..., None]
        col = col * (1 - core[..., None]) + np.array([24, 16, 12], np.float32) * core[..., None]
        gl = (d < 0.55) & (rng.random((H, W)) < 0.25); col[gl] = col[gl] * 0.6 + 120 * 0.4   # sulanud läige
        alpha[d < 0.22] = 0
    # narmad: lahtised kiud servadest välja, tihedamad kulunud kohas
    for i in range(int(W * fray_amt)):
        fx = rng.integers(0, W); prob = 0.25 + 0.75 * (fx / W) ** 1.5
        if rng.random() > prob: continue
        up = rng.random() < 0.5; L = rng.integers(2, pad + 1)
        y0 = pad if up else H - pad - 1; dxs = rng.normal(0, 0.6)
        c = np.array((0, 87, 183) if up else (255, 213, 0), np.float32) * 0.8 + 30
        for k in range(L):
            yy = y0 - k - 1 if up else y0 + k + 1; xx = int(round(fx + dxs * k))
            if 0 <= yy < H and 0 <= xx < W: col[yy, xx] = c; alpha[yy, xx] = max(alpha[yy, xx], 0.85 - k / (L + 1) * 0.5)
    # sakiline serv kulunud otsas
    jag = (rng.random(W) < 0.15 * (np.arange(W) / W) ** 2)
    for xx in np.where(jag)[0]:
        alpha[pad, xx] = 0; alpha[H - pad - 1, xx] = 0
    rgba = np.dstack([np.clip(col, 0, 255), alpha * 255]).astype(np.uint8)
    return Image.fromarray(rgba, 'RGBA')
os.makedirs(OUT, exist_ok=True)
s = make(512, 48, 36, 11, 0.45, [(300, 30, 9), (420, 16, 6)], 0.35)
s.save(os.path.join(OUT, 'strap-tex.webp'), quality=90, method=6)
p = make(256, 56, 44, 21, 0.9, [(150, 36, 8)], 0.6)
p.save(os.path.join(OUT, 'pouch-tex.webp'), quality=90, method=6)
# eelvaade
pv = Image.new('RGBA', (512, 120), (120, 160, 200, 255)); pv.alpha_composite(s, (0, 4)); pv.alpha_composite(p, (0, 60))
pv.resize((1024, 240), Image.NEAREST).save(os.path.join(OUT, 'preview.png'))
print('ok', os.path.getsize(os.path.join(OUT, 'strap-tex.webp')), os.path.getsize(os.path.join(OUT, 'pouch-tex.webp')))
