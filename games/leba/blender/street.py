"""
Three cars of every day, built the same way and drawn each for itself: a coupe with a tail, a saloon that never stops, and a
small one that fits anywhere. Of nobody's make.

    python street.py --who coupe|sedan|hatch [--look DIR] [--out GLB] [--livery PNG]
"""
import sys
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from types import SimpleNamespace as Car
from body import *

flip = lambda pts, s: [(s * a, b) for a, b in pts]
wide = lambda x0, z0, x1, z1: [(-x0, z0), (-x1, z1), (x1, z1), (x0, z0)]
CARS = {
    'coupe': Car(
        number='65', FRONT=2.26, AF=1.330, AR=-1.220, R=0.326, TRACK=0.772, TYRE=0.250, RIM=0.234, TOP=0.80, z0=0.15,
        belt=([2.26, 2.05, 1.7, 1.2, 0.8, 0, -0.8, -1.4, -1.9, -2.26], [0.600, 0.680, 0.765, 0.838, 0.870, 0.893, 0.925, 0.950, 0.935, 0.895]),
        front=([0.15, 0.22, 0.34, 0.46, 0.56, 0.66, 0.74, 0.80], [2.12, 2.20, 2.245, 2.260, 2.235, 2.170, 2.070, 1.970]),
        rear=([0.15, 0.30, 0.44, 0.58, 0.70, 0.80], [-2.05, -2.20, -2.250, -2.260, -2.245, -2.215]),
        half=([0.15, 0.22, 0.32, 0.46, 0.60, 0.68, 0.75, 0.80], [0.800, 0.845, 0.865, 0.872, 0.885, 0.878, 0.850, 0.815]),
        nf=2.6, nr=3.2, df=0.95, dr=0.65, crown=0.052, fold=0.010, flare=(0.024, 0.038), hollow=0.020,
        BASE=[(0, 1.02), (0.62, 0.76), (0.735, -0.25), (0.66, -1.50), (0, -1.98)], RIMS=[(0, 0.16), (0.44, 0.05), (0.515, -0.45), (0.44, -0.88), (0, -1.00)], ROOF=1.205, dome=(0.052, 0.54, -0.42, 0.62),
        screen=wide(0.545, 0.930, 0.405, 1.168), back=wide(0.440, 1.010, 0.375, 1.168), backway=(0, -0.22, 0.975),
        sides=[[(0.550, 0.930), (0.030, 1.140), (-0.420, 1.155), (-0.520, 0.945)], [(-0.590, 0.950), (-0.500, 1.150), (-0.790, 1.118), (-1.130, 0.990)]],
        ring=None, mouths=[wide(0.36, 0.400, 0.31, 0.235)], slats=(0.27, 0.32, 0.37), gill=[(0.480, 0.415), (0.720, 0.440), (0.700, 0.270), (0.480, 0.255)],
        light=[(0.440, 0.555), (0.500, 0.640), (0.660, 0.692), (0.785, 0.682), (0.805, 0.605), (0.700, 0.530), (0.530, 0.512)], eyes=[(0.530, 0.575, 0.036), (0.635, 0.605, 0.036), (0.730, 0.622, 0.026)], day=None,
        tail=[(0.340, 0.815), (0.790, 0.805), (0.800, 0.665), (0.340, 0.665)], reds=[(0.425, 0.740, 0.052), (0.560, 0.740, 0.052), (0.690, 0.738, 0.050)], plate_b=0.480, plate_f=0.470,
        doors=[[(0.700, 0.860), (0.735, 0.62), (0.690, 0.265), (-0.480, 0.265), (-0.560, 0.55), (-0.520, 0.915)]], handles=[(-0.360, 0.780)], sill=0.225, wing=True, rows=1, cloth=INSIDE),
    'sedan': Car(
        number='66', FRONT=2.31, AF=1.360, AR=-1.340, R=0.318, TRACK=0.762, TYRE=0.208, RIM=0.216, TOP=0.88, z0=0.18,
        belt=([2.31, 2.1, 1.7, 1.3, 0.9, 0, -1, -1.7, -2.1, -2.31], [0.715, 0.795, 0.868, 0.925, 0.955, 0.972, 1.000, 1.028, 1.030, 1.000]),
        front=([0.18, 0.26, 0.38, 0.50, 0.64, 0.74, 0.82, 0.88], [2.19, 2.26, 2.295, 2.310, 2.295, 2.255, 2.190, 2.110]),
        rear=([0.18, 0.28, 0.42, 0.56, 0.70, 0.82, 0.88], [-2.10, -2.22, -2.295, -2.310, -2.290, -2.295, -2.280]),
        half=([0.18, 0.26, 0.36, 0.55, 0.70, 0.78, 0.84, 0.88], [0.800, 0.838, 0.852, 0.858, 0.880, 0.872, 0.848, 0.815]),
        nf=3.0, nr=3.8, df=0.80, dr=0.55, crown=0.046, fold=0.013, flare=(0.016, 0.020), hollow=0.018,
        BASE=[(0, 1.35), (0.64, 1.06), (0.755, -0.2), (0.69, -1.50), (0, -1.86)], RIMS=[(0, 0.36), (0.48, 0.24), (0.565, -0.45), (0.48, -1.02), (0, -1.15)], ROOF=1.402, dome=(0.066, 0.59, -0.40, 0.77),
        screen=wide(0.585, 1.005, 0.445, 1.366), back=wide(0.500, 1.110, 0.405, 1.366), backway=(0, -0.38, 0.925),
        sides=[[(0.840, 1.000), (0.250, 1.335), (-0.330, 1.355), (-0.380, 1.010)], [(-0.450, 1.012), (-0.400, 1.355), (-0.840, 1.335), (-1.095, 1.215), (-1.130, 1.034)], [(-1.185, 1.040), (-1.155, 1.175), (-1.315, 1.108), (-1.430, 1.054)]],
        ring=[(0.880, 0.990), (0.255, 1.352), (-0.340, 1.372), (-0.850, 1.352), (-1.140, 1.215), (-1.480, 1.040)], mouths=[wide(0.480, 0.480, 0.420, 0.275), wide(0.390, 0.702, 0.370, 0.628)], slats=(0.325, 0.375, 0.425, 0.665), gill=[(0.600, 0.490), (0.760, 0.520), (0.750, 0.330), (0.610, 0.320)],
        light=[(0.420, 0.642), (0.500, 0.708), (0.680, 0.768), (0.800, 0.802), (0.832, 0.762), (0.760, 0.665), (0.580, 0.615)], eyes=[(0.545, 0.665, 0.033), (0.655, 0.700, 0.036)], day=[(0.540, 0.700), (0.690, 0.752), (0.795, 0.780)],
        tail=[(0.430, 0.925), (0.760, 0.952), (0.850, 0.900), (0.830, 0.780), (0.640, 0.755), (0.460, 0.800)], reds=None, plate_b=0.720, plate_f=0.560,
        doors=[[(0.960, 0.945), (1.000, 0.70), (0.940, 0.275), (-0.390, 0.275), (-0.420, 0.65), (-0.410, 0.980)], [(-0.420, 0.275), (-0.800, 0.275), (-0.930, 0.520), (-1.080, 0.700), (-1.170, 0.820), (-1.200, 0.995)]], handles=[(-0.230, 0.800), (-0.900, 0.820)], sill=0.245, wing=False, rows=2, cloth=CLOTH),
    'hatch': Car(
        number='67', FRONT=1.835, AF=1.090, AR=-1.335, R=0.292, TRACK=0.722, TYRE=0.180, RIM=0.196, TOP=0.88, z0=0.18,
        belt=([1.835, 1.65, 1.35, 1.0, 0.6, -0.4, -1.2, -1.835], [0.770, 0.850, 0.930, 0.985, 1.000, 1.012, 1.045, 1.062]),
        front=([0.18, 0.26, 0.40, 0.54, 0.68, 0.78, 0.84, 0.88], [1.72, 1.79, 1.825, 1.835, 1.815, 1.770, 1.710, 1.650]),
        rear=([0.18, 0.28, 0.44, 0.60, 0.74, 0.88], [-1.70, -1.79, -1.835, -1.830, -1.800, -1.785]),
        half=([0.18, 0.26, 0.38, 0.60, 0.72, 0.80, 0.85, 0.88], [0.755, 0.785, 0.797, 0.805, 0.822, 0.812, 0.790, 0.765]),
        nf=2.9, nr=4.6, df=0.62, dr=0.36, crown=0.046, fold=0.012, flare=(0.018, 0.020), hollow=0.020,
        BASE=[(0, 1.16), (0.60, 0.92), (0.715, -0.2), (0.685, -1.62), (0, -1.755)], RIMS=[(0, 0.34), (0.475, 0.22), (0.55, -0.4), (0.515, -1.36), (0, -1.44)], ROOF=1.436, dome=(0.064, 0.57, -0.55, 0.92),
        screen=wide(0.555, 1.045, 0.440, 1.398), back=wide(0.530, 1.150, 0.445, 1.372), backway=(0, -0.93, 0.36),
        sides=[[(0.740, 1.035), (0.225, 1.365), (-0.280, 1.385), (-0.330, 1.045)], [(-0.400, 1.047), (-0.350, 1.385), (-0.920, 1.365), (-1.055, 1.078)], [(-1.115, 1.085), (-1.005, 1.345), (-1.200, 1.305), (-1.370, 1.140)]],
        ring=None, mouths=[[(-0.440, 0.560), (0.440, 0.560), (0.480, 0.440), (0.400, 0.275), (-0.400, 0.275), (-0.480, 0.440)]], slats=(0.325, 0.375, 0.425, 0.475, 0.520), gill=[(0.590, 0.500), (0.720, 0.530), (0.710, 0.360), (0.600, 0.350)],
        light=[(0.400, 0.700), (0.500, 0.768), (0.660, 0.832), (0.745, 0.862), (0.768, 0.800), (0.700, 0.708), (0.520, 0.655)], eyes=[(0.520, 0.715, 0.036), (0.640, 0.765, 0.034)], day=[(0.480, 0.690), (0.600, 0.690), (0.700, 0.735)],
        tail=[(0.520, 1.010), (0.745, 1.010), (0.800, 0.900), (0.745, 0.780), (0.560, 0.800)], reds=[(0.665, 0.930, 0.050), (0.665, 0.840, 0.030)], plate_b=0.600, plate_f=0.520,
        doors=[[(0.820, 0.970), (0.860, 0.70), (0.800, 0.275), (-0.330, 0.275), (-0.360, 0.65), (-0.350, 1.000)], [(-0.360, 0.275), (-0.850, 0.275), (-0.960, 0.520), (-1.060, 0.700), (-1.090, 0.860), (-1.095, 1.030)]], handles=[(-0.180, 0.850), (-0.870, 0.880)], sill=0.245, wing=False, rows=2, cloth=CLOTH),
}
WHO = ARG.get('--who', 'coupe')
c = CARS[WHO]
hatch, coupe = WHO == 'hatch', WHO == 'coupe'
R, FRONT, TOP = c.R, c.FRONT, c.TOP
AXLES = (c.AF, c.AR)
belt, front, rear, half = (curve(*k) for k in (c.belt, c.front, c.rear, c.half))
plain = lambda v: (lambda z: v)


