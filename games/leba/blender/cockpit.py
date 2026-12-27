"""
What the hands and feet are on: the wheel, the two pedals and the lever, modelled for Leba and pictured from the front.

    python cockpit.py OUT_DIR HDR
"""
import sys, math
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
from mathutils import noise

OUT, HDR = sys.argv[1], sys.argv[2]
clear()
S = bpy.context.scene
SUEDE = mat('suede', (0.020, 0.019, 0.022), 0.95)
nt = SUEDE.node_tree
nt.nodes['Principled BSDF'].inputs['Sheen Weight'].default_value = 0.6
n = nt.nodes.new('ShaderNodeTexNoise')
n.inputs['Scale'].default_value = 900
b = nt.nodes.new('ShaderNodeBump')
b.inputs['Strength'].default_value = 0.35
b.inputs['Distance'].default_value = 0.002
nt.links.new(n.outputs[0], b.inputs['Height'])
nt.links.new(b.outputs['Normal'], nt.nodes['Principled BSDF'].inputs['Normal'])
AMBER = mat('amber', (1.0, 0.22, 0.010), 0.55)
THREAD = mat('thread', (1.0, 0.30, 0.03), 0.8)
VIOLET = mat('violet', (0.10, 0.035, 0.62), 0.28, 0.3, 1.0)
DARK = mat('dark', (0.018, 0.018, 0.021), 0.42, 0.55, 0.3)
ALU = mat('alu', (0.62, 0.62, 0.64), 0.30, 1.0)
STEEL = mat('steel', (0.30, 0.30, 0.32), 0.24, 1.0)
RUBBER = mat('rubber', (0.014, 0.014, 0.015), 0.75)
PAPER = mat('paper', (0.92, 0.90, 0.85), 0.5)
CARBON = mat('carbon', (0.020, 0.021, 0.024), 0.30, 0.0, 1.0)
nt = CARBON.node_tree
c = nt.nodes.new('ShaderNodeTexChecker')
c.inputs['Scale'].default_value = 260
c.inputs['Color1'].default_value = (0.012, 0.012, 0.014, 1)
c.inputs['Color2'].default_value = (0.050, 0.052, 0.058, 1)
tc = nt.nodes.new('ShaderNodeTexCoord')
mp = nt.nodes.new('ShaderNodeMapping')
mp.inputs['Rotation'].default_value = (0, 0, 0.785)
nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
nt.links.new(mp.outputs['Vector'], c.inputs['Vector'])
nt.links.new(c.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])


# ── the wheel: seen from +Z, up is +Y, 32 cm across, flat at the bottom ──────
R = 0.158


def rim(a):
    """Round, cut flat below, and a little square where the hands are."""
    x, y = math.sin(a), math.cos(a)
    r = R * (1 + 0.022 * math.cos(4 * a + math.pi))
    p = [r * x, r * y]
    p[1] = max(p[1], -0.118) if p[1] > -0.118 else -0.118 + (p[1] + 0.118) * 0.10
    return p


N = 200
wheel = []
path = [(*rim(2 * math.pi * i / N), 0.0) for i in range(N)]
grip = []
for i in range(N):
    a = 2 * math.pi * i / N
    hands = sum(math.exp(-((math.atan2(math.sin(a - h), math.cos(a - h)) / 0.42) ** 2)) for h in (math.radians(68), math.radians(-68)))
    grip.append(0.0152 + 0.0026 * hands)
tyre = tube('rim', path, grip, SUEDE, 20, True)
wheel.append(tyre)
# the mark for straight ahead
wheel.append(tube('mark', [(*rim(a), 0.0) for a in np.linspace(-0.085, 0.085, 12)], 0.0158, AMBER, 20))
# the seam of the leather, inside
for i in range(0, 260):
    a = 2 * math.pi * i / 260
    x, y = rim(a)
    k = 1 - 0.0165 / math.hypot(x, y)
    o = box('stitch', (0.0011, 0.0036, 0.0011), (x * k, y * k, 0.0035 + 0.0006 * (i % 2)), THREAD, 0.0004, rot=(0, 0, -a + (0.5 if i % 2 else -0.5)), seg=1)
    wheel.append(o)


