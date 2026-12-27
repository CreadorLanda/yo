"""Dolls are sewn out of pieces of cloth. Each piece here is a tube with two ends, given by how wide it is along a line, and
what is sewn on it is a height over that cloth: seams that pull it in, stitches, folds where it was gathered. The same heights
make the shape and the picture of its bumps.

x is to the left of the doll, y up, z to where it looks. Metres."""
import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator

TAU = np.pi * 2


def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def noise(u, v, seed, fu=6, fv=6):
    """Soft, and the same on both sides of where u closes."""
    r = np.random.default_rng(seed)
    out = 0
    for _ in range(10):
        a, b, p, k = r.integers(1, fu + 1), r.uniform(-fv, fv), r.uniform(0, TAU), r.uniform(0.5, 1)
        out = out + k * np.sin(TAU * (a * u + b * v) + p)
    return out / 5


class Piece:
    """`line`: rows of (along, wide, deep, shift x, shift z). `along` goes up y, or out along x for an arm."""

    def __init__(self, name, line, kind, box, axis='y', square=2.0, bone='hips', open_=(False, False), start=0.0):
        self.name, self.kind, self.box, self.axis, self.square, self.bone, self.start = name, kind, box, axis, square, bone, start
        p = np.array([r + (0,) * (5 - len(r)) for r in line], float)
        d = np.concatenate([[0], np.cumsum(np.hypot(np.diff(p[:, 0]), np.diff(p[:, 1])))])
        self.long = d[-1]
        s = d / d[-1]
        # Where it is shut it is round: there the line runs across.
        ends = lambda k: ((1, 0.0) if not open_[0] else (2, 0.0), (1, 0.0) if not open_[1] else (2, 0.0)) if k == 0 else 'natural'
        self.f = [CubicSpline(s, p[:, k], bc_type=ends(k)) for k in range(5)]
        self.sewn = []

    def sew(self, h):
        """`h(u, v, m)`: metres over the cloth. `m` has how far one is from each thing, in metres."""
        self.sewn.append(h)
        return self

    def bare(self, u, v):
        a, w, d, sx, sz = (f(v) for f in self.f)
        t = TAU * u + self.start
        c, s = np.cos(t), np.sin(t)
        k = 2 / self.square
        c, s = np.sign(c) * np.abs(c) ** k, np.sign(s) * np.abs(s) ** k
        w, d = np.maximum(w, 0), np.maximum(d, 0)
        if self.axis == 'y':
            return np.stack([sx + w * c, a, sz + d * s], -1)
        # Along x: around it, u = 0 is up.
        return np.stack([a, sx + w * c, sz + d * s], -1)

    def around(self, v):
        """Metres that it takes to go around."""
        w, d = np.maximum(self.f[1](v), 1e-3), np.maximum(self.f[2](v), 1e-3)
        return np.pi * (3 * (w + d) - np.sqrt((3 * w + d) * (w + 3 * d)))

    def heights(self, u, v, fine=True):
        h = 0
        for f in self.sewn:
            h = h + f(u, v, fine)
        return h + np.zeros_like(u)

    def at(self, u, v, high=True):
        e = 1e-4
        v0 = np.clip(v, e, 1 - e)
        p = self.bare(u, v)
        n = np.cross(self.bare(u + e, v0) - self.bare(u - e, v0), self.bare(u, v0 + e) - self.bare(u, v0 - e))
        n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-12)
        if self.axis == 'x':
            n = -n
        # Outwards, whatever way the line runs.
        if not hasattr(self, 'way'):
            uu, vv = np.meshgrid(np.linspace(0, 1, 9)[:-1], np.linspace(0.3, 0.7, 5))
            self.way = 1
            q, m = self.bare(uu, vv), None
            _, m = self.at(uu, vv, False)
            self.way = 1 if np.mean(np.sum((q - q.mean((0, 1))) * m, -1)) > 0 else -1
        n = n * self.way
        return (p + n * self.heights(u, v, False)[..., None] if high else p), n

    def grid(self, nu, nv):
        """Rows closer together where the line bends."""
        s = np.linspace(0, 1, 400)
        a, w = self.f[0](s), self.f[1](s)
        t = np.unwrap(np.arctan2(np.gradient(w), np.gradient(a)))
        c = np.concatenate([[0], np.cumsum(np.abs(np.diff(t)) * 0.09 + np.diff(s) * self.long)])
        v = np.interp(np.linspace(0, c[-1], nv), c, s)
        u = np.linspace(0, 1, nu + 1)
        return np.meshgrid(u, v)

    def bumps(self, w, h):
        """The picture of its bumps, as normals, and how deep each point lies."""
        u, v = np.meshgrid((np.arange(w) + 0.5) / w, (np.arange(h) + 0.5) / h)
        z = self.heights(u, v, True)
        du = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / (2 / w) / self.around(v)
        dv = np.gradient(z, axis=0) * h / self.long
        n = np.stack([-du, -dv, np.ones_like(z)], -1)
        return n / np.linalg.norm(n, axis=-1, keepdims=True), z