def warp(x, y, z):
    return z + (belt(y) - TOP) * min(1.0, max(0.0, (z - 0.40) / (TOP - 0.40))) ** 1.15


def crown(x, y):
    ends = float(np.interp(y, [-FRONT, -FRONT * 0.9, -1.2, 0.8, FRONT * 0.82, FRONT * 0.97], [0.2, 0.55, 0.8, 1.0, 0.7, 0.12]))
    line = 0.42 + 0.11 * (y - 1.0)
    f = c.fold / (1 + math.exp((abs(x) - line) / 0.014)) * float(np.interp(y, [0.7, 1.0, FRONT * 0.80, FRONT * 0.93], [0, 1, 1, 0]))
    return c.crown * ends * max(0.0, 1 - abs(x / 0.84) ** 2.3) + f


def swell(x, y, z):
    s = 0.0
    for a, h in zip(AXLES, c.flare):
        d = math.hypot((y - a) * 0.95, z - R - 0.02)
        s += h * math.exp(-((d - R - 0.055) / 0.075) ** 2) * (z > c.z0 - 0.01)
    line = TOP * 0.53 + 0.06 * float(np.interp(y, [-0.8, 1.0], [1, 0]))
    s -= c.hollow * math.exp(-((z - line) / 0.075) ** 2) * float(np.interp(y, [-0.80, -0.55, 0.70, 0.92], [0, 1, 1, 0]))
    return s * min(1, max(0, (x - 0.45) / 0.30)) * float(np.interp(y, [-FRONT * 0.96, -FRONT * 0.84, FRONT * 0.80, FRONT * 0.92], [0, 1, 1, 0]))


