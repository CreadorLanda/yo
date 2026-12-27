"""
The kupapata: half a motorcycle and half a cart, which carries what no car wants to. Of nobody's make.

    python kupapata.py [--look DIR] [--out GLB] [--livery PNG]
"""
import sys
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from body import *

AXLE_F, AXLE_R, R, TRACK = 1.24, -0.98, 0.300, 0.545
FRONT = 1.72
RED = mat('tail', (0.60, 0.004, 0.008), 0.10)
fork = []


def F(o):
    fork.append(o)
    return o


def sheet_box(name, size, at, material=PAINT, r=0.006, rot=(0, 0, 0)):
    return put(box(name, size, at, material, r, rot=rot, seg=2))


# ── the cart ─────────────────────────────────────────────────────────────────
Y0, Y1, HALF, FLOOR, TOP = -0.115, -1.800, 0.640, 0.640, 0.985
sheet_box('bed', (HALF * 2, Y0 - Y1, 0.012), (0, (Y0 + Y1) / 2, FLOOR), BLACK)
for i in range(9):  # the floor is pressed in waves
    sheet_box('wave', (0.030, Y0 - Y1 - 0.06, 0.010), (-0.52 + i * 0.13, (Y0 + Y1) / 2, FLOOR + 0.010), BLACK, 0.004)


def wall(a, b, name):
    """A side of the cart: a sheet with a folded edge, two waves along it, and posts."""
    a, b = V(a), V(b)
    along = (b - a).normalized()
    out = V((along.y, -along.x, 0))
    n = 40
    prof = [(FLOOR - 0.050, 0.004), (FLOOR - 0.020, 0.018), (FLOOR + 0.010, 0.018), (FLOOR + 0.030, 0.0), (FLOOR + 0.095, 0.0), (FLOOR + 0.110, 0.012), (FLOOR + 0.150, 0.012), (FLOOR + 0.165, 0.0), (FLOOR + 0.215, 0.0), (FLOOR + 0.230, 0.012), (FLOOR + 0.270, 0.012), (FLOOR + 0.285, 0.0), (TOP - 0.022, 0.0), (TOP - 0.010, 0.020), (TOP, 0.020), (TOP + 0.004, 0.0), (TOP - 0.002, -0.014)]
    g = grid(name, [[a + (b - a) * i / n + out * d + V((0, 0, z)) for z, d in prof] for i in range(n + 1)], PAINT)
    thick(g, 0.004, 0)
    auto_smooth(g, 40)
    return put(g)


wall((HALF, Y1, 0), (HALF, Y0, 0), 'side')
wall((-HALF, Y0, 0), (-HALF, Y1, 0), 'side')
wall((HALF, Y0, 0), (-HALF, Y0, 0), 'head')
wall((-HALF, Y1, 0), (HALF, Y1, 0), 'gate')
for s in (1, -1):
    for y in (Y0 - 0.02, -0.55, -0.98, -1.40, Y1 + 0.02):
        sheet_box('post', (0.026, 0.040, 0.385), (s * (HALF + 0.018), y, 0.800), PAINT)
    # hinges and bolts, of the kind that anybody mends
    for y in (-0.32, -0.76, -1.20, -1.62):
        put(tube('hinge', [(s * (HALF + 0.022), y - 0.035, FLOOR - 0.005), (s * (HALF + 0.022), y + 0.035, FLOOR - 0.005)], 0.0095, STEEL, 10))
    put(tube('bolt', [(s * (HALF + 0.034), Y1 + 0.02, 0.905), (s * (HALF + 0.034), Y1 + 0.13, 0.905), (s * (HALF + 0.060), Y1 + 0.13, 0.905)], 0.007, STEEL, 8))
    # the rail along the top
    put(tube('rail', smooth_path([(s * HALF, Y0 - 0.01, 1.00), (s * HALF, Y0 - 0.02, 1.145), (s * HALF, Y0 - 0.10, 1.185), (s * HALF, Y1 + 0.12, 1.185), (s * HALF, Y1 + 0.03, 1.150), (s * HALF, Y1 + 0.015, 0.99)], 8), 0.0155, PAINT, 12))
    for y in (-0.55, -0.98, -1.40):
        put(tube('post', [(s * HALF, y, 0.98), (s * HALF, y, 1.185)], 0.0125, PAINT, 10))
