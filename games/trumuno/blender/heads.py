"""Seventeen faces, by some of the targets of MakeHuman, and nineteen ways to wear hair, with what goes on a head besides. Hair and hats
are made once, on one skull, and `fit` says how they go on each of the others: so any face can have any hair."""
import numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from body import Body, B

both = lambda n, k: {n.replace('*', s): k for s in 'lr'}
FACES = {
    # The one with the ball, first. The hair of each is what they have when nobody chose another one.
    'kiame': ('m', {'head/head-oval': 0.5, 'chin/chin-bones-incr': 0.4, 'nose/nose-scale-horiz-decr': 0.25}, 'top'),
    'zeca': ('m', {'head/head-round': 0.7, 'nose/nose-scale-horiz-incr': 0.5, **both('cheek/*-cheek-volume-incr', 0.5), 'mouth/mouth-scale-horiz-incr': 0.35}, 'curls'),
    'nayma': ('f', {'head/head-oval': 0.6, **both('eyes/*-eye-scale-incr', 0.35), 'nose/nose-scale-horiz-decr': 0.2}, 'puffs'),
    'edson': ('m', {'head/head-rectangular': 0.6, 'chin/chin-height-incr': 0.4, 'nose/nose-scale-vert-incr': 0.5}, 'locks'),
    'beto': ('m', {'head/head-square': 0.6, 'chin/chin-width-incr': 0.5, 'nose/nose-scale-horiz-incr': 0.35}, 'afro'),
    'luena': ('f', {'head/head-diamond': 0.5, **both('cheek/*-cheek-bones-incr', 0.6), 'mouth/mouth-scale-vert-incr': 0.3}, 'braids'),
    'nelo': ('m', {'head/head-invertedtriangular': 0.6, 'forehead/forehead-scale-vert-incr': 0.4}, 'rows'),
    'tito': ('m', {'head/head-triangular': 0.4, **both('cheek/*-cheek-volume-decr', 0.5), 'nose/nose-hump-incr': 0.4}, 'buzz'),
    'dito': ('m', {'head/head-round': 0.4, 'mouth/mouth-scale-horiz-decr': 0.3, 'nose/nose-scale-vert-decr': 0.4, **both('eyes/*-eye-scale-incr', 0.25)}, 'curls'),
    'manel': ('m', {'head/head-fat-incr': 0.25, 'head/head-square': 0.4, 'chin/chin-prominent-incr': 0.4, 'nose/nose-scale-horiz-incr': 0.4}, 'bald'),
    # These came later, so that whoever plays finds somebody with the hair of their own character.
    'ngueve': ('f', {'head/head-round': 0.5, **both('cheek/*-cheek-volume-incr', 0.35), 'nose/nose-scale-horiz-incr': 0.25}, 'afro'),
    'zola': ('f', {'head/head-invertedtriangular': 0.4, 'nose/nose-scale-vert-incr': 0.25, **both('eyes/*-eye-scale-incr', 0.2)}, 'rows'),
    'mila': ('f', {'head/head-oval': 0.4, 'mouth/mouth-scale-horiz-incr': 0.3, **both('cheek/*-cheek-bones-incr', 0.3)}, 'puff'),
    'rosa': ('f', {'head/head-diamond': 0.3, 'chin/chin-bones-incr': 0.3, 'mouth/mouth-scale-vert-incr': 0.2}, 'buzz'),
    'bela': ('f', {'head/head-oval': 0.5, 'nose/nose-scale-horiz-decr': 0.35, **both('eyes/*-eye-scale-incr', 0.3)}, 'long'),
    'teta': ('f', {'head/head-round': 0.4, 'chin/chin-width-incr': 0.2, 'nose/nose-scale-horiz-incr': 0.2}, 'wrap'),
    'rui': ('m', {'head/head-oval': 0.4, 'nose/nose-scale-horiz-decr': 0.35, 'nose/nose-scale-vert-incr': 0.3, 'chin/chin-height-incr': 0.2}, 'short'),
}
# Hair that lies in strands, and does not curl.
SMOOTH = ('long', 'short', 'bob', 'tail')
# In the order in which people choose their hair in Zwo (sdk/world/src/look.ts), and after them the ones that are only of this game.
HAIRS = ['bald', 'buzz', 'top', 'afro', 'cloud', 'puffs', 'puff', 'braids', 'rows', 'beads', 'knots', 'twists', 'locks', 'wrap', 'long', 'bob', 'curls', 'short', 'tail', 'hawk']
MOODS = {
    'blink': {'eye-left-closure': 1, 'eye-right-closure': 1},
    'smile': {'mouth-corner-puller': 0.9, 'mouth-part-later': 0.35, 'eye-left-slit': 0.3, 'eye-right-slit': 0.3},
    'shout': {'mouth-open': 0.62, 'eyebrows-left-up': 0.5, 'eyebrows-right-up': 0.5, 'eye-left-opened-up': 0.4, 'eye-right-opened-up': 0.4},
    'sad': {'mouth-depression': 0.9, 'eyebrows-left-inner-up': 0.9, 'eyebrows-right-inner-up': 0.9, 'eye-left-slit': 0.3, 'eye-right-slit': 0.3},
}


def moods(b, points):
    """How far each point goes for each mood, all of it."""
    import mh
    o = []
    for m in MOODS.values():
        d = np.zeros_like(b.v)
        for n, k in m.items():
            i, t = mh.target(f'expression/units/african/{n}')
            np.add.at(d, i, t * k * 0.1 * b.k)
        o.append(d[points])
    return np.stack(o)


