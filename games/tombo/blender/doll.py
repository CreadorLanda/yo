"""The kandengues: rag dolls of Tombo. Drawn for this game, after the dolls of cloth that are made at home.

    python doll.py OUT [--look 0..7]   renders one for the eye
"""
import sys
import numpy as np
from cloth import TAU, Piece, bound, hem, noise, patch, ring, seam, smooth, stitches, stuffed

# ---- the body

def body():
    """Everything that all of them have, by name. The right side is the left one in a mirror."""
    P = {}
    # The head: wide and a little flat, as cloth is when it is filled. A seam goes over the top, from ear to ear.
    P['head'] = Piece('head', [(0.775, 0, 0), (0.785, 0.10, 0.10), (0.83, 0.235, 0.215), (0.93, 0.335, 0.295), (1.06, 0.365, 0.318), (1.19, 0.335, 0.295), (1.30, 0.235, 0.215), (1.352, 0.10, 0.095), (1.362, 0, 0)],
                      'skin', (0, 0, 1024, 640), square=2.12, bone='head')
    P['head'].sew(seam(0.0, 0.010, 0.020, ends=(0.05, 1.01))).sew(seam(0.5, 0.010, 0.020, ends=(0.05, 1.01))).sew(stuffed(0.0035, 5, 3, 2)).sew(cheeks).sew(ring(0.0, 0.0, folds=18, fold=0.004, reach=0.06))
    P['ear'] = Piece('ear', [(-0.075, 0, 0), (-0.066, 0.038, 0.020), (-0.02, 0.066, 0.030), (0.03, 0.064, 0.030), (0.068, 0.036, 0.020), (0.076, 0, 0)], 'skin', (896, 640, 128, 128), bone='head')
    P['ear'].sew(lambda u, v, fine, me: -0.016 * np.exp(-(((u - 0.25 + 0.5) % 1 - 0.5) / 0.13) ** 2 - ((v - 0.5) / 0.22) ** 2))
    # The shirt is filled as the body is, and hangs a little over the shorts.
    P['shirt'] = Piece('shirt', [(0.385, 0.150, 0.130), (0.372, 0.205, 0.180), (0.392, 0.226, 0.200), (0.46, 0.232, 0.208), (0.56, 0.214, 0.192), (0.67, 0.180, 0.160), (0.745, 0.140, 0.126), (0.795, 0.095, 0.09), (0.815, 0.05, 0.05)],
                       'shirt', (0, 640, 768, 384), square=2.15, bone='spine', open_=(True, True))
    P['shirt'].sew(seam(0.0, 0.006, 0.014, ends=(0.12, 0.92))).sew(seam(0.5, 0.006, 0.014, ends=(0.12, 0.92))).sew(stuffed(0.005, 11, 4, 3)).sew(hem(0.19, 0.003, 0.022)).sew(ring(0.80, 0.0, folds=22, fold=0.004, reach=0.045, side=-1))
    # A pocket on the belly, for the hands.
    P['shirt'].sew(patch(0.25, 0.40, 0.19, 0.105, 0.007, 0.028))
    P['neck'] = Piece('neck', [(0.755, 0.118, 0.112), (0.768, 0.134, 0.127), (0.785, 0.134, 0.127), (0.80, 0.112, 0.106), (0.80, 0.07, 0.07)], 'trim', (768, 640, 128, 64), bone='chest', open_=(True, True))
    P['shorts'] = Piece('shorts', [(0.30, 0.02, 0.02), (0.292, 0.12, 0.11), (0.315, 0.186, 0.168), (0.37, 0.206, 0.184), (0.43, 0.205, 0.183), (0.45, 0.16, 0.14)], 'shorts', (0, 1024, 512, 192), square=2.2, bone='hips', open_=(True, True))
    P['shorts'].sew(stuffed(0.004, 3, 4, 2)).sew(seam(0.25, 0.007, 0.014))
    P['leg-cloth'] = Piece('leg-cloth', [(0.36, 0.05, 0.05), (0.345, 0.098, 0.104), (0.30, 0.112, 0.120), (0.235, 0.122, 0.130), (0.205, 0.126, 0.134), (0.200, 0.118, 0.126), (0.212, 0.104, 0.112), (0.262, 0.086, 0.090), (0.30, 0.072, 0.074)], 'shorts', (512, 1024, 320, 192), bone='leg', open_=(True, True))
    P['leg-cloth'].sew(stuffed(0.004, 21, 3, 2)).sew(seam(0.0, 0.004, 0.012, ends=(0.15, 0.62)))
    P['leg'] = Piece('leg', [(0.33, 0.055, 0.055), (0.28, 0.077, 0.077), (0.20, 0.080, 0.080), (0.13, 0.072, 0.072), (0.085, 0.060, 0.062)], 'skin', (512, 1216, 256, 128), bone='leg', open_=(True, True))
    P['leg'].sew(seam(0.75, 0.004, 0.010)).sew(stuffed(0.002, 8, 3, 2))
    P['sock'] = Piece('sock', [(0.172, 0.060, 0.060), (0.180, 0.082, 0.082), (0.172, 0.090, 0.090), (0.135, 0.089, 0.090), (0.10, 0.083, 0.088), (0.07, 0.076, 0.082)], 'trim', (768, 1216, 256, 96), bone='foot', open_=(True, True))
    P['sock'].sew(lambda u, v, fine, me: 0.0022 * np.abs(np.sin(np.pi * 30 * u)) * smooth(0.1, 0.2, v) if fine else 0 * u)
    # Shoes of felt, fat and round, with a sole that is sewn on.
    P['shoe'] = Piece('shoe', [(0.022, 0.02, 0.03, 0, 0.055), (0.024, 0.098, 0.150, 0, 0.055), (0.05, 0.116, 0.176, 0, 0.055), (0.085, 0.112, 0.168, 0, 0.050), (0.118, 0.094, 0.134, 0, 0.028), (0.140, 0.080, 0.100, 0, 0.006), (0.146, 0.062, 0.07, 0, 0.0)], 'shoe', (0, 1216, 512, 192), square=2.3, bone='foot', open_=(True, True))
    P['shoe'].sew(shoe).sew(stuffed(0.003, 31, 3, 2))
    P['sole'] = Piece('sole', [(0.0, 0.0, 0.0, 0, 0.055), (0.0, 0.10, 0.155, 0, 0.055), (0.010, 0.121, 0.184, 0, 0.055), (0.030, 0.124, 0.188, 0, 0.055), (0.044, 0.119, 0.181, 0, 0.055), (0.046, 0.09, 0.14, 0, 0.055)], 'sole', (512, 1344, 512, 64), square=2.35, bone='foot', open_=(False, True))
    # An arm goes out along x: a sleeve, the arm, and a mitten with a thumb.
    P['arm'] = Piece('arm', [(0.13, 0.050, 0.050), (0.20, 0.062, 0.062), (0.30, 0.064, 0.064), (0.40, 0.068, 0.066), (0.455, 0.060, 0.058), (0.50, 0.084, 0.066), (0.56, 0.098, 0.070), (0.615, 0.080, 0.060), (0.645, 0.036, 0.034), (0.650, 0, 0)], 'skin', (0, 1408, 512, 128), axis='x', bone='arm', open_=(True, False))
    P['arm'].sew(seam(0.5, 0.005, 0.011, ends=(0.0, 1.0))).sew(ring(0.555, 0.006, 0.012, folds=11, fold=0.0045, reach=0.028)).sew(stuffed(0.0025, 14, 3, 3))
    P['thumb'] = Piece('thumb', [(0.0, 0.030, 0.030), (0.03, 0.036, 0.034), (0.062, 0.032, 0.030), (0.082, 0.014, 0.014), (0.085, 0, 0)], 'skin', (512, 1408, 128, 64), bone='hand', open_=(True, False))
    P['sleeve'] = Piece('sleeve', [(0.09, 0.06, 0.06), (0.115, 0.088, 0.084), (0.16, 0.100, 0.096), (0.215, 0.106, 0.100), (0.248, 0.104, 0.098), (0.252, 0.094, 0.088), (0.240, 0.080, 0.077), (0.200, 0.066, 0.065)], 'shirt', (640, 1408, 384, 128), axis='x', bone='arm', open_=(True, True))
    P['sleeve'].sew(ring(0.19, 0.004, 0.010, folds=13, fold=0.0055, reach=0.05, side=1)).sew(stuffed(0.004, 17, 3, 2)).sew(seam(0.5, 0.004, 0.010))
    return {k: bound(v) for k, v in P.items()}


