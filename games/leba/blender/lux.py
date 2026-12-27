"""
A long, low, quiet car with a lot of light in front. Of nobody's make.

    python lux.py [--look DIR] [--out GLB] [--livery PNG]
"""
import sys
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from body import *

AXLE_F, AXLE_R, R, TRACK = 1.690, -1.435, 0.362, 0.806
FRONT = 2.62

# ── the shape ────────────────────────────────────────────────────────────────
TOP = 0.90
belt = curve([2.62, 2.45, 2.1, 1.6, 1.1, 0.5, -0.4, -1.2, -1.9, -2.35, -2.62], [0.735, 0.785, 0.850, 0.912, 0.958, 0.975, 0.985, 0.998, 1.012, 1.012, 0.992])
front = curve([0.20, 0.27, 0.38, 0.52, 0.66, 0.78, 0.86, 0.90], [2.48, 2.565, 2.605, 2.618, 2.605, 2.565, 2.500, 2.440])
rear = curve([0.20, 0.30, 0.44, 0.58, 0.70, 0.82, 0.88, 0.90], [-2.38, -2.52, -2.600, -2.612, -2.590, -2.598, -2.606, -2.590])
half = curve([0.20, 0.27, 0.36, 0.50, 0.66, 0.735, 0.80, 0.86, 0.90], [0.845, 0.893, 0.910, 0.908, 0.932, 0.943, 0.928, 0.902, 0.868])
corner_f = curve([0.20, 0.55, 0.9], [3.1, 2.95, 2.7])
corner_r = curve([0.20, 0.55, 0.9], [4.2, 4.0, 3.6])
zs = np.r_[np.linspace(0.20, 0.84, 52), np.linspace(0.85, 0.90, 8)]


def warp(x, y, z):
    return z + (belt(y) - TOP) * min(1.0, max(0.0, (z - 0.42) / (TOP - 0.42))) ** 1.15


def crown(x, y):
    """The bonnet: high in its middle, with a fold on each side that opens towards the screen."""
    ends = float(np.interp(y, [-2.62, -2.45, -1.6, 0.9, 2.2, 2.55], [0.2, 0.55, 0.8, 1.0, 0.7, 0.15]))
    fold = 0.50 + 0.10 * (y - 1.0)
    f = 0.014 / (1 + math.exp((abs(x) - fold) / 0.016)) * float(np.interp(y, [0.8, 1.1, 2.1, 2.40], [0, 1, 1, 0]))
    return 0.048 * ends * max(0.0, 1 - abs(x / 0.90) ** 2.3) + f


def swell(x, y, z):
    s = 0.0
    for a, h in ((AXLE_F, 0.022), (AXLE_R, 0.030)):
        d = math.hypot((y - a) * 0.92, z - R - 0.02)
        s += h * math.exp(-((d - 0.425) / 0.085) ** 2) * (z > 0.18)
    # a hollow along the doors, that rises to the back wheel
    line = 0.47 + 0.075 * float(np.interp(y, [-1.0, 1.2], [1, 0]))
    s -= 0.022 * math.exp(-((z - line) / 0.075) ** 2) * float(np.interp(y, [-1.0, -0.75, 1.0, 1.25], [0, 1, 1, 0]))
    return s * min(1, max(0, (x - 0.50) / 0.30)) * float(np.interp(y, [-2.45, -2.1, 2.05, 2.35], [0, 1, 1, 0]))


body = slices('body', zs, front, rear, half, crown, corner_f, corner_r, 0.86, 0.60, swell, warp)
FULL = tree_of(body)

# ── the cabin ────────────────────────────────────────────────────────────────
KNOT = ([0, 0.24, 0.32, 0.36, 0.64, 0.70, 0.78, 1.0], [0, 1, 15, 16, 30, 31, 45, 46])
BASE = rounded([(0.0, 1.300), (0.680, 1.020), (0.820, -0.35), (0.745, -1.82), (0.0, -2.180)], [0, 0.22, 1.9, 0.34, 0], 14)
RIM = rounded([(0.0, 0.340), (0.485, 0.215), (0.575, -0.55), (0.490, -1.17), (0.0, -1.300)], [0, 0.17, 1.2, 0.24, 0], 14)
cabin = house(BASE, RIM, KNOT, lambda y: belt(float(np.clip(y, -2.3, 1.2))) - 0.022, 1.388, lambda x, y: 0.074 * max(0, 1 - abs(x / 0.60) ** 2.0) * max(0, 1 - abs((y + 0.48) / 0.86) ** 2.3), 0.020)
SKIN = tree_of(cabin)
thick(cabin, 0.030)

