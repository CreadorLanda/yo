"""
The van that takes everybody everywhere: tall, square, with a short nose and four rows. Of nobody's make.

    python van.py [--look DIR] [--out GLB] [--livery PNG]
"""
import sys
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from body import *

AXLE_F, AXLE_R, R, TRACK = 1.42, -1.15, 0.335, 0.735
FRONT = 2.35

# ── the shape ────────────────────────────────────────────────────────────────
front = curve([0.24, 0.30, 0.42, 0.56, 0.63, 0.68, 0.80, 0.92, 0.985, 1.03, 1.075, 1.115, 1.16, 1.40, 1.66, 1.84, 1.885],
              [2.24, 2.31, 2.345, 2.340, 2.322, 2.302, 2.278, 2.245, 2.200, 2.130, 2.020, 1.905, 1.830, 1.590, 1.350, 1.170, 1.105])
rear = curve([0.24, 0.32, 0.45, 0.60, 0.66, 0.72, 1.05, 1.50, 1.80, 1.885], [-2.24, -2.33, -2.352, -2.345, -2.325, -2.318, -2.312, -2.275, -2.225, -2.175])
half = curve([0.24, 0.32, 0.50, 0.80, 0.98, 1.06, 1.40, 1.72, 1.84, 1.885], [0.800, 0.826, 0.838, 0.8465, 0.8460, 0.838, 0.800, 0.752, 0.722, 0.690])
corner_f = curve([0.24, 0.60, 1.0, 1.2, 1.9], [3.5, 3.6, 3.3, 3.5, 3.6])
corner_r = curve([0.24, 1.0, 1.9], [6.5, 8.0, 6.5])
zs = np.r_[np.linspace(0.24, 0.92, 46), np.linspace(0.93, 1.18, 34), np.linspace(1.20, 1.80, 36), np.linspace(1.81, 1.885, 10)]


def crown(x, y):
    ends = max(0.0, 1 - abs((y + 0.55) / 1.72) ** 3.4)
    return (0.030 + 0.062 * ends) * max(0.0, 1 - abs(x / 0.70) ** 2.5)


def swell(x, y, z):
    """The side comes out a little over each wheel, and a fold runs along it."""
    s = 0.0
    for a in (AXLE_F, AXLE_R):
        d = math.hypot(y - a, z - R)
        s += 0.013 * math.exp(-((d - 0.40) / 0.050) ** 2) * (z > 0.22)
    s -= 0.0065 * math.exp(-((z - 0.905) / 0.018) ** 2) * (1 if -2.1 < y < 1.75 else 0)
    return s * min(1, max(0, (x - 0.45) / 0.3)) * float(np.interp(y, [-2.3, -2.1, 1.9, 2.15], [0, 1, 1, 0]))


body = slices('body', zs, front, rear, half, crown, corner_f, corner_r, 0.62, 0.30, swell)
FULL = tree_of(body)

# ── panes ────────────────────────────────────────────────────────────────────
up = V((0, 0.70, 0.71))
panes = [pane(FULL, 'front', [(-0.700, 1.165), (-0.590, 1.800), (0.590, 1.800), (0.700, 1.165)], 0.075, 0.050, 0.16, way=up),
         pane(FULL, 'back', [(-0.650, 1.120), (-0.590, 1.745), (0.590, 1.745), (0.650, 1.120)], 0.07, 0.045)]
sides = [pane(FULL, 'right', [(1.660, 1.120), (1.150, 1.735), (0.640, 1.735), (0.640, 1.090)], 0.055, 0.03),
         pane(FULL, 'right', [(0.545, 1.090), (0.545, 1.735), (-0.660, 1.735), (-0.660, 1.090)], 0.055, 0.03),
         pane(FULL, 'right', [(-0.755, 1.090), (-0.755, 1.735), (-2.020, 1.715), (-2.085, 1.150)], 0.065, 0.03)]
tools = [t for t, _ in panes + sides] + [mirrored(t) for t, _ in sides]
glass = [g for _, g in panes for g in g] + both([g for _, l in sides for g in l])
for g in glass:
    put(g)

# ── what is taken out of it ──────────────────────────────────────────────────
inner = lambda f, d: (lambda z: f(z) + d)
room = slices('room', np.r_[np.linspace(0.50, 1.75, 40), np.linspace(1.76, 1.850, 5)], lambda z: min(front(z), 2.05) - 0.075, inner(rear, 0.055), inner(half, -0.045), crown, corner_f, corner_r, 0.50, 0.25, material=SEAL)


