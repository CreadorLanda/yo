"""What the scripts that model things for Leba share: solids out of numbers, materials, and pictures to look at."""
import math
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

V = Vector


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, color, rough=0.5, metal=0.0, coat=0.0, emit=None, trans=0.0, alpha=1.0, coat_rough=0.03):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = coat_rough
    b.inputs['Transmission Weight'].default_value = trans
    b.inputs['Alpha'].default_value = alpha
    if emit:
        b.inputs['Emission Color'].default_value = (*emit[0], 1)
        b.inputs['Emission Strength'].default_value = emit[1]
    return m


def obj(name, verts, faces, material=None, smooth=True, parent=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    me.validate()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if material:
        me.materials.append(material)
    if smooth:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if parent:
        o.parent = parent
    return o


def grid(name, pts, material=None, close_u=False, close_v=False, flip=False, **k):
    """A sheet out of rows of points: pts[i][j]."""
    n, m = len(pts), len(pts[0])
    verts = [p for row in pts for p in row]
    faces = []
    for i in range(n if close_u else n - 1):
        for j in range(m if close_v else m - 1):
            a, b, c, d = i * m + j, i * m + (j + 1) % m, ((i + 1) % n) * m + (j + 1) % m, ((i + 1) % n) * m + j
            faces.append((d, c, b, a) if flip else (a, b, c, d))
    return obj(name, verts, faces, material, **k)


def rounded(points, radii, n=6, closed=False):
    """A line of straight pieces with its corners rounded; always the same number of points for the same number of corners."""
    P = [np.array(p, float) for p in points]
    out = []
    N = len(P)
    for i, p in enumerate(P):
        if not closed and i in (0, N - 1):
            out.append(p)
            continue
        a, b = P[i - 1], P[(i + 1) % N]
        r = radii[i] if hasattr(radii, '__len__') else radii
        u, w = a - p, b - p
        lu, lw = np.linalg.norm(u), np.linalg.norm(w)
        r = min(r, lu * 0.49, lw * 0.49)
        s, e = p + u / lu * r, p + w / lw * r
        for k in range(n + 1):
            t = k / n
            out.append((1 - t) ** 2 * s + 2 * t * (1 - t) * p + t * t * e)
    return out


def curve(xs, ys):
    """A smooth function through points (monotone cubic)."""
    xs, ys = np.array(xs, float), np.array(ys, float)
    if xs[0] > xs[-1]:
        xs, ys = xs[::-1], ys[::-1]
    d = np.diff(ys) / np.diff(xs)
    m = np.zeros(len(xs))
    m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(xs) - 1):
        m[i] = 0 if d[i - 1] * d[i] <= 0 else 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])

    def f(x):
        x = min(max(x, xs[0]), xs[-1])
        i = min(int(np.searchsorted(xs, x, 'right')) - 1, len(xs) - 2)
        h = xs[i + 1] - xs[i]
        t = (x - xs[i]) / h
        return float((2 * t**3 - 3 * t**2 + 1) * ys[i] + (t**3 - 2 * t**2 + t) * h * m[i] + (-2 * t**3 + 3 * t**2) * ys[i + 1] + (t**3 - t**2) * h * m[i + 1])

    return f