up, back = V((0, 0.42, 0.91)), V((0, -0.36, 0.93))
panes = [pane(SKIN, 'front', [(-0.625, 1.010), (-0.455, 1.352), (0.455, 1.352), (0.625, 1.010)], 0.07, 0.035, 0.20, way=up),
         pane(SKIN, 'back', [(-0.560, 1.095), (-0.440, 1.350), (0.440, 1.350), (0.560, 1.095)], 0.07, 0.035, 0.20, way=back)]
sides = [pane(SKIN, 'right', [(0.800, 1.003), (0.215, 1.318), (-0.395, 1.342), (-0.455, 1.016)], 0.035, 0.012),
         pane(SKIN, 'right', [(-0.525, 1.018), (-0.465, 1.342), (-0.960, 1.318), (-1.255, 1.195), (-1.290, 1.036)], 0.035, 0.012),
         pane(SKIN, 'right', [(-1.345, 1.040), (-1.310, 1.170), (-1.480, 1.100), (-1.610, 1.052)], 0.020, 0.010)]
glass = [g for _, l in panes for g in l] + both([g for _, l in sides for g in l])
carve(cabin, [t for t, _ in panes + sides] + [mirrored(t) for t, _ in sides])
edge(cabin, 0.003, 50)
auto_smooth(cabin, 34)
for g in glass:
    put(g)
# a line of metal round the side windows, wide at its back end
RING = [(0.86, 0.990), (0.225, 1.333), (-0.40, 1.358), (-0.965, 1.334), (-1.300, 1.198), (-1.665, 1.040)]
ring = [strip(SKIN, 'right', rounded(RING, [0, 0.05, 0.2, 0.15, 0.1, 0], 5), 0.013, 0.005, CHROME), strip(SKIN, 'right', [(-1.655, 1.040), (-1.29, 1.024), (-0.45, 1.004), (0.85, 0.990)], 0.012, 0.005, CHROME)]
for o in both(ring):
    put(o)

# ── what is taken out of the body ────────────────────────────────────────────


def arch(y, r, n=48):
    a = [(y + r * math.cos(t), R + 0.008 + r * math.sin(t)) for t in (math.pi * i / n for i in range(n + 1))]
    return a + [(y - r, 0.05), (y + r, 0.05)]


flip = lambda pts, s: [(s * a, b) for a, b in pts]
MOUTH = [(-0.330, 0.700), (0.330, 0.700), (0.385, 0.560), (0.520, 0.315), (0.400, 0.268), (-0.400, 0.268), (-0.520, 0.315), (-0.385, 0.560)]
LIGHT = [(0.452, 0.628), (0.520, 0.690), (0.700, 0.742), (0.850, 0.780), (0.872, 0.745), (0.800, 0.672), (0.640, 0.612)]
GILL = [(0.640, 0.520), (0.790, 0.570), (0.780, 0.330), (0.655, 0.320)]
REAR_L = [(0.380, 0.868), (0.620, 0.900), (0.860, 0.905), (0.862, 0.820), (0.720, 0.765), (0.420, 0.790)]
tools = [prism('arch', arch(y, 0.392), 0.52, SEAL, 'X', s * 0.80) for y in (AXLE_F, AXLE_R) for s in (1, -1)]
tools.append(prism('well', [tuple(p) for p in rounded([(1.00, 0.34), (0.96, 1.4), (-1.80, 1.4), (-1.76, 0.80), (-0.98, 0.60), (-0.98, 0.34)], 0.05, 3, True)], 1.40, SEAL, 'X'))
tools.append(hole(FULL, 'front', MOUTH, 0.03, 0.09, 0.25, step=0.03)[0])
for s in (1, -1):
    tools.append(hole(FULL, 'front', flip(LIGHT, s), 0.018, 0.11, 0.35, step=0.025)[0])
    tools.append(hole(FULL, 'front', flip(GILL, s), 0.02, 0.07, 0.30, step=0.03)[0])
    tools.append(hole(FULL, 'back', flip(REAR_L, s), 0.018, 0.07, 0.30, step=0.03)[0])
    tools.append(hole(FULL, 'back', flip([(0.480, 0.345), (0.700, 0.360), (0.690, 0.295), (0.500, 0.285)], s), 0.012, 0.09, 0.30, step=0.03)[0])
