"""
The car of Leba: a rally car of today and of nobody's make, drawn for this game. Forward is +Y, metres.

    python car.py [--look DIR] [--out GLB] [--livery PNG]
"""
import sys, math, os
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
from mathutils.bvhtree import BVHTree

ARG = dict(zip(sys.argv[1::2], sys.argv[2::2]))
clear()

PAINT = mat('paint', (0.105, 0.035, 0.62), 0.30, 0.35, 1.0, coat_rough=0.02)
AMBER = mat('amber', (1.0, 0.19, 0.01), 0.34, 0.15, 1.0)
BLACK = mat('plastic', (0.012, 0.012, 0.014), 0.55)
CARBON = mat('carbon', (0.016, 0.017, 0.019), 0.34, 0.0, 0.8, coat_rough=0.08)
SEAL = mat('seal', (0.004, 0.004, 0.005), 0.7)
GLASS = mat('glass', (0.015, 0.018, 0.022), 0.03, 0.0, 1.0, alpha=0.58)
COVER = mat('lens', (0.8, 0.85, 0.9), 0.03, 0.0, 1.0, alpha=0.16)
RUBBER = mat('rubber', (0.016, 0.0155, 0.0155), 0.82)
ALLOY = mat('alloy', (1.0, 0.16, 0.012), 0.30, 0.25, 0.9)
STEEL = mat('steel', (0.52, 0.52, 0.53), 0.26, 1.0)
CHROME = mat('chrome', (0.92, 0.92, 0.93), 0.05, 1.0)
LAMP = mat('lamp', (1, 0.97, 0.92), 0.2, emit=((1, 0.93, 0.82), 9.0))
TAIL = mat('tail', (0.60, 0.004, 0.008), 0.10, 0.0, 1.0, emit=((1, 0.012, 0.01), 1.6))
TURN = mat('turn', (0.9, 0.22, 0.01), 0.12, 0.0, 1.0)
INSIDE = mat('inside', (0.022, 0.022, 0.025), 0.8)
CLOTH = mat('cloth', (0.55, 0.05, 0.02), 0.85)
SUIT = mat('suit', (0.72, 0.71, 0.68), 0.8)
PLATE = mat('plate', (0.93, 0.93, 0.9), 0.4)

AXLE_F, AXLE_R, WHEEL = 1.285, -1.285, 0.328
FRONT, REAR = 2.03, -1.99

# ── the shape ────────────────────────────────────────────────────────────────
# Seen from above, half of it: from the middle of the nose, round the side, to the middle of the tail.
WMID = curve([1.1, 0.5, 0.0, -0.6, -1.2], [0.815, 0.795, 0.790, 0.803, 0.825])


def outline():
    pts = []
    for i in range(61):  # the nose: full in the middle and well round at the corners
        a = math.pi / 2 * i / 60
        e = 2 / 3.3
        pts.append((WMID(1.1) * math.sin(a) ** e, 1.1 + (FRONT - 1.1) * math.cos(a) ** e))
    for i in range(1, 81):
        y = 1.1 - 2.3 * i / 80
        pts.append((WMID(y), y))
    for i in range(1, 51):
        a = math.pi / 2 * i / 50
        e = 2 / 4.2
        pts.append((WMID(-1.2) * math.cos(a) ** e, -1.2 + (REAR + 1.2) * math.sin(a) ** e))
    P = np.array(pts)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    s = np.linspace(0, d[-1], 421)
    return np.stack([np.interp(s, d, P[:, 0]), np.interp(s, d, P[:, 1])], 1)


PLAN = outline()
T = np.gradient(PLAN, axis=0)
T /= np.linalg.norm(T, axis=1, keepdims=True)
NOR = np.stack([-T[:, 1], T[:, 0]], 1)
NOR[NOR[:, 0] < 0] *= 1
if NOR[210, 0] < 0:
    NOR = -NOR
NOR[0], NOR[-1] = (0, 1), (0, -1)

belt = curve([2.03, 1.85, 1.5, 1.1, 0.85, 0.4, -0.4, -1.1, -1.6, -1.85, -1.99], [0.655, 0.705, 0.780, 0.852, 0.888, 0.918, 0.948, 0.985, 1.010, 1.005, 0.985])
crest = curve([2.03, 1.9, 1.6, 1.1, 0.5, -1.7, -1.99], [0.004, 0.020, 0.040, 0.050, 0.045, 0.02, 0.004])
SIDE = curve([0.15, 0.22, 0.32, 0.46, 0.60, 0.655, 0.70, 0.82, 1.02], [-0.070, -0.030, -0.008, 0.0, 0.004, 0.010, -0.004, -0.022, -0.060])
NOSE = curve([0.15, 0.24, 0.32, 0.44, 0.56, 0.66, 0.75], [-0.060, -0.012, 0.0, -0.004, -0.030, -0.085, -0.17])
TAILS = curve([0.15, 0.24, 0.36, 0.48, 0.60, 0.72, 0.86, 1.02], [-0.20, -0.135, -0.030, 0.0, -0.010, -0.040, -0.055, -0.105])


OUT = 0.935
# The wheels are covered by the same sheet as the rest: it swells over them, comes back at once behind the front ones to
# let the air out, and rises before the back ones as it does behind a shoulder.
OVER = curve([2.03, 1.97, 1.80, 1.62, 0.905, 0.880, 0.858, 0.6, -0.70, -0.86, -1.02, -1.66, -1.86, -1.99], [0.35, 0.55, 0.86, 1, 1, 0.97, 0, 0, 0, 0.30, 1, 1, 0.80, 0.55])
FALL = curve([0.15, 0.20, 0.30, 0.60, 0.672, 0.700, 0.735, 0.785, 0.84], [0.90, 0.965, 1.0, 1.0, 0.985, 0.90, 0.60, 0.16, 0.0])


def swell(i, z):
    x, y = PLAN[i]
    if x < 0.30:
        return 0.0
    up = 0.040 * max(0, math.sin((y - AXLE_R + 0.7) / 1.4 * math.pi)) if y < -0.6 else 0
    return max(0, OUT - WMID(min(y, 1.1))) * OVER(y) * FALL(z - up) * min(1, (x - 0.30) / 0.35)


def away(i, z):
    ny = NOR[i, 1]
    a, b = max(0, ny) ** 1.6, max(0, -ny) ** 1.6
    return NOSE(z) * a + TAILS(z) * b + SIDE(z) * (1 - a - b if a + b < 1 else 0)