def box(name, size, at, material, bevel=0.01, rot=(0, 0, 0), seg=3, parent=None, taper=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        if taper and v.co.z > 0:
            v.co.x *= taper[0]
            v.co.y *= taper[1]
        v.co = V((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(size) * 0.45), segments=seg, profile=0.5, affect='EDGES')
    return from_bm(name, bm, at, material, rot, parent)


def from_bm(name, bm, at, material, rot=(0, 0, 0), parent=None):
    me = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(material)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o.location = at
    o.rotation_euler = rot
    if parent:
        o.parent = parent
    return o


def lathe(name, profile, material, seg=48, axis='X', at=(0, 0, 0), parent=None, closed=False):
    """A profile of (radius, along) turned round an axis."""
    pts = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        row = []
        for r, x in profile:
            c, s = r * math.cos(a), r * math.sin(a)
            row.append({'X': (x, c, s), 'Y': (c, x, s), 'Z': (c, s, x)}[axis])
        pts.append(row)
    o = grid(name, pts, material, close_u=True, close_v=closed)
    normals_out(o)
    o.location = at
    if parent:
        o.parent = parent
    return o


def tube(name, path, r, material, seg=10, closed=False, parent=None):
    """A pipe along points; `r` may change along it."""
    P = [V(p) for p in path]
    n = len(P)
    rows = []
    up = None
    for i, p in enumerate(P):
        t = (P[(i + 1) % n] - P[i - 1]) if closed else (P[min(i + 1, n - 1)] - P[max(i - 1, 0)])
        t.normalize()
        if up is None:
            up = V((0, 0, 1)) if abs(t.z) < 0.9 else V((1, 0, 0))
        side = t.cross(up).normalized()
        up = side.cross(t).normalized()
        rr = r[i] if hasattr(r, '__len__') else r
        rows.append([p + (side * math.cos(a) + up * math.sin(a)) * rr for a in (2 * math.pi * k / seg for k in range(seg))])
    o = grid(name, rows, material, close_u=closed, close_v=True)
    if not closed:
        me = o.data
        bm = bmesh.new()
        bm.from_mesh(me)
        bm.verts.ensure_lookup_table()
        bm.faces.new([bm.verts[k] for k in range(seg)])
        bm.faces.new([bm.verts[(n - 1) * seg + k] for k in range(seg)][::-1])
        bm.to_mesh(me)
        bm.free()
    normals_out(o)
    if parent:
        o.parent = parent
    return o


def smooth_path(pts, n=8, closed=False):
    """Catmull-Rom through points."""
    P = [np.array(p, float) for p in pts]
    N = len(P)
    out = []
    for i in range(N if closed else N - 1):
        g = (lambda k: P[k % N]) if closed else (lambda k: P[min(max(k, 0), N - 1)])
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for k in range(n):
            t = k / n
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3))
    if not closed:
        out.append(P[-1])
    return [tuple(p) for p in out]


def prism(name, outline, depth, material, axis='X', at=0.0):
    """An outline with thickness, for cutting with or for plates."""
    n = len(outline)
    put = {'X': lambda a, b, d: (d, a, b), 'Y': lambda a, b, d: (a, d, b), 'Z': lambda a, b, d: (a, b, d)}[axis]
    verts = [put(a, b, at - depth / 2) for a, b in outline] + [put(a, b, at + depth / 2) for a, b in outline]
    faces = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = obj(name, verts, faces, material, smooth=False)
    normals_out(o)
    return o


