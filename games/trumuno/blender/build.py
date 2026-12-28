"""Makes what the game brings of its people: `people.bin`, the shapes, `cloth.webp`, the folds of the kit, and `face.webp`, what
is painted on every face.

    MH=<a copy of github.com/makehumancommunity/makehuman> python kit.py CLOTH m shorts   (and shirt, and f)
    MH=... python build.py CLOTH OUT

They stand as MakeHuman stands them, with the arms half down. Every point knows its bones, so the game can move them."""
import json
import struct
import sys
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
import heads
import mh
import sew
from body import BONES, B, Body
from tight import tight

CLOTH, OUT = sys.argv[1:3]
PART = dict(skin=0, shirt=1, shorts=2, sock=3, boot=4, glove=5, hair=6, eye=7, mouth=8, band=9, bead=10, face=11,
            # Hair that does not curl, and what a hat, glasses and earrings are made of: `cloth` and `hard` have the first colour of
            # whoever wears them, and `other` and `hardo` the second one.
            strand=12, cloth=13, other=14, straw=15, knit=16, knito=17, pom=18, hard=19, hardo=20, dark=21, gold=22, lens=23, pink=24, frame=25, shade=26)
# Which of two things somebody wears: the points of the other one are not drawn.
ALT = dict(always=0, hands=1, gloves=2, feet=3, boots=4)
FACE = (0.64, 0.13, 0.36, 0.70)      # Where the head is on the picture of MakeHuman, and how large.
KIT = (0.09, 0.335, 0.585, 0.65)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def tris(f, ft=None):
    t = np.concatenate([f[:, :3], f[:, [0, 2, 3]]])
    k = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])
    return (t[k], None) if ft is None else (t[k], np.concatenate([ft[:, :3], ft[:, [0, 2, 3]]])[k])


def fewer(v, t, uv, share, dear=None):
    """The same shape with a share of its triangles. `dear`: from 0 to 1, how much each point is to stay."""
    if share >= 1:
        return v, t, uv
    me = bpy.data.meshes.new('m')
    me.from_pydata(v.tolist(), [], t.tolist())
    l = me.uv_layers.new(name='uv')
    l.data.foreach_set('uv', uv.reshape(-1).astype(np.float32))
    o = bpy.data.objects.new('m', me)
    bpy.context.collection.objects.link(o)
    m = o.modifiers.new('d', 'DECIMATE')
    m.ratio = share
    if dear is not None:
        g = o.vertex_groups.new(name='g')
        for i, w in enumerate(dear):
            g.add([i], float(1 - w), 'REPLACE')
        m.vertex_group = 'g'
        m.vertex_group_factor = 1.0
    r = sew.out(o)
    bpy.data.objects.remove(o)
    # `out` turns the axes, and these were ours already.
    return np.stack([r[0][:, 0], -r[0][:, 2], r[0][:, 1]], 1), r[1], r[2]


class Piece:
    """Triangles with what each point has: `like` is where its bones and its normal come from."""

    def __init__(self, v, t, uv, part, alt='always', n=None, w=None, mood=None, dear=None, hem=None):
        self.v, self.t, self.uv = np.asarray(v, float), np.asarray(t), uv if uv is not None else np.zeros((len(t), 3, 2))
        self.part, self.alt = PART[part], ALT[alt]
        self.n = sew.normals(self.v, np.concatenate([self.t, self.t[:, [2]]], 1)) if n is None else n
        self.w, self.mood, self.dear = w, mood, dear
        # Of the shirt: whether it is a sleeve, how near the cuff, and how near the collar, from 0 to 1.
        self.hem = np.zeros((len(self.v), 3)) if hem is None else hem

    def at(self, share):
        """Fewer triangles, and one point for each place on the picture."""
        v, t, uv = fewer(self.v, self.t, self.uv, share, self.dear)
        kd = KDTree(len(self.v))
        for i, p in enumerate(self.v):
            kd.insert(Vector(p), i)
        kd.balance()
        # A sleeve hangs against the side of the shirt: what looks the other way is not the same cloth.
        mine = sew.normals(v, np.concatenate([t, t[:, [2]]], 1))
        near = [kd.find_n(Vector(p), 10) for p in v]
        i = np.array([[q[1] for q in x] for x in near])
        k = np.array([[1 / (q[2] + 1e-6) for q in x] for x in near]) * np.where((self.n[i] * mine[:, None]).sum(2) > 0.2, 1, 1e-4)
        o = np.argsort(-k, 1)[:, :3]
        i, k = np.take_along_axis(i, o, 1), np.take_along_axis(k, o, 1)
        k /= k.sum(1, keepdims=True)
        carry = lambda a: (a[i] * k.reshape(*k.shape, *[1] * (a.ndim - 1))).sum(1)
        n = carry(self.n)
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        w = carry(self.w)
        mood = np.stack([carry(m) for m in self.mood]) if self.mood is not None else np.zeros((4, len(v), 3))
        key = np.concatenate([t.reshape(-1, 1), np.round(uv.reshape(-1, 2) * 8192).astype(int)], 1)
        one, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
        p = one[:, 0]
        return dict(v=v[p], n=n[p], uv=uv.reshape(-1, 2)[first], w=w[p], hem=carry(self.hem)[p], mood=mood[:, p], t=back.reshape(-1, 3), part=self.part, alt=self.alt)