zs = np.r_[np.linspace(c.z0, TOP - 0.06, 48), np.linspace(TOP - 0.05, TOP, 8)]
body = slices('body', zs, front, rear, half, crown, plain(c.nf), plain(c.nr), c.df, c.dr, swell, warp)
FULL = tree_of(body)

# ── the cabin ────────────────────────────────────────────────────────────────
KNOT = ([0, 0.24, 0.32, 0.36, 0.64, 0.70, 0.78, 1.0], [0, 1, 15, 16, 30, 31, 45, 46])
far = -FRONT + 0.32
base = rounded([tuple(map(float, p)) for p in c.BASE], [0, 0.20, 1.7, 0.30 if not hatch else 0.18, 0], 14)
rims = rounded([tuple(map(float, p)) for p in c.RIMS], [0, 0.16, 1.1, 0.21, 0], 14)
high, w0, y0, l0 = c.dome
cabin = house(base, rims, KNOT, lambda y: belt(float(np.clip(y, -FRONT + 0.08, 1.2))) - 0.022, c.ROOF, lambda x, y: high * max(0, 1 - abs(x / w0) ** 2.0) * max(0, 1 - abs((y - y0) / l0) ** 2.4), 0.020)
SKIN = tree_of(cabin)
thick(cabin, 0.028)
panes = [pane(SKIN, 'front', c.screen, 0.06, 0.032, 0.20, way=V((0, 0.42, 0.91))), pane(SKIN, 'back', c.back, 0.055, 0.030, 0.18, way=V(c.backway))]
sides = [pane(SKIN, 'right', p, 0.030 if len(p) > 3 else 0.02, 0.011) for p in c.sides]
glass = [g for _, l in panes for g in l] + both([g for _, l in sides for g in l])
carve(cabin, [t for t, _ in panes + sides] + [mirrored(t) for t, _ in sides])
edge(cabin, 0.003, 50)
auto_smooth(cabin, 34)
for g in glass:
    put(g)