class Skull:
    """The head as a thing that hair grows on."""

    def __init__(self, b):
        self.b = b
        v = b.v
        q = b.weight('head') > 0.9
        # The left one: the other is on the far side of the middle.
        self.eye = np.abs(v[np.unique(b.g['helper-l-eye'][:, :, 0])].mean(0) * [1, 0, 0]) + v[np.unique(b.g['helper-l-eye'][:, :, 0])].mean(0) * [0, 1, 1]
        top = v[np.unique(b.f)][q[np.unique(b.f)]]
        self.top = top[:, 1].max()
        self.c = np.array([0, self.eye[1] + 0.028, (top[:, 2].max() + top[:, 2].min()) / 2 - 0.012])
        f = b.f[np.all(q[b.f], 1)]
        self.tree = BVHTree.FromPolygons([Vector(p) for p in v], [list(dict.fromkeys(x.tolist())) for x in f])
        # As one goes in from outside: the ears are in the way of the rest.
        self.ear = np.abs(top[:, 0]).max()
        self.whole = None

    def hit(self, d):
        """The skin in a direction from the middle of the skull, without the ears."""
        d = d / np.linalg.norm(d)
        c, o = self.c, None
        p = Vector(c + d * 0.4)
        r = self.tree.ray_cast(p, Vector(-d))
        # Below the nape there is no skull: what is hit there is the far side of the face, from within.
        o = 0.4 - r[3] if r[0] is not None else 0.09
        return min(o, self.free(d)) if o > 0.05 else self.free(d) * 0.94

    def skin(self, d):
        """As `hit`, and also where the neck begins, under the skull."""
        d = d / np.linalg.norm(d)
        if d[1] > -0.12 or d[2] > 0:
            return self.hit(d)
        if self.whole is None:
            v = self.b.v
            ok = np.abs(v[:, 0]) < 0.066 * self.b.k / 0.8815
            self.whole = BVHTree.FromPolygons([Vector(p) for p in v], [list(dict.fromkeys(x.tolist())) for x in self.b.f[np.all(ok[self.b.f], 1)]])
        r = self.whole.ray_cast(Vector(self.c + d * 0.16), Vector(-d))
        return min(self.hit(d), 0.16 - r[3]) if r[0] is not None else self.hit(d)

    def free(self, d):
        # An egg that is as wide as the head over the ears.
        a = np.array([0.0705, 0.112, 0.103 if d[2] < 0 else 0.112]) * self.b.k / 0.8815
        return 1 / np.sqrt(((d / a) ** 2).sum()) * 1.02

    def over(self, d):
        """Where a hat lies: as the head is, and a little rounder."""
        return 0.6 * self.hit(d) + 0.4 * self.free(d)

    def line(self, d):
        """How far inside the hair a direction is: 0 at its edge, in radians or so."""
        up = np.arcsin(d[1])
        return up - self.edge(np.arctan2(d[0], d[2]))

    def edge(self, a):
        # 0 in front, and pi behind.
        return np.interp(abs(a), [0, 0.55, 0.95, 1.18, 1.32, 1.62, 1.95, 2.3, 3.1416], [0.60, 0.56, 0.42, 0.02, -0.12, 0.10, -0.30, -0.52, -0.56])


def grid(nu, nv, low=-0.75):
    """Directions all round the head, from the crown down, and the faces between them."""
    a = np.linspace(0, 2 * np.pi, nu, endpoint=False)
    e = np.linspace(np.pi / 2 - 0.02, low, nv)
    d = np.stack([np.cos(e)[:, None] * np.sin(a), np.repeat(np.sin(e)[:, None], nu, 1), np.cos(e)[:, None] * np.cos(a)], -1).reshape(-1, 3)
    i = np.arange(nu * nv).reshape(nv, nu)
    q = np.stack([i[:-1], i[1:], np.roll(i, -1, 1)[1:], np.roll(i, -1, 1)[:-1]], -1).reshape(-1, 4)
    return d, np.concatenate([q, np.array([[i[0, k], i[0, (k + 1) % nu], i[0, (k + 2) % nu], i[0, (k + 2) % nu]] for k in []], int).reshape(-1, 4)])


def shell(s, how, nu=56, nv=26, soft=0.16, bow=0.6, down=None):
    """Hair as one mass: `how(d, r, inside)` says how far out from the middle it goes. Its rows go from the crown to the edge.
    `soft`: how far from its edge it has all its thickness. `down`: an edge of its own, that goes lower than the others: `how` is told
    how far it is from that one, and what it is over may be the neck."""
    a = np.linspace(0, 2 * np.pi, nu, endpoint=False)
    # Rounder than the edge itself, which has corners.
    edge = np.array([(down or s.edge)((x + np.pi) % (2 * np.pi) - np.pi) for x in a])
    for _ in range(2):
        edge = (np.roll(edge, 1) + 2 * edge + np.roll(edge, -1)) / 4
    t = np.linspace(0, 1, nv)[:, None] ** 0.85
    e = (np.pi / 2 - 0.02) * (1 - t) + (edge - 0.02) * t
    d = np.stack([np.cos(e) * np.sin(a), np.sin(e), np.cos(e) * np.cos(a)], -1).reshape(-1, 3)
    i = np.arange(nu * nv).reshape(nv, nu)
    q = np.stack([i[:-1], i[1:], np.roll(i, -1, 1)[1:], np.roll(i, -1, 1)[:-1]], -1).reshape(-1, 4)
    q = np.concatenate([q, [[0, k, k + 1, k + 1] for k in range(1, nu - 1)]])
    r = np.array([(s.skin if down else s.hit)(x) for x in d])
    w = np.array([np.arcsin(x[1]) - down(np.arctan2(x[0], x[2])) if down else s.line(x) for x in d])
    out = np.array([how(x, m, n) for x, m, n in zip(d, r, w)])
    k = np.clip(w / soft, 0, 1) ** bow
    return s.c + d * (r - 0.0035 + (out - r + 0.0035) * k)[:, None], q


def tube(path, r, n=6, taper=1.0, knots=0.0, each=0.02):
    """A rope along a path. `knots`: how much the braid swells and shrinks."""
    path = np.asarray(path)
    t = np.gradient(path, axis=0)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
    ref = np.where(np.abs(t[:, [1]]) > 0.9, [[1, 0, 0]], [[0, 1, 0]])
    a = np.cross(t, ref)
    a /= np.linalg.norm(a, axis=1, keepdims=True)
    b = np.cross(t, a)
    long = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
    m = len(path)
    rr = r * np.interp(np.linspace(0, 1, m), [0, 0.06, 0.9, 1], [0.6, 1, taper, taper * 0.5]) * (1 + knots * np.sin(long / each * 2 * np.pi))
    u = np.linspace(0, 2 * np.pi, n, endpoint=False)
    p = path[:, None] + (a[:, None] * np.cos(u)[:, None] + b[:, None] * np.sin(u)[:, None]) * rr[:, None, None]
    i = np.arange(m * n).reshape(m, n)
    q = np.stack([i[:-1], np.roll(i, -1, 1)[:-1], np.roll(i, -1, 1)[1:], i[1:]], -1).reshape(-1, 4)
    return p.reshape(-1, 3), np.concatenate([q, [[i[-1, 0], i[-1, k], i[-1, k + 1], i[-1, k + 1]] for k in range(1, n - 1)]])


def join(parts):
    v, f, at = [], [], 0
    for p, q in parts:
        v.append(p)
        f.append(q + at)
        at += len(p)
    return np.concatenate(v), np.concatenate(f)


def lump(d, k=1.0):
    """Curls, seen from a few steps."""
    x, y, z = d * 13
    return k * (np.sin(x * 1.7 + 1.3 * np.sin(z)) * np.sin(y * 1.9 + z) + 0.6 * np.sin(z * 2.6 + x) * np.sin(x * 2.3 - y))


def ball(c, r, d0, nu=26, nv=17, bump=0.004):
    d, q = grid(nu, nv, -np.pi / 2 + 0.02)
    p = d * (np.asarray(r) + bump * np.array([lump(x + d0) for x in d]))[:, None] if np.ndim(r) == 0 else d * r + d * (bump * np.array([lump(x + d0) for x in d]))[:, None]
    return p + c, q


def turn(points, c, x=0.0, y=0.0, z=0.0):
    """Points turned round a place, in degrees: first over x, then y, then z."""
    p = np.asarray(points, float) - c
    for a, (i, j) in ((x, (1, 2)), (y, (2, 0)), (z, (0, 1))):
        a = np.radians(a)
        u, v = p[:, i].copy(), p[:, j].copy()
        p[:, i], p[:, j] = u * np.cos(a) - v * np.sin(a), u * np.sin(a) + v * np.cos(a)
    return p + c