def of_body(b, faces, part, alt='always', grow=0.0, uv=True, **more):
    f, ft = b.f[faces], b.ft[faces]
    keep, at = np.unique(f, return_inverse=True)
    t, tt = tris(at.reshape(f.shape), ft)
    return Piece(b.v[keep] + b.n[keep] * grow, t, b.vt[tt] if uv else None, part, alt, n=b.n[keep], w=b.w[keep], **{k: (x[:, keep] if k == 'mood' else x[keep]) for k, x in more.items()})


def near_weights(b, v, only=None, k=6):
    """The bones of the skin under each point of the cloth, a little blurred, as cloth is."""
    i = np.unique(b.f) if only is None else np.intersect1d(np.unique(b.f), np.where(only)[0])
    kd = KDTree(len(i))
    for j, q in enumerate(i):
        kd.insert(Vector(b.v[q]), j)
    kd.balance()
    o = []
    for p in v:
        x = kd.find_n(Vector(p), k)
        m = np.array([1 / (q[2] + 0.004) for q in x])
        o.append((b.w[i[[q[1] for q in x]]] * m[:, None]).sum(0) / m.sum())
    return np.array(o)


def boots(b, s):
    """A boot round the foot: as wide as it is at each step from the heel to the toes, and flat below."""
    x = 1 if s == 'L' else -1
    p = b.v[np.unique(b.f)]
    p = p[b.w[np.unique(b.f)][:, B['foot' + s]] > 0.55]
    heel, toe = p[p[:, 1] < 0.03][np.argmin(p[p[:, 1] < 0.03][:, 2])], p[np.argmax(p[:, 2])]
    c = p[p[:, 1] < 0.05]
    m = c.mean(0)
    u = np.linalg.svd((c - m)[:, [0, 2]])[2][0]
    u = u * np.sign(u[1])
    a, z = np.array([u[1], 0, -u[0]]), np.array([u[0], 0, u[1]])
    l, h, wd = (p - m) @ z, p[:, 1], (p - m) @ a
    lo, hi = l.min() - 0.006, l.max() + 0.009
    rows, uv, ns = [], [], 20
    for i, e in enumerate(np.linspace(0, 1, ns)):
        q = lo + (hi - lo) * (0.5 - 0.5 * np.cos(e * np.pi))
        k = np.abs(l - np.clip(q, l.min() + 0.012, l.max() - 0.012)) < 0.014
        low = k & (h < 0.045)
        left, right = wd[low].min() - 0.0045, wd[low].max() + 0.0045
        top = np.interp((q - lo) / (hi - lo), [0, 0.10, 0.34, 0.46, 0.62, 0.80, 0.93, 1], [0.070, 0.086, 0.088, 0.078, 0.058, 0.043, 0.034, 0.024]) * b.k / 0.8815
        end = np.sqrt(max(0.02, 1 - (2 * (q - lo) / (hi - lo) - 1) ** 8))
        mid, half = (left + right) / 2, (right - left) / 2 * end
        for j in range(16):
            t = j / 16 * 2 * np.pi
            sx, sy = np.sin(t), -np.cos(t)
            up = sy > 0
            # Flat under it, and narrower as it goes up to the ankle.
            nar = np.interp((q - lo) / (hi - lo), [0, 0.4, 0.75, 1], [0.60, 0.52, 0.72, 0.9])
            yy = top * (0.24 + 0.76 * sy ** 0.85) if up else top * 0.24 * (1 - np.abs(sy) ** 0.5) - 0.004 * np.abs(sy) ** 0.3
            ww = half * (np.sign(sx) * np.abs(sx) ** (0.75 if up else 0.42)) * (1 + (nar - 1) * (max(0, sy) ** 1.4))
            rows.append([m[0] + a[0] * (mid + ww) + z[0] * q, yy, m[2] + a[2] * (mid + ww) + z[2] * q])
            uv.append([e, j / 16])
    i = np.arange(ns * 16).reshape(ns, 16)
    q = np.stack([i[:-1], np.roll(i, -1, 1)[:-1], np.roll(i, -1, 1)[1:], i[1:]], -1).reshape(-1, 4)
    q = np.concatenate([q, [[i[0, 0], i[0, k + 1], i[0, k], i[0, k]] for k in range(1, 15)], [[i[-1, 0], i[-1, k], i[-1, k + 1], i[-1, k + 1]] for k in range(1, 15)]])
    v, uv = np.array(rows), np.array(uv)
    t, _ = tris(q)
    c3 = uv[t]
    c3[..., 1] = np.where((c3[..., 1].max(1) - c3[..., 1].min(1) > 0.5)[:, None] & (c3[..., 1] < 0.5), c3[..., 1] + 1, c3[..., 1])
    n = sew.normals(v, q)
    if ((v - v.mean(0)) * n).sum() < 0:
        n, t, c3 = -n, t[:, ::-1], c3[:, ::-1]
    w = np.zeros((len(v), len(BONES)))
    w[:, B['foot' + s]] = 1
    # Up at the ankle it goes with the leg a little.
    k = 0.35 * smooth(0.055, 0.09, v[:, 1])
    w[:, B['foot' + s]] -= k
    w[:, B['shin' + s]] += k
    return Piece(v, t, c3, 'boot', 'boots', n=n, w=w)


