"""The street round the pitch: houses, wall, tyres and the imbondeiro, and how the light falls on them.

    python town.py TEX OUT [samples]        (TEX: the surfaces of Poly Haven, brought by surfaces.py)

Everything is written in the axes of the game: x to the right, y up, and z towards the eye. No colour is here: each point has a
tone by name, and the game gives it the colour of the theme."""
import json
import math
import struct
import sys
import bpy
import numpy as np
from mathutils import Vector as V, noise

OUT = sys.argv[2]
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 96
TONES = 'cream sky rose mint bone lilac wood zinc rust dark pale concrete plinth gold main wall wallfoot tyreA tyreB blue white glass black red bark leafA leafB leafC pole wire bench tankA tankB'.split()
LAYERS = 'plaster zinc wood block bark chip leaf none'.split()
SCALE = dict(plaster=0.42, zinc=0.5, wood=0.8, block=0.62, bark=0.5, chip=0.5, leaf=1, none=1)      # Pictures a metre.
rnd = np.random.default_rng(11)


def mat(x=0, y=0, z=0, ry=0, rx=0, rz=0, s=1):
    c, k = math.cos, math.sin
    a = np.array([[c(ry), 0, k(ry)], [0, 1, 0], [-k(ry), 0, c(ry)]])
    b = np.array([[1, 0, 0], [0, c(rx), -k(rx)], [0, k(rx), c(rx)]])
    d = np.array([[c(rz), -k(rz), 0], [k(rz), c(rz), 0], [0, 0, 1]])
    m = np.eye(4)
    m[:3, :3] = a @ b @ d * s
    m[:3, 3] = x, y, z
    return m


class Town:
    def __init__(self):
        self.parts, self.at = [], np.eye(4)

    def put(self, v, f, tone, layer='none', m=None, n=None, uv=None, lit=True, off=(0, 0)):
        """Squares or triangles. Without `n` each face is flat."""
        v, f = np.asarray(v, float), np.asarray(f)
        if f.shape[1] == 4:
            f = np.concatenate([f[:, :3], f[:, [0, 2, 3]]])
        c = v[f]
        g = np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0])
        ok = np.linalg.norm(g, axis=1) > 1e-9
        f, c, g = f[ok], c[ok], g[ok]
        g /= np.linalg.norm(g, axis=1, keepdims=True)
        nn = np.repeat(g[:, None], 3, 1) if n is None else np.asarray(n, float)[f]
        if uv is None:
            # Laid on from the side that it looks to, so that planks and plaster run with the wall.
            a = np.abs(g).argmax(1)
            uv = np.where((a == 0)[:, None, None], c[:, :, [2, 1]], np.where((a == 1)[:, None, None], c[:, :, [0, 2]], c[:, :, [0, 1]]))
        else:
            uv = np.asarray(uv, float)[f]
        m = self.at @ (np.eye(4) if m is None else m)
        c = c @ m[:3, :3].T + m[:3, 3]
        nn = nn @ m[:3, :3].T
        nn /= np.maximum(np.linalg.norm(nn, axis=2, keepdims=True), 1e-9)
        self.parts.append((c, nn, uv * SCALE[layer] + np.array(off), LAYERS.index(layer), TONES.index(tone), lit))

    def box(self, x, y, z, w, h, d, tone, layer='none', cut=0.0, **k):
        """`y` is its foot. `cut`: how much its edges are taken off, which is what catches the light."""
        off = tuple(rnd.random(2))
        if not cut:
            p = np.array([[i, j, l] for i in (-1, 1) for j in (0, 1) for l in (-1, 1)], float) * [w / 2, h, d / 2] + [x, y, z]
            return self.put(p, [[1, 5, 7, 3], [4, 0, 2, 6], [5, 4, 6, 7], [0, 1, 3, 2], [3, 7, 6, 2], [0, 4, 5, 1]], tone, layer, off=off, **k)
        a, b = np.array([w / 2, h / 2, d / 2]), np.array([w / 2, h / 2, d / 2]) - cut
        pts, faces = [], []
        for ax in range(3):
            for s in (-1, 1):
                i, j = (ax + 1) % 3, (ax + 2) % 3
                q = []
                for si, sj in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    c = np.zeros(3)
                    c[ax], c[i], c[j] = s * a[ax], si * b[i], sj * b[j]
                    q.append(len(pts))
                    pts.append(c)
                faces.append(q if s > 0 else q[::-1])
        pts = np.array(pts)
        # The edges and the corners between the six sides.
        from scipy.spatial import ConvexHull
        h_ = ConvexHull(pts)
        t = h_.simplices.copy()
        nn = np.cross(pts[t[:, 1]] - pts[t[:, 0]], pts[t[:, 2]] - pts[t[:, 0]])
        flip = (nn * h_.equations[:, :3]).sum(1) < 0
        t[flip] = t[flip][:, ::-1]
        self.put(pts + [x, y + h / 2, z], t, tone, layer, off=off, **k)

    def lathe(self, rows, sides, tone, layer='none', m=None, **k):
        """Turned on its axis, which goes up: `rows` of (radius, height)."""
        r = np.array(rows, float)
        a = np.arange(sides + 1) / sides * 2 * np.pi
        v = np.stack([np.outer(r[:, 0], np.sin(a)), np.repeat(r[:, 1:2], sides + 1, 1), np.outer(r[:, 0], np.cos(a))], -1).reshape(-1, 3)
        d = np.gradient(r, axis=0)
        n = np.stack([np.outer(d[:, 1], np.sin(a)), np.repeat(-d[:, 0:1], sides + 1, 1), np.outer(d[:, 1], np.cos(a))], -1).reshape(-1, 3)
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        i = np.arange(len(r) * (sides + 1)).reshape(len(r), -1)
        f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(r, axis=0), axis=1))])
        uv = np.stack([np.tile(a, len(r)) * max(0.05, r[:, 0].max()), np.repeat(s, sides + 1)], -1)
        self.put(v, f, tone, layer, m, n, uv, **k)

    def pipe(self, pts, rad, tone, layer='none', sides=6, **k):
        pts = np.array(pts, float)
        rad = np.broadcast_to(rad, len(pts))
        t = np.gradient(pts, axis=0)
        t /= np.linalg.norm(t, axis=1, keepdims=True)
        v, n, uv, up = [], [], [], np.array([0, 1.0, 0]) if abs(t[0][1]) < 0.9 else np.array([1.0, 0, 0])
        run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
        for p, d, r, s in zip(pts, t, rad, run):
            a = np.cross(d, up)
            a /= np.linalg.norm(a)
            up = np.cross(a, d)
            for j in range(sides + 1):
                q = j / sides * 2 * np.pi
                o = a * math.cos(q) + up * math.sin(q)
                v.append(p + o * r)
                n.append(o)
                uv.append([q * rad.max(), s])
        i = np.arange(len(v)).reshape(len(pts), -1)
        f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
        self.put(v, f, tone, layer, None, n, uv, **k)


