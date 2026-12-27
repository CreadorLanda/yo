"""What each kandengue has on their head, and the colours that they are sewn in."""
import numpy as np
from cloth import TAU, smooth
from doll import scalp
from yarn import rope, spread

BASE = {'thread': '#f3e6cf', 'mouth': '#7d2430', 'cheek': '#c9604e', 'sole': '#f4ead8', 'hair': '#17110f'}
BONE, INK = '#f4ead8', '#1d1a22'
# How large a print is on the cloth, in metres.
TILE = 0.34
LOOKS = [
    {**BASE, 'cut': 'puffs', 'skin': '#7a4a2e', 'shirt': '#ffb90f', 'shorts': '#5b3df5', 'trim': BONE, 'shoe': '#e4572e', 'print': {'shirt': ('suns', '#ffb90f', '#e4572e', '#5b3df5', BONE)}},
    {**BASE, 'cut': 'afro', 'skin': '#5a3524', 'shirt': '#17a398', 'shorts': BONE, 'trim': '#ffb90f', 'shoe': '#2b2d42'},
    {**BASE, 'cut': 'braids', 'skin': '#8a5636', 'shirt': '#e84a5f', 'shorts': '#2a6fdb', 'trim': BONE, 'shoe': '#ffb90f', 'bead': '#ffb90f', 'print': {'shorts': ('waves', '#2a6fdb', BONE, '#ffb90f', '#17306b')}},
    {**BASE, 'cut': 'knots', 'skin': '#4a2c20', 'shirt': '#c8322b', 'shorts': '#1d1a22', 'trim': INK, 'shoe': BONE, 'print': {'shirt': ('teeth', '#c8322b', INK, BONE, '#ffb90f')}},
    {**BASE, 'cut': 'wrap', 'skin': '#6b4128', 'shirt': '#5b3df5', 'shorts': '#ffb90f', 'trim': BONE, 'shoe': '#17a398', 'print': {'wrap': ('waves', '#e4572e', '#ffb90f', '#5b3df5', BONE)}},
    {**BASE, 'cut': 'cap', 'skin': '#94603a', 'shirt': BONE, 'shorts': '#1f7a4d', 'trim': '#1f7a4d', 'shoe': '#c8322b', 'cap': '#1f7a4d', 'print': {'shirt': ('teeth', BONE, '#1f7a4d', '#c8322b', INK)}},
    {**BASE, 'cut': 'crest', 'skin': '#5a3524', 'shirt': '#2b2d42', 'shorts': '#e84a5f', 'trim': '#17a398', 'shoe': '#17a398', 'print': {'shorts': ('suns', '#e84a5f', '#ffb90f', '#2b2d42', BONE)}},
    {**BASE, 'cut': 'high', 'skin': '#4a2c20', 'shirt': '#8fc93a', 'shorts': '#2b2d42', 'trim': BONE, 'shoe': '#5b3df5'},
]


def square(w, h0, h, cv, r=0.16):
    """The line of a pocket: down one side, along the bottom and up the other."""
    a = np.linspace(-0.44, 0.44, 30)
    out = [(-0.46 * w, cv + h * k) for k in np.linspace(0.46, -0.34, 16)]
    out += [(k * w, cv - 0.44 * h) for k in a]
    return out + [(0.46 * w, cv + h * k) for k in np.linspace(-0.34, 0.46, 16)]


def cap(head, low=lambda a: 8.0, out=0.012, many=34, r=0.0165, mat='hair', top=lambda a: 86):
    """Yarn laid close on the head, from its top down to the line of the hair."""
    for k in range(many):
        a = 360 * (k + 0.5) / many
        b = np.linspace(top(((a + 180) % 360) - 180), low(((a + 180) % 360) - 180), 12)
        p, _ = scalp(head, a, b, out * 0.5)
        yield 'cap', *rope(p, r * 1.75, twist=9, sides=8, step=0.02, taper=(0.35, 0.9, 1.15, 1.25, 1.2), flat=1.0)[:2], mat


def line_of_hair(a):
    """Higher over the face, and down to the neck behind."""
    a = abs(a)
    return 46 - 40 * np.clip((a - 38) / 40, 0, 1) - 22 * np.clip((a - 95) / 50, 0, 1)


def ball(at, r, n=70, seed=1, squash=(1, 1, 1), loop=0.30, thick=0.105):
    """A pompom: loops of yarn that stand out of a ball on all sides."""
    sq = np.array(squash)
    d = spread(400)
    from scipy.spatial import ConvexHull
    h = ConvexHull(d)
    yield 'core', at + d * r * 0.86 * sq, h.simplices.tolist(), 'hair'
    g = np.random.default_rng(seed)
    for q in spread(n, seed):
        s = np.cross(q, g.normal(size=3))
        s /= np.linalg.norm(s)
        t = np.linspace(-0.25, np.pi + 0.25, 8)
        k = r * loop * g.uniform(0.85, 1.15)
        p = at + (q[None] * (r * 0.80 + k * 0.78 * np.sin(t)[:, None]) + s[None] * k * 0.62 * np.cos(t)[:, None]) * sq
        yield 'loop', *rope(p, r * thick, twist=26, sides=7, step=0.016)[:2], 'hair'