tools.append(hole(FULL, 'back', [(-0.31, 0.735), (0.31, 0.735), (0.285, 0.585), (-0.285, 0.585)], 0.02, 0.03)[0])
carve(body, tools)
for m in (INSIDE, BLACK):
    body.data.materials.append(m)
for p in body.data.polygons:
    c = p.center
    p.material_index = 1 if FULL.find_nearest(c)[3] > 0.0035 else 2 if c.z < 0.232 or (c.y < -2.2 and c.z < 0.275) else 0
edge(body, 0.0040, 40)
auto_smooth(body, 30)

# ── the face: a cloth of triangles between bars of light ─────────────────────
hit = lambda x, z, d=0.0: onto(FULL, 'front', x, z) + V((0, d, 0))
inside = in_poly(MOUTH, 1.02)
vs, fs = [], []
step = 0.0335
for j in range(15):
    for i in range(-18, 19):
        x, z0 = i * step * 0.5, 0.262 + j * step * 0.92
        u = 1 if (i + j) % 2 == 0 else -1
        zc = z0 + step * 0.46
        if not inside(x, zc):
            continue
        y = hit(x, zc).y
        lean = 0.010 * math.sin(i * 0.5)
        tri = [(x - step * 0.5, z0 if u > 0 else z0 + step * 0.92), (x + step * 0.5, z0 if u > 0 else z0 + step * 0.92), (x, z0 + step * 0.92 if u > 0 else z0)]
        n = len(vs)
        for k, d in ((1.0, -0.030), (0.96, -0.012), (0.66, -0.012), (0.62, -0.040)):
            vs += [(x + (a - x) * k, y + d, zc + (b - zc) * k) for a, b in tri]
        for a in (0, 3, 6):
            fs += [(n + a + k, n + a + (k + 1) % 3, n + a + 3 + (k + 1) % 3, n + a + 3 + k) for k in range(3)]
put(obj('cloth', vs, fs, STEEL, smooth=False))
put(grid('dark', [[hit(x, z, -0.060) for x in np.linspace(-0.53, 0.53, 24)] for z in np.linspace(0.262, 0.71, 6)], SEAL))
put(strip(FULL, 'front', rounded(MOUTH, 0.03, 6, True), 0.020, 0.009, CHROME, True))
for s in (1, -1):
    tool, fine, rim = hole(FULL, 'front', flip(LIGHT, s), 0.018, step=0.015)
    bpy.data.objects.remove(tool)
    put(sheet(FULL, 'front', fine, rim, COVER, 0.002))
    mid = sum(fine) / len(fine)
    loop = lambda k, d: [(onto(FULL, 'front', *(mid + (p - mid) * k)) or rim[i]) - V((s * d * 0.5, d, 0)) for i, p in enumerate(fine)]
    put(grid('case', [loop(1.0, 0.004), loop(0.97, 0.022), loop(0.88, 0.060), loop(0.5, 0.075), loop(0.02, 0.078)], BLACK, close_v=True))
    # a line for the day: along the top, and three small teeth under it
    day = [onto(FULL, 'front', s * x, z) for x, z in dense([(0.520, 0.672), (0.700, 0.725), (0.845, 0.764)], step=0.02)]
    put(tube('day', [p - V((s * 0.006, 0.016, 0)) for p in day if p], 0.0052, LAMP, 8))
    for x, z in ((0.560, 0.650), (0.655, 0.675), (0.750, 0.702)):
        q = onto(FULL, 'front', s * x, z) - V((s * 0.012, 0.045, 0))
        put(lathe('eye', [(0.0005, 0.017), (0.012, 0.013), (0.0185, 0.0), (0.0195, -0.02)], CHROME, 28, 'Y', q))
        put(lathe('eye-light', [(0.0005, 0.0195), (0.0095, 0.0165)], LAMP, 20, 'Y', q))
        put(lathe('eye-ring', [(0.0200, -0.02), (0.0205, 0.004), (0.0250, 0.004), (0.0260, -0.02)], STEEL, 28, 'Y', q))
    put(strip(FULL, 'front', [(s * a, b) for a, b in ((0.640, 0.525), (0.790, 0.575), (0.782, 0.335))], 0.010, 0.006, CHROME))
    put(grid('dark', [[(onto(FULL, 'front', s * x, z) or V((s * x, 2.2, z))) - V((0, 0.055, 0)) for x in np.linspace(0.63, 0.80, 8)] for z in np.linspace(0.31, 0.58, 6)], SEAL))
    for z in (0.37, 0.42, 0.47):
        put(strip(FULL, 'front', [(s * 0.655, z), (s * 0.775, z + 0.030)], 0.008, 0.001, BLACK))