def unit(*d):
    d = np.asarray(d, float)
    return d / np.linalg.norm(d)


def on(s, d, out=0.0):
    """A place on the skin, or over it, in a direction from the middle of the skull."""
    d = unit(*d)
    return s.c + d * (s.hit(d) + out)


def sleek(s, k):
    """Hair drawn back, close to the head."""
    return shell(s, lambda d, r, w: r + 0.006 * k + 0.0010 * np.sin(np.arctan2(d[0], d[1] + 0.2) * 30), 64, 30)


def tie(s, k, n, r, thick, out=0.006):
    """A band round where the hair is gathered."""
    n = unit(*n)
    e = unit(*np.cross(n, [0, 0, 1]))
    g = np.cross(n, e)
    at = on(s, n, out * k)
    return tube([at + (e * np.cos(t) + g * np.sin(t)) * r * k for t in np.linspace(0, 2 * np.pi, 19)], thick * k, 6, 1.0)


def fall(s, k, long, front, wide=0.94, flare=0.0):
    """Straight hair that falls from the crown behind the ears, thick enough to be seen from both sides. Its front ends thin."""
    nu, nv = 60, 18
    rows = []
    for side in (1, -1):
        for t in np.linspace(0, 1, nv):
            lim = np.interp(t, [0, 0.35, 1], [front - 0.16, front, front + 0.16])
            for a in np.linspace(lim, 2 * np.pi - lim, nu):
                h = np.sin(a), np.cos(a)
                up = np.interp(t, [0, 0.45], [0.42, 0.0])
                top = s.hit(unit(h[0] * np.cos(up), np.sin(up), h[1] * np.cos(up))) * np.cos(up)
                # Nothing at its front edge, so that it is seen as hair and not as a board.
                near = min(a - lim, 2 * np.pi - lim - a)
                body = np.sqrt(np.clip(near / 0.30, 0, 1))
                far = np.interp(t, [0, 0.16, 0.4, 0.62, 1], [0.95, 1.0, 1.035, wide + 0.065, wide + flare]) * top
                far += (0.0135 * body if side > 0 else -0.002) * k * np.interp(t, [0, 0.10, 0.9, 1], [0.1, 1, 1, 0.45])
                if side > 0:
                    far += 0.0013 * np.sin(a * 38 + 2 * np.sin(t * 5)) * body
                y = np.interp(t, [0, 1], [0.066, -long]) * k + 0.007 * k * np.sin(a * 9) * t ** 3
                rows.append(s.c + [h[0] * far, y, h[1] * far])
    i = np.arange(nu * nv * 2).reshape(2, nv, nu)
    q = [np.stack([i[0][:-1, :-1], i[0][1:, :-1], i[0][1:, 1:], i[0][:-1, 1:]], -1).reshape(-1, 4), np.stack([i[1][:-1, :-1], i[1][:-1, 1:], i[1][1:, 1:], i[1][1:, :-1]], -1).reshape(-1, 4)]
    for x, y in ((i[0][-1], i[1][-1]), (i[0][:, 0], i[1][:, 0]), (i[0][:, -1], i[1][:, -1])):
        q.append(np.stack([x[:-1], y[:-1], y[1:], x[1:]], -1))
    return np.array(rows), np.concatenate(q)


