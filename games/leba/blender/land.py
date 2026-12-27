"""
The mountain: the way down Serra da Leba, not surveyed but drawn after it. y is up, z goes down the slope, metres.

    python land.py --out DIR [--look PNG]
"""
import sys, json, math
sys.path.insert(0, __file__.rsplit('/', 1)[0])
import numpy as np
from scipy.spatial import cKDTree, Delaunay
from scipy.ndimage import gaussian_filter1d
from noise import land

ARG = dict(zip(sys.argv[1::2], sys.argv[2::2]))
SUN = np.array([-0.56, 0.185, 0.60])
SUN = SUN / np.linalg.norm(SUN)

WAY = [(-330, -52), (-250, -44), (-150, -30), (-50, -34), (60, -52), (160, -44), (238, -14), (276, 26), (270, 62), (232, 80), (150, 78), (50, 90), (-50, 82), (-140, 98), (-196, 118), (-206, 146), (-176, 166), (-90, 162), (10, 172), (110, 162), (190, 178), (232, 200), (234, 230), (200, 248), (110, 242), (20, 256), (-60, 262), (-96, 286), (-86, 316), (-40, 330), (50, 326), (140, 342), (214, 378), (250, 436), (236, 500), (180, 540), (100, 552), (30, 576), (-14, 624), (-22, 690), (10, 748), (76, 784), (160, 800), (250, 806), (340, 806), (430, 800)]


def track(step=2.0):
    P = np.array(WAY, float)
    out = []
    n = len(P)
    for i in range(n - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, n - 1)]
        for k in range(40):
            t = k / 40
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3))
    out = np.array(out + [P[-1]])
    for _ in range(3):  # no corner sharper than a car can take
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(out, axis=0), axis=1))]
        s = np.arange(0, d[-1], step)
        out = np.stack([np.interp(s, d, out[:, 0]), np.interp(s, d, out[:, 1])], 1)
        out = np.stack([gaussian_filter1d(out[:, k], 3.0, mode='nearest') for k in (0, 1)], 1)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(out, axis=0), axis=1))]
    s = np.arange(0, d[-1], step)
    return np.stack([np.interp(s, d, out[:, 0]), np.interp(s, d, out[:, 1])], 1)


def slope(x, z):
    """The mountain before anybody made a road on it."""
    h = np.interp(z, [-2200, -500, -120, -40, 20, 100, 180, 250, 330, 420, 560, 800, 1100, 2600], [250, 190, 158, 152, 146, 122, 97, 74, 52, 35, 17, 6, 0, -30])
    h = h + 16 * land(x, z, 260, 3, 4)
    return h


road = track()
N = len(road)
t = np.gradient(road, axis=0)
t /= np.linalg.norm(t, axis=1, keepdims=True)
side = np.stack([-t[:, 1], t[:, 0]], 1)  # to the right of whoever drives: x is right of -z
turn = np.gradient(np.unwrap(np.arctan2(t[:, 1], t[:, 0]))) / 2.0
turn = gaussian_filter1d(turn, 3)
high = gaussian_filter1d(slope(road[:, 0], road[:, 1]), 36, mode='nearest')
high = np.minimum.accumulate(high + np.linspace(0, 0.02 * N, N)) - np.linspace(0, 0.02 * N, N)  # never up by much
high = gaussian_filter1d(high, 9, mode='nearest')
WIDE = 4.3
if __name__ == '__main__':
    print('road', N * 2, 'm, drop', round(high[0] - high[-1]), 'tightest', round(1 / np.abs(turn).max(), 1), 'steepest', round(np.abs(np.gradient(high) / 2).max(), 3))
tree = cKDTree(road)
bank = np.clip(turn * 2.2, -0.075, 0.075)


