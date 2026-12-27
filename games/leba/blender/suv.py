"""
The one that goes in front of the wedding: tall, long, seven seats and more light than it needs. Of nobody's make.

    python suv.py [--look DIR] [--out GLB] [--livery PNG]
"""
import sys
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from body import *

AXLE_F, AXLE_R, R, TRACK = 1.600, -1.250, 0.412, 0.840
FRONT = 2.56

# ── the shape ────────────────────────────────────────────────────────────────
TOP = 1.10
belt = curve([2.56, 2.40, 2.0, 1.5, 1.15, 0.5, -0.8, -1.8, -2.55], [1.040, 1.090, 1.145, 1.185, 1.205, 1.205, 1.215, 1.235, 1.240])
front = curve([0.36, 0.44, 0.56, 0.72, 0.88, 1.00, 1.06, 1.10], [2.40, 2.50, 2.548, 2.560, 2.548, 2.520, 2.475, 2.420])
rear = curve([0.36, 0.46, 0.60, 0.74, 0.80, 1.00, 1.10], [-2.38, -2.500, -2.550, -2.545, -2.515, -2.500, -2.490])
half = curve([0.36, 0.44, 0.56, 0.74, 0.92, 1.00, 1.06, 1.10], [0.900, 0.938, 0.955, 0.960, 0.975, 0.972, 0.958, 0.932])
corner_f = curve([0.36, 0.7, 1.1], [4.2, 4.0, 3.8])
corner_r = curve([0.36, 0.7, 1.1], [5.5, 6.0, 6.0])
zs = np.r_[np.linspace(0.36, 1.04, 50), np.linspace(1.05, 1.10, 9)]


def warp(x, y, z):
    return z + (belt(y) - TOP) * min(1.0, max(0.0, (z - 0.62) / (TOP - 0.62))) ** 1.2


def crown(x, y):
    ends = float(np.interp(y, [-2.5, 0.9, 2.1, 2.5], [0.3, 1.0, 0.85, 0.25]))
    fold = 0.46 + 0.10 * (y - 1.0)
    f = 0.024 / (1 + math.exp((abs(x) - fold) / 0.014)) * float(np.interp(y, [0.9, 1.15, 2.1, 2.36], [0, 1, 1, 0]))
    return 0.034 * ends * max(0.0, 1 - abs(x / 0.95) ** 3.0) + f


def swell(x, y, z):
    s = 0.0
    for a, h in ((AXLE_F, 0.030), (AXLE_R, 0.032)):
        d = math.hypot(y - a, z - R - 0.02)
        s += h * (1 / (1 + math.exp((d - 0.545) / 0.012))) * (z > 0.34)
    s -= 0.016 * math.exp(-((z - 0.66) / 0.09) ** 2) * float(np.interp(y, [-0.72, -0.55, 0.92, 1.08], [0, 1, 1, 0]))
    return s * min(1, max(0, (x - 0.55) / 0.30)) * float(np.interp(y, [-2.45, -2.2, 2.2, 2.42], [0, 1, 1, 0]))


body = slices('body', zs, front, rear, half, crown, corner_f, corner_r, 0.60, 0.42, swell, warp)
FULL = tree_of(body)

# ── the cabin, upright and long ──────────────────────────────────────────────
KNOT = ([0, 0.24, 0.32, 0.36, 0.66, 0.72, 0.80, 1.0], [0, 1, 15, 16, 30, 31, 45, 46])
BASE = rounded([(0.0, 1.235), (0.735, 1.045), (0.895, 0.10), (0.870, -2.440), (0.0, -2.500)], [0, 0.17, 1.4, 0.17, 0], 14)
RIM = rounded([(0.0, 0.520), (0.600, 0.425), (0.690, -0.40), (0.650, -2.180), (0.0, -2.250)], [0, 0.15, 1.2, 0.17, 0], 14)
cabin = house(BASE, RIM, KNOT, lambda y: belt(float(np.clip(y, -2.5, 1.2))) - 0.022, 1.815, lambda x, y: 0.066 * max(0, 1 - abs(x / 0.71) ** 2.3) * max(0, 1 - abs((y + 0.86) / 1.42) ** 4.0), 0.020)
SKIN = tree_of(cabin)
thick(cabin, 0.032)
up, back = V((0, 0.62, 0.78)), V((0, -0.92, 0.38))
panes = [pane(SKIN, 'front', [(-0.705, 1.255), (-0.575, 1.775), (0.575, 1.775), (0.705, 1.255)], 0.07, 0.038, 0.20, way=up),
         pane(SKIN, 'back', [(-0.720, 1.330), (-0.610, 1.735), (0.610, 1.735), (0.720, 1.330)], 0.07, 0.040, 0.14, way=back)]
