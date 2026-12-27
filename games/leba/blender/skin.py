"""
What the road, the cliffs and the ground are covered with, and the sky: photographs by Poly Haven (CC0), brought to one light.

    python skin.py PH_DIR OUT_DIR
"""
import sys, os, math
sys.path.insert(0, __file__.rsplit('/', 1)[0])
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from noise import fbm, land as noise
from land import SUN

PH, OUT = sys.argv[1], sys.argv[2]
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def read(a, k, size, res='2k', fmt='jpg'):
    im = Image.open(f'{PH}/{a}-{k}-{res}.{fmt}')
    if im.mode.startswith('I'):
        im = Image.fromarray((np.asarray(im).astype(float) / 65535 * 255).astype('u1'))
    return np.asarray(im.convert('RGB').resize((size, size), Image.LANCZOS)).astype(float) / 255


def even(c, keep=0.45, s=0.16):
    """Large light and dark patches are what gives a repeating picture away."""
    n = c.shape[0]
    low = np.stack([gaussian_filter(c[..., k], n * s, mode='wrap') for k in range(3)], -1)
    return np.clip(c * (c.mean((0, 1)) / low) ** (1 - keep), 0, 1)


def write(name, c, n, rough, q=84):
    Image.fromarray((np.clip(c, 0, 1) * 255).round().astype('u1')).save(f'{OUT}/{name}-c.webp', quality=q, method=6)
    m = n.copy()
    m[..., 2] = np.clip(rough, 0, 1)
    Image.fromarray((m * 255).round().astype('u1')).save(f'{OUT}/{name}-n.webp', quality=88, method=6)
    print(name, c.mean((0, 1)).round(3), os.path.getsize(f'{OUT}/{name}-c.webp') // 1024, os.path.getsize(f'{OUT}/{name}-n.webp') // 1024)


def skin(name, a, size=1024, tone=(1, 1, 1), lift=1.0, keep=0.45):
    c = even(read(a, 'Diffuse', size), keep) * read(a, 'AO', size)[..., :1] ** 0.6 * np.array(tone) * lift
    write(name, c, read(a, 'nor_gl', size), read(a, 'Rough', size)[..., 0])


skin('rock', 'cliff_side', tone=(1.04, 1.02, 1.02), lift=1.12)
skin('earth', 'dry_ground_rocks', tone=(1.06, 0.98, 0.94), lift=1.10)
skin('sand', 'gravelly_sand', tone=(1.02, 0.97, 0.94), lift=1.05)
skin('bark', 'sakura_bark', tone=(1.10, 1.03, 1.0), lift=1.30)

# The road: the stones of one, the long cracks of another, the tyre marks seen from the air.
N = 1024
a, b = even(read('clean_asphalt', 'Diffuse', N), 0.2), even(read('asphalt_02', 'Diffuse', N), 0.7)
ga, gb = a.mean(-1), b.mean(-1)
detail = ga / ga.mean()
c = b * (0.72 + 0.28 * detail)[..., None] * np.array([1.04, 1.0, 0.965]) * 0.86
na, nb = read('clean_asphalt', 'nor_gl', N), read('asphalt_02', 'nor_gl', N)
n = np.clip((na - 0.5) * 0.55 + (nb - 0.5) * 1.0 + 0.5, 0, 1)
write('road', c, n, read('asphalt_02', 'Rough', N)[..., 0] * 0.95, 86)
far = read('aerial_asphalt_01', 'Diffuse', 512).mean(-1)
far = far / gaussian_filter(far, 60, mode='wrap')
Image.fromarray((np.clip(far * 0.5, 0, 1) * 255).astype('u1')).save(f'{OUT}/marks.webp', quality=82, method=6)

# ── the sky ──────────────────────────────────────────────────────────────────
import bpy

im = bpy.data.images.load(os.path.abspath(f'{PH}/evening_road_01_puresky-4k.hdr'))
W, H = im.size
a = np.empty(W * H * im.channels, 'f')
im.pixels.foreach_get(a)
a = a.reshape(H, W, -1)[::-1, :, :3].copy()
y, x = np.unravel_index(gaussian_filter(a[: H // 2].sum(-1), 6).argmax(), (H // 2, W))
el0 = 90 - 180 * (y + 0.5) / H
want = (math.atan2(SUN[0], -SUN[2]) / (2 * math.pi) + 0.5) * W
a = np.roll(a, int(round(want - x)), 1)
print('sun of the picture at', round(el0, 1), 'ours at', round(math.degrees(math.asin(SUN[1])), 1))
v, u = np.mgrid[0:H, 0:W].astype('f')
el, az = (0.5 - (v + 0.5) / H) * np.pi, ((u + 0.5) / W - 0.5) * 2 * np.pi
d = np.stack([np.cos(el) * np.sin(az), np.sin(el), -np.cos(el) * np.cos(az)], -1)
mu = (d * SUN).sum(-1)
a = a / a[: H // 2].mean() * 0.95
# later in the day than when it was taken: gold near the sun, and the blue a little deeper away from it
near = np.exp((mu - 1) * 1.9)[..., None]
a = a * (np.array([0.93, 0.93, 1.02]) * (1 - near) + np.array([1.26, 1.0, 0.70]) * near)
a = np.minimum(a, 11.5)

hor = np.stack([gaussian_filter(np.roll(a[int(H * 0.475) : int(H * 0.495)].mean(0), 0, 0)[:, k], 60, mode='wrap') for k in range(3)], -1)[None] * np.array([1.05, 0.97, 0.90])
hazy = np.exp(-np.maximum(0, d[..., 1]) / 0.035)[..., None]
a = a * (1 - hazy * 0.6) + hor * hazy * 0.6
ang = az[0]
for base, rise, freq, pale, seed in ((0.016, 0.034, 5, 0.86, 3), (0.010, 0.030, 8, 0.70, 5), (0.002, 0.026, 12, 0.52, 9), (-0.008, 0.022, 17, 0.36, 12)):
    p, q = np.cos(ang) * freq, np.sin(ang) * freq
    r = noise(p, q, 6.0, seed, 8, 0.52, True) * 0.6 + noise(p, q, 14.0, seed + 40, 3) * 0.6
    r = np.minimum(r, 0.52 + 0.05 * noise(p, q, 1.5, seed + 70, 4))  # tables, as those of Chela
    low = 0.35 + 0.65 * smooth(-0.6, 0.6, np.cos(ang))  # high behind, low where the desert is
    top = base * low + rise * r * low
    m = smooth(0.0007, -0.0007, d[..., 1] - np.sin(top)[None, :])[..., None]
    rock = np.array([0.24, 0.19, 0.20])
    a = a * (1 - m) + (hor * pale + rock * (1 - pale)) * m
under = smooth(-0.012, -0.10, d[..., 1])[..., None]
a = a * (1 - under) + np.array([0.42, 0.30, 0.215]) * (0.60 + 0.30 * (mu * 0.5 + 0.5))[..., None] * under
big = np.clip(a / 12, 0, 1) ** (1 / 2.2) * 255 + np.random.default_rng(1).uniform(-0.5, 0.5, a.shape)
big = Image.fromarray(np.clip(np.round(big), 0, 255).astype('u1'))
big.crop((0, 0, W, int(H * 0.54))).save(f'{OUT}/sky.webp', quality=88, method=6)
big.resize((512, 256), Image.LANCZOS).save(f'{OUT}/air.webp', quality=95, method=6)
x = a[: int(H * 0.54)] * 0.75
x = np.clip((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1) ** (1 / 2.2)
Image.fromarray((x * 255).astype('u1')).resize((1800, 486), Image.LANCZOS).save(f'{OUT}/../r1.png')
print('sky', os.path.getsize(f'{OUT}/sky.webp') // 1024)