def arch(y, r, n=44):
    a = [(y + r * math.cos(t), R + 0.015 + r * math.sin(t)) for t in (math.pi * i / n for i in range(n + 1))]
    return a + [(y - r, 0.05), (y + r, 0.05)]


for y in (AXLE_F, AXLE_R):
    for s in (1, -1):
        tools.append(prism('arch', arch(y, 0.385), 0.46, SEAL, 'X', s * 0.745))
LIGHT = [(0.455, 0.795), (0.480, 0.930), (0.640, 0.985), (0.775, 1.035), (0.812, 0.990), (0.800, 0.840), (0.690, 0.775)]
GRILLE = [(-0.445, 0.920), (0.445, 0.920), (0.425, 0.775), (-0.425, 0.775)]
MOUTH = [(-0.52, 0.520), (0.52, 0.520), (0.47, 0.375), (-0.47, 0.375)]
FOG = [(0.600, 0.560), (0.765, 0.590), (0.760, 0.430), (0.610, 0.410)]
REAR_L = [(0.695, 1.020), (0.835, 1.020), (0.835, 0.690), (0.725, 0.690)]
flip = lambda pts, s: [(s * a, b) for a, b in pts]
for shape, r, deep, axis in ((GRILLE, 0.02, 0.06, 'front'), (MOUTH, 0.03, 0.09, 'front')):
    tools.append(hole(FULL, axis, shape, r, deep, 0.15)[0])
for s in (1, -1):
    tools.append(hole(FULL, 'front', flip(LIGHT, s), 0.028, 0.13, 0.25)[0])
    tools.append(hole(FULL, 'front', flip(FOG, s), 0.025, 0.06, 0.25)[0])
    tools.append(prism('rear-light', [tuple(p) for p in rounded(flip([(0.700, 1.025), (0.95, 1.025), (0.95, 0.695), (0.735, 0.695)], s), 0.02, 4, True)], 0.24, SEAL, 'Y', -2.32))
tools.append(hole(FULL, 'back', [(-0.29, 0.985), (0.29, 0.985), (0.27, 0.835), (-0.27, 0.835)], 0.02, 0.035)[0])
carve(body, [room] + tools)
for m in (INSIDE, BLACK):
    body.data.materials.append(m)
for p in body.data.polygons:
    c = p.center
    d = FULL.find_nearest(c)[3]
    p.material_index = 1 if d > 0.0035 else 2 if c.z < 0.285 else 0
edge(body, 0.0045, 40)
auto_smooth(body, 30)

# ── the face ─────────────────────────────────────────────────────────────────
at = lambda x, z, d=0.0: onto(FULL, 'front', x, z) + V((0, d, 0))
net = grid('dark', [[at(x, z, -0.045) for x in np.linspace(-0.44, 0.44, 24)] for z in (0.765, 0.85, 0.93)], SEAL)
put(net)
for z, h in ((0.890, 0.018), (0.862, 0.013), (0.834, 0.013), (0.806, 0.013)):
    row = [[at(x, z + a, d) for a, d in ((-h / 2, -0.030), (-h * 0.42, -0.006), (0, 0.001), (h * 0.42, -0.006), (h / 2, -0.030))] for x in np.linspace(-0.418, 0.418, 40)]
    put(grid('bar', row, CHROME if h > 0.015 else BLACK))
put(strip(FULL, 'front', rounded(GRILLE, 0.02, 5, True), 0.012, 0.005, CHROME, True))
# three triangles in the middle of it, which are of no maker
for i, up_ in enumerate((1, -1, 1)):
    x, r = (i - 1) * 0.050, 0.030
    t = [(x + r * math.sin(a), 0.850 + r * math.cos(a)) for a in (2 * math.pi * k / 3 + (0 if up_ > 0 else math.pi) for k in range(3))]
    put(edge(prism('mark', t, 0.012, CHROME, 'Y', at(0, 0.850).y + 0.002), 0.002))
for z in (0.395, 0.425, 0.455, 0.485):
    B('slat', (0.98, 0.010, 0.010), (0, at(0, z).y - 0.050, z), BLACK, 0.003)