ZS = 52
rows = []
for i in range(len(PLAN)):
    x, y = PLAN[i]
    top = belt(y)
    row = []
    for k in range(ZS + 1):
        z = 0.165 + (top - 0.026 - 0.165) * k / ZS
        p = PLAN[i] + NOR[i] * away(i, z)
        row.append((max(0, p[0]) + swell(i, z), p[1], z))
    # over the shoulder
    for d, dz in ((0.007, -0.0115), (0.019, -0.003), (0.036, 0.0)):
        p = PLAN[i] + NOR[i] * (away(i, top) - d)
        row.append((max(0, p[0]) + swell(i, top), p[1], top + dz))
    ex, ey, ez = row[-1]
    for f in [1 - k / 30 for k in range(1, 31)]:
        # the middle of the bonnet stands up, between two folds that open towards the screen
        fold = 0.300 + 0.115 * (1.9 - ey)
        up = 0.016 * (1 / (1 + math.exp((ex * f - fold) / 0.011))) * float(np.interp(ey, [0.7, 0.9, 1.6, 1.88, 1.96], [0, 1, 1, 0.55, 0]))
        row.append((ex * f, ey, ez + crest(ey) * (1 - f**2.4) + up))
    # and underneath
    rows.append([(0.0, row[0][1], 0.165)] + row)
body = grid('body', rows, PAINT)


