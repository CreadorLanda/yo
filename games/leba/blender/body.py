"""
What the cars of the garage share: the stuff they are made of, a body out of slices, panes, lamps, wheels, seats, whoever
drives, and how all of it is written for the game. Forward is +Y, metres. Each car has a file of its own.
"""
import sys, math, os
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *

ARG = dict(zip(sys.argv[1::2], sys.argv[2::2]))
clear()

PAINT = mat('paint', (0.75, 0.74, 0.70), 0.30, 0.1, 1.0, coat_rough=0.02)
AMBER = mat('amber', (1.0, 0.19, 0.01), 0.34, 0.15, 1.0)
BLACK = mat('plastic', (0.012, 0.012, 0.014), 0.55)
SEAL = mat('seal', (0.004, 0.004, 0.005), 0.7)
GLASS = mat('glass', (0.015, 0.018, 0.022), 0.03, 0.0, 1.0, alpha=0.52)
COVER = mat('lens', (0.8, 0.85, 0.9), 0.03, 0.0, 1.0, alpha=0.16)
RUBBER = mat('rubber', (0.016, 0.0155, 0.0155), 0.82)
STEEL = mat('steel', (0.52, 0.52, 0.53), 0.26, 1.0)
CHROME = mat('chrome', (0.92, 0.92, 0.93), 0.05, 1.0)
LAMP = mat('lamp', (1, 0.97, 0.92), 0.2, emit=((1, 0.93, 0.82), 9.0))
TAIL = mat('tail', (0.60, 0.004, 0.008), 0.10, 0.0, 1.0, emit=((1, 0.012, 0.01), 0.35))
TURN = mat('turn', (0.9, 0.22, 0.01), 0.12, 0.0, 1.0)
INSIDE = mat('inside', (0.022, 0.022, 0.025), 0.8)
CLOTH = mat('seat', (0.20, 0.19, 0.18), 0.9)
SUIT = mat('suit', (0.72, 0.71, 0.68), 0.8)
PLATE = mat('plate', (0.93, 0.93, 0.9), 0.4)
CARBON = BLACK

bits, ins, wheels = [], [], []
LOOK = {'right': V((1, 0, 0)), 'above': V((0, 0, 1)), 'front': V((0, 1, 0)), 'back': V((0, -1, 0))}


def put(o):
    bits.append(o)
    return o


def B(*a, **k):
    return put(box(*a, **k))


def I(*a, **k):
    ins.append(box(*a, **k))
    return ins[-1]


def thick(o, much, offset=-1.0):
    modify(o, 'SOLIDIFY', thickness=much, offset=offset)
    return bake_mods(o)


def edge(o, width=0.003, angle=40, segments=2):
    modify(o, 'BEVEL', width=width, segments=segments, limit_method='ANGLE', angle_limit=math.radians(angle))
    return bake_mods(o)


def slices(name, zs, front, rear, half, crown=lambda x, y: 0.0, nf=lambda z: 3.4, nr=lambda z: 7.0, df=0.55, dr=0.35, swell=None, warp=None, material=None, cap=True):
    """A body out of level slices: how far it goes to the front, to the back and to the side at each height, and how full its corners are."""
    A, S, R = 64, 110, 44
    rows = []
    for i in range(A + S + R + 1):
        row = []
        for z in zs:
            F, Q, w = front(z), rear(z), half(z)
            yf, yr = F - df, Q + dr
            if i <= A:
                a, e = math.pi / 2 * i / A, 2 / nf(z)
                x, y = w * math.sin(a) ** e, yf + df * math.cos(a) ** e
            elif i <= A + S:
                x, y = w, yf + (yr - yf) * (i - A) / S
            else:
                a, e = math.pi / 2 * (i - A - S) / R, 2 / nr(z)
                x, y = w * max(0.0, math.cos(a)) ** e, yr - dr * math.sin(a) ** e
            if i in (0, A + S + R):
                x = 0.0
            if swell:
                x += swell(x, y, z)
            row.append((x, y, z))
        if cap:
            ex, ey, ez = row[-1]
            row += [(ex * f, ey, ez + crown(ex * f, ey) - crown(ex, ey)) for f in (1 - k / 22 for k in range(1, 23))]
        rows.append([(0.0, row[0][1], row[0][2])] + row)
    if warp:
        rows = [[(x, y, warp(x, y, z)) for x, y, z in row] for row in rows]
    o = grid(name, rows, material or PAINT)
    closed(o)
    return o


