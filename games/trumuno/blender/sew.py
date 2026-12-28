"""The kit: cut out of the body, a size too large, and dropped on it. The folds are what the cloth does by itself."""
import bpy
import numpy as np
from body import B


def cut(b, inside):
    """The faces of the body whose points are all inside, as a mesh of its own, with where each corner is on the picture."""
    k = np.all(inside[b.f], axis=1)
    f, ft = b.f[k], b.ft[k]
    keep, at = np.unique(f, return_inverse=True)
    return keep, at.reshape(f.shape), ft


def link(f, n):
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 3]], f[:, [3, 0]]])
    e = e[e[:, 0] != e[:, 1]]
    return np.unique(np.sort(e, 1), axis=0), e


def border(f):
    """The points on an open edge."""
    _, e = link(f, 0)
    s, c = np.unique(np.sort(e, 1), axis=0, return_counts=True)
    return np.unique(s[c == 1])


def soften(v, f, times, much=0.5, still=None):
    """Loses what is under the cloth and keeps how large it is."""
    e, _ = link(f, len(v))
    deg = np.bincount(e.ravel(), minlength=len(v))[:, None]
    for i in range(times):
        for k in (much, -much * 1.04):
            s = np.zeros_like(v)
            np.add.at(s, e[:, 0], v[e[:, 1]])
            np.add.at(s, e[:, 1], v[e[:, 0]])
            d = s / np.maximum(deg, 1) - v
            if still is not None:
                d[still] = 0
            v = v + d * k
    return v


def normals(v, f):
    t = np.concatenate([f[:, :3], f[:, [0, 2, 3]]])
    c = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    n = np.zeros_like(v)
    for i in range(3):
        np.add.at(n, t[:, i], c)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def mesh(name, v, f, ft=None, vt=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).tolist(), [], [[int(i) for i in dict.fromkeys(q.tolist())] for q in f])
    if ft is not None:
        uv = me.uv_layers.new(name='uv')
        c = [vt[q[list(p.tolist()).index(i)]] for p, q in zip(f, ft) for i in dict.fromkeys(p.tolist())]
        uv.data.foreach_set('uv', np.array(c, np.float32).ravel())
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def out(o):
    """A finished object as numbers: points with y up, and triangles with the place of each corner on the picture."""
    d = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    d.calc_loop_triangles()
    v = np.empty(len(d.vertices) * 3)
    d.vertices.foreach_get('co', v)
    v = v.reshape(-1, 3)
    t = np.empty(len(d.loop_triangles) * 3, int)
    d.loop_triangles.foreach_get('vertices', t)
    l = np.empty(len(d.loop_triangles) * 3, int)
    d.loop_triangles.foreach_get('loops', l)
    uv = np.empty(len(d.loops) * 2)
    d.uv_layers[0].data.foreach_get('uv', uv)
    return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1), t.reshape(-1, 3), uv.reshape(-1, 2)[l].reshape(-1, 3, 2)


def drop(b, v, f, ft, pins, frames=45, fine=2, stiff=12, grow=0.06, bend=0.9, heavy=0.16, over=None):
    """Lets the cloth fall on the body. `grow`: how much larger than what it was cut from."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.frame_end = frames
    under = [mesh('skin', b.v + b.n * 0.001, b.f)]
    if over:
        # What is worn already.
        under.append(mesh('worn', *over))
    for skin in under:
        skin.modifiers.new('c', 'COLLISION')
        skin.collision.thickness_outer = 0.004
        skin.collision.cloth_friction = 6
    o = mesh('cloth', v, f, ft, b.vt)
    g = o.vertex_groups.new(name='pin')
    for i, w in pins.items():
        g.add([int(i)], float(w), 'REPLACE')
    m = o.modifiers.new('s', 'SUBSURF')
    m.levels = m.render_levels = fine
    m = o.modifiers.new('cloth', 'CLOTH')
    c = m.settings
    c.quality = 7
    c.mass = heavy
    c.tension_stiffness = c.compression_stiffness = stiff
    c.shear_stiffness = stiff * 0.5
    c.bending_stiffness = bend
    c.air_damping = 2
    c.shrink_min = -grow
    if pins:
        c.vertex_group_mass = 'pin'
        c.pin_stiffness = 1
    k = m.collision_settings
    k.distance_min = 0.004
    k.collision_quality = 3
    k.use_self_collision = False
    m.point_cache.frame_start, m.point_cache.frame_end = 1, frames
    for i in range(1, frames + 1):
        s.frame_set(i)
    return out(o)
