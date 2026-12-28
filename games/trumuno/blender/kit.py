"""Cuts and drops the shirt and the shorts of each body, and keeps them in files: the cloth takes a while to fall."""
import sys
import numpy as np
from body import Body, B
import sew

where, who, what = sys.argv[1:4]
b = Body(who)
v, J = b.v, b.J
# Where the legs begin: the lowest points in the middle.
mid = (np.abs(v[:, 0]) < 0.004) & (b.weight('hips', 'thighL', 'thighR') > 0.5)
fork = v[np.intersect1d(np.unique(b.f), np.where(mid)[0]), 1].min()
if what == 'shirt':
    arms = np.maximum(np.where(b.weight('upperL', 'foreL', 'handL') > 0.5, b.along('upper', 'L'), 0), np.where(b.weight('upperR', 'foreR', 'handR') > 0.5, b.along('upper', 'R'), 0))
    # The collar lies lower in front.
    top = J['neck'][1] + 0.012 - 0.42 * np.clip(v[:, 2] - J['neck'][2] + 0.03, 0, 0.12)
    inside = (arms < 0.60) & (v[:, 1] > fork + 0.012) & ((v[:, 1] < top) | (np.abs(v[:, 0]) > 0.085))
    keep, f, ft = sew.cut(b, inside)
    p = sew.soften(v[keep], f, 40)
    n = sew.normals(p, f)
    y = p[:, 1]
    a = arms[keep]
    # Down from the waist it goes round both legs, and not round each.
    belt = J['hips'][1] + 0.03
    ring = np.abs(y - belt) < 0.02
    cz = (p[ring, 2].max() + p[ring, 2].min()) / 2
    rx, rz = np.abs(p[ring, 0]).max(), (p[ring, 2].max() - p[ring, 2].min()) / 2
    u = np.arctan2((p[:, 2] - cz) / rz, p[:, 0] / rx)
    k = np.clip((belt - y) / 0.05, 0, 1) * (a < 0.01)
    big = np.stack([rx * 1.0 * np.sign(np.cos(u)) * np.abs(np.cos(u)) ** 0.9, y, cz + rz * 1.06 * np.sign(np.sin(u)) * np.abs(np.sin(u)) ** 0.9], 1)
    p = p + (big - p) * k[:, None]
    # Cloth falls straight from the chest: it does not follow the waist.
    ry = J['chest'][1] - 0.02
    ring = (np.abs(y - ry) < 0.02) & (a < 0.01)
    wide, deep = np.abs(p[ring, 0]).max(), (p[ring, 2].max() - p[ring, 2].min()) / 2
    zc = (p[ring, 2].max() + p[ring, 2].min()) / 2
    t = np.clip((ry - y) / (ry - belt), 0, 1)
    mx, mz, mc = wide * 0.97 + (rx * 1.02 - wide * 0.97) * t, deep + (rz * 1.04 - deep) * t, zc + (cz - zc) * t
    e = np.sqrt((p[:, 0] / mx) ** 2 + ((p[:, 2] - mc) / mz) ** 2)
    k = np.where((a < 0.01) & (y < ry) & (y > belt - 0.02), np.clip(1 / np.maximum(e, 0.3), 1, 1.6) - 1, 0) * 0.85
    p = p + np.stack([p[:, 0] * k, 0 * k, (p[:, 2] - mc) * k], 1)
    n = sew.normals(p, f)
    low = np.clip((J['chest'][1] - y) / (J['chest'][1] - J['hips'][1]), 0, 1.4)
    p = p + n * (0.011 + 0.016 * low + 0.022 * np.clip(a / 0.6, 0, 1) ** 1.2)[:, None]
    e = sew.border(f)
    collar = [i for i in e if abs(p[i, 0]) < 0.11 and p[i, 1] > J['chest'][1]]
    z = np.load(f'{where}/shorts-{who}.npz')
    r = sew.drop(b, p, f, ft, {i: 1 for i in collar}, grow=0.055, bend=0.35, stiff=10, over=(z['v'], z['t']))
else:
    legs = np.maximum(np.where(v[:, 0] > 0, b.along('thigh', 'L'), 0), np.where(v[:, 0] < 0, b.along('thigh', 'R'), 0))
    arm = b.weight('foreL', 'foreR', 'handL', 'handR', 'upperL', 'upperR') > 0.1
    inside = (legs < 0.70) & (v[:, 1] < J['hips'][1] + 0.035) & ~arm
    keep, f, ft = sew.cut(b, inside)
    p = sew.soften(v[keep], f, 16)
    n = sew.normals(p, f)
    l = np.clip(legs[keep] / 0.7, 0, 1)
    p = p + n * (0.010 + 0.030 * l ** 0.9)[:, None]
    # Flat between the legs, as cloth is.
    waist = np.where(p[:, 1] > J['hips'][1] + 0.012)[0]
    r = sew.drop(b, p, f, ft, {i: 1 for i in waist}, grow=0.05, bend=0.6, stiff=12)
np.savez(f'{where}/{what}-{who}.npz', v=r[0], t=r[1], uv=r[2])
print(what, who, len(r[0]), len(r[1]))
