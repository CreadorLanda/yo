"""The goat that walks across every game of football here.

    python goat.py OUT

Four pieces, since the game moves them: the body with its neck, the head, a fore leg and a hind leg. Each is where the game
puts it: x across, y up, z the way it walks, and the joint of each at the origin."""
import json
import math
import os
import struct
import sys
import bpy
import numpy as np
from mathutils import Vector as V, noise
from mathutils.bvhtree import BVHTree
from scipy.interpolate import CubicSpline
from tight import tight

OUT = sys.argv[1]
KIND = dict(coat=0, horn=1, hoof=2, nose=3, eye=4, collar=5, ear=6)
bpy.ops.wm.read_factory_settings(use_empty=True)


def tube(pts, rad, wide=1.0, n=16, ring=16):
    """A round body along a line; `wide`: how much wider than tall."""
    pts = np.array(pts, float)
    u = np.linspace(0, len(pts) - 1, n)
    p, r = CubicSpline(np.arange(len(pts)), pts)(u), np.interp(u, np.arange(len(pts)), rad)
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    side = np.array([1.0, 0, 0])
    v, f = [], []
    ends = [(p[0] - t[0] * r[0] * 0.7, 0), (p[-1] + t[-1] * r[-1] * 0.7, 0)]
    for q, d, s in zip(p, t, r):
        a = side - d * (side @ d)
        a = a / np.linalg.norm(a) if np.linalg.norm(a) > 1e-3 else np.array([0, 0, 1.0])
        b = np.cross(d, a)
        for j in range(ring):
            g = j / ring * 2 * np.pi
            v.append(q + a * math.cos(g) * s * wide + b * math.sin(g) * s)
    for i in range(n - 1):
        for j in range(ring):
            k = (j + 1) % ring
            f.append((i * ring + j, i * ring + k, (i + 1) * ring + k, (i + 1) * ring + j))
    v += [ends[0][0], ends[1][0]]
    f += [(n * ring, k, (k + 1) % ring) for k in range(ring)] + [(n * ring + 1, (n - 1) * ring + (k + 1) % ring, (n - 1) * ring + k) for k in range(ring)]
    return np.array(v), [tuple(q) for q in f]


def egg(c, r):
    v, f = tube([(c[0], c[1], c[2] - r[2] * z) for z in (0.92, 0.5, 0, -0.5, -0.92)], [r[1] * k for k in (0.39, 0.866, 1, 0.866, 0.39)], r[0] / r[1])
    return v, f


def melt(parts, size, soft, few, bump=0.0):
    """Runs them into one another, as flesh does."""
    ob = []
    for v, f in parts:
        me = bpy.data.meshes.new('m')
        me.from_pydata(v.tolist(), [], f)
        o = bpy.data.objects.new('m', me)
        bpy.context.collection.objects.link(o)
        ob.append(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in ob:
        o.select_set(True)
    bpy.context.view_layer.objects.active = ob[0]
    bpy.ops.object.join()
    o = bpy.context.object
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent()
    bpy.ops.object.mode_set(mode='OBJECT')
    o.data.remesh_voxel_size = size
    bpy.ops.object.voxel_remesh()
    m = o.modifiers.new('s', 'SMOOTH')
    m.factor, m.iterations = 0.5, soft
    bpy.ops.object.modifier_apply(modifier='s')
    if bump:
        for q in o.data.vertices:
            q.co += q.normal * bump * noise.noise(q.co * 24)
    o.data.calc_loop_triangles()
    m = o.modifiers.new('d', 'DECIMATE')
    m.ratio = min(1, few / len(o.data.loop_triangles))
    bpy.ops.object.modifier_apply(modifier='d')
    o.data.calc_loop_triangles()
    r = np.array([q.co for q in o.data.vertices]), np.array([q.normal for q in o.data.vertices]), np.array([t.vertices for t in o.data.loop_triangles])
    bpy.data.objects.remove(o)
    return r


def plain(v, f):
    """As it is, with round normals."""
    t = np.array([(a[0], a[i], a[i + 1]) for a in f for i in range(1, len(a) - 1)])
    g = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    c = v[t].mean(1)
    if (g * (c - v.mean(0))).sum() < 0:
        t, g = t[:, ::-1], -g
    n = np.zeros_like(v)
    for k in range(3):
        np.add.at(n, t[:, k], g)
    return v, n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9), t


flip = lambda q: (q[0] * [-1, 1, 1], q[1])
pair = lambda *a, **k: [tube(*a, **k), flip(tube(*a, **k))]