def hole(tree, axis, shape, r=0.05, deep=0.10, out=0.10, n=6, step=0.05, way=None):
    """What to cut with for an opening of that shape, along how one looks at it, and its edge on the body."""
    P = rounded(shape, r, n, True)
    fine = []
    for p, q in zip(P, P[1:] + P[:1]):
        k = max(1, int(np.linalg.norm(q - p) / step))
        fine += [p + (q - p) * i / k for i in range(k)]
    rim = [onto(tree, axis, *p) for p in fine]
    keep = [i for i, q in enumerate(rim) if q]
    if len(keep) < len(rim):
        print('off the body:', axis, shape[0], len(rim) - len(keep))
    fine, rim = [fine[i] for i in keep], [rim[i] for i in keep]
    d = way or LOOK[axis]
    m = len(rim)
    c = sum(rim, V((0, 0, 0))) / m
    tool = obj('hole', [p - d * deep for p in rim] + [p + d * out for p in rim] + [c - d * deep, c + d * out], [(i, (i + 1) % m, 2 * m) for i in range(m)] + [(m + i, m + (i + 1) % m, 2 * m + 1) for i in range(m)] + [(i, (i + 1) % m, m + (i + 1) % m, m + i) for i in range(m)], SEAL, smooth=False)
    normals_out(tool)
    return tool, fine, rim


def sheet(tree, axis, fine, rim, material, down, ks=(1.0, 0.92, 0.8, 0.62, 0.4, 0.2, 0.02), way=None):
    """A sheet that follows the body inside that edge, and lies a little under it."""
    d = way or LOOK[axis]
    mid = sum(fine) / len(fine)
    return grid('sheet', [[(onto(tree, axis, *(mid + (p - mid) * k)) or rim[i]) - d * down for i, p in enumerate(fine)] for k in ks], material, close_v=True)


