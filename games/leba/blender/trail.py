"""
The one that got to every village before the road did: a flat bonnet, a white roof, a wheel on its back. Of nobody's make.

    python trail.py [--look DIR] [--out GLB] [--livery PNG]
"""
import sys
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from body import *

AXLE_F, AXLE_R, R, TRACK = 1.330, -1.060, 0.392, 0.735
FRONT = 2.05
SQ = lambda z: 9.0

# ── the tub, the bonnet, the cabin and its white hat ─────────────────────────
tub_f = curve([0.52, 0.60, 1.02, 1.10], [0.92, 0.935, 0.935, 0.930])
tub_r = curve([0.52, 0.62, 1.02, 1.10], [-1.880, -1.915, -1.915, -1.910])
tub_w = curve([0.52, 0.60, 0.80, 1.02, 1.08, 1.10], [0.770, 0.788, 0.796, 0.792, 0.782, 0.770])
tub = slices('tub', np.r_[np.linspace(0.52, 1.06, 26), np.linspace(1.068, 1.10, 7)], tub_f, tub_r, tub_w, lambda x, y: 0.0, SQ, SQ, 0.25, 0.25)
cab_f = curve([1.08, 1.16, 1.68, 1.705], [0.905, 0.890, 0.700, 0.680])
cab_r = curve([1.08, 1.68, 1.705], [-1.900, -1.850, -1.840])
cab_w = curve([1.08, 1.16, 1.68, 1.705], [0.768, 0.764, 0.712, 0.700])
cabin = slices('cabin', np.r_[np.linspace(1.08, 1.70, 36)], cab_f, cab_r, cab_w, lambda x, y: 0.0, SQ, SQ, 0.25, 0.25)
hat = slices('hat', np.r_[np.linspace(1.700, 1.712, 3), np.linspace(1.720, 1.790, 12)], curve([1.70, 1.712, 1.74, 1.79], [0.800, 0.812, 0.800, 0.690]), curve([1.70, 1.712, 1.74, 1.79], [-1.890, -1.900, -1.890, -1.790]), curve([1.70, 1.712, 1.74, 1.79], [0.756, 0.766, 0.758, 0.668]), lambda x, y: 0.050 * max(0, 1 - abs(x / 0.70) ** 2.2) * max(0, 1 - abs((y + 0.55) / 1.36) ** 5), lambda z: 7.0, lambda z: 7.0, 0.30, 0.30, material=PLATE)


def top_z(y):
    return float(np.interp(y, [0.88, 1.10, 1.95, 2.02, 2.05], [1.165, 1.160, 1.092, 1.075, 1.045]))


rows = []
for y in np.r_[np.linspace(0.88, 1.92, 28), np.linspace(1.94, 2.05, 12)]:
    w, z = float(np.interp(y, [0.88, 2.05], [0.690, 0.470])), top_z(y)
    side = [(w, 0.70), (w, z - 0.110), (w - 0.006, z - 0.060), (w - 0.026, z - 0.022), (w - 0.066, z - 0.002)]
    row = side + [(x, z + 0.014 * (1 - (x / w) ** 2) - 0.002) for x in np.linspace(w - 0.11, 0, 20)]
    rows.append([(0.0, y, 0.70)] + [(x, y, q) for x, q in row])
rows = [[(0.0, rows[0][0][1], p[2]) for p in rows[0]]] + rows + [[(0.0, rows[-1][0][1], p[2]) for p in rows[-1]]]
bonnet = grid('bonnet', rows, PAINT)
closed(bonnet)

# the wings over the front wheels: flat on top, round in front
wing = []
for i in range(41):
    t = i / 40
    y = 0.90 + 1.10 * min(1, t * 1.55)
    z = 0.925 - 0.02 * t
    if t > 0.645:
        a = (t - 0.645) / 0.355 * math.pi * 0.50
        y, z = 1.840 + 0.170 * math.sin(a), 0.742 + 0.170 * math.cos(a)
    wing.append([(0.400, y, z), (0.700, y, z), (0.775, y, z - 0.004), (0.806, y - 0.012 * (t > 0.9), z - 0.030), (0.810, y - 0.02 * (t > 0.9), z - 0.075)])