def hair(s, style):
    """Pieces of hair, and what is of another material: beads, a band."""
    k = s.b.k / 0.8815
    more = []
    if style in ('buzz', 'bald'):
        return None, more
    if style == 'top':
        def high(d, r, w):
            # A block with round corners over the crown, and next to nothing at the sides.
            box = np.array([0.078, 0.146, 0.096]) * k
            o = (np.abs(d / box) ** 5).sum() ** (-1 / 5)
            return max(r + 0.004, o + 0.0022 * lump(d)) if d[1] > 0.05 else r + 0.004
        return shell(s, high, 60, 34), more
    if style == 'curls':
        return shell(s, lambda d, r, w: r + (0.013 + 0.012 * np.clip(d[1], 0, 1)) * k + 0.0034 * lump(d * 1.25), 64, 34), more
    if style in ('afro', 'cloud'):
        # Round, and a little further back than the head: it comes out of the hairline and does not hang over the forehead.
        R, c = {'afro': (0.127, np.array([0, 0.022, -0.020])), 'cloud': (0.152, np.array([0, 0.036, -0.030]))}[style]
        R, c = R * k, c * k
        def big(d, r, w):
            bq = d @ c
            return max(r + 0.008, bq + np.sqrt(max(0, bq * bq - c @ c + R * R)) + 0.0036 * lump(d) + 0.0016 * lump(d * 2.3))
        return shell(s, big, 72, 40, 0.30, 0.5), more
    if style == 'hawk':
        def crest(d, r, w):
            # A ridge from the forehead to the nape, and close at its sides.
            x = d[0] * r / (0.034 * k)
            back = np.interp(np.arctan2(d[2], d[1]), [-2.2, -1.2, 0, 0.9], [0.020, 0.044, 0.056, 0.036])
            return r + 0.004 + back * k * np.exp(-x ** 4) + 0.0030 * lump(d * 1.5) * np.exp(-x ** 2)
        return shell(s, crest, 84, 44), more
    if style == 'puffs':
        puffs = [sleek(s, k)]
        for x in (-1, 1):
            n = unit(x * 0.60, 0.72, -0.34)
            puffs.append(ball(on(s, n, 0.044 * k), 0.050 * k, x, 26, 17, 0.0035))
            more.append(('band', *tie(s, k, n, 0.026, 0.0075)))
        return join(puffs), more
    if style == 'puff':
        # All of it drawn up, and one round puff high at the back.
        n = (0, 0.84, -0.54)
        more.append(('band', *tie(s, k, n, 0.029, 0.008)))
        return join([sleek(s, k), ball(on(s, n, 0.048 * k), np.array([0.058, 0.054, 0.058]) * k, 3)]), more
    if style == 'knots':
        # Small coils in rows, with the scalp between them.
        knots = [shell(s, lambda d, r, w: r + 0.0025, 44, 22)]
        for up, n, off in ((1.42, 1, 0), (0.98, 5, 0.3), (0.50, 8, 0.0), (0.02, 6, 0.0)):
            for i in range(n):
                a = (i + off) / n * 2 * np.pi if up > 0.1 else np.pi + (i - 2.5) * 0.42
                d = unit(np.sin(a) * np.cos(up), np.sin(up), np.cos(a) * np.cos(up))
                if s.line(d) < 0.12:
                    d = unit(np.sin(a) * np.cos(up + 0.24), np.sin(up + 0.24), np.cos(a) * np.cos(up + 0.24))
                e = unit(*np.cross(d, [0.3, 0.2, 0.9]))
                g = np.cross(d, e)
                # A rope that winds in as it goes up.
                path = [on(s, d, (0.004 + 0.019 * t) * k) + (e * np.cos(t * 17) + g * np.sin(t * 17)) * 0.0118 * (1 - 0.86 * t) * k for t in np.linspace(0, 1, 22)]
                knots.append(tube(path, 0.0072 * k, 5, 0.75))
        return join(knots), more
    if style == 'short':
        # Parted at the left, and over to the other side. The parting ends at the crown. At the sides and behind it is cut shorter and
        # shorter: before the ear it comes down as far as the middle of it, and it ends on the nape, next to the skin.
        low = lambda a: np.interp(abs(a), [0, 0.55, 0.95, 1.14, 1.24, 1.40, 1.52, 1.74, 1.92, 2.15, 2.5, np.pi], [0.60, 0.56, 0.40, 0.10, -0.26, -0.30, 0.06, 0.10, -0.42, -0.66, -0.76, -0.78])
        def over(d, r, w):
            part = np.arctan2(d[0], max(d[1], 1e-3)) - 0.42
            up, a = np.arcsin(d[1]), abs(np.arctan2(d[0], d[2]))
            groove = np.exp(-(part / 0.10) ** 2) * np.clip((d[2] + 0.12) / 0.35, 0, 1)
            sweep = 0.005 * np.clip(-part, 0, 1) * np.clip(d[2] + 0.3, 0, 1)
            # Long on top, from the forehead to the crown, and next to nothing by the ears and the nape.
            top = np.clip((up - np.interp(a, [0, 0.9, 1.5, np.pi], [0.15, 0.30, 0.42, 0.22])) / 0.62, 0, 1)
            top = top * top * (3 - 2 * top)
            return r + (0.0026 + 0.0160 * top * (1 - 0.75 * groove) + sweep * top) * k + 0.0008 * np.sin(d[2] * 60 + 3 * d[0]) * top
        return shell(s, over, 96, 44, 0.10, 0.8, low), more
    if style in ('long', 'bob'):
        def flat(d, r, w):
            part = np.arctan2(d[0], max(d[1], 1e-3))
            return r + (0.010 + 0.005 * (1 - np.exp(-(part / 0.08) ** 2) * np.clip(d[2] * 3 + 1, 0, 1))) * k + 0.0007 * np.sin(np.arctan2(d[0], d[2]) * 40)
        got = [shell(s, flat, 72, 34), fall(s, k, 0.152, 1.30) if style == 'long' else fall(s, k, 0.098, 1.16, 0.99, 0.05)]
        if style == 'bob':
            # A straight fringe, down to over the brows.
            nu, rows = 26, []
            for side in (1, -1):
                for t in np.linspace(0, 1, 8):
                    for a in np.linspace(-1.02, 1.02, nu):
                        e = np.interp(t, [0, 1], [0.86, 0.17 + 0.05 * abs(a)])
                        d = unit(np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e))
                        r = s.hit(d) + (np.interp(t, [0, 0.4, 0.9, 1], [0.010, 0.016, 0.0125, 0.008]) if side > 0 else 0.003) * k + 0.0008 * np.sin(a * 46) * (side > 0)
                        rows.append(s.c + d * r)
            i = np.arange(nu * 16).reshape(2, 8, nu)
            q = [np.stack([i[0][:-1, :-1], i[0][1:, :-1], i[0][1:, 1:], i[0][:-1, 1:]], -1).reshape(-1, 4), np.stack([i[1][:-1, :-1], i[1][:-1, 1:], i[1][1:, 1:], i[1][1:, :-1]], -1).reshape(-1, 4)]
            for x, y in ((i[0][-1], i[1][-1]), (i[0][:, 0], i[1][:, 0]), (i[0][:, -1], i[1][:, -1])):
                q.append(np.stack([x[:-1], y[:-1], y[1:], x[1:]], -1))
            got.append((np.array(rows), np.concatenate(q)))
        return join(got), more
    if style == 'tail':
        n = unit(0, 0.62, -0.78)
        a = on(s, n, 0.004 * k)
        way = [a, a + np.array([0, 0.012, -0.030]) * k, a + np.array([0, -0.004, -0.056]) * k, a + np.array([0, -0.045, -0.066]) * k, a + np.array([0, -0.095, -0.062]) * k, a + np.array([0, -0.150, -0.050]) * k]
        t = np.linspace(0, len(way) - 1, 24)
        path = np.stack([np.interp(t, range(len(way)), [w[i] for w in way]) for i in range(3)], 1)
        for _ in range(4):
            path[1:-1] = (path[:-2] + 2 * path[1:-1] + path[2:]) / 4
        p, q = tube(path, 1.0, 16)
        mid = np.repeat(path, 16, 0)
        thick = np.interp(np.arange(24), [0, 3, 9, 17, 23], [0.014, 0.024, 0.028, 0.022, 0.004]) * k
        u = np.tile(np.arange(16), 24) / 16 * 2 * np.pi
        p = mid + (p - mid) / np.maximum(np.linalg.norm(p - mid, axis=1, keepdims=True), 1e-9) * (np.repeat(thick, 16) * (1 + 0.05 * np.sin(u * 8)))[:, None]
        more.append(('band', *tie(s, k, n, 0.016, 0.008, 0.009)))
        return join([sleek(s, k), (p, q)]), more
    if style == 'wrap':
        # A cloth wound round the head, with its knot over the forehead. Each turn lies over the one before.
        def wound(d, r, w):
            up, a = np.arcsin(d[1]), np.arctan2(d[0], d[2])
            f = (up * 2.6 + 0.55 * np.sin(a + 0.6) + 0.12 * np.sin(3 * a)) % 1
            return r + (0.015 + 0.022 * np.clip(d[1], 0, 1) + 0.006 * f ** 0.6 * np.clip((1 - f) / 0.16, 0, 1) * np.clip((1.42 - up) / 0.25, 0, 1)) * k
        cloth = [shell(s, wound, 72, 56)]
        # The knot, and what is left of the cloth tucked in at both its sides.
        n = unit(0.16, 0.80, 0.60)
        at = on(s, n, 0.036 * k)
        for x, (big, far) in ((0, ((0.021, 0.019, 0.017), 0)), (1, ((0.028, 0.017, 0.013), 0.026)), (-1, ((0.028, 0.017, 0.013), 0.026))):
            p, q = ball(np.zeros(3), 1.0, 0, 26, 16, 0)
            # Folds that all come out of the knot.
            r = 1 + 0.09 * np.sin(np.arctan2(p[:, 2], p[:, 1]) * 5 + x)[:, None] * (1 - p[:, :1] ** 2)
            p = p * r * np.array(big) * k
            cloth.append((turn(p, 0, 0, x * 26, -x * 18 + 8) + at + np.array([x * far, -0.004 * abs(x), -0.006 * abs(x)]) * k, q))
        more.append(('band', *join(cloth)))
        return None, more
    if style == 'rows':
        # From the hairline over the head to the nape, side by side from one ear to the other, and all of them hang a little.
        ropes = [shell(s, lambda d, r, w: r + 0.0028, 56, 26)]
        for u in np.linspace(-1, 1, 15):
            a = u * 1.12
            first = [np.sin(a) * np.cos(s.edge(a) + 0.05), np.sin(s.edge(a) + 0.05), np.cos(a) * np.cos(s.edge(a) + 0.05)]
            over = unit(np.sin(u * 1.18), np.cos(u * 1.18), -0.10)
            z = np.pi - u * 0.86
            e = s.edge(z if z <= np.pi else z - 2 * np.pi) + 0.03
            last = [np.sin(z) * np.cos(e), np.sin(e), np.cos(z) * np.cos(e)]
            path = []
            for t in np.linspace(0, 1, 26):
                d = unit(*((1 - t) ** 2 * np.array(first) + 2.1 * t * (1 - t) * over + t ** 2 * np.array(last)))
                up = np.arcsin(d[1])
                low = s.edge(np.arctan2(d[0], d[2])) + 0.03
                if up < low:
                    a = np.arctan2(d[0], d[2])
                    d = np.array([np.sin(a) * np.cos(low), np.sin(low), np.cos(a) * np.cos(low)])
                path.append(on(s, d, 0.0052 * k))
            for i in range(3):
                path[1:-1] = [(a + 2 * m + c) / 4 for a, m, c in zip(path, path[1:], path[2:])]
            end = path[-1]
            path += [end + np.array([-end[0] * 0.02 * i, -0.0125 * i, -0.0012 * i]) * k for i in range(1, 7)]
            ropes.append(tube(path, 0.0088 * k, 6, 0.72, 0.13, 0.016))
        return join(ropes), more
    # Ropes: each comes out of its own place, follows the head down on its own side, over the ones below it, and then hangs.
    long, thick, n, each = {'braids': (0.330, 0.0076, 66, 0.021), 'beads': (0.215, 0.0084, 56, 0.021), 'locks': (0.245, 0.0098, 54, 0.034), 'twists': (0.150, 0.0088, 70, 0.026)}[style]
    ropes = [shell(s, lambda d, r, w: r + 0.007 * k, 56, 26)]
    rnd = np.random.default_rng(7)
    roots = []
    for i in range(400):
        y = 1 - (i + 0.5) / 400 * 1.62
        a = i * np.pi * (3 - np.sqrt(5))
        d = np.array([np.sqrt(1 - y * y) * np.sin(a), y, np.sqrt(1 - y * y) * np.cos(a)])
        if s.line(d) > 0.05 and abs(d[0]) > 0.035:
            roots.append(d)
    for j in np.linspace(0, len(roots) - 1, n).round().astype(int):
        d = roots[j]
        az, up = np.arctan2(d[0], d[2]), np.arcsin(d[1])
        side = np.sign(az)
        # What grows in front goes over to its side, and nothing hangs before the eyes.
        to = side * max(abs(az), 1.36 + 0.30 * rnd.random())
        lift = (0.004 + 0.0125 * np.clip((up + 0.2) / 1.7, 0, 1) + 0.003 * rnd.random()) * k
        total, step = long * (0.88 + 0.24 * rnd.random()) * k, 0.0125 * k
        path, gone = [on(s, d, -0.002 * k)], 0
        low = -0.10 - 0.25 * np.clip((abs(az) - 1.6) / 1.2, 0, 1)
        while gone < total:
            if up > low:
                r = s.hit(np.array([np.sin(az) * np.cos(up), np.sin(up), np.cos(az) * np.cos(up)])) + lift
                left = to - az
                across = np.sign(left) * min(abs(left), step / r / max(np.cos(up), 0.25) * (0.8 if abs(left) > 0.05 else 0))
                az += across
                up -= np.sqrt(max(0.10, 1 - (across * np.cos(up) * r / step) ** 2)) * step / r
                if abs(az) < 1.25:
                    up = max(up, s.edge(az) + 0.10)
                path.append(s.c + np.array([np.sin(az) * np.cos(up), np.sin(up), np.cos(az) * np.cos(up)]) * r)
            else:
                # Down by its own weight, a little in towards the neck and clear of it.
                p = path[-1] + np.array([0, -step, 0])
                h = np.array([p[0], 0, p[2] - s.c[2]])
                m = np.linalg.norm(h)
                want = max(0.078 * k, m - 0.0012 * k)
                p = p + h / m * (want - m)
                # They end over the shoulders, and behind them over the back.
                if p[1] < s.c[1] - (0.158 + 0.045 * np.clip((abs(az) - 1.9) / 0.6, 0, 1) - 0.016 * (j % 3) / 2) * k:
                    break
                path.append(p)
            gone += step
        for _ in range(3):
            path[1:-1] = [(a + 2 * m + c) / 4 for a, m, c in zip(path, path[1:], path[2:])]
        ropes.append(tube(path, thick * k, 5, 0.8, 0.13 if each < 0.025 else 0.17, each))
        if style == 'beads':
            more += [('bead', *ball(path[-1] - np.array([0, 0.012 * i, 0]) * k, 0.0098 * k, 0, 6, 4, 0)) for i in (0, 1)]
    return join(ropes), more


