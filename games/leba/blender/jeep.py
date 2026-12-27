"""
The widest thing on the road: flat sheets, rivets, wheels as tall as a child. Of nobody's make.

    python jeep.py [--look DIR] [--out GLB] [--livery PNG]
"""
import sys
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from body import *

AXLE_F, AXLE_R, R, TRACK = 1.72, -1.56, 0.468, 0.915
FRONT = 2.36
SQUARE = lambda z: 15.0

# ── three shapes: the tub, the bonnet and the cabin ──────────────────────────
tub_f = curve([0.60, 0.70, 0.86, 1.00, 1.055, 1.075], [2.205, 2.255, 2.270, 2.262, 2.245, 2.225])
tub_r = curve([0.60, 0.72, 0.90, 1.075], [-2.26, -2.300, -2.305, -2.300])
tub_w = curve([0.60, 0.66, 0.90, 1.035, 1.062, 1.075], [1.030, 1.055, 1.070, 1.064, 1.055, 1.038])
tub = slices('tub', np.r_[np.linspace(0.60, 1.03, 24), np.linspace(1.036, 1.075, 9)], tub_f, tub_r, tub_w, lambda x, y: 0.0, SQUARE, SQUARE, 0.40, 0.40)
cab_f = curve([1.05, 1.24, 1.30, 1.83, 1.868, 1.888], [1.00, 0.985, 0.955, 0.690, 0.655, 0.610])
cab_r = curve([1.05, 1.20, 1.83, 1.868, 1.888], [-2.300, -2.296, -2.205, -2.185, -2.140])
cab_w = curve([1.05, 1.18, 1.83, 1.868, 1.888], [1.046, 1.040, 0.935, 0.918, 0.880])
cabin = slices('cabin', np.r_[np.linspace(1.05, 1.82, 34), np.linspace(1.83, 1.888, 12)], cab_f, cab_r, cab_w, lambda x, y: 0.018 * (1 - (x / 0.9) ** 2), SQUARE, SQUARE, 0.35, 0.35)


def bonnet_z(y):
    return float(np.interp(y, [0.80, 1.05, 2.10, 2.215, 2.245], [1.292, 1.288, 1.158, 1.122, 1.085]))


rows = []
for y in np.r_[np.linspace(0.80, 2.12, 34), np.linspace(2.15, 2.245, 12)]:
    w, z = 0.775 - 0.055 * (y - 0.8) / 1.47, bonnet_z(y)
    top = [(w - 0.0, 1.035), (w - 0.0, z - 0.075), (w - 0.006, z - 0.040), (w - 0.024, z - 0.014), (w - 0.055, z)]
    # its middle stands up, with a step on each side
    raised = lambda x: 0.020 * (1 / (1 + math.exp((abs(x) - 0.40) / 0.012))) * float(np.interp(y, [0.95, 1.05, 2.02, 2.14], [0, 1, 1, 0]))
    row = top + [(x, z + raised(x) + 0.010 * (1 - (x / w) ** 2)) for x in np.linspace(w - 0.09, 0, 26)]
    rows.append([(0.0, y, 1.035)] + [(x, y, q) for x, q in row])
rows = [[(0.0, rows[0][0][1], p[2]) for p in rows[0]]] + rows + [[(0.0, rows[-1][0][1], p[2]) for p in rows[-1]]]
bonnet = grid('bonnet', rows, PAINT)
closed(bonnet)
TUB, CAB, HOOD = tree_of(tub), tree_of(cabin), tree_of(bonnet)
WHOLE = tree_of(tub, cabin, bonnet)

# ── panes: flat, in two in front ─────────────────────────────────────────────
up = V((0, 0.89, 0.45))
panes = both([o for o in []])
tools_c, sheets = [], []


def window(axis, shape, r=0.035, way=None, twice=False):
    t, g = pane(CAB, axis, shape, r, 0.022, 0.16, way)
    tools_c.append(t)
    sheets.extend(g)
    if twice:
        tools_c.append(mirrored(t))
        sheets.extend([mirrored(o) for o in g])
    # a frame that is screwed on
    f = strip(CAB, axis, rounded(shape, r, 5, True), 0.030, 0.007, BLACK, True)
    sheets.append(f)
    if twice:
        sheets.append(mirrored(f))