def house(base, rim, knot, floor, roof, dome, bulge=0.024):
    """A cabin between two lines: the one where it stands on the body and the one round its roof."""
    def at(u, h):
        t = float(np.interp(u, *knot))
        i = min(int(t), len(base) - 2)
        f = t - i
        b, r = base[i] * (1 - f) + base[i + 1] * f, rim[i] * (1 - f) + rim[i + 1] * f
        p = b * (1 - h) + r * h
        d = np.array([p[0], (p[1] + 0.5) * 0.42])
        p = p + d / (np.linalg.norm(d) or 1) * math.sin(h * math.pi) * bulge
        zb = floor(b[1])
        return (p[0], p[1], zb + (roof - zb) * h)

    sheet_ = [[at(i / 140, k / 18) for i in range(141)] for k in range(19)]
    for f in (0.985, 0.955, 0.90, 0.80, 0.65, 0.45, 0.22, 0.0):
        sheet_.append([(x * f, y, z + dome(x * f, y)) for x, y, z in sheet_[18]])
    o = grid('house', sheet_, PAINT)
    mirror(o)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.0009)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=0.0004)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if sum(f.normal.z for f in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    bm.to_mesh(o.data)
    bm.free()
    return o


def pane(tree, axis, shape, r=0.05, frit=0.045, deep=0.12, way=None):
    tool, fine, rim = hole(tree, axis, shape, r, deep, way=way)
    g = sheet(tree, axis, fine, rim, GLASS, 0.0070, way=way)
    k = 1 - frit / (0.5 * min(np.ptp([p[0] for p in fine]), np.ptp([p[1] for p in fine])))
    dark = sheet(tree, axis, fine, rim, SEAL, 0.0055, (1.004, k), way=way)
    return tool, [g, dark, tube('seal', rim, 0.0065, SEAL, 6, True)]


def both(items):
    """The same on the other side."""
    return items + [mirrored(o) for o in items]


def seam(tree, axis, pts, closed_=False, wide=0.0055, material=SEAL, up=0.0012):
    got = [g for g in (onto(tree, axis, *p, up) for p in dense(pts, closed_)) if g]
    n, rows = len(got), []
    for i, p in enumerate(got):
        t = (got[min(i + 1, n - 1)] - got[max(i - 1, 0)]).normalized()
        q = t.cross(LOOK[axis]).normalized() * wide / 2
        rows.append([p - q, p + q])
    return grid('seam', rows, material)


def strip(tree, axis, pts, wide, high, material, closed_=False):
    """A moulding that stands on the body."""
    got = [g for g in (onto(tree, axis, *p) for p in dense(pts, closed_, 0.03)) if g]
    n, rows = len(got), []
    d = LOOK[axis]
    for i, p in enumerate(got):
        t = (got[min(i + 1, n - 1)] - got[max(i - 1, 0)]).normalized()
        q = t.cross(d).normalized() * wide / 2
        rows.append([p - q - d * 0.003, p - q * 0.86 + d * high, p + q * 0.86 + d * high, p + q - d * 0.003])
    return grid('strip', rows, material)


def liner(y, r, x0, x1, R):
    """What is seen behind a wheel: a dark tub, so that no light comes through the car."""
    a = [math.pi * (-0.10 + 1.20 * i / 30) for i in range(31)]
    rows = [[(x, y + r * math.cos(t), R + 0.015 + r * math.sin(t)) for t in a] for x in (x1, x0)]
    put(grid('liner', rows, SEAL))
    put(grid('liner', [rows[1], [(x0, y, R)] * 31], SEAL))


def handle(tree, y, z, long=0.17, material=PAINT):
    q = onto(tree, 'right', y, z)
    cup = lathe('cup', [(0.0005, -0.016), (0.022, -0.014), (0.034, 0.001)], SEAL, 28, 'X', (q.x, y, z))
    cup.scale = (1, 1.5, 0.95)
    grip = tube('grip', smooth_path([(q.x + 0.001, y + long / 2, z), (q.x + 0.024, y + long / 2 - 0.022, z), (q.x + 0.029, y, z), (q.x + 0.024, y - long / 2 + 0.022, z), (q.x + 0.001, y - long / 2, z)], 5), 0.0115, material, 10)
    return [cup, grip]


def wheel(R, w, rim, face, knobs=False, two=True):
    """A tyre and a drum of metal; `face` puts what is seen of the metal, and gets where its outside is."""
    side = R - 0.010
    prof = rounded([(rim, -w * 0.42), (rim + 0.016, -w * 0.485), ((rim + R) / 2, -w * 0.535), (side, -w * 0.475), (R, -w * 0.38), (R, w * 0.38), (side, w * 0.475), ((rim + R) / 2, w * 0.535), (rim + 0.016, w * 0.485), (rim, w * 0.42)], [0, 0.008, 0.03, 0.014, 0.014, 0.014, 0.014, 0.03, 0.008, 0], 3)
    out = [lathe('tyre', [tuple(p) for p in prof], RUBBER, 72)]
    bm = bmesh.new()
    if knobs:  # a tyre for no road
        for i in range(26):
            for x, lean, wide in ((-0.36, 0.25, 0.24), (-0.12, -0.5, 0.20), (0.12, 0.5, 0.20), (0.36, -0.25, 0.24)):
                m = Matrix.Rotation(2 * math.pi * (i + (0.5 if x * lean > 0 else 0)) / 26, 4, 'X') @ Matrix.Translation((x * w, 0, R + 0.002)) @ Matrix.Rotation(lean, 4, 'Z') @ Matrix.Diagonal((wide * w, 0.044, 0.024, 1))
                bmesh.ops.create_cube(bm, size=1, matrix=m)
        out.append(edge(from_bm('knobs', bm, (0, 0, 0), RUBBER), 0.003, segments=1))
    else:
        for x in (-0.24, 0.0, 0.24):
            out.append(lathe('groove', [(R + 0.0006, x * w - 0.004), (R + 0.0006, x * w + 0.004)], SEAL, 72))
        for i in range(46):
            for x, lean in ((-0.33, 0.35), (-0.12, -0.35), (0.12, -0.35), (0.33, 0.35)):
                m = Matrix.Rotation(2 * math.pi * (i + (0.5 if x > 0 else 0)) / 46, 4, 'X') @ Matrix.Translation((x * w, 0, R - 0.0005)) @ Matrix.Rotation(lean, 4, 'Z') @ Matrix.Diagonal((0.13 * w, 0.004, 0.003, 1))
                bmesh.ops.create_cube(bm, size=1, matrix=m)
        out.append(from_bm('cuts', bm, (0, 0, 0), SEAL))
    # letters nobody reads, but which are there on every tyre
    for a in range(0, 360, 6):
        if a % 120 < 54:
            r = (rim + R) / 2 + 0.006
            o = box('mark', (0.0016, 0.0085 if a % 18 else 0.004, 0.013), (0, 0, 0), RUBBER, 0)
            o.data.transform(Matrix.Rotation(math.radians(a), 4, 'X') @ Matrix.Translation((w * 0.522, 0, r)))
            out.append(o)
    out += face(w)
    out.append(lathe('disc', [(0.060, 0.026), (rim * 0.86, 0.026), (rim * 0.88, 0.020), (rim * 0.86, 0.004), (0.060, 0.004)], STEEL, 56))
    if two:
        out.append(lathe('back', [(0.0005, -0.02), (rim * 0.97, -0.03)], INSIDE, 40))
    for o in out:
        o.data.transform(o.matrix_basis)
        o.matrix_basis = Matrix()
    return join(out, 'wheel')


def spoked(w, r1, kind):
    """A rim of light metal, of one of three drawings."""
    coupe = kind == 'coupe'
    x0 = w * 0.38
    k = r1 / 0.2545
    prof = [(0.232, -0.40), (0.241, -0.10), (0.243, 0.20), (0.249, 0.36), (0.2590, 0.430), (0.2605, 0.468), (0.2550, 0.480), (0.2480, 0.462), (0.2410, 0.36), (0.232, 0.10), (0.228, -0.38)]
    out = [lathe('rim', [(r * k, w * x) for r, x in prof], STEEL if not coupe else CHROME, 72)]
    N, split = {'coupe': (5, 0), 'sedan': (5, 1), 'hatch': (8, 0)}[kind]
    for i in range(N):
        for t0 in ((1, -1) if split else (0,)):
            rows = []
            for j in range(14):
                t = j / 13
                r = 0.046 + (r1 * 0.965 - 0.046) * t
                off = t0 * (0.010 + 0.022 * t)
                wd = {'coupe': 0.030 + 0.020 * abs(t - 0.4) ** 1.2, 'sedan': 0.0105, 'hatch': 0.012 + 0.010 * t}[kind]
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


def pressed(w):
    """A wheel of white steel, for where there is no road."""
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


def pierced(o, tools):
    """Something turned, closed first, with holes through it."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.0011)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
    bm.to_mesh(o.data)
    bm.free()
    normals_out(o)
    carve(o, tools)
    auto_smooth(o, 35)
    return o


def stand(one, axles, wide, R):
    for y in axles:
        for s in (1, -1):
            w = one.copy()
            w.data = one.data
            bpy.context.scene.collection.objects.link(w)
            w.name = f"wheel-{'f' if y > 0 else 'r'}{'r' if s > 0 else 'l'}"
            w.location = (s * wide, y, R)
            w.rotation_euler = (0, 0, 0 if s > 0 else math.pi)
            wheels.append(w)
    bpy.data.objects.remove(one)


def seat(x, y, z, wide=0.50, high=0.62, head=True, material=CLOTH):
    """Where one sits: `z` is the top of the cushion."""
    I('cushion', (wide, 0.50, 0.15), (x, y, z - 0.075), material, 0.055, seg=4)
    for t in (1, -1):
        I('wing', (wide * 0.17, 0.48, 0.17), (x + t * wide * 0.42, y, z - 0.062), material, 0.038, seg=4)
        I('wing', (wide * 0.17, 0.13, high * 0.86), (x + t * wide * 0.42, y - 0.262, z + high * 0.43), material, 0.045, rot=(0.20, 0, 0), seg=4)
    I('back', (wide * 0.92, 0.13, high), (x, y - 0.285, z + high * 0.47), material, 0.055, rot=(0.20, 0, 0), seg=4)
    if head:
        I('head', (wide * 0.54, 0.10, 0.17), (x, y - 0.375, z + high * 1.08), material, 0.045, rot=(0.12, 0, 0), seg=4)


def driver(x, y, z, hold):
    """Somebody with a helmet, whose hands are on the wheel at `hold`."""
    hold = V(hold)
    tilt = Matrix.Rotation(math.radians(64), 4, 'X')
    ins.append(tube('steer', [hold + tilt @ V((0.185 * math.cos(a), 0.185 * math.sin(a), 0)) for a in (2 * math.pi * i / 32 for i in range(32))], 0.0145, SEAL, 8, True))
    for a in (math.pi * 1.5, 0.12, math.pi - 0.12):
        ins.append(tube('spoke', [hold - tilt @ V((0, 0, 0.02)), hold + tilt @ V((0.18 * math.cos(a), 0.18 * math.sin(a), 0))], 0.013, INSIDE, 6))
    I('horn', (0.13, 0.05, 0.11), hold, INSIDE, 0.02, rot=(math.radians(-26), 0, 0))
    ins.append(tube('column', [hold, hold + V((0, 0.34, -0.16))], 0.035, INSIDE, 10))
    ins.append(lathe('helmet', [(0.0005, 0.152), (0.055, 0.146), (0.105, 0.112), (0.135, 0.055), (0.142, -0.01), (0.134, -0.075), (0.112, -0.125), (0.095, -0.135)], AMBER, 32, 'Z', (x, y - 0.12, z + 0.70)))
    ins[-1].scale = (0.94, 1.08, 1.0)
    ins.append(grid('visor', [[(x + 0.1385 * k * math.sin(a), y - 0.12 + 0.1555 * k * math.cos(a), z + 0.70 + h) for a in np.linspace(-1.15, 1.15, 15)] for h, k in ((-0.040, 1.0), (0.0, 1.03), (0.045, 1.0))], GLASS))
    I('chest', (0.40, 0.25, 0.52), (x, y - 0.15, z + 0.28), SUIT, 0.10, rot=(0.14, 0, 0), seg=5)
    for t in (1, -1):
        hand = hold + tilt @ V((t * 0.178, 0.03, 0))
        arm = smooth_path([(x + t * 0.19, y - 0.16, z + 0.46), (x + t * 0.25, (y + hand.y) / 2 - 0.04, z + 0.24), tuple(hand)], 6)
        ins.append(tube('arm', arm, list(np.linspace(0.060, 0.040, len(arm))), SUIT, 10))
        I('glove', (0.075, 0.085, 0.07), hand, SEAL, 0.028, seg=4)
        ins.append(tube('leg', smooth_path([(x + t * 0.10, y - 0.05, z + 0.08), (x + t * 0.13, y + 0.38, z + 0.13), (x + t * 0.12, y + 0.62, z - 0.26)], 6), 0.078, SUIT, 10))


def written(text, at, size, turn, material=SEAL):
    c = bpy.data.curves.new('text', 'FONT')
    c.body, c.size, c.align_x, c.align_y, c.resolution_u = text, size, 'CENTER', 'CENTER', 3
    o = bpy.data.objects.new('text', c)
    bpy.context.scene.collection.objects.link(o)
    dg = bpy.context.evaluated_depsgraph_get()
    m = bpy.data.objects.new('written', bpy.data.meshes.new_from_object(o.evaluated_get(dg)))
    bpy.context.scene.collection.objects.link(m)
    bpy.data.objects.remove(o)
    m.data.materials.clear()
    m.data.materials.append(material)
    m.data.transform(Matrix.LocRotScale(V(at), Matrix.Rotation(turn[2], 3, 'Z') @ Matrix.Rotation(turn[0], 3, 'X'), None))
    return m


def drawn(objs, front, top, px, deck):
    """Lays the paint on its picture: the right side, the left side, and what is seen from above (livery.py draws in the same places)."""
    for o in objs:
        if o.type != 'MESH' or PAINT not in list(o.data.materials):
            continue
        me = o.data
        uv = (me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')).data
        M = o.matrix_world
        R_ = M.to_3x3()
        for p in me.polygons:
            n = R_ @ p.normal
            over = abs(n.z) > 0.66 and (M @ p.center).z > deck
            face = abs(n.y) > 0.72 and not over
            for i in p.loop_indices:
                x, y, z = M @ me.vertices[me.loops[i].vertex_index].co
                if over:
                    u, v = 100 + (front - y) * px, 1640 - x * px
                elif face:  # the nose and the tail are cut out of the sides, near their ends
                    u, v = 100 + (front - (front - 0.2 if n.y > 0 else front - 0.2 - (2 * front - 0.4))) * px, 616 + (top - z) * px
                elif n.x > 0:
                    u, v = 100 + (y + front) * px, (top - z) * px
                else:
                    u, v = 100 + (front - y) * px, 616 + (top - z) * px
                uv[i].uv = (u / 2048, 1 - v / 2048)


def finish(name, solid, front, top, px, views, deck=0.98, thin=0.35, far=0.12, apart=(), pivot=0.0):
    """Pictures to look at, and the car for the game: one thing for each stuff, wheels apart, and in every point how much of the sky gets to it."""
    # Where these cars drive one sits on the left.
    for o in ins:
        o.data = o.data.copy() if o.data.users > 1 else o.data
        o.data.transform(Matrix.Diagonal((-1, 1, 1, 1)) @ o.matrix_basis)
        o.data.flip_normals()
        o.matrix_basis = Matrix()
    bpy.context.view_layer.update()
    livery = ARG.get('--livery')
    if livery and os.path.exists(livery):
        nt = PAINT.node_tree
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(livery)
        nt.links.new(t.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
    drawn(list(bpy.data.objects), front, top, px, deck)
    if '--look' in ARG:
        for which, (eye, at, fov) in views.items():
            if which in ARG.get('--views', 'fbs'):
                look(f"{ARG['--look']}/{name}-{which}.png", eye, at, samples=int(ARG.get('--samples', 32)), fov=fov, hdri=ARG.get('--hdri'), turn=float(ARG.get('--turn', 0)), sky=1.0)
    print(name, 'triangles', sum(tris(o) for o in bpy.data.objects if o.type == 'MESH'))
    if '--out' not in ARG:
        return
    scene = bpy.context.scene
    spin = {w.name for w in wheels}
    for o in list(bpy.data.objects):
        if o.type != 'MESH' or o.name in spin:
            continue
        if o.name.startswith('ground'):
            bpy.data.objects.remove(o)
            continue
        o.data = o.data.copy() if o.data.users > 1 else o.data
        o.data.transform(o.matrix_world)
        o.matrix_world = Matrix()
    for o in solid if thin < 1 else ():
        modify(o, 'DECIMATE', ratio=thin)
        bake_mods(o)
    # What turns with the handlebar goes by itself, and is written as seen from where it turns.
    turns = join(list(apart), 'fork') if apart else None
    whole = join([o for o in bpy.data.objects if o.type == 'MESH' and o.name not in spin and o is not turns], name)
    own = [o for o in (whole, turns, wheels[0]) if o]
    ground = obj('ground', [(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [(0, 1, 2, 3)], SEAL)
    if not scene.world:
        scene.world = bpy.data.worlds.new('w')
    scene.world.light_settings.distance = 1.3
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 48
    scene.render.bake.target = 'VERTEX_COLORS'
    for w in wheels[1:]:
        w.data = w.data.copy()
    for o in own:
        a = o.data.color_attributes.new('Color', 'BYTE_COLOR', 'POINT')
        o.data.color_attributes.active_color = a
        for x in bpy.context.selected_objects:
            x.select_set(False)
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type='AO')
    bpy.data.objects.remove(ground)
    keep = wheels[0]
    keep.location = (0, 0, 0)
    for w in wheels[1:]:
        bpy.data.objects.remove(w)
    keep.name, whole.name = 'wheel', 'car'
    if turns:
        turns.data.transform(Matrix.Translation((0, -pivot, 0)))
    for o, ratio in ((whole, far), (keep, 0.2)):
        q = o.copy()
        q.data = o.data.copy()
        q.name = 'far' if o is whole else 'wheel-far'
        scene.collection.objects.link(q)
        modify(q, 'DECIMATE', ratio=ratio)
        bake_mods(q)
    for i in PAINT.node_tree.nodes['Principled BSDF'].inputs['Base Color'].links:
        PAINT.node_tree.links.remove(i)
    print('out', {o.name: tris(o) for o in bpy.data.objects if o.type == 'MESH'})
    bpy.ops.export_scene.gltf(filepath=ARG['--out'], export_format='GLB', export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_apply=True, export_animations=False, export_texcoords=True)