# What goes on a head, over the hair or beside it, by the names that the list of Zwo has for it. `mask` is not here: it hides who it is.
WEARS = ['cap', 'back', 'straw', 'beanie', 'phones', 'crown', 'flower', 'band', 'goggles', 'cat', 'helmet', 'bow', 'party', 'hijab']
GLASSES = ['round', 'sun', 'square']
EARRINGS = ['hoops', 'studs', 'beads']


def dome(s, line, out, nu=48, nv=14, rim=0.0):
    """A cloth over the head, from the crown down to a line that is another one in each direction."""
    a = np.linspace(0, 2 * np.pi, nu, endpoint=False)
    low = np.array([line((x + np.pi) % (2 * np.pi) - np.pi) for x in a])
    p = []
    for v in np.linspace(0, 1, nv):
        for x, e0 in zip(a, low):
            e = (np.pi / 2 - 0.02) * (1 - v) + e0 * v
            d = np.array([np.cos(e) * np.sin(x), np.sin(e), np.cos(e) * np.cos(x)])
            p.append(s.c + d * (s.over(d) + out(d, v)))
    if rim:
        # It turns in at its edge, so that it is seen to be thick.
        for x, e0 in zip(a, low):
            d = np.array([np.cos(e0) * np.sin(x), np.sin(e0), np.cos(e0) * np.cos(x)])
            p.append(s.c + d * (s.over(d) + out(d, 1) - rim))
        nv += 1
    i = np.arange(nu * nv).reshape(nv, nu)
    q = np.stack([i[:-1], i[1:], np.roll(i, -1, 1)[1:], np.roll(i, -1, 1)[:-1]], -1).reshape(-1, 4)
    return np.array(p), np.concatenate([q, [[0, k, k + 1, k + 1] for k in range(1, nu - 1)]])


def ring(s, line, half, out, thick, nu=56):
    """A band round the head."""
    rows = []
    for x in np.linspace(0, 2 * np.pi, nu, endpoint=False):
        e = line((x + np.pi) % (2 * np.pi) - np.pi)
        for y, o in ((-half, -0.003), (-half * 0.86, thick), (half * 0.86, thick), (half, -0.003)):
            f = e + y / 0.105
            d = np.array([np.cos(f) * np.sin(x), np.sin(f), np.cos(f) * np.cos(x)])
            rows.append(s.c + d * (s.hit(d) + out + o))
    i = np.arange(nu * 4).reshape(nu, 4)
    j = np.roll(i, -1, 0)
    return np.array(rows), np.stack([i[:, :-1], j[:, :-1], j[:, 1:], i[:, 1:]], -1).reshape(-1, 4)