w_ = grid('wing', wing, PAINT)
thick(w_, 0.010)
for o in both([w_]):
    put(o)

TUB, CAB, HOOD, HAT = tree_of(tub), tree_of(cabin), tree_of(bonnet), tree_of(hat)
WHOLE = tree_of(tub, cabin, bonnet, hat)

# ── panes ────────────────────────────────────────────────────────────────────
tools_c = []


def window(axis, shape, r=0.05, way=None, twice=False):
    t, g = pane(CAB, axis, shape, r, 0.016, 0.14, way)
    tools_c.append(t)
    for o in g:
        put(o)
    if twice:
        tools_c.append(mirrored(t))
        for o in g:
            put(mirrored(o))


window('front', [(-0.660, 1.205), (-0.625, 1.650), (0.625, 1.650), (0.660, 1.205)], 0.06, V((0, 0.94, 0.34)))
window('right', [(0.735, 1.190), (0.595, 1.645), (-0.060, 1.645), (-0.060, 1.190)], twice=True)
window('right', [(-0.235, 1.220), (-0.235, 1.625), (-1.690, 1.615), (-1.720, 1.220)], 0.13, twice=True)
window('back', [(-0.560, 1.240), (-0.535, 1.620), (0.535, 1.620), (0.560, 1.240)], 0.07)

# ── what is taken out ────────────────────────────────────────────────────────
room = lambda: slices('room', np.linspace(0.66, 1.695, 26), lambda z: (cab_f(z) if z > 1.08 else 0.91) - 0.040, lambda z: (cab_r(z) if z > 1.08 else -1.90) + 0.040, lambda z: min(cab_w(max(z, 1.08)), 0.77) - 0.034, lambda x, y: 0.0, SQ, SQ, 0.22, 0.22, material=SEAL)


def arch(y, r, n=44):
    a = [(y + r * math.cos(t), R + 0.03 + r * math.sin(t)) for t in (math.pi * i / n for i in range(n + 1))]
    return a + [(y - r, 0.2), (y + r, 0.2)]


tools_t = [room()] + [prism('arch', arch(AXLE_R, 0.462), 0.52, SEAL, 'X', s * 0.80) for s in (1, -1)]
carve(tub, tools_t)
carve(cabin, [room()] + tools_c)
carve(bonnet, [prism('mouth', [tuple(p) for p in rounded([(-0.395, 0.985), (0.395, 0.985), (0.395, 0.755), (-0.395, 0.755)], 0.10, 6, True)], 0.10, SEAL, 'Y', 2.05)])
for o, tree in ((tub, TUB), (cabin, CAB), (bonnet, HOOD)):
    o.data.materials.append(INSIDE)
    for p in o.data.polygons:
        p.material_index = 1 if tree.find_nearest(p.center)[3] > 0.0035 else 0
for o in (tub, cabin, bonnet, hat):
    edge(o, 0.005, 40, 2)
    auto_smooth(o, 30)

# ── the face: a white mask with two round eyes and a net between ─────────────
MASK = rounded([(-0.690, 1.000), (0.690, 1.000), (0.690, 0.745), (-0.690, 0.745)], 0.115, 9, True)
IN = rounded([(-0.660, 0.972), (0.660, 0.972), (0.660, 0.773), (-0.660, 0.773)], 0.098, 9, True)
ring = lambda P, y: [(p[0], y, p[1]) for p in P]
put(grid('mask', [ring(MASK, 1.985), ring(MASK, 2.062), ring([m * 0.985 + np.array((0, 0.0131)) for m in MASK], 2.072), ring(IN, 2.072), ring(IN, 2.040)], PLATE, close_v=True))
put(obj('dark', [(p[0], 2.030, p[1]) for p in IN], [tuple(range(len(IN)))], SEAL, smooth=False))
net = in_poly([(-0.405, 0.965), (0.405, 0.965), (0.405, 0.780), (-0.405, 0.780)])
vs, fs, st = [], [], 0.044
for j in range(5):
    for i in range(-20, 21):
        x, z0 = i * st * 0.5, 0.781 + j * st * 0.86
        u, zc = (1 if (i + j) % 2 == 0 else -1), z0 + st * 0.43
        if not net(x, zc):
            continue
        t = [(x - st / 2, z0 if u > 0 else z0 + st * 0.86), (x + st / 2, z0 if u > 0 else z0 + st * 0.86), (x, z0 + st * 0.86 if u > 0 else z0)]
        n = len(vs)
        for k, y in ((1.0, 2.040), (0.98, 2.052), (0.76, 2.052), (0.72, 2.032)):
            vs += [(x + (a - x) * k, y, zc + (b - zc) * k) for a, b in t]
        for a in (0, 3, 6):
            fs += [(n + a + k, n + a + (k + 1) % 3, n + a + 3 + (k + 1) % 3, n + a + 3 + k) for k in range(3)]
