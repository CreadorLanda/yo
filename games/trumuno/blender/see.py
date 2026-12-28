"""Pictures of shapes, to look at while they are made. Only for whoever makes them."""
import bpy
import numpy as np


def scene(w, h, samples=24):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples = samples
    s.cycles.use_denoising = False
    s.render.resolution_x, s.render.resolution_y = w, h
    s.view_settings.view_transform = 'Standard'
    s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True
    s.world.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.6, 0.75, 1)
    s.world.node_tree.nodes['Background'].inputs[1].default_value = 0.7
    for at, power, size in (((3, -4, 5), 420, 1.5), ((-4, 3, 4), 260, 2)):
        l = bpy.data.lights.new('l', 'AREA')
        l.energy, l.size = power, size
        o = bpy.data.objects.new('l', l)
        o.location = at
        o.rotation_euler = (-(np.array([*at]) - [0, 0, 0.9])).tolist() and _to(at, (0, 0, 0.9))
        s.collection.objects.link(o)
    return s


def _to(a, b):
    from mathutils import Vector
    return (Vector(b) - Vector(a)).to_track_quat('-Z', 'Y').to_euler()


def put(v, f, colour=(0.2, 0.1, 0.06), move=(0, 0, 0), name='m', smooth=True, rough=0.55, points=None):
    """`v` with y up and looking along +z. `points`: a colour for each."""
    v = np.asarray(v) + np.asarray(move)
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).tolist(), [], [[int(i) for i in dict.fromkeys(q.tolist())] for q in np.asarray(f)])
    if smooth:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*colour, 1)
    b.inputs['Roughness'].default_value = rough
    if points is not None:
        a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', np.concatenate([points, np.ones((len(points), 1))], 1).ravel())
        n = m.node_tree.nodes.new('ShaderNodeVertexColor')
        n.layer_name = 'c'
        m.node_tree.links.new(n.outputs[0], b.inputs['Base Color'])
    me.materials.append(m)
    return o


def shoot(path, at, look, wide):
    """`at` and `look` with y up. `wide`: how many metres across."""
    s = bpy.context.scene
    z = lambda p: (p[0], -p[2], p[1])
    c = bpy.data.cameras.new('c')
    c.type, c.ortho_scale = 'ORTHO', wide
    o = bpy.data.objects.new('c', c)
    o.location = z(at)
    o.rotation_euler = _to(z(at), z(look))
    s.collection.objects.link(o)
    s.camera = o
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