if c.ring:
    for o in both([strip(SKIN, 'right', rounded(c.ring, [0, 0.05, 0.2, 0.12, 0.08, 0], 5), 0.011, 0.004, CHROME)]):
        put(o)


# ── what is taken out ────────────────────────────────────────────────────────
def arch(y, r, n=48):
    a = [(y + r * math.cos(t), R + 0.008 + r * math.sin(t)) for t in (math.pi * i / n for i in range(n + 1))]
    return a + [(y - r, 0.03), (y + r, 0.03)]


tools = [prism('arch', arch(y, R + 0.032), 0.48, SEAL, 'X', s * (c.TRACK + 0.01)) for y in AXLES for s in (1, -1)]
f0, r0 = c.BASE[0][1] - 0.30, c.BASE[3][1] + (0.07 if not hatch else 0.03)
step_ = c.AR + R + 0.09
tools.append(prism('well', [tuple(p) for p in rounded([(f0, 0.32), (f0 - 0.04, 1.4), (r0, 1.4), (r0 + 0.02, 0.70), (step_ - 0.02, 0.56), (step_, 0.32)], 0.05, 3, True)], c.half[1][4] * 2 - 0.34, SEAL, 'X'))
for m in c.mouths:
    tools.append(hole(FULL, 'front', m, 0.022, 0.08, 0.25, step=0.03)[0])
for s in (1, -1):
    tools.append(hole(FULL, 'front', flip(c.light, s), 0.030 if coupe else 0.018, 0.10, 0.35, step=0.02)[0])
    tools.append(hole(FULL, 'front', flip(c.gill, s), 0.025, 0.06, 0.30, step=0.03)[0])
    tools.append(hole(FULL, 'back', flip(c.tail, s), 0.022, 0.06, 0.30, step=0.025)[0])
tools.append(hole(FULL, 'back', wide(0.300, c.plate_b + 0.075, 0.280, c.plate_b - 0.072), 0.02, 0.026)[0])
carve(body, tools)
for m in (INSIDE, BLACK):
    body.data.materials.append(m)
for p in body.data.polygons:
    q = p.center
    p.material_index = 1 if FULL.find_nearest(q)[3] > 0.0035 else 2 if q.z < c.z0 + 0.030 else 0
edge(body, 0.0038, 40)
auto_smooth(body, 30)

# ── the face ─────────────────────────────────────────────────────────────────
hit = lambda x, z, d=0.0: (onto(FULL, 'front', x, z) or V((x, FRONT - 0.4, z))) + V((0, d, 0))
for m in c.mouths:
    x1, zl, zh = max(p[0] for p in m), min(p[1] for p in m), max(p[1] for p in m)
    put(grid('dark', [[hit(x, z, -0.060) for x in np.linspace(-x1, x1, 20)] for z in np.linspace(zl - 0.005, zh + 0.005, 5)], SEAL))
    put(strip(FULL, 'front', rounded(m, 0.022, 5, True), 0.011, 0.005, CHROME if WHO == 'sedan' and zh > 0.6 else BLACK, True))
    inside = in_poly(m, 0.985)
    if hatch or coupe:  # a net of small triangles
        vs, fs, st = [], [], 0.038
        for j in range(int((zh - zl) / (st * 0.9)) + 1):
            for i in range(-int(x1 / st * 2) - 1, int(x1 / st * 2) + 2):
                x, z_ = i * st * 0.5, zl + j * st * 0.9
                u = 1 if (i + j) % 2 == 0 else -1
                zc = z_ + st * 0.45
                if not inside(x, zc):
                    continue
                y = hit(x, zc).y
                tri = [(x - st / 2, z_ if u > 0 else z_ + st * 0.9), (x + st / 2, z_ if u > 0 else z_ + st * 0.9), (x, z_ + st * 0.9 if u > 0 else z_)]
                n = len(vs)
                for k, d in ((1.0, -0.028), (0.97, -0.014), (0.74, -0.014), (0.70, -0.038)):
                    vs += [(x + (a - x) * k, y + d, zc + (b - zc) * k) for a, b in tri]
                for a in (0, 3, 6):
                    fs += [(n + a + k, n + a + (k + 1) % 3, n + a + 3 + (k + 1) % 3, n + a + 3 + k) for k in range(3)]
        put(obj('net', vs, fs, BLACK, smooth=False))
    else:
        for z in c.slats:
            if zl < z < zh:
                xs = [x for x in np.linspace(-x1, x1, 70) if inside(x, z)]
                put(grid('bar', [[hit(x, z + a, d) for a, d in ((-0.010, -0.035), (-0.008, -0.010), (0, -0.004), (0.008, -0.010), (0.010, -0.035))] for x in xs], CHROME if zh > 0.6 else BLACK))