# the hoop behind whoever drives, and what one leans on
put(tube('hoop', smooth_path([(HALF - 0.01, Y0 + 0.004, 0.98), (HALF - 0.01, Y0 + 0.004, 1.34), (HALF - 0.09, Y0 + 0.004, 1.440), (0, Y0 + 0.004, 1.445), (-HALF + 0.09, Y0 + 0.004, 1.440), (-HALF + 0.01, Y0 + 0.004, 1.34), (-HALF + 0.01, Y0 + 0.004, 0.98)], 9), 0.0185, PAINT, 14))
put(tube('cross', [(HALF - 0.01, Y0 + 0.004, 1.185), (-HALF + 0.01, Y0 + 0.004, 1.185)], 0.0145, PAINT, 12))
for x in (0.235, -0.235, 0.44, -0.44):
    put(tube('post', [(x, Y0 + 0.004, 0.98), (x, Y0 + 0.004, 1.442)], 0.0125, PAINT, 10))
LEATHER = SEAL
sheet_box('lean', (0.40, 0.055, 0.400), (0, Y0 + 0.052, 1.205), LEATHER, 0.024)
put(tube('piping', [(x, Y0 + 0.080, z) for x, z in rounded([(-0.185, 1.022), (0.185, 1.022), (0.185, 1.388), (-0.185, 1.388)], 0.03, 5, True)], 0.0035, STEEL, 6, True))
for s, t in ((1, math.pi / 2), (-1, -math.pi / 2)):
    sheet_box('name', (0.006, 0.80, 0.185), (s * (HALF + 0.034), -0.980, 0.830), PAINT, 0.002)
    put(written('KUPAPATA', (s * (HALF + 0.0375), -0.980, 0.830), 0.150, (math.pi / 2, 0, t), SEAL))
put(written('DEUS NO COMANDO', (0, Y1 - 0.0165, 0.900), 0.090, (math.pi / 2, 0, 0), SEAL))
# what it carries today: sacks, a can, a crate
SACK = mat('suit', (0.72, 0.71, 0.68), 0.8)
rnd = np.random.default_rng(6)
for x, y, z, a, l in ((-0.27, -0.52, 0.745, 0.1, 0.0), (0.26, -0.50, 0.745, -0.12, 0.0), (0.02, -0.55, 0.915, 1.45, 0.06), (-0.27, -1.02, 0.745, 1.60, 0.0)):
    rows = []
    for u in np.linspace(0, math.pi, 22):
        row = []
        for v in np.linspace(0, 2 * math.pi, 28, endpoint=False):
            c, k = math.cos(u), max(0, math.sin(u)) ** 0.42
            wob = 1 + 0.035 * math.sin(v * 3 + x * 9) + 0.03 * math.sin(u * 5 + y * 7)
            row.append((0.165 * k * abs(math.cos(v)) ** 0.75 * np.sign(math.cos(v)) * wob, 0.330 * (abs(c) ** 0.9) * np.sign(c), 0.092 * k * abs(math.sin(v)) ** 0.8 * np.sign(math.sin(v)) * wob + l * c * c))
        rows.append(row)
    g = grid('sack', rows, SACK, close_v=True)
    normals_out(g)
    g.location, g.rotation_euler = (x, y, z), (0, 0, a)
    put(g)
    for e in (1, -1):
        t = tube('tie', [(-0.045, e * 0.325, l), (0.0, e * 0.355, l + 0.01), (0.045, e * 0.325, l)], 0.010, AMBER, 6)
        t.location, t.rotation_euler = (x, y, z), (0, 0, a)
        put(t)
can = lathe('can', [(0.0005, 0.0), (0.125, 0.0), (0.135, 0.012), (0.135, 0.13), (0.130, 0.140), (0.135, 0.150), (0.135, 0.31), (0.115, 0.36), (0.055, 0.385), (0.055, 0.405), (0.0005, 0.405)], mat('plate', (0.93, 0.93, 0.9), 0.4), 40, 'Z', (0.42, -1.55, FLOOR + 0.02))
put(can)
put(tube('grip', smooth_path([(0.35, -1.55, 1.045), (0.36, -1.55, 1.105), (0.48, -1.55, 1.105), (0.49, -1.55, 1.045)], 6), 0.010, SEAL, 8))
for i in range(5):  # a crate of planks, with fruit in it
    for y in (-1.33, -1.71):
        sheet_box('plank', (0.46, 0.012, 0.040), (-0.05, y, 0.685 + i * 0.052), mat('cloth', (0.55, 0.05, 0.02), 0.85) if False else SACK, 0.003)
    for x in (-0.28, 0.18):
        sheet_box('plank', (0.012, 0.38, 0.040), (x, -1.52, 0.685 + i * 0.052), SACK, 0.003)