def height(x, z):
    q = np.stack([x, z], -1)
    d, i = tree.query(q, k=40)
    w = np.exp(-(d - d[:, :1]) / 1.6)
    w /= w.sum(1, keepdims=True)
    # how far to the side of the nearest place, and on which side
    near = i[:, 0]
    off = ((q - road[near]) * side[near]).sum(1)
    hr = (high[i] * w).sum(1) + np.clip(off, -5, 5) * (bank[i] * w).sum(1)
    raw = slope(x, z)
    up = raw - hr
    d0 = d[:, 0]
    # A cut in the rock where the mountain is over the road, a bank of earth where it is under.
    reach = np.where(up > 0, 7.5 + np.abs(up) * 0.30, 12 + np.abs(up) * 0.9)
    k = np.clip((d0 - WIDE - 1.0) / reach, 0, 1)
    k = k * k * (3 - 2 * k)
    rough = np.clip((d0 - WIDE - 1.6) / 7, 0, 1)
    steep = np.clip(up / 9, 0, 1)
    rock = (land(x, z, 21, 11, 5, 0.55, True) - 0.45) * (3.4 + 7 * steep) + land(x, z, 6.5, 31, 3) * 1.0
    # ledges, as in rock that lies in layers
    h = hr * (1 - k) + raw * k + rock * rough * (0.35 + 0.65 * steep + 0.4 * np.clip((d0 - 40) / 80, 0, 1))
    led = 3.1
    f = h / led + 0.35 * land(x, z, 40, 71, 2)
    stair = (np.floor(f) + np.clip((f - np.floor(f) - 0.32) / 0.36, 0, 1) - 0.35 * land(x, z, 40, 71, 2)) * led
    h = h + (stair - h) * 0.62 * steep * rough
    h = np.where(d0 < WIDE + 1.0, hr - 0.07, np.maximum(h, np.where(d0 < WIDE + 2.4, hr - 0.4, -999)))
    far = np.clip((d0 - 160) / 500, 0, 1)
    return h + far * 120 * np.maximum(0, land(x, z, 620, 91, 3, 0.42, True) - 0.30), d0, off, near, up