body = melt([
    # Ribs, a belly full of grass, and the bones of the back over it.
    tube([(0, 0.00, -0.35), (0, 0.00, -0.20), (0, -0.025, -0.02), (0, -0.015, 0.14), (0, 0.00, 0.30)], [0.115, 0.158, 0.182, 0.170, 0.115], 0.88, 22, 20),
    tube([(0, 0.095, -0.37), (0, 0.115, -0.24), (0, 0.105, -0.05), (0, 0.115, 0.14), (0, 0.145, 0.27)], [0.055, 0.07, 0.065, 0.066, 0.06], 0.9),
    # The rump, and the points of the hips.
    egg((0, 0.02, -0.29), (0.125, 0.125, 0.12)),
    *pair([(0.075, 0.085, -0.22), (0.085, 0.05, -0.30), (0.07, 0.0, -0.38)], [0.045, 0.06, 0.045]),
    # Shoulders and the breast.
    *pair([(0.055, 0.10, 0.23), (0.105, 0.00, 0.25), (0.095, -0.12, 0.27)], [0.045, 0.072, 0.055]),
    egg((0, -0.06, 0.32), (0.085, 0.10, 0.075)),
    # The neck, thinner where it meets the head, and flat at the sides.
    tube([(0, 0.02, 0.27), (0, 0.12, 0.345), (0, 0.215, 0.41), (0, 0.30, 0.455)], [0.125, 0.098, 0.075, 0.062], 0.78, 16, 16),
    # The tail stands up.
    tube([(0, 0.10, -0.39), (0, 0.155, -0.435), (0, 0.215, -0.455)], [0.032, 0.034, 0.012], 1.5, 8, 10),
], 0.0125, 7, 2300, 0.004)

head = melt([
    egg((0, 0.018, 0.02), (0.062, 0.066, 0.085)),
    tube([(0, 0.022, 0.02), (0, 0.004, 0.10), (0, -0.032, 0.18), (0, -0.058, 0.232)], [0.064, 0.054, 0.042, 0.032], 0.88, 14, 16),
    tube([(0, -0.035, 0.03), (0, -0.055, 0.12), (0, -0.078, 0.205)], [0.036, 0.030, 0.021], 0.95, 10, 12),
    *pair([(0.045, 0.035, 0.025), (0.052, 0.030, 0.075), (0.04, 0.012, 0.11)], [0.022, 0.024, 0.014], 1, 8, 10),
    tube([(0, -0.055, 0.236), (0, -0.066, 0.245)], [0.028, 0.022], 1.15, 5, 12),
    tube([(0, 0.0, -0.06), (0, -0.02, 0.0)], [0.055, 0.056], 0.85, 6, 12),
], 0.0068, 5, 1500)
FORE = [(0, 0.06, 0.0), (0.0, -0.05, 0.01), (0, -0.125, -0.008), (0, -0.20, 0.0), (0, -0.285, 0.0), (0, -0.335, 0.006)]
HIND = [(0, 0.07, 0.03), (0, -0.03, 0.045), (0, -0.115, 0.0), (0, -0.175, -0.055), (0, -0.26, -0.038), (0, -0.33, -0.022)]
fore = melt([tube(FORE, [0.062, 0.050, 0.030, 0.028, 0.0175, 0.024], 0.82, 22, 12), egg((0, -0.185, 0.006), (0.024, 0.028, 0.026)), egg((0, -0.335, 0.0), (0.022, 0.018, 0.024))], 0.0066, 4, 620)
hind = melt([tube(HIND, [0.082, 0.074, 0.042, 0.026, 0.0185, 0.024], 0.72, 22, 12), egg((0, -0.17, -0.064), (0.020, 0.028, 0.022)), egg((0, -0.335, -0.022), (0.022, 0.018, 0.024))], 0.0066, 4, 700)


def hoof(z):
    out = []
    for s in (-1, 1):
        v, f = tube([(s * 0.0125, -0.345, z), (s * 0.0135, -0.37, z + 0.008), (s * 0.0135, -0.396, z + 0.012)], [0.0155, 0.0165, 0.0185], 0.72, 6, 8)
        v[:, 1] = np.maximum(v[:, 1], -0.397)
        out.append((v, f))
    return out


horn = lambda s: tube([(s * 0.026, 0.066, 0.012), (s * 0.034, 0.128, -0.012), (s * 0.046, 0.172, -0.065), (s * 0.062, 0.176, -0.125)], [0.0185, 0.0155, 0.0105, 0.003], 0.8, 18, 9)