sides = [pane(SKIN, 'right', [(0.880, 1.262), (0.405, 1.755), (-0.235, 1.765), (-0.260, 1.262)], 0.035, 0.012),
         pane(SKIN, 'right', [(-0.335, 1.262), (-0.310, 1.765), (-1.105, 1.755), (-1.235, 1.262)], 0.035, 0.012),
         pane(SKIN, 'right', [(-1.330, 1.262), (-1.205, 1.750), (-1.960, 1.725), (-2.170, 1.310)], 0.055, 0.012)]
glass = [g for _, l in panes for g in l] + both([g for _, l in sides for g in l])
carve(cabin, [t for t, _ in panes + sides] + [mirrored(t) for t, _ in sides])
edge(cabin, 0.003, 50)
auto_smooth(cabin, 34)
for g in glass:
    put(g)
ring = [strip(SKIN, 'right', rounded([(0.935, 1.245), (0.415, 1.782), (-1.10, 1.785), (-1.975, 1.752), (-2.205, 1.300), (-2.160, 1.250)], [0, 0.05, 0.2, 0.09, 0.05, 0], 5), 0.014, 0.006, CHROME), strip(SKIN, 'right', [(-2.15, 1.250), (0.93, 1.243)], 0.018, 0.006, CHROME)]
for o in both(ring):
    put(o)


# ── what is taken out of the body ────────────────────────────────────────────
def arch(y, r, n=48):
    a = [(y + r * math.cos(t), R + 0.020 + r * math.sin(t)) for t in (math.pi * i / n for i in range(n + 1))]
    return a + [(y - r, 0.05), (y + r, 0.05)]


flip = lambda pts, s: [(s * a, b) for a, b in pts]
MOUTH = [(-0.430, 1.035), (0.430, 1.035), (0.475, 0.860), (0.430, 0.560), (-0.430, 0.560), (-0.475, 0.860)]
LIGHT = [(0.545, 1.015), (0.700, 1.045), (0.910, 1.045), (0.925, 0.950), (0.880, 0.875), (0.560, 0.890)]
FOG = [(0.600, 0.720), (0.830, 0.740), (0.815, 0.560), (0.620, 0.560)]
tools = [prism('arch', arch(y, 0.470), 0.56, SEAL, 'X', s * 0.85) for y in (AXLE_F, AXLE_R) for s in (1, -1)]
tools.append(prism('well', [tuple(p) for p in rounded([(1.02, 0.56), (0.98, 1.6), (-2.40, 1.6), (-2.40, 0.98), (-0.76, 0.94), (-0.72, 0.56)], 0.05, 3, True)], 1.62, SEAL, 'X'))
tools.append(hole(FULL, 'front', MOUTH, 0.05, 0.10, 0.25, step=0.03)[0])
for s in (1, -1):
    tools.append(hole(FULL, 'front', flip(LIGHT, s), 0.025, 0.12, 0.35, step=0.025)[0])
    tools.append(hole(FULL, 'front', flip(FOG, s), 0.03, 0.07, 0.30, step=0.03)[0])
    tools.append(prism('rear-light', [tuple(p) for p in rounded([(s * 0.600, 1.165), (s * 1.05, 1.165), (s * 1.05, 0.985), (s * 0.660, 0.985)], 0.02, 4, True)], 0.42, SEAL, 'Y', -2.55))
tools.append(hole(FULL, 'back', [(-0.31, 0.960), (0.31, 0.960), (0.285, 0.815), (-0.285, 0.815)], 0.02, 0.03)[0])
carve(body, tools)
for m in (INSIDE, BLACK):
    body.data.materials.append(m)