T = Town()


def front(w, h, d, tone, holes):
    """A wall with its openings, each with the thickness of the wall round it."""
    xs = sorted({-w / 2, w / 2, *[x for a in holes for x in (a[0], a[2])]})
    ys = sorted({0, h, *[y for a in holes for y in (a[1], a[3])]})
    off = tuple(rnd.random(2))
    for x0, x1 in zip(xs, xs[1:]):
        for y0, y1 in zip(ys, ys[1:]):
            if any(a[0] <= x0 and x1 <= a[2] and a[1] <= y0 and y1 <= a[3] for a in holes):
                continue
            T.put([[x0, y0, d], [x1, y0, d], [x1, y1, d], [x0, y1, d]], [[0, 1, 2, 3]], tone, 'plaster', off=off)
    for x0, y0, x1, y1 in holes:
        b = d - 0.2
        q = [[x0, y0, b], [x1, y0, b], [x1, y1, b], [x0, y1, b], [x0, y0, d], [x1, y0, d], [x1, y1, d], [x0, y1, d]]
        T.put(q, [[0, 3, 7, 4], [1, 5, 6, 2], [3, 2, 6, 7], [0, 4, 5, 1]], tone, 'plaster', off=off)
        T.put(q, [[0, 1, 2, 3]], 'dark')


def sheet(x, z0, z1, y0, y1, wide, rusty, k, fine=True):
    """One sheet of zinc: its waves are there, since they are seen against the sky."""
    waves, rows = 6, 2 if fine else 1
    u = np.linspace(0, 1, waves * (4 if fine else 2) + 1)
    v, uv = [], []
    tilt = rnd.uniform(-0.012, 0.012)
    lift = rnd.uniform(0, 0.03) * (rnd.random() < 0.3)
    for j in range(rows + 1):
        t = j / rows
        for a in u:
            v.append([x + (a - 0.5) * wide, y0 + (y1 - y0) * t + 0.017 * math.sin(a * waves * 2 * np.pi) + 0.013 * (k % 2) + tilt * (a - 0.5) + lift * t ** 3, z0 + (z1 - z0) * t + 0.03 * math.sin(k * 7.3) * (t > 0.99)])
            uv.append([a * wide + k * 0.37, t * (z1 - z0) + k * 0.61])
    v = np.array(v)
    i = np.arange(len(v)).reshape(rows + 1, -1)
    f = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    n = np.zeros_like(v)
    n[:, 1] = 1
    n[:, 0] = -np.tile(0.017 * waves * 2 * np.pi / wide * np.cos(u * waves * 2 * np.pi), rows + 1)
    n[:, 2] = -(y1 - y0) / (z1 - z0)
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    T.put(v, f, 'rust' if rusty else 'zinc', 'zinc', n=n, uv=uv)


def tyre(m, tone, r=0.31, w=0.1):
    a = np.linspace(0, 2 * np.pi, 13)[:-1]
    rows = [(r - 0.13, -w * 0.62), (r - 0.10, -w * 0.95), (r - 0.03, -w * 0.98), (r, -w * 0.72), (r + 0.008, -w * 0.3), (r - 0.008, -w * 0.24), (r - 0.008, -w * 0.10), (r + 0.010, -w * 0.05), (r + 0.010, w * 0.05), (r - 0.008, w * 0.10), (r - 0.008, w * 0.24), (r + 0.008, w * 0.3), (r, w * 0.72), (r - 0.03, w * 0.98), (r - 0.10, w * 0.95), (r - 0.13, w * 0.62)]
    T.lathe(rows, 26, tone, 'none', m)