def dressed(who):
    b = Body(who)
    top = b.w.argmax(1)[b.f]
    has = lambda *n: np.isin(top, [B[x] for x in n])
    out = []
    for s in 'LR':
        arm = np.where(has('upper' + s, 'clav' + s), b.along('upper', s)[b.f], np.where(has('fore' + s), 1.2, np.where(has('hand' + s), 9, -9)))
        out.append((of_body(b, np.all(arm > 0.40, 1) & np.any(arm < 8.9, 1) & np.all(arm < 9.1, 1), 'skin'), 0.62))
        hand = np.all(has('hand' + s) | (has('fore' + s) & (b.along('fore', s)[b.f] > 0.9)), 1) & np.any(has('hand' + s), 1)
        out.append((of_body(b, hand, 'skin', 'hands'), 0.30))
        cuff = np.all(has('hand' + s) | (has('fore' + s) & (b.along('fore', s)[b.f] > 0.74)), 1)
        g = of_body(b, cuff, 'glove', 'gloves', grow=0.0065)
        out.append((g, 0.24))
        leg = np.where(has('thigh' + s, 'hips'), b.along('thigh', s)[b.f], np.where(has('shin' + s), 1.2, np.where(has('foot' + s), 9, -9)))
        side = (b.v[b.f][:, :, 0] > 0) == (s == 'L')
        out.append((of_body(b, np.all(leg > 0.52, 1) & np.any(leg < 8.9, 1) & np.all(side, 1), 'skin'), 0.8))
        out.append((of_body(b, np.any(has('foot' + s), 1), 'skin', 'feet'), 0.30))
        down = b.along('shin', s)
        sock = np.all((has('shin' + s) & (down[b.f] > 0.20)) | (has('foot' + s) & (b.v[b.f][:, :, 1] > 0.045)), 1)
        k = of_body(b, sock, 'sock', 'boots', grow=0.0055)
        # As far down the leg as each point is, for the stripes and the ribs.
        kd = KDTree(len(b.v))
        for i, p in enumerate(b.v + b.n * 0.0055):
            kd.insert(Vector(p), i)
        kd.balance()
        d = np.array([down[kd.find(Vector(p))[1]] for p in k.v])
        # It ends in a line, and not where the squares of the body do.
        axis = b.J['foot' + s] - b.J['shin' + s]
        edge = np.intersect1d(sew.border(np.concatenate([k.t, k.t[:, [2]]], 1)), np.where(d < 0.45)[0])
        k.v[edge] += (0.235 - d[edge])[:, None] * axis
        d[edge] = 0.235
        c = k.v - k.v.mean(0)
        an = np.arctan2(c[:, 0], c[:, 2]) / (2 * np.pi) + 0.5
        q = np.stack([an[k.t], np.clip(d[k.t], 0, 1.3) / 1.3], -1)
        q[..., 0] = np.where((q[..., 0].max(1) - q[..., 0].min(1) > 0.5)[:, None] & (q[..., 0] < 0.5), q[..., 0] + 1, q[..., 0]) / 2
        k.uv = q
        out.append((k, 0.9))
        out.append((boots(b, s), 1))
    for name, limbs, share in (('shorts', ('thighL', 'thighR', 'hips', 'belly'), 0.105), ('shirt', ('hips', 'belly', 'chest', 'neck', 'clavL', 'clavR', 'upperL', 'upperR', 'thighL', 'thighR'), 0.058)):
        z = np.load(f'{CLOTH}/{name}-{who}.npz')
        v, t, uv = z['v'], z['t'], z['uv']
        if name == 'shorts':
            hem = shirt_hem(who) + 0.05
            k = np.any(v[t][:, :, 1] < hem, 1)
            if who == 'f':
                # Behind, in the middle, it would come out through the shirt that lies over it.
                c = v[t]
                k &= ~(np.any(c[:, :, 1] > shirt_hem(who) + 0.002, 1) & np.all(np.abs(c[:, :, 0]) < 0.045, 1) & np.all(c[:, :, 2] < b.J['hips'][2], 1))
        else:
            k = np.all(v[t][:, :, 1] > shirt_hem(who), 1)
        t, uv = t[k], uv[k]
        keep, at = np.unique(t, return_inverse=True)
        v, t = v[keep], at.reshape(-1, 3)
        q = np.concatenate([t, t[:, [2]]], 1)
        v = calm(v, q)
        if name == 'shirt':
            # A straight hem, and not where the triangles end.
            end = sew.border(q)
            v[end[v[end, 1] < shirt_hem(who) + 0.04], 1] = shirt_hem(who)
        if name == 'shorts':
            # Under the shirt it lies close, or it would come through.
            n = sew.normals(v, q)
            v = v - n * ((0.034 if who == 'f' else 0.026) * smooth(shirt_hem(who) - 0.012, shirt_hem(who) + 0.012, v[:, 1]))[:, None]
        w = near_weights(b, v, b.weight(*limbs) > 0.6)
        if name == 'shorts':
            # The leg of the shorts goes with the thigh, and none of it with the shin.
            for s in 'LR':
                w[:, B['shin' + s]] = 0
                # Above the joint a leg that comes in would push the cloth out.
                c = w[:, B['thigh' + s]] * smooth(b.J['thigh' + s][1] - 0.075, b.J['thigh' + s][1] + 0.005, v[:, 1])
                w[:, B['thigh' + s]] -= c
                w[:, B['hips']] += c
        else:
            # Below the waist it hangs from the hips, and the thighs push it a little.
            for s in 'LR':
                c = w[:, B['thigh' + s]] * np.maximum(0.55, smooth(b.J['thigh' + s][1] - 0.075, b.J['thigh' + s][1] + 0.005, v[:, 1]))
                w[:, B['thigh' + s]] -= c
                w[:, B['hips']] += c
            w[:, B['neck']] *= 0.3
        w /= w.sum(1, keepdims=True)
        hem = None
        e, _ = sew.link(q, len(v))
        for _ in range(14):
            a = np.zeros_like(w)
            np.add.at(a, e[:, 0], w[e[:, 1]])
            np.add.at(a, e[:, 1], w[e[:, 0]])
            w = 0.5 * w + 0.5 * a / np.maximum(np.bincount(e.ravel(), minlength=len(w))[:, None], 1)
        if name == 'shirt':
            w, hem = sleeves(b, v, q, w)
        out.append((Piece(v, t, uv, name, w=w, hem=hem), share))
    return b, out