put(grid('dark', [[at(x, z, -0.075) for x in np.linspace(-0.54, 0.54, 20)] for z in (0.36, 0.53)], SEAL))
for s in (1, -1):
    tool, fine, rim = hole(FULL, 'front', flip(LIGHT, s), 0.028, step=0.02)
    bpy.data.objects.remove(tool)
    put(sheet(FULL, 'front', fine, rim, COVER, 0.002))
    mid = sum(fine) / len(fine)
    ring = lambda k, d: [(onto(FULL, 'front', *(mid + (p - mid) * k)) or rim[i]) - V((s * d * 0.35, d, 0)) for i, p in enumerate(fine)]
    put(grid('case', [ring(1.0, 0.004), ring(0.965, 0.030), ring(0.90, 0.070), ring(0.5, 0.085), ring(0.02, 0.088)], STEEL, close_v=True))
    for x, z, r, m in ((0.565, 0.878, 0.052, CHROME), (0.690, 0.912, 0.048, CHROME)):
        q = at(s * x, z, -0.046)
        put(lathe('bowl', [(0.012, -0.030), (r * 0.6, -0.022), (r * 0.9, 0.0), (r, 0.016), (r * 1.08, 0.016), (r * 1.10, -0.01)], m, 32, 'Y', q))
        put(lathe('bulb', [(0.0005, 0.018), (0.014, 0.012), (0.018, -0.012), (0.012, -0.030)], LAMP, 20, 'Y', q))
    q = at(s * 0.765, 0.955, -0.030)
    put(lathe('turn', [(0.0005, 0.014), (0.018, 0.008), (0.024, -0.010)], TURN, 24, 'Y', q))
    q = at(s * 0.685, 0.500, -0.012)
    put(lathe('fog', [(0.0005, 0.004), (0.028, 0.0), (0.036, -0.012), (0.042, 0.004), (0.046, 0.004), (0.048, -0.02)], CHROME, 28, 'Y', q))
    put(lathe('fog-light', [(0.0005, 0.006), (0.014, 0.004)], LAMP, 16, 'Y', q))
    put(grid('dark', [[at(s * x, z, -0.045) for x in np.linspace(0.59, 0.77, 8)] for z in (0.40, 0.50, 0.60)], BLACK))
B('board', (0.44, 0.010, 0.110), (0, 2.352, 0.600), PLATE, 0.004)
put(written('LEBA 60', (0, 2.3585, 0.600), 0.080, (math.pi / 2, 0, math.pi)))

# ── the gaps, the rail, the handles ──────────────────────────────────────────
S = lambda *a, **k: seam(FULL, *a, **k)
DOOR = rounded([(1.735, 1.120), (1.180, 1.790), (0.595, 1.790), (0.595, 0.340), (1.000, 0.340), (1.085, 0.560), (1.250, 0.735), (1.560, 0.800), (1.735, 0.900)], 0.05, 6, True)
SLIDE = rounded([(0.575, 1.790), (-0.705, 1.790), (-0.705, 0.820), (-0.760, 0.560), (-0.745, 0.340), (0.575, 0.340)], 0.05, 6, True)
line = [S('right', DOOR, True), S('right', SLIDE, True), S('right', [(-0.72, 0.985), (-2.02, 0.985)], wide=0.022), strip(FULL, 'right', [(-0.72, 0.972), (-2.02, 0.972)], 0.010, 0.004, STEEL), S('above', [(0.600, 1.99), (0.640, 1.94), (0.700, 1.84)]), S('front', [(0.812, 1.035), (0.60, 1.075), (0.0, 1.092)])]
line += handle(FULL, 0.700, 0.965) + handle(FULL, 0.440, 0.965)
q = onto(FULL, 'right', 1.45, 0.96)
line += [box('side-turn', (0.012, 0.060, 0.026), (q.x + 0.003, 1.62, 0.93), TURN, 0.005), tube('gutter', [onto(FULL, 'right', y, 1.842, 0.002) for y in np.linspace(1.12, -2.10, 40)], 0.0075, PAINT, 8)]
line += [strip(FULL, 'right', [(1.00, 0.600), (-0.74, 0.600)], 0.050, 0.010, BLACK), strip(FULL, 'right', [(-1.56, 0.600), (-2.05, 0.600)], 0.050, 0.010, BLACK)]
# the tail, on its right half
line += [S('front', [(0.0, 0.655), (0.45, 0.662), (0.60, 0.700), (0.80, 0.735)]), S('right', [(2.02, 0.735), (1.86, 0.700)]), S('right', [(-1.555, 0.640), (-2.20, 0.640)]), S('back', [(0.72, 0.640), (0.0, 0.600)])]
line += [S('back', [(0.0, 0.655), (0.685, 0.655), (0.690, 1.05), (0.640, 1.790)]), S('back', [(0.0, 1.795), (0.640, 1.795)])]
line += [box('hinge', (0.075, 0.035, 0.022), (0.36, -2.205, 1.842), PAINT, 0.008)]
for o in both(line):
    put(o)