for p in body.data.polygons:
    c = p.center
    p.material_index = 1 if FULL.find_nearest(c)[3] > 0.0035 else 2 if c.z < 0.405 else 0
edge(body, 0.0045, 40)
auto_smooth(body, 30)

# ── the face: seven bars, and triangles cut between them ─────────────────────
hit = lambda x, z, d=0.0: onto(FULL, 'front', x, z) + V((0, d, 0))
for k in range(8):
    z = 0.590 + k * 0.060
    w = float(np.interp(z, [0.56, 0.86, 1.035], [0.425, 0.468, 0.425]))
    xs = np.linspace(-w, w, 45)
    teeth = lambda x: 0.010 * (1 - 2 * abs(((x / 0.052) % 1) - 0.5))
    put(grid('bar', [[hit(x, z + a, d) for a, d in ((-0.014 - teeth(x), -0.034), (-0.014 - teeth(x), -0.006), (0.0, 0.004), (0.014, -0.006), (0.014, -0.034))] for x in np.linspace(-w, w, 145)], STEEL if k % 2 else CHROME))
put(grid('dark', [[hit(x, z, -0.075) for x in np.linspace(-0.485, 0.485, 20)] for z in np.linspace(0.55, 1.045, 8)], SEAL))
put(strip(FULL, 'front', rounded(MOUTH, 0.05, 6, True), 0.034, 0.014, CHROME, True))
for s in (1, -1):
    tool, fine, rim = hole(FULL, 'front', flip(LIGHT, s), 0.025, step=0.015)
    bpy.data.objects.remove(tool)
    put(sheet(FULL, 'front', fine, rim, COVER, 0.002))
    mid = sum(fine) / len(fine)
    loop = lambda k, d: [(onto(FULL, 'front', *(mid + (p - mid) * k)) or rim[i]) - V((s * d * 0.4, d, 0)) for i, p in enumerate(fine)]
    put(grid('case', [loop(1.0, 0.004), loop(0.97, 0.024), loop(0.90, 0.070), loop(0.5, 0.082), loop(0.02, 0.084)], BLACK, close_v=True))
    day = [onto(FULL, 'front', s * x, z) for x, z in dense([(0.572, 0.905), (0.870, 0.892), (0.905, 0.955)], step=0.018)]
    put(tube('day', [p - V((s * 0.006, 0.018, 0)) for p in day if p], 0.0062, LAMP, 8))
    for x in (0.615, 0.705, 0.795):
        q = onto(FULL, 'front', s * x, 0.970) - V((s * 0.010, 0.052, 0))
        put(edge(box('eye-box', (0.070, 0.050, 0.070), q - V((0, 0.012, 0)), STEEL, 0.008), 0.002))
        put(lathe('eye', [(0.0005, 0.031), (0.016, 0.027), (0.026, 0.015), (0.027, 0.008)], CHROME, 28, 'Y', q))
        put(lathe('eye-light', [(0.0005, 0.0335), (0.0125, 0.0300)], LAMP, 20, 'Y', q))
    put(strip(FULL, 'front', rounded(flip(FOG, s), 0.03, 5, True), 0.014, 0.007, CHROME, True))
    put(grid('dark', [[hit(s * x, z, -0.055) for x in np.linspace(0.59, 0.84, 9)] for z in np.linspace(0.55, 0.75, 5)], SEAL))
    q = hit(s * 0.715, 0.640, -0.020)
    put(lathe('fog', [(0.0005, -0.020), (0.030, -0.014), (0.042, 0.006), (0.047, 0.006), (0.049, -0.02)], CHROME, 30, 'Y', q))
    put(lathe('fog-light', [(0.0005, -0.008), (0.014, -0.010)], LAMP, 16, 'Y', q))
B('board', (0.44, 0.010, 0.110), (0, 2.572, 0.500), PLATE, 0.004)
put(written('LEBA 63', (0, 2.5785, 0.500), 0.080, (math.pi / 2, 0, math.pi)))
skid = grid('skid', [[(x, hit(max(-0.85, min(0.85, x)), 0.44).y + d, z) for z, d in ((0.345, -0.12), (0.350, 0.004), (0.385, 0.018), (0.410, 0.004))] for x in np.linspace(-0.52, 0.52, 30)], STEEL)
put(skid)