for i in range(26):
    x, y = -0.05 + rnd.uniform(-0.19, 0.19), -1.52 + rnd.uniform(-0.15, 0.15)
    m = lathe('mango', [(0.0005, -0.062), (0.030, -0.050), (0.044, -0.015), (0.041, 0.022), (0.024, 0.050), (0.0005, 0.060)], AMBER if i % 3 else TURN, 14, 'X', (x, y, 0.895 + rnd.uniform(0, 0.055)))
    m.rotation_euler = (0, rnd.uniform(-0.6, 0.6), rnd.uniform(0, 3))
    put(m)

# ── what holds it: a frame of tubes, springs, an axle ────────────────────────
for s in (1, -1):
    put(tube('beam', [(s * 0.30, 0.02, 0.575), (s * 0.30, Y1 + 0.04, 0.575)], 0.026, BLACK, 4))
    put(tube('beam', smooth_path([(s * 0.30, 0.02, 0.575), (s * 0.20, 0.20, 0.540), (s * 0.115, 0.40, 0.430), (s * 0.105, 0.66, 0.330)], 6), 0.022, BLACK, 12))
    for i in range(4):  # leaves of a spring, one under the other
        l = 0.36 - i * 0.075
        put(grid('leaf', [[(s * 0.40 + a, AXLE_R + l * t, R + 0.115 + 0.105 * t * t * (l / 0.36) ** 2 - i * 0.0095 + b) for a, b in ((-0.022, 0), (0.022, 0), (0.022, 0.007), (-0.022, 0.007))] for t in np.linspace(-1, 1, 15)], INSIDE, close_v=True))
    for t in (1, -1):
        put(tube('shackle', [(s * 0.40, AXLE_R + t * 0.36, R + 0.22), (s * 0.40, AXLE_R + t * 0.37, 0.575)], 0.012, INSIDE, 8))
        put(tube('u', [(s * 0.40, AXLE_R + t * 0.035, R + 0.125), (s * 0.40, AXLE_R + t * 0.035, R - 0.045)], 0.006, STEEL, 8))
    # mudguards under the cart
    put(thick(grid('guard', [[(x, AXLE_R + 0.365 * math.cos(a), R + 0.345 * math.sin(a) * 0.80) for x in (s * 0.455, s * 0.635)] for a in np.linspace(0.12, math.pi - 0.12, 22)], BLACK), 0.004))
    sheet_box('flap', (0.17, 0.006, 0.30), (s * TRACK, Y1 + 0.10, 0.425), SEAL, 0.002, rot=(-0.08, 0, 0))
    sheet_box('back-lamp', (0.150, 0.045, 0.070), (s * 0.480, Y1 - 0.030, 0.555), BLACK, 0.010)
    for x, m in ((0.450, TAIL), (0.515, TURN)):
        put(lathe('lamp', [(0.0005, -0.022), (0.022, -0.018), (0.029, -0.004), (0.030, 0.01)], m, 24, 'Y', (s * x, Y1 - 0.050, 0.555)))
put(tube('axle', [(-0.50, AXLE_R, R), (0.50, AXLE_R, R)], 0.034, INSIDE, 14))
put(lathe('diff', [(0.0005, -0.13), (0.07, -0.12), (0.115, -0.03), (0.115, 0.03), (0.07, 0.12), (0.0005, 0.13)], INSIDE, 28, 'Y', (0, AXLE_R, R)))
put(tube('shaft', [(0, AXLE_R + 0.12, R + 0.01), (0, 0.42, 0.395)], 0.019, STEEL, 12))
sheet_box('bumper', (1.10, 0.045, 0.060), (0, Y1 - 0.004, 0.555), BLACK, 0.008)
sheet_box('board', (0.24, 0.008, 0.150), (0, Y1 - 0.032, 0.545), PLATE, 0.004)
put(written('LEBA', (0, Y1 - 0.0365, 0.577), 0.060, (math.pi / 2, 0, 0)))
put(written('64', (0, Y1 - 0.0365, 0.515), 0.070, (math.pi / 2, 0, 0)))