def peak(k, wide=0.079, deep=0.072, nu=19, nv=6):
    """The peak of a cap, which bends down at its sides."""
    p = []
    for side in (0.0024, 0):
        for v in np.linspace(0, 1, nv):
            for u in np.linspace(-1, 1, nu):
                a = u * np.pi / 2
                x, z = np.sin(a) * wide, np.cos(a) * wide * 0.72
                x, z = x * (1 + 0.04 * v), z + v * deep * np.cos(a) ** 0.55
                p.append([x, side * (1 - v ** 6) - x * x * 2.6 - 0.10 * v * deep - (v * deep) ** 2 * 1.2, z])
    i = np.arange(nu * nv * 2).reshape(2, nv, nu)
    q = [np.stack([i[0][:-1, :-1], i[0][1:, :-1], i[0][1:, 1:], i[0][:-1, 1:]], -1).reshape(-1, 4), np.stack([i[1][:-1, :-1], i[1][:-1, 1:], i[1][1:, 1:], i[1][1:, :-1]], -1).reshape(-1, 4), np.stack([i[0][-1][:-1], i[1][-1][:-1], i[1][-1][1:], i[0][-1][1:]], -1)]
    return np.array(p) * k, np.concatenate(q)


def wear(s, style):
    """Pieces, each with what it is made of. All of it is where it goes on somebody with no hair: the game puts it over the hair."""
    k = s.b.k / 0.8815
    slope = lambda front, back: (lambda a: np.radians(back + (front - back) * (0.5 + 0.5 * np.cos(a))))
    o = []
    if style in ('cap', 'back'):
        line = slope(27, 2)
        # Six panels, with a seam between each two of them.
        panel = lambda d: 0.0012 * np.abs(np.cos(np.arctan2(d[0], d[2]) * 3)) ** 0.4
        p, q = dome(s, line, lambda d, v: (0.010 + 0.010 * np.sin(min(1, v * 1.25) * np.pi) + panel(d)) * k, 60, 16, 0.006)
        o.append(('cloth', p, q))
        f = np.array([0, np.sin(np.radians(27)), np.cos(np.radians(27))])
        e = s.c + f * (s.over(f) + 0.010 * k)
        v, w = peak(k)
        v = turn(v, 0, 9) + [0, e[1] + 0.010 * k, e[2] - 0.057 * k]
        o.append(('other', v, w))
        o.append(('other', *ball(s.c + [0, s.over(np.array([0, 1.0, 0])) + 0.011 * k, 0], np.array([0.008, 0.005, 0.008]) * k, 0, 10, 6, 0)))
        if style == 'back':
            o = [(n, turn(p, s.c, 0, 180) + np.array([0, 0.002, 0.004]) * k, q) for n, p, q in o]
        return o
    if style == 'straw':
        line = slope(27, 20)
        crown = lambda d, v: (0.012 + 0.026 * np.clip(d[1], 0, 1) ** 6 * 0 + 0.020 * np.sin(min(1, v * 1.1) * np.pi)) * k
        o.append(('straw', *dome(s, line, crown, 48, 14)))
        nu, rows = 56, []
        for side in (1, -1):
            for t in np.linspace(0, 1, 9):
                for a in np.linspace(0, 2 * np.pi, nu, endpoint=False):
                    e = line(a if a < np.pi else a - 2 * np.pi)
                    d = np.array([np.cos(e) * np.sin(a), np.sin(e), np.cos(e) * np.cos(a)])
                    r = (s.over(d) + 0.010 * k) * np.cos(e) + t * 0.082 * k
                    y = d[1] * s.over(d) + (0.0022 * side * (1 - t ** 8) - 0.013 * t + 0.020 * t * t + 0.009 * np.sin(2 * a + 0.7) * t * t) * k
                    rows.append(s.c + [np.sin(a) * r, y, np.cos(a) * r])
        i = np.arange(nu * 18).reshape(2, 9, nu)
        j = np.roll(i, -1, 2)
        q = [np.stack([i[0][:-1], i[0][1:], j[0][1:], j[0][:-1]], -1).reshape(-1, 4), np.stack([i[1][:-1], j[1][:-1], j[1][1:], i[1][1:]], -1).reshape(-1, 4), np.stack([i[0][-1], i[1][-1], j[1][-1], j[0][-1]], -1)]
        o.append(('straw', np.array(rows), np.concatenate(q)))
        o.append(('cloth', *ring(s, lambda a: line(a) + 0.12, 0.011 * k, 0.0195 * k, 0.003 * k)))
        return o
    if style == 'beanie':
        line = slope(24, -8)
        o.append(('knit', *dome(s, line, lambda d, v: (0.012 + 0.018 * np.clip(d[1], 0, 1) ** 3 + 0.001 * np.sin(np.arctan2(d[0], d[2]) * 34)) * k, 102, 16, 0.004)))
        o.append(('knito', *ring(s, lambda a: line(a) + 0.14, 0.019 * k, 0.013 * k, 0.006 * k, 72)))
        o.append(('pom', *ball(s.c + np.array([0, s.over(np.array([0, 1.0, 0])) / k + 0.044, 0]) * k, 0.026 * k, 2, 22, 14, 0.004)))
        return o
    if style == 'phones':
        path = [np.array([np.cos(e) * 1.0, np.sin(e), 0.0]) for e in np.linspace(-0.02, np.pi + 0.02, 27)]
        pts = [s.c + d * (s.over(unit(*d)) + (0.010 + 0.006 * abs(d[0]) ** 3) * k) + np.array([0, -0.004, 0]) for d in path]
        p, q = tube(pts, 0.0055 * k, 8)
        p[:, 2] = (p[:, 2] - s.c[2]) * 2.1 + s.c[2]
        o.append(('hardo', p, q))
        for x in (-1, 1):
            at = s.c + np.array([x * 0.080, -0.030, -0.004]) * k
            o.append(('dark', *ball(at, np.array([0.013, 0.036, 0.031]) * k, 0, 24, 14, 0)))
            o.append(('hard', *ball(at + np.array([x * 0.012, 0, 0]) * k, np.array([0.012, 0.030, 0.026]) * k, 0, 24, 14, 0)))
        return o
    if style == 'crown':
        nu, rows = 72, []
        y0 = on(s, (0, 1, 0))[1] - 0.010 * k
        for a in np.linspace(0, 2 * np.pi, nu, endpoint=False):
            up = 0.030 + 0.030 * np.abs(np.cos(a * 4)) ** 2.2
            for r, y in ((0.066, 0), (0.069, 0.002), (0.0685, 0.010), (0.067, 0.012), (0.0745, up), (0.072, up + 0.001), (0.0645, 0.012), (0.064, 0)):
                rows.append([np.sin(a) * r * k, y0 + y * k, s.c[2] + np.cos(a) * r * 1.12 * k])
        i = np.arange(nu * 8).reshape(nu, 8)
        j = np.roll(i, -1, 0)
        o.append(('gold', np.array(rows), np.stack([i[:, :-1], j[:, :-1], j[:, 1:], i[:, 1:]], -1).reshape(-1, 4)))
        for n in range(8):
            a = n / 8 * 2 * np.pi
            o.append(('hard' if n % 2 else 'hardo', *ball(np.array([np.sin(a) * 0.0762 * k, y0 + 0.064 * k, s.c[2] + np.cos(a) * 0.0762 * 1.12 * k]), 0.0056 * k, 0, 10, 7, 0)))
        return o
    if style == 'flower':
        d = unit(0.80, 0.46, 0.40)
        at = on(s, d, 0.014 * k)
        z = d
        x = unit(*np.cross([0, 1, 0], z))
        y = np.cross(z, x)
        for ring_, (n, far, big, lift) in enumerate(((6, 0.021, 1.0, 0.0), (5, 0.012, 0.72, 0.006))):
            for i in range(n):
                a = i / n * 2 * np.pi + ring_ * 0.5
                r = x * np.cos(a) + y * np.sin(a)
                t = np.cross(z, r)
                p, q = ball(np.zeros(3), 1.0, 0, 14, 9, 0)
                u, v, w = p[:, 0] * 0.0115 * big, p[:, 1] * 0.0165 * big, p[:, 2] * 0.0022
                w = w + (v / 0.0165) ** 2 * 0.006
                o.append(('cloth', at + (t * u[:, None] + r * (v + far)[:, None] + z * (w + lift)[:, None]) * k, q))
        o.append(('gold', *ball(at + z * 0.009 * k, 0.0072 * k, 0, 12, 8, 0.0006)))
        return o
    if style == 'band':
        o.append(('cloth', *ring(s, slope(24, -4), 0.013 * k, 0.004 * k, 0.0035 * k, 64)))
        return o
    if style == 'goggles':
        line = slope(33, 2)
        o.append(('dark', *ring(s, line, 0.008 * k, 0.004 * k, 0.003 * k, 64)))
        for x in (-1, 1):
            d = unit(x * 0.36, np.sin(np.radians(33)), 0.80)
            at = on(s, d, 0.014 * k)
            e = unit(*np.cross([0, 1, 0], d))
            g = np.cross(d, e)
            o.append(('hard', *tube([at + (e * np.cos(t) * 0.028 + g * np.sin(t) * 0.022) * k for t in np.linspace(0, 2 * np.pi, 25)], 0.0065 * k, 8, 1)))
            p, q = ball(np.zeros(3), 1.0, 0, 20, 10, 0)
            o.append(('lens', at + (e * p[:, :1] * 0.027 + g * p[:, 1:2] * 0.021 + d * p[:, 2:] * 0.006) * k, q))
        return o
    if style == 'cat':
        pts = [s.c + np.array([np.cos(e), np.sin(e), 0.16]) * (s.hit(unit(np.cos(e), np.sin(e), 0.16)) + 0.005 * k) for e in np.linspace(0.05, np.pi - 0.05, 23)]
        o.append(('cloth', *tube(pts, 0.0042 * k, 6)))
        for x in (-1, 1):
            d = unit(x * 0.56, 0.82, 0.16)
            at = on(s, d, 0.002 * k)
            for n, big, z in (('cloth', 1.0, 0.0), ('pink', 0.64, 0.0062)):
                p, q = ball(np.zeros(3), 1.0, 0, 18, 12, 0)
                up = p[:, 1]
                v = np.stack([p[:, 0] * 0.026 * (1 - 0.78 * np.clip((up + 0.4) / 1.4, 0, 1)), up * 0.030 + 0.022, p[:, 2] * 0.0065], 1) * big
                o.append((n, turn(v + [0, 0.002, z], 0, -8, 0, x * -26) * k + at, q))
        return o
    if style == 'helmet':
        line = lambda a: np.radians(np.interp(abs(a), [0, 0.7, 1.15, 1.7, 2.2, np.pi], [27, 22, -8, -12, -20, -24]))
        o.append(('hard', *dome(s, line, lambda d, v: (0.024 + 0.006 * np.sin(v * np.pi)) * k, 64, 20, 0.010)))
        # A stripe from the forehead to the nape.
        rows = []
        for e in np.linspace(np.radians(29), np.pi + np.radians(21), 30):
            for x in (-0.2, -0.17, 0, 0.17, 0.2):
                d = unit(x, np.sin(e), np.cos(e))
                rows.append(s.c + d * (s.over(d) + (0.0285 + (0.0055 if abs(x) < 0.19 else -0.002)) * k))
        i = np.arange(150).reshape(30, 5)
        o.append(('hardo', np.array(rows), np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)))
        return o
    if style == 'bow':
        d = unit(0.48, 0.86, 0.22)
        at = on(s, d, 0.010 * k)
        for x in (-1, 1):
            p, q = ball(np.zeros(3), 1.0, 0, 20, 12, 0)
            far = np.clip(p[:, 0] * x * 0.5 + 0.5, 0, 1)
            v = np.stack([x * far * 0.044, p[:, 1] * (0.007 + 0.020 * far), p[:, 2] * (0.006 + 0.009 * far)], 1)
            v[:, 2] += 0.0015 * np.sin(p[:, 1] * 9) * far
            o.append(('cloth', turn(v * k, 0, 0, 14, -24 + x * 6) + at, q))
        o.append(('other', *ball(at, np.array([0.0095, 0.011, 0.0105]) * k, 0, 14, 9, 0)))
        return o
    if style == 'party':
        y0 = on(s, (0, 1, 0))[1] - 0.006 * k
        nu, rows = 40, []
        hs = np.linspace(0, 1, 22)
        for h in hs:
            for a in np.linspace(0, 2 * np.pi, nu, endpoint=False):
                rows.append([np.sin(a) * 0.052 * (1 - h) * k + 0.001 * np.sin(a), y0 + 0.135 * h * k, s.c[2] + np.cos(a) * 0.052 * (1 - h) * k])
        i = np.arange(nu * 22).reshape(22, nu)
        j = np.roll(i, -1, 1)
        q = np.stack([i[:-1], i[1:], j[1:], j[:-1]], -1)
        # It goes round and round in the two colours.
        turns = (np.arange(21)[:, None] // 3 + np.arange(nu)[None] // (nu // 2)) % 2
        c, v = np.array([0, y0, s.c[2]]), turn(rows, np.array([0, y0, s.c[2]]), -6, 0, -8)
        for n, w in (('hard', 0), ('hardo', 1)):
            f = q[turns == w]
            keep, at = np.unique(f, return_inverse=True)
            o.append((n, v[keep], at.reshape(-1, 4)))
        o.append(('pom', *ball(turn([[0, y0 + 0.137 * k, s.c[2]]], c, -6, 0, -8)[0], 0.014 * k, 1, 14, 10, 0.003)))
        return o
    if style == 'hijab':
        # Over the forehead, beside the eyes, in under the chin, and round the neck.
        line = lambda a: np.radians(np.interp(abs(a), [0, 0.35, 0.62, 0.84, 1.0, 1.12, 1.9, np.pi], [31, 29, 20, 2, -26, -60, -48, -38]))
        fold = lambda d, v: 0.0016 * np.sin(np.arcsin(d[1]) * 26 + 3 * np.arctan2(d[0], d[2]) ** 2)
        o.append(('other', *dome(s, lambda a: line(a) - (0.075 if abs(a) < 0.66 else 0), lambda d, v: 0.007 * k, 60, 12)))
        o.append(('cloth', *dome(s, line, lambda d, v: (0.014 + 0.006 * v + fold(d, v)) * k, 84, 26, 0.008)))
        # Round the neck, in folds, and closed under the chin.
        nu, rows = 72, []
        J = s.b.J
        for h, rx, rf, rb in ((0.055, 0.062, 0.066, 0.098), (0.030, 0.071, 0.076, 0.098), (0.008, 0.070, 0.074, 0.090), (-0.016, 0.069, 0.070, 0.084), (-0.040, 0.074, 0.072, 0.082), (-0.062, 0.088, 0.080, 0.086), (-0.078, 0.104, 0.090, 0.092)):
            for a in np.linspace(0, 2 * np.pi, nu, endpoint=False):
                f = 1 + 0.022 * np.sin(a * 5 + h * 70) + 0.014 * np.sin(a * 11 - h * 40)
                z = np.cos(a) * (rf if np.cos(a) > 0 else rb)
                y = J['neck'][1] + 0.066 * k + h * k + 0.026 * k * (0.4 * np.cos(a) - 1.0 * min(0, np.cos(a))) * np.clip((h + 0.02) / 0.07, 0, 1) - 0.014 * k * np.cos(a) * np.clip(-h / 0.08, 0, 1)
                rows.append([np.sin(a) * rx * f * k, y, J['neck'][2] + 0.022 * k + z * f * k])
        i = np.arange(nu * 7).reshape(7, nu)
        j = np.roll(i, -1, 1)
        o.append(('cloth', np.array(rows), np.stack([i[:-1], i[1:], j[1:], j[:-1]], -1).reshape(-1, 4)))
        return o
    raise SystemExit(style)


def glasses(s, style):
    """Before the eyes of this skull. The arms go over the ears."""
    k = s.b.k / 0.8815
    o = []
    x0, y0, z0 = s.eye[0] / k, 0.0, 0.0225
    for x in (-1, 1):
        at = np.array([x * x0 * 1.03, y0 - 0.0015, z0])
        n = np.array([np.sin(x * 0.16), 0, np.cos(x * 0.16)])
        e = np.array([n[2], 0, -n[0]])
        t = np.linspace(0, 2 * np.pi, 41)
        c, d = np.cos(t), np.sin(t)
        if style == 'round':
            u, v = c * 0.0212, d * 0.0205
        elif style == 'square':
            u, v = np.sign(c) * np.abs(c) ** 0.42 * 0.0232, np.sign(d) * np.abs(d) ** 0.42 * 0.0168
        else:
            u = np.sign(c) * np.abs(c) ** 0.72 * 0.0250
            v = np.sign(d) * np.abs(d) ** 0.72 * np.where(d > 0, 0.0165, 0.0200) - 0.0020 * u * x / 0.025
        path = at + e * u[:, None] + [0, 1, 0] * v[:, None] + n * (-(u ** 2) * 6)[:, None]
        o.append(('frame', *tube(path * k, 0.0017 * k if style != 'sun' else 0.0021 * k, 6, 1)))
        m = np.concatenate([[at + n * 0.0004], path[:-1]])
        o.append(('shade' if style == 'sun' else 'glass', m * k, np.array([[0, i, i % 40 + 1, i % 40 + 1] for i in range(1, 41)])))
        side = at + e * x * u.max() + np.array([0, 0.006, -0.0030])
        ear = np.array([x * 0.0725, 0.004, z0 - 0.098])
        o.append(('frame', *tube(np.array([side, [x * 0.0665, 0.0066, z0 - 0.022], [x * 0.0735, 0.0068, z0 - 0.058], [x * 0.0745, 0.0062, z0 - 0.088], ear + [0, -0.004, -0.004], ear + [-x * 0.002, -0.018, -0.012]]) * k, 0.0018 * k, 6, 1)))
    b = x0 * 1.03 - {'round': 0.0212, 'square': 0.0232, 'sun': 0.0250}[style]
    o.append(('frame', *tube(np.array([[-b, 0.002, z0 + 0.0002], [-b * 0.5, 0.0052, z0 + 0.0030], [b * 0.5, 0.0052, z0 + 0.0030], [b, 0.002, z0 + 0.0002]]) * k, 0.0018 * k, 6, 1)))
    return [(n, p + [0, s.eye[1], s.eye[2]], q) for n, p, q in o]


def lobe(s):
    """Where an earring hangs: the lowest of the left ear."""
    v = s.b.v[np.unique(s.b.f)]
    k = s.b.k / 0.8815
    e = v[(v[:, 0] > 0.0685 * k) & (np.abs(v[:, 1] - s.eye[1]) < 0.06 * k)]
    low = e[e[:, 1] < e[:, 1].min() + 0.006 * k]
    return low.mean(0)


def earrings(s, style):
    k = s.b.k / 0.8815
    o = []
    for x in (-1, 1):
        at = lobe(s) * [x, 1, 1]
        if style == 'hoops':
            o.append(('gold', *tube([at + np.array([x * 0.0028 + x * 0.004 * np.sin(t / 2), -0.0125 - 0.0135 * -np.cos(t), 0.0135 * np.sin(t)]) * k for t in np.linspace(0, 2 * np.pi, 29)], 0.0014 * k, 6, 1)))
        elif style == 'studs':
            o.append(('gold', *ball(at + np.array([x * 0.0032, 0.0022, 0.001]) * k, 0.0040 * k, 0, 12, 8, 0)))
        else:
            for i, n in enumerate(('hard', 'hardo', 'hard')):
                o.append((n, *ball(at + np.array([x * (0.003 + 0.001 * i), -0.002 - 0.0098 * i, 0.001]) * k, (0.0044 + 0.0006 * i) * k, 0, 12, 8, 0)))
    return o


def fit(s, to):
    """How what was made on the skull `s` goes on another one: how large in each direction, and how far."""
    d, _ = grid(40, 16, -0.5)
    d = np.array([x for x in d if s.line(x) > 0.02])
    a = d * np.array([s.hit(x) for x in d])[:, None]
    b = d * np.array([to.hit(x) for x in d])[:, None] + to.c - s.c
    size, move = np.ones(3), np.zeros(3)
    for i in range(3):
        m = np.stack([a[:, i], np.ones(len(a))], 1)
        (size[i], move[i]), *_ = np.linalg.lstsq(m, b[:, i], rcond=None)
    move[0] = 0
    # Never under the skin.
    under = ((b - a * size - move) * d).sum(1)
    size = size * (1 + max(0, np.percentile(under, 92)) / 0.1)
    return size, s.c * (1 - size) + move