def ear(s):
    """A leaf, folded along its middle, that hangs out to the side."""
    v, f = [], []
    for i in range(9):
        t = i / 8
        w = 0.030 * math.sin(math.pi * min(1, t ** 0.7 * 0.96 + 0.05)) + 0.004
        c = np.array([s * (0.052 + 0.125 * t), 0.036 - 0.018 * t - 0.055 * t * t, -0.022 - 0.012 * t])
        for j in range(5):
            a = (j - 2) / 2
            v.append(c + [0, a * w * 0.55, a * w + 0.0] + np.array([0, 0.012 * abs(a) * (1 - t), 0]))
        if i:
            f += [((i - 1) * 5 + j, (i - 1) * 5 + j + 1, i * 5 + j + 1, i * 5 + j) for j in range(4)]
    return np.array(v), f


ringed = tube([(0.072 * math.cos(a), 0.225 + 0.030 * math.sin(a), 0.418 - 0.062 * math.sin(a)) for a in np.linspace(0.3, 2 * np.pi + 0.45, 21)], [0.0105] * 21, 1, 24, 6)
beard = tube([(0, -0.085, 0.165), (0, -0.125, 0.170), (0, -0.165, 0.158)], [0.017, 0.014, 0.002], 0.8, 8, 8)
eyes = [egg((s * 0.0675, 0.034, 0.060), (0.0125, 0.0160, 0.0180)) for s in (-1, 1)]
ALL = {
    'body': [(body, 'coat'), (plain(*ringed), 'collar')],
    'head': [(head, 'coat'), *[(plain(*horn(s)), 'horn') for s in (-1, 1)], *[(plain(*ear(s)), 'ear') for s in (-1, 1)], *[(plain(*e), 'eye') for e in eyes], (plain(*beard), 'coat')],
    'fore': [(fore, 'coat'), *[(plain(*h), 'hoof') for h in hoof(0.004)]],
    'hind': [(hind, 'coat'), *[(plain(*h), 'hoof') for h in hoof(-0.020)]],
}
# How open the sky is over each point, with all of it standing together.
AT = dict(body=[(0, 0, 0)], head=[(0, 0.31, 0.47)], fore=[(0.095, -0.2, 0.24), (-0.095, -0.2, 0.24)], hind=[(0.095, -0.2, -0.25), (-0.095, -0.2, -0.25)])
vs, ts, k = [], [], 0
for n, parts in ALL.items():
    for o in AT[n]:
        for (v, _, t), _ in parts:
            vs.append(v + o)
            ts.append(t + k)
            k += len(v)
tree = BVHTree.FromPolygons(np.concatenate(vs).tolist(), np.concatenate(ts).tolist())
rays = np.random.default_rng(3).normal(size=(56, 3))
rays /= np.linalg.norm(rays, axis=1, keepdims=True)
blob, sizes = b'', {}
for n, parts in ALL.items():
    v = np.concatenate([p[0][0] for p in parts])
    nn = np.concatenate([p[0][1] for p in parts])
    s = np.cumsum([0] + [len(p[0][0]) for p in parts])
    t = np.concatenate([p[0][2] + a for p, a in zip(parts, s)])
    kind = np.concatenate([np.full(len(p[0][0]), KIND[p[1]]) for p in parts])
    ao = []
    for p, q in zip(v + AT[n][0], nn):
        d = rays * np.where(rays @ q < 0, -1, 1)[:, None]
        c = d @ q
        ao.append(sum(w for r, w in zip(d, c) if tree.ray_cast(V(p + q * 0.004), V(r), 0.22)[0] is None) / c.sum())
    first = np.unique(t.reshape(-1), return_index=True)
    order = first[0][np.argsort(first[1])]
    to = np.zeros(len(v), int)
    to[order] = np.arange(len(order))
    blob += tight(to[t].reshape(-1)) + tight(np.round(v[order] * 40000)) + tight(np.round(nn[order] * 127), 1) + tight(kind[order], 1) + tight(np.round(np.array(ao)[order] * 255), 1)
    sizes[n] = [len(order), len(t)]
print(sizes)
h = json.dumps(sizes).encode()
h += b' ' * (-len(h) % 4)
with open(f'{OUT}/goat.bin', 'wb') as f:
    f.write(struct.pack('<I', len(h)) + h + blob)
print('goat', os.path.getsize(f'{OUT}/goat.bin') // 1024, 'KB')