def house(x, z, w, h, d, ry, tone, kind, near):
    T.at = mat(x, 0, z, ry)
    dx, wx = -w * 0.24, w * 0.2
    holes = [(dx - 0.45, 0, dx + 0.45, 2.05), (wx - 0.56, 1.12, wx + 0.56, 2.08)]
    front(w, h, d / 2, tone, holes)
    for a, b, c in ((-w / 2, 0, -np.pi / 2), (w / 2, 0, np.pi / 2), (0, -d / 2, np.pi)):
        l = d if a else w
        # As high as the roof is at each end.
        T.put(np.array([[-l / 2, 0, 0], [l / 2, 0, 0], [l / 2, h, 0], [-l / 2, h, 0]]), [[0, 1, 2, 3]], tone, 'plaster', m=mat(a, 0, b, c), off=tuple(rnd.random(2)))
    # The foot of the wall, in another paint, and the corners with their cement.
    for x0, x1 in ((-w / 2 - 0.02, dx - 0.52), (dx + 0.52, w / 2 + 0.02)):
        T.box((x0 + x1) / 2, 0, d / 2 + 0.02, x1 - x0, 0.36, 0.06, 'plinth', 'plaster')
    T.box(dx, 0, d / 2 + 0.16, 1.25, 0.09, 0.36, 'concrete', 'block', cut=0.015)
    # The door: its frame, a leaf of planks that stands open, and the curtain that moves in the doorway.
    for s in (-1, 1):
        T.box(dx + s * 0.49, 0, d / 2 + 0.015, 0.09, 2.14, 0.09, 'wood', 'wood')
    T.box(dx, 2.05, d / 2 + 0.015, 1.07, 0.09, 0.09, 'wood', 'wood')
    a = np.linspace(0, 1, 26)
    cv = np.array([[dx - 0.40 + 0.72 * u, y, d / 2 - 0.10 + 0.035 * math.sin(u * 34) * (0.5 + 0.5 * (2 - y) / 2) + 0.02 * math.sin(u * 11)] for y in (0.16, 1.1, 1.98) for u in a])
    ci = np.arange(78).reshape(3, 26)
    cn = np.array([[-0.035 * 34 / 0.72 * math.cos(u * 34) * 0.7, 0, 1] for _ in range(3) for u in a])
    T.put(cv, np.stack([ci[:-1, :-1], ci[:-1, 1:], ci[1:, 1:], ci[1:, :-1]], -1).reshape(-1, 4), 'gold' if kind % 2 else 'main', n=cn / np.linalg.norm(cn, axis=1, keepdims=True))
    leaf = T.at
    T.at = leaf @ mat(dx - 0.44, 0.03, d / 2 + 0.04, 0.0) @ mat(0, 0, 0, -np.pi * 0.86)
    T.box(0.41, 0, 0, 0.82, 1.98, 0.045, 'wood', 'wood')
    for y in (0.3, 1.0, 1.6):
        T.box(0.41, y, -0.035, 0.78, 0.1, 0.03, 'wood', 'wood')
    T.at = leaf
    # The window: frame, sill, bars with a pattern, as every one has.
    for s in (-1, 1):
        T.box(wx + s * 0.60, 1.08, d / 2 + 0.01, 0.09, 1.06, 0.07, 'pale', 'wood')
    T.box(wx, 2.08, d / 2 + 0.01, 1.29, 0.09, 0.07, 'pale', 'wood')
    T.box(wx, 1.03, d / 2 + 0.05, 1.36, 0.08, 0.18, 'concrete', 'block', cut=0.012)
    for i in range(6):
        T.box(wx - 0.45 + i * 0.18, 1.12, d / 2 - 0.03, 0.016, 0.96, 0.016, 'pale')
    for y in (1.36, 1.84):
        T.box(wx, y, d / 2 - 0.03, 1.12, 0.016, 0.02, 'pale')
    for i in range(3):
        c = [[wx - 0.36 + i * 0.36 + 0.10 * math.cos(q), 1.60 + 0.10 * math.sin(q), d / 2 - 0.022] for q in np.linspace(0, 2 * np.pi, 13)]
        T.pipe(c, 0.007, 'pale', sides=3)
    # Rafters, and the sheets on them, lower in front.
    drop = 0.13
    y = lambda q: h + 0.10 - math.tan(drop) * q
    for i in range(int(w / 1.1) + 1):
        T.box(-w / 2 + 0.2 + i * (w - 0.4) / int(w / 1.1), 0, 0, 0.07, 0.10, d + 0.62, 'wood', 'wood', m=mat(0, y(0) - 0.06, 0.05, 0, drop))
    for s in (-1, 1):
        T.box(0, y(s * d / 2) - 0.03, s * d / 2, w + 0.3, 0.06, 0.05, 'wood', 'wood')
    k = 0
    for i in range(round(w / 0.5) + 1):
        for z0, z1 in ((-d / 2 - 0.4, 0.15), (-0.1, d / 2 + 0.5)):
            k += 1
            sheet(-w / 2 + i * 0.5, z0, z1, y(z0) + 0.035 + 0.02 * (z0 > -1), y(z1) + 0.035 + 0.02 * (z0 > -1), 0.56, (i * 3 + kind * 5) % 7 == 3 or (k * 5 + kind) % 11 == 2, k + kind * 3, near and z0 > -1)
    # What holds them down in the wind: stones, blocks and a tyre.
    for i in range(5):
        px, pz = (rnd.random() - 0.5) * w * 0.86, (rnd.random() - 0.2) * d * 0.62
        if i < 2:
            T.box(px, y(pz) + 0.07, pz, 0.38, 0.17, 0.17, 'concrete', 'block', cut=0.012)
        else:
            g = np.array(V((0, 0, 0)))
            stone(px, y(pz) + 0.11, pz, 0.12 + 0.05 * rnd.random())
    if kind in (1, 2):
        tyre(mat(w * 0.12, y(d * 0.2) + 0.16, d * 0.2, 0.3, drop), 'black')
    if kind in (0, 3):
        for lx, lz in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
            T.pipe([[w * 0.26 + lx * 0.42, h, lz * 0.42], [w * 0.26 + lx * 0.36, h + 1.0, lz * 0.36]], 0.028, 'zinc', 'none', 5)
        T.box(w * 0.26, h + 0.98, 0, 0.98, 0.05, 0.98, 'wood', 'wood')
        rows = [(0.0, 0), (0.56, 0), (0.585, 0.03)]
        for i in range(6):
            q = 0.07 + i * 0.165
            rows += [(0.60, q), (0.60, q + 0.10), (0.575, q + 0.118), (0.575, q + 0.147)]
        rows += [(0.59, 1.06), (0.50, 1.17), (0.27, 1.27), (0.27, 1.32), (0.20, 1.35), (0, 1.36)]
        T.lathe(rows, 22, 'tankB' if kind else 'tankA', 'none', mat(w * 0.26, h + 1.03, 0))
        T.pipe([[w * 0.26 + 0.62, h + 1.2, 0.1], [w * 0.26 + 0.74, h + 1.15, 0.1], [w * 0.26 + 0.76, h + 0.2, 0.1]], 0.018, 'pale', sides=5)
    else:
        ax = -w * 0.32
        T.pipe([[ax, h, 0], [ax + 0.02, h + 2.35, 0]], 0.018, 'zinc', sides=5)
        for i in range(6):
            q = h + 2.25 - i * 0.14
            T.pipe([[ax - 0.45 + i * 0.055, q, 0.02], [ax + 0.45 - i * 0.055, q, 0.02]], 0.008, 'zinc', sides=4)
    if kind == 2:
        # A dish for the football.
        r = [(0.02, 0.0), (0.16, 0.02), (0.30, 0.07), (0.40, 0.125), (0.41, 0.13)]
        T.lathe(r, 18, 'pale', 'none', mat(w * 0.42, h + 0.62, d * 0.3, 0.5, 0.9))
        T.pipe([[w * 0.42, h, d * 0.3], [w * 0.42, h + 0.62, d * 0.3]], 0.02, 'zinc', sides=5)
    T.at = np.eye(4)