def sleeves(b, v, q, w):
    """How much of each point of the shirt goes with the arm: it is told by the cloth, from the armhole on, and not by what is near,
    because an arm that hangs lies against the ribs."""
    e, _ = sew.link(q, len(v))
    d = np.linalg.norm(v[e[:, 0]] - v[e[:, 1]], axis=1)
    web = coo_matrix((np.r_[d, d], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (len(v), len(v))).tocsr()
    edge = sew.border(q)
    near = lambda i, r: np.clip(1 - dijkstra(web, False, i, min_only=True) / r, 0, 1)
    hem = np.zeros((len(v), 3))
    hem[:, 2] = near(edge[(v[edge, 1] > b.J['neck'][1] - 0.10) & (np.abs(v[edge, 0]) < 0.12)], 0.06)
    for s, x in (('L', 1), ('R', -1)):
        j, el = b.J['upper' + s], b.J['fore' + s]
        u = (el - j) / np.linalg.norm(el - j)
        cut = u + [x, 0, 0]
        cut /= np.linalg.norm(cut)
        far = (v - j) @ cut
        high = edge[v[edge, 1] > j[1] - 0.28]
        end = high[np.argmax((v[high] - j) @ u)]
        # As near the shoulder as a cut can be that takes the sleeve off and leaves the side.
        for at in np.arange(-0.02, 0.12, 0.002):
            on = np.where(far > at)[0]
            _, c = connected_components(web[on][:, on], False)
            arm = on[c == c[np.searchsorted(on, end)]]
            if ((v[arm] - j) @ u).max() < 0.4 and not np.any((v[arm, 1] < j[1] - 0.30)):
                break
        else:
            raise SystemExit('no armhole')
        is_arm = np.zeros(len(v), bool)
        is_arm[arm] = True
        seam = np.unique(e[is_arm[e[:, 0]] != is_arm[e[:, 1]]])
        gone = dijkstra(web, False, seam, min_only=True) * np.where(is_arm, 1, -1)
        a = smooth(-0.060, 0.045, gone)
        print('armhole', s, round(at, 3), len(arm), len(seam))
        w[:, [B['upper' + s], B['fore' + s], B['hand' + s]]] = 0
        rest = w.sum(1)
        w[rest < 1e-6, B['chest']] = 1
        w *= ((1 - a) / np.maximum(w.sum(1), 1e-6))[:, None]
        w[:, B['upper' + s]] = a
        hem[arm, 0] = 1
        hem[arm, 1] = near(np.intersect1d(edge, arm), 0.06)[arm]
    return w, hem


def calm(v, q):
    """The cloth without the crease that the seam of the body left down the middle of it."""
    v = sew.soften(v, q, 2, 0.4)
    for x, times in ((0.040, 30), (0.020, 90)):
        v = sew.soften(v, q, times, 0.6, still=np.abs(v[:, 0]) > x)
    return v


def shirt_hem(who):
    return {'m': 0.765, 'f': 0.785}[who]


def head(name):
    """A face, with its eyes and teeth, and without hair."""
    sex, more, _ = heads.FACES[name] if name else ('m', {}, None)
    b = Body(sex, more)
    s = heads.Skull(b)
    v = b.v
    hw = b.weight('head', 'neck')
    show = (hw > 0.4) | ((np.abs(v[:, 0]) < 0.12) & (v[:, 1] > b.J['neck'][1] - 0.075) & (b.weight('chest', 'clavL', 'clavR') > 0.3))
    faces = np.all(show[b.f], 1)
    every = np.arange(len(v))
    mood = heads.moods(b, every)
    # The eyes, the mouth and the nose keep their points; the back of the head and the neck do not need them.
    d = np.min([np.linalg.norm((v - [x * s.eye[0], s.eye[1], s.eye[2]]) * [1, 1.3, 0.8], axis=1) for x in (1, -1)], 0)
    mouth = v[np.unique(b.g['helper-upper-teeth'][:, :, 0])].mean(0)
    e = np.linalg.norm((v - mouth) * [0.8, 1, 0.6], axis=1)
    dear = np.clip(np.maximum(1.25 - d / 0.034, 1.15 - e / 0.045), 0, 1)
    # Ears are all folds.
    dear = np.where(np.abs(v[:, 0]) > 0.066, 0.3 if sex == 'f' else 0.0, np.maximum(dear, 0.12))
    skin = of_body(b, faces, 'face', mood=mood, dear=dear)
    uv = (skin.uv - FACE[:2]) / FACE[2:]
    skin.uv = np.where(np.any(uv[..., [0]] < 0, 1, keepdims=True), 0.004, np.clip(uv, 0.002, 0.998))
    whole = np.zeros(len(BONES))
    whole[B['head']] = 1
    solid = lambda n: np.repeat(whole[None], n, 0)
    out = [(skin, 0.42, 0.10)]
    for x in 'lr':
        i = np.unique(b.g[f'helper-{x}-eye'][:, :, 0])
        c = v[i].mean(0)
        r = np.linalg.norm(v[i] - c, axis=1).max() * 0.985
        a, q = heads.grid(12, 9, 0.12)
        p = np.stack([a[:, 0], a[:, 2], a[:, 1]], 1)       # Its pole looks forward.
        q = np.concatenate([q[:, ::-1], [[0, k + 1, k, k] for k in range(1, 11)]])
        t, _ = tris(q)
        # They look a little inwards, as eyes do.
        out.append((Piece(c + p * r, t, (p[:, :2] * 0.5 + 0.5)[t], 'eye', n=p, w=solid(len(p))), 1, 0.45))
    # The upper teeth: a bow of them, behind the lip.
    g = v[np.unique(b.g['helper-upper-teeth'][:, :, 0])]
    u = np.linspace(-1, 1, 11)
    half, front, high = np.abs(g[:, 0]).max() * 0.86, g[:, 2].max() - 0.0005, np.percentile(g[:, 1], 45) - 0.0042
    p = np.array([[a * half, high + h * 0.0085, front - 0.020 * a * a - 0.001 * (h > 0.5)] for h in (0, 1) for a in u])
    q = np.array([[i, i + 1, i + 12, i + 11] for i in range(10)])
    t, _ = tris(q)
    out.append((Piece(p, t, np.full((len(t), 3, 2), 0.9), 'mouth', n=np.repeat([[0, 0, 1.0]], len(p), 0), w=solid(len(p))), 1, 0))
    outwards(p for p, *_ in out)
    return b, s, out


def outwards(pieces):
    for piece in pieces:
        # Towards the outside, whatever way it was made.
        n = np.cross(piece.v[piece.t[:, 1]] - piece.v[piece.t[:, 0]], piece.v[piece.t[:, 2]] - piece.v[piece.t[:, 0]])
        if (n * piece.n[piece.t].sum(1)).sum() < 0:
            piece.t, piece.uv = piece.t[:, ::-1], piece.uv[:, ::-1]


def onhead(parts, near=1.0, far=0.3):
    """Pieces that go with the head, whole."""
    out = []
    for part, p, q in parts:
        t, _ = tris(np.asarray(q))
        w = np.zeros((len(p), len(BONES)))
        w[:, B['head']] = 1
        # A piece so small that it cannot lose any more keeps what it has.
        out.append((Piece(p, t, None, part, w=w), near if len(t) > 60 else 1, far))
    outwards(p for p, *_ in out)
    return out


def merged(parts):
    """What is of one stuff, together: many small things lose their points better as one."""
    got = {}
    for part, p, q in parts:
        got.setdefault(part, []).append((np.asarray(p), np.asarray(q)))
    return [(n, *heads.join(x)) for n, x in got.items()]


def over(face, pieces, k):
    """The pieces at one of the two distances, and how open the sky is over them with the head under them."""
    o, f = whole(pieces, k), whole(face, 1)
    n = len(o['v'])
    both = {x: np.concatenate([o[x], f[x]]) for x in ('v', 'n', 'part', 'alt')}
    both['t'] = np.concatenate([o['t'], f['t'] + n])
    o['ao'] = shade(both)[:n]
    return o


def whole(pieces, k):
    """Every piece at one of the two distances, as one shape."""
    got, at = [], 0
    for p, *share in pieces:
        if not share[min(k, len(share) - 1)]:
            continue
        q = p.at(share[k] if len(share) > 1 else share[0] * (1 if k == 0 else 0.30))
        q['t'] = q['t'] + at
        at += len(q['v'])
        got.append(q)
    o = {n: np.concatenate([q[n] for q in got]) for n in ('v', 'n', 'uv', 'w', 'hem', 't')}
    o['mood'] = np.concatenate([q['mood'] for q in got], 1)
    o['part'] = np.concatenate([np.full(len(q['v']), q['part']) for q in got])
    o['alt'] = np.concatenate([np.full(len(q['v']), q['alt']) for q in got])
    return o


def shade(o, floor=True):
    """How open the sky is over each point."""
    both = [(a, b) for a, b in ((1, 2), (3, 4))]
    rnd = np.random.default_rng(1).normal(size=(48, 3))
    rnd /= np.linalg.norm(rnd, axis=1, keepdims=True)
    ao = np.ones(len(o['v']))
    for wear in ((1, 3), (2, 4)):
        ok = np.isin(o['alt'], (0, *wear))
        t = o['t'][np.all(ok[o['t']], 1)]
        tree = BVHTree.FromPolygons([Vector(p) for p in o['v']], t.tolist())
        for i in np.where(ok)[0]:
            n = o['n'][i]
            d = rnd * np.where(rnd @ n < 0, -1, 1)[:, None]
            p = Vector(o['v'][i] + n * 0.003)
            c = d @ n
            free = sum(k for x, k in zip(d, c) if tree.ray_cast(p, Vector(x), 0.16)[0] is None)
            # What everybody has is as open as it is on whoever is barefoot.
            if o['alt'][i] or wear == (1, 3):
                ao[i] = free / c.sum()
    return ao


def packed(o, moods, whole_=False):
    """`moods`: whether the points of the face, which come first, know how it moves. `whole_`: all of it goes with the head, and says no more of it."""
    n = len(o['v'])
    o['w'] = Body.shoulders(o['w'])
    m = int((o['part'] == PART['face']).sum()) if moods else 0
    assert np.all(o['part'][:m] == PART['face'])
    i = np.argsort(-o['w'], 1)[:, :4]
    w = np.take_along_axis(o['w'], i, 1)
    w /= w.sum(1, keepdims=True)
    q = np.floor(w * 255).astype(int)
    q[:, 0] += 255 - q.sum(1)
    uv = o['uv'].copy()
    cloth = np.isin(o['part'], (PART['shirt'], PART['shorts']))
    uv[cloth] = (uv[cloth] - KIT[:2]) / KIT[2:]
    uv[o['part'] == PART['skin']] = 0
    uv[o['part'] == PART['glove']] = 0
    i8 = lambda a: tight(np.clip(np.round(a), -127, 127), 1)
    ao = tight(np.round(np.clip(o['ao'], 0, 1) * 255), 1)
    if whole_:
        return b''.join([tight(np.round(o['v'] * 16000)), tight(o['t'].reshape(-1)), i8(o['n'] * 127), tight(o['part'], 1), ao]), [n, len(o['t']), 0]
    raw = b''.join([
        tight(np.round(o['v'] * 16000)), tight(np.clip(np.round(uv * 65535), 0, 65535)), tight(o['t'].reshape(-1)), i8(o['n'] * 127),
        tight(i, 1), tight(q, 1), tight(o['part'], 1), tight(o['alt'], 1), ao, tight(np.round(np.clip(o['hem'], 0, 1) * 255), 1),
        *([i8(d[:m] / 0.05 * 127) for d in o['mood']] if m else []),
    ])
    return raw, [n, len(o['t']), m]


# ---- pictures

def spread(img, hit, times=10):
    """What is just outside a piece is as it is at its edge."""
    for _ in range(times):
        s, c = np.zeros_like(img), np.zeros(hit.shape)
        for a in (0, 1):
            for d in (1, -1):
                h = np.roll(hit, d, a)
                s += np.roll(img, d, a) * h[..., None]
                c += h
        new = ~hit & (c > 0)
        img[new] = s[new] / c[new][:, None]
        hit = hit | new
    return img, hit


def painted(w, h, t, uv, val):
    """A value for each point, as a picture. `uv` from 0 to 1 with v going up."""
    img, tot = np.zeros((h * w, val.shape[1])), np.zeros(h * w)
    a = uv * [w, h]
    size = np.abs(a[:, 1:] - a[:, :1]).max((1, 2))
    for lo, hi in ((0, 3), (3, 8), (8, 20), (20, 50), (50, 200)):
        k = np.where((size >= lo) & (size < hi))[0]
        if not len(k):
            continue
        m = int(hi * 1.5) + 1
        g = np.array([(i / m, j / m) for i in range(m + 1) for j in range(m + 1 - i)])
        b = np.stack([1 - g.sum(1), g[:, 0], g[:, 1]], 1)
        for part in np.array_split(k, max(1, len(k) * len(b) // 3000000)):
            p = np.einsum('gb,tbc->tgc', b, a[part]).reshape(-1, 2)
            x = np.einsum('gb,tbc->tgc', b, val[t[part]]).reshape(-1, val.shape[1])
            c = np.clip(p.astype(int), 0, [w - 1, h - 1])
            i = (h - 1 - c[:, 1]) * w + c[:, 0]
            for j in range(val.shape[1]):
                img[:, j] += np.bincount(i, x[:, j], h * w)
            tot += np.bincount(i, minlength=h * w)
    hit = tot > 0
    img[hit] /= tot[hit][:, None]
    return img.reshape(h, w, -1), hit.reshape(h, w)


def folds(who, size=1024):
    img, hit = np.zeros((size, size, 3)), np.zeros((size, size), bool)
    for name in ('shorts', 'shirt'):
        z = np.load(f'{CLOTH}/{name}-{who}.npz')
        v, t = z['v'], z['t']
        q = np.concatenate([t, t[:, [2]]], 1)
        n = sew.normals(calm(v, q), q)
        a, k = painted(size, size, t, (z['uv'] - KIT[:2]) / KIT[2:], n)
        img[k], hit = a[k], hit | k
    img, hit = spread(img, hit, 14)
    img /= np.maximum(np.linalg.norm(img, axis=2, keepdims=True), 1e-6)
    img[~hit] = 0
    return img * 0.5 + 0.5


def face(w=768, h=1536):
    """Shade, lips and hair of a face: where they are is the same on every head."""
    b = Body('m')
    s = heads.Skull(b)
    f = np.all((b.weight('head', 'neck') > 0.3)[b.f], 1)
    t, tt = tris(b.f[f], b.ft[f])
    uv = (b.vt[tt] - FACE[:2]) / FACE[2:]
    ok = np.all(uv[..., 0] > 0, 1)
    lip = np.zeros(len(b.v))
    for n in ('upperlip-volume-incr', 'lowerlip-volume-incr'):
        i, d = mh.target('mouth/mouth-' + n)
        m = np.linalg.norm(d, axis=1)
        lip[i] = np.maximum(lip[i], np.clip(m / np.percentile(m, 80), 0, 1))
    # The edge of the lids: where the eye opens.
    rim = np.zeros(len(b.v))
    for x in ('left', 'right'):
        i, d = mh.target(f'expression/units/african/eye-{x}-closure')
        up = d[:, 1] < -0.25 * np.abs(d[:, 1]).max()
        rim[i[up]] = np.clip(-d[up, 1] / np.abs(d[:, 1]).max(), 0, 1)
    val = np.concatenate([b.v, lip[:, None], rim[:, None]], 1)
    img, hit = painted(w, h, t[ok], uv[ok], val)
    img, hit = spread(img, hit, 12)
    p, lip, rim = img[..., :3], img[..., 3], img[..., 4]
    e = s.eye
    x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]
    noise = np.random.default_rng(3).normal(size=(h, w))
    fine = np.asarray(Image.fromarray(((noise * 40 + 128).clip(0, 255)).astype(np.uint8)).resize((w // 2, h // 2), 1).resize((w, h), 3), float) / 128 - 1
    big = np.asarray(Image.fromarray(((np.random.default_rng(4).normal(size=(h // 48, w // 48)) * 50 + 128).clip(0, 255)).astype(np.uint8)).resize((w, h), 3), float) / 128 - 1
    front = smooth(e[2] - 0.05, e[2] - 0.01, z)
    # Brows: a bow over each eye, thick near the nose and thin outwards. They end a little past the corner of the eye, well before
    # the temple, and come down as they do.
    u = (x - (e[0] - 0.0150)) / 0.0345
    bow = e[1] + 0.0190 + 0.0062 * np.sin(np.clip(u, 0, 1) * 2.75)
    half = np.interp(u, [-0.1, 0.0, 0.25, 0.65, 1.0], [0, 0.0030, 0.0036, 0.0026, 0.0004])
    strands = 0.75 + 0.5 * np.sin((x * 1.0 + y * 0.8) * 5200 + fine * 3)
    brow = smooth(1.35, 0.55, np.abs(y - bow) / np.maximum(half, 1e-5)) * smooth(0.0105, 0.0135, x) * (u > -0.1) * (u < 1.02) * front * np.clip(strands, 0.5, 1)
    # The line of the lashes, and the eye set in some shade.
    d = np.hypot((x - e[0]) / 0.0165, (y - e[1]) / 0.0085)
    lash = smooth(0.80, 1.0, d) * smooth(1.42, 1.12, d) * smooth(-0.004, 0.002, y - e[1]) * front
    socket = np.exp(-(((x - e[0]) / 0.024) ** 2 + ((y - e[1] - 0.003) / 0.015) ** 2)) * front
    # Skin under the hair: cut close, and fading at its edges.
    c = p - s.c
    r = np.linalg.norm(c, axis=2) + 1e-9
    up = np.arcsin(c[..., 1] / r)
    a = np.abs(np.arctan2(c[..., 0], c[..., 2]))
    edge = np.interp(a.ravel(), [0, 0.55, 0.95, 1.18, 1.32, 1.62, 1.95, 2.3, 3.1416], [0.60, 0.56, 0.42, 0.02, -0.12, 0.10, -0.30, -0.52, -0.56]).reshape(h, w)
    ear = x > 0.0685 * b.k / 0.8815
    scalp = smooth(-0.04, 0.10, up - edge) * ~(ear & (np.abs(a - 1.55) < 0.35) & (y < e[1] + 0.035)) * (0.80 + 0.12 * fine)
    lipz = smooth(0.35, 0.7, lip) * front * smooth(e[1] - 0.052, e[1] - 0.058, y) * smooth(e[1] - 0.094, e[1] - 0.088, y) * smooth(0.031, 0.026, x)
    # What of a face a beard grows on: over the lip, down beside the mouth, on the chin, and along the jaw up to the ear.
    u, side, ragged = y - e[1], np.clip((e[2] + 0.010 - z) / 0.10, 0, 1), 0.0016 * fine
    in_ = lambda low, high, v, soft: smooth(low - soft, low + soft, v) * smooth(high + soft, high - soft, v)
    tash = in_(-0.0560 - 0.0085 * (x / 0.02) ** 2, -0.0462 - 0.0065 * (x / 0.026) ** 2, u + ragged, 0.0016) * smooth(0.0300, 0.0262, x)
    beside = in_(0.0238, 0.0320, x + ragged, 0.0018) * in_(-0.0900, -0.0585, u, 0.0025)
    chin = in_(-0.1280, np.where(x < 0.006, -0.0838, -0.0868), u + ragged, 0.0020) * smooth(0.0400, 0.0330, x)
    jaw = in_(-0.1240 + 0.066 * side, -0.0660 + 0.060 * side ** 1.25, u + ragged, 0.0040) * smooth(0.0285, 0.0320, x) * smooth(e[2] - 0.106, e[2] - 0.098, z)
    beard = np.clip(np.maximum.reduce([tash * front, beside * front, chin * smooth(e[2] - 0.055, e[2] - 0.035, z), jaw]), 0, 1) * (1 - lipz) * (0.92 + 0.12 * fine)
    shade_ = 0.5 - 0.16 * socket + 0.035 * fine + 0.05 * big - 0.05 * lipz
    # Warmer and lighter on the nose, the brow and the cheeks, where the light falls every day.
    shade_ += 0.05 * np.exp(-((x / 0.014) ** 2 + ((y - e[1] + 0.022) / 0.03) ** 2)) * front + 0.035 * np.exp(-(((x - 0.045) / 0.02) ** 2 + ((y - e[1] + 0.028) / 0.018) ** 2)) * front
    out = np.stack([shade_, 0.5 + 0.5 * lipz - 0.5 * beard, np.clip(np.maximum(np.maximum(brow, lash), scalp), 0, 1)], -1)
    out[~hit] = (0.5, 0.5, 0)
    # The corner is for the neck, which has nothing painted on it.
    out[-10:, :10] = (0.5, 0.5, 0)
    return np.clip(out, 0, 1)


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    save = lambda a, n, q: Image.fromarray((a * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/{n}.webp', quality=q, method=6)
    save(np.concatenate([folds('m'), folds('f')], 1), 'cloth', 90)
    save(face(), 'face', 92)
    raw, info = b'', dict(bones=BONES, sexes={}, heads=[])
    for who in 'mf':
        b, pieces = dressed(who)
        at = {k: [round(float(x), 5) for x in p] for k, p in b.J.items()}
        shapes = []
        for k in (0, 1):
            o = whole(pieces, k)
            o['ao'] = shade(o)
            r, n = packed(o, False)
            raw += r
            shapes.append(n)
        info['sexes'][who] = dict(joints=at, shapes=shapes)
        print(who, shapes, flush=True)
    r5 = lambda a: [round(float(x), 5) for x in a]
    _, one, bare = head(None)
    first = heads.lobe(one)
    info['skull'] = dict(at=r5(one.c), k=round(float(one.b.k / 0.8815), 5), eye=r5(one.eye), top=round(float(heads.on(one, (0, 1, 0))[1]), 5))
    for name, (sex, _, style) in heads.FACES.items():
        b, s, pieces = head(name)
        shapes = []
        for k in (0, 1):
            o = whole(pieces, k)
            o['ao'] = shade(o)
            r, n = packed(o, k == 0)
            raw += r
            shapes.append(n)
        size, move = heads.fit(one, s)
        info['heads'].append(dict(name=name, sex=sex, hair=style, eye=r5(s.eye), size=r5(size), move=r5(move), lobe=r5(heads.lobe(s) - first), shapes=shapes))
        print(name, shapes, flush=True)
    for kind, names, make in (('hairs', heads.HAIRS, None), ('wears', heads.WEARS, heads.wear), ('glasses', heads.GLASSES, heads.glasses), ('earrings', heads.EARRINGS, heads.earrings)):
        info[kind] = []
        for name in names:
            it, shapes = dict(name=name), []
            if make:
                parts = merged([p for p in make(one, name) if p[0] != 'glass'])
                small = kind != 'wears'
                pieces = onhead(parts, 0.6 if small else 0.45, 0 if small else 0.12)
            else:
                h, extra = heads.hair(one, name)
                ropes = name in ('locks', 'braids', 'rows', 'beads', 'twists', 'knots')
                near = {'locks': 0.42, 'braids': 0.38, 'beads': 0.40, 'twists': 0.42, 'rows': 0.50, 'knots': 0.52, 'long': 0.36, 'bob': 0.36, 'puffs': 0.42, 'puff': 0.42, 'tail': 0.46, 'short': 0.50}.get(name, 0.40)
                far = 0.09
                pieces = onhead([('strand' if name in heads.SMOOTH else 'hair', *h)] if h else [], near, far) + onhead(merged(extra), {'wrap': 0.32, 'beads': 0.7}.get(name, 0.6), 0.09)
                # How far up and to the sides it goes, for what is worn over it.
                v = h[0] - one.c if h else np.zeros((1, 3))
                up = v[(np.abs(v[:, 0]) < 0.05) & (np.abs(v[:, 2]) < 0.06), 1]
                side = np.abs(v[(np.abs(v[:, 2]) < 0.05) & (v[:, 1] > 0.02) & (v[:, 1] < 0.08), 0])
                it['up'] = round(max(0.0, float(np.percentile(up, 97)) - (info['skull']['top'] - float(one.c[1]))), 4) if h else 0
                it['side'] = round(max(0.0, float(np.percentile(side, 90)) - 0.078), 4) if h else 0
            for k in (0, 1):
                if not pieces or (k and make and small):
                    continue
                r, n = packed(over(bare, pieces, k), False, True)
                raw += r
                shapes.append(n)
            info[kind].append({**it, 'shapes': shapes})
            print(kind, info[kind][-1], flush=True)
    j = json.dumps(info, separators=(',', ':')).encode()
    j += b' ' * (-len(j) % 4)
    open(f'{OUT}/people.bin', 'wb').write(struct.pack('<I', len(j)) + j + raw)
    print(len(raw) // 1024, 'KB')