B('board', (0.44, 0.010, 0.105), (0, hit(0, 0.43).y + 0.012, 0.430), PLATE, 0.004)
put(written('LEBA 62', (0, hit(0, 0.43).y + 0.0185, 0.430), 0.078, (math.pi / 2, 0, math.pi)))
lip = grid('lip', [[(x, y, z) for y, z in ((hit(max(-0.80, min(0.80, x)), 0.24).y - 0.10, 0.185), (hit(max(-0.80, min(0.80, x)), 0.24).y + 0.030, 0.180), (hit(max(-0.80, min(0.80, x)), 0.24).y + 0.026, 0.196), (hit(max(-0.80, min(0.80, x)), 0.24).y - 0.03, 0.215))] for x in np.linspace(-0.80, 0.80, 50)], BLACK)
put(lip)

# ── gaps, handles, sills ─────────────────────────────────────────────────────
S = lambda *a, **k: seam(FULL, *a, wide=0.0046, **k)
D1 = rounded([(0.930, 0.955), (0.985, 0.70), (0.930, 0.300), (-0.475, 0.300), (-0.500, 0.65), (-0.480, 0.985)], 0.05, 6)
D2 = rounded([(-0.500, 0.300), (-0.920, 0.300), (-1.010, 0.520), (-1.180, 0.740), (-1.300, 0.830), (-1.330, 1.000)], 0.05, 6)
line = [S('right', D1), S('right', D2), S('above', [(0.800, 1.06), (0.780, 1.60), (0.700, 2.10), (0.560, 2.42)]), S('right', [(1.32, 0.735), (0.98, 0.735)]), S('back', [(0.0, 0.555), (0.300, 0.560), (0.355, 0.770)]), S('above', [(0.700, -1.92), (0.690, -2.35), (0.60, -2.54)]), S('right', [(2.02, 0.600), (2.18, 0.600)]), S('right', [(-1.84, 0.600), (-2.10, 0.640), (-2.33, 0.760)])]
line += handle(FULL, -0.300, 0.800, 0.20) + handle(FULL, -1.010, 0.820, 0.20)
line += [strip(FULL, 'right', [(1.10, 0.262), (-0.86, 0.262)], 0.016, 0.006, CHROME)]
q = onto(FULL, 'right', -1.62, 0.86)
for o in both(line):
    put(o)
put(S('right', rounded([(-1.53, 0.800), (-1.53, 0.925), (-1.68, 0.930), (-1.68, 0.805)], 0.03, 5, True), closed_=True))
put(S('above', [(-0.56, 2.42), (-0.30, 2.490), (0.0, 2.510), (0.30, 2.490), (0.56, 2.42)]))

# ── the tail ─────────────────────────────────────────────────────────────────
bk = lambda x, z, d=0.0: onto(FULL, 'back', x, z) + V((0, d, 0))
for s in (1, -1):
    tool, fine, rim = hole(FULL, 'back', flip(REAR_L, s), 0.018, step=0.015)
    bpy.data.objects.remove(tool)
    put(sheet(FULL, 'back', fine, rim, COVER, 0.002))
    mid = sum(fine) / len(fine)
    loop = lambda k, d: [(onto(FULL, 'back', *(mid + (p - mid) * k)) or rim[i]) + V((-s * d * 0.4, d, 0)) for i, p in enumerate(fine)]
    put(grid('case', [loop(1.0, 0.004), loop(0.97, 0.018), loop(0.9, 0.042), loop(0.4, 0.048), loop(0.02, 0.048)], BLACK, close_v=True))
    for a, b, r in (((0.410, 0.848), (0.845, 0.882), 0.0070), ((0.440, 0.805), (0.800, 0.820), 0.0060)):
        pts = [onto(FULL, 'back', s * x, z) for x, z in dense([a, b], step=0.02)]
        put(tube('red', [p + V((-s * 0.004, 0.018, 0)) for p in pts if p], r, TAIL, 8))
    for i in range(7):  # and between them the triangles again
        x, u = 0.505 + i * 0.040, 1 if i % 2 else -1
        z = 0.834 + 0.030 * i / 7
        t = [onto(FULL, 'back', s * (x + dx), z + dz) for dx, dz in ((-0.017, -0.012 * u), (0.017, -0.012 * u), (0, 0.013 * u))]
        if all(t):
            put(obj('tooth', [p + V((0, 0.020, 0)) for p in t], [(0, 1, 2)], TAIL, smooth=False))
    put(tube('tip', [bk(s * x, z, -0.004) for x, z in rounded([(0.480, 0.345), (0.700, 0.360), (0.690, 0.295), (0.500, 0.285)], 0.014, 5, True)], 0.0085, CHROME, 10, True))
    put(grid('dark', [[bk(s * x, z, 0.075) for x in (0.47, 0.71)] for z in (0.28, 0.37)], SEAL))
    B('back-light', (0.13, 0.012, 0.022), (s * 0.70, bk(0.70, 0.455).y - 0.001, 0.455), TAIL, 0.005, rot=(0, 0, s * 0.36))