def shell(head, low, out, mat, folds=None, uv=1.0, nu=72, nv=26, inside=0.006):
    """A cloth over the head, from its top down to `low(a)`, and turned in at its edge."""
    a = np.linspace(-180, 180, nu + 1)
    k = np.linspace(0, 1, nv)
    A, K = np.meshgrid(a, k)
    edge = np.array([low(x) for x in a])
    b = 90 - (90 - edge)[None] * K
    h = out * (0.55 + 0.45 * np.sin(np.pi * np.clip(K * 1.12, 0, 1)) ** 0.5) + (folds(A, b) if folds else 0)
    p, n = scalp(head, A, b, 0)
    q = p + n * h[..., None]
    q = np.concatenate([q, (p[-1] + n[-1] * inside)[None]])
    t = np.concatenate([K * 1.6, np.full((1, nu + 1), 1.62)])
    f = [(i * (nu + 1) + j, i * (nu + 1) + j + 1, (i + 1) * (nu + 1) + j + 1, (i + 1) * (nu + 1) + j) for i in range(nv) for j in range(nu)]
    return q.reshape(-1, 3), f, mat, np.stack([np.tile(np.linspace(0, 6, nu + 1), nv + 1), t.ravel() * uv], -1)


def leaf(at, way, up, long, wide, thick, mat):
    """A corner of the cloth that stands out of the knot."""
    way, up = way / np.linalg.norm(way), up / np.linalg.norm(up)
    side = np.cross(way, up)
    t, s = np.meshgrid(np.linspace(0, 1, 16), np.linspace(0, 1, 20, endpoint=False))
    t, s = t.T, s.T * TAU
    w = wide * (np.sin(np.pi * np.clip(t, 0, 1) ** 0.75) ** 0.7 * (1 - 0.3 * t) + 0.10 * (1 - t))
    c = at + way * (t * long)[..., None] + up * (0.35 * long * t ** 2)[..., None]
    p = c + side * (w * np.cos(s))[..., None] + up * ((thick * np.sqrt(np.clip(1 - t, 0.02, 1)) + 0.006) * np.sin(s) + 0.16 * w * np.cos(s) ** 2)[..., None]
    f = [(i * 20 + j, i * 20 + (j + 1) % 20, (i + 1) * 20 + (j + 1) % 20, (i + 1) * 20 + j) for i in range(15) for j in range(20)]
    return p.reshape(-1, 3), f + [tuple(range(300, 320))], mat, np.stack([(s / TAU).ravel(), t.ravel() * 0.8], -1)