put(obj('net', vs, fs, BLACK, smooth=False))
for s in (1, -1):
    q = V((s * 0.535, 2.052, 0.873))
    put(lathe('bezel', [(0.082, -0.01), (0.084, 0.016), (0.092, 0.020), (0.098, 0.012), (0.099, -0.012)], CHROME, 44, 'Y', q))
    put(lathe('bowl', [(0.0005, -0.055), (0.035, -0.048), (0.064, -0.024), (0.083, 0.006)], CHROME, 40, 'Y', q))
    put(lathe('bulb', [(0.0005, -0.004), (0.014, -0.008), (0.020, -0.028), (0.016, -0.052)], LAMP, 22, 'Y', q))
    put(lathe('glass', [(0.0005, 0.026), (0.034, 0.023), (0.062, 0.016), (0.083, 0.008)], COVER, 40, 'Y', q))
    # what blinks stands on the wing
    q = V((s * 0.660, 1.900, 0.925))
    put(lathe('stalk', [(0.018, -0.03), (0.016, 0.01), (0.022, 0.018)], BLACK, 20, 'Z', q))
    put(lathe('blink-back', [(0.0005, -0.040), (0.028, -0.036), (0.038, -0.010), (0.040, 0.0)], CHROME, 28, 'Y', q + V((0, 0.0, 0.050))))
    put(lathe('blink', [(0.040, 0.0), (0.036, 0.018), (0.020, 0.028), (0.0005, 0.031)], TURN, 28, 'Y', q + V((0, 0.0, 0.050))))
    # the nose under the wing
    put(tube('hook', [(s * 0.40 + 0.036 * math.cos(a), 2.180 + 0.050 * math.sin(a), 0.565) for a in np.linspace(-0.25, math.pi + 0.25, 14)], 0.0115, AMBER, 10))
B('apron', (1.36, 0.020, 0.150), (0, 1.985, 0.690), PAINT, 0.008)
put(edge(prism('beam', [tuple(p) for p in rounded([(-0.80, 0.620), (0.80, 0.620), (0.80, 0.500), (-0.80, 0.500)], 0.02, 3, True)], 0.095, BLACK, 'Y', 2.135), 0.012, segments=3))
B('board', (0.44, 0.010, 0.105), (0, 2.190, 0.560), PLATE, 0.004)
put(written('LEBA 68', (0, 2.1965, 0.560), 0.078, (math.pi / 2, 0, math.pi)))

# ── bonnet, screen, doors ────────────────────────────────────────────────────
S = lambda axis, pts, cl=False, tree=None: seam(tree or WHOLE, axis, pts, cl, wide=0.007)
put(S('above', [(-0.62, 1.02), (0.62, 1.02)], tree=HOOD))
line = [S('right', [(0.93, 1.045), (1.98, 0.985)], tree=HOOD)]
for y in (1.02, 1.80):
    q = onto(HOOD, 'right', y, top_z(y) - 0.125)
    line += [box('latch', (0.020, 0.030, 0.075), (q.x + 0.008, y, q.z), CHROME, 0.006)]