if __name__ == '__main__':
    r = np.random.default_rng(5)
    pts = []
    for off in (4.4, 5.3, 6.4, 7.7, 9.2, 11.0, 13.2, 16, 19.5, 24, 30):
        step = 1 if off < 14 else 2
        for s in (1, -1):
            k = np.arange(int(off * 3) % 2, N, step)
            p = road[k] + side[k] * s * off
            if off > 5:
                p = p + r.uniform(-0.5, 0.5, p.shape) * min(1.2, off * 0.10)
            d, _ = tree.query(p)
            pts.append(p[d > off - 0.55])
    cx, cz = 60, 360
    for cell, lo, hi, box in ((7, 30, 85, 620), (17, 85, 420, 800), (60, 420, 1700, 1900)):
        g = np.arange(-box, box, cell)
        X, Z = np.meshgrid(g + cx, g + cz)
        p = np.stack([X.ravel(), Z.ravel()], 1) + r.uniform(-0.38, 0.38, (X.size, 2)) * cell
        d, _ = tree.query(p)
        pts.append(p[(d > lo) & (d <= hi)])
    pts = np.concatenate(pts)
    tri = Delaunay(pts).simplices
    h, d0, off, near, up = height(pts[:, 0], pts[:, 1])
    # Far away the points are few, and one that stands out alone is a pyramid: each comes nearer to those around it.
    calm = np.clip((d0 - 45) / 90, 0, 0.85)
    for _ in range(5):
        total, n_ = np.zeros(len(h)), np.zeros(len(h))
        for i, j in ((0, 1), (1, 2), (2, 0)):
            for p, q in ((i, j), (j, i)):
                np.add.at(total, tri[:, p], h[tri[:, q]])
                np.add.at(n_, tri[:, p], 1)
        h = h + (total / np.maximum(n_, 1) - h) * calm
    pos = np.stack([pts[:, 0], h, pts[:, 1]], 1)
    a, b, c = pos[tri[:, 0]], pos[tri[:, 1]], pos[tri[:, 2]]
    n = np.cross(b - a, c - a)
    flip = n[:, 1] < 0
    tri[flip] = tri[flip][:, ::-1]
    n[flip] *= -1
    # nothing is drawn under the road
    mid = (pts[tri[:, 0]] + pts[tri[:, 1]] + pts[tri[:, 2]]) / 3
    long = np.max([np.linalg.norm(pts[tri[:, i]] - pts[tri[:, (i + 1) % 3]], axis=1) for i in range(3)], 0)
    keep = (tree.query(mid)[0] > WIDE - 0.4) & (long < 260)
    tri, n = tri[keep], n[keep]
    vn = np.zeros_like(pos)
    for k in range(3):
        np.add.at(vn, tri[:, k], n)
    vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-9
    print('land', len(pos), 'points', len(tri), 'triangles')

    # how much sky and how much sun gets there
    import bpy  # noqa: F401  mathutils comes with it
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector

    ex, ez = side[:, 0] * WIDE, side[:, 1] * WIDE
    rv = np.concatenate([np.stack([road[:, 0] + ex * s, high + bank * WIDE * s - 0.1, road[:, 1] + ez * s], 1) for s in (-1, 1)])
    rt = [(i, i + 1, N + i) for i in range(N - 1)] + [(i + 1, N + i + 1, N + i) for i in range(N - 1)]
    bvh = BVHTree.FromPolygons([tuple(p) for p in pos] + [tuple(p) for p in rv], [tuple(int(k) for k in q) for q in tri] + [tuple(len(pos) + k for k in q) for q in rt])
    G = (1 + 5**0.5) / 2
    dome = [(math.cos(2 * math.pi * k / G) * math.sqrt(1 - y * y), y, math.sin(2 * math.pi * k / G) * math.sqrt(1 - y * y)) for k, y in ((k, 1 - (k + 0.5) / 26) for k in range(26))]

    def light(p, nor, lift=0.35):
        o = Vector(p) + Vector(nor) * lift
        got = all_ = 0
        for d in dome:
            w = d[0] * nor[0] + d[1] * nor[1] + d[2] * nor[2]
            if w <= 0.02:
                continue
            all_ += w
            hit = bvh.ray_cast(o, Vector(d), 130)[3]
            got += w * (1 if hit is None else min(1, hit / 130) ** 0.6 * 0.55)
        sun = 0
        for j in ((0, 0), (0.02, 0.01), (-0.02, 0.012), (0.0, -0.02)):
            d = Vector((SUN[0] + j[0], SUN[1] + j[1], SUN[2])).normalized()
            sun += bvh.ray_cast(o, d, 900)[0] is None
        return got / (all_ or 1), sun / 4

    close = d0 < 420
    lit = np.array([light(p, q) if c else (0.9, 1.0) for p, q, c in zip(pos.tolist(), vn.tolist(), close)])
    # along the road, five across
    across = np.linspace(-1, 1, 5)
    rl = np.array([[light((road[i, 0] + ex[i] * u, high[i] + bank[i] * WIDE * u, road[i, 1] + ez[i] * u), (0, 1, 0), 0.25) for u in across] for i in range(N)])

    # ── what stands on it ──────────────────────────────────────────────────
    r = np.random.default_rng(44)
    KINDS = ['cliff-a', 'cliff-b', 'boulder-a', 'boulder-b', 'boulder-c', 'baobab-a', 'baobab-b', 'acacia-a', 'acacia-b', 'bush-a', 'bush-b', 'bush-c', 'bush-d', 'grass-a', 'grass-b']
    put = []

    def ground(x, z):
        """The drawn ground, straight down."""
        hit = bvh.ray_cast(Vector((float(x), 600.0, float(z))), Vector((0, -1, 0)), 1500)
        return (hit[0].y, hit[1]) if hit[0] else (None, None)

    def clear_of(x, z, room):
        return tree.query([x, z])[0] > room

    def stand(kind, x, z, size, yaw, sink=0.0, room=0.0, lit=None):
        if room and not clear_of(x, z, room):
            return False
        y, nor = ground(x, z)
        if y is None:
            return False
        s, u = light((x, y, z), (0, 1, 0), 0.9)
        put.append((KINDS.index(kind), x, y - sink * size, z, yaw, size, s, u))
        return True

    # how high the ground is to each side of the road, 9 m out
    rise = np.array([[(ground(*(road[i] + side[i] * s * 9.0))[0] or high[i]) - high[i] for s in (-1, 1)] for i in range(N)])
    drop = np.array([[(ground(*(road[i] + side[i] * s * 13.0))[0] or high[i]) - high[i] for s in (-1, 1)] for i in range(N)])
    # scanned rock against the cuts, one beside the other and never quite the same
    for k, s in ((0, -1), (1, 1)):
        i = 6
        while i < N - 6:
            tall = rise[i, k]
            if tall > 1.7:
                big = tall > 2.7 and r.random() < 0.62
                size = r.uniform(0.52, 0.78) if big else r.uniform(0.62, 1.0) * min(1.0, 0.45 + tall * 0.14)
                deep = (3.3 if big else 2.2) * size
                off = s * (WIDE + 1.35 + deep)
                x, z = road[i] + side[i] * off
                face = math.atan2(side[i, 0] * -s, side[i, 1] * -s)  # its front looks at the road
                if clear_of(x, z, WIDE + 1.2 + deep * 0.8):
                    stand('cliff-b' if big else 'cliff-a', x, z, size, face + r.normal(0, 0.12), 0.12 + (0.10 if big else 0.05))
                i += int((20.2 if big else 8.3) * size * 0.40)
            else:
                i += 3
    for _ in range(620):
        i = r.integers(4, N - 4)
        s = r.choice([-1, 1])
        off = WIDE + 1.6 + r.exponential(7.0)
        x, z = road[i] + side[i] * s * off
        k = r.choice(['boulder-a', 'boulder-b', 'boulder-c'], p=[0.30, 0.30, 0.40])
        size = r.uniform(0.35, 0.8) if off < 8 else r.uniform(0.6, 2.3)
        stand(k, x, z, size, r.uniform(0, 6.28), 0.14, WIDE + 0.9 + size)
    # imbondeiros: where a bend opens, so that one drives towards them, and some alone on the slope
    seen = 0
    for i in range(20, N - 20, 7):
        if abs(turn[i]) > 0.020 and r.random() < 0.75 or r.random() < 0.13:
            s = -np.sign(turn[i]) if abs(turn[i]) > 0.006 else r.choice([-1, 1])
            off = r.uniform(10.5, 20)
            x, z = road[i] + side[i] * s * off
            if all(math.hypot(x - q[1], z - q[3]) > 13 for q in put if q[0] in (5, 6)):
                seen += stand(r.choice(['baobab-a', 'baobab-b']), x, z, r.uniform(0.85, 1.25), r.uniform(0, 6.28), 0.05, WIDE + 5)
    print('imbondeiros', seen)
    for n, kinds, lo, spread, (a, b), sink, room in ((190, ['acacia-a', 'acacia-b'], 9, 34, (0.8, 1.35), 0.02, 9), (780, ['bush-a', 'bush-b', 'bush-d'], WIDE + 1.9, 13, (0.55, 1.25), 0.02, WIDE + 1.6), (420, ['bush-c'], WIDE + 1.3, 6, (0.5, 1.2), 0.02, WIDE + 1.0)):
        for _ in range(n):
            i = r.integers(3, N - 3)
            x, z = road[i] + side[i] * r.choice([-1, 1]) * (lo + r.exponential(spread))
            stand(r.choice(kinds), x, z, r.uniform(a, b), r.uniform(0, 6.28), sink, room)
    # straw grows in patches along the edge
    patch = land(road[:, 0], road[:, 1], 24, 88, 3)
    for _ in range(15000):
        i = r.integers(2, N - 2)
        s = r.choice([-1, 1])
        if r.random() > 0.38 + 1.3 * patch[i] * s:
            continue
        off = WIDE + 0.55 + r.exponential(3.6)
        x, z = road[i] + side[i] * s * off + r.uniform(-1, 1, 2)
        stand('grass-a' if r.random() < 0.6 else 'grass-b', x, z, r.uniform(0.55, 1.35), r.uniform(0, 6.28), 0.02, WIDE + 0.40)
    put.sort(key=lambda q: q[0])
    things = np.array(put, '<f4')
    print('things', len(things), {k: int((things[:, 0] == i).sum()) for i, k in enumerate(KINDS)})
    fall = ''.join(str(int(drop[i, 0] < -1.6) + 2 * int(drop[i, 1] < -1.6)) for i in range(N))

    out = ARG['--out']
    lo, hi = pos.min(0), pos.max(0)
    q = np.round((pos - lo) / (hi - lo) * 65535).astype('<u2')
    nn = np.round(vn * 127).astype('i1')
    # near: how close to the road. up: rock of a cut, or earth.
    info = np.stack([lit[:, 0], lit[:, 1], np.clip(1 - (d0 - WIDE) / 14, 0, 1), np.clip(up / 12, 0, 1)], 1)
    info = np.round(info * 255).astype('u1')
    # chunks, so that what is behind is not drawn
    cell = 230
    cid = (np.floor((mid[keep][:, 0] + 2000) / cell).astype(int) * 64 + np.floor((mid[keep][:, 1] + 2000) / cell).astype(int))
    order = np.argsort(cid, kind='stable')
    tri, cid = tri[order], cid[order]
    starts = np.r_[0, np.flatnonzero(np.diff(cid)) + 1, len(cid)]
    chunks = [[int(a) * 3, int(b - a) * 3] for a, b in zip(starts, starts[1:])]
    blob = b''.join([q.tobytes(), nn.tobytes(), info.tobytes(), b'\0' * (-(q.nbytes + nn.nbytes + info.nbytes) % 4), tri.astype('<u4').tobytes(), things.tobytes()])
    open(f'{out}/land.bin', 'wb').write(blob)
    way = {
        'step': 2, 'wide': WIDE, 'sun': SUN.round(4).tolist(), 'points': len(pos), 'triangles': len(tri), 'lo': lo.round(3).tolist(), 'hi': hi.round(3).tolist(), 'chunks': chunks,
        'fall': fall, 'things': KINDS, 'count': len(things),
        'x': road[:, 0].round(2).tolist(), 'y': high.round(3).tolist(), 'z': road[:, 1].round(2).tolist(), 'bank': bank.round(4).tolist(), 'turn': turn.round(5).tolist(),
        'sky': (rl[:, :, 0].min(1) * 99).round().astype(int).tolist(), 'lit': [''.join(str(int(round(v * 9))) for v in row) for row in rl[:, :, 1]],
    }
    json.dump(way, open(f'{out}/way.json', 'w'), separators=(',', ':'))
    np.savez(f'{out}/land.npz', pos=pos, tri=tri, vn=vn, d0=d0, off=off, near=near, up=up, lit=lit)
    print('sun on the road', round(float(rl[:, :, 1].mean()), 2))
