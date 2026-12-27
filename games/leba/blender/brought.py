"""
Cars that somebody else drew and gave away (CC BY, see the credits in README.md), made into cars of this game: what bears a
name of a maker is taken off, parts of doubtful origin are left out, and wheels, seats, plates and whoever drives are ours.

    python brought.py --who sedan|coupe|hatch|trail --from MODEL.glb [--look DIR] [--out GLB] [--livery PNG] [--parts 1]
"""
import sys
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from body import *

WHO = ARG['--who']
# How long it really is, and whether it looks the other way.
# (what its makers call it is in the credits)
LONG, TURN_ = {'sedan': (4.62, math.pi), 'coupe': (4.52, math.pi), 'hatch': (3.995, math.pi), 'trail': (3.90, math.pi)}[WHO]


def bring(path):
    was = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    bpy.context.view_layer.update()
    got = [o for o in bpy.data.objects if o not in was]
    out = []
    for o in got:
        if o.type != 'MESH':
            continue
        q = bpy.data.objects.new(o.name, o.data.copy())
        q.data.transform(o.matrix_world)
        if o.matrix_world.determinant() < 0:
            q.data.flip_normals()
        out.append(q)
    for o in got:
        bpy.data.objects.remove(o)
    P = np.concatenate([np.array([v.co[:] for v in o.data.vertices]) for o in out])
    lo, hi = P.min(0), P.max(0)
    k = LONG / (hi[1] - lo[1])
    m = Matrix.Rotation(TURN_, 4, 'Z') @ Matrix.Scale(k, 4) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]))
    for o in out:
        o.data.transform(m)
        bpy.context.scene.collection.objects.link(o)
    return out



import re

got = bring(ARG['--from'])
tall = max(v.co.z for o in got for v in o.data.vertices)


def colours(o):
    """What colour each face is, whatever way it was said: red, green, blue, how much is seen through it, how much it is metal."""
    me, out = o.data, np.zeros((len(o.data.polygons), 5))
    uv = me.uv_layers[0].data if me.uv_layers else None
    for i, m in enumerate(me.materials):
        n = next(k for k in m.node_tree.nodes if k.type == 'BSDF_PRINCIPLED')
        c, a, t = n.inputs['Base Color'], n.inputs['Alpha'].default_value, n.inputs['Metallic'].default_value
        img, k = None, c
        while k.is_linked:
            node = k.links[0].from_node
            if node.type == 'TEX_IMAGE':
                img = node.image
                break
            k = next((q for q in node.inputs if q.is_linked), None)
            if k is None:
                break
        flat = np.array(c.default_value[:3])
        ps = [p for p in me.polygons if p.material_index == i]
        if img and uv and img.size[0]:
            W, H = img.size
            px = np.array(img.pixels[:]).reshape(H, W, 4)
            for p in ps:
                u = np.mean([uv[l].uv[:] for l in p.loop_indices], 0) % 1
                q = px[int(u[1] * (H - 1)), int(u[0] * (W - 1))]
                out[p.index] = (*q[:3], a * q[3], t)
        else:
            for p in ps:
                out[p.index] = (*flat, a, t)
    return out


def like(c):
    r, g, b, a, t = c
    top, low = max(r, g, b), min(r, g, b)
    if a < 0.85:
        return COVER if low > 0.35 else GLASS
    if r > 0.12 and g < r * 0.35 and b < r * 0.35:
        return TAIL
    if r > 0.35 and b < r * 0.35:
        return TURN
    return CHROME if low > 0.55 or (t > 0.6 and low > 0.25) else STEEL if low > 0.16 else BLACK


def dress(o, what):
    """`what` is a stuff, or nothing: then each face gets the one of ours that is most like its own."""
    me = o.data
    if what is not None:
        me.materials.clear()
        me.materials.append(what)
        me.polygons.foreach_set('material_index', [0] * len(me.polygons))
        return
    all_ = [like(c) for c in colours(o)]
    mats = list(dict.fromkeys(m.name for m in all_))
    me.materials.clear()
    for m in mats:
        me.materials.append(bpy.data.materials[m])
    me.polygons.foreach_set('material_index', [mats.index(m.name) for m in all_])