def stone(x, y, z, r, tone='concrete'):
    a = bpy.data.meshes.new('s')
    import bmesh
    b = bmesh.new()
    bmesh.ops.create_icosphere(b, subdivisions=2, radius=1)
    o = V(rnd.random(3) * 50)
    v = np.array([q.co * (1 + 0.42 * noise.noise(q.co * 1.1 + o)) for q in b.verts]) * [1, 0.72, 0.86] * r
    f = np.array([[q.index for q in p.verts] for p in b.faces])
    b.free()
    bpy.data.meshes.remove(a)
    n = v / np.linalg.norm(v, axis=1, keepdims=True)
    T.put(v + [x, y, z], f, tone, 'block', n=n)


def boundary():
    """The wall behind the goal: blocks under the plaster, which show where it broke."""
    w, h, z, d = 25, 1.25, -4.6, 0.26
    n = 50
    x = np.linspace(-w / 2, w / 2, n + 1)
    top = h + np.where(np.abs(x) > 11, 0, 0)
    for side, q in ((1, z + d / 2), (-1, z - d / 2)):
        for y0, y1, tone in ((0, 0.30, 'wallfoot'), (0.30, h, 'wall')):
            v = [[a, b, q + (0.012 if tone == 'wallfoot' else 0) * side] for b in (y0, y1) for a in x]
            i = np.arange(len(v)).reshape(2, -1)
            f = np.stack([i[0, :-1], i[0, 1:], i[1, 1:], i[1, :-1]], -1)
            T.put(v, f if side > 0 else f[:, ::-1], tone, 'plaster')
        T.box(0, 1.06, z + side * (d / 2 + 0.004), w, 0.05, 0.012, 'gold', 'plaster')
    for i in range(20):
        a = -w / 2 + (i + 0.5) * w / 20
        T.box(a, h + rnd.uniform(-0.004, 0.004), z, w / 20 - 0.012, 0.075, 0.38, 'concrete', 'block', cut=0.014)
    for s in (-1, 1):
        T.box(s * (w / 2 + 0.12), 0, z, 0.34, h + 0.18, 0.40, 'wall', 'plaster', cut=0.02)


