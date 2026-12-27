"""Puts one doll together and renders it, for the eye. python see.py OUT LOOK [views]"""
import sys
import bpy
import numpy as np
from mathutils import Matrix
import doll
import hair
import pano
from cloth import TAU, stitches
from yarn import rope

out, look = sys.argv[1], int(sys.argv[2])
views = sys.argv[3].split(',') if len(sys.argv) > 3 else ['front']
bpy.ops.wm.read_factory_settings(use_empty=True)
B = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)


def srgb(h):
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    return tuple(np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)) + (1,)


def cloth_mat(name, color, weave=900, much=0.35, rough=0.9, sheen=0.5, coat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    b = t.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Sheen Weight'].default_value = sheen
    b.inputs['Sheen Roughness'].default_value = 0.5
    b.inputs['Coat Weight'].default_value = coat
    if weave:
        tc = t.nodes.new('ShaderNodeTexCoord')
        n = t.nodes.new('ShaderNodeTexVoronoi')
        n.inputs['Scale'].default_value = weave / 6
        bump = t.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = much
        bump.inputs['Distance'].default_value = 0.0035
        t.links.new(tc.outputs['Object'], n.inputs['Vector'])
        t.links.new(n.outputs['Distance'], bump.inputs['Height'])
        t.links.new(bump.outputs['Normal'], b.inputs['Normal'])
        r = t.nodes.new('ShaderNodeMix')
        r.data_type = 'RGBA'
        c = srgb(color)
        r.inputs[6].default_value = tuple(x * 1.12 for x in c[:3]) + (1,)
        r.inputs[7].default_value = tuple(x * 0.72 for x in c[:3]) + (1,)
        t.links.new(n.outputs['Distance'], r.inputs[0])
        t.links.new(r.outputs[2], b.inputs['Base Color'])
    return m


C = hair.LOOKS[look]
M = {k: cloth_mat(k, C[k]) for k in ('skin', 'shirt', 'shorts', 'trim', 'shoe', 'sole', 'hair')}
M['hair'] = cloth_mat('hair', C['hair'], 1500, 0.5)
M['eye'] = cloth_mat('eye', '#0b0708', 0, 0, 0.12, 0, 1.0)
M['shine'] = cloth_mat('shine', '#ffffff', 0, 0, 0.4, 0)
M['cheek'] = cloth_mat('cheek', C['cheek'], 900, 0.4)
M['thread'] = cloth_mat('thread', C['thread'], 0, 0, 0.7, 0.3)
M['mouth'] = cloth_mat('mouth', C['mouth'], 0, 0, 0.7, 0.3)
M['cap'] = cloth_mat('cap', C.get('cap', '#1f7a4d'))
M['bead'] = cloth_mat('bead', C.get('bead', '#ffb90f'), 0, 0, 0.25, 0, 0.6)


def printed(m, how):
    """The colour comes from a picture instead."""
    kind, *c = how
    file = f'{out}/pano-{look}-{m.name}.png'
    pano.PRINTS[kind](*c).save(file)
    t = m.node_tree
    i = t.nodes.new('ShaderNodeTexImage')
    i.image = bpy.data.images.load(file)
    mix = next(n for n in t.nodes if n.type == 'MIX')
    dim = t.nodes.new('ShaderNodeHueSaturation')
    dim.inputs['Value'].default_value = 0.72
    t.links.new(i.outputs[0], dim.inputs['Color'])
    t.links.new(i.outputs[0], mix.inputs[6])
    t.links.new(dim.outputs[0], mix.inputs[7])


for k, how in C.get('print', {}).items():
    if k not in M:
        M[k] = cloth_mat(k, how[1])
    printed(M[k], how)


def mesh(name, v, f, mat, smooth=True, uv=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(B(np.asarray(v)).tolist(), [], [tuple(int(i) for i in q) for q in f])
    me.materials.append(M[mat])
    if uv is not None:
        l = me.uv_layers.new()
        for q, a in zip(me.loops, l.data):
            a.uv = uv[q.vertex_index]
    me.validate()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    o.select_set(False)
    if smooth:
        me.shade_smooth()
    return o


P = doll.body()
if C['cut'] == 'cap':
    P['ear'].kind = 'skin'
for name, p in P.items():
    u, v = p.grid(120, 90)
    q, _ = p.at(u, v)
    h = p.heights(u, v, True) - p.heights(u, v, False)
    q = q + _ * h[..., None]
    nv, nu = u.shape
    f = [(i * nu + j, i * nu + j + 1, (i + 1) * nu + j + 1, (i + 1) * nu + j) for i in range(nv - 1) for j in range(nu - 1)]
    R, T = doll.PLACE.get(name, (np.eye(3), np.zeros(3)))
    q = q.reshape(-1, 3) @ R.T + T
    for s in ((1, -1) if name in doll.PLACE else (1,)):
        # As large everywhere, and whole times around.
        times = max(1, round(p.around(0.5) / hair.TILE))
        o = mesh(name, q * np.array([s, 1, 1]), f, p.kind, uv=np.stack([u.ravel() * times, v.ravel() * p.long / hair.TILE], -1))
        m = o.modifiers.new('w', 'WELD')
        m.merge_threshold = 1e-5

head = P['head']


def thread(lines, mat='thread', **k):
    for l in lines:
        v, f, _ = rope(l[:3], l[3], twist=0, sides=6, threads=1, deep=0, step=0.004)
        mesh('t', v, f, mat)


def rods(piece, path, place=None, **k):
    R, T = doll.PLACE.get(place, (np.eye(3), np.zeros(3)))
    for a, b, c, r in stitches(path, piece, **k):
        for s in ((1, -1) if place else (1,)):
            q = (np.array([a, b, c]) @ R.T + T) * np.array([s, 1, 1])
            thread([(q[0], q[1], q[2], r)])


line = np.linspace(0, 1, 80)
h = P['shirt']
rods(h, [(x, 0.245) for x in line], each=0.026, long=0.015)
rods(P['sleeve'], [(x, 0.70) for x in line], 'sleeve', each=0.024, long=0.013)
rods(P['leg-cloth'], [(x, 0.60) for x in line], 'leg-cloth', each=0.024, long=0.013)
rods(P['shoe'], [(0.25 + a, 0.4 + (np.cos(a * TAU) - 0.62) / 0.45) for a in np.linspace(-0.125, 0.125, 40) if 0.3 < 0.4 + (np.cos(a * TAU) - 0.62) / 0.45 < 0.9], 'shoe', each=0.017, long=0.011)
rods(P['shirt'], [(0.25 + x, y) for x, y in hair.square(0.19 / 1.36, 0.40, 0.095 / P['shirt'].long, 0.40)], each=0.019, long=0.012, thick=0.0032)
for s in (0.0, 0.5):
    rods(head, [(s, y) for y in line * 0.42 + 0.56], each=0.024, long=0.024, across=True, thick=0.0034)
for s in (1, -1):
    mesh('eye', *doll.disc(head, s * doll.EYE[0], doll.EYE[1], 0.046, 0.066, 0.016, 0.0), 'eye')
    mesh('shine', *doll.disc(head, s * doll.EYE[0] - 0.013, doll.EYE[1] + 0.026, 0.0135, 0.016, 0.003, 0.0135), 'shine')
    mesh('shine', *doll.disc(head, s * doll.EYE[0] + 0.015, doll.EYE[1] - 0.026, 0.007, 0.008, 0.002, 0.0125), 'shine')
    mesh('cheek', *doll.disc(head, s * 0.205, -0.075, 0.043, 0.034, 0.003, 0.0005), 'cheek')
    b, _ = doll.on_head(head, s * (doll.EYE[0] + np.array([-0.038, 0.0, 0.040])), doll.EYE[1] + np.array([0.094, 0.108, 0.092]), 0.004)
    v, f, _ = rope(b, 0.0085, twist=26)
    mesh('brow', v, f, 'hair')
x = np.linspace(-1, 1, 9)
b, _ = doll.on_head(head, x * 0.052, -0.098 + 0.026 * x ** 2, 0.002)
v, f, _ = rope(b, 0.0055, twist=40)
mesh('mouth', v, f, 'mouth')
mesh('nose', *doll.disc(head, 0, -0.050, 0.027, 0.019, 0.009, 0), 'skin')
for name, v, f, mat, *uv in hair.make(C['cut'], head):
    mesh(name, v, f, mat, uv=uv[0] if uv else None)

# ---- light and lens
s = bpy.context.scene
s.render.engine = 'CYCLES'
s.cycles.samples = 40
s.cycles.use_denoising = True
s.render.resolution_x, s.render.resolution_y = 560, 720
s.view_settings.view_transform = 'AgX'
s.view_settings.look = 'AgX - Medium High Contrast'
w = bpy.data.worlds.new('w')
s.world = w
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.72, 0.9, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = 0.7
bpy.ops.object.light_add(type='SUN', rotation=(0.75, 0.15, 0.7))
bpy.context.object.data.energy = 4.2
bpy.context.object.data.angle = 0.12
bpy.context.object.data.color = (1, 0.92, 0.8)
bpy.ops.mesh.primitive_plane_add(size=30)
g = cloth_mat('g', '#e9b26a', 0)
bpy.context.object.data.materials.append(g)
bpy.ops.object.camera_add()
cam = bpy.context.object
s.camera = cam
cam.data.lens = 70
from mathutils import Vector
for k in views:
    a = {'front': 0.0, 'three': 0.6, 'side': 1.57, 'back': 3.4, 'face': 0.25, 'other': -0.35, 'one': 0.35}[k]
    far, mid = (4.0, 0.80) if k != 'face' else (2.2, 1.08)
    eye = Vector((np.sin(a) * far, -np.cos(a) * far, mid + 0.45))
    cam.location = eye
    cam.rotation_euler = (Vector((0, 0, mid)) - eye).to_track_quat('-Z', 'Y').to_euler()
    s.render.filepath = f'{out}/doll-{look}-{k}.png'
    bpy.ops.render.render(write_still=True)