window('front', [(0.045, 1.345), (0.045, 1.790), (0.800, 1.790), (0.880, 1.345)], way=up, twice=True)
window('right', [(0.800, 1.330), (0.610, 1.775), (-0.040, 1.775), (-0.040, 1.330)], twice=True)
window('right', [(-0.190, 1.330), (-0.190, 1.775), (-0.960, 1.775), (-0.960, 1.330)], twice=True)
window('right', [(-1.120, 1.330), (-1.120, 1.775), (-2.055, 1.775), (-2.110, 1.330)], twice=True)
window('back', [(-0.780, 1.345), (-0.720, 1.770), (0.720, 1.770), (0.780, 1.345)])
for g in sheets:
    put(g)

# ── what is taken out ────────────────────────────────────────────────────────
less = lambda f, d: (lambda z: f(z) + d)
rz = np.linspace(0.74, 1.845, 30)
room = slices('room', rz, lambda z: (cab_f(z) if z > 1.05 else 1.00) - 0.045, lambda z: (cab_r(z) if z > 1.05 else -2.29) + 0.045, lambda z: min(cab_w(z), 1.04) - 0.040, lambda x, y: 0.0, SQUARE, SQUARE, 0.35, 0.35, material=SEAL)
tools_t = [room.copy()]
tools_t[0].data = room.data.copy()
bpy.context.scene.collection.objects.link(tools_t[0])


def arch(y):
    """Not round: a sheet cut with four straight cuts."""
    return [tuple(p) for p in rounded([(y - 0.620, 0.40), (y - 0.590, 0.80), (y - 0.350, 1.010), (y + 0.350, 1.010), (y + 0.590, 0.80), (y + 0.620, 0.40)], [0, 0.10, 0.12, 0.12, 0.10, 0], 5, False)]


for y in (AXLE_F, AXLE_R):
    for s in (1, -1):
        tools_t.append(prism('arch', arch(y), 0.62, SEAL, 'X', s * 0.98))
# the mouth: a row of triangles, up and down, as on our cloths
nose = []
for i in range(-4, 5):
    x, u = i * 0.098, 1 if i % 2 == 0 else -1
    t = [(x - 0.083 * u, 0.800 if u > 0 else 1.020), (x, 1.020 if u > 0 else 0.800), (x + 0.083 * u, 0.800 if u > 0 else 1.020)]
    nose.append([tuple(p) for p in rounded(t, 0.012, 3, True)])
for t in nose:
    tools_t.append(prism('mouth', t, 0.26, SEAL, 'Y', 2.30))
for s in (1, -1):
    ring = [(s * 0.680 + 0.108 * math.cos(a), 0.915 + 0.108 * math.sin(a)) for a in (2 * math.pi * i / 40 for i in range(40))]
    tools_t.append(prism('eye', ring, 0.26, SEAL, 'Y', 2.30))
    tools_t.append(prism('turn', [tuple(p) for p in rounded([(s * 0.850, 0.985), (s * 0.965, 0.985), (s * 0.965, 0.855), (s * 0.850, 0.855)], 0.015, 3, True)], 0.10, SEAL, 'Y', 2.27))
    tools_t.append(prism('rear', [tuple(p) for p in rounded([(s * 0.880, 1.020), (s * 1.000, 1.020), (s * 1.000, 0.760), (s * 0.880, 0.760)], 0.015, 3, True)], 0.10, SEAL, 'Y', -2.30))
carve(tub, tools_t)
carve(cabin, [room] + tools_c)
for o, tree in ((tub, TUB), (cabin, CAB)):
    o.data.materials.append(INSIDE)
    for p in o.data.polygons:
        p.material_index = 1 if tree.find_nearest(p.center)[3] > 0.0035 else 0
for o in (tub, cabin, bonnet):
    edge(o, 0.006, 40, 2)
    auto_smooth(o, 28)