if not coupe:  # three triangles, which are of no maker
    z = 0.665 if WHO == 'sedan' else 0.655
    for i, u in enumerate((1, -1, 1)):
        x, r = (i - 1) * 0.040, 0.024
        put(edge(prism('mark', [(x + r * math.sin(a), z + r * math.cos(a)) for a in (2 * math.pi * k / 3 + (0 if u > 0 else math.pi) for k in range(3))], 0.012, CHROME, 'Y', hit(0, z).y + 0.003), 0.002))
for s in (1, -1):
    tool, fine, rim = hole(FULL, 'front', flip(c.light, s), 0.030 if coupe else 0.018, step=0.013)
    bpy.data.objects.remove(tool)
    put(sheet(FULL, 'front', fine, rim, COVER, 0.002))
    mid = sum(fine) / len(fine)
    loop = lambda k, d: [(onto(FULL, 'front', *(mid + (p - mid) * k)) or rim[i]) - V((s * d * 0.5, d, 0)) for i, p in enumerate(fine)]
    put(grid('case', [loop(1.0, 0.004), loop(0.97, 0.022), loop(0.88, 0.058), loop(0.5, 0.072), loop(0.02, 0.075)], BLACK if not hatch else STEEL, close_v=True))
    for i, (x, z, r) in enumerate(c.eyes):
        q = hit(s * x, z) - V((s * 0.012, 0.044, 0.002))
        amber_ = coupe and i == 2
        put(lathe('eye', [(0.0005, -0.012), (r * 0.5, -0.008), (r * 0.86, 0.008), (r * 0.94, 0.018), (r, 0.018), (r * 1.04, -0.02)], CHROME, 32, 'Y', q))
        put(lathe('eye-light', [(0.0005, 0.012), (r * 0.30, 0.007), (r * 0.38, -0.006)], TURN if amber_ else LAMP, 20, 'Y', q))
    if c.day:
        pts = [onto(FULL, 'front', s * x, z) for x, z in dense(c.day, step=0.018)]
        put(tube('day', [p - V((s * 0.006, 0.014, 0)) for p in pts if p], 0.0046, LAMP, 8))
    gx = [p[0] for p in c.gill]
    gz = [p[1] for p in c.gill]
    put(grid('dark', [[hit(s * x, z, -0.048) for x in np.linspace(min(gx) - 0.008, max(gx) + 0.008, 9)] for z in np.linspace(min(gz) - 0.008, max(gz) + 0.008, 6)], SEAL))
    if not coupe:
        q = hit(s * np.mean(gx), float(np.mean(gz)), -0.012)
        put(lathe('fog', [(0.0005, -0.016), (0.024, -0.012), (0.034, 0.004), (0.038, 0.004), (0.040, -0.02)], CHROME, 28, 'Y', q))
        put(lathe('fog-light', [(0.0005, -0.004), (0.012, -0.007)], LAMP, 16, 'Y', q))
    else:
        for z in (0.31, 0.36, 0.405):
            put(strip(FULL, 'front', [(s * 0.50, z), (s * 0.695, z + 0.012)], 0.010, 0.001, BLACK))
B('board', (0.44, 0.010, 0.105), (0, hit(0, c.plate_f).y + 0.008, c.plate_f), PLATE, 0.004)
put(written('LEBA ' + c.number, (0, hit(0, c.plate_f).y + 0.0145, c.plate_f), 0.078, (math.pi / 2, 0, math.pi)))
if coupe:
    lipz = c.z0 - 0.008
    xs = np.linspace(-0.74, 0.74, 60)
    put(grid('lip', [[(x, hit(x, 0.20).y + d, lipz + e) for d, e in ((-0.10, 0.0), (0.035, 0.0), (0.030, 0.014), (-0.04, 0.022))] for x in xs], BLACK))

