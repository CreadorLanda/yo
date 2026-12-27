"""Makes what the game brings of the dolls: `dolls.bin`, the shapes, and `sewn.webp`, the bumps of the cloth and its thread.

    python export.py OUT

Each doll is the one body and the hair that goes on it, each in four sizes. They stand with the arms down, as the bones of the
kit of worlds do (sdk/world/src/seen/rig.ts), and every point knows which of those it goes with."""
import json
import struct
import sys
import bpy
import numpy as np
from PIL import Image
import doll
import hair
from cloth import TAU, smooth, stitches

out = sys.argv[1]
W, H = 2048, 1536 * 2
K = 2                       # Points of the picture for each one of the boxes in doll.py.
UP = 1.12                   # The dolls were drawn a little small.
B = dict(root=0, spine=1, chest=2, head=3, upper=4, fore=5, hand=6, thigh=20, shin=21, foot=22, hairBack=28, hairLeft=29, hairRight=30, hairTop=31)
IS = dict(skin=0, shirt=1, shorts=2, trim=3, shoe=4, sole=5, hair=6, bead=7, wrap=8, cap=9, head=10)
SHOULDER, ELBOW, WRIST = 0.15, 0.335, 0.475
SX, SY = 0.165, 0.705
HIP, HIPY, ANKLE = doll.HIP, 0.345, 0.085

P = doll.body()
DOWN = doll.turn('z', -90)
ARM = np.array([SX, SY + SHOULDER, 0])
doll.PLACE.update({
    'arm': (DOWN, ARM), 'sleeve': (DOWN, ARM),
    'thumb': (DOWN @ doll.turn('x', 78) @ doll.turn('z', -42), ARM + DOWN @ np.array([0.485, 0.02, 0.045])),
})


# ---- which bones

def two(a, b, t):
    t = np.clip(t, 0, 1)
    return np.stack([np.full_like(t, a), np.full_like(t, b)], -1), np.stack([1 - t, t], -1)


def bones(name, p, side):
    """For each point: two bones, and how much of each. `side`: 1 the left, -1 the right."""
    x, y, z = p.T
    a, l = (0, 0) if side > 0 else (8, 4)
    if name in ('head', 'ear', 'nose') or name.startswith('hair:'):
        return two(B['head'], B['head'], 0 * y)
    if name == 'neck':
        return two(B['chest'], B['head'], smooth(0.77, 0.80, y))
    if name == 'shirt':
        i, w = two(B['spine'], B['chest'], smooth(0.50, 0.66, y))
        j, v = two(B['root'], B['spine'], smooth(0.36, 0.52, y))
        low = y < 0.51
        return np.where(low[:, None], j, i), np.where(low[:, None], v, w)
    if name == 'shorts':
        # Low at the sides the cloth goes along with the thighs, or it would open where the legs come out.
        i, w = two(B['root'], 0, 0.6 * smooth(0.40, 0.31, y) * smooth(0.02, 0.08, np.abs(x)))
        i[:, 1] = np.where(x > 0, B['thigh'], B['thigh'] + 4)
        return i, w
    if name in ('arm', 'sleeve', 'thumb'):
        t = SHOULDER + SY - y
        if name == 'sleeve':
            return two(B['chest'], B['upper'] + a, smooth(0.10, 0.165, t))
        if name == 'thumb':
            return two(B['hand'] + a, B['hand'] + a, 0 * y)
        i, w = two(B['upper'] + a, B['fore'] + a, smooth(ELBOW - 0.05, ELBOW + 0.05, t))
        j, v = two(B['fore'] + a, B['hand'] + a, smooth(WRIST - 0.03, WRIST + 0.03, t))
        low = t > (ELBOW + WRIST) / 2
        return np.where(low[:, None], j, i), np.where(low[:, None], v, w)
    if name == 'leg-cloth':
        i, w = two(B['thigh'] + l, B['root'], 0.15 + 0.55 * smooth(0.27, 0.35, y))
        return i, w
    if name == 'leg':
        return two(B['shin'] + l, B['thigh'] + l, smooth(0.17, 0.26, y))
    if name == 'sock':
        return two(B['foot'] + l, B['shin'] + l, smooth(0.09, 0.15, y))
    return two(B['foot'] + l, B['foot'] + l, 0 * y)


# ---- the picture