# ---- what is sewn

def seam(at, deep=0.006, wide=0.016, stitch=None, pull=0.0018, along=60, ends=(0.0, 1.0)):
    """Two pieces of cloth meet on this line of u: it is pulled in, and the cloth beside it makes small folds."""

    def f(u, v, fine, me):
        d = np.abs((u - at + 0.5) % 1 - 0.5) * me.around(v)
        on = smooth(ends[0], ends[0] + 0.04, v) * smooth(ends[1], ends[1] - 0.04, v)
        h = -deep * np.exp(-(d / wide) ** 2)
        if fine:
            h = h + pull * np.sin(v * along * TAU) * np.exp(-((d - 0.012) / 0.014) ** 2)
            h = h - 0.0022 * np.exp(-(d / 0.0022) ** 2)
        return h * on

    return f


def ring(at, deep=0.006, wide=0.014, folds=0, fold=0.003, reach=0.05, side=0):
    """Around it, at one v. `folds`: so many where it was gathered. `side`: only below it (-1) or above it (1)."""

    def f(u, v, fine, me):
        d = (v - at) * me.long
        h = -deep * np.exp(-(d / wide) ** 2)
        if folds:
            k = np.exp(-np.abs(d) / reach)
            if side:
                k = k * smooth(-0.004, 0.004, d * side)
            a = u + 0.012 * np.sin(TAU * u * 3 + 1.0)
            h = h + fold * k * (np.abs(np.sin(np.pi * folds * a)) ** 0.8 - 0.55) * (0.75 + 0.25 * np.sin(TAU * u * 2 + 0.6))
        return h

    return f


def stuffed(much, seed, fu=4, fv=3):
    """The wool inside is never even."""
    return lambda u, v, fine, me: much * noise(u, v, seed, fu, fv) * smooth(0, 0.12, v) * smooth(1, 0.88, v)


def hem(at, high=0.004, wide=0.02, up=1):
    """The cloth is turned over at the edge, and is twice as thick there."""

    def f(u, v, fine, me):
        d = (v - at) * me.long * up
        h = high * smooth(wide + 0.002, wide - 0.002, d)
        if fine:
            h = h - 0.0012 * np.exp(-((d - wide * 0.82) / 0.0016) ** 2)
        return h

    return f


def patch(cu, cv, w, h, high=0.004, r=0.02):
    """A square of cloth with round corners, in metres around (cu, cv)."""

    def f(u, v, fine, me):
        x = ((u - cu + 0.5) % 1 - 0.5) * me.around(np.full_like(v, cv))
        y = (v - cv) * me.long
        q = np.stack([np.abs(x) - w / 2 + r, np.abs(y) - h / 2 + r], -1)
        d = np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
        z = high * smooth(0.003, -0.002, d)
        if fine:
            z = z - 0.001 * np.exp(-((d + 0.008) / 0.002) ** 2)
        return z

    return f


def stitches(path, me_, each=0.02, long=0.012, thick=0.0022, across=False):
    """Thread that is seen: small rods on a line of (u, v), as points of metres. Answers with their ends, for a shape of their own."""
    p = np.array(path, float)
    q, n = me_.at(p[:, 0], np.clip(p[:, 1], 1e-3, 1 - 1e-3))
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
    t = np.gradient(q, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    out = []
    for c in np.arange(each / 2, d[-1], each):
        at = lambda a: np.stack([np.interp(c, d, a[:, k]) for k in range(3)])
        o, nn, tt = at(q), at(n), at(t)
        way = np.cross(nn, tt) if across else tt
        if across:
            way = way + tt * 0.25
        way /= np.linalg.norm(way)
        out.append((o - way * long / 2 + nn * thick * 0.35, o + nn * thick * 1.1, o + way * long / 2 + nn * thick * 0.35, thick))
    return out


def bound(piece):
    """Things that are sewn know the piece that they are on."""
    piece.sewn = [(lambda g: (lambda u, v, fine: g(u, v, fine, piece)))(g) for g in piece.sewn]
    return piece