line += [S('right', rounded([(0.840, 1.140), (0.675, 1.670), (-0.115, 1.670), (-0.115, 0.640), (0.560, 0.640), (0.840, 0.860)], 0.05, 6, True), True)]
for z in (0.80, 1.115):
    q = onto(TUB, 'right', 0.83, min(z, 1.05))
    line += [box('hinge', (0.016, 0.090, 0.048), (q.x + 0.006, 0.850, z - 0.03), PAINT, 0.005), lathe('pin', [(0.0005, 0.032), (0.0105, 0.030), (0.0105, -0.030), (0.0005, -0.032)], PAINT, 14, 'Z', (q.x + 0.017, 0.878, z - 0.03))]
line += handle(TUB, 0.030, 0.985, 0.135, CHROME)
line += [strip(TUB, 'right', [(0.90, 1.060), (-1.86, 1.060)], 0.016, 0.006, PAINT)]
# a lip over the back wheel, and a step
rows = []
for i in range(49):
    a = math.radians(-6) + math.radians(192) * i / 48
    r = 0.462
    q = onto(TUB, 'right', AXLE_R + (r + 0.012) * math.cos(a), max(0.535, R + 0.03 + (r + 0.012) * math.sin(a)))
    x = q.x if q else 0.79
    rows.append([(x + d, AXLE_R + (r + e) * math.cos(a), max(0.525, R + 0.03 + (r + e) * math.sin(a))) for d, e in ((-0.05, 0), (0.020, 0), (0.026, 0.006), (0.020, 0.030), (-0.002, 0.036))])
line += [grid('lip', rows, PAINT, flip=True)]
line += [tube('step', smooth_path([(0.72, 0.70, 0.500), (0.835, 0.660, 0.440), (0.840, 0.560, 0.435), (0.840, -0.360, 0.435), (0.835, -0.450, 0.440), (0.72, -0.500, 0.500)], 6), 0.021, BLACK, 12), box('tread', (0.10, 0.70, 0.010), (0.808, 0.10, 0.456), BLACK, 0.003)]
line += [tube('gutter', [(0.768 if abs(y + 0.55) < 1.2 else 0.760, y, 1.706) for y in np.linspace(0.62, -1.72, 24)], 0.0085, PLATE, 8)]
line += [box('mirror', (0.150, 0.040, 0.205), (0.985, 0.900, 1.235), BLACK, 0.020, seg=4, rot=(0, 0, -0.12)), box('mirror-glass', (0.126, 0.004, 0.178), (0.982, 0.8775, 1.235), CHROME, 0.002, rot=(0, 0, -0.12))]
line += [tube('arm', [(0.785, 0.860, z0), (0.87, 0.905, z1), (0.965, 0.905, z1)], 0.0085, CHROME, 8) for z0, z1 in ((1.02, 1.160), (1.155, 1.305))]
for o in both(line):
    put(o)
for s in (1, -1):
    a = [onto(CAB, 'front', s * x + 0.10, z, d) for x, z, d in ((0.40, 1.640, 0.022), (0.28, 1.480, 0.024), (0.16, 1.330, 0.016))]
    put(tube('wiper', [p for p in a if p], 0.0055, SEAL, 6))
bm = bmesh.new()
for y in np.linspace(0.55, -1.70, 16):
    for s in (1, -1):
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.006, matrix=Matrix.Translation(onto(HAT, 'right', y, 1.735) if s > 0 else V((-onto(HAT, 'right', y, 1.735).x, y, 1.735))))
put(from_bm('rivets', bm, (0, 0, 0), PLATE))

# ── on the roof: a rack with what a journey needs ────────────────────────────
top = lambda x, y, d=0.0: onto(HAT, 'above', x, y) + V((0, 0, d))
for s in (1, -1):
    put(tube('rail', smooth_path([(s * 0.655, 0.30, 1.945), (s * 0.660, 0.22, 1.960), (s * 0.660, -1.50, 1.960), (s * 0.655, -1.58, 1.945)], 6), 0.0135, BLACK, 10))
    put(tube('rail', [(s * 0.655, 0.30, 1.870), (s * 0.655, -1.58, 1.870)], 0.0115, BLACK, 10))
    for y in (0.28, -0.32, -0.95, -1.56):
        put(tube('post', [(s * 0.762, y, 1.712), (s * 0.735, y, 1.780), (s * 0.660, y, 1.860), (s * 0.658, y, 1.955)], 0.0105, BLACK, 8))