# ── the half that is a motorcycle ────────────────────────────────────────────
HEAD = V((0, 1.000, 0.880))
put(tube('neck', [HEAD + V((0, 0.032, -0.080)), HEAD + V((0, -0.030, 0.075))], 0.033, BLACK, 18))
put(tube('spine', smooth_path([tuple(HEAD), (0, 0.78, 0.830), (0, 0.45, 0.740), (0, 0.10, 0.640)], 7), 0.026, BLACK, 14))
for s in (1, -1):
    put(tube('cradle', smooth_path([(s * 0.018, 0.985, 0.835), (s * 0.075, 0.900, 0.560), (s * 0.105, 0.800, 0.320), (s * 0.110, 0.680, 0.262), (s * 0.110, 0.300, 0.262), (s * 0.130, 0.080, 0.420), (s * 0.180, 0.000, 0.575)], 8), 0.0175, BLACK, 12))
    # bars that keep the legs whole, a place for the feet
    put(tube('crash', smooth_path([(s * 0.070, 0.915, 0.640), (s * 0.230, 0.900, 0.560), (s * 0.285, 0.840, 0.430), (s * 0.250, 0.740, 0.300), (s * 0.110, 0.660, 0.262)], 8), 0.0150, BLACK, 12))
    put(tube('peg-arm', [(s * 0.110, 0.430, 0.262), (s * 0.300, 0.430, 0.272)], 0.012, STEEL, 10))
    sheet_box('peg', (0.105, 0.040, 0.024), (s * 0.300, 0.430, 0.280), SEAL, 0.010)
# the tank
rows = []
for y, w, h, z in ((0.905, 0.030, 0.030, 0.905), (0.890, 0.085, 0.062, 0.908), (0.840, 0.130, 0.092, 0.915), (0.760, 0.152, 0.112, 0.915), (0.650, 0.152, 0.114, 0.905), (0.540, 0.128, 0.096, 0.880), (0.460, 0.098, 0.068, 0.858), (0.425, 0.060, 0.035, 0.848), (0.415, 0.010, 0.008, 0.845)):
    rows.append([(w * abs(math.cos(a)) ** 0.72 * np.sign(math.cos(a)), y, z + h * abs(math.sin(a)) ** 0.80 * np.sign(math.sin(a)) * (1 if math.sin(a) > 0 else 0.72)) for a in np.linspace(0, 2 * math.pi, 44, endpoint=False)])
tank = grid('tank', rows, PAINT, close_v=True)
modify(tank, 'SUBSURF', levels=2, render_levels=2)
bake_mods(tank)
normals_out(tank)
put(tank)
TANK = tree_of(tank)
for y1, m, w in ((0.0, RED, 0.022), (0.030, SEAL, 0.014), (-0.026, SEAL, 0.010)):
    st = strip(TANK, 'right', [(0.845, 0.905 + y1), (0.700, 0.945 + y1), (0.500, 0.872 + y1 * 0.6)], w, 0.0012, m)
    for o in both([st]):
        put(o)
put(lathe('lid', [(0.0005, 0.020), (0.026, 0.019), (0.032, 0.012), (0.034, -0.006)], CHROME, 32, 'Z', onto(TANK, 'above', 0, 0.735)))
# the seat
rows = [[(w * x, y, z + 0.052 * (1 - abs(x) ** 3.2) - 0.010 * abs(x)) for x in np.linspace(-1, 1, 21)] for y, w, z in ((0.455, 0.085, 0.842), (0.400, 0.120, 0.835), (0.250, 0.150, 0.812), (0.080, 0.165, 0.815), (-0.030, 0.160, 0.835), (-0.055, 0.150, 0.838))]
seat_ = grid('seat', rows, LEATHER)
modify(seat_, 'SUBSURF', levels=1, render_levels=1)
bake_mods(seat_)
put(thick(seat_, 0.060))
for s in (1, -1):
    # the panel at the side, with its lightning
    pan = prism('panel', [tuple(p) for p in rounded([(0.560, 0.800), (0.470, 0.560), (0.300, 0.440), (0.060, 0.520), (0.020, 0.760), (0.200, 0.790)], 0.05, 6, True)], 0.026, PAINT, 'X', s * 0.158)
    put(edge(pan, 0.009, 40, 3))
    for dz, m in ((0.0, RED), (0.032, SEAL)):
        p = prism('flash', [(0.500, 0.720 + dz), (0.330, 0.640 + dz), (0.340, 0.672 + dz), (0.090, 0.590 + dz), (0.300, 0.655 + dz), (0.290, 0.628 + dz)], 0.004, m, 'X', s * 0.1725)
        put(p)
    # and the wings under the tank, as on every one of them
    w = prism('wing', [tuple(p) for p in rounded([(0.930, 0.860), (0.700, 0.800), (0.560, 0.640), (0.640, 0.520), (0.800, 0.620), (0.930, 0.760)], 0.03, 5, True)], 0.012, PAINT, 'X', s * 0.172)
    put(edge(w, 0.004, 40, 2))