q = onto(FULL, 'right', -1.72, 0.80)
for o in (S('right', rounded([(-1.63, 0.720), (-1.63, 0.880), (-1.81, 0.880), (-1.81, 0.720)], 0.03, 5, True), True),):
    put(mirrored(o))
    bpy.data.objects.remove(o)
    bits.pop() if False else None
B('grip', (0.42, 0.030, 0.030), (0, -2.328, 1.035), CHROME, 0.010)
B('board', (0.44, 0.010, 0.110), (0, -2.288, 0.905), PLATE, 0.004)
put(written('LEBA 60', (0, -2.2945, 0.905), 0.080, (math.pi / 2, 0, 0)))
for s in (1, -1):
    # the lamps at the back stand in the corners, one stuff over the other
    def corner(x_, z, d):
        a = float(x_)
        p = FULL.ray_cast(V((s * 1.6 * math.sin(a), -2.05 - 1.6 * math.cos(a), z)), V((-math.sin(a) * s, math.cos(a), 0)))[0]
        return p - V((s * math.sin(a), -math.cos(a), 0)) * d
    for z0, z1, m in ((0.700, 0.800, TAIL), (0.806, 0.866, PLATE), (0.872, 0.932, TURN), (0.938, 1.020, TAIL)):
        g = grid('lamp', [[corner(a, z, 0.016) for a in np.linspace(1.12, 1.42, 9)] for z in np.linspace(z0, z1, 3)], m)
        put(g)
    put(grid('cover', [[corner(a, z, 0.001) for a in np.linspace(1.10, 1.44, 10)] for z in np.linspace(0.696, 1.024, 5)], COVER))
    B('flap', (0.20, 0.008, 0.20), (s * 0.735, AXLE_R - 0.41, 0.215), SEAL, 0.002, rot=(-0.06, 0, 0))
    B('flap', (0.20, 0.008, 0.14), (s * 0.735, AXLE_F - 0.405, 0.225), SEAL, 0.002, rot=(-0.06, 0, 0))
    B('sensor', (0.10, 0.014, 0.034), (s * 0.60, -2.352, 0.505), TAIL, 0.006)
    # mirrors as tall as a hand is long, on two arms
    m = box('mirror', (0.165, 0.080, 0.235), (s * 0.985, 1.560, 1.235), BLACK, 0.034, seg=5, rot=(0.02, 0, -s * 0.12))
    put(m)
    B('mirror-glass', (0.138, 0.004, 0.200), (s * 0.980, 1.519, 1.237), CHROME, 0.002, rot=(0.02, 0, -s * 0.12))
    for z in (1.155, 1.305):
        put(tube('arm', [(s * 0.805, 1.605, z - 0.02), (s * 0.87, 1.600, z), (s * 0.95, 1.575, z)], 0.014, BLACK, 8))
    # wipers
    a, b, c = (onto(FULL, 'above', s * x, y, d) for x, y, d in ((0.12 + 0.22 * (s > 0), 1.862, 0.016), (0.12, 1.700, 0.020), (0.12 - 0.30, 1.600, 0.012)))
    put(tube('wiper', [a, (a + b) / 2, b], 0.0065, BLACK, 6))
put(tube('blade', [onto(FULL, 'front', x, 1.235 + 0.10 * abs(x), 0.012) for x in np.linspace(-0.56, -0.02, 14)], 0.0055, SEAL, 6))
put(tube('blade', [onto(FULL, 'front', x, 1.215 + 0.12 * x, 0.012) for x in np.linspace(0.04, 0.58, 14)], 0.0055, SEAL, 6))
put(tube('wiper', [onto(FULL, 'back', 0.02, 1.095, 0.016), onto(FULL, 'back', 0.22, 1.190, 0.016), onto(FULL, 'back', 0.42, 1.255, 0.012)], 0.006, SEAL, 6))
a = onto(FULL, 'above', 0.60, 1.02)
put(lathe('foot', [(0.0005, 0.020), (0.012, 0.018), (0.020, -0.004)], SEAL, 16, 'Z', a))
put(tube('aerial', [a, a + V((0, -0.14, 0.26)), a + V((0, -0.32, 0.56))], [0.006, 0.0035, 0.0022], SEAL, 6))