for y in (0.30, -1.58):
    for z in (1.870, 1.945):
        put(tube('rail', [(-0.655, y, z), (0.655, y, z)], 0.0125, BLACK, 10))
for y in np.linspace(0.14, -1.42, 9):
    put(tube('slat', [(-0.655, y, 1.866), (0.655, y, 1.866)], 0.0085, BLACK, 8))
for x in (0.42, 0.24):  # two cans
    put(box('can', (0.150, 0.340, 0.42), (x, -0.10, 1.955), AMBER if x > 0.3 else PAINT, 0.028, seg=4, rot=(math.pi / 2, 0, 0)))
bag = box('bag', (0.62, 0.56, 0.20), (-0.27, -0.16, 1.975), SUIT, 0.085, seg=6)
put(bag)
for y in (-0.02, -0.30):
    B('strap', (0.640, 0.030, 0.210), (-0.27, y, 1.976), INSIDE, 0.080, seg=6)
roll = lathe('roll', [(0.0005, -0.50), (0.085, -0.50), (0.098, -0.49), (0.100, 0.49), (0.085, 0.50), (0.0005, 0.50)], CLOTH, 32, 'X', (0.0, -0.98, 1.975))
put(roll)
for x in (-0.30, 0.30):
    put(lathe('strap', [(0.103, -0.016), (0.103, 0.016)], AMBER, 32, 'X', (x, -0.98, 1.975)))

# ── its back: two doors, the wheel that is spare, two round lamps ────────────
put(S('back', [(0.0, 0.62), (0.0, 1.05)], tree=TUB))
put(S('back', rounded([(-0.660, 1.660), (0.660, 1.660), (0.690, 1.10), (0.690, 0.610), (-0.690, 0.610), (-0.690, 1.10)], 0.05, 4, True), True))
B('beam', (0.30, 0.075, 0.105), (0.62, -1.965, 0.560), BLACK, 0.012)
B('beam', (0.30, 0.075, 0.105), (-0.62, -1.965, 0.560), BLACK, 0.012)
for s in (1, -1):
    for z, m in ((0.795, TAIL), (0.700, TURN)):
        q = V((s * 0.715, -1.922, z))
        put(lathe('lamp', [(0.0005, -0.030), (0.022, -0.026), (0.036, -0.012), (0.038, 0.004)], m, 30, 'Y', q))
        put(lathe('lamp-ring', [(0.038, 0.004), (0.039, -0.014), (0.045, -0.014), (0.047, 0.004)], CHROME, 30, 'Y', q))
B('board', (0.38, 0.010, 0.100), (-0.42, -1.924, 0.930), PLATE, 0.004)
put(written('LEBA 68', (-0.42, -1.9305, 0.930), 0.068, (math.pi / 2, 0, 0)))
put(tube('carrier', [(0.62, -1.93, 0.72), (0.30, -2.00, 0.90), (0.12, -2.02, 1.02)], 0.022, BLACK, 12))
put(tube('carrier', [(0.62, -1.93, 1.02), (0.30, -2.00, 1.03), (0.12, -2.02, 1.04)], 0.022, BLACK, 12))
put(tube('pipe', [(0.45, -1.2, 0.47), (0.45, -1.98, 0.455)], 0.024, STEEL, 16))
put(tube('aerial', [(-0.76, 0.93, 1.06), (-0.775, 0.90, 1.55), (-0.79, 0.80, 2.15)], [0.006, 0.0038, 0.0022], SEAL, 6))