# ── gaps, handles, sills ─────────────────────────────────────────────────────
S = lambda *a, **k: seam(FULL, *a, wide=0.0044, **k)
line = [S('right', rounded(d, 0.05, 6)) for d in c.doors]
nose = FRONT - 0.20
bx = c.half[1][4] - 0.13
line += [S('above', [(bx, c.BASE[0][1] - 0.22), (bx - 0.02, FRONT * 0.62), (bx - 0.09, FRONT * 0.80), (bx - 0.22, nose)])]
line += [S('right', [(c.AF + R + 0.06, TOP * 0.66), (c.AF + R + 0.20, TOP * 0.69)]), S('right', [(c.AR - R - 0.06, TOP * 0.66), (-FRONT + 0.18, TOP * 0.70)])]
if hatch:
    line += [S('back', [(0.0, 0.485), (0.500, 0.490), (0.505, 0.770)]), S('back', [(0.500, 1.030), (0.495, 1.050)])]
else:
    line += [S('above', [(bx - 0.08, c.BASE[4][1] + 0.12), (bx - 0.09, -FRONT + 0.26), (bx - 0.18, -FRONT + 0.075)]), S('back', [(0, c.plate_b - 0.115), (0.34, c.plate_b - 0.110), (0.40 if WHO == 'sedan' else 0.33, c.plate_b + 0.05)])]
for y, z in c.handles:
    line += handle(FULL, y, z, 0.175)
line += [strip(FULL, 'right', [(c.AF - R - 0.08, c.sill), (c.AR + R + 0.08, c.sill)], 0.022, 0.008, PAINT if not coupe else BLACK)]
if hatch:
    line += [strip(FULL, 'right', [(0.68, 0.560), (-0.86, 0.560)], 0.026, 0.008, BLACK)]
for o in both(line):
    put(o)
fuel = c.AR - 0.10
put(S('right', rounded([(fuel, TOP * 0.90), (fuel, TOP * 1.04), (fuel - 0.14, TOP * 1.045), (fuel - 0.14, TOP * 0.905)], 0.03, 5, True), closed_=True))
put(S('above', [(-(bx - 0.22), nose), (-(bx - 0.22) * 0.5, nose + 0.045), (0.0, nose + 0.055), ((bx - 0.22) * 0.5, nose + 0.045), (bx - 0.22, nose)]))

# ── the tail ─────────────────────────────────────────────────────────────────
bk = lambda x, z, d=0.0: (onto(FULL, 'back', x, z) or V((x, -FRONT + 0.3, z))) + V((0, d, 0))
for s in (1, -1):
    tool, fine, rim = hole(FULL, 'back', flip(c.tail, s), 0.022, step=0.013)
    bpy.data.objects.remove(tool)
    put(sheet(FULL, 'back', fine, rim, COVER, 0.002))
    mid = sum(fine) / len(fine)
    loop = lambda k, d: [(onto(FULL, 'back', *(mid + (p - mid) * k)) or rim[i]) + V((-s * d * 0.4, d, 0)) for i, p in enumerate(fine)]
    put(grid('case', [loop(1.0, 0.004), loop(0.97, 0.016), loop(0.9, 0.036), loop(0.4, 0.042), loop(0.02, 0.042)], BLACK if c.reds else TAIL, close_v=True))
    if c.reds:
        for i, (x, z, r) in enumerate(c.reds):
            q = bk(s * x, z, 0.026)
            m = TURN if (coupe and i == 2) or (hatch and i == 1) else TAIL
            put(lathe('red', [(0.0005, -0.016), (r * 0.55, -0.014), (r * 0.86, -0.006), (r * 0.94, 0.012)], m, 36, 'Y', q))
            put(lathe('red-ring', [(r * 0.95, 0.012), (r * 0.97, -0.008), (r * 1.06, -0.008), (r * 1.09, 0.012)], CHROME, 36, 'Y', q))
            put(lathe('red-eye', [(0.0005, -0.019), (r * 0.24, -0.0175)], PLATE, 20, 'Y', q))
    else:
        for a, b, m in (((0.500, 0.870), (0.805, 0.880), PLATE), ((0.520, 0.825), (0.790, 0.832), TURN)):
            pts = [onto(FULL, 'back', s * x, z) for x, z in dense([a, b], step=0.02)]
            put(tube('band', [p + V((-s * 0.004, 0.010, 0)) for p in pts if p], 0.0105, m, 8))
    B('sensor', (0.12, 0.012, 0.026), (s * 0.58, bk(0.58, 0.375).y, 0.375), TAIL, 0.005, rot=(0, 0, s * 0.20))
    if s > 0 or coupe:
        put(lathe('pipe', [(0.036, 0.14), (0.037, -0.055), (0.044, -0.060), (0.048, -0.045), (0.048, 0.14)] if coupe else [(0.020, 0.14), (0.021, -0.03), (0.026, -0.032), (0.028, 0.14)], CHROME, 28, 'Y', (s * 0.50, bk(0.50, c.z0 + 0.075).y + 0.030, c.z0 + 0.048)))