def rivets(axis, pts, every=0.075, r=0.0065, tree=None, twice=True):
    bm = bmesh.new()
    d = LOOK[axis]
    for p in dense(pts, False, every):
        q = onto(tree or WHOLE, axis, *p)
        if q:
            bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r, matrix=Matrix.Translation(q) @ Matrix.Diagonal(tuple(0.55 if abs(c) > 0.5 else 1 for c in d) + (1,)))
    o = put(from_bm('rivets', bm, (0, 0, 0), PAINT))
    if twice:
        put(mirrored(o))


# ── the face ─────────────────────────────────────────────────────────────────
put(grid('dark', [[(x, 2.175, z) for x in (-0.50, 0.50)] for z in (0.78, 1.04)], SEAL))
for t in nose:
    y = 2.262
    c = np.mean(t, 0)
    ring = lambda k, d: [(c[0] + (p[0] - c[0]) * k, TUB.ray_cast(V((p[0], 4, p[1])), V((0, -1, 0)))[0].y + d, c[1] + (p[1] - c[1]) * k) for p in t]
    put(grid('edge', [ring(1.0, -0.05), ring(1.0, 0.004), ring(1.14, 0.004), ring(1.16, -0.004)], BLACK, close_v=True))
for z in np.linspace(0.815, 1.005, 12):
    put(tube('core', [(-0.48, 2.195, z), (0.48, 2.195, z)], 0.0035, STEEL, 6))
for s in (1, -1):
    c = V((s * 0.680, 2.262, 0.915))
    put(lathe('bezel', [(0.092, -0.06), (0.094, 0.006), (0.108, 0.010), (0.120, 0.006), (0.122, -0.012)], BLACK, 48, 'Y', c))
    put(lathe('bowl', [(0.0005, -0.075), (0.040, -0.068), (0.075, -0.035), (0.093, -0.004)], CHROME, 40, 'Y', c))
    put(lathe('bulb', [(0.0005, -0.018), (0.018, -0.024), (0.024, -0.045), (0.020, -0.072)], LAMP, 24, 'Y', c))
    put(lathe('glass', [(0.0005, 0.016), (0.040, 0.013), (0.072, 0.006), (0.093, -0.003)], COVER, 40, 'Y', c))
    # a cross in front of each, against stones
    for a in (math.pi / 4, -math.pi / 4):
        put(tube('guard', [c + V((-0.112 * math.cos(a), 0.008, -0.112 * math.sin(a))), c + V((0, 0.036, 0)), c + V((0.112 * math.cos(a), 0.008, 0.112 * math.sin(a)))], 0.0050, BLACK, 8))
    B('turn', (0.105, 0.030, 0.120), (s * 0.9075, 2.242, 0.920), TURN, 0.010)
    for z, m in ((0.980, TAIL), (0.900, TURN), (0.815, PLATE)):
        B('lamp', (0.108, 0.030, 0.072), (s * 0.940, -2.288, z), m, 0.008)
    # hooks to be pulled out with
    for y, d in ((2.375, 1), (-2.42, -1)):
        put(tube('hook', [(s * 0.46 + 0.045 * math.cos(a), y + d * 0.062 * math.sin(a), 0.655) for a in np.linspace(-0.25, math.pi + 0.25, 16)], 0.014, AMBER, 12))
# the bumper: a beam, and a winch in it
beam = prism('beam', [tuple(p) for p in rounded([(-0.98, 0.735), (0.98, 0.735), (0.98, 0.630), (0.80, 0.560), (-0.80, 0.560), (-0.98, 0.630)], 0.02, 3, True)], 0.13, BLACK, 'Y', 2.325)
put(edge(beam, 0.010, segments=3))
put(lathe('drum', [(0.0005, -0.16), (0.055, -0.16), (0.055, -0.13), (0.034, -0.125), (0.034, 0.125), (0.055, 0.13), (0.055, 0.16), (0.0005, 0.16)], STEEL, 32, 'X', (0, 2.400, 0.648)))
for i in range(11):
    put(tube('rope', [(-0.115 + i * 0.023, 2.400 + 0.043 * math.cos(a), 0.648 + 0.043 * math.sin(a)) for a in (2 * math.pi * k / 16 for k in range(16))], 0.0095, PLATE, 6, True))
