"""Hair of yarn. A rope is a few threads that go round each other."""
import numpy as np
from cloth import TAU, smooth


def frames(p):
    t = np.gradient(p, axis=0)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
    n = np.zeros_like(p)
    a = np.array([0, 0, 1.0]) if abs(t[0][2]) < 0.9 else np.array([1.0, 0, 0])
    n[0] = np.cross(t[0], a)
    n[0] /= np.linalg.norm(n[0])
    for i in range(1, len(p)):
        v = n[i - 1] - t[i] * np.dot(n[i - 1], t[i])
        n[i] = v / np.linalg.norm(v)
    return t, n, np.cross(t, n)


def path(points, many):
    from scipy.interpolate import CubicSpline
    p = np.array(points, float)
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    s = np.linspace(0, d[-1], many)
    return CubicSpline(d, p)(s) if len(p) > 2 else np.stack([np.interp(s, d, p[:, k]) for k in range(3)], 1)


def rope(points, r, twist=22.0, sides=10, threads=3, deep=0.28, step=0.012, taper=(1, 1), flat=1.0):
    """A thick thread: `twist` turns in a metre. Answers with points, faces and (u, v)."""
    p = np.array(points, float)
    long = np.sum(np.linalg.norm(np.diff(p, axis=0), axis=1))
    n = max(4, int(long / step))
    p = path(p, n)
    t, a, b = frames(p)
    s = np.linspace(0, long, n)
    w = np.interp(s / long, np.linspace(0, 1, len(taper)), taper)
    ends = np.sqrt(np.clip(1 - np.clip(1 - s / r, 0, 1) ** 2, 0.02, 1)) * np.sqrt(np.clip(1 - np.clip(1 - (long - s) / r, 0, 1) ** 2, 0.02, 1))
    u = np.linspace(0, 1, sides, endpoint=False)
    th = TAU * u[None, :]
    R = r * (w * ends)[:, None] * (1 - deep * (1 - np.abs(np.cos((th - s[:, None] * twist * TAU) * threads / 2))) )
    v = p[:, None] + (a[:, None] * np.cos(th)[..., None] + b[:, None] * np.sin(th)[..., None] * flat) * R[..., None]
    f = [(i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j) for i in range(n - 1) for j in range(sides)]
    f += [tuple(range(sides))[::-1], tuple((n - 1) * sides + j for j in range(sides))]
    uv = np.stack(np.broadcast_arrays(u[None, :] * 1.0, s[:, None] / 0.1), -1)
    return v.reshape(-1, 3), f, uv.reshape(-1, 2)


def spread(n, seed=1):
    """Points all over a ball, as even as in a sunflower."""
    i = np.arange(n) + 0.5
    y = 1 - 2 * i / n
    a = np.pi * (1 + 5 ** 0.5) * i + seed
    return np.stack([np.cos(a) * np.sqrt(1 - y * y), y, np.sin(a) * np.sqrt(1 - y * y)], 1)