B('board', (0.44, 0.010, 0.105), (0, bk(0, c.plate_b).y + 0.004, c.plate_b), PLATE, 0.004)
put(written('LEBA ' + c.number, (0, bk(0, c.plate_b).y - 0.0022, c.plate_b), 0.078, (math.pi / 2, 0, 0)))
if WHO == 'sedan':
    B('grip', (0.62, 0.020, 0.024), (0, bk(0, 0.815).y + 0.002, 0.815), CHROME, 0.007)
if c.wing:  # the tail that everybody draws in the margin of a notebook
    path = [(0.665, -1.985, 0.900), (0.690, -2.040, 1.010), (0.665, -2.085, 1.105), (0.540, -2.110, 1.150), (0, -2.125, 1.165)]
    p2 = smooth_path(path + [(-x, y, z) for x, y, z in path[-2::-1]], 9)
    rows = []
    for i, p in enumerate(p2):
        t = (V(p2[min(i + 1, len(p2) - 1)]) - V(p2[max(i - 1, 0)])).normalized()
        up_ = t.cross(V((0, 1, 0))).normalized()
        flat = abs(up_.z)
        ch = 0.115 + 0.075 * flat
        rows.append([V(p) + V((0, 1, -0.10 * flat)) * (math.cos(a) * ch / 2) + up_ * (math.sin(a) * (0.013 + 0.004 * math.cos(a))) for a in np.linspace(0, 2 * math.pi, 22, endpoint=False)])
    w = grid('wing', rows, PAINT, close_v=True)
    normals_out(w)
    put(w)
elif hatch:
    put(grid('spoiler', [[(x, y + 0.05 * abs(x / 0.5) ** 4, z - 0.016 * abs(x / 0.5) ** 3) for y, z in ((-1.33, 1.480), (-1.47, 1.476), (-1.565, 1.458), (-1.562, 1.447), (-1.47, 1.438))] for x in np.linspace(-0.49, 0.49, 34)], PAINT))
    B('stop', (0.28, 0.010, 0.012), (0, -1.560, 1.446), TAIL, 0.004)
    put(tube('wiper', [p for p in (onto(SKIN, 'back', x, z, d) for x, z, d in ((0.0, 1.125, 0.018), (0.16, 1.170, 0.018), (0.34, 1.195, 0.012))) if p], 0.0055, SEAL, 6))
    for s in (1, -1):
        put(tube('rail', [q for q in (onto(SKIN, 'above', s * 0.455, y, 0.006) for y in np.linspace(0.10, -1.25, 24)) if q], 0.008, BLACK, 8))

# ── mirrors, wipers, aerial ──────────────────────────────────────────────────
my = c.sides[0][0][0] - 0.07
mz = belt(my) + 0.085
mx = c.half[1][4]
for s in (1, -1):
    put(box('mirror', (0.185, 0.090, 0.118), (s * (mx + 0.045), my, mz), PAINT, 0.042, seg=6, rot=(0.05, 0.10 * s, -s * 0.16)))
    B('mirror-glass', (0.155, 0.004, 0.088), (s * (mx + 0.040), my - 0.0465, mz), CHROME, 0.002, rot=(0.05, 0.10 * s, -s * 0.16))
    put(tube('mirror-foot', [(s * (mx - 0.085), my + 0.01, mz - 0.075), (s * (mx - 0.045), my + 0.01, mz - 0.060), (s * (mx + 0.01), my, mz - 0.030)], [0.022, 0.015, 0.020], BLACK, 12))
    x0 = 0.10 * s - 0.12
    zb = c.screen[0][1]
    pts = [onto(SKIN, 'front', x0 + 0.40 * k, zb + 0.012 + 0.050 * k, 0.010) for k in np.linspace(0, 1, 9)]
    put(tube('wiper', [p for p in pts if p], 0.0052, SEAL, 6))
q = onto(SKIN, 'above', 0, y0 - l0 * 0.72)
put(tube('aerial', [q, q + V((0, -0.055, 0.075)), q + V((0, -0.125, 0.175))], [0.0075, 0.0045, 0.0030], SEAL, 8))
put(lathe('foot', [(0.0005, 0.016), (0.014, 0.014), (0.024, -0.004)], SEAL, 16, 'Z', q))

# ── underneath and inside ────────────────────────────────────────────────────
B('floor', (1.36, FRONT * 1.62, 0.06), (0, -0.05, c.z0 + 0.020), SEAL, 0.02)
for y in AXLES:
    for s in (1, -1):
        liner(y, R + 0.038, s * (c.TRACK - 0.22), s * (c.TRACK + 0.055), R - 0.004)
        B('caliper', (0.070, 0.080, 0.165), (s * c.TRACK, y - R * 0.40, R), AMBER if coupe else INSIDE, 0.020, seg=4)
    put(tube('axle', [(-c.TRACK + 0.06, y, R), (c.TRACK - 0.06, y, R)], 0.028, INSIDE, 10))