def normals_out(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if all(e.is_manifold for e in bm.edges) and bm.calc_volume(signed=True) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    bm.to_mesh(o.data)
    bm.free()


def modify(o, kind, **k):
    m = o.modifiers.new(kind.lower(), kind)
    for key, v in k.items():
        setattr(m, key, v)
    return m


def bake_mods(o):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
    o.modifiers.clear()
    o.data = me
    return o


def cut(o, tools, keep=False, solver='EXACT'):
    for t in tools:
        modify(o, 'BOOLEAN', operation='DIFFERENCE', object=t, solver=solver)
    bake_mods(o)
    if not keep:
        for t in tools:
            bpy.data.objects.remove(t)
    return o


def mirror(o):
    modify(o, 'MIRROR', use_axis=(True, False, False), use_clip=False, merge_threshold=0.0009)
    return bake_mods(o)


def mirrored(o):
    """Another one on the other side."""
    p = o.copy()
    p.data = o.data.copy()
    bpy.context.scene.collection.objects.link(p)
    p.data.transform(Matrix.Diagonal((-1, 1, 1, 1)) @ o.matrix_basis)
    p.matrix_basis = Matrix()
    p.data.flip_normals()
    return p


def auto_smooth(o, angle=35):
    bpy.context.view_layer.objects.active = o
    for s in bpy.context.selected_objects:
        s.select_set(False)
    o.select_set(True)
    bpy.ops.object.shade_auto_smooth(angle=math.radians(angle))
    bake_mods(o)


def join(objs, name):
    for s in bpy.context.selected_objects:
        s.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    objs[0].name = name
    return objs[0]


def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def look(path, eye, at, size=(1280, 760), samples=48, fov=30, sun=(4.0, (0.9, 0.0, 0.9)), sky=0.6, ground=True, hdri=None, turn=0.0):
    """A picture to judge by."""
    sc = bpy.context.scene
    if hdri and not sc.world:
        w = sc.world = bpy.data.worlds.new('w')
        w.use_nodes = True
        nt = w.node_tree
        e = nt.nodes.new('ShaderNodeTexEnvironment')
        e.image = bpy.data.images.load(hdri)
        mp, tc = nt.nodes.new('ShaderNodeMapping'), nt.nodes.new('ShaderNodeTexCoord')
        mp.inputs['Rotation'].default_value = (0, 0, turn)
        nt.links.new(tc.outputs['Generated'], mp.inputs['Vector'])
        nt.links.new(mp.outputs['Vector'], e.inputs['Vector'])
        nt.links.new(e.outputs['Color'], nt.nodes['Background'].inputs['Color'])
        nt.nodes['Background'].inputs['Strength'].default_value = sky
        obj('ground', [(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [(0, 1, 2, 3)], mat('floor', (0.10, 0.095, 0.09), 0.7))
        c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
        sc.collection.objects.link(c)
        sc.camera = c
    if not sc.world:
        w = sc.world = bpy.data.worlds.new('w')
        w.use_nodes = True
        nt = w.node_tree
        bg = nt.nodes['Background']
        g = nt.nodes.new('ShaderNodeTexGradient')
        tc = nt.nodes.new('ShaderNodeTexCoord')
        mp = nt.nodes.new('ShaderNodeMapping')
        mp.inputs['Rotation'].default_value = (0, math.radians(90), 0)
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].color = (0.16, 0.13, 0.11, 1)
        ramp.color_ramp.elements[0].position = 0.47
        ramp.color_ramp.elements[1].color = (0.30, 0.45, 0.80, 1)
        e = ramp.color_ramp.elements.new(0.52)
        e.color = (1.0, 0.82, 0.62, 1)
        nt.links.new(tc.outputs['Generated'], mp.inputs['Vector'])
        nt.links.new(mp.outputs['Vector'], g.inputs['Vector'])
        nt.links.new(g.outputs['Color'], ramp.inputs['Fac'])
        nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
        bg.inputs['Strength'].default_value = sky
        l = bpy.data.lights.new('sun', 'SUN')
        l.energy, l.angle, l.color = sun[0], 0.03, (1, 0.86, 0.7)
        lo = bpy.data.objects.new('sun', l)
        lo.rotation_euler = sun[1]
        sc.collection.objects.link(lo)
        if ground:
            f = obj('ground', [(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [(0, 1, 2, 3)], mat('floor', (0.16, 0.145, 0.13), 0.85))
        c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
        sc.collection.objects.link(c)
        sc.camera = c
    c = sc.camera
    c.location = eye
    c.rotation_euler = (V(at) - V(eye)).to_track_quat('-Z', 'Y').to_euler()
    c.data.angle = math.radians(fov)
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = size
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def closed(o, dist=0.0012):
    """One skin without holes: points that fell together are one, and what is left open is filled."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    # what is in the middle belongs to both sides
    for v in bm.verts:
        if abs(v.co.x) < 0.0015:
            v.co.x = 0
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=dist)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=0.0004)
    flat = [f for f in bm.faces if all(abs(v.co.x) < 1e-6 for v in f.verts) or f.calc_area() < 1e-9]
    bmesh.ops.delete(bm, geom=flat, context='FACES')
    geom = bmesh.ops.mirror(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], axis='X', merge_dist=0.00005)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.0002)
    for go in range(9):
        bad = {v for e in bm.edges if not e.is_manifold for v in e.verts}
        if go and not bad:
            break
        if go > 1:  # whatever will not close is a knot of tiny pieces: tie it in one
            near = bad | {e.other_vert(v) for v in bad for e in v.link_edges}
            bmesh.ops.remove_doubles(bm, verts=list(near), dist=0.004 * go)
        bm.verts.index_update()
        seen, twice = set(), []
        for f in bm.faces:
            key = frozenset(v.index for v in f.verts)
            if key in seen:
                twice.append(f)
            seen.add(key)
        crowd = [e for e in bm.edges if len(e.link_faces) > 2]
        extra = set(twice) | {min(e.link_faces, key=lambda f: f.calc_area()) for e in crowd}
        if extra:
            bmesh.ops.delete(bm, geom=list(extra), context='FACES')
        bmesh.ops.delete(bm, geom=[e for e in bm.edges if not e.link_faces], context='EDGES')
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bm.calc_volume(signed=True) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    open_ = [e for e in bm.edges if not e.is_manifold]
    print(o.name, len(bm.faces), 'open', len(open_), [tuple(round(c, 3) for c in e.verts[0].co) for e in open_[:4]])
    bm.to_mesh(o.data)
    bm.free()


def tree_of(*objs):
    v, f = [], []
    for o in objs:
        n = len(v)
        v += [tuple(o.matrix_basis @ p.co) for p in o.data.vertices]
        f += [tuple(n + i for i in p.vertices) for p in o.data.polygons]
    return BVHTree.FromPolygons(v, f)


def onto(tree, axis, a, b, out=0.0):
    """Where the bodywork is, looked at along an axis: from the right (y, z), the front or the back (x, z), or above (x, y)."""
    o, d = {'right': (V((3, a, b)), V((-1, 0, 0))), 'front': (V((a, 4, b)), V((0, -1, 0))), 'back': (V((a, -4, b)), V((0, 1, 0))), 'above': (V((a, b, 3)), V((0, 0, -1)))}[axis]
    hit, n, _, _ = tree.ray_cast(o, d)
    if hit is None:  # just where two faces meet it may go through
        hit, n, _, _ = tree.ray_cast(o + V((0.0004, 0.0003, 0.0004)), d)
    if hit is None:
        return None
    if n.dot(d) > 0:
        n = -n
    return hit + n * out


def loose(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    n = sum(not e.is_manifold for e in bm.edges)
    bm.free()
    return n


def carve(o, tools):
    """One cut at a time. When one way of cutting goes wrong there is another."""
    for t in tools:
        name = t.name
        normals_out(t)
        was = o.data.copy()
        size = V(o.dimensions)
        for how in ('MANIFOLD', 'EXACT', 'FLOAT'):
            cut(o, [t], keep=True, solver=how)
            bpy.context.view_layer.update()
            if len(o.data.polygons) > len(was.polygons) * 0.6 and (V(o.dimensions) - size).length < 0.05:
                break
            o.data = was.copy()
        else:
            print('  not cut:', name)
        if how != 'MANIFOLD':
            print('  ', name, how, len(was.polygons), '->', len(o.data.polygons), 'open', loose(o))
        bpy.data.objects.remove(t)


def in_poly(pts, grow=1.0):
    q = np.array(pts, float)
    m = q.mean(0)
    q = m + (q - m) * grow

    def f(x, z):
        c = False
        for (x0, z0), (x1, z1) in zip(q, np.roll(q, -1, 0)):
            if (z0 > z) != (z1 > z) and x < (x1 - x0) * (z - z0) / (z1 - z0) + x0:
                c = not c
        return c

    return f


def dense(pts, closed=False, step=0.022):
    out = []
    pts = list(pts) + ([pts[0]] if closed else [])
    for p, q in zip(pts, pts[1:]):
        p, q = np.array(p), np.array(q)
        n = max(1, int(np.linalg.norm(q - p) / step))
        out += [p + (q - p) * i / n for i in range(n)]
    return out + [np.array(pts[-1])]
