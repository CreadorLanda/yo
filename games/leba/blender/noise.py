"""Noise that repeats, for textures, and noise that does not, for land. All of it from numpy."""
import numpy as np


def tile(n, freq, seed, m=None):
    """Smooth noise of n by n that repeats, with `freq` bumps across."""
    m = m or n
    r = np.random.default_rng(seed)
    fy = freq if n == m else max(1, round(freq * n / m))
    a = r.uniform(0, 2 * np.pi, (fy, freq))
    gx, gy = np.cos(a), np.sin(a)
    y, x = np.mgrid[0:n, 0:m]
    u, v = x / m * freq, y / n * fy
    i, j = u.astype(int), v.astype(int)
    f, g = u - i, v - j
    s, t = f * f * f * (f * (f * 6 - 15) + 10), g * g * g * (g * (g * 6 - 15) + 10)

    def dot(di, dj):
        a, b = (j + dj) % fy, (i + di) % freq
        return gx[a, b] * (f - di) + gy[a, b] * (g - dj)

    top = dot(0, 0) * (1 - s) + dot(1, 0) * s
    low = dot(0, 1) * (1 - s) + dot(1, 1) * s
    return (top * (1 - t) + low * t) * 1.5


def fbm(n, freq, seed, octaves=6, gain=0.5, ridged=False, m=None):
    out, amp, all_ = 0, 1.0, 0
    for k in range(octaves):
        if freq * 2**k > (m or n) / 2:
            break
        a = tile(n, freq * 2**k, seed + k * 17, m)
        out = out + (1 - np.abs(a) * 2 if ridged else a) * amp
        all_ += amp
        amp *= gain
    return out / all_


def cells(n, count, seed, k=2):
    """Distances to the nearest of points thrown on a tile, and which is the nearest."""
    from scipy.spatial import cKDTree

    r = np.random.default_rng(seed)
    p = r.uniform(0, n, (count, 2))
    all_ = np.concatenate([p + np.array([i, j]) * n for i in (-1, 0, 1) for j in (-1, 0, 1)])
    y, x = np.mgrid[0:n, 0:n]
    d, i = cKDTree(all_).query(np.stack([x.ravel(), y.ravel()], 1), k=k)
    return d.reshape(n, n, k), i.reshape(n, n, k) % count


def perlin(x, y, seed):
    """The same on any points, without end."""
    r = np.random.default_rng(seed)
    a = r.uniform(0, 2 * np.pi, (256, 256))
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    f, g = x - i, y - j
    s, t = f * f * f * (f * (f * 6 - 15) + 10), g * g * g * (g * (g * 6 - 15) + 10)

    def dot(di, dj):
        q = a[(j + dj) % 256, (i + di) % 256]
        return np.cos(q) * (f - di) + np.sin(q) * (g - dj)

    return ((dot(0, 0) * (1 - s) + dot(1, 0) * s) * (1 - t) + (dot(0, 1) * (1 - s) + dot(1, 1) * s) * t) * 1.5


def land(x, y, size, seed, octaves=5, gain=0.5, ridged=False):
    out, amp, all_ = 0, 1.0, 0
    for k in range(octaves):
        a = perlin(x / size * 2**k + 13.7 * k, y / size * 2**k - 7.1 * k, seed + k)
        out = out + (1 - np.abs(a) * 2 if ridged else a) * amp
        all_ += amp
        amp *= gain
    return out / all_


def normals(h, strength):
    """A map of slopes from heights that repeat. Green goes up, as three.js wants it."""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.stack([-dx, dy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 0.5 + 0.5


def norm(a):
    return (a - a.min()) / (a.max() - a.min())