sheet = np.zeros((H, W, 3))
sheet[...] = (0.5, 0.5, 0.0)
line = np.linspace(0, 1, 400)
p = P['shirt']
THREAD = {
    'shirt': [dict(path=[(x, 0.245) for x in line], each=0.026, long=0.015), dict(path=[(0.25 + x, y) for x, y in hair.square(0.19 / 1.36, 0.40, 0.095 / p.long, 0.40)], each=0.019, long=0.012)],
    'sleeve': [dict(path=[(x, 0.58) for x in line], each=0.024, long=0.013)],
    'leg-cloth': [dict(path=[(x, 0.43) for x in line], each=0.024, long=0.013)],
    'shoe': [dict(path=[(0.25 + a, 0.4 + (np.cos(a * TAU) - 0.62) / 0.45) for a in np.linspace(-0.125, 0.125, 60) if 0.3 < 0.4 + (np.cos(a * TAU) - 0.62) / 0.45 < 0.9], each=0.017, long=0.011)],
    'head': [dict(path=[(s, y) for y in line * 0.42 + 0.56], each=0.024, long=0.024, across=True) for s in (0.0, 0.5)],
}


def sew_on(piece, w, h, each, long, path, across=False, thick=0.0034):
    """Thread, as a picture: which points are under it, and how high it stands there."""
    q = np.array(path)
    g, _ = piece.at(q[:, 0], np.clip(q[:, 1], 1e-3, 1 - 1e-3))
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(g, axis=0), axis=1))])
    high = np.zeros((h, w))
    U, V = (np.arange(w) + 0.5) / w, (np.arange(h) + 0.5) / h
    for c in np.arange(each / 2, d[-1], each):
        u, v = np.interp(c, d, q[:, 0]), np.interp(c, d, q[:, 1])
        r = piece.around(v)
        e = 1e-3
        t = np.array([np.interp(c + e, d, q[:, 0]) - np.interp(c - e, d, q[:, 0]), np.interp(c + e, d, q[:, 1]) - np.interp(c - e, d, q[:, 1])]) * [r, piece.long]
        t /= max(1e-9, np.linalg.norm(t))
        if across:
            t = np.array([t[1], -t[0]]) + t * 0.25
            t /= np.linalg.norm(t)
        i = np.abs((U - u + 0.5) % 1 - 0.5) * r < long
        j = np.abs(V - v) * piece.long < long
        X, Y = np.meshgrid(((U[i] - u + 0.5) % 1 - 0.5) * r, (V[j] - v) * piece.long)
        a = np.abs(X * t[0] + Y * t[1])
        b = np.abs(-X * t[1] + Y * t[0])
        k = np.hypot(np.maximum(a - long / 2 + thick, 0), b) / thick
        high[np.ix_(j, i)] = np.maximum(high[np.ix_(j, i)], np.sqrt(np.clip(1 - k * k, 0, 1)))
    return high


for name, q in P.items():
    x, y, w, h = (v * K for v in q.box)
    n, _ = q.bumps(w, h)
    t = np.zeros((h, w))
    for s in THREAD.get(name, []):
        t = np.maximum(t, sew_on(q, w, h, **s))
    if name in THREAD:
        z = t * 0.0026
        r = q.around((np.arange(h) + 0.5) / h)[:, None]
        n = n + np.stack([-(np.roll(z, -1, 1) - np.roll(z, 1, 1)) * w / 2 / r, -np.gradient(z, axis=0) * h / q.long, 0 * z], -1)
        n /= np.linalg.norm(n, axis=-1, keepdims=True)
    # What is outwards for the cloth is seen along u and v as they are on the shape.
    sheet[y:y + h, x:x + w, 0] = n[..., 0] * 0.5 + 0.5
    sheet[y:y + h, x:x + w, 1] = n[..., 1] * 0.5 + 0.5
    sheet[y:y + h, x:x + w, 2] = np.clip(t * 1.6, 0, 1)
Image.fromarray((sheet * 255 + 0.5).astype(np.uint8)).save(f'{out}/sewn.webp', quality=86, method=6)


# ---- the shapes

bpy.ops.wm.read_factory_settings(use_empty=True)


def shape(v, f, share):
    """With so much of its triangles. Points that lie on one another are one."""
    me = bpy.data.meshes.new('m')
    me.from_pydata(np.asarray(v, float).tolist(), [], [tuple(int(i) for i in q) for q in f])
    o = bpy.data.objects.new('m', me)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    m = o.modifiers.new('w', 'WELD')
    m.merge_threshold = 1e-4
    if share < 1:
        m = o.modifiers.new('d', 'DECIMATE')
        m.ratio = share
    m = o.modifiers.new('t', 'TRIANGULATE')
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    me = o.data
    a = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', a)
    n = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('normal', n)
    t = np.array([p.vertices[:] for p in me.polygons])
    bpy.data.objects.remove(o)
    return a.reshape(-1, 3), n.reshape(-1, 3), t


