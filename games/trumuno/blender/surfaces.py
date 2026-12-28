"""What the street and the earth are made of: surfaces scanned by Poly Haven (CC0, https://polyhaven.com), made small.

    python surfaces.py TEX OUT        brings them into TEX the first time

The paint is the theme's, so a surface only says how much lighter or darker each place is than the paint, and where it shows
what it is by itself: rust, brick, wood. `stuff-c.webp` has that, one layer under the other, and `stuff-n.webp` the relief
and, in blue, how much of its own colour there is. A leaf has its shape there."""
import json
import os
import sys
import urllib.request
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter

TEX, OUT = sys.argv[1:3]
N = 512
PEAK = 3.0
AGENT = {'User-Agent': 'texture-fetch/1.0'}


def bring(name, what):
    p = f'{TEX}/{name}-{what}.jpg'
    if not os.path.exists(p):
        get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=AGENT), timeout=60).read()
        f = json.loads(get(f'https://api.polyhaven.com/files/{name}'))
        with open(p, 'wb') as o:
            o.write(get(f[{'c': 'Diffuse', 'n': 'nor_gl', 'ao': 'AO'}[what]]['1k']['jpg']['url']))
    return Image.open(p).convert('RGB')


lin = lambda im, n=N: (np.asarray(im.resize((n, n), Image.LANCZOS), float) / 255) ** 2.2
up = lambda im, n=N: np.asarray(im.resize((n, n), Image.LANCZOS), float) / 127.5 - 1
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
wrap = lambda a, s: gaussian_filter(a, s, mode='wrap')
own, layers = [], []


def layer(c, n, mask, mean=None, flat=0.0):
    """`flat`: how much of the large stains is taken away, so that it does not repeat before the eyes."""
    m = c.reshape(-1, 3).mean(0) if mean is None else mean
    r = c / m
    if flat:
        low = np.stack([wrap(r[..., i], 60) for i in range(3)], -1)
        r = r / (1 - flat + flat * low)
    own.append([round(float(q), 4) for q in m])
    e = np.sqrt(np.clip(r / PEAK, 0, 1))
    layers.append((e, n[..., :2] * 0.5 + 0.5, np.clip(mask, 0, 1)))


# Plaster: grey of itself, so that the paint is the theme's.
c = lin(bring('red_plaster_weathered', 'c'))
g = c.mean(-1, keepdims=True)
layer(np.repeat(g, 3, -1) * 0.75 + c / c.mean((0, 1)) * g.mean() * 0.25, up(bring('red_plaster_weathered', 'n')), np.zeros((N, N)), flat=0.5)
# Zinc: dull, with streaks down the sheet, and rust that eats it in patches.
z = lin(bring('corrugated_iron_03', 'c')).mean(-1)
z = np.repeat(gaussian_filter(z, (0.6, 9), mode='wrap')[..., None], 3, -1)
b = lin(bring('worn_concrete_floor', 'c'))
patch = smooth(0.46, 0.62, wrap(b[..., 0] / b[..., 0].max(), 1.2))
rust = lin(bring('rusty_painted_metal', 'c'))
spots = lin(bring('red_dirt_mud_01', 'c')).mean(-1)
rust_c = np.array([0.20, 0.075, 0.030]) * (0.55 + 0.9 * (spots / spots.mean())[..., None] * 0.5)
m = patch * 0.85
layer(np.where(m[..., None] > 0.5, rust_c, z / z.mean() * rust_c.mean((0, 1))), up(bring('worn_concrete_floor', 'n')) * 0.7, m, mean=rust_c.mean((0, 1)))
# Wood keeps half of its own colour under any paint.
c = lin(bring('weathered_planks', 'c'))
layer(c, up(bring('weathered_planks', 'n')), np.full((N, N), 0.35), flat=0.3)
c = lin(bring('concrete_block_wall', 'c'))
layer(np.repeat(c.mean(-1, keepdims=True), 3, -1), up(bring('concrete_block_wall', 'n')), np.zeros((N, N)), flat=0.5)
c = lin(bring('bark_willow', 'c'))
layer(np.repeat(c.mean(-1, keepdims=True), 3, -1) ** 0.8, up(bring('bark_willow', 'n')), np.zeros((N, N)), flat=0.6)
# Where the plaster fell the brick is seen.
c = lin(bring('damaged_plaster', 'c'))
red = c[..., 0] / np.maximum(c.mean(-1), 1e-3)
hole = smooth(1.30, 1.55, wrap(red, 1.6))
layer(c, up(bring('damaged_plaster', 'n')), hole)

