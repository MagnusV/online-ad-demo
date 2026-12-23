# suur terve teler finaali jaoks: src/teler.png esimene teler -> img/tv-suur.webp
import cv2, numpy as np, os
D = os.path.dirname(os.path.abspath(__file__)); im = cv2.imread(os.path.join(D, 'src', 'teler.png'))[127:832, 56:664]
h, w = im.shape[:2]; m = np.zeros((h + 2, w + 2), np.uint8)
for p in ((2, 2), (w - 3, 2), (2, h - 3), (w - 3, h - 3), (w // 2 + 8, 40)): cv2.floodFill(im.copy(), m, p, 0, (9,) * 3, (9,) * 3, 4 | cv2.FLOODFILL_MASK_ONLY | cv2.FLOODFILL_FIXED_RANGE | (255 << 8))
a = 255 - m[1:-1, 1:-1]; a = cv2.erode(a, np.ones((3, 3), np.uint8)); a = cv2.GaussianBlur(a, (3, 3), 0)
o = np.dstack([im, a]); p = os.path.join(D, '..', '..', 'img', 'tv-suur.webp'); cv2.imwrite(p, o, [cv2.IMWRITE_WEBP_QUALITY, 88]); print(o.shape, os.path.getsize(p) // 1024, 'kB')