# ── gaps, handles, mouldings ─────────────────────────────────────────────────
S = lambda *a, **k: seam(FULL, *a, wide=0.0052, **k)
line = [S('right', rounded([(0.985, 1.170), (1.010, 0.93), (0.930, 0.470), (-0.290, 0.470), (-0.300, 1.190)], 0.05, 6)), S('right', rounded([(-0.300, 0.470), (-0.690, 0.470), (-0.780, 0.740), (-1.020, 0.985), (-1.280, 1.060), (-1.300, 1.200)], 0.06, 6)), S('above', [(0.880, 1.15), (0.870, 1.70), (0.820, 2.10), (0.720, 2.36)]), S('back', [(0.0, 0.775), (0.720, 0.775), (0.745, 0.970)])]
line += handle(FULL, -0.120, 1.020, 0.20, CHROME) + handle(FULL, -1.070, 1.060, 0.20, CHROME)
line += [strip(FULL, 'right', [(0.96, 0.520), (-0.68, 0.520)], 0.050, 0.013, PAINT), strip(FULL, 'right', [(0.96, 0.520), (-0.68, 0.520)], 0.014, 0.017, CHROME)]
line += [thick(grid('step', [[(x, y, z) for x, z in ((0.80, 0.400), (0.985, 0.395), (1.000, 0.405), (0.985, 0.418), (0.80, 0.422))] for y in np.linspace(1.02, -0.68, 12)], BLACK), 0.004)]
line += [strip(FULL, 'right', [(0.98, 0.405), (-0.66, 0.405)], 0.010, 0.002, STEEL)]
# rails, with a gap under them
top = lambda x, y, d=0.0: onto(SKIN, 'above', x, y) + V((0, 0, d))
line += [tube('rail', smooth_path([top(0.590, 0.20), top(0.592, 0.12, 0.040), top(0.595, -0.10, 0.052), top(0.595, -1.60, 0.052), top(0.585, -1.92, 0.038), top(0.580, -2.00)], 7), 0.0165, STEEL, 12)]
for o in both(line):
    put(o)
put(S('right', rounded([(-1.72, 0.950), (-1.72, 1.105), (-1.89, 1.110), (-1.89, 0.955)], 0.03, 5, True), closed_=True))
put(S('above', [(-0.72, 2.36), (-0.36, 2.425), (0.0, 2.435), (0.36, 2.425), (0.72, 2.36)]))

# ── the tail ─────────────────────────────────────────────────────────────────
bk = lambda x, z, d=0.0: onto(FULL, 'back', x, z) + V((0, d, 0))
def corner(a, z, s, d):
    c = V((0, -1.95, z))
    way = V((s * math.sin(a), -math.cos(a), 0))
    return FULL.ray_cast(c + way * 2.2, -way)[0] - way * d
for s in (1, -1):
    for z0, z1, m, d in ((1.000, 1.040, TAIL, 0.012), (1.046, 1.072, PLATE, 0.014), (1.078, 1.104, TURN, 0.014), (1.110, 1.150, TAIL, 0.012)):
        put(grid('lamp', [[corner(a, z, s, d) for a in np.linspace(0.90, 1.42, 16)] for z in np.linspace(z0, z1, 3)], m))
    put(grid('cover', [[corner(a, z, s, 0.001) for a in np.linspace(0.86, 1.46, 18)] for z in np.linspace(0.988, 1.162, 6)], COVER))
    B('sensor', (0.15, 0.014, 0.030), (s * 0.66, bk(0.66, 0.60).y, 0.60), TAIL, 0.006, rot=(0, 0, s * 0.10))
    for x in (0.575, 0.665):
        put(lathe('pipe', [(0.030, 0.12), (0.031, -0.060), (0.037, -0.064), (0.040, -0.05), (0.040, 0.12)], CHROME, 28, 'Y', (s * x, -2.440, 0.352)))
    B('flap', (0.24, 0.008, 0.18), (s * 0.85, AXLE_R - 0.50, 0.365), SEAL, 0.002, rot=(-0.06, 0, 0))