# Leaves of the imbondeiro: hands of five fingers, drawn here.
rnd = np.random.default_rng(5)
big = 2048
col, shape, rel = Image.new('L', (big, big), 90), Image.new('L', (big, big), 0), Image.new('RGB', (big, big), (128, 128, 255))
dc, ds, dn = ImageDraw.Draw(col), ImageDraw.Draw(shape), ImageDraw.Draw(rel)
stem = lambda a, b, w: (dc.line([a, b], fill=60, width=w), ds.line([a, b], fill=255, width=w))
for i in range(30):
    a, d = rnd.uniform(0, 6.283), rnd.uniform(0, 0.34) * big
    x, y = big / 2 + np.cos(a) * d, big / 2 + np.sin(a) * d
    stem((big / 2, big / 2), (x, y), 9)
for i in np.argsort(rnd.random(64)):
    a, d = rnd.uniform(0, 6.283), 0.37 * rnd.random() ** 0.6 * big
    x, y = big / 2 + np.cos(a) * d, big / 2 + np.sin(a) * d
    turn, shade, size = rnd.uniform(0, 6.283), rnd.uniform(95, 205), rnd.uniform(0.09, 0.15) * big
    for k in range(5):
        q = turn + (k - 2) * 0.62
        l = size * (1 - 0.13 * abs(k - 2))
        ux, uy = np.cos(q), np.sin(q)
        side = [], []
        for t in np.linspace(0, 1, 14):
            w = 0.19 * l * np.sin(np.pi * t ** 0.75) ** 0.9
            side[0].append((x + ux * l * t - uy * w, y + uy * l * t + ux * w))
            side[1].append((x + ux * l * t + uy * w, y + uy * l * t - ux * w))
        mid = [(x + ux * l * t, y + uy * l * t) for t in np.linspace(0, 1, 14)]
        for s, more in ((0, 1.10), (1, 0.86)):
            poly = side[s] + mid[::-1]
            v = int(np.clip(shade * more * rnd.uniform(0.94, 1.06), 0, 255))
            dc.polygon(poly, fill=v)
            ds.polygon(poly, fill=255)
            f = 60 * (1 if s == 0 else -1)
            dn.polygon(poly, fill=(int(128 - uy * f), int(128 - ux * f), 255))
        dc.line(mid, fill=int(min(255, shade * 1.3)), width=5)
c = np.repeat(np.asarray(col.resize((N, N), Image.LANCZOS), float)[..., None], 3, -1) / 255
layer(c ** 1.3, np.asarray(rel.resize((N, N), Image.LANCZOS), float) / 127.5 - 1, np.asarray(shape.resize((N, N), Image.LANCZOS), float) / 255)

C = np.concatenate([q[0] for q in layers])
R = np.concatenate([np.concatenate([q[1], q[2][..., None]], -1) for q in layers])
img = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
img(C).save(f'{OUT}/stuff-c.webp', quality=82, method=6)
img(R).save(f'{OUT}/stuff-n.webp', quality=84, method=6)

# The earth: fine and beaten where they play, with gravel where they do not. In the first three what it adds to the colour of the
# theme, and how much of it is gravel; then the relief of one and of the other.
a, b = lin(bring('dirt_floor', 'c'), 1024), lin(bring('red_dirt_mud_01', 'c'), 1024)
flat = lambda q: np.sqrt(np.clip((q / np.maximum(wrap(q, 90), 1e-4)) / PEAK, 0, 1))
E = np.stack([flat(a.mean(-1)), flat(b.mean(-1)), flat(wrap(b.mean(-1), 6))], -1)
img(E).save(f'{OUT}/earth-c.webp', quality=80, method=6)
na, nb = up(bring('dirt_floor', 'n'), 1024), up(bring('red_dirt_mud_01', 'n'), 1024)
img(np.stack([na[..., 0], na[..., 1], nb[..., 0]], -1) * 0.5 + 0.5).save(f'{OUT}/earth-n.webp', quality=80, method=6)
json.dump(dict(own=own, peak=PEAK), open(f'{OUT}/stuff.json', 'w'))
img(C).resize((N // 2, N // 2 * len(layers))).save(f'{TEX}/look-c.png')
for f in ('stuff-c', 'stuff-n', 'earth-c', 'earth-n'):
    print(f, os.path.getsize(f'{OUT}/{f}.webp') // 1024, 'KB')