# ── the rack on the roof, and what goes on it ────────────────────────────────
roof = lambda x, y, d=0.0: onto(FULL, 'above', x, y) + V((0, 0, d))
for s in (1, -1):
    run = [roof(s * 0.61, 0.80), roof(s * 0.60, 0.74, 0.10)] + [roof(s * 0.60, y, 0.135) for y in (0.60, 0.1, -0.5, -1.1, -1.7)] + [roof(s * 0.60, -1.86, 0.10), roof(s * 0.61, -1.93)]
    put(tube('rail', smooth_path(run, 6), 0.013, BLACK, 10))
    for y in (0.25, -0.45, -1.15):
        put(tube('post', [roof(s * 0.625, y, -0.01), roof(s * 0.60, y, 0.135)], 0.010, BLACK, 8))
        put(lathe('foot', [(0.0005, 0.012), (0.026, 0.010), (0.032, -0.006)], BLACK, 16, 'Z', roof(s * 0.625, y)))
for y in np.linspace(0.60, -1.72, 10):
    put(tube('slat', [(-0.60, y, roof(0.6, y).z + 0.085), (0.60, y, roof(0.6, y).z + 0.085)], 0.009, BLACK, 8))

# ── underneath ───────────────────────────────────────────────────────────────
B('floor', (1.42, 4.1, 0.07), (0, -0.05, 0.285), SEAL, 0.02)
for y in (AXLE_F, AXLE_R):
    for s in (1, -1):
        liner(y, 0.392, s * 0.50, s * 0.815, R)
    put(tube('axle', [(-0.68, y, R), (0.68, y, R)], 0.045, INSIDE, 12))
put(lathe('diff', [(0.0005, -0.13), (0.09, -0.11), (0.13, 0.0), (0.09, 0.11), (0.0005, 0.13)], INSIDE, 24, 'Y', (0, AXLE_R, R - 0.02)))
put(tube('pipe', [(-0.42, -1.4, 0.30), (-0.42, -2.30, 0.285)], 0.026, STEEL, 16))

# ── inside: four rows ────────────────────────────────────────────────────────
I('dash', (1.46, 0.40, 0.24), (0, 1.50, 1.02), INSIDE, 0.06)
I('hood', (0.40, 0.24, 0.08), (0.36, 1.36, 1.135), INSIDE, 0.035)
I('box', (0.36, 0.60, 0.42), (0, 0.98, 0.72), INSIDE, 0.05)
seat(0.40, 0.84, 0.90)
seat(-0.42, 0.84, 0.90, 0.62)
for y in (0.02, -0.72, -1.46):
    for x in (0.44, 0.0, -0.44):
        seat(x, y, 0.90, 0.43, 0.56, head=True)
driver(0.40, 0.84, 0.90, (0.40, 1.23, 1.165))


# ── the wheels: pressed steel, with holes round the middle ───────────────────
def face(w):
    x = w * 0.30
    out = [lathe('rim', [(0.172, -w * 0.40), (0.180, x * 0.2), (0.184, x), (0.190, w * 0.44), (0.1985, w * 0.475), (0.2005, w * 0.455), (0.1995, w * 0.40)], STEEL, 64)]
    disc = lathe('disc', [(0.0005, x + 0.020), (0.046, x + 0.020), (0.052, x + 0.012), (0.070, x - 0.004), (0.092, x + 0.004), (0.118, x + 0.006), (0.150, x - 0.016), (0.183, x - 0.022), (0.183, x - 0.028), (0.118, x - 0.001), (0.070, x - 0.012), (0.0005, x + 0.010)], STEEL, 96)
    holes = [prism('h', [(0.134 * math.cos(a) + r * math.cos(b), 0.134 * math.sin(a) + r * 1.0 * math.sin(b)) for b in (2 * math.pi * k / 16 for k in range(16))], 0.3, SEAL, 'X') for r in (0.0155,) for a in (2 * math.pi * i / 12 for i in range(12))]
    pierced(disc, holes)
    out.append(disc)
    for i in range(6):
        a = 2 * math.pi * i / 6
        n = lathe('nut', [(0.0005, 0.016), (0.0085, 0.015), (0.0105, 0.010), (0.011, -0.004)], CHROME, 6)
        n.location = (x + 0.002, 0.082 * math.cos(a), 0.082 * math.sin(a))
        out.append(n)
    out.append(lathe('cap', [(0.0005, x + 0.044), (0.030, x + 0.042), (0.040, x + 0.034), (0.044, x + 0.012)], BLACK, 32))
    return out


stand(wheel(R, 0.205, 0.1985, face), (AXLE_F, AXLE_R), TRACK, R)

finish('van', [body], FRONT, 2.02, 300, {
    'f': ((-3.9, 6.1, 1.55), (0.0, 0.10, 0.92), 37),
    'b': ((3.7, -6.0, 1.9), (0, -0.25, 0.95), 38),
    's': ((9.2, 0.0, 1.25), (0, 0.0, 0.98), 36),
})