# the engine: a block, fins, two covers, a carburettor
sheet_box('block', (0.200, 0.360, 0.170), (0, 0.560, 0.350), STEEL, 0.030)
lean = Matrix.Translation((0, 0.690, 0.430)) @ Matrix.Rotation(math.radians(-14), 4, 'X')
for i in range(9):
    g = box('fin', (0.176 - 0.004 * (i % 2), 0.170, 0.0065), (0, 0, 0), STEEL, 0.002)
    g.data.transform(lean @ Matrix.Translation((0, 0, 0.020 + i * 0.0185)))
    put(g)
for z, w, l, h in ((0.095, 0.120, 0.120, 0.20), (0.205, 0.150, 0.150, 0.055)):
    g = box('cylinder', (w, l, h), (0, 0, 0), INSIDE if h > 0.1 else STEEL, 0.014)
    g.data.transform(lean @ Matrix.Translation((0, 0, z)))
    put(g)
for s in (1, -1):
    c = lathe('cover', [(0.0005, 0.050), (0.052, 0.050), (0.060, 0.044), (0.088, 0.040), (0.098, 0.030), (0.102, 0.0)], STEEL, 48, 'X', (s * 0.098, 0.500 + 0.05 * (s > 0), 0.345))
    if s < 0:
        c.rotation_euler = (0, 0, math.pi)
    put(c)
    for i in range(6):
        a = 2 * math.pi * i / 6
        put(lathe('bolt', [(0.0005, 0.006), (0.006, 0.005), (0.007, -0.002)], INSIDE, 6, 'X', (s * 0.137, 0.500 + 0.05 * (s > 0) + 0.076 * math.cos(a), 0.345 + 0.076 * math.sin(a))))
put(tube('intake', smooth_path([(0, 0.625, 0.600), (0, 0.540, 0.620), (0, 0.440, 0.610)], 5), 0.026, SEAL, 14))
sheet_box('carb', (0.070, 0.070, 0.095), (0, 0.500, 0.612), STEEL, 0.012)
put(lathe('filter', [(0.0005, -0.07), (0.045, -0.065), (0.052, 0.0), (0.045, 0.065), (0.0005, 0.07)], BLACK, 28, 'Y', (0, 0.340, 0.615)))
put(tube('spark', smooth_path([(0.030, 0.770, 0.640), (0.075, 0.800, 0.690), (0.040, 0.720, 0.770)], 6), 0.0045, SEAL, 6))
pipe = smooth_path([(0.045, 0.785, 0.560), (0.075, 0.880, 0.480), (0.120, 0.860, 0.330), (0.160, 0.680, 0.215), (0.225, 0.400, 0.205), (0.330, 0.130, 0.250), (0.350, -0.100, 0.265)], 8)
put(tube('exhaust', pipe, 0.0175, CHROME, 14))
put(lathe('silencer', [(0.018, 0.02), (0.044, -0.04), (0.049, -0.10), (0.049, -0.56), (0.040, -0.60), (0.018, -0.61), (0.018, -0.66), (0.014, -0.66)], CHROME, 32, 'Y', (0.350, -0.100, 0.265)))
put(tube('kick', smooth_path([(0.150, 0.350, 0.330), (0.195, 0.330, 0.400), (0.205, 0.250, 0.520), (0.265, 0.245, 0.525)], 6), 0.0095, CHROME, 10))
sheet_box('battery', (0.15, 0.20, 0.17), (-0.22, -0.02, 0.480), SEAL, 0.012)