def lying(piece, nu, nv, name, side):
    """A piece of cloth as a sheet of points: its seam has points on both of its sides, for the picture on it."""
    u, v = piece.grid(nu, nv)
    p, n = piece.at(u, v)
    q = np.stack([(i * (nu + 1) + j + np.array([[0, 1, nu + 2], [0, nu + 2, nu + 1]])) for i in range(nv - 1) for j in range(nu)]).reshape(-1, 3)
    p, n = p.reshape(-1, 3), n.reshape(-1, 3)
    # As the shape is, with what is sewn on it.
    g = p.reshape(nv, nu + 1, 3)
    du = np.roll(g[:, :-1], -1, 1) - np.roll(g[:, :-1], 1, 1)
    du = np.concatenate([du, du[:, :1]], 1)
    dv = np.gradient(g, axis=0)
    m = np.cross(du, dv).reshape(-1, 3)
    long = np.linalg.norm(m, axis=1, keepdims=True)
    m = np.where(long > 1e-9, m / np.maximum(long, 1e-12), n)
    m = np.where(np.sum(m * n, 1, keepdims=True) < 0, -m, m)
    n = m
    R, T = doll.PLACE.get(name, (np.eye(3), np.zeros(3)))
    p, n = p @ R.T + T, n @ R.T
    x, y, w, h = (a * K for a in piece.box)
    uv = np.stack([(x + 1 + u.ravel() * (w - 2)) / W, (y + 1 + v.ravel() * (h - 2)) / H], -1)
    times = max(1, round(float(piece.around(0.5)) / hair.TILE))
    cloth = np.stack([u.ravel() * times, v.ravel() * piece.long / hair.TILE], -1)
    # Faces look outwards.
    a, b, c = p[q[:, 0]], p[q[:, 1]], p[q[:, 2]]
    fn = np.cross(b - a, c - a)
    area = np.linalg.norm(fn, axis=1)
    if np.sum(np.sum(fn * (n[q[:, 0]] + n[q[:, 1]] + n[q[:, 2]]), 1)) < 0:
        q = q[:, ::-1]
    q = q[area > 1e-9]
    if side < 0:
        p, n, q = p * [-1, 1, 1], n * [-1, 1, 1], q[:, ::-1]
    return p, n, uv, cloth, q


SIZES = {  # around and along, near to far
    'head': [(44, 26), (28, 17), (18, 11), (10, 7)], 'shirt': [(36, 18), (22, 11), (14, 7), (8, 4)], 'shorts': [(28, 9), (18, 6), (12, 4), (8, 3)],
    'arm': [(18, 22), (12, 14), (8, 9), (5, 6)], 'shoe': [(26, 12), (18, 8), (12, 5), (7, 4)], 'sole': [(26, 7), (18, 5), (12, 4), None],
    'sleeve': [(20, 9), (14, 6), (9, 4), None], 'leg-cloth': [(20, 9), (14, 6), (9, 4), (6, 3)], 'leg': [(14, 7), (10, 4), (7, 3), (5, 2)], 'sock': [(18, 7), (12, 5), (8, 3), None],
    'neck': [(28, 6), (18, 4), (12, 3), None], 'ear': [(14, 9), (10, 6), (6, 4), None], 'thumb': [(10, 6), (7, 4), None, None],
}


def pack(parts):
    """All of it in one: what the game reads."""
    p, n, uv, cloth, how, bone, much, tri = ([] for _ in range(8))
    at = 0
    for (a, b, c, d, t, name, kind, side) in parts:
        i, w = bones(name, a, side) if not isinstance(name, tuple) else two(name[1], name[1], a[:, 0] * 0)
        p.append(a * UP); n.append(b); uv.append(c); cloth.append(d); bone.append(i); much.append(w)
        how.append(np.full(len(a), IS[kind])); tri.append(t + at)
        at += len(a)
    p, n, uv, cloth, bone, much, how, tri = (np.concatenate(k) for k in (p, n, uv, cloth, bone, much, how, tri))
    return p, n, uv, cloth, bone, much, how, tri


from mathutils.bvhtree import BVHTree


def openness(p, n, tri, far=0.35, rays=40):
    """How much of the sky each point sees, past the doll itself. The arms hang there only now and then, so they are left out by whoever asks."""
    tree = BVHTree.FromPolygons(p.tolist(), tri.tolist())
    from yarn import spread
    d = spread(rays * 2)
    r = np.empty(len(p))
    for k in range(len(p)):
        c = d @ n[k]
        g = d[c > 0.08]
        w = c[c > 0.08] * (0.65 + 0.35 * g[:, 1])
        o = p[k] + n[k] * 0.006
        hit = np.array([tree.ray_cast(o.tolist(), q.tolist(), far)[0] is None for q in g])
        r[k] = np.sum(w * hit) / np.sum(w)
    return np.nan_to_num(np.clip(r, 0, 1), nan=1.0)