def cheeks(u, v, fine, me):
    """Fuller where the cheeks are, and in a little where the eyes are sewn on."""
    h = 0
    for s in (-1, 1):
        x = ((u - 0.25 + 0.5) % 1 - 0.5) * me.around(v)
        y = (v - 0.36) * me.long
        h = h + 0.014 * np.exp(-((x - s * 0.19) / 0.085) ** 2 - (y / 0.07) ** 2)
    return h


def shoe(u, v, fine, me):
    """Laces are drawn by their own; here is the edge of the toe and the seam behind."""
    a = ((u - 0.25 + 0.5) % 1 - 0.5) * TAU
    h = 0
    toe = np.cos(a) - 0.62 - 0.45 * (v - 0.4)
    h = h + 0.005 * smooth(-0.03, 0.03, toe) * smooth(0.95, 0.6, v)
    if fine:
        h = h - 0.0025 * np.exp(-(toe / 0.035) ** 2)
    return h - 0.004 * np.exp(-(((u - 0.75 + 0.5) % 1 - 0.5) / 0.02) ** 2)


ARM = np.array([0.0, 0.715, 0.0])
"""How each piece is placed: which way it is turned, and where. The arms hang out and a little forward."""


def turn(axis, deg):
    a = np.radians(deg)
    c, s = np.cos(a), np.sin(a)
    return {'x': np.array([[1, 0, 0], [0, c, -s], [0, s, c]]), 'y': np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]), 'z': np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[axis]