def van(x, z, ry):
    """The blue and white van that takes everybody everywhere."""
    T.at = mat(x, 0, z, ry)

    def loft(rows, tone, sides=40, sq=0.34, caps=True):
        a = np.arange(sides + 1) / sides * 2 * np.pi
        p = lambda q: np.sign(q) * np.abs(q) ** sq
        r = np.array([(*q, 0)[:4] for q in rows], float)
        v = np.array([[p(np.sin(t)) * w_, y, p(np.cos(t)) * d_ + f_] for y, w_, d_, f_ in r for t in a])
        n = np.array([[np.sign(np.sin(t)) * abs(np.sin(t)) ** (2 - sq) / w_, 0, np.sign(np.cos(t)) * abs(np.cos(t)) ** (2 - sq) / d_] for y, w_, d_, f_ in r for t in a])
        i = np.arange(len(v)).reshape(len(r), -1)
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        T.put(v, np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4), tone, n=n)
        if caps:
            k = len(v)
            T.put(np.concatenate([v, [[0, r[-1][0] + 0.03, r[-1][3]]]]), [[i[-1, j], i[-1, j + 1], k] for j in range(sides)], tone)

    loft([(0.30, 0.80, 2.2), (0.42, 0.85, 2.29), (0.7, 0.87, 2.31), (0.98, 0.87, 2.30), (1.06, 0.86, 2.27)], 'blue', caps=False)
    loft([(1.06, 0.86, 2.27), (1.10, 0.855, 2.25, 0.01), (1.22, 0.85, 2.17, 0.05), (1.8, 0.77, 1.86, 0.22), (1.90, 0.745, 1.80, 0.23), (1.97, 0.68, 1.70, 0.25), (2.0, 0.5, 1.45, 0.25)], 'white')
    # The glass lies just over the white, all the way up.
    at = lambda y: [float(np.interp(y, [1.22, 1.8], q)) for q in ([0.85, 0.77], [2.17, 1.86], [0.05, 0.22])]
    loft([(y, w_ + 0.006, d_ + 0.008, f_) for y in (1.27, 1.45, 1.72) for w_, d_, f_ in [at(y)]], 'glass', caps=False)
    for pz in (-1.05, -0.2, 0.62, 1.4):
        T.box(0, 1.22, pz, 1.755, 0.54, 0.075, 'white')
    for s in (-1, 1):
        for q in (-0.62, 0.36):
            T.box(s * 0.872, 0.42, q, 0.006, 0.62, 0.012, 'dark')
        T.box(s * 0.885, 0.93, 0.28, 0.02, 0.03, 0.14, 'black')
        T.box(s * 0.56, 0.70, -2.27, 0.26, 0.17, 0.08, 'white', cut=0.02)
        T.box(s * 0.70, 0.66, 2.28, 0.13, 0.30, 0.07, 'red', cut=0.015)
        T.box(s * 1.0, 1.22, -1.72, 0.17, 0.20, 0.05, 'black', cut=0.02)
        for wz in (-1.4, 1.35):
            m = mat(s * 0.78, 0.33, wz, 0, 0, np.pi / 2)
            tyre(m, 'black', 0.33, 0.1)
            T.lathe([(0.0, 0.055), (0.07, 0.06), (0.09, 0.03), (0.17, 0.035), (0.205, 0.07)], 16, 'white', 'none', mat(s * 0.80, 0.33, wz, 0, 0, -s * np.pi / 2))
    T.box(0, 0.36, -2.30, 1.56, 0.16, 0.12, 'black', cut=0.03)
    T.box(0, 0.36, 2.30, 1.56, 0.16, 0.12, 'black', cut=0.03)
    T.box(0, 0.60, -2.31, 0.7, 0.12, 0.03, 'black')
    T.at = np.eye(4)


def crates(x, z):
    for (dx, y, dz, ry), tone in zip(((0, 0, 0, 0.1), (0.62, 0, 0.05, -0.2), (0.28, 0.32, 0.02, 0.35)), ('red', 'blue', 'gold')):
        T.at = mat(x + dx, y, z + dz, ry)
        T.box(0, 0.01, 0, 0.48, 0.02, 0.34, tone)
        for s in (-1, 1):
            for l, t in ((0.5, 0), (0.36, 1)):
                m = mat(0, 0, 0, t * np.pi / 2)
                off = s * (0.17 if not t else 0.24)
                for y0 in (0.0, 0.10, 0.20, 0.27):
                    T.box(0, y0, off, l, 0.032, 0.026, tone, m=m)
                for i in range(7 if not t else 5):
                    k = 7 if not t else 5
                    T.box(-l / 2 + 0.02 + i * (l - 0.04) / (k - 1), 0, off, 0.026, 0.30, 0.018, tone, m=m)
    T.at = np.eye(4)


def poles():
    tops = []
    for x, z in ((-6.1, -5.5), (6.4, -5.7), (-12.3, 14.5), (12.4, 15.2)):
        s = 1 if x < 0 else -1
        T.lathe([(0.12, 0), (0.115, 0.5), (0.075, 6.6), (0.0, 6.64)], 12, 'pole', 'wood', mat(x, 0, z))
        T.pipe([[x, 6.25, z], [x + s * 0.35, 6.48, z], [x + s * 0.8, 6.56, z], [x + s * 1.2, 6.55, z]], 0.028, 'pole', sides=6)
        T.lathe([(0.05, 0.22), (0.09, 0.20), (0.12, 0.12), (0.30, 0.0), (0.31, -0.03), (0.26, -0.03), (0.09, 0.09)], 16, 'pole', 'none', mat(x + s * 1.25, 6.34, z))
        T.box(x, 6.18, z, 0.9, 0.07, 0.07, 'pole', 'wood')
        for q in (-0.38, 0, 0.38):
            T.lathe([(0.03, 0), (0.045, 0.02), (0.02, 0.04), (0.04, 0.06), (0.02, 0.09), (0, 0.10)], 8, 'pale', 'none', mat(x + q, 6.25, z))
        tops.append(np.array([x, 6.34, z]))

    def wire(a, b, sag):
        for q in (-0.38, 0.38):
            u = np.linspace(0, 1, 17)[:, None]
            p = a + (b - a) * u + [q, 0, 0]
            p[:, 1:2] -= (sag + 0.12 * q) * 4 * u * (1 - u)
            T.pipe(p, 0.011, 'wire', sides=3, lit=False)
    e = lambda *q: np.array(q, float)
    wire(tops[0], e(-26, 7, -9), 1)
    wire(tops[0], tops[1], 1.5)
    wire(tops[1], tops[3], 1.2)
    wire(tops[0], tops[2], 1.3)
    wire(tops[1], e(30, 7, -8), 1)