put(tube('bar', [bk(x, 1.075, -0.002) for x in np.linspace(-0.62, 0.62, 30)], 0.0085, TAIL, 8))
put(tube('bar', [bk(x, 1.050, -0.002) for x in np.linspace(-0.62, 0.62, 30)], 0.0055, CHROME, 8))
B('board', (0.44, 0.010, 0.110), (0, bk(0, 0.888).y + 0.002, 0.888), PLATE, 0.004)
put(written('LEBA 63', (0, bk(0, 0.888).y - 0.0042, 0.888), 0.080, (math.pi / 2, 0, 0)))
spoil = grid('spoiler', [[(x, y - 0.06 * abs(x / 0.62) ** 4 * -1, z - 0.018 * abs(x / 0.62) ** 3) for y, z in ((-2.06, 1.868), (-2.24, 1.862), (-2.375, 1.842), (-2.372, 1.830), (-2.25, 1.818))] for x in np.linspace(-0.60, 0.60, 36)], PAINT)
put(spoil)
B('stop', (0.36, 0.010, 0.014), (0, -2.372, 1.828), TAIL, 0.004)
put(tube('wiper', [onto(SKIN, 'back', x, z, d) for x, z, d in ((0.0, 1.300, 0.022), (0.20, 1.355, 0.022), (0.42, 1.385, 0.014))], 0.0065, SEAL, 6))
for s in (1, -1):
    put(box('mirror', (0.225, 0.105, 0.180), (s * 1.085, 0.735, 1.330), PAINT, 0.050, seg=6, rot=(0.03, 0.05 * s, -s * 0.14)))
    B('mirror-glass', (0.190, 0.004, 0.140), (s * 1.080, 0.681, 1.330), CHROME, 0.002, rot=(0.03, 0.05 * s, -s * 0.14))
    B('mirror-turn', (0.150, 0.006, 0.012), (s * 1.100, 0.792, 1.325), TURN, 0.003, rot=(0.03, 0.05 * s, -s * 0.14))
    put(tube('mirror-foot', [(s * 0.900, 0.750, 1.235), (s * 0.965, 0.750, 1.255), (s * 1.030, 0.740, 1.290)], [0.026, 0.020, 0.026], BLACK, 12))
    x0 = 0.12 * s - 0.14
    a = [onto(SKIN, 'front', x0 + 0.46 * k, 1.262 + 0.060 * k, 0.012) for k in np.linspace(0, 1, 9)]
    put(tube('wiper', [p for p in a if p], 0.006, SEAL, 6))
q = top(0, -1.98)
put(grid('fin', [[(0.032 * math.cos(a) * w, y, q.z - 0.004 + h * max(0, math.sin(a)) ** 0.7) for a in np.linspace(0, math.pi, 9)] for y, w, h in ((-1.84, 0.9, 0.006), (-1.90, 1.0, 0.030), (-1.97, 0.8, 0.056), (-2.01, 0.3, 0.058))], PAINT))
roof = [onto(SKIN, 'above', *p) for p in rounded([(-0.42, 0.28), (0.42, 0.28), (0.44, -0.55), (-0.44, -0.55)], 0.06, 5, True)]
c = sum(roof, V((0, 0, 0))) / len(roof)
for m, d, ks in ((GLASS, 0.0024, (1.0, 0.8, 0.55, 0.3, 0.02)), (SEAL, 0.0012, (1.0, 0.5, 0.02))):
    put(grid('skylight', [[onto(SKIN, 'above', c.x + (p.x - c.x) * k, c.y + (p.y - c.y) * k, d) for p in roof] for k in ks], m, close_v=True))