def slab(outline, thick, z, material, bevel, holes=()):
    o = prism('slab', [tuple(p) for p in outline], thick, material, 'Z', z)
    for h in holes:
        cut(o, [prism('hole', [tuple(p) for p in h], thick * 4, material, 'Z', z)], solver='EXACT')
    modify(o, 'BEVEL', width=bevel, segments=3, limit_method='ANGLE', angle_limit=math.radians(40))
    bake_mods(o)
    modify(o, 'WEIGHTED_NORMAL', keep_sharp=True, weight=100)
    return bake_mods(o)


def tri(cx, cy, r, turn=0.0):
    return rounded([(cx + r * math.sin(turn + k * 2 * math.pi / 3), cy + r * math.cos(turn + k * 2 * math.pi / 3)) for k in range(3)], r * 0.16, 3, True)


def flip(P):
    return [(-x, y) for x, y in P][::-1]


arm = rounded([(0.030, 0.030), (0.150, 0.020), (0.152, -0.018), (0.030, -0.034)], 0.006, 4, True)
holes = [tri(0.072, 0.000, 0.0125, 0.0), tri(0.094, -0.001, 0.0115, math.pi), tri(0.115, 0.000, 0.0100, 0.0)]
foot = rounded([(-0.030, -0.028), (0.030, -0.028), (0.044, -0.116), (0.018, -0.120), (0.0, -0.070), (-0.018, -0.120), (-0.044, -0.116)], 0.005, 4, True)
wheel += [slab(arm, 0.0065, -0.004, CARBON, 0.0014, holes), slab(flip(arm), 0.0065, -0.004, CARBON, 0.0014, [flip(h) for h in holes]), slab(foot, 0.0065, -0.004, CARBON, 0.0014)]
hub = rounded([(-0.047, 0.036), (0.047, 0.036), (0.056, 0.006), (0.040, -0.040), (0.0, -0.050), (-0.040, -0.040), (-0.056, 0.006)], 0.014, 6, True)
wheel += [slab(hub, 0.020, 0.004, DARK, 0.005)]
wheel.append(lathe('badge', [(0.0005, 0.0168), (0.019, 0.0166), (0.0205, 0.0155), (0.0215, 0.013)], VIOLET, 64, 'Z'))
wheel.append(lathe('ring', [(0.0212, 0.0135), (0.0214, 0.0172), (0.0236, 0.0172), (0.0242, 0.0125)], ALU, 64, 'Z'))
z = rounded([(-0.0085, 0.0092), (0.0095, 0.0092), (0.0095, 0.0050), (-0.0010, -0.0045), (0.0095, -0.0045), (0.0095, -0.0092), (-0.0095, -0.0092), (-0.0095, -0.0050), (0.0010, 0.0045), (-0.0085, 0.0045)], 0.0012, 3, True)
wheel.append(slab(z, 0.0016, 0.0174, PAPER, 0.0004))
for s in (1, -1):
    for i, m in enumerate((AMBER, PAPER)):
        q = V((s * 0.0585, 0.0205 - 0.017 * i, 0.0075))
        wheel.append(lathe('knob', [(0.0005, 0.0062), (0.0042, 0.0060), (0.0052, 0.0050), (0.0055, 0.0)], m, 28, 'Z', q))
        wheel.append(lathe('knob-ring', [(0.0058, 0.0), (0.0058, 0.0032), (0.0072, 0.0030), (0.0076, 0.0)], STEEL, 28, 'Z', q))
for k in range(6):
    a = 2 * math.pi * k / 6 + math.pi / 6
    wheel.append(lathe('bolt', [(0.0010, 0.0010), (0.0016, 0.0030), (0.0030, 0.0030), (0.0034, 0.0020)], STEEL, 6, 'Z', (0.031 * math.sin(a), 0.031 * math.cos(a) - 0.002, 0.0135)))