def body(k):
    parts = []
    for name, piece in P.items():
        s = SIZES[name][k]
        if not s:
            continue
        for side in ((1, -1) if name in doll.PLACE else (1,)):
            a, b, c, d, t = lying(piece, *s, name, side)
            parts.append((a, b, c, d, t, name, 'head' if name == 'head' else piece.kind, side))
    if k < 3:
        v, f = doll.disc(P['head'], 0, -0.050, 0.027, 0.019, 0.009, 0, rings=(4, 3, 2)[k], sides=(16, 10, 6)[k])
        a, b, t = shape(v, f, 1)
        if np.sum(b[:, 2]) < 0:
            b, t = -b, t[:, ::-1]
        parts.append((a, b, 0 * a[:, :2], 0 * a[:, :2], t, 'nose', 'skin', 1))
    return parts


ROOM = [2600, 1300, 620, 240]


def head_of(cut, k):
    """The hair of one of them, with fewer triangles the further away."""
    per = {}
    for name, v, f, mat, *uv in hair.make(cut, P['head']):
        key = (mat, bone_of(cut, name, np.asarray(v)))
        per.setdefault(key, []).append((np.asarray(v, float), f, uv[0] if uv and uv[0] is not None else None))
    all_ = sum(sum(len(q) - 2 for q in f) for g in per.values() for _, f, _ in g)
    share = min(1, ROOM[k] * 2 / all_)
    parts = []
    for (mat, b), g in per.items():
        v, f, at = [], [], 0
        for a, q, _ in g:
            v.append(a)
            f += [tuple(i + at for i in r) for r in q]
            at += len(a)
        a, n, t = shape(np.concatenate(v), f, share)
        cloth = np.stack([np.arctan2(a[:, 0], a[:, 2]) / TAU * 6, a[:, 1] / hair.TILE * 1.2], -1)
        kind = {'hair': 'hair', 'bead': 'bead', 'shorts': 'shorts', 'wrap': 'wrap', 'cap': 'cap', 'shoe': 'shoe'}[mat]
        parts.append((a, n, 0 * a[:, :2], cloth, t, ('hair', b), kind, 1))
    return parts


def bone_of(cut, name, v):
    x, _, z = v.mean(0)
    if name in ('braid', 'bead'):
        return B['hairLeft'] if x > 0.17 else B['hairRight'] if x < -0.17 else B['hairBack']
    if name in ('loop', 'core', 'tie') and cut == 'puffs':
        return B['hairLeft'] if x > 0 else B['hairRight']
    if name in ('knot', 'leaf') and cut == 'wrap':
        return B['hairTop']
    return B['head']


def write(f, d):
    p, n, uv, cloth, bone, much, how, tri = d[:8]
    ao = d[8]
    f.write(np.round(np.clip(p, -3.2, 3.2) * 10000).astype('<i2').tobytes())
    f.write(np.round(n * 127).astype('i1').tobytes())
    f.write(np.round(np.clip(uv, 0, 1) * 65535).astype('<u2').tobytes())
    f.write(np.round(np.clip(cloth, -7.9, 7.9) * 4096).astype('<i2').tobytes())
    f.write(np.stack([bone[:, 0], bone[:, 1], np.round(much[:, 0] * 255), how, np.round(ao * 255)], -1).astype('u1').tobytes())
    f.write(tri.astype('<u2').tobytes())


groups, about = [], {'cuts': ['puffs', 'afro', 'braids', 'knots', 'wrap', 'cap', 'crest', 'high'], 'shapes': []}
for what in ['body'] + about['cuts']:
    for k in range(4):
        d = pack(body(k) if what == 'body' else head_of(what, k))
        p, n, tri = d[0], d[1], d[7]
        if what == 'body':
            free = d[4][:, 0].astype(int)
            arm = ((free >= 4) & (free < 20))
            ao = openness(p, n, tri[~arm[tri].any(1)])
            ao[arm] = 0.6 + 0.4 * ao[arm]
            # What is between the shorts and the shoe is not a hole: the legs move, and light gets in.
            low = p[:, 1] < 0.30 * UP
            ao[low] = 0.45 + 0.55 * ao[low]
        else:
            ao = openness(p, n, tri)
        groups.append(d + (ao,))
        about['shapes'].append([len(p), len(tri)])
        print(what, k, len(p), len(tri), flush=True)
head = json.dumps(about).encode()
head += b' ' * (-len(head) % 4)
with open(f'{out}/dolls.bin', 'wb') as f:
    f.write(struct.pack('<I', len(head)) + head)
    for d in groups:
        write(f, d)
        f.write(b'\0' * (-f.tell() % 4))