put(tube('bar', [bk(x, 0.846 + 0.004 * math.cos(x * 4), -0.001) for x in np.linspace(-0.385, 0.385, 30)], 0.0062, TAIL, 8))
B('board', (0.44, 0.010, 0.105), (0, bk(0, 0.66).y - 0.0, 0.660), PLATE, 0.004, rot=(0, 0, 0))
put(written('LEBA 62', (0, bk(0, 0.66).y - 0.0062, 0.660), 0.078, (math.pi / 2, 0, 0)))
spoil = grid('spoiler', [[(x, y - 0.10 * abs(x / 0.72) ** 3 * -1, z) for y, z in ((-2.42, onto(FULL, 'above', x, -2.42).z), (-2.52, onto(FULL, 'above', x, -2.50).z + 0.010), (-2.585, onto(FULL, 'above', x, -2.50).z + 0.022), (-2.580, onto(FULL, 'above', x, -2.50).z + 0.012), (-2.53, onto(FULL, 'above', x, -2.50).z - 0.012))] for x in np.linspace(-0.70, 0.70, 40)], PAINT)
put(spoil)
diff = grid('diffuser', [[(x * w, y, z) for x in np.linspace(-1, 1, 13)] for w, y, z in [(0.60, -1.95, 0.180), (0.62, -2.30, 0.200), (0.62, -2.545, 0.255)]], BLACK)
put(thick(diff, 0.010))

# ── mirrors, wipers, the roof ────────────────────────────────────────────────
for s in (1, -1):
    m = box('mirror', (0.200, 0.095, 0.125), (s * 0.990, 0.690, 1.045), PAINT, 0.044, seg=6, rot=(0.05, 0.10 * s, -s * 0.16))
    put(m)
    B('mirror-glass', (0.168, 0.004, 0.092), (s * 0.984, 0.641, 1.045), CHROME, 0.002, rot=(0.05, 0.10 * s, -s * 0.16))
    B('mirror-turn', (0.120, 0.006, 0.010), (s * 1.005, 0.742, 1.043), TURN, 0.003, rot=(0.05, 0.10 * s, -s * 0.16))
    put(tube('mirror-foot', [(s * 0.860, 0.700, 0.965), (s * 0.905, 0.700, 0.985), (s * 0.950, 0.690, 1.015)], [0.022, 0.016, 0.022], BLACK, 12))
    x0 = 0.10 * s - 0.12
    put(tube('wiper', [onto(SKIN, 'above', x0 + 0.42 * k, 1.175 - 0.10 * k - 0.05 * abs(x0 + 0.42 * k) ** 2 * 4 * 0.4, 0.012) or V((x0, 1.1, 1.0)) for k in np.linspace(0, 1, 9)], 0.0055, SEAL, 6))
fin = grid('fin', [[(0.030 * math.cos(a) * w, y + 0.0, z + h * max(0, math.sin(a)) ** 0.7) for a in np.linspace(0, math.pi, 9)] for y, w, h, z in ((-0.92, 0.9, 0.004, 1.436), (-0.98, 1.0, 0.026, 1.430), (-1.04, 0.8, 0.050, 1.422), (-1.075, 0.3, 0.052, 1.414))], PAINT)
put(fin)
roof = [onto(SKIN, 'above', *p, 0.0022) for p in rounded([(-0.40, 0.18), (0.40, 0.18), (0.42, -0.82), (-0.42, -0.82)], 0.06, 5, True)]
c = sum(roof, V((0, 0, 0))) / len(roof)
put(grid('skylight', [[onto(SKIN, 'above', c.x + (p.x - c.x) * k, c.y + (p.y - c.y) * k, 0.0022) for p in roof] for k in (1.0, 0.8, 0.55, 0.3, 0.02)], GLASS, close_v=True))
put(grid('under', [[onto(SKIN, 'above', c.x + (p.x - c.x) * k, c.y + (p.y - c.y) * k, 0.0012) for p in roof] for k in (1.0, 0.5, 0.02)], SEAL, close_v=True))