# bands of metal where the spokes meet the leather
for h in (math.radians(90), math.radians(-90)):
    wheel.append(tube('band', [(*rim(h + d), 0.0) for d in np.linspace(-0.13, 0.13, 10)], 0.0176, CARBON, 20))

# ── the pedals ───────────────────────────────────────────────────────────────
def pedal(outline, holes, bars, x, y):
    made = []
    back = slab(rounded(outline, 0.006, 5, True), 0.006, -0.004, STEEL, 0.0015)
    q = np.array(outline, float)
    mid = q.mean(0)
    face = slab(rounded([tuple(mid + (p - mid) * 0.93) for p in q], 0.005, 5, True), 0.0048, 0.0014, ALU, 0.0011, holes)
    made += [back, face]
    for h in holes:
        # rubber that stands out of every hole
        c = np.array([np.array(p) for p in h]).mean(0)
        made.append(slab([tuple(c + (np.array(p) - c) * 0.72) for p in h], 0.0060, 0.0034, RUBBER, 0.0012))
    for a, b_ in bars:
        made.append(tube('bar', [(*a, 0.0040), (*b_, 0.0040)], 0.0011, RUBBER, 8))
    for o in made:
        o.data.transform(Matrix.Translation((x, y, 0)))
    return made


gas = pedal([(-0.021, 0.058), (0.021, 0.066), (0.024, -0.060), (-0.020, -0.060)], [tri(-0.0085, 0.043, 0.0082), tri(0.0095, 0.043, 0.0082, math.pi), tri(-0.0085, 0.019, 0.0082, math.pi), tri(0.0095, 0.019, 0.0082), tri(-0.0085, -0.005, 0.0082), tri(0.0095, -0.005, 0.0082, math.pi)], [((-0.012, -0.030), (0.015, -0.030)), ((-0.012, -0.038), (0.015, -0.038)), ((-0.012, -0.046), (0.015, -0.046))], 1.0, 0)
brake = pedal([(-0.041, 0.033), (0.041, 0.033), (0.038, -0.034), (-0.038, -0.034)], [tri(-0.024, 0.013, 0.0094), tri(0.0, 0.013, 0.0094, math.pi), tri(0.024, 0.013, 0.0094), tri(-0.024, -0.011, 0.0094, math.pi), tri(0.0, -0.011, 0.0094), tri(0.024, -0.011, 0.0094, math.pi)], [((-0.028, -0.026), (0.028, -0.026))], 2.0, 0)

# ── the lever: its gate, and the ball that goes along it ─────────────────────
slot = rounded([(-0.006, 0.066), (0.006, 0.066), (0.006, -0.066), (-0.006, -0.066)], 0.0058, 5, True)
plate = [slab(rounded([(-0.034, 0.086), (0.022, 0.086), (0.022, -0.086), (-0.034, -0.086)], 0.012, 6, True), 0.008, -0.004, CARBON, 0.002, [slot])]
plate.append(slab(rounded([(-0.037, 0.089), (0.025, 0.089), (0.025, -0.089), (-0.037, -0.089)], 0.014, 6, True), 0.004, -0.0065, ALU, 0.0012))
plate.append(slab(rounded([(-0.007, 0.067), (0.007, 0.067), (0.007, -0.067), (-0.007, -0.067)], 0.006, 5, True), 0.002, -0.0036, RUBBER, 0.0004))
for x, y in ((-0.028, 0.080), (0.016, 0.080), (-0.028, -0.080), (0.016, -0.080)):
    plate.append(lathe('bolt', [(0.0009, 0.0006), (0.0015, 0.0020), (0.0026, 0.0020), (0.0030, 0.0004)], STEEL, 6, 'Z', (x, y, 0)))
for o in plate:
    o.data.transform(Matrix.Translation((3.0, 0, 0)) @ o.matrix_basis)
    o.matrix_basis = Matrix()