ARM_TURN = turn('z', -38)
HIP = 0.105
PLACE = {
    'ear': (turn('y', -14) @ turn('z', -8), np.array([0.392, 1.045, -0.005])),
    'leg-cloth': (np.eye(3), np.array([HIP, 0, 0])),
    'leg': (np.eye(3), np.array([HIP, 0, 0])),
    'sock': (np.eye(3), np.array([HIP + 0.004, 0, 0])),
    'shoe': (turn('y', 11), np.array([HIP + 0.008, 0, 0])),
    'sole': (turn('y', 11), np.array([HIP + 0.008, 0, 0])),
    'arm': (ARM_TURN, ARM),
    'sleeve': (ARM_TURN, ARM),
    'thumb': (ARM_TURN @ turn('x', 78) @ turn('z', -42), ARM + ARM_TURN @ np.array([0.485, 0.02, 0.045])),
}

# ---- the face and the hair, on the head

SKINS = ['#4a2c20', '#6b4128', '#8a5636', '#a86d45', '#5a3524', '#7a4a2e', '#94603a', '#b98055']


def on_head(head, x, y, out=0.0):
    """A place on the face: metres to the left of its middle and above it."""
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
    v = np.clip(0.5 + y / head.long * 1.0, 0.01, 0.99)
    u = 0.25 - x / head.around(np.full_like(v, 0.5))
    p, n = head.at(u, v)
    return p + n * out, n


def disc(head, cx, cy, rx, ry, dome, out=0.001, rings=7, sides=28, square=2.0, lean=0.0):
    """Something flat that is sewn on the face, higher in its middle."""
    th = np.linspace(0, TAU, sides, endpoint=False)
    k = np.linspace(0, 1, rings + 1)[1:]
    c, s = np.cos(th), np.sin(th)
    c, s = np.sign(c) * np.abs(c) ** (2 / square), np.sign(s) * np.abs(s) ** (2 / square)
    X, Y = np.outer(k, c) * rx, np.outer(k, s) * ry
    X, Y = X * np.cos(lean) - Y * np.sin(lean), X * np.sin(lean) + Y * np.cos(lean)
    h = dome * np.sqrt(np.clip(1 - k ** 2.4, 0, 1))
    p, _ = on_head(head, cx + X, cy + Y, 0)
    _, n = on_head(head, cx + X, cy + Y, 0)
    p = p + n * (out + h[:, None, None])
    m, mn = on_head(head, [cx], [cy], out + dome)
    v = np.concatenate([m, p.reshape(-1, 3)])
    f = [(0, 1 + j, 1 + (j + 1) % sides) for j in range(sides)]
    f += [(1 + i * sides + j, 1 + (i + 1) * sides + j, 1 + (i + 1) * sides + (j + 1) % sides, 1 + i * sides + (j + 1) % sides) for i in range(rings - 1) for j in range(sides)]
    return v, f


EYE = (0.118, 0.012)


def scalp(head, a, b, out=0.0):
    """`a`: degrees around, 0 at the front and 90 at the left. `b`: degrees up from the ears."""
    a, b = np.radians(np.broadcast_arrays(np.asarray(a, float), np.asarray(b, float)))
    v = 0.5 + np.sin(b) * 0.0 + (b / (np.pi / 2)) * 0.5
    p, n = head.at(0.25 - a / TAU, np.clip(v, 0.004, 0.996))
    return p + n * out, n