B('winch', (0.40, 0.11, 0.030), (0, 2.400, 0.585), BLACK, 0.008)
for s in (1, -1):
    put(tube('bull', smooth_path([(s * 0.50, 2.385, 0.66), (s * 0.50, 2.420, 0.86), (s * 0.47, 2.415, 1.07), (s * 0.40, 2.405, 1.125), (0, 2.405, 1.130)], 7), 0.024, BLACK, 14))
    put(tube('bull', [(s * 0.495, 2.42, 0.905), (s * 0.25, 2.422, 0.905)], 0.016, BLACK, 10))
B('board', (0.44, 0.010, 0.110), (0, 2.398, 0.775), PLATE, 0.004)
put(written('LEBA 61', (0, 2.4045, 0.775), 0.080, (math.pi / 2, 0, math.pi)))

# ── the bonnet, its slats and its latches ────────────────────────────────────
for s in (1, -1):
    for i in range(7):
        y = 1.26 + i * 0.072
        B('slat', (0.215, 0.050, 0.008), (s * 0.545, y, bonnet_z(y) + 0.018), BLACK, 0.003, rot=(0.34, 0, 0))
    for y in (1.12, 2.00):
        q = onto(WHOLE, 'right', y, bonnet_z(y) - 0.085)
        for o in (box('latch', (0.022, 0.034, 0.085), (q.x + 0.008, y, q.z), BLACK, 0.006), box('loop', (0.014, 0.050, 0.014), (q.x + 0.020, y, q.z - 0.030), STEEL, 0.004)):
            put(o if s > 0 else mirrored(o))
            if s < 0:
                bpy.data.objects.remove(o)
put(tube('frame', [(-0.375, 1.20, bonnet_z(1.2) + 0.032), (0.375, 1.20, bonnet_z(1.2) + 0.032)], 0.010, BLACK, 8))
S = lambda axis, pts, c=False, tree=None, **k: seam(tree or WHOLE, axis, pts, c, **k)
put(S('above', [(-0.735, 1.03), (0.735, 1.03)], wide=0.008))

# ── doors, hinges, rivets ────────────────────────────────────────────────────
D1 = rounded([(0.930, 1.130), (0.660, 1.825), (-0.115, 1.825), (-0.115, 0.690), (0.980, 0.690), (0.980, 1.060)], 0.05, 5, True)
D2 = rounded([(-0.140, 1.825), (-1.035, 1.825), (-1.035, 1.080), (-0.900, 0.880), (-0.800, 0.690), (-0.140, 0.690)], 0.05, 5, True)
line = [S('right', D1, True, wide=0.010), S('right', D2, True, wide=0.010)]
for y0, y1 in ((0.88, 0.20), (-0.22, -0.78)):
    # a panel pressed into each door, or a flat sheet would sing
    line.append(strip(WHOLE, 'right', rounded([(y0 - 0.04, 0.985), (y1 + 0.02, 0.985), (y1 + 0.02, 0.775), (y0 - 0.04, 0.775)], 0.05, 5, True), 0.014, 0.005, PAINT, True))
for y in (0.955, -0.165):
    for z in (0.80, 1.16):
        q = onto(WHOLE, 'right', y, z)
        line += [box('hinge', (0.016, 0.110, 0.055), (q.x + 0.006, y - 0.02, z), PAINT, 0.005), lathe('pin', [(0.0005, 0.036), (0.012, 0.034), (0.012, -0.034), (0.0005, -0.036)], PAINT, 14, 'Z', (q.x + 0.018, y + 0.022, z))]
for y in (0.045, -0.915):
    q = onto(WHOLE, 'right', y, 1.170)
    line += [box('plate', (0.008, 0.130, 0.070), (q.x + 0.003, y, 1.170), BLACK, 0.004), box('lever', (0.022, 0.105, 0.022), (q.x + 0.022, y, 1.178), BLACK, 0.008)]
line += [strip(WHOLE, 'right', [(0.96, 1.060), (-2.24, 1.060)], 0.020, 0.006, PAINT)]
# the lips of the arches
for y in (AXLE_F, AXLE_R):
    rows = []
    for p in arch(y):
        c = np.array((y, 0.60))
        e = np.array(p) + (np.array(p) - c) * 0.030
        q = TUB.ray_cast(V((3, min(max(e[0], -2.18), 2.14), max(0.665, min(e[1], 1.02)))), V((-1, 0, 0)))[0]
        x = q.x if q else 1.06
        rows.append([(x - 0.06, p[0], p[1]), (x + 0.050, p[0], p[1]), (x + 0.056, *((np.array(p) * 0.5 + e * 0.5))), (x + 0.046, *e), (x - 0.01, *e)])
    lip = grid('lip', rows, BLACK, flip=True)
    line.append(thick(lip, 0.006, 0))
