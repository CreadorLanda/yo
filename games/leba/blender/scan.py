"""
Rocks and plants scanned in Namaqualand, by Poly Haven (CC0, https://polyhaven.com), made light enough for a phone; and the
imbondeiros and acacias, which nobody has scanned, grown here with their bark.

    python scan.py PH_DIR OUT_DIR [--look PNG HDR]
"""
import sys, os, math, glob, functools
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
from mathutils import noise
from PIL import Image, ImageFilter

print = functools.partial(print, flush=True)
PH, OUT = sys.argv[1], sys.argv[2]
LOOK = sys.argv[sys.argv.index('--look') + 1:] if '--look' in sys.argv else None
clear()
S = bpy.context.scene


def load(name):
    was = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f'{PH}/m/{name}/{name}.gltf')
    new = [o for o in bpy.data.objects if o not in was]
    got = [o for o in new if o.type == 'MESH']
    for o in got:
        o.data.transform(o.matrix_world)
        o.parent = None
        o.matrix_world = Matrix()
    for o in new:
        if o.type != 'MESH':
            bpy.data.objects.remove(o)
    return got


def picture(o, socket):
    n = o.data.materials[0].node_tree.nodes['Principled BSDF'].inputs[socket]
    while n.is_linked:
        node = n.links[0].from_node
        if node.type == 'TEX_IMAGE':
            return node.image
        n = next(i for i in node.inputs if i.is_linked)


def keep(img, path, size, q):
    im = Image.open(bpy.path.abspath(img.filepath_from_user() or img.filepath)).convert('RGB')
    im.resize((size, size), Image.LANCZOS).save(path, quality=q, method=6)