# ── what turns: the fork, the guard, the lamp, the handlebar ─────────────────
axis = (HEAD - V((0, AXLE_F, R))).normalized()   # up along the fork
low = V((0, AXLE_F, R))
for s in (1, -1):
    o = V((s * 0.105, 0, 0))
    F(tube('leg', [low + o + axis * -0.02, low + o + axis * 0.330], 0.0245, BLACK, 18))
    F(tube('stanchion', [low + o + axis * 0.300, low + o + axis * 0.735], 0.0165, CHROME, 16))
    turns, z0, z1 = 9.5, 0.285, 0.530
    side = V((1, 0, 0))
    ahead = side.cross(axis)
    F(tube('spring', [low + o + axis * (z0 + (z1 - z0) * t) + side * 0.0325 * math.cos(2 * math.pi * turns * t) + ahead * 0.0325 * math.sin(2 * math.pi * turns * t) for t in np.linspace(0, 1, 170)], 0.0072, AMBER, 8))
    for t in (0.275, 0.540):
        F(tube('cup', [low + o + axis * (t - 0.010), low + o + axis * (t + 0.010)], 0.0405, BLACK, 22))
    F(tube('ear', [low + o * 0.9 + axis * 0.655, V((s * 0.095, 1.105, 0.945))], 0.010, BLACK, 8))
    # lamps that blink, each on its stalk
    F(tube('stalk', [(s * 0.090, 1.085, 0.955), (s * 0.185, 1.090, 0.955)], 0.0085, SEAL, 8))
    F(lathe('blink-back', [(0.0005, -0.045), (0.024, -0.040), (0.036, -0.012), (0.038, 0.0)], CHROME, 26, 'Y', (s * 0.215, 1.090, 0.955)))
    F(lathe('blink', [(0.038, 0.0), (0.035, 0.022), (0.022, 0.034), (0.0005, 0.038)], TURN, 26, 'Y', (s * 0.215, 1.090, 0.955)))
for t in (0.590, 0.720):
    c = low + axis * t
    F(edge(box('yoke', (0.275, 0.075, 0.034), c, BLACK, 0.012, rot=(math.atan2(0.24, 0.58), 0, 0)), 0.002))
F(tube('axle', [(-0.135, AXLE_F, R), (0.135, AXLE_F, R)], 0.010, STEEL, 12))
guard = grid('guard', [[(0.078 * x, AXLE_F + (0.338 + 0.022 * (1 - x * x)) * math.cos(a), R + (0.338 + 0.022 * (1 - x * x)) * math.sin(a)) for x in np.linspace(-1, 1, 15)] for a in np.linspace(math.radians(8), math.radians(172), 40)], PAINT)
F(thick(guard, 0.004, 0))
for s in (1, -1):
    F(tube('guard-stay', [(s * 0.078, AXLE_F - 0.12, R + 0.318), (s * 0.100, AXLE_F - 0.055, R + 0.200)], 0.006, STEEL, 8))
LAMP_AT = V((0, 1.170, 0.945))
F(lathe('lamp-back', [(0.0005, -0.120), (0.040, -0.112), (0.074, -0.075), (0.092, -0.020), (0.095, 0.0)], BLACK, 44, 'Y', LAMP_AT))
F(lathe('lamp-rim', [(0.093, -0.008), (0.100, 0.004), (0.098, 0.016), (0.087, 0.018), (0.085, 0.006)], CHROME, 48, 'Y', LAMP_AT))
F(lathe('lamp-bowl', [(0.0005, -0.050), (0.035, -0.045), (0.066, -0.022), (0.086, 0.006)], CHROME, 40, 'Y', LAMP_AT))
F(lathe('lamp-bulb', [(0.0005, -0.002), (0.013, -0.006), (0.018, -0.022), (0.015, -0.046)], LAMP, 22, 'Y', LAMP_AT))
F(lathe('lamp-glass', [(0.0005, 0.036), (0.036, 0.032), (0.066, 0.022), (0.086, 0.010)], COVER, 40, 'Y', LAMP_AT))
# clocks
for s in (1, -1):
    m = Matrix.Translation((s * 0.052, 1.075, 1.045)) @ Matrix.Rotation(math.radians(38), 4, 'X')
    for prof, mm in (([(0.0005, -0.045), (0.034, -0.042), (0.042, -0.02), (0.044, 0.004), (0.040, 0.010), (0.038, 0.004)], BLACK), ([(0.0005, 0.003), (0.038, 0.003)], PLATE), ([(0.0405, 0.009), (0.045, 0.009), (0.0455, 0.0)], CHROME)):
        o = lathe('clock', prof, mm, 32, 'Z')
        o.data.transform(m)
        F(o)
    o = box('needle', (0.0035, 0.030, 0.002), (0, 0, 0), RED, 0)
    o.data.transform(m @ Matrix.Rotation(0.8 * s, 4, 'Z') @ Matrix.Translation((0, 0.012, 0.0055)))
    F(o)