ball = [lathe('ball', [(0.0005, 0.040), (0.008, 0.0392), (0.0148, 0.0350), (0.0186, 0.0270), (0.0188, 0.0185), (0.0160, 0.0105), (0.0120, 0.0060)], VIOLET, 64, 'Z', (4.0, 0, 0)), lathe('collar', [(0.0118, 0.0070), (0.0150, 0.0060), (0.0156, 0.0030), (0.0130, 0.0)], ALU, 64, 'Z', (4.0, 0, 0))]
zz = slab(z, 0.0016, 0.0, PAPER, 0.0004)
zz.data.transform(Matrix.Translation((4.0, 0, 0.0402)) @ Matrix.Diagonal((0.72, 0.72, 1, 1)))
ball.append(zz)

# ── pictures ─────────────────────────────────────────────────────────────────
w = S.world = bpy.data.worlds.new('w')
w.use_nodes = True
nt = w.node_tree
e = nt.nodes.new('ShaderNodeTexEnvironment')
e.image = bpy.data.images.load(HDR)
m, tc = nt.nodes.new('ShaderNodeMapping'), nt.nodes.new('ShaderNodeTexCoord')
m.inputs['Rotation'].default_value = (math.radians(-62), 0, 0.5)
nt.links.new(tc.outputs['Generated'], m.inputs['Vector'])
nt.links.new(m.outputs['Vector'], e.inputs['Vector'])
hs = nt.nodes.new('ShaderNodeHueSaturation')
hs.inputs['Saturation'].default_value = 0.22
nt.links.new(e.outputs['Color'], hs.inputs['Color'])
nt.links.new(hs.outputs['Color'], nt.nodes['Background'].inputs['Color'])
nt.nodes['Background'].inputs['Strength'].default_value = 0.8
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
S.collection.objects.link(cam)
S.camera = cam
lamps = []
for energy, size, col, off in ((1.5, 0.25, (1, 0.85, 0.68), (-0.30, 0.42, 0.45)), (0.7, 0.30, (0.70, 0.80, 1.0), (0.45, 0.1, 0.35))):
    l = bpy.data.lights.new('l', 'AREA')
    l.energy, l.size, l.color = energy, size, col
    o = bpy.data.objects.new('l', l)
    S.collection.objects.link(o)
    lamps.append((o, V(off)))
S.render.engine = 'CYCLES'
S.cycles.samples = 160
S.cycles.use_denoising = True
S.render.film_transparent = True
S.view_settings.view_transform = 'AgX'
S.view_settings.look = 'AgX - Medium High Contrast'
S.render.image_settings.file_format = 'PNG'
S.render.image_settings.color_mode = 'RGBA'
from PIL import Image

for name, x, wide, tall, px in (('wheel', 0.0, 0.40, 0.40, 720), ('gas', 1.0, 0.064, 0.146, 420), ('brake', 2.0, 0.100, 0.086, 420), ('gate', 3.0, 0.076, 0.192, 480), ('ball', 4.0, 0.052, 0.052, 220)):
    top = max(wide, tall)
    S.render.resolution_x, S.render.resolution_y = round(px * wide / top), round(px * tall / top)
    look_from = V((x - (0.006 if name == 'gate' else 0), -0.10, 0.62))
    cam.location = look_from
    cam.rotation_euler = (V((x - (0.006 if name == 'gate' else 0), 0.0 if name != 'wheel' else 0.004, 0)) - look_from).to_track_quat('-Z', 'Y').to_euler()
    cam.data.sensor_fit = 'AUTO'
    cam.data.angle = 2 * math.atan(top / 2 / 0.628)
    for o, off in lamps:
        o.location = V((x, 0, 0)) + off
        o.rotation_euler = (V((x, 0, 0)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    S.render.filepath = f'{OUT}/../ck.png'
    bpy.ops.render.render(write_still=True)
    im = Image.open(f'{OUT}/../ck.png')
    im.save(f'{OUT}/{name}.webp', quality=90, method=6)
    print(name, im.size, im.getbbox())