# ── underneath ───────────────────────────────────────────────────────────────
B('floor', (1.55, 4.3, 0.08), (0, -0.05, 0.42), SEAL, 0.02)
for y in (AXLE_F, AXLE_R):
    for s in (1, -1):
        liner(y, 0.478, s * 0.555, s * 0.915, R + 0.005)
        B('caliper', (0.085, 0.095, 0.220), (s * 0.850, y - 0.165, R), BLACK, 0.022, seg=4)
        put(tube('spring', [(s * (0.56 + 0.055 * math.cos(a)), y + 0.055 * math.sin(a), 0.44 + a * 0.0100) for a in np.linspace(0, 11 * math.pi, 90)], 0.0085, AMBER, 7))
    put(tube('axle', [(-0.76, y, R), (0.76, y, R)], 0.046, INSIDE, 12))
    put(lathe('diff', [(0.0005, -0.14), (0.09, -0.12), (0.13, 0.0), (0.09, 0.12), (0.0005, 0.14)], INSIDE, 24, 'Y', (0.05, y, R)))

# ── inside: three rows ───────────────────────────────────────────────────────
I('dash', (1.56, 0.42, 0.22), (0, 0.82, 1.120), INSIDE, 0.06)
I('screen', (0.36, 0.016, 0.170), (0, 0.610, 1.180), SEAL, 0.006, rot=(-0.12, 0, 0))
I('tunnel', (0.30, 2.0, 0.26), (0, -0.20, 0.82), INSIDE, 0.05)
for x in (0.42, -0.42):
    seat(x, 0.02, 0.930, 0.54, 0.62, material=SUIT)
    seat(x, -0.92, 0.945, 0.56, 0.60, material=SUIT)
    seat(x, -1.72, 0.985, 0.50, 0.46, material=SUIT)
driver(0.42, 0.02, 0.900, (0.42, 0.42, 1.165))


def face(w):
    x0 = w * 0.40
    out = [lathe('rim', [(0.256, -w * 0.40), (0.264, -w * 0.10), (0.266, w * 0.20), (0.272, w * 0.36), (0.2830, w * 0.430), (0.2845, w * 0.468), (0.2790, w * 0.480), (0.2710, w * 0.462), (0.2640, w * 0.36), (0.254, w * 0.10), (0.250, -w * 0.38)], CHROME, 80)]
    for i in range(6):  # six broad ones, dark between, each with a groove down its middle
        rows = []
        for k in range(14):
            t = k / 13
            r = 0.050 + 0.220 * t
            wide = 0.030 + 0.012 * math.cos(t * math.pi * 2) + 0.022 * max(0, t - 0.6) ** 1.3
            f = x0 - 0.020 * math.sin(min(1, t * 1.05) * math.pi) ** 1.1 + 0.004 * t
            rows.append([(f - 0.040, r, -wide * 0.9), (f - 0.006, r, -wide), (f, r, -wide * 0.74), (f, r, -wide * 0.22), (f - 0.010, r, 0), (f, r, wide * 0.22), (f, r, wide * 0.74), (f - 0.006, r, wide), (f - 0.040, r, wide * 0.9)])
        o = grid('spoke', rows, STEEL, close_v=True)
        o.data.transform(Matrix.Rotation(2 * math.pi * i / 6, 4, 'X'))
        normals_out(o)
        out.append(o)
    out.append(lathe('hub', [(0.0005, x0 + 0.006), (0.040, x0 + 0.006), (0.044, x0 + 0.003), (0.066, x0 + 0.002), (0.080, x0 - 0.006), (0.082, x0 - 0.040)], STEEL, 48))
    out.append(lathe('cap', [(0.0005, x0 + 0.012), (0.034, x0 + 0.010), (0.038, x0 + 0.004)], BLACK, 32))
    for i in range(6):
        a = 2 * math.pi * (i + 0.5) / 6
        b = lathe('nut', [(0.0005, 0.010), (0.0085, 0.009), (0.0100, -0.004)], CHROME, 6)
        b.location = (x0 - 0.002, 0.060 * math.cos(a), 0.060 * math.sin(a))
        out.append(b)
    return out


stand(wheel(R, 0.275, 0.278, face), (AXLE_F, AXLE_R), TRACK, R)

finish('suv', [body, cabin], FRONT, 1.98, 300, {
    'f': ((-3.9, 6.3, 1.60), (0.0, 0.10, 0.88), 37),
    'b': ((3.8, -6.3, 1.95), (0, -0.25, 0.92), 38),
    's': ((9.6, 0.0, 1.25), (0, 0.0, 0.95), 35),
}, deck=1.02)