def closed(o, dist=0.0012):
    """One skin without holes: points that fell together are one, and what is left open is filled."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    # what is in the middle belongs to both sides
    for v in bm.verts:
        if abs(v.co.x) < 0.0015:
            v.co.x = 0
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=dist)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=0.0004)
    flat = [f for f in bm.faces if all(abs(v.co.x) < 1e-6 for v in f.verts) or f.calc_area() < 1e-9]
    bmesh.ops.delete(bm, geom=flat, context='FACES')
    geom = bmesh.ops.mirror(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], axis='X', merge_dist=0.00005)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.0002)
    for go in range(9):
        bad = {v for e in bm.edges if not e.is_manifold for v in e.verts}
        if go and not bad:
            break
        if go > 1:  # whatever will not close is a knot of tiny pieces: tie it in one
            near = bad | {e.other_vert(v) for v in bad for e in v.link_edges}
            bmesh.ops.remove_doubles(bm, verts=list(near), dist=0.004 * go)
        bm.verts.index_update()
        seen, twice = set(), []
        for f in bm.faces:
            key = frozenset(v.index for v in f.verts)
            if key in seen:
                twice.append(f)
            seen.add(key)
        crowd = [e for e in bm.edges if len(e.link_faces) > 2]
        extra = set(twice) | {min(e.link_faces, key=lambda f: f.calc_area()) for e in crowd}
        if extra:
            bmesh.ops.delete(bm, geom=list(extra), context='FACES')
        bmesh.ops.delete(bm, geom=[e for e in bm.edges if not e.link_faces], context='EDGES')
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bm.calc_volume(signed=True) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    open_ = [e for e in bm.edges if not e.is_manifold]
    print(o.name, len(bm.faces), 'open', len(open_), [tuple(round(c, 3) for c in e.verts[0].co) for e in open_[:4]])
    bm.to_mesh(o.data)
    bm.free()


closed(body)


def tree_of(*objs):
    v, f = [], []
    for o in objs:
        n = len(v)
        v += [tuple(o.matrix_basis @ p.co) for p in o.data.vertices]
        f += [tuple(n + i for i in p.vertices) for p in o.data.polygons]
    return BVHTree.FromPolygons(v, f)


FULL = tree_of(body)


def onto(tree, axis, a, b, out=0.0):
    """Where the bodywork is, looked at along an axis: from the right (y, z), the front or the back (x, z), or above (x, y)."""
    o, d = {'right': (V((3, a, b)), V((-1, 0, 0))), 'front': (V((a, 4, b)), V((0, -1, 0))), 'back': (V((a, -4, b)), V((0, 1, 0))), 'above': (V((a, b, 3)), V((0, 0, -1)))}[axis]
    hit, n, _, _ = tree.ray_cast(o, d)
    if hit is None:
        return None
    if n.dot(d) > 0:
        n = -n
    return hit + n * out


# ── the cabin ────────────────────────────────────────────────────────────────
ROOF = 1.305
KNOT = ([0, 0.24, 0.32, 0.36, 0.64, 0.70, 0.78, 1.0], [0, 1, 15, 16, 30, 31, 45, 46])
BASE = rounded([(0.0, 1.06), (0.615, 0.815), (0.735, -0.3), (0.705, -1.48), (0.0, -1.83)], [0, 0.20, 1.6, 0.26, 0], 14)
RIM = rounded([(0.0, 0.255), (0.470, 0.150), (0.545, -0.45), (0.500, -1.22), (0.0, -1.38)], [0, 0.16, 1.1, 0.20, 0], 14)


def cabin(u, h):
    sx, u = (-1, -u) if u < 0 else (1, u)
    t = float(np.interp(u, *KNOT))
    i = min(int(t), 45)
    f = t - i
    b, r = BASE[i] * (1 - f) + BASE[i + 1] * f, RIM[i] * (1 - f) + RIM[i + 1] * f
    p = b * (1 - h) + r * h
    d = np.array([p[0], (p[1] + 0.5) * 0.45])
    p = p + d / (np.linalg.norm(d) or 1) * math.sin(min(max(h, 0), 1) * math.pi) * 0.024
    zb = belt(float(np.clip(b[1], -1.9, 1.0))) - 0.02
    return (sx * p[0], p[1], zb + (ROOF - zb) * h)


us = [i / 140 for i in range(141)]
sheet = [[cabin(u, i / 18) for u in us] for i in range(19)]
for f in (0.985, 0.955, 0.90, 0.80, 0.65, 0.45, 0.22, 0.0):
    sheet.append([(x * f, y, z + 0.050 * max(0, 1 - abs(x * f / 0.56) ** 2.2) * max(0, 1 - abs((y + 0.56) / 0.835) ** 3.2)) for x, y, z in sheet[18]])
house = grid('house', sheet, PAINT)
mirror(house)
bm = bmesh.new()
bm.from_mesh(house.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.0009)
bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=0.0004)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
if sum(f.normal.z for f in bm.faces) < 0:
    bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
bm.to_mesh(house.data)
bm.free()
SKIN = tree_of(house)
modify(house, 'SOLIDIFY', thickness=0.030, offset=-1)
bake_mods(house)


def window(axis, shape, name, n=5, r=0.05):
    """The hole, the glass and the dark edge that is printed on it."""
    P = rounded(shape, r, n, True)
    fine = []
    for p, q in zip(P, P[1:] + P[:1]):
        k = max(1, int(np.linalg.norm(q - p) / 0.05))
        fine += [p + (q - p) * i / k for i in range(k)]
    mid = sum(fine) / len(fine)
    away_ = {'right': V((1, 0, 0)), 'front': V((0, 0.55, 0.83)), 'back': V((0, -0.62, 0.78))}[axis]
    rim = [onto(SKIN, axis, *p) for p in fine]
    ok = [r_ for r_ in rim if r_]
    if len(ok) < len(rim):
        print('window off the cabin', name, len(rim) - len(ok))
    rim = ok
    m = len(rim)
    deep = 0.08 if axis == 'right' else 0.20
    tool = obj('hole', [p - away_ * deep for p in rim] + [p + away_ * deep for p in rim], [tuple(range(m)), tuple(range(m, 2 * m))] + [(i, (i + 1) % m, m + (i + 1) % m, m + i) for i in range(m)], SEAL, smooth=False)
    normals_out(tool)
    ring = lambda k, d: [(onto(SKIN, axis, *(mid + (p - mid) * k)) or rim[i]) - away_ * d for i, p in enumerate(fine[:m])]
    glass = grid(name, [ring(k, 0.0075) for k in (1.0, 0.92, 0.8, 0.62, 0.4, 0.2, 0.02)], GLASS, close_v=True)
    dark = grid('dark', [ring(k, 0.0062) for k in (1.004, 0.965)], SEAL, close_v=True)
    seal = tube('seal', rim, 0.0065, SEAL, 6, True)
    return tool, glass, [dark, seal]


SIDE_F = [(0.60, 0.950), (0.085, 1.252), (-0.40, 1.268), (-0.455, 0.968)]
SIDE_R = [(-0.525, 0.972), (-0.470, 1.268), (-0.93, 1.250), (-1.27, 1.085), (-1.20, 1.015)]
FRONT_W = [(-0.555, 0.935), (-0.425, 1.268), (0.425, 1.268), (0.555, 0.935)]
BACK_W = [(-0.490, 1.105), (-0.410, 1.262), (0.410, 1.262), (0.490, 1.105)]
panes = [window('front', FRONT_W, 'screen', r=0.07), window('back', BACK_W, 'rear', r=0.06), window('right', SIDE_F, 'door'), window('right', SIDE_R, 'quarter', r=0.04)]
panes += [(mirrored(a), mirrored(b), [mirrored(c) for c in d]) for a, b, d in panes[2:]]


def loose(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    n = sum(not e.is_manifold for e in bm.edges)
    bm.free()
    return n


def carve(o, tools):
    """One cut at a time. When one way of cutting goes wrong there is another."""
    for t in tools:
        name = t.name
        normals_out(t)
        was = o.data.copy()
        size = V(o.dimensions)
        for how in ('MANIFOLD', 'EXACT', 'FLOAT'):
            cut(o, [t], keep=True, solver=how)
            bpy.context.view_layer.update()
            if len(o.data.polygons) > len(was.polygons) * 0.6 and (V(o.dimensions) - size).length < 0.05:
                break
            o.data = was.copy()
        else:
            print('  not cut:', name)
        if how != 'MANIFOLD':
            print('  ', name, how, len(was.polygons), '->', len(o.data.polygons), 'open', loose(o))
        bpy.data.objects.remove(t)


carve(house, [t for t, _, _ in panes])
modify(house, 'BEVEL', width=0.003, segments=2, limit_method='ANGLE', angle_limit=math.radians(50))
bake_mods(house)
auto_smooth(house, 34)
glass = join([g for _, g, _ in panes], 'glass')

# ── what is cut out of the body ──────────────────────────────────────────────
def arch(y, r, n=48, low=0.05):
    a = [(y + r * math.cos(t), WHEEL + 0.012 + r * math.sin(t)) for t in (math.pi * i / n for i in range(n + 1))]
    return a + [(y - r, low), (y + r, low)]


def both(pts):
    return pts + [(-x, z) for x, z in pts[::-1]]


GRILLE = both([(0.330, 0.624), (0.470, 0.520), (0.405, 0.315)])
LIGHT = [(0.425, 0.604), (0.505, 0.655), (0.650, 0.706), (0.800, 0.732), (0.868, 0.722), (0.838, 0.652), (0.700, 0.602), (0.530, 0.566)]
INTAKE = [(0.565, 0.500), (0.800, 0.560), (0.835, 0.300), (0.520, 0.300)]
REAR_L = [(0.300, 0.800), (0.520, 0.850), (0.745, 0.905), (0.765, 0.790), (0.640, 0.745), (0.330, 0.735)]
tools = []
for y in (AXLE_F, AXLE_R):
    for s in (1, -1):
        tools.append(prism('arch', arch(y, 0.372), 0.62, SEAL, 'X', s * 0.80))
well = prism('well', [tuple(p) for p in rounded([(0.72, 0.30), (0.72, 1.2), (-1.66, 1.2), (-1.66, 0.62), (-0.86, 0.36), (-0.86, 0.30)], 0.05, 3, True)], 1.28, SEAL, 'X')
grille = prism('grille', [tuple(p) for p in rounded(GRILLE, 0.045, 5, True)], 0.62, SEAL, 'Y', 2.18)
tools += [well, grille]
for s in (1, -1):
    flip = lambda pts: [(s * a, b) for a, b in pts]
    tools.append(prism('light', flip([tuple(p) for p in rounded(LIGHT, 0.02, 4, True)]), 0.80, SEAL, 'Y', 1.93))
    tools.append(prism('intake', flip([tuple(p) for p in rounded(INTAKE, 0.03, 4, True)]), 0.60, SEAL, 'Y', 1.98))
    tools.append(prism('rear-light', flip([tuple(p) for p in rounded(REAR_L, 0.022, 4, True)]), 0.30, SEAL, 'Y', -1.93))
    # behind the back wheels it goes out too
    tools.append(prism('outlet', flip([tuple(p) for p in rounded([(0.690, 0.520), (0.870, 0.545), (0.880, 0.300), (0.705, 0.290)], 0.025, 4, True)]), 0.40, SEAL, 'Y', -1.93))
    # air that goes out over the front wheels
    tools.append(prism('vent', [(s * x, y) for x, y in ((0.36, 1.46), (0.60, 1.40), (0.625, 1.20), (0.40, 1.24))], 0.16, SEAL, 'Z', 0.845))
tools.append(prism('plate-hole', [tuple(p) for p in rounded([(-0.27, 0.560), (0.27, 0.560), (0.25, 0.685), (-0.25, 0.685)], 0.02, 3, True)], 0.10, SEAL, 'Y', -1.975))
carve(body, tools)
cutters = None
body.data.materials.clear()
for m in (PAINT, INSIDE, CARBON):
    body.data.materials.append(m)
for p in body.data.polygons:
    c = p.center
    hit, n, _, d = FULL.find_nearest(c)
    behind = 0.845 < c.y < 0.905 and p.normal.y < -0.45 and abs(c.x) > 0.80 and c.z < 0.76
    p.material_index = 1 if d > 0.0035 or behind else 2 if c.z < 0.262 + 0.02 * (abs(c.y) > 1.6) else 0
modify(body, 'BEVEL', width=0.0045, segments=2, limit_method='ANGLE', angle_limit=math.radians(40))
bake_mods(body)
auto_smooth(body, 30)

bits = [o for _, _, d in panes for o in d] 
B = lambda *a, **k: bits.append(box(*a, **k)) or bits[-1]
P = lambda o: bits.append(o) or o

# ── the lip of the arches ────────────────────────────────────────────────────
def arch_lip(y0):
    rows = []
    for i in range(73):
        a = math.radians(-12) + math.radians(204) * i / 72
        c, z0 = math.cos(a), math.sin(a)
        row = []
        for rr, o, deep in ((0.366, 0, 0.075), (0.364, 0, 0.004), (0.367, 0.0065, 0), (0.378, 0.0080, 0), (0.389, 0.0045, 0), (0.392, -0.004, 0)):
            y, z = y0 + rr * c, max(0.176, WHEEL + 0.012 + rr * z0)
            q = onto(FULL, 'right', y0 + max(rr, 0.380) * c, max(0.176, WHEEL + 0.012 + max(rr, 0.380) * z0))
            row.append((q.x + o - deep, y, z))
        rows.append(row)
    return grid('lip', rows, CARBON, flip=True)


lips = [arch_lip(y) for y in (AXLE_F, AXLE_R)]
flares = lips + [mirrored(o) for o in lips]
for s in (1, -1):
    # behind the front wheels: the way out of the air, with its blades
    for i in range(4):
        B('blade', (0.115, 0.014, 0.070), (s * 0.872, 0.852, 0.420 + i * 0.075), CARBON, 0.004, rot=(0.5, 0, 0))
    # the skirt
    sk = grid('skirt', [[(s * x, y, z) for x, z in ((0.70, 0.235), (0.86 + e, 0.200), (0.872 + e, 0.212), (0.855 + e, 0.236), (0.775, 0.300))] for y, e in ((0.90, 0.0), (0.6, 0.012), (-0.6, 0.022), (-0.86, 0.030))], CARBON)
    modify(sk, 'SOLIDIFY', thickness=0.008)
    bake_mods(sk)
    P(sk)
    B('skirt-end', (0.012, 0.16, 0.10), (s * 0.880, -0.80, 0.245), CARBON, 0.004)

# ── the face ─────────────────────────────────────────────────────────────────
def honey(x0, x1, z0, z1, y, r, inside):
    """A net of six-sided holes."""
    out_v, out_f = [], []
    dx, dz = r * 1.5, r * math.sqrt(3)
    for i in range(int((x1 - x0) / dx) + 2):
        for j in range(int((z1 - z0) / dz) + 2):
            cx, cz = x0 + i * dx, z0 + (j + 0.5 * (i % 2)) * dz
            if not inside(cx, cz):
                continue
            n = len(out_v)
            for rr, yy in ((r * 1.0, 0.0), (r * 0.80, 0.0), (r * 0.80, -0.014)):
                out_v += [(cx + rr * math.cos(math.pi / 3 * k), y(cx) + yy, cz + rr * math.sin(math.pi / 3 * k)) for k in range(6)]
            for a in (0, 6):
                out_f += [(n + a + k, n + a + (k + 1) % 6, n + a + 6 + (k + 1) % 6, n + a + 6 + k) for k in range(6)]
    return obj('honey', out_v, out_f, BLACK, smooth=False)


def in_poly(pts, grow=1.0):
    q = np.array(pts, float)
    m = q.mean(0)
    q = m + (q - m) * grow

    def f(x, z):
        c = False
        for (x0, z0), (x1, z1) in zip(q, np.roll(q, -1, 0)):
            if (z0 > z) != (z1 > z) and x < (x1 - x0) * (z - z0) / (z1 - z0) + x0:
                c = not c
        return c

    return f


front_y = lambda x: FRONT - 0.045 - 0.20 * abs(x / 0.75) ** 2.6
P(honey(-0.5, 0.5, 0.30, 0.65, front_y, 0.0165, in_poly(GRILLE, 1.05)))
frame = [onto(FULL, 'front', *p, 0.001) for p in rounded(GRILLE, 0.045, 6, True)]
mid_g = V((0, 0, 0.47))
bez = [[onto(FULL, 'front', 0 + p[0] * k, 0.47 + (p[1] - 0.47) * k, o) or V((p[0], 1.9, p[1])) for p in rounded(GRILLE, 0.045, 6, True)] for k, o in ((0.985, -0.030), (0.992, 0.004), (1.012, 0.0075), (1.055, 0.0065), (1.070, -0.002))]
P(grid('bezel', bez, CARBON, close_v=True))
for s in (1, -1):
    flip = lambda pts: [(s * a, b) for a, b in pts]
    P(honey(min(s * 0.50, s * 0.86), max(s * 0.50, s * 0.86), 0.28, 0.58, lambda x: (onto(FULL, 'front', min(max(x, -0.86), 0.86), 0.42) or V((0, 1.55, 0))).y - 0.045, 0.0165, in_poly(flip(INTAKE), 1.05)))
    # the lamps: a dark case, a line of light for the day, two eyes for the night
    L = rounded(flip(LIGHT), 0.02, 4, True)
    mid = sum(L) / len(L)
    ring = lambda k, d: [(onto(FULL, 'front', *(mid + (p - mid) * k)) or V((mid[0], 1.8, mid[1]))) + V((0, -d, 0)) for p in L]
    P(grid('cover', [ring(k, 0.002) for k in (1.0, 0.8, 0.55, 0.3, 0.02)], COVER, close_v=True))
    P(grid('case', [ring(1.0, 0.004), ring(0.97, 0.03), ring(0.9, 0.085), ring(0.5, 0.10), ring(0.02, 0.10)], BLACK, close_v=True))
    day = [(0.448, 0.606), (0.515, 0.645), (0.655, 0.694), (0.800, 0.718), (0.842, 0.712), (0.822, 0.660)]
    line = []
    for (x0, z0), (x1, z1) in zip(day, day[1:]):
        line += [(x0 + (x1 - x0) * i / 6, z0 + (z1 - z0) * i / 6) for i in range(6)]
    pts = [onto(FULL, 'front', s * x, z) for x, z in line + [day[-1]]]
    P(tube('day', [p + V((0, -0.030, 0)) for p in pts if p], 0.0052, LAMP, 8))
    for x, z, r in ((0.575, 0.620, 0.026), (0.665, 0.646, 0.030), (0.758, 0.672, 0.030)):
        q = onto(FULL, 'front', s * x, z) + V((0, -0.070, -0.004))
        P(lathe('eye', [(0.0005, 0.016), (r * 0.55, 0.012), (r * 0.88, 0.0), (r * 0.95, -0.02)], CHROME, 28, 'Y', q))
        P(lathe('eye-light', [(0.0005, 0.0185), (r * 0.42, 0.0155)], LAMP, 20, 'Y', q))
        P(lathe('eye-ring', [(r * 0.96, -0.02), (r * 1.0, 0.004), (r * 1.18, 0.004), (r * 1.22, -0.02)], STEEL, 28, 'Y', q))
    # wings on the corners
    for z, l, dr in ((0.395, 0.24, 0.0), (0.500, 0.20, 0.02)):
        path = [onto(FULL, 'right', y, z + 0.10 * (1.90 - y) * 0.9) for y in np.linspace(1.86 - dr, 1.86 - l - dr, 9)]
        rows2 = [[V((s * p.x, p.y, p.z)), V((s * (p.x + 0.075 * math.sin(math.pi * (0.25 + 0.6 * i / 8))), p.y - 0.012, p.z - 0.010))] for i, p in enumerate(path) if p]
        c = grid('canard', rows2, CARBON)
        modify(c, 'SOLIDIFY', thickness=0.006, offset=0)
        bake_mods(c)
        P(c)

# the blade under the nose
lip = []
for i in range(0, 160):
    p, n = PLAN[i] + np.array([swell(i, 0.2), 0]), NOR[i]
    k = 1 - max(0, (i - 122) / 38)
    q0, q1 = p - n * 0.16, p + n * (0.072 * k + 0.02)
    lip.append([(q0[0], q0[1], 0.158), (q1[0], q1[1], 0.158 + 0.02 * (1 - k)), (q1[0], q1[1], 0.170 + 0.02 * (1 - k)), (q0[0], q0[1], 0.176)])
sp = grid('splitter', lip, CARBON, close_v=True)
mirror(sp)
normals_out(sp)
P(sp)
for s in (1, -1):
    P(tube('rod', [(s * 0.30, 2.055, 0.172), (s * 0.27, 1.985, 0.335)], 0.0055, STEEL, 8))
    B('fence', (0.006, 0.20, 0.075), (s * 0.925, 1.70, 0.205), CARBON, 0.002, rot=(0, 0, s * 0.10))

# ── the top: vents, a mouth on the roof, pins, wipers ────────────────────────
for s in (1, -1):
    for i in range(5):
        y = 1.235 + i * 0.045
        B('slat', (0.225, 0.034, 0.005), (s * (0.500 - i * 0.006), y, belt(y) + 0.010), SEAL, 0.002, rot=(0.30, 0, 0))
    q = onto(FULL, 'above', s * 0.50, 1.76)
    P(lathe('pin', [(0.0005, 0.006), (0.016, 0.006), (0.019, 0.002), (0.019, -0.004)], STEEL, 20, 'Z', q))
    P(tube('wiper', [onto(SKIN, 'above', s * 0.06 + 0.10, 0.930, 0.016), onto(SKIN, 'above', s * 0.06 - 0.16, 0.86, 0.013), onto(SKIN, 'above', s * 0.06 - 0.40, 0.78, 0.010)], 0.0055, BLACK, 6))
sc = grid('scoop', [[(x * w, y, z + h * (1 - abs(x) ** 4)) for x in np.linspace(-1, 1, 25)] for w, y, z, h in [(0.205, 0.145, 1.322, 0.062), (0.21, 0.09, 1.332, 0.064), (0.205, -0.06, 1.344, 0.052), (0.18, -0.24, 1.351, 0.024), (0.15, -0.34, 1.353, 0.002)]], CARBON)
modify(sc, 'SOLIDIFY', thickness=0.009)
modify(sc, 'SUBSURF', levels=1)
bake_mods(sc)
P(sc)
B('scoop-in', (0.36, 0.015, 0.045), (0, 0.105, 1.350), SEAL, 0.01)
P(tube('aerial', [(0.0, -0.55, 1.35), (0.0, -0.62, 1.50), (0.0, -0.72, 1.66)], [0.006, 0.0032, 0.002], SEAL, 6))
for s in (1, -1):
    m = box('mirror', (0.180, 0.085, 0.092), (s * 0.895, 0.630, 1.005), CARBON, 0.034, seg=5, rot=(0.05, 0.06 * s, -s * 0.10))
    P(m)
    B('mirror-glass', (0.150, 0.004, 0.068), (s * 0.895, 0.586, 1.005), CHROME, 0.002, rot=(0.05, 0.06 * s, -s * 0.10))
    P(tube('mirror-arm', [(s * 0.735, 0.660, 0.935), (s * 0.80, 0.655, 0.955), (s * 0.86, 0.645, 0.985)], 0.013, CARBON, 8))
    q = onto(FULL, 'right', -0.40, 0.838)
    B('handle', (0.014, 0.150, 0.026), (s * (q.x + 0.004), -0.40, 0.838), CARBON, 0.006)

# ── the gaps ─────────────────────────────────────────────────────────────────
def seam(points, up, wide=0.0046):
    rows = []
    n = len(points)
    for i, p in enumerate(points):
        t = (points[min(i + 1, n - 1)] - points[max(i - 1, 0)]).normalized()
        q = t.cross(up).normalized() * wide / 2
        rows.append([p - q, p + q])
    return P(grid('seam', rows, SEAL))


def dense(pts, closed=False, step=0.022):
    out = []
    pts = list(pts) + ([pts[0]] if closed else [])
    for p, q in zip(pts, pts[1:]):
        p, q = np.array(p), np.array(q)
        n = max(1, int(np.linalg.norm(q - p) / step))
        out += [p + (q - p) * i / n for i in range(n)]
    return out + [np.array(pts[-1])]


def lay(axis, pts, closed=False):
    got = [onto(FULL, axis, *p, 0.0012) for p in dense(pts, closed)]
    return seam([g for g in got if g], {'right': V((1, 0, 0)), 'above': V((0, 0, 1)), 'front': V((0, 1, 0)), 'back': V((0, -1, 0))}[axis])


DOOR = rounded([(0.66, 0.905), (0.690, 0.62), (0.640, 0.315), (-0.52, 0.300), (-0.560, 0.62), (-0.500, 0.935)], 0.05, 6)
lines = [lay('right', DOOR), lay('right', rounded([(-0.88, 0.80), (-0.88, 0.905), (-1.02, 0.905), (-1.02, 0.80)], 0.03, 5, True), True), lay('above', [(0.665, 0.95), (0.690, 1.30), (0.640, 1.70), (0.52, 1.86)]), lay('back', [(0.755, 0.93), (0.700, 0.70), (0.640, 0.575), (0.0, 0.560)])]
bits += [mirrored(l) for l in lines]
lay('above', [(-0.52, 1.86), (-0.3, 1.915), (0.0, 1.93), (0.3, 1.915), (0.52, 1.86)])

# ── the wing: two blades between two plates, on two stays ────────────────────
def blade(y, z, chord, thick, attack, span, m, bow=0.0):
    foil = [(math.cos(t) * 0.5 * chord + 0.5 * chord, (math.sin(t) * thick * (0.5 + 0.42 * math.cos(t))) - chord * 0.09 * math.sin((math.cos(t) * 0.5 + 0.5) * math.pi)) for t in (2 * math.pi * i / 26 for i in range(26))]
    out = []
    c, s = math.cos(attack), math.sin(attack)
    for x in np.linspace(-1, 1, 33):
        out.append([(x * span, y + a * c - b * s, z + a * s + b * c + bow * (1 - x * x)) for a, b in foil])
    o = grid('blade', out, m, close_v=True)
    normals_out(o)
    return P(o)


blade(-1.985, 1.392, 0.265, 0.030, math.radians(-10), 0.690, CARBON, 0.012)
blade(-2.075, 1.500, 0.165, 0.020, math.radians(-24), 0.690, AMBER, 0.006)
for s in (1, -1):
    e = prism('end', [tuple(p) for p in rounded([(-2.125, 1.565), (-1.905, 1.475), (-1.665, 1.420), (-1.640, 1.330), (-1.760, 1.235), (-1.960, 1.225), (-2.105, 1.330)], 0.03, 5, True)], 0.012, PAINT, 'X', s * 0.694)
    modify(e, 'BEVEL', width=0.003, segments=2)
    bake_mods(e)
    P(e)
    st = prism('stay', [tuple(p) for p in rounded([(-1.36, 1.300), (-1.50, 1.330), (-1.74, 1.395), (-1.90, 1.372), (-1.90, 1.345), (-1.72, 1.325), (-1.56, 1.215)], 0.03, 4, True)], 0.014, CARBON, 'X', s * 0.285)
    modify(st, 'BEVEL', width=0.003, segments=2)
    bake_mods(st)
    P(st)

# ── the tail ─────────────────────────────────────────────────────────────────
for s in (1, -1):
    flip = lambda pts: [(s * a, b) for a, b in pts]
    L = rounded(flip(REAR_L), 0.022, 4, True)
    mid = sum(L) / len(L)
    ring = lambda k, d: [(onto(FULL, 'back', *(mid + (p - mid) * k)) or V((mid[0], -1.9, mid[1]))) + V((0, d, 0)) for p in L]
    P(grid('cover', [ring(k, 0.002) for k in (1.0, 0.8, 0.55, 0.3, 0.02)], COVER, close_v=True))
    P(grid('case', [ring(1.0, 0.004), ring(0.97, 0.02), ring(0.9, 0.05), ring(0.4, 0.055), ring(0.02, 0.055)], BLACK, close_v=True))
    for dz, r in ((0.0, 0.0085), (-0.040, 0.0065)):
        pts = [onto(FULL, 'back', s * x, z + dz) for x, z in ((0.350, 0.782), (0.45, 0.806), (0.55, 0.830), (0.65, 0.852), (0.735, 0.868))]
        P(tube('red', [p + V((0, 0.022, 0)) for p in pts if p], r, TAIL, 8))
    # rubber, and the plate the air is led by
    for y in (AXLE_F - 0.470, AXLE_R - 0.455):
        B('flap', (0.215, 0.007, 0.215), (s * 0.795, y, 0.205), SEAL, 0.002, rot=(-0.10, 0, 0))
diff = grid('diffuser', [[(x * w, y, z) for x in np.linspace(-1, 1, 13)] for w, y, z in [(0.58, -1.42, 0.150), (0.60, -1.70, 0.190), (0.62, -1.98, 0.300), (0.62, -2.035, 0.345)]], CARBON)
modify(diff, 'SOLIDIFY', thickness=0.010)
bake_mods(diff)
P(diff)
for x in (-0.50, -0.30, -0.10, 0.10, 0.30, 0.50):
    f = prism('fin', [(-1.50, 0.150), (-2.050, 0.205), (-2.050, 0.335), (-1.98, 0.305), (-1.70, 0.195)], 0.006, CARBON, 'X', x)
    P(f)
P(tube('hoop', [(-0.70, -1.985, 0.440), (-0.55, -2.045, 0.435), (0.55, -2.045, 0.435), (0.70, -1.985, 0.440)], 0.010, CARBON, 8))
P(lathe('pipe', [(0.046, 0.12), (0.047, -0.10), (0.053, -0.105), (0.055, -0.09), (0.055, 0.12)], STEEL, 28, 'Y', (0.0, -2.0, 0.385)))
P(lathe('pipe-in', [(0.0005, 0.03), (0.046, 0.03), (0.046, -0.09)], SEAL, 24, 'Y', (0.0, -2.0, 0.385)))
B('board', (0.46, 0.010, 0.105), (0, -1.952, 0.622), PLATE, 0.005)
B('floor', (1.40, 3.3, 0.06), (0, 0, 0.165), SEAL, 0.02)
for y in (AXLE_F, AXLE_R):
    P(tube('axle', [(-0.74, y, WHEEL), (0.74, y, WHEEL)], 0.028, INSIDE, 10))


def written(text, at, size, turn):
    c = bpy.data.curves.new('text', 'FONT')
    c.body, c.size, c.align_x, c.align_y, c.resolution_u = text, size, 'CENTER', 'CENTER', 3
    o = bpy.data.objects.new('text', c)
    bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_euler = at, turn
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    m = bpy.data.objects.new('written', me)
    m.matrix_world = Matrix.LocRotScale(V(at), Matrix.Rotation(turn[2], 3, 'Z') @ Matrix.Rotation(turn[0], 3, 'X'), None)
    bpy.context.scene.collection.objects.link(m)
    bpy.data.objects.remove(o)
    me.materials.clear()
    me.materials.append(SEAL)
    return m


P(written('LEBA 244', (0, -1.9585, 0.622), 0.075, (math.pi / 2, 0, 0)))
big = written('244', (0, 0, 0), 0.225, (math.pi / 2, 0, math.pi))
for v in big.data.vertices:
    w = big.matrix_world @ v.co
    v.co = V((w.x, front_y(w.x) + 0.012, w.z + 0.470))
big.matrix_world = Matrix()
modify(big, 'SOLIDIFY', thickness=0.010)
bake_mods(big)
big.data.materials[0] = PLATE
P(big)

# ── inside ───────────────────────────────────────────────────────────────────
ins = []
I = lambda *a, **k: ins.append(box(*a, **k)) or ins[-1]
I('dash', (1.30, 0.34, 0.20), (0, 0.62, 0.845), INSIDE, 0.05)
I('hood', (0.34, 0.22, 0.07), (0.34, 0.38, 0.945), INSIDE, 0.03)
I('tunnel', (0.22, 1.7, 0.16), (0, -0.2, 0.46), INSIDE, 0.05)
for s in (1, -1):
    I('seat', (0.44, 0.46, 0.14), (s * 0.34, -0.24, 0.50), CLOTH, 0.06)
    I('back', (0.46, 0.13, 0.62), (s * 0.34, -0.50, 0.80), CLOTH, 0.055, rot=(0.20, 0, 0))
    I('ear', (0.34, 0.12, 0.20), (s * 0.34, -0.575, 1.13), CLOTH, 0.05, rot=(0.16, 0, 0))
    I('door-card', (0.03, 1.02, 0.40), (s * 0.70, 0.08, 0.66), INSIDE, 0.012)
    # the cage
    ins.append(tube('hoop', smooth_path([(s * 0.655, -0.66, 0.44), (s * 0.63, -0.66, 0.95), (s * 0.53, -0.66, 1.33), (0, -0.66, 1.385)], 7), 0.021, PLATE, 8))
    ins.append(tube('pillar', smooth_path([(s * 0.60, 0.44, 0.80), (s * 0.50, 0.07, 1.27), (s * 0.49, -0.20, 1.345), (s * 0.53, -0.66, 1.34)], 6), 0.019, PLATE, 8))
    ins.append(tube('brace', [(s * 0.53, -0.66, 1.33), (s * 0.55, -1.42, 0.80)], 0.019, PLATE, 8))
ins.append(tube('cross', [(0.60, -0.66, 1.18), (-0.63, -0.66, 0.52)], 0.017, PLATE, 8))
wheel_at = V((0.34, 0.19, 0.935))
tilt = Matrix.Rotation(math.radians(68), 4, 'X')
ins.append(tube('steer', [wheel_at + tilt @ V((0.165 * math.cos(a), 0.165 * math.sin(a), 0)) for a in (2 * math.pi * i / 28 for i in range(28))], 0.0155, SEAL, 8, True))
for a in (math.pi / 2 + k * 2 * math.pi / 3 for k in range(3)):
    ins.append(tube('spoke', [wheel_at, wheel_at + tilt @ V((0.16 * math.cos(a), 0.16 * math.sin(a), 0))], 0.010, STEEL, 6))
# whoever drives, and whoever reads the road
for s, name in ((1, 'driver'), (-1, 'reader')):
    x = s * 0.34
    head = lathe('helmet', [(0.0005, 0.152), (0.055, 0.146), (0.105, 0.112), (0.135, 0.055), (0.142, -0.01), (0.134, -0.075), (0.112, -0.125), (0.095, -0.135)], AMBER if s > 0 else PLATE, 32, 'Z', (x, -0.30, 1.165))
    head.scale = (0.94, 1.08, 1.0)
    ins.append(head)
    visor = grid('visor', [[(x + 0.1385 * k * math.sin(a), -0.30 + 0.1555 * k * math.cos(a), 1.165 + z) for a in np.linspace(-1.15, 1.15, 15)] for z, k in ((-0.040, 1.0), (0.0, 1.03), (0.045, 1.0))], GLASS)
    ins.append(visor)
    ins.append(box('chest', (0.40, 0.24, 0.46), (x, -0.32, 0.80), SUIT, 0.10, rot=(0.14, 0, 0), seg=5))
    for t in (1, -1):
        hand = wheel_at + tilt @ V((t * 0.155, 0.03, 0)) if s > 0 else V((x + t * 0.10, 0.02, 0.80))
        arm = smooth_path([(x + t * 0.19, -0.33, 0.965), (x + t * 0.235, -0.13, 0.80), tuple(hand)], 6)
        ins.append(tube('arm', arm, list(np.linspace(0.058, 0.040, len(arm))), SUIT, 10))
        ins.append(box('glove', (0.075, 0.085, 0.07), hand, SEAL, 0.028, seg=4))
    ins.append(box('lap', (0.36, 0.50, 0.16), (x, -0.06, 0.61), SUIT, 0.075, seg=4))

for o in ins:
    o.data.transform(Matrix.Translation((0, -0.04, 0.42)) @ Matrix.Diagonal((0.88, 0.94, 0.835, 1)) @ Matrix.Translation((0, 0, -0.42)) @ o.matrix_basis)
    o.matrix_basis = Matrix()

# ── a wheel for tarmac ───────────────────────────────────────────────────────
def wheel():
    w = 0.235
    R = WHEEL
    prof = rounded([(0.232, -w * 0.42), (0.246, -w * 0.485), (0.288, -w * 0.525), (R - 0.018, -w * 0.485), (R, -w * 0.40), (R, w * 0.40), (R - 0.018, w * 0.485), (0.288, w * 0.525), (0.246, w * 0.485), (0.232, w * 0.42)], [0, 0.008, 0.026, 0.014, 0.012, 0.012, 0.014, 0.026, 0.008, 0], 3)
    out = [lathe('tyre', [tuple(p) for p in prof], RUBBER, 72)]
    # grooves: three round it and short ones across, laid as darker lines
    for x in (-0.050, 0.0, 0.050):
        out.append(lathe('groove', [(R + 0.0006, x - 0.0045), (R + 0.0006, x + 0.0045)], SEAL, 72))
    bm = bmesh.new()
    for i in range(30):
        for x, lean in ((-0.075, 0.5), (0.075, -0.5)):
            m = Matrix.Rotation(2 * math.pi * (i + (0.5 if x > 0 else 0)) / 30, 4, 'X') @ Matrix.Translation((x, 0, R - 0.0005)) @ Matrix.Rotation(lean, 4, 'Z') @ Matrix.Diagonal((0.042, 0.005, 0.003, 1))
            bmesh.ops.create_cube(bm, size=1, matrix=m)
    out.append(from_bm('cuts', bm, (0, 0, 0), SEAL))
    # a line of colour on the side of the rubber
    for r0, r1 in ((0.2835, 0.2865),):
        out.append(lathe('band', [(r0, w * 0.5195), (r1, w * 0.5205)], ALLOY, 72))
    out.append(lathe('barrel', [(0.205, -w * 0.40), (0.214, -w * 0.10), (0.216, w * 0.20), (0.224, w * 0.36), (0.236, w * 0.430), (0.2375, w * 0.468), (0.232, w * 0.480), (0.225, w * 0.462), (0.218, w * 0.36), (0.205, w * 0.10), (0.200, -w * 0.38)], ALLOY, 72))
    x0 = w * 0.40
    N = 16
    for i in range(N):
        a = 2 * math.pi * i / N
        rows = []
        for k in range(12):
            t = k / 11
            r = 0.046 + 0.176 * t
            wide = 0.0165 - 0.0075 * math.sin(min(1, t * 1.25) * math.pi * 0.5) + 0.0085 * max(0, t - 0.72) ** 1.5 * 6
            face = x0 - 0.020 * math.sin(t * math.pi) ** 1.2 - 0.004 + 0.008 * t
            deep = 0.034 - 0.010 * t
            rows.append([(face - deep, r, -wide * 0.8), (face - 0.005, r, -wide), (face, r, -wide * 0.62), (face - 0.0025, r, 0.0), (face, r, wide * 0.62), (face - 0.005, r, wide), (face - deep, r, wide * 0.8)])
        o = grid('spoke', rows, ALLOY, close_v=True)
        o.data.transform(Matrix.Rotation(a, 4, 'X'))
        normals_out(o)
        out.append(o)
    out.append(lathe('hub', [(0.024, x0 + 0.002), (0.030, x0 + 0.010), (0.048, x0 + 0.008), (0.064, x0 + 0.002), (0.066, x0 - 0.03)], ALLOY, 40))
    out.append(lathe('nut', [(0.0005, x0 + 0.030), (0.017, x0 + 0.030), (0.021, x0 + 0.024), (0.023, x0 + 0.002)], STEEL, 6))
    out.append(lathe('cap', [(0.0005, x0 + 0.034), (0.010, x0 + 0.033), (0.012, x0 + 0.029)], SEAL, 20))
    disc = lathe('disc', [(0.060, 0.030), (0.180, 0.030), (0.184, 0.026), (0.184, 0.006), (0.180, 0.002), (0.060, 0.002)], STEEL, 64)
    out.append(disc)
    out.append(lathe('bell', [(0.0005, 0.040), (0.070, 0.040), (0.076, 0.030)], INSIDE, 32))
    return join(out, 'wheel')


one = wheel()
caliper = box('caliper', (0.075, 0.085, 0.185), (0.0, -0.15, 0.0), AMBER, 0.02, seg=4)
wheels = []
for y in (AXLE_F, AXLE_R):
    for s in (1, -1):
        w = one.copy()
        w.data = one.data
        bpy.context.scene.collection.objects.link(w)
        w.name = f"wheel-{'f' if y > 0 else 'r'}{'r' if s > 0 else 'l'}"
        w.location = (s * 0.806, y, WHEEL)
        w.rotation_euler = (0, 0, 0 if s > 0 else math.pi)
        wheels.append(w)
        c = caliper.copy()
        c.location = (s * 0.812, y - 0.145, WHEEL)
        bpy.context.scene.collection.objects.link(c)
        bits.append(c)
bpy.data.objects.remove(one)
bpy.data.objects.remove(caliper)

PX = 420.0
SIZE = 2048


def drawn(o):
    """Lays the bodywork on the picture of the livery: right side, left side, and what is seen from above."""
    me = o.data
    uv = (me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')).data
    for p in me.polygons:
        n = p.normal
        top = abs(n.z) > 0.62 or abs(n.y) > 0.80
        for i in p.loop_indices:
            x, y, z = me.vertices[me.loops[i].vertex_index].co
            if top:
                u, v = 100 + (2.13 - y) * PX, 1232 + 400 - x * PX
            elif n.x > 0:
                u, v = 100 + (y + 2.13) * PX, (1.62 - z) * PX
            else:
                u, v = 100 + (2.13 - y) * PX, 616 + (1.62 - z) * PX
            uv[i].uv = (u / SIZE, 1 - v / SIZE)


import os
livery = ARG.get('--livery')
if livery and os.path.exists(livery):
    nt = PAINT.node_tree
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(livery)
    nt.links.new(t.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
for o in list(bpy.data.objects):
    if o.type == 'MESH' and any(m == PAINT for m in o.data.materials):
        drawn(o)

if '--out' in ARG:
    # One thing for each stuff, wheels apart, and in every point how much of the sky gets to it.
    out = ARG['--out']
    scene = bpy.context.scene
    spin = [w.name for w in wheels]
    for o in list(bpy.data.objects):
        if o.type != 'MESH' or o.name in spin:
            continue
        o.data = o.data.copy() if o.data.users > 1 else o.data
        o.data.transform(o.matrix_world)
        o.matrix_world = Matrix()
    modify(body, 'DECIMATE', ratio=0.34)
    bake_mods(body)
    modify(house, 'DECIMATE', ratio=0.6)
    bake_mods(house)
    whole = join([o for o in bpy.data.objects if o.type == 'MESH' and o.name not in spin], 'car')
    ground = obj('ground', [(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [(0, 1, 2, 3)], SEAL)
    if not scene.world:
        scene.world = bpy.data.worlds.new('w')
    scene.world.light_settings.distance = 1.3
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 48
    scene.render.bake.target = 'VERTEX_COLORS'
    for w in wheels[1:]:
        w.data = w.data.copy()
    for o in [whole, wheels[0]]:
        a = o.data.color_attributes.new('Color', 'BYTE_COLOR', 'POINT')
        o.data.color_attributes.active_color = a
        for x in bpy.context.selected_objects:
            x.select_set(False)
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type='AO')
    bpy.data.objects.remove(ground)
    keep = wheels[0]
    keep.name = 'wheel'
    keep.location = (0, 0, 0)
    for w in wheels[1:]:
        bpy.data.objects.remove(w)
    # The others on the road: the same car with fewer pieces, and nobody looks inside.
    far = whole.copy()
    far.data = whole.data.copy()
    far.name = 'far'
    scene.collection.objects.link(far)
    modify(far, 'DECIMATE', ratio=float(ARG.get('--far', 0.12)))
    bake_mods(far)
    wfar = keep.copy()
    wfar.data = keep.data.copy()
    wfar.name = 'wheel-far'
    scene.collection.objects.link(wfar)
    modify(wfar, 'DECIMATE', ratio=0.22)
    bake_mods(wfar)
    for i in PAINT.node_tree.nodes['Principled BSDF'].inputs['Base Color'].links:
        PAINT.node_tree.links.remove(i)
    print('out', {o.name: tris(o) for o in bpy.data.objects if o.type == 'MESH'})
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_apply=True, export_animations=False, export_texcoords=True)

if '--look' in ARG:
    d = ARG['--look']
    S = int(ARG.get('--samples', 32))
    which = ARG.get('--views', 'bfs')
    if 'f' in which:
        look(f'{d}/car-front.png', (-3.3, 5.3, 1.25), (-0.02, 0.18, 0.58), samples=S, fov=37, hdri=ARG.get('--hdri'), turn=float(ARG.get('--turn', 0)), sky=1.0)
    if 'b' in which:
        look(f'{d}/car-back.png', (3.1, -5.1, 1.55), (0, -0.25, 0.68), samples=S, fov=39, hdri=ARG.get('--hdri'), turn=float(ARG.get('--turn', 0)), sky=1.0)
    if 's' in which:
        look(f'{d}/car-side.png', (7.5, 0.05, 1.05), (0, 0.0, 0.70), samples=S, fov=37, hdri=ARG.get('--hdri'), turn=float(ARG.get('--turn', 0)), sky=1.0)
print('triangles', sum(tris(o) for o in bpy.data.objects if o.type == 'MESH'))