# a step under the doors
line += [tube('step', smooth_path([(1.02, 1.08, 0.60), (1.10, 1.02, 0.545), (1.11, 0.90, 0.540), (1.11, -0.78, 0.540), (1.10, -0.88, 0.545), (1.02, -0.94, 0.60)], 6), 0.030, BLACK, 14)]
line += [box('tread', (0.10, 0.36, 0.010), (1.075, y, 0.572), BLACK, 0.003) for y in (0.45, -0.45)]
for o in both(line):
    put(o)
for y0, y1, z in ((0.98, -2.24, 1.100), (0.62, -2.15, 1.842)):
    rivets('right', [(y0, z), (y1, z)], 0.082)
rivets('right', [(-1.10, 1.14), (-1.10, 1.80)], 0.080)
rivets('right', [(1.10, 0.700), (1.10, 1.03)], 0.070)
rivets('front', [(0.08, 1.835), (0.86, 1.835)], 0.080)
rivets('above', [(0.80, 1.10), (0.76, 2.15)], 0.085, twice=True)
rivets('back', [(0.84, 1.10), (0.0, 1.10)], 0.080)
for x in (0.0, 0.42, 0.84):
    rivets('above', [(x, 0.50), (x, -2.05)], 0.16, twice=x > 0)

# ── the tail: a gate, the wheel that is spare, cans ──────────────────────────
put(S('back', rounded([(-0.830, 1.310), (0.830, 1.310), (0.830, 0.700), (-0.830, 0.700)], 0.04, 4, True), True, wide=0.010))
put(S('back', rounded([(-0.845, 1.325), (-0.765, 1.830), (0.765, 1.830), (0.845, 1.325)], 0.04, 4, True), True, wide=0.010))
B('beam', (1.70, 0.12, 0.110), (0, -2.355, 0.655), BLACK, 0.014)
B('board', (0.44, 0.010, 0.110), (-0.50, -2.316, 0.820), PLATE, 0.004)
put(written('LEBA 61', (-0.50, -2.3225, 0.820), 0.080, (math.pi / 2, 0, 0)))
for x in (0.60, 0.76):
    can = box('can', (0.135, 0.150, 0.40), (x, -2.395, 1.000), AMBER if x < 0.7 else PAINT, 0.026, seg=4)
    put(can)
    for k in (1, -1):
        put(tube('cross', [(x - 0.045, -2.473, 1.0 - k * 0.13), (x + 0.045, -2.473, 1.0 + k * 0.13)], 0.006, SEAL, 6))
    put(tube('grip', [(x, -2.36, 1.20), (x, -2.36, 1.225), (x, -2.43, 1.225), (x, -2.43, 1.20)], 0.009, SEAL, 8))
for z in (0.90, 1.10):
    B('strap', (0.325, 0.010, 0.022), (0.68, -2.474, z), SEAL, 0.002)

# ── on the roof ──────────────────────────────────────────────────────────────
top = lambda x, y, d=0.0: onto(CAB, 'above', x, y) + V((0, 0, d))
for i in range(5):
    x = (i - 2) * 0.17
    put(lathe('marker', [(0.0005, 0.030), (0.020, 0.026), (0.030, 0.010), (0.034, -0.004)], TURN, 20, 'Z', top(x, 0.52)))
for s in (1, -1):
    put(tube('rail', smooth_path([top(s * 0.80, 0.34), top(s * 0.80, 0.28, 0.12), top(s * 0.80, 0.10, 0.150), top(s * 0.80, -1.85, 0.150), top(s * 0.80, -2.02, 0.12), top(s * 0.80, -2.07)], 7), 0.017, BLACK, 12))
    for y in (-0.35, -0.85, -1.35):
        put(tube('post', [top(s * 0.80, y, -0.01), top(s * 0.80, y, 0.150)], 0.013, BLACK, 10))