def without(o, where):
    """Takes off the loose pieces that lie wholly inside one of these boxes: a badge, a name."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    seen, gone = set(), []
    for v in bm.verts:
        if v in seen:
            continue
        piece, todo = [], [v]
        seen.add(v)
        while todo:
            q = todo.pop()
            piece.append(q)
            for e in q.link_edges:
                w = e.other_vert(q)
                if w not in seen:
                    seen.add(w)
                    todo.append(w)
        lo, hi = (np.array([f([p.co[k] for p in piece]) for k in range(3)]) for f in (min, max))
        if any((lo >= a).all() and (hi <= b).all() for a, b in where):
            gone += piece
    if gone:
        ps = np.array([v.co[:] for v in gone])
        print('taken off', o.name[:30], len(gone), ps.min(0).round(3), ps.max(0).round(3))
        bmesh.ops.delete(bm, geom=gone, context='VERTS')
    bm.to_mesh(o.data)
    bm.free()


# For each car: what is left out, what each part is made of (the first that fits), where the badges are, and its wheels.
HIDE = SUIT
PLANS = {
    'sedan': dict(
        out=r'wheels|steering_wheel|Cube\.00[23]|belts|screen|M_dashboard\.001|Material\.0(14|16|2\d)',
        stuff=[(r'body_main_paint\.001', PAINT), (r'windows', GLASS), (r'miror', CHROME), (r'klosz', COVER), (r'leather|seat_fabric', CLOTH), (r'carpet|fabric_high|invisible', INSIDE), (r'dashboard|interior|furniture', INSIDE)],
        badges=[((-0.13, 2.10, 0.60), (0.13, 2.40, 0.92)), ((-0.13, -2.40, 0.86), (0.13, -2.05, 1.10)), ((-0.85, -2.40, 0.965), (-0.20, -1.95, 1.08)), ((0.20, -2.40, 0.965), (0.85, -1.95, 1.08))],
        front=1.330, rear=-1.370, R=0.324, track=0.780, tyre=0.208, rim=0.221, kind='sedan', number='66', plates=((2.312, 0.470), (-2.262, 0.800)), sit=None, driver=(0.38, -0.02, 0.555, (0.38, 0.50, 0.885))),
    'coupe': dict(
        out=r'Object_(11|13|9|7|4|5)\.0',
        stuff=[(r'\[paintjob_2\]', PAINT), (r'windshield', GLASS), (r'see_through', COVER), (r'Object_(18|42)\.', BLACK), (r'Object_57', TAIL), (r'Object_53', TAIL), (r'Object_55', TURN), (r'Object_51', PLATE), (r'Object_62', STEEL), (r'Object_64', CHROME), (r'Object_(49|65|67)', BLACK), (r'Object_(59|60)', STEEL)],
        badges=[], front=1.318, rear=-1.238, R=0.326, track=0.795, tyre=0.250, rim=0.236, kind='coupe', number='65', plates=((2.262, 0.440), (-2.232, 0.565)), sit=0.455, driver=(0.35, -0.16, 0.395, (0.35, 0.27, 0.690))),
    'hatch': dict(
        out=r'Object_(45|46|47|48)\.0|Object_(18|41)\.0',
        stuff=[(r'paint\.001', PAINT), (r'winf', GLASS), (r'glass\.001|glass_2|lens', COVER), (r'red_glass', TAIL), (r'black', BLACK), (r'material_4', CHROME), (r'\[material\]', None), (r'ch_2', CHROME)],
        badges=[((-0.12, 1.55, 0.55), (0.12, 2.10, 0.95)), ((-0.20, -2.10, 0.55), (0.20, -1.80, 1.00))],
        front=1.300, rear=-1.150, R=0.283, track=0.712, tyre=0.176, rim=0.190, kind='hatch', number='67', plates=((1.985, 0.420), (-1.955, 0.500)), sit=0.600, driver=(0.35, 0.02, 0.545, (0.35, 0.44, 0.850))),
    'trail': dict(
        out=r'^Array_|^pneu|^toyota|^configcars|^Extrude_(1|2_2)_Mat|^Cube_5_(Mat\.8|noir)|^Cube_(7_2|8_Mat|8_gris)|^volant',
        stuff=[(r'vitre', GLASS), (r'^face_face|Mat\.10', PLATE), (r'color_base|\[(CAPOT|porte|Mat_[1-5])\]', PAINT), (r'^grille|joint|noir|NOIR|chassis|gris|calandre_calandre|^pot', BLACK), (r'siege', CLOTH), (r'plancher|\[(material|000000)', INSIDE),
               (r'^Cube_7_Mat\.5', TAIL), (r'^Cube_7_Mat\.6', PLATE), (r'^Cube_7_Mat|Mat\.1_0|^Cube_5_2_Mat', TURN), (r'^phares_2_Mat', CHROME), (r'CHROME|chrome', CHROME)],
        badges=[], front=1.225, rear=-1.035, R=0.358, track=0.752, tyre=0.225, rim=0.2165, kind='steel', number='68', plates=((1.92, 0.555), (-1.81, 0.850)), sit=None, driver=(0.40, -0.40, 0.905, (0.40, 0.06, 1.150))),
}
plan = PLANS[WHO]
solid = []
for o in got:
    names = f"{o.name} [{o.data.materials[0].name if o.data.materials else ''}]"
    if re.search(plan['out'], names):
        bpy.data.objects.remove(o)
        continue
    without(o, plan['badges'])
    dress(o, next((m for w, m in plan['stuff'] if re.search(w, names)), None))
    if '--parts' in ARG:
        print('PART', names[:60], [m.name for m in o.data.materials])
    if tris(o) > 1500:
        solid.append(o)
    if WHO != 'coupe':  # its faces look the right way as they are
        # Sheets that were laid twice over each other shine in spots.
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.0002)
        known, twice = set(), []
        for f in bm.faces:
            key = tuple(round(c, 3) for c in f.calc_center_median())
            if key in known:
                twice.append(f)
            known.add(key)
        bmesh.ops.delete(bm, geom=twice, context='FACES')
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        bm.to_mesh(o.data)
        bm.free()
    # Their own normals were for their own light.
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    auto_smooth(o, 75 if WHO == 'coupe' else 32)
    put(o)

if WHO == 'sedan':  # where the badge was: three triangles, which are of no maker
    put(lathe('disc', [(0.0005, 0.004), (0.082, 0.004), (0.090, -0.004), (0.090, -0.03)], BLACK, 40, 'Y', (0, 2.226, 0.692)))
    bits[-1].scale = (0.98, 1, 0.86)
    for i, u in enumerate((1, -1, 1)):
        px, pr = (i - 1) * 0.046, 0.030
        put(edge(prism('mark', [(px + pr * math.sin(a), 0.692 + pr * math.cos(a)) for a in (2 * math.pi * k / 3 + (0 if u > 0 else math.pi) for k in range(3))], 0.012, CHROME, 'Y', 2.232), 0.002))
if WHO == 'trail':
    for s in (1, -1):
        q = V((s * 0.392, 1.606, 0.850))
        put(lathe('ring', [(0.080, -0.01), (0.083, 0.012), (0.092, 0.012), (0.096, -0.01)], CHROME, 40, 'Y', q))
        put(lathe('bulb', [(0.0005, 0.022), (0.022, 0.016), (0.026, -0.01)], LAMP, 22, 'Y', q))
        put(lathe('glass', [(0.0005, 0.034), (0.040, 0.028), (0.080, 0.010)], COVER, 36, 'Y', q))
if WHO == 'coupe':
    for s in (1, -1):
        for bx, by, bz, br in ((0.560, 2.020, 0.600, 0.020), (0.665, 1.955, 0.605, 0.020)):
            put(lathe('bulb', [(0.0005, 0.012), (br, 0.004), (br, -0.03)], LAMP, 20, 'Y', (s * bx, by, bz)))

WHOLE = tree_of(*[o for o in bits if o.type == 'MESH' and len(o.data.polygons)])
FRONT = LONG / 2
R = plan['R']
for (y, z), turn in zip(plan['plates'], (math.pi, 0)):
    d = 1 if y > 0 else -1
    q = onto(WHOLE, 'front' if d > 0 else 'back', 0.0, z) or V((0, y, z))
    y = d * max(abs(q.y) + 0.006, 0)
    B('board', (0.44, 0.010, 0.105), (0, y, z), PLATE, 0.004)
    put(written('LEBA ' + plan['number'], (0, y + d * 0.0062, z), 0.078, (math.pi / 2, 0, turn)))
for y in (plan['front'], plan['rear']):
    for s in (1, -1):
        liner(y, R + 0.034, s * (plan['track'] - 0.24), s * (plan['track'] + 0.02), R - 0.006)
        B('caliper', (0.070, 0.080, 0.160), (s * plan['track'], y - R * 0.40, R), AMBER if WHO == 'coupe' else INSIDE, 0.020, seg=4)
    put(tube('axle', [(-plan['track'] + 0.06, y, R), (plan['track'] - 0.06, y, R)], 0.028, INSIDE, 10))
B('floor', (1.36, FRONT * 1.60, 0.06), (0, -0.05, 0.480 if WHO == 'trail' else 0.235), SEAL, 0.02)
x, y, z, hold = plan['driver']
if plan['sit']:
    # It came empty.
    sit = plan['sit']
    I('dash', (1.24, 0.34, 0.15), (0, y + 0.76, hold[2] - 0.005), INSIDE, 0.05)
    I('tunnel', (0.22, 1.5, 0.22), (0, y, sit - 0.05), INSIDE, 0.05)
    I('shelf', (1.20, 0.40, 0.03), (0, y - 1.25, hold[2] - 0.02), INSIDE, 0.01)
    for s in (1, -1):
        seat(s * x, y, sit, 0.46, 0.55, head=WHO != 'coupe', material=CLOTH)
        if WHO == 'hatch':
            seat(s * x, y - 0.80, sit + 0.02, 0.50, 0.50, material=CLOTH)
first = len(ins)
driver(x, y, z, hold)
if WHO == 'coupe':
    for o in ins[first:]:
        o.data.transform(Matrix.Translation((0, 0, z)) @ Matrix.Diagonal((0.92, 0.92, 0.86, 1)) @ Matrix.Translation((0, 0, -z)) @ o.matrix_basis)
        o.matrix_basis = Matrix()
steel = plan['kind'] == 'steel'
stand(wheel(R, plan['tyre'], plan['rim'], pressed if steel else lambda w: spoked(w, plan['rim'], plan['kind']), knobs=steel), (plan['front'], plan['rear']), plan['track'], R)
if WHO == 'coupe':
    # It was made smoother by cutting each face in four, and four again: taking that back keeps every fold where it is.
    for o in solid:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.00002)
        bmesh.ops.join_triangles(bm, faces=bm.faces[:], angle_face_threshold=math.radians(60), angle_shape_threshold=math.radians(60))
        bm.to_mesh(o.data)
        bm.free()
        was = tris(o)
        modify(o, 'DECIMATE', decimate_type='UNSUBDIV', iterations=2)
        bake_mods(o)
        modify(o, 'DECIMATE', ratio=0.62)
        bake_mods(o)
        auto_smooth(o, 28)
        # What is wide says how the light falls, and not the narrow fold beside it.
        modify(o, 'WEIGHTED_NORMAL', keep_sharp=True, weight=100, thresh=0.01)
        bake_mods(o)
        print('taken back', o.name[:20], was, '->', tris(o))
total = sum(tris(o) for o in solid)
print('to be made light', total)
k = FRONT / 2.31
finish(WHO, solid, FRONT, {'coupe': 1.40, 'sedan': 1.52, 'hatch': 1.56, 'trail': 2.02}[WHO], 300, {
    'f': ((-3.5 * k, 5.6 * k, 1.35), (0.0, 0.12, 0.60), 36),
    'b': ((3.4 * k, -5.6 * k, 1.60), (0, -0.20, 0.64), 37),
    's': ((8.6 * k, 0.0, 1.10), (0, 0.0, 0.70), 34),
}, deck=0.74, thin=1.0 if WHO == 'coupe' else min(1.0, 72000 / max(1, total)))
