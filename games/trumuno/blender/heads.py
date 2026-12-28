"""Seventeen people: a face for each, by some of the targets of MakeHuman, and what they wear on their heads."""
import numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from body import Body, B

both = lambda n, k: {n.replace('*', s): k for s in 'lr'}
FACES = {
    # The one with the ball, first.
    'kiame': ('m', {'head/head-oval': 0.5, 'chin/chin-bones-incr': 0.4, 'nose/nose-scale-horiz-decr': 0.25}, 'top'),
    'zeca': ('m', {'head/head-round': 0.7, 'nose/nose-scale-horiz-incr': 0.5, **both('cheek/*-cheek-volume-incr', 0.5), 'mouth/mouth-scale-horiz-incr': 0.35}, 'curls'),
    'nayma': ('f', {'head/head-oval': 0.6, **both('eyes/*-eye-scale-incr', 0.35), 'nose/nose-scale-horiz-decr': 0.2}, 'puffs'),
    'edson': ('m', {'head/head-rectangular': 0.6, 'chin/chin-height-incr': 0.4, 'nose/nose-scale-vert-incr': 0.5}, 'locks'),
    'beto': ('m', {'head/head-square': 0.6, 'chin/chin-width-incr': 0.5, 'nose/nose-scale-horiz-incr': 0.35}, 'afro'),
    'luena': ('f', {'head/head-diamond': 0.5, **both('cheek/*-cheek-bones-incr', 0.6), 'mouth/mouth-scale-vert-incr': 0.3}, 'braids'),
    'nelo': ('m', {'head/head-invertedtriangular': 0.6, 'forehead/forehead-scale-vert-incr': 0.4}, 'rows'),
    'tito': ('m', {'head/head-triangular': 0.4, **both('cheek/*-cheek-volume-decr', 0.5), 'nose/nose-hump-incr': 0.4}, 'buzz'),
    'dito': ('m', {'head/head-round': 0.4, 'mouth/mouth-scale-horiz-decr': 0.3, 'nose/nose-scale-vert-decr': 0.4, **both('eyes/*-eye-scale-incr', 0.25)}, 'band'),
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
SMOOTH = ('long', 'short')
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

    def hit(self, d):
        """The skin in a direction from the middle of the skull, without the ears."""
        d = d / np.linalg.norm(d)
        c, o = self.c, None
        p = Vector(c + d * 0.4)
        r = self.tree.ray_cast(p, Vector(-d))
        o = 0.4 - r[3] if r[0] is not None else 0.09
        return min(o, self.free(d))

    def free(self, d):
        # An egg that is as wide as the head over the ears.
        a = np.array([0.0705, 0.112, 0.103 if d[2] < 0 else 0.112]) * self.b.k / 0.8815
        return 1 / np.sqrt(((d / a) ** 2).sum()) * 1.02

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


def shell(s, how, nu=56, nv=26):
    """Hair as one mass: `how(d, r, inside)` says how far out from the middle it goes. Its rows go from the crown to the edge."""
    a = np.linspace(0, 2 * np.pi, nu, endpoint=False)
    # Rounder than the edge itself, which has corners.
    edge = np.array([s.edge((x + np.pi) % (2 * np.pi) - np.pi) for x in a])
    for _ in range(2):
        edge = (np.roll(edge, 1) + 2 * edge + np.roll(edge, -1)) / 4
    t = np.linspace(0, 1, nv)[:, None] ** 0.85
    e = (np.pi / 2 - 0.02) * (1 - t) + (edge - 0.02) * t
    d = np.stack([np.cos(e) * np.sin(a), np.sin(e), np.cos(e) * np.cos(a)], -1).reshape(-1, 3)
    i = np.arange(nu * nv).reshape(nv, nu)
    q = np.stack([i[:-1], i[1:], np.roll(i, -1, 1)[1:], np.roll(i, -1, 1)[:-1]], -1).reshape(-1, 4)
    q = np.concatenate([q, [[0, k, k + 1, k + 1] for k in range(1, nu - 1)]])
    r = np.array([s.hit(x) for x in d])
    w = np.array([s.line(x) for x in d])
    out = np.array([how(x, m, n) for x, m, n in zip(d, r, w)])
    k = np.clip(w / 0.16, 0, 1) ** 0.6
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
    if style in ('curls', 'band'):
        return shell(s, lambda d, r, w: r + (0.013 + 0.012 * np.clip(d[1], 0, 1)) * k + 0.0034 * lump(d * 1.25), 64, 34), more + ([('band', *band(s))] if style == 'band' else [])
    if style == 'afro':
        c = np.array([0, 0.045, -0.018]) * k
        def big(d, r, w):
            R = 0.140 * k
            bq = d @ c
            return max(r + 0.01, bq + np.sqrt(max(0, bq * bq - c @ c + R * R)) + 0.0042 * lump(d))
        return shell(s, big, 60, 34), more
    if style == 'puffs':
        base = shell(s, lambda d, r, w: r + 0.006 + 0.0012 * np.sin(np.arctan2(d[0], d[1]) * 26), 60, 30)
        puffs = []
        for x in (-1, 1):
            at = s.c + np.array([x * 0.058, 0.080, -0.036]) * k
            puffs.append(ball(at + np.array([x * 0.030, 0.034, -0.004]) * k, 0.054 * k, x))
            a = np.linspace(0, 2 * np.pi, 17)
            n = np.array([x * 0.66, 0.74, -0.1])
            n /= np.linalg.norm(n)
            e = np.cross(n, [0, 0, 1])
            e /= np.linalg.norm(e)
            g = np.cross(n, e)
            more.append(('band', *tube([at - n * 0.014 * k + (e * np.cos(t) + g * np.sin(t)) * 0.027 * k for t in a], 0.0075 * k, 6)))
        return join([base, *puffs]), more
    if style == 'puff':
        # All of it drawn up, and one round puff high at the back.
        base = shell(s, lambda d, r, w: r + 0.006 + 0.0012 * np.sin(np.arctan2(d[0], d[1] + 0.2) * 26), 60, 30)
        n = np.array([0, 0.84, -0.54])
        at = s.c + n * (s.hit(n) - 0.004)
        e, g = np.array([1.0, 0, 0]), np.array([0, 0.54, 0.84])
        more.append(('band', *tube([at + n * 0.006 * k + (e * np.cos(t) + g * np.sin(t)) * 0.032 * k for t in np.linspace(0, 2 * np.pi, 17)], 0.008 * k, 6)))
        return join([base, ball(at + n * 0.056 * k, 0.066 * k, 3)]), more
    if style == 'short':
        # Parted at the left, and over to the other side.
        def over(d, r, w):
            part = np.arctan2(d[0], max(d[1], 1e-3)) - 0.42
            up = np.clip(d[1] * 1.4, 0, 1)
            return r + (0.008 + 0.017 * up * (1 - np.exp(-(part / 0.16) ** 2))) * k + 0.0008 * np.sin(np.arctan2(d[0], d[2]) * 40)
        return shell(s, over, 64, 34), more
    if style == 'long':
        def flat(d, r, w):
            part = np.arctan2(d[0], max(d[1], 1e-3))
            return r + (0.010 + 0.006 * (1 - np.exp(-(part / 0.10) ** 2))) * k + 0.0008 * np.sin(np.arctan2(d[0], d[2]) * 40)
        # What falls: down behind the ears and over the back of the neck, thick enough to be seen from both sides.
        nu, nv = 44, 16
        rows = []
        for side in (1, -1):
            for t in np.linspace(0, 1, nv):
                for a in np.linspace(1.42, 2 * np.pi - 1.42, nu):
                    h = np.sin(a), np.cos(a)
                    e = 0.34 - 1.15 * min(t / 0.55, 1)
                    d = np.array([h[0] * np.cos(e), np.sin(e), h[1] * np.cos(e)])
                    top = s.hit(np.array([h[0] * np.cos(0.1), np.sin(0.1), h[1] * np.cos(0.1)]))
                    # Out over the skull, and then nearly straight.
                    far = (np.interp(t, [0, 0.2, 0.5, 1], [0.94, 1.03, 0.97, 0.94]) * top + (0.013 if side > 0 else 0.001) * k * np.interp(t, [0, 0.12, 0.85, 1], [0.2, 1, 1, 0.35]))
                    far += 0.0016 * np.sin(a * 34 + 2 * np.sin(t * 5)) * (side > 0)
                    y = np.interp(t, [0, 1], [0.045, -0.205]) * k + 0.010 * k * np.cos(a * 3) * t
                    rows.append(s.c + [h[0] * far, y, h[1] * far])
        p = np.array(rows)
        i = np.arange(nu * nv * 2).reshape(2, nv, nu)
        q = [np.stack([i[0][:-1, :-1], i[0][1:, :-1], i[0][1:, 1:], i[0][:-1, 1:]], -1).reshape(-1, 4), np.stack([i[1][:-1, :-1], i[1][:-1, 1:], i[1][1:, 1:], i[1][1:, :-1]], -1).reshape(-1, 4)]
        for x, y in ((i[0][-1], i[1][-1]), (i[0][:, 0], i[1][:, 0]), (i[0][:, -1], i[1][:, -1])):
            q.append(np.stack([x[:-1], y[:-1], y[1:], x[1:]], -1))
        return join([shell(s, flat, 64, 34), (p, np.concatenate(q))]), more
    if style == 'wrap':
        # A cloth wound round the head, with its knot over the forehead.
        def wound(d, r, w):
            up = np.arcsin(d[1])
            turn = np.sin(up * 17 + 2.2 * np.sin(np.arctan2(d[0], d[2])))
            return r + (0.016 + 0.020 * np.clip(d[1], 0, 1) + 0.0045 * turn) * k
        cloth = [shell(s, wound, 64, 40)]
        n = np.array([0.18, 0.80, 0.57])
        n /= np.linalg.norm(n)
        at = s.c + n * (s.hit(n) + 0.030 * k)
        cloth.append(ball(at, np.array([0.034, 0.026, 0.024]) * k, 1, 18, 12, 0.003))
        for x in (-1, 1):
            cloth.append(ball(at + np.array([x * 0.040, 0.018, -0.004]) * k, np.array([0.034, 0.017, 0.013]) * k, x + 5, 16, 10, 0.003))
        more.append(('band', *join(cloth)))
        return None, more
    skin = lambda d, o: s.c + d / np.linalg.norm(d) * (s.hit(d) + o)
    if style == 'rows':
        ropes = [shell(s, lambda d, r, w: r + 0.0015, 44, 22)]
        for x in np.linspace(-0.88, 0.88, 11):
            path = []
            for e in np.linspace(0.52 + 0.55 * abs(x) ** 2, np.pi + 0.42, 34):
                d = np.array([np.sin(x) * (0.35 + 0.65 * np.sin(np.clip(e, 0, np.pi))) * 1.05, np.sin(e), np.cos(e)])
                d /= np.linalg.norm(d)
                if s.line(d) > 0.02 or path:
                    path.append(skin(d, 0.0045 * k))
            if len(path) > 4:
                path += [path[-1] + np.array([0, -0.012 * i, -0.001 * i]) for i in range(1, 5)]
                ropes.append(tube(path, 0.0078 * k, 6, 0.75, 0.13, 0.016))
        return join(ropes), more
    long, thick, n = {'braids': (0.24, 0.0088, 58), 'locks': (0.115, 0.0110, 50)}[style]
    ropes = [shell(s, lambda d, r, w: r + 0.009 * k, 44, 22)]
    rnd = np.random.default_rng(7)
    g = np.pi * (3 - np.sqrt(5))
    for i in range(170):
        y = 1 - (i + 0.5) / 170 * 1.7
        a = i * g
        d = np.array([np.sqrt(max(0, 1 - y * y)) * np.sin(a), y, np.sqrt(max(0, 1 - y * y)) * np.cos(a)])
        w = s.line(d)
        # The front goes back with the rest.
        if d[2] > 0.25 and abs(d[0]) < 0.34:
            continue
        if w < 0.03 or (style == 'braids' and i % 2) or len(ropes) > n:
            continue
        # Out of the skin, over to its own side, and then down along the head.
        flat = np.array([d[0], 0, d[2] - 0.32])
        flat /= max(np.linalg.norm(flat), 1e-6)
        if flat[2] > 0.25:
            flat = np.array([np.sign(d[0] or 1) * 0.93, 0, 0.05])
        path, p = [], skin(d, 0.004)
        v = d * 0.7 + flat * 0.4
        l = long * (0.82 + 0.36 * rnd.random()) * k
        steps = 11
        for j in range(steps):
            path.append(p)
            v = v * 0.70 + np.array([flat[0] * 0.10, -0.42, flat[2] * 0.12])
            v /= np.linalg.norm(v)
            p = p + v * (l + 0.10 * max(0, d[1])) / steps
            e = p - s.c
            far = np.linalg.norm(e)
            if p[1] > s.c[1] - 0.115 * k:
                near = s.hit(e / far) + (0.011 + 0.010 * (i % 3) / 2) * k
                p = s.c + e / far * np.clip(far, near, near + 0.010 * k)
            else:
                # Clear of the neck and of the shoulders.
                h = np.array([p[0], 0, p[2] - s.c[2] + 0.01])
                hh = np.linalg.norm(h)
                if hh < 0.072 * k:
                    p = p + h / hh * (0.072 * k - hh)
        # Nothing hangs before the eyes.
        for j, p in enumerate(path):
            x, y, z = p - s.c
            u = np.arctan2(x, z)
            if y < 0.135 * k and abs(u) < 1.32:
                t = np.clip((0.135 * k - y) / (0.055 * k), 0, 1)
                u, h = u + ((1.32 if d[0] > 0 else -1.32) - u) * t, np.hypot(x, z)
                if t < 1:
                    path[j] = s.c + [np.sin(u) * h, y, np.cos(u) * h]
                    continue
                path[j] = s.c + [np.sin(u) * max(h, 0.082 * k), y, np.cos(u) * max(h, 0.082 * k)]
        for _ in range(3):
            path[1:-1] = [(a + 2 * m + c) / 4 for a, m, c in zip(path, path[1:], path[2:])]
        ropes.append(tube(path, thick * k, 5, 0.8, 0.12 if style == 'braids' else 0.2, 0.021 if style == 'braids' else 0.034))
        if style == 'braids':
            more.append(('bead', *ball(path[-1], 0.0105 * k, 0, 6, 4, 0)))
    return join(ropes), more


def band(s):
    k = s.b.k / 0.8815
    a = np.linspace(0, 2 * np.pi, 41)
    rows = []
    for u in a:
        e = 0.60 * np.cos(u) * 0.5 + 0.27
        d = np.array([np.sin(u) * np.cos(e), np.sin(e), np.cos(u) * np.cos(e)])
        r = s.hit(d) + (0.004 if np.cos(u) > 0.2 else 0.016) * k
        p = s.c + d * r
        n = np.array([np.sin(u), 0.12, np.cos(u)])
        rows.append([p + [0, y * k, 0] + n * o * k for y, o in ((-0.014, -0.002), (-0.012, 0.003), (0.012, 0.0025), (0.014, -0.002))])
    p = np.array(rows).reshape(-1, 3)
    i = np.arange(len(p)).reshape(len(a), 4)
    return p, np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