for y in np.linspace(0.12, -1.86, 11):
    put(tube('slat', [(-0.80, y, 1.985), (0.80, y, 1.985)], 0.010, BLACK, 8))
B('bar', (1.10, 0.075, 0.070), (0, 0.235, 2.075), BLACK, 0.014)
for s in (1, -1):
    put(tube('stay', [top(s * 0.50, 0.20, -0.01), (s * 0.50, 0.215, 2.05)], 0.012, BLACK, 10))
for i in range(12):
    q = V(((i - 5.5) * 0.086, 0.274, 2.075))
    put(lathe('spot', [(0.010, -0.018), (0.024, -0.006), (0.029, 0.002)], CHROME, 18, 'Y', q))
    put(lathe('spot-light', [(0.0005, -0.004), (0.010, -0.010)], LAMP, 12, 'Y', q))
# what it breathes through, above the water
put(tube('snorkel', smooth_path([(0.800, 1.20, 1.165), (0.900, 1.13, 1.200), (0.985, 1.045, 1.260), (0.965, 0.905, 1.500), (0.915, 0.735, 1.800), (0.900, 0.690, 1.930)], 7), 0.036, BLACK, 16))
put(box('mouth', (0.095, 0.120, 0.130), (0.900, 0.705, 1.985), BLACK, 0.026, seg=4))
for i in range(4):
    B('slit', (0.078, 0.006, 0.010), (0.900, 0.767, 1.945 + i * 0.025), SEAL, 0.002)
put(tube('aerial', [(-0.93, 1.62, 1.07), (-0.94, 1.55, 1.75), (-0.95, 1.36, 2.42)], [0.008, 0.0045, 0.0025], SEAL, 6))
put(tube('coil', [(-0.93 + 0.018 * math.cos(a), 1.62 + 0.018 * math.sin(a), 1.075 + a * 0.0032) for a in np.linspace(0, 12 * math.pi, 90)], 0.004, STEEL, 6))
for s in (1, -1):
    put(box('mirror', (0.200, 0.055, 0.270), (s * 1.200, 0.860, 1.420), BLACK, 0.022, seg=4, rot=(0, 0, -s * 0.12)))
    B('mirror-glass', (0.170, 0.004, 0.235), (s * 1.196, 0.830, 1.420), CHROME, 0.002, rot=(0, 0, -s * 0.12))
    for z in (1.29, 1.56):
        put(tube('arm', [(s * 0.985, 0.840 - (z - 1.29) * 0.4, z), (s * 1.08, 0.880, z), (s * 1.18, 0.870, z)], 0.011, BLACK, 8))
    for x0 in (0.40, ):
        a = [onto(CAB, 'front', s * x, z, d) for x, z, d in ((0.46, 1.320, 0.024), (0.40, 1.470, 0.024), (0.33, 1.640, 0.018))]
        put(tube('wiper', a, 0.0065, SEAL, 6))
        put(tube('blade', [onto(CAB, 'front', s * (0.33 + k * 0.02), 1.640 + k * 0.10, 0.012) for k in np.linspace(-1.1, 1.1, 8)], 0.0055, SEAL, 6))

# ── underneath: arms, springs, shafts ────────────────────────────────────────
B('floor', (1.50, 4.2, 0.10), (0, 0, 0.62), SEAL, 0.02)
for s in (1, -1):
    B('beam', (0.10, 4.3, 0.14), (s * 0.44, 0, 0.545), SEAL, 0.02)