def imbondeiro(x, z, tall, fat, seed, k=1.0):
    """Several trunks that grew together, full of water, with bark in folds, and arms that hold up a little green."""
    R = np.random.default_rng(seed)
    ob = []

    def lump(path, rad):
        c = bpy.data.curves.new('c', 'CURVE')
        c.dimensions, c.bevel_depth, c.bevel_resolution, c.use_fill_caps = '3D', 1, 3, True
        s = c.splines.new('POLY')
        s.points.add(len(path) - 1)
        for p, q, r in zip(s.points, path, rad):
            p.co, p.radius = (*q, 1), r
        o = bpy.data.objects.new('c', c)
        bpy.context.collection.objects.link(o)
        ob.append(o)

    def bent(pts, n):
        pts, u = np.array(pts, float), np.linspace(0, len(pts) - 1, n)
        from scipy.interpolate import CubicSpline
        return CubicSpline(np.arange(len(pts)), pts)(u)

    for i in range(5):
        a = 2 * np.pi * i / 5 + R.uniform(-0.4, 0.4)
        o = fat * R.uniform(0.36, 0.52)
        at = lambda f, y: (o * f * math.cos(a), o * f * math.sin(a), y)
        lump(bent([at(1.3, -0.5), at(1.12, 0.5), at(1.0, tall * 0.3), at(0.94, tall * 0.6), at(0.8, tall * 0.85), at(0.62, tall)], 22), np.interp(np.linspace(0, 1, 22), [0, 0.12, 0.35, 0.7, 0.9, 1], fat * np.array([0.92, 0.70, 0.62, 0.60, 0.50, 0.34]) * R.uniform(0.86, 1.12)))
    lump(bent([(0, 0, -0.5), (0, 0, tall * 0.4), (0, 0, tall * 0.98)], 12), np.linspace(fat * 0.8, fat * 0.42, 12))
    for i in range(8):
        a = 2 * np.pi * i / 8 + R.uniform(-0.3, 0.3)
        lump(bent([(fat * 0.6 * math.cos(a), fat * 0.6 * math.sin(a), 0.85), (fat * 1.12 * math.cos(a), fat * 1.12 * math.sin(a), 0.18), (fat * 1.8 * math.cos(a + 0.15), fat * 1.8 * math.sin(a + 0.15), -0.22)], 12), np.linspace(fat * 0.30, fat * 0.07, 12))
    limbs, tips = [], []

    def limb(p, a, length, r0, depth):
        a = a / np.linalg.norm(a)
        n = max(4, int(length / 0.28))
        pts, rad = [p], [r0]
        for i in range(n):
            # The higher, the more they lie down: its head is flat.
            a = a + R.normal(0, 0.15, 3) + [0, 0, 0.075 if p[2] < tall + 1.5 else -0.10 * a[2]]
            a /= np.linalg.norm(a)
            p = p + a * length / n
            pts.append(p)
            rad.append(r0 * (1 - 0.42 * (i + 1) / n))
        limbs.append((np.array(pts), np.array(rad), depth))
        if depth == 1:
            tips.append((p, a))
        if depth == 0:
            return
        for _ in range(R.integers(2, 4)):
            s = R.normal(0, 1, 3)
            s -= a * (s @ a)
            s /= np.linalg.norm(s)
            limb(p - a * r0 * 0.3, a * R.uniform(0.5, 1.0) + s * R.uniform(0.55, 1.0), length * R.uniform(0.60, 0.84), rad[-1] * 0.70 * R.uniform(0.85, 1.12), depth - 1)

    for i in range(9):
        a = 2 * np.pi * (i + R.uniform(-0.3, 0.3)) / 9
        limb(np.array([fat * 0.46 * math.cos(a), fat * 0.46 * math.sin(a), tall * R.uniform(0.80, 0.98)]), np.array([math.cos(a), math.sin(a), R.uniform(0.25, 1.1)]), R.uniform(1.25, 1.9), fat * R.uniform(0.19, 0.30), 4)
    for p, r, d in limbs:
        if d >= 3:
            lump(p, r)
    bpy.ops.object.select_all(action='DESELECT')
    for o in ob:
        o.select_set(True)
    bpy.context.view_layer.objects.active = ob[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    o = bpy.context.object
    o.data.remesh_voxel_size = 0.05
    bpy.ops.object.voxel_remesh()
    for kind, more in (('SMOOTH', dict(factor=0.5, iterations=6)),):
        m = o.modifiers.new('m', kind)
        for q, v in more.items():
            setattr(m, q, v)
        bpy.ops.object.modifier_apply(modifier='m')
    n = len(o.data.vertices)
    c, nor = np.empty(n * 3), np.empty(n * 3)
    o.data.vertices.foreach_get('co', c)
    o.data.vertices.foreach_get('normal', nor)
    c, nor = c.reshape(-1, 3), nor.reshape(-1, 3)
    f = np.empty(n)
    for i, (px, py, pz) in enumerate(c):
        a = math.atan2(py, px)
        low = min(1, max(0, 1 - (pz - tall) / 2.5))
        g = 0.075 * noise.noise(V((math.cos(a) * 3.4, math.sin(a) * 3.4, pz * 0.22 + seed))) + 0.036 * noise.noise(V((math.cos(a) * 9, math.sin(a) * 9, pz * 0.55)))
        g += 0.020 * math.sin(pz * 7.5 + 2.2 * noise.noise(V((px * 0.9, py * 0.9, pz * 0.6)))) * low
        g += 0.05 * max(0, noise.noise(V((px, py, pz)) * 0.95 + V((seed, 0, 0))) - 0.28) + 0.016 * noise.noise(V((px, py, pz)) * 5.5)
        f[i] = g * low
    o.data.vertices.foreach_set('co', (c + nor * f[:, None]).reshape(-1))
    o.data.calc_loop_triangles()
    m = o.modifiers.new('d', 'DECIMATE')
    m.ratio = 8500 / len(o.data.loop_triangles)
    bpy.ops.object.modifier_apply(modifier='d')
    o.data.calc_loop_triangles()
    v = np.array([q.co for q in o.data.vertices])
    n = np.array([q.normal for q in o.data.vertices])
    t = np.array([q.vertices for q in o.data.loop_triangles])
    turn = lambda q: np.stack([q[:, 0], q[:, 2], -q[:, 1]], 1)
    T.at = mat(x, 0, z, 0.6, s=k)
    T.put(turn(v), t, 'bark', 'bark', n=turn(n))
    bpy.data.objects.remove(o)
    for p, r, d in limbs:
        if d < 3:
            T.pipe(turn(p), r, 'bark', 'bark', sides=5 if d == 2 else 3, lit=d == 2)
    # Leaves: small hands of five fingers, in tufts at the ends.
    mid = np.array([0, tall + 1.6, 0])
    for p, a in tips:
        p = turn(p[None])[0]
        if p[1] < tall + 0.55:
            continue
        for _ in range(5):
            c = p + R.normal(0, 1, 3) * [0.36, 0.09, 0.36] + [0, 0.10, 0]
            s = R.uniform(0.24, 0.42)
            q = R.normal(0, 1, 3) * [0.7, 1.3, 0.7]
            q /= np.linalg.norm(q)
            u = np.cross(q, [0.3, 1, 0.1])
            u /= np.linalg.norm(u)
            w = np.cross(q, u)
            n = (c - p) * [1.4, 5, 1.4]
            n = n / np.linalg.norm(n) + [0, 0.7, 0]
            n /= np.linalg.norm(n)
            T.put([c - u * s - w * s, c + u * s - w * s, c + u * s + w * s, c - u * s + w * s], [[0, 1, 2, 3]], ['leafA', 'leafB', 'leafC'][R.integers(3)], 'leaf', n=np.repeat(n[None], 4, 0), uv=[[0, 0], [1, 0], [1, 1], [0, 1]], lit=False)
    T.at = np.eye(4)
    print('imbondeiro', len(t), len(tips))


bpy.ops.wm.read_factory_settings(use_empty=True)
walls = ['cream', 'sky', 'rose', 'mint', 'bone', 'lilac']
for q in ((-10.6, -10.6, 7, 3, 4.6, 0.07, 1, 0), (-3.1, -11.7, 6.6, 3.3, 4.6, -0.03, 0, 1), (4.1, -11.1, 5.6, 2.9, 4.4, 0.04, 2, 2), (16.8, -12.8, 7.2, 3.2, 5, -0.12, 4, 3), (-15.6, 1.5, 7, 3, 4.6, 1.52, 2, 1), (-15.9, 10.4, 7.6, 3.3, 4.8, 1.6, 3, 3), (-15.8, 20, 7, 3, 4.6, 1.55, 5, 2), (16.2, 9.6, 7.4, 3.1, 4.6, -1.55, 0, 2), (16.4, 19.2, 7.4, 3.2, 4.6, -1.6, 1, 0)):
    house(*q[:6], walls[q[6]], q[7], q[1] < 0)
boundary()
r = 1.4
for i in range(9):
    for s in (-1, 1):
        if s > 0 and i in (0, 2, 3):
            continue
        tyre(mat(s * 11.25, 0.10 + 0.04 * rnd.random(), 1.4 + i * 3.3 + rnd.random() * 0.4, (rnd.random() - 0.5) * 0.5, 0.06 * rnd.normal(), np.pi / 2 + 0.08 * rnd.normal()), 'tyreA' if i % 2 else 'tyreB')
van(13.3, 2.2, -1.72)
crates(-11.4, 4.6)
crates(9.8, -3.6)
poles()
# A bench by the wall, and a drum for water.
T.at = mat(-10.2, 0, -7.4, 0.07)
for s in (-1, 1):
    T.box(s * 0.7, 0, 0, 0.09, 0.40, 0.30, 'bench', 'wood')
T.box(0, 0.40, 0, 1.7, 0.05, 0.32, 'bench', 'wood', cut=0.008)
T.at = np.eye(4)
rib = [(0, 0), (0.28, 0), (0.29, 0.02), (0.28, 0.04), (0.28, 0.28), (0.295, 0.30), (0.28, 0.32), (0.28, 0.56), (0.295, 0.58), (0.28, 0.60), (0.28, 0.86), (0.29, 0.88), (0.27, 0.88), (0.26, 0.83), (0, 0.83)]
for x, z, tone in ((-0.4, -8.95, 'tankA'), (0.3, -9.05, 'rust')):
    T.lathe(rib, 20, tone, 'none', mat(x, 0, z))
imbondeiro(10.4, -8.4, 4.35, 1.12, 4)

# ---- all of it, as one mesh, and the light on it

pos = np.concatenate([p[0] for p in T.parts])
nor = np.concatenate([p[1] for p in T.parts])
uv = np.concatenate([p[2] for p in T.parts])
of = lambda i: np.concatenate([np.full(len(p[0]), p[i]) for p in T.parts])
layer, tone, lit = of(3), of(4), of(5).astype(bool)
print('triangles', len(pos), 'with light', lit.sum())


def mesh(name, c):
    me = bpy.data.meshes.new(name)
    v = c.reshape(-1, 3)
    key, first, back = np.unique(np.round(v * 2000).astype(int), axis=0, return_index=True, return_inverse=True)
    w = v[first]
    me.from_pydata(np.stack([w[:, 0], -w[:, 2], w[:, 1]], 1).tolist(), [], back.reshape(-1, 3).tolist())
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o, len(me.polygons) == len(c)


s = bpy.context.scene
s.render.engine = 'CYCLES'
s.cycles.device = 'CPU'
s.cycles.samples = SAMPLES
s.cycles.use_denoising = True
s.cycles.max_bounces = 3
town, whole = mesh('town', pos[lit])
assert whole, 'a face was lost'
leaves = lit == 0
air, _ = mesh('air', pos[(layer == LAYERS.index('leaf')) | (leaves & (tone == TONES.index('bark')))])
air.data.flip_normals()


def plain(o, img=None):
    m = bpy.data.materials.new(o.name)
    m.use_nodes = True
    n = m.node_tree.nodes
    n.clear()
    d, e = n.new('ShaderNodeBsdfDiffuse'), n.new('ShaderNodeOutputMaterial')
    d.inputs[0].default_value = (0.62, 0.62, 0.62, 1)
    m.node_tree.links.new(d.outputs[0], e.inputs[0])
    if o.name == 'air':
        # A tuft is half air.
        t, x = n.new('ShaderNodeBsdfTransparent'), n.new('ShaderNodeMixShader')
        x.inputs[0].default_value = 0.42
        m.node_tree.links.new(t.outputs[0], x.inputs[1])
        m.node_tree.links.new(d.outputs[0], x.inputs[2])
        m.node_tree.links.new(x.outputs[0], e.inputs[0])
    if img:
        i = n.new('ShaderNodeTexImage')
        i.image = img
        n.active = i
    o.data.materials.append(m)


bpy.context.view_layer.objects.active = town
town.select_set(True)
town.data.uv_layers.new(name='light')
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0006, area_weight=0.0, correct_aspect=False, scale_to_bounds=False)
bpy.ops.object.mode_set(mode='OBJECT')
lm = np.empty(len(town.data.loops) * 2)
town.data.uv_layers[0].data.foreach_get('uv', lm)
lm = lm.reshape(-1, 3, 2)
print('the light has its place')
# The earth, which gets the light of all this and gives a little back. The goal is there for its shadow only.
bpy.ops.mesh.primitive_plane_add(size=1)
ground = bpy.context.object
ground.name = 'ground'
ground.data.transform(__import__('mathutils').Matrix.Diagonal((32, 40, 1, 1)))
ground.location = (0, -11, 0)
bpy.ops.object.transform_apply()
rods = [((-2.5, 0, 0), (-2.5, 2.15, 0), 0.055), ((2.5, 0, 0), (2.5, 2.15, 0), 0.055), ((-2.6, 2.1, 0), (2.6, 2.1, 0), 0.055)]
for q in (-2.5, 2.5):
    rods += [((q, 2.1, 0), (q, 0.02, -1.7), 0.028), ((q, 0.02, 0), (q, 0.02, -1.7), 0.022)]