def make(cut, head):
    if cut == 'afro':
        c = np.array([0, 1.225, -0.055])
        yield from ball(c, 0.395, 190, 3, (1.0, 0.80, 0.90), 0.23, 0.085)
        return
    if cut == 'high':
        for name, v, f, mat in ball(np.array([0, 1.36, -0.045]), 0.30, 170, 9, (0.98, 1.0, 0.94), 0.22, 0.092):
            v = np.array(v)
            # Cut flat above, and as wide there as below.
            y = v[:, 1] - 1.36
            k = 1 + 0.22 * smooth(-0.1, 0.16, y)
            v[:, 0] *= k
            v[:, 2] = -0.045 + (v[:, 2] + 0.045) * k
            v[:, 1] = 1.36 + np.where(y > 0.13, 0.13 + (y - 0.13) * 0.22, y)
            yield name, v, f, mat
        yield from cap(head, lambda a: line_of_hair(a) + 3, many=40, r=0.012)
        return
    if cut == 'wrap':
        low = lambda a: 37 - 20 * smooth(20, 110, abs(a)) - 12 * smooth(120, 170, abs(a))
        folds = lambda A, b: 0.010 * np.sin(np.radians(A) * 2 + b * 0.16) * np.sin(b * 0.33 + np.radians(A)) + 0.030 * np.exp(-((b - np.vectorize(low)(A) - 9) / 9) ** 2)
        yield 'wrap', *shell(head, low, 0.085, 'wrap', folds)
        p, n = scalp(head, 0, 50, 0.100)
        from scipy.spatial import ConvexHull
        d = spread(300)
        yield 'knot', p + d * np.array([0.062, 0.052, 0.046]) * (1 + 0.07 * np.sin(d[:, :1] * 14)), ConvexHull(d).simplices.tolist(), 'wrap', d[:, :2]
        for s, y in ((-1, 0.75), (1, 0.95)):
            yield 'leaf', *leaf(p, np.array([s * 1.0, y, 0.10]), np.array([-s * 0.75, 0.9, 0.25]), 0.24, 0.088, 0.018, 'wrap')
        return
    if cut == 'cap':
        low = lambda a: 33 - 14 * smooth(40, 120, abs(a))
        yield from cap(head, lambda a: min(line_of_hair(a), low(a)) - (0 if abs(a) > 50 else 8), top=lambda a: low(a) + 9)
        # Six pieces that meet at the top.
        folds = lambda A, b: -0.006 * np.exp(-((((A + 30) % 60) - 30) / 3.2) ** 2) * smooth(90, 80, b)
        yield 'cap', *shell(head, low, 0.056, 'cap', folds)
        t, r = np.meshgrid(np.linspace(-1, 1, 33), np.linspace(0, 1, 12))
        a = t * 58
        p, n = scalp(head, a, np.vectorize(low)(a) + 1.5, 0.022)
        far = 0.19 * np.sqrt(np.clip(1 - np.abs(t) ** 2.6, 0, 1))
        q = p + np.stack([np.zeros_like(t), -0.20 * r * r * 0.35 - 0.035 * r + 0.0 * t, np.ones_like(t) * r], -1) * np.stack([far * 0, np.ones_like(t) * (far / 0.19), far], -1)
        top, under = q + [0, 0.007, 0], q - [0, 0.007, 0]
        v = np.concatenate([top.reshape(-1, 3), under.reshape(-1, 3)])
        g = lambda i, j, k: k * 396 + i * 33 + j
        f = [(g(i, j, 0), g(i, j + 1, 0), g(i + 1, j + 1, 0), g(i + 1, j, 0)) for i in range(11) for j in range(32)]
        f += [(g(i, j, 1), g(i + 1, j, 1), g(i + 1, j + 1, 1), g(i, j + 1, 1)) for i in range(11) for j in range(32)]
        f += [(g(11, j, 0), g(11, j + 1, 0), g(11, j + 1, 1), g(11, j, 1)) for j in range(32)]
        yield 'visor', v, f, 'shoe', None
        p, _ = scalp(head, 0, 90, 0.050)
        from scipy.spatial import ConvexHull
        d = spread(100)
        yield 'button', p + d * np.array([0.026, 0.016, 0.026]), ConvexHull(d).simplices.tolist(), 'shoe'
    if cut == 'crest':
        for k, (b, r) in enumerate([(52, 0.086), (76, 0.105), (102, 0.112), (128, 0.105), (152, 0.088)]):
            p, _ = scalp(head, 0 if b <= 90 else 180, b if b <= 90 else 180 - b, r * 0.62)
            yield from ball(p, r, 40, 20 + k, (0.85, 1, 1), 0.34, 0.135)
    else:
        yield from cap(head, line_of_hair)
    if cut == 'puffs':
        for s in (-1, 1):
            p, n = scalp(head, s * 82, 47, 0.10)
            yield from ball(p, 0.150, 74, 5 + s)
            q, _ = scalp(head, s * 82, 47, 0.012)
            t = np.linspace(0, TAU, 20)
            e1 = np.cross(n, [0, 0, 1.0]); e1 /= np.linalg.norm(e1); e2 = np.cross(n, e1)
            yield 'tie', *rope(q + n * 0.018 + (np.cos(t)[:, None] * e1 + np.sin(t)[:, None] * e2) * 0.066, 0.019, twist=14)[:2], 'shorts'
    if cut == 'knots':
        for a, b in [(0, 62), (62, 44), (-62, 44), (120, 34), (-120, 34), (180, 26), (180, 72)]:
            p, n = scalp(head, a, b, 0.004)
            e1 = np.cross(n, [0.3, 0, 1.0]); e1 /= np.linalg.norm(e1); e2 = np.cross(n, e1)
            t = np.linspace(0, 1, 60)
            r = 0.062 * (1 - t) ** 0.62 + 0.004
            w = t * TAU * 3.1
            q = p + n * (t * 0.105 + 0.012)[:, None] + (np.cos(w)[:, None] * e1 + np.sin(w)[:, None] * e2) * r[:, None]
            yield 'knot', *rope(q, 0.0225, twist=12, taper=(1, 1, 0.8))[:2], 'hair'
    if cut == 'braids':
        for a in (52, 84, 116, 148, 180, -148, -116, -84, -52):
            p, n = scalp(head, a, 6, 0.028)
            out = np.array([n[0], 0, n[2]])
            q = [p + np.array([0, 0.05, 0]) - out * 0.01, p + out * 0.022, p + out * 0.045 + [0, -0.08, 0], p + out * 0.038 + [0, -0.18, 0], p + out * 0.028 + [0, -0.265, 0]]
            yield 'braid', *rope(q, 0.031, twist=11, deep=0.42, taper=(1, 1, 0.95, 0.8))[:2], 'hair'
            from scipy.spatial import ConvexHull
            d = spread(120)
            f = ConvexHull(d).simplices.tolist()
            for k, y in enumerate((-0.262, -0.312)):
                yield 'bead', p + out * 0.027 + [0, y, 0] + d * np.array([0.030, 0.026, 0.030]), f, ('bead', 'shorts')[k]