for y in (AXLE_F, AXLE_R):
    for s in (1, -1):
        for k in (0.20, -0.20):
            put(tube('arm', [(s * 0.38, y + k, 0.50), (s * 0.76, y + k * 0.25, 0.415)], 0.026, INSIDE, 10))
            put(tube('arm', [(s * 0.40, y + k, 0.70), (s * 0.76, y + k * 0.25, 0.600)], 0.022, INSIDE, 10))
        put(tube('shaft', [(s * 0.12, y, 0.56), (s * 0.80, y, R + 0.02)], 0.028, STEEL, 12))
        put(tube('spring', [(s * (0.60 + 0.052 * math.cos(a)), y + 0.052 * math.sin(a), 0.46 + a * 0.0115) for a in np.linspace(0, 11 * math.pi, 110)], 0.0085, AMBER, 7))
        put(tube('damper', [(s * 0.60, y, 0.44), (s * 0.60, y, 0.90)], 0.022, STEEL, 12))
        put(grid('liner', [[(x, p[0], p[1] + 0.004) for p in arch(y)] for x in (s * 0.60, s * 1.05)], SEAL))
        put(grid('liner', [[(s * 0.60, p[0], p[1]) for p in arch(y)], [(s * 0.60, y, 0.45)] * len(arch(y))], SEAL))
    put(lathe('diff', [(0.0005, -0.14), (0.08, -0.12), (0.125, 0.0), (0.08, 0.12), (0.0005, 0.14)], INSIDE, 24, 'Y', (0, y, 0.55)))

# ── inside ───────────────────────────────────────────────────────────────────
I('dash', (1.90, 0.34, 0.26), (0, 0.76, 1.215), INSIDE, 0.05)
I('tunnel', (0.78, 2.6, 0.42), (0, -0.30, 0.95), INSIDE, 0.05)
for y in (0.10, -0.86):
    for s in (1, -1):
        seat(s * 0.70, y, 1.02, 0.48, 0.60)
driver(0.70, 0.10, 1.02, (0.70, 0.52, 1.27))


def face(w):
    x = w * 0.16
    out = [lathe('rim', [(0.205, -w * 0.40), (0.214, x * 0.2), (0.217, w * 0.30), (0.222, w * 0.44), (0.2300, w * 0.482), (0.2335, w * 0.462), (0.232, w * 0.40)], BLACK, 64)]
    disc = lathe('disc', [(0.0005, x + 0.012), (0.095, x + 0.012), (0.120, x + 0.002), (0.176, x - 0.018), (0.216, x - 0.006), (0.216, x - 0.016), (0.176, x - 0.030), (0.120, x - 0.012), (0.0005, x)], BLACK, 96)
    holes = []
    for i in range(8):
        a = 2 * math.pi * (i + 0.5) / 8
        t = [(0.192, a - 0.17), (0.192, a + 0.17), (0.142, a)] if i % 2 else [(0.142, a - 0.19), (0.142, a + 0.19), (0.196, a)]
        holes.append(prism('h', [tuple(p) for p in rounded([(r * math.cos(b), r * math.sin(b)) for r, b in t], 0.009, 3, True)], 0.4, SEAL, 'X'))
    out.append(pierced(disc, holes))
    # the ring that holds the tyre on, with all its bolts
    out.append(lathe('lock', [(0.199, w * 0.30), (0.204, w * 0.345), (0.226, w * 0.485), (0.232, w * 0.495), (0.234, w * 0.47)], STEEL, 64))
    for n, r, h, m in ((8, 0.080, x + 0.010, CHROME), (20, 0.2185, w * 0.455, SEAL)):
        for i in range(n):
            a = 2 * math.pi * i / n
            b = lathe('nut', [(0.0005, 0.013), (0.0070, 0.012), (0.0085, 0.008), (0.009, -0.004)], m, 6)
            b.location = (h, r * math.cos(a), r * math.sin(a))
            out.append(b)
    out.append(lathe('hub', [(0.0005, x + 0.085), (0.034, x + 0.084), (0.044, x + 0.074), (0.050, x + 0.050), (0.056, x + 0.010)], INSIDE, 32))
    out.append(lathe('hub-cap', [(0.0005, x + 0.092), (0.018, x + 0.090), (0.022, x + 0.083)], AMBER, 24))
    return out


stand(wheel(R, 0.300, 0.232, face, knobs=True), (AXLE_F, AXLE_R), TRACK, R)

finish('jeep', [tub, cabin, bonnet], FRONT, 2.02, 300, {
    'f': ((-3.9, 6.3, 1.55), (0.0, 0.10, 0.98), 37),
    'b': ((3.9, -6.2, 2.0), (0, -0.20, 0.98), 38),
    's': ((9.2, 0.0, 1.25), (0, 0.0, 1.05), 37),
})