# ── underneath ───────────────────────────────────────────────────────────────
B('floor', (1.55, 4.2, 0.06), (0, -0.1, 0.215), SEAL, 0.02)
for y in (AXLE_F, AXLE_R):
    for s in (1, -1):
        liner(y, 0.398, s * 0.545, s * 0.875, R)
        B('caliper', (0.080, 0.090, 0.200), (s * 0.815, y - 0.150, R), AMBER, 0.022, seg=4)
    put(tube('axle', [(-0.74, y, R), (0.74, y, R)], 0.030, INSIDE, 10))

# ── inside: leather, and a wide dark dash ────────────────────────────────────
I('dash', (1.42, 0.42, 0.16), (0, 0.86, 0.900), INSIDE, 0.06)
I('screen', (0.42, 0.016, 0.115), (0, 0.690, 0.995), SEAL, 0.006, rot=(-0.20, 0, 0))
I('tunnel', (0.26, 1.9, 0.26), (0, -0.05, 0.56), INSIDE, 0.05)
HIDE = mat('suit', (0.72, 0.71, 0.68), 0.8)
for x in (0.37, -0.37):
    seat(x, 0.02, 0.625, 0.52, 0.60, material=HIDE)
    seat(x, -0.80, 0.600, 0.56, 0.50, head=False, material=HIDE)
driver(0.37, 0.02, 0.555, (0.37, 0.44, 0.875))


def face(w):
    x0 = w * 0.40
    out = [lathe('rim', [(0.232, -w * 0.40), (0.241, -w * 0.10), (0.243, w * 0.20), (0.249, w * 0.36), (0.2590, w * 0.430), (0.2605, w * 0.468), (0.2550, w * 0.480), (0.2480, w * 0.462), (0.2410, w * 0.36), (0.232, w * 0.10), (0.228, -w * 0.38)], CHROME, 80)]
    N = 10
    for i in range(N):
        for t0 in (1, -1):  # each opens in two towards the rim
            rows = []
            for k in range(14):
                t = k / 13
                r = 0.050 + 0.196 * t
                off = t0 * (0.0035 + 0.034 * max(0, t - 0.22) ** 1.15)
                wide = 0.0100 - 0.0030 * t
                f = x0 - 0.026 * math.sin(min(1, t * 1.05) * math.pi) ** 1.1 + 0.004 * t
                rows.append([(f - 0.032, r, off - wide * 0.8), (f - 0.005, r, off - wide), (f, r, off - wide * 0.55), (f, r, off + wide * 0.55), (f - 0.005, r, off + wide), (f - 0.032, r, off + wide * 0.8)])
            o = grid('spoke', rows, STEEL, close_v=True)
            o.data.transform(Matrix.Rotation(2 * math.pi * i / N, 4, 'X'))
            normals_out(o)
            out.append(o)
    out.append(lathe('hub', [(0.0005, x0 + 0.006), (0.030, x0 + 0.006), (0.034, x0 + 0.003), (0.052, x0 + 0.002), (0.068, x0 - 0.006), (0.070, x0 - 0.034)], STEEL, 48))
    out.append(lathe('cap', [(0.0005, x0 + 0.010), (0.024, x0 + 0.009), (0.028, x0 + 0.004)], BLACK, 32))
    for i in range(5):
        a = 2 * math.pi * i / 5
        b = lathe('nut', [(0.0005, 0.006), (0.0075, 0.005), (0.0090, -0.004)], SEAL, 6)
        b.location = (x0 - 0.002, 0.050 * math.cos(a), 0.050 * math.sin(a))
        out.append(b)
    return out


stand(wheel(R, 0.245, 0.2545, face), (AXLE_F, AXLE_R), TRACK, R)

finish('lux', [body, cabin], FRONT, 1.52, 300, {
    'f': ((-3.8, 6.2, 1.30), (0.0, 0.15, 0.60), 36),
    'b': ((3.7, -6.2, 1.65), (0, -0.25, 0.66), 37),
    's': ((9.4, 0.0, 1.10), (0, 0.0, 0.72), 34),
}, deck=0.80)