BAR = [(0.405, 0.790, 1.085), (0.290, 0.865, 1.110), (0.165, 0.960, 1.095), (0.075, 0.990, 1.015), (0, 0.990, 1.010)]
bar = smooth_path(BAR + [(-x, y, z) for x, y, z in BAR[-2::-1]], 8)
F(tube('handlebar', bar, 0.0115, CHROME, 14))
F(tube('brace', [(0.150, 0.968, 1.085), (-0.150, 0.968, 1.085)], 0.0065, CHROME, 10))
for s in (1, -1):
    a, b = V((s * 0.405, 0.790, 1.085)), V((s * 0.290, 0.865, 1.110))
    F(tube('grip', [a + (a - b).normalized() * 0.012, b], 0.0175, SEAL, 16))
    for i in range(7):
        c = a + (b - a) * (0.08 + i * 0.13)
        F(tube('ridge', [c, c + (b - a).normalized() * 0.005], 0.0195, SEAL, 16))
    sw = b + (b - a).normalized() * 0.030
    F(box('switch', (0.050, 0.040, 0.048), sw, SEAL, 0.010, rot=(0, 0, -s * 0.58)))
    F(tube('lever', smooth_path([tuple(sw + V((0, 0.028, 0.0))), tuple(b + V((s * 0.030, 0.052, -0.004))), tuple(a + V((-s * 0.010, 0.066, -0.008))), tuple(a + V((s * 0.020, 0.060, -0.004)))], 6), 0.0060, CHROME, 8))
    F(tube('cable', smooth_path([tuple(sw + V((0, 0.030, 0))), (s * 0.150, 1.095, 1.090), (s * 0.060, 1.090, 0.960), (s * 0.040, 0.980, 0.760)], 7), 0.0042, SEAL, 6))
    F(tube('mirror-arm', smooth_path([tuple(sw + V((0, 0, 0.02))), (s * 0.300, 0.910, 1.230), (s * 0.370, 0.890, 1.300)], 6), 0.0055, CHROME, 8))
    F(box('mirror', (0.125, 0.022, 0.085), (s * 0.385, 0.885, 1.330), SEAL, 0.010, rot=(0.05, 0, s * 0.10), seg=4))
    F(box('mirror-glass', (0.110, 0.003, 0.070), (s * 0.3845, 0.8730, 1.330), CHROME, 0.001, rot=(0.05, 0, s * 0.10)))