# ── underneath: beams, leaves, axles as thick as an arm ──────────────────────
B('floor', (1.20, 2.6, 0.08), (0, -0.5, 0.56), SEAL, 0.02)
for s in (1, -1):
    B('beam', (0.075, 4.0, 0.115), (s * 0.37, 0.05, 0.560), SEAL, 0.012)
    put(grid('inner', [[(s * 0.44, y, z) for z in (0.60, 0.94)] for y in (0.92, 1.99)], SEAL))
    liner(AXLE_R, 0.468, s * 0.52, s * 0.780, R + 0.015)
    for y in (AXLE_F, AXLE_R):
        for i in range(5):
            l = 0.46 - i * 0.080
            put(grid('leaf', [[(s * 0.46 + a, y + l * t, R + 0.055 + 0.075 * t * t * (l / 0.46) ** 2 - i * 0.0085 + b) for a, b in ((-0.028, 0), (0.028, 0), (0.028, 0.0065), (-0.028, 0.0065))] for t in np.linspace(-1, 1, 13)], INSIDE, close_v=True))
        put(tube('damper', [(s * 0.50, y - 0.08, R - 0.01), (s * 0.43, y - 0.16, 0.66)], 0.021, AMBER, 12))
for y in (AXLE_F, AXLE_R):
    put(tube('axle', [(-0.68, y, R), (0.68, y, R)], 0.040, INSIDE, 14))
    put(lathe('diff', [(0.0005, -0.13), (0.08, -0.115), (0.120, 0.0), (0.08, 0.115), (0.0005, 0.13)], INSIDE, 26, 'Y', (0.10, y, R)))

# ── inside ───────────────────────────────────────────────────────────────────
I('dash', (1.42, 0.20, 0.24), (0, 0.78, 1.080), INSIDE, 0.03)
for s in (1, -1):
    seat(s * 0.36, 0.10, 0.930, 0.50, 0.50, head=False)
    I('bench', (0.34, 1.20, 0.12), (s * 0.52, -1.12, 0.900), CLOTH, 0.04)
driver(0.36, 0.10, 0.880, (0.36, 0.50, 1.150))


def face(w):
    x = w * 0.22
    out = [lathe('rim', [(0.194, -w * 0.40), (0.202, x * 0.2), (0.205, w * 0.25), (0.210, w * 0.42), (0.2180, w * 0.470), (0.2200, w * 0.450), (0.2190, w * 0.40)], PLATE, 64)]
    disc = lathe('disc', [(0.0005, x + 0.018), (0.070, x + 0.018), (0.082, x + 0.008), (0.112, x + 0.002), (0.140, x + 0.006), (0.172, x - 0.018), (0.204, x - 0.026), (0.204, x - 0.034), (0.172, x - 0.028), (0.140, x - 0.004), (0.112, x - 0.008), (0.0005, x + 0.006)], PLATE, 96)
    holes = [prism('h', [(0.156 * math.cos(a) + 0.0145 * math.cos(b), 0.156 * math.sin(a) + 0.0145 * math.sin(b)) for b in (2 * math.pi * k / 16 for k in range(16))], 0.3, SEAL, 'X') for a in (2 * math.pi * i / 10 for i in range(10))]
    out.append(pierced(disc, holes))
    for i in range(6):
        a = 2 * math.pi * i / 6
        n = lathe('nut', [(0.0005, 0.018), (0.0090, 0.017), (0.0110, 0.011), (0.0115, -0.004)], CHROME, 6)
        n.location = (x + 0.004, 0.094 * math.cos(a), 0.094 * math.sin(a))
        out.append(n)
    out.append(lathe('hub', [(0.0005, x + 0.080), (0.030, x + 0.079), (0.042, x + 0.070), (0.048, x + 0.048), (0.056, x + 0.012)], CHROME, 32))
    return out


one = wheel(R, 0.225, 0.2165, face, knobs=True)
spare = one.copy()
spare.data = one.data.copy()
spare.data.transform(Matrix.Translation((0.10, -2.070, 1.020)) @ Matrix.Rotation(-math.pi / 2, 4, 'Z') @ Matrix.Scale(0.94, 4))
bpy.context.scene.collection.objects.link(spare)
spare.name = 'spare'
put(spare)
stand(one, (AXLE_F, AXLE_R), TRACK, R)

finish('trail', [tub, cabin, bonnet, hat], FRONT, 2.02, 300, {
    'f': ((-3.5, 5.6, 1.60), (0.0, 0.10, 0.98), 37),
    'b': ((3.4, -5.7, 1.95), (0, -0.20, 1.00), 38),
    's': ((8.8, 0.0, 1.25), (0, 0.0, 1.05), 35),
}, deck=1.20)