G = Town()
for a, b, r in rods:
    G.pipe([a, tuple((np.array(a) + b) / 2), b], r, 'white', sides=8)
goal, _ = mesh('goal', np.concatenate([p[0] for p in G.parts]))
plain(goal)
plain(air)
SIZE = 2048
pic = {n: bpy.data.images.new(n, SIZE, SIZE, float_buffer=True) for n in ('town', 'ground')}
plain(town, pic['town'])
plain(ground, pic['ground'])
w = s.world = bpy.data.worlds.new('w')
w.use_nodes = True
back = w.node_tree.nodes['Background']


def lamp(d, power, wide):
    l = bpy.data.lights.new('l', 'SUN')
    l.energy, l.angle = power, wide
    o = bpy.data.objects.new('l', l)
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = V((d[0], -d[2], d[1])).normalized().to_track_quat('Z', 'Y')
    bpy.context.collection.objects.link(o)
    return o


def bake(o, filt):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type='DIFFUSE', pass_filter=filt, margin=6)
    a = np.empty(SIZE * SIZE * 4, 'f')
    pic[o.name].pixels.foreach_get(a)
    return a.reshape(SIZE, SIZE, 4)[::-1, :, 0].copy()


def all_of(o):
    # What comes from the sky and from the side of the eye, with what the walls and the earth give back.
    back.inputs[0].default_value, back.inputs[1].default_value = (1, 1, 1, 1), 0.72
    f = lamp((6, 9, 20), 1.25, 0.9)
    sky = bake(o, {'DIRECT', 'INDIRECT'})
    bpy.data.objects.remove(f)
    back.inputs[1].default_value = 0
    out = [sky]
    was = s.cycles.samples
    s.cycles.samples = max(16, SAMPLES // 3)
    for d in ((-0.3, 0.44, -0.9), (0.34, 0.8, -0.5)):
        f = lamp(d, 1.0, 0.035)
        out.append(bake(o, {'DIRECT'}))
        bpy.data.objects.remove(f)
    s.cycles.samples = was
    return np.stack(out, -1)


from PIL import Image
from scipy.ndimage import gaussian_filter
for o in (ground, town):
    a = all_of(o)
    print(o.name, 'light', [np.percentile(a[..., i], (5, 50, 95, 99.5)).round(3).tolist() for i in range(3)])
    np.save(f'{OUT}/light-{o.name}.npy', a.astype('f2'))
np.savez(f'{OUT}/town.npz', pos=pos, nor=nor, uv=uv, layer=layer, tone=tone, lit=lit, lm=lm)
print('done')