# ── whoever drives ───────────────────────────────────────────────────────────
Z = 0.875
put(lathe('helmet', [(0.0005, 0.152), (0.055, 0.146), (0.105, 0.112), (0.135, 0.055), (0.142, -0.01), (0.134, -0.075), (0.112, -0.125), (0.095, -0.135)], AMBER, 36, 'Z', (0, 0.255, Z + 0.655)))
bits[-1].scale = (0.94, 1.08, 1.0)
put(grid('visor', [[(0.1385 * k * math.sin(a), 0.255 + 0.1555 * k * math.cos(a), Z + 0.655 + h) for a in np.linspace(-1.15, 1.15, 17)] for h, k in ((-0.040, 1.0), (0.0, 1.03), (0.045, 1.0))], GLASS))
CLOTHES = mat('seat', (0.20, 0.19, 0.18), 0.9)
back_ = [(0.150, 0.110, 0.150, 0.0), (0.158, 0.118, 0.160, 0.10), (0.150, 0.110, 0.180, 0.24), (0.172, 0.118, 0.205, 0.38), (0.190, 0.110, 0.225, 0.47), (0.130, 0.085, 0.240, 0.535), (0.060, 0.058, 0.250, 0.575)]
g = grid('chest', [[(w * abs(math.cos(a)) ** 0.8 * np.sign(math.cos(a)), y + d * abs(math.sin(a)) ** 0.9 * np.sign(math.sin(a)), Z + z) for a in np.linspace(0, 2 * math.pi, 32, endpoint=False)] for w, d, y, z in back_], SUIT, close_v=True)
modify(g, 'SUBSURF', levels=1, render_levels=1)
bake_mods(g)
normals_out(g)
put(g)
for s in (1, -1):
    hand = V((s * 0.352, 0.822, 1.108))
    arm = smooth_path([(s * 0.165, 0.225, Z + 0.445), (s * 0.255, 0.420, Z + 0.300), (s * 0.330, 0.640, Z + 0.265), tuple(hand)], 7)
    put(tube('arm', arm, list(np.linspace(0.062, 0.036, len(arm))), SUIT, 14))
    put(box('glove', (0.085, 0.070, 0.062), hand + V((0, 0.002, 0.006)), SEAL, 0.026, seg=4, rot=(0, 0, -s * 0.58)))
    leg = smooth_path([(s * 0.085, 0.165, Z + 0.030), (s * 0.170, 0.400, Z + 0.060), (s * 0.215, 0.600, Z - 0.010), (s * 0.235, 0.560, Z - 0.260), (s * 0.255, 0.445, Z - 0.500)], 8)
    put(tube('leg', leg, list(np.linspace(0.088, 0.048, len(leg))), CLOTHES, 16))
    put(box('shoe', (0.095, 0.270, 0.085), (s * 0.270, 0.475, 0.335), SEAL, 0.032, seg=4, rot=(-0.10, 0, 0)))


# ── the wheels ───────────────────────────────────────────────────────────────
def face(w):
    x0 = w * 0.20
    out = [lathe('rim', [(0.150, -w * 0.42), (0.156, -w * 0.10), (0.157, w * 0.15), (0.162, w * 0.36), (0.1705, w * 0.44), (0.1720, w * 0.475), (0.1660, w * 0.480), (0.1590, w * 0.44), (0.1500, w * 0.30), (0.146, w * 0.0), (0.144, -w * 0.38)], STEEL, 64)]
    disc = lathe('disc', [(0.0005, x0 + 0.012), (0.045, x0 + 0.012), (0.060, x0 + 0.004), (0.100, x0 - 0.010), (0.148, x0 + 0.002), (0.148, x0 - 0.006), (0.100, x0 - 0.020), (0.060, x0 - 0.008), (0.0005, x0)], STEEL, 80)
    holes = []
    for i in range(5):
        a = 2 * math.pi * i / 5
        holes.append(prism('h', [tuple(p) for p in rounded([(r * math.cos(b), r * math.sin(b)) for r, b in ((0.132, a - 0.36), (0.132, a + 0.36), (0.078, a + 0.26), (0.078, a - 0.26))], 0.012, 3, True)], 0.3, SEAL, 'X'))
    out.append(pierced(disc, holes))
    out.append(lathe('hub', [(0.0005, x0 + 0.050), (0.018, x0 + 0.049), (0.026, x0 + 0.042), (0.030, x0 + 0.010)], BLACK, 28))
    for i in range(5):
        a = 2 * math.pi * (i + 0.5) / 5
        b = lathe('nut', [(0.0005, 0.012), (0.0070, 0.011), (0.0085, -0.003)], CHROME, 6)
        b.location = (x0 + 0.010, 0.042 * math.cos(a), 0.042 * math.sin(a))
        out.append(b)
    # It is seen from both sides.
    return out + [mirrored(o) for o in out]


one = wheel(R, 0.135, 0.166, face, two=False)
stand(one, (AXLE_F, AXLE_R), TRACK, R)
# one in front, two behind
left = wheels.pop(1)
bpy.data.objects.remove(left)
wheels[0].location.x = 0

finish('kupapata', [], FRONT, 1.52, 400, {
    'f': ((-2.5, 4.3, 1.45), (0.0, -0.05, 0.70), 36),
    'b': ((2.7, -4.6, 1.75), (0, -0.25, 0.72), 36),
    's': ((6.4, -0.1, 1.10), (0, -0.1, 0.76), 35),
}, deck=0.70, far=0.16, apart=fork, pivot=AXLE_F)
