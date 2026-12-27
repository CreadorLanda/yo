"""The prints of the cloth. Drawn for this game: triangles, points and lines, as on the cloths of the south of Angola, and no cloth in
particular. Each one goes on to all sides."""
import numpy as np
from PIL import Image, ImageDraw

N = 512
BIG = N * 3


def _new(c):
    im = Image.new('RGB', (BIG, BIG), c)
    return im, ImageDraw.Draw(im)


def _done(im):
    return im.resize((N, N), Image.LANCZOS)


def teeth(a, b, c, d):
    """Rows of triangles, point to point, with a line of squares between them."""
    im, g = _new(a)
    n, h = 6, BIG / 3
    w = BIG / n
    for r in range(3):
        y = r * h
        for k in range(n):
            x = k * w
            g.polygon([(x + w * 0.06, y + h * 0.30), (x + w * 0.94, y + h * 0.30), (x + w / 2, y + h * 0.04)], fill=b)
            g.polygon([(x + w * 0.06, y + h * 0.34), (x + w * 0.94, y + h * 0.34), (x + w / 2, y + h * 0.60)], fill=c)
            for s in (0.25, 0.75):
                q, cx, cy = w * 0.12, x + w * s, y + h * 0.81
                g.polygon([(cx - q, cy), (cx, cy - q), (cx + q, cy), (cx, cy + q)], fill=d)
        for f in (0.675, 0.945):
            g.line([(0, y + h * f), (BIG, y + h * f)], fill=b, width=int(h * 0.022))
    return _done(im)


def suns(a, b, c, d):
    """Large rounds with rays, set as bricks."""
    im, g = _new(a)
    w = BIG / 3
    for r in range(-1, 4):
        for k in range(-1, 4):
            x, y = (k + 0.5 + (r % 2) * 0.5) * w, (r + 0.5) * w * 1.0
            if r in (3,) :
                continue
            for i in range(14):
                t = i / 14 * 2 * np.pi
                e = 0.10
                g.polygon([(x + np.cos(t - e) * w * 0.27, y + np.sin(t - e) * w * 0.27), (x + np.cos(t) * w * 0.41, y + np.sin(t) * w * 0.41), (x + np.cos(t + e) * w * 0.27, y + np.sin(t + e) * w * 0.27)], fill=b)
            for q, col in ((0.24, c), (0.155, a), (0.095, d)):
                g.ellipse([x - w * q, y - w * q, x + w * q, y + w * q], fill=col)
    return _done(im)


def waves(a, b, c, d):
    """Lines that go up and down, with drops between them."""
    im, g = _new(a)
    h = BIG / 4
    x = np.linspace(-0.05, 1.05, 200) * BIG
    for r in range(-1, 5):
        y = lambda o, x=x: (r + o) * h + np.sin(x / BIG * 2 * np.pi * 4) * h * 0.20
        g.line(list(zip(x, y(0.2))), fill=(b, c)[r % 2], width=int(h * 0.20), joint='curve')
        g.line(list(zip(x, y(0.40))), fill=d, width=int(h * 0.045), joint='curve')
        for k in range(8):
            px = (k + 0.5) / 8 * BIG
            py = (r + 0.70) * h + np.sin(px / BIG * 2 * np.pi * 4) * h * 0.2
            q = h * 0.075
            g.ellipse([px - q, py - q, px + q, py + q], fill=(c, b)[r % 2])
    return _done(im)


PRINTS = {'teeth': teeth, 'suns': suns, 'waves': waves}