made = []
# ── stone ────────────────────────────────────────────────────────────────────
for name, new, count, size in (
    ('namaqualand_cliff_01', 'cliff-a', 5200, 1024),
    ('namaqualand_cliff_02', 'cliff-b', 9000, 1024),
    ('namaqualand_boulder_02', 'boulder-a', 1500, 512),
    ('namaqualand_boulder_03', 'boulder-b', 1600, 512),
    ('namaqualand_boulder_05', 'boulder-c', 900, 512),
):
    got = load(name)
    o = join(got, new)
    keep(picture(o, 'Base Color'), f'{OUT}/{new}-c.webp', size, 84)
    keep(picture(o, 'Normal'), f'{OUT}/{new}-n.webp', size, 88)
    n = tris(o)
    modify(o, 'DECIMATE', ratio=count / n)
    bake_mods(o)
    # its foot on the ground, and in the middle
    c = [v.co for v in o.data.vertices]
    lo, hi = [min(p[k] for p in c) for k in range(3)], [max(p[k] for p in c) for k in range(3)]
    o.data.transform(Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
    print(new, n, '->', tris(o), [round(b - a, 2) for a, b in zip(lo, hi)])
    made.append(o)

# ── plants, as pictures of the scans ─────────────────────────────────────────
S.render.engine = 'CYCLES'
S.cycles.samples = 24
S.cycles.use_denoising = True
S.render.film_transparent = True
S.view_settings.view_transform = 'Standard'
S.world = bpy.data.worlds.new('w')
S.world.use_nodes = True
S.world.node_tree.nodes['Background'].inputs['Color'].default_value = (1, 1, 1, 1)
S.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
S.collection.objects.link(cam)
S.camera = cam
cam.data.type = 'ORTHO'


def bleed(im):
    a = np.asarray(im).astype(float)
    solid, have = a[..., :3].copy(), a[..., 3] > 100
    for k in (2, 5, 11, 24, 50):
        w = np.asarray(Image.fromarray((have * 255).astype('u1')).filter(ImageFilter.GaussianBlur(k))).astype(float) / 255
        c = np.stack([np.asarray(Image.fromarray(np.where(have, a[..., i], 0).astype('u1')).filter(ImageFilter.GaussianBlur(k))) for i in range(3)], -1)
        put = (~have) & (w > 0.01) & (solid.sum(-1) == a[..., :3].sum(-1))
        solid[put] = np.clip(c[put] / w[put][:, None], 0, 255)
    return Image.fromarray(np.dstack([solid, a[..., 3]]).astype('u1'))


def shot(objs, view, size, tint=None):
    """What these look like from the side or from above, cut out."""
    pts = [o.matrix_world @ v.co for o in objs for v in o.data.vertices]
    lo, hi = [min(p[k] for p in pts) for k in range(3)], [max(p[k] for p in pts) for k in range(3)]
    for o in bpy.data.objects:
        o.hide_render = o not in objs and o != cam
    mid = V([(a + b) / 2 for a, b in zip(lo, hi)])
    if view == 'side':
        w = max(hi[0] - lo[0], hi[2] - lo[2])
        cam.location = (mid.x, lo[1] - 5, lo[2] + w / 2)
        cam.rotation_euler = (math.pi / 2, 0, 0)
    else:
        w = max(hi[0] - lo[0], hi[1] - lo[1])
        cam.location = (mid.x, mid.y, hi[2] + 5)
        cam.rotation_euler = (0, 0, 0)
    cam.data.ortho_scale = w * 1.02
    S.render.resolution_x = S.render.resolution_y = size
    S.render.filepath = f'{OUT}/tmp.png'
    S.render.image_settings.file_format = 'PNG'
    S.render.image_settings.color_mode = 'RGBA'
    bpy.ops.render.render(write_still=True)
    im = Image.open(f'{OUT}/tmp.png').convert('RGBA')
    if tint:
        a = np.asarray(im).astype(float)
        g = a[..., :3].mean(-1, keepdims=True)
        a[..., :3] = np.clip((a[..., :3] * tint[1] + g * (1 - tint[1])) * np.array(tint[0]), 0, 255)
        im = Image.fromarray(a.astype('u1'))
    return im, w


atlas = Image.new('RGBA', (2048, 1024))
wide = {}


def drop(objs):
    for o in objs:
        bpy.data.objects.remove(o)


sl = load('searsia_lucida')
for i, o in enumerate(sorted(sl, key=lambda o: -max(o.dimensions))[:2]):
    im, w = shot([o], 'side', 512, ((1.45, 1.36, 1.15), 0.8))
    atlas.paste(im, (i * 512, 0))
    wide[f's{i}'] = round(w, 2)
top = sorted(sl, key=lambda o: -max(o.dimensions))[2]
im, w = shot([top], 'top', 512, ((1.7, 1.55, 1.1), 0.85))
atlas.paste(im, (1024, 0))
drop(sl)
rb = load('wild_rooibos_bush')
im, w = shot([max(rb, key=lambda o: max(o.dimensions))], 'side', 512, ((3.2, 2.7, 1.9), 0.6))
atlas.paste(im, (1536, 0))
wide['rooibos'] = round(w, 2)
drop(rb)
sb = load('searsia_burchellii')
im, w = shot([max(sb, key=lambda o: max(o.dimensions))], 'side', 512, ((2.6, 2.2, 1.6), 0.8))
atlas.paste(im, (0, 512))
wide['burchellii'] = round(w, 2)
drop(sb)
# a tuft of dry grass, out of many
gr = load('grass_medium_01')
rnd = np.random.default_rng(3)
clump = []
# The tallest carry seeds on small sheets that need a mask of their own: only blades are taken.
big = [o for o in sorted(gr, key=lambda o: -o.dimensions[2]) if o.dimensions[2] < 0.22][:9]
print('blades', [round(o.dimensions[2], 2) for o in gr])
for o in gr:
    c = sum((v.co for v in o.data.vertices), V()) / len(o.data.vertices)
    o.data.transform(Matrix.Translation((-c.x, -c.y, 0)))
for i in range(46):
    o = big[i % len(big)].copy()
    S.collection.objects.link(o)
    a, r = rnd.uniform(0, 6.28), rnd.uniform(0, 0.10)
    s = rnd.uniform(1.6, 3.4) * (1 - r * 3)
    o.matrix_world = Matrix.Translation((r * math.cos(a), r * math.sin(a), 0)) @ Matrix.Rotation(rnd.uniform(0, 6.28), 4, 'Z') @ Matrix.Scale(s, 4)
    clump.append(o)
bpy.context.view_layer.update()
im, w = shot(clump, 'side', 512, ((2.5, 2.12, 1.40), 0.35))
atlas.paste(im, (512, 512))
wide['grass'] = round(w, 2)
im, w = shot(clump[:20], 'side', 512, ((2.1, 1.92, 1.36), 0.45))
atlas.paste(im, (1024, 512))
drop(clump)
drop(gr)
db = load('dry_branches_medium_01')
im, w = shot([db[0]], 'side', 512)
atlas.paste(im, (1536, 512))
drop(db)
bleed(atlas).save(f'{OUT}/plants.webp', quality=86, method=6, exact=True)
print('plants', wide)
if os.path.exists(f'{OUT}/tmp.png'):
    os.remove(f'{OUT}/tmp.png')

# ── imbondeiros ──────────────────────────────────────────────────────────────
BARK, TWIG, LEAF = mat('bark', (0.45, 0.38, 0.34), 0.85), mat('twig', (0.3, 0.25, 0.22), 0.9), mat('plants', (0.4, 0.45, 0.2), 0.8)
R = None


def limb(start, way, length, r0, depth, out, tips, bend, ratio, up):
    p, a = V(start), V(way).normalized()
    n = max(3, int(length / (0.35 if r0 > 0.08 else 0.6)))
    pts, rad = [p.copy()], [r0]
    for i in range(n):
        t = (i + 1) / n
        a = (a + V(R.normal(0, bend, 3)) * 0.5 + V((0, 0, up))).normalized()
        p = p + a * length / n
        pts.append(p.copy())
        rad.append(r0 * (1 - 0.40 * t))
    out.append((pts, rad, depth))
    if depth == 0:
        tips.append((p, a))
        return
    for k in range(R.integers(2, 4)):
        s = V(R.normal(0, 1, 3))
        s = (s - a * s.dot(a)).normalized()
        b = (a * R.uniform(0.5, 1.0) + s * R.uniform(0.55, 1.05)).normalized()
        limb(p - a * r0 * 0.3, b, length * R.uniform(0.60, 0.86), rad[-1] * ratio * R.uniform(0.85, 1.12), depth - 1, out, tips, bend, ratio, up)


def pipes(name, limbs, sides):
    """All the branches in one mesh."""
    v, f = [], []
    for pts, rad, _ in limbs:
        k = sides(rad[0])
        base, up = len(v), None
        n = len(pts)
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
            if up is None:
                up = V((0, 0, 1)) if abs(t.z) < 0.9 else V((1, 0, 0))
            side = t.cross(up).normalized()
            up = side.cross(t).normalized()
            v += [p + (side * math.cos(q) + up * math.sin(q)) * rad[i] for q in (2 * math.pi * j / k for j in range(k))]
        f += [(base + i * k + j, base + i * k + (j + 1) % k, base + (i + 1) * k + (j + 1) % k, base + (i + 1) * k + j) for i in range(n - 1) for j in range(k)]
    return obj(name, v, f, BARK)


def bark_uv(o, scale=0.62):
    me = o.data
    uv = (me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')).data
    for p in me.polygons:
        n = p.normal
        for i in p.loop_indices:
            c = me.vertices[me.loops[i].vertex_index].co
            uv[i].uv = ((c.x if abs(n.y) > abs(n.x) else c.y) * scale, c.z * scale * 0.55)


def imbondeiro(name, seed, tall, fat, count):
    """Built as bodies that run into one another, as a trunk full of water does, and its bark in folds."""
    global R
    R = np.random.default_rng(seed)
    lumps = []
    # the trunk is several that grew together
    for k in range(5):
        a = 2 * math.pi * k / 5 + R.uniform(-0.4, 0.4)
        o = fat * R.uniform(0.36, 0.52)
        path = [(o * 1.25 * math.cos(a), o * 1.25 * math.sin(a), -0.5)] + [(o * f * math.cos(a), o * f * math.sin(a), z) for f, z in ((1.12, 0.5), (1.0, tall * 0.3), (0.94, tall * 0.6), (0.80, tall * 0.85), (0.62, tall))]
        path = smooth_path(path, 5)
        rad = np.interp(np.linspace(0, 1, len(path)), [0, 0.12, 0.35, 0.7, 0.9, 1], fat * np.array([0.92, 0.72, 0.62, 0.60, 0.50, 0.34]) * R.uniform(0.86, 1.12))
        lumps.append(tube('t', path, list(rad), BARK, 18))
    lumps.append(tube('t', smooth_path([(0, 0, -0.5), (0, 0, tall * 0.4), (0, 0, tall * 0.98)], 6), list(np.linspace(fat * 0.8, fat * 0.42, 13)), BARK, 18))
    # roots that come up out of the ground
    for k in range(7):
        a = 2 * math.pi * k / 7 + R.uniform(-0.3, 0.3)
        lumps.append(tube('t', smooth_path([(fat * 0.6 * math.cos(a), fat * 0.6 * math.sin(a), 0.85), (fat * 1.12 * math.cos(a), fat * 1.12 * math.sin(a), 0.18), (fat * 1.75 * math.cos(a + 0.15), fat * 1.75 * math.sin(a + 0.15), -0.25)], 6), list(np.linspace(fat * 0.30, fat * 0.08, 13)), BARK, 10))
    out, tips = [], []
    n = 9
    for i in range(n):
        a = 2 * math.pi * (i + R.uniform(-0.3, 0.3)) / n
        limb((fat * 0.46 * math.cos(a), fat * 0.46 * math.sin(a), tall * R.uniform(0.80, 0.98)), (math.cos(a), math.sin(a), R.uniform(0.18, 1.1)), R.uniform(1.8, 2.7), fat * R.uniform(0.19, 0.31), 4, out, tips, 0.36, 0.68, 0.05)
    thick = [tube('t', p, r, BARK, 10) for p, r, d in out if d >= 3]
    body = join(lumps + thick, name)
    # By the tool and not by a modifier: that one, now and then, never came back.
    bpy.context.view_layer.objects.active = body
    body.data.remesh_voxel_size = 0.055
    bpy.ops.object.voxel_remesh()
    modify(body, 'SMOOTH', factor=0.5, iterations=7)
    bake_mods(body)
    # All of it is read first: a point that moves makes Blender work out every normal again.
    was = [(v.co.copy(), v.normal.copy()) for v in body.data.vertices]
    moved = np.empty(len(was) * 3, 'f')
    for k, (c, nor) in enumerate(was):
        a = math.atan2(c.y, c.x)
        low = min(1, max(0, 1 - (c.z - tall) / 2.5))
        # folds that run down it, rings that sag under its weight, knots
        f = 0.060 * noise.noise(V((math.cos(a) * 3.4, math.sin(a) * 3.4, c.z * 0.22 + seed))) + 0.030 * noise.noise(V((math.cos(a) * 9, math.sin(a) * 9, c.z * 0.55)))
        f += 0.020 * math.sin(c.z * 7.5 + 2.2 * noise.noise(V((c.x * 0.9, c.y * 0.9, c.z * 0.6)))) * low
        f += 0.05 * max(0, noise.noise(c * 0.95 + V((seed, 0, 0))) - 0.28) + 0.016 * noise.noise(c * 5.5)
        moved[k * 3 : k * 3 + 3] = c + nor * f * low * (fat / 1.6)
    body.data.vertices.foreach_set('co', moved)
    body.data.update()
    n0 = tris(body)
    modify(body, 'DECIMATE', ratio=count / n0)
    bake_mods(body)
    bark_uv(body)
    tw = pipes(name + '-twig', [q for q in out if q[2] < 3], lambda r: 5 if r > 0.05 else 3)
    bark_uv(tw)
    # From far away only the thick branches are seen.
    few = pipes(name + '-twig~far', [q for q in out if q[2] in (1, 2)], lambda r: 4 if r > 0.05 else 3)
    bark_uv(few)
    print(name, n0, '->', tris(body), 'and twigs', tris(tw), tris(few))
    made.extend([body, tw, few])


imbondeiro('baobab-a', 4, 7.4, 1.55, 7000)
imbondeiro('baobab-b', 19, 5.4, 1.95, 7000)


def cards(name, tips, size, per, spread, flat, cell):
    v, f, uvs = [], [], []
    cx, cy = cell
    for p, a in tips:
        for _ in range(per):
            c = p + V((R.normal(0, spread), R.normal(0, spread), R.normal(0, spread * flat)))
            s = size * R.uniform(0.7, 1.25)
            n = (V((R.normal(0, 0.5), R.normal(0, 0.5), 1)) if R.random() < 0.72 else V(R.normal(0, 1, 3))).normalized()
            q = R.uniform(0, 6.28)
            t = n.cross(V((math.cos(q), math.sin(q), 0.1))).normalized()
            b = n.cross(t)
            k = len(v)
            v += [c - t * s - b * s, c + t * s - b * s, c + t * s + b * s, c - t * s + b * s]
            f.append((k, k + 1, k + 2, k + 3))
            uvs += [(cx, cy), (cx + 0.25, cy), (cx + 0.25, cy + 0.5), (cx, cy + 0.5)]
    return flat_mesh(name, v, f, uvs)


def flat_mesh(name, v, f, uvs):
    o = obj(name, v, f, LEAF)
    uv = o.data.uv_layers.new(name='UVMap').data
    for p in o.data.polygons:
        for i in p.loop_indices:
            uv[i].uv = uvs[o.data.loops[i].vertex_index]
    made.append(o)
    return o


def acacia(name, seed, tall):
    global R
    R = np.random.default_rng(seed)
    out, tips = [], []
    limb((0, 0, -0.3), (R.normal(0, 0.12), R.normal(0, 0.12), 1), tall * 0.46, 0.20, 3, out, tips, 0.24, 0.70, 0.02)
    top = max(p.z for p, _ in tips)
    tips = [(V((p.x * 1.15, p.y * 1.15, top * 0.93 + (p.z - top) * 0.22)), a) for p, a in tips]
    w = pipes(name, out, lambda r: 8 if r > 0.12 else 5 if r > 0.05 else 3)
    bark_uv(w)
    made.append(w)
    cards(name + '-leaf', tips, 0.62, 11, 0.72, 0.22, (0.5, 0.5))


acacia('acacia-a', 21, 5.6)
acacia('acacia-b', 33, 4.4)


def crossed(name, cell, w, h, n=2, sink=0.05):
    cx, cy = cell
    v, f, uvs = [], [], []
    for i in range(n):
        a = math.pi * i / n + 0.4
        c, s = math.cos(a) * w / 2, math.sin(a) * w / 2
        k = len(v)
        v += [(-c, -s, -sink), (c, s, -sink), (c, s, h - sink), (-c, -s, h - sink)]
        f.append((k, k + 1, k + 2, k + 3))
        uvs += [(cx, cy), (cx + 0.25, cy), (cx + 0.25, cy + 0.5), (cx, cy + 0.5)]
    flat_mesh(name, v, f, uvs)


crossed('bush-a', (0.0, 0.5), 2.0, 2.0, 3)
crossed('bush-b', (0.25, 0.5), 1.7, 1.7, 3)
crossed('bush-c', (0.25, 0.5), 1.0, 1.0, 3)
crossed('bush-d', (0.0, 0.0), 2.6, 2.6, 3)
crossed('grass-a', (0.25, 0.0), 0.80, 0.80, 3, 0.03)
crossed('grass-b', (0.5, 0.0), 0.70, 0.70, 3, 0.03)

for o in list(made):
    count = {'cliff-a': 1100, 'cliff-b': 1900, 'boulder-a': 320, 'boulder-b': 300, 'boulder-c': 220, 'baobab-a': 1300, 'baobab-b': 1300}.get(o.name)
    if count:
        q = o.copy()
        q.data = o.data.copy()
        q.name = o.name + '~far'
        S.collection.objects.link(q)
        modify(q, 'DECIMATE', ratio=count / tris(q))
        bake_mods(q)
        made.append(q)

if LOOK:
    for o in bpy.data.objects:
        o.hide_render = False
    bpy.data.objects.remove(cam)
    S.world = None
    S.render.film_transparent = False

    def dress(m, c, n=None, alpha=False):
        nt = m.node_tree
        b = nt.nodes['Principled BSDF']
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(c)
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        if alpha:
            nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
        if n:
            i = nt.nodes.new('ShaderNodeTexImage')
            i.image = bpy.data.images.load(n)
            i.image.colorspace_settings.name = 'Non-Color'
            k = nt.nodes.new('ShaderNodeNormalMap')
            nt.links.new(i.outputs['Color'], k.inputs['Color'])
            nt.links.new(k.outputs['Normal'], b.inputs['Normal'])

    dress(BARK, f'{PH}/sakura_bark-Diffuse-2k.jpg', f'{PH}/sakura_bark-nor_gl-2k.jpg')
    dress(LEAF, f'{OUT}/plants.webp', alpha=True)
    at = {'baobab-a': (-9, 4), 'baobab-b': (2, 7), 'acacia-a': (11, 3), 'acacia-b': (18, 7), 'cliff-a': (-22, 9), 'cliff-b': (24, 16), 'boulder-a': (-3, -4), 'boulder-b': (-15, -3), 'boulder-c': (1, -5), 'bush-a': (5.5, -3), 'bush-b': (8, -5), 'bush-c': (4, -7), 'bush-d': (13, -4), 'grass-a': (-0.5, -8), 'grass-b': (1.5, -9)}
    for o in made:
        o.location = (*at[o.name.replace('~far', '').replace('-twig', '').replace('-leaf', '')], 0)
    look(LOOK[0], (1, -30, 3.0), (1, 0, 4.0), size=(1600, 800), samples=32, fov=56, hdri=LOOK[1], turn=2.2, sky=1.0)
else:
    for o in made:
        for a in list(o.data.color_attributes):
            o.data.color_attributes.remove(a)
        o.data.color_attributes.active_color = o.data.color_attributes.new('Color', 'BYTE_COLOR', 'POINT')
        for u in list(o.data.uv_layers)[1:]:
            o.data.uv_layers.remove(u)
        o.data.materials.clear()
    for o in bpy.data.objects:
        o.hide_render = False
    S.world.light_settings.distance = 3
    S.cycles.samples = 32
    S.render.bake.target = 'VERTEX_COLORS'
    solid = [o for o in made if not any(k in o.name for k in ('leaf', 'bush', 'grass'))]
    for i, o in enumerate(made):
        o.location = (i * 60, 0, 0)
    for o in made:
        if o not in solid:
            for d in o.data.color_attributes[0].data:
                d.color = (1, 1, 1, 1)
            continue
        for x in bpy.context.selected_objects:
            x.select_set(False)
        o.data.materials.append(BARK)
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type='AO')
        o.data.materials.clear()
    for o in made:
        o.location = (0, 0, 0)
    for o in list(bpy.data.objects):
        if o not in made:
            bpy.data.objects.remove(o)
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/grow.glb', export_format='GLB', export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_apply=True, export_animations=False, export_materials='NONE')
print({o.name: tris(o) for o in made})