sit = c.ROOF - (0.720 if coupe else 0.775)
yd = -0.16 if coupe else 0.10 if WHO == 'sedan' else 0.02
bd = belt(0.6)
I('dash', (1.24, 0.34, 0.15), (0, yd + 0.80, bd - 0.045), INSIDE, 0.05)
I('tunnel', (0.22, 1.5, 0.22), (0, yd, sit - 0.05), INSIDE, 0.05)
for x in (0.34, -0.34):
    seat(x, yd, sit, 0.46, 0.55, head=not coupe, material=c.cloth)
    if c.rows > 1:
        seat(x, yd - 0.82, sit + 0.02, 0.50, 0.50, head=hatch, material=c.cloth)
first = len(ins)
driver(0.34, yd, sit - 0.060, (0.34, yd + 0.42, sit + 0.235))
if coupe:  # there is little height: whoever drives sits low
    for o in ins[first:]:
        o.data.transform(Matrix.Translation((0, 0, sit - 0.06)) @ Matrix.Diagonal((0.94, 0.94, 0.90, 1)) @ Matrix.Translation((0, 0, 0.06 - sit)) @ o.matrix_basis)
        o.matrix_basis = Matrix()


# ── the wheels ───────────────────────────────────────────────────────────────
def face(w):
    r1 = c.RIM
    x0 = w * 0.38
    k = r1 / 0.2545
    prof = [(0.232, -0.40), (0.241, -0.10), (0.243, 0.20), (0.249, 0.36), (0.2590, 0.430), (0.2605, 0.468), (0.2550, 0.480), (0.2480, 0.462), (0.2410, 0.36), (0.232, 0.10), (0.228, -0.38)]
    out = [lathe('rim', [(r * k, w * x) for r, x in prof], STEEL if not coupe else CHROME, 72)]
    N, split = {'coupe': (5, 0), 'sedan': (5, 1), 'hatch': (8, 0)}[WHO]
    for i in range(N):
        for t0 in ((1, -1) if split else (0,)):
            rows = []
            for j in range(14):
                t = j / 13
                r = 0.046 + (r1 * 0.965 - 0.046) * t
                off = t0 * (0.010 + 0.022 * t)
                wd = {'coupe': 0.030 + 0.020 * abs(t - 0.4) ** 1.2, 'sedan': 0.0105, 'hatch': 0.012 + 0.010 * t}[WHO]
                f = x0 - 0.022 * math.sin(min(1, t * 1.05) * math.pi) ** 1.1 + 0.003 * t
                rows.append([(f - 0.030, r, off - wd * 0.85), (f - 0.005, r, off - wd), (f, r, off - wd * 0.66), (f, r, off + wd * 0.66), (f - 0.005, r, off + wd), (f - 0.030, r, off + wd * 0.85)])
            o = grid('spoke', rows, STEEL if not coupe else CHROME, close_v=True)
            o.data.transform(Matrix.Rotation(2 * math.pi * i / N, 4, 'X'))
            normals_out(o)
            out.append(o)
    out.append(lathe('hub', [(0.0005, x0 + 0.005), (0.028, x0 + 0.005), (0.032, x0 + 0.002), (0.050, x0 + 0.001), (0.062, x0 - 0.006), (0.064, x0 - 0.030)], STEEL, 44))
    out.append(lathe('cap', [(0.0005, x0 + 0.010), (0.022, x0 + 0.009), (0.026, x0 + 0.003)], BLACK, 28))
    for i in range(5):
        a = 2 * math.pi * (i + 0.5) / 5
        b = lathe('nut', [(0.0005, 0.007), (0.0072, 0.006), (0.0086, -0.004)], CHROME, 6)
        b.location = (x0 - 0.001, 0.045 * math.cos(a), 0.045 * math.sin(a))
        out.append(b)
    return out


stand(wheel(R, c.TYRE, c.RIM, face), AXLES, c.TRACK, R)
k = FRONT / 2.31
finish(WHO, [body, cabin], FRONT, {'coupe': 1.40, 'sedan': 1.52, 'hatch': 1.56}[WHO], 300, {
    'f': ((-3.5 * k, 5.6 * k, 1.35), (0.0, 0.12, 0.60), 36),
    'b': ((3.4 * k, -5.6 * k, 1.60), (0, -0.20, 0.64), 37),
    's': ((8.6 * k, 0.0, 1.10), (0, 0.0, 0.70), 34),
}, deck=0.74)
