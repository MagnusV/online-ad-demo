# Ragulka: vallutatud tankitorn, harud kahest tankitorust, sinikollane teip ja kaabliköidikud, kett traktori haakesse.
# Käivita: python3.11 (bpy) make-sling.py <väljundkaust>   ->  sling-back.png (kõik peale eesmise haru), sling-front.png (eesmine haru)
# Teljestik: Blender X = maailma x (px), Z = kõrgus maast (px), Y = sügavus. Ragulka ankur on x=260, kõrgus 150.
import bpy, bmesh, math, sys, os, random
from mathutils import Vector
OUT = sys.argv[-1] if len(sys.argv) > 1 and not sys.argv[-1].endswith('.py') else 'out'
os.makedirs(OUT, exist_ok=True)
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
X0, X1, Z0, Z1, PX = -260, 360, -10, 260, 2          # renderdatav ala maailmas ja pikslit ühiku kohta
# ---------- materjalid ----------
def mat(name, col, rough=0.6, metal=0.0, noise=0.0, ncol=None, nscale=0.05):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; pb = nt.nodes['Principled BSDF']
    pb.inputs['Base Color'].default_value = (*col, 1); pb.inputs['Roughness'].default_value = rough; pb.inputs['Metallic'].default_value = metal
    if noise:
        tc = nt.nodes.new('ShaderNodeTexCoord'); nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = nscale; nz.inputs['Detail'].default_value = 8
        ramp = nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color = (*col, 1); ramp.color_ramp.elements[1].color = (*(ncol or col), 1)
        ramp.color_ramp.elements[0].position = 0.45; ramp.color_ramp.elements[1].position = 0.75
        nt.links.new(tc.outputs['Object'], nz.inputs['Vector']); nt.links.new(nz.outputs['Fac'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], pb.inputs['Base Color'])
        bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.25; nt.links.new(nz.outputs['Fac'], bump.inputs['Height']); nt.links.new(bump.outputs['Normal'], pb.inputs['Normal'])
    return m
OLIVE = mat('olive', (0.20, 0.22, 0.12), 0.75, 0.2, 1, (0.30, 0.17, 0.08), 0.06)      # roheline värv, roostes
STEEL = mat('steel', (0.18, 0.18, 0.17), 0.45, 0.8, 1, (0.32, 0.18, 0.09), 0.09)      # toru teras, rooste
WELD = mat('weld', (0.12, 0.11, 0.10), 0.5, 0.7, 1, (0.35, 0.22, 0.12), 0.4)
BLUE = mat('blue', (0.0, 0.12, 0.55), 0.45, 0.0)
YELL = mat('yell', (1.0, 0.70, 0.0), 0.45, 0.0)
BLACK = mat('black', (0.02, 0.02, 0.02), 0.5)
TRAC = mat('tractor', (0.10, 0.22, 0.42), 0.55, 0.1, 1, (0.20, 0.16, 0.12), 0.03)   # pleekinud sinine traktor
RED = mat('red', (0.45, 0.05, 0.03), 0.5, 0.1, 1, (0.2, 0.1, 0.05), 0.08)
TIRE = mat('tire', (0.03, 0.03, 0.03), 0.9, 0.0, 1, (0.12, 0.09, 0.06), 0.1)
GLASS = mat('glass', (0.05, 0.08, 0.1), 0.1, 0.3)
CHAIN = mat('chain', (0.25, 0.24, 0.22), 0.4, 0.9, 1, (0.35, 0.2, 0.1), 0.3)
def link(o, m, bevel=0):
    o.data.materials.append(m)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'
    for p in o.data.polygons: p.use_smooth = True
    return o
def cyl(p0, p1, r, m, verts=24, name='c'):
    p0, p1 = Vector(p0), Vector(p1); d = p1 - p0
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d.length, location=(p0 + p1) / 2)
    o = bpy.context.active_object; o.name = name
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    return link(o, m, 0.8)
def box(c, s, m, name='b', bevel=2):
    bpy.ops.mesh.primitive_cube_add(location=c); o = bpy.context.active_object; o.name = name; o.scale = (s[0] / 2, s[1] / 2, s[2] / 2)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return link(o, m, bevel)
def torus(c, R, r, m, rot=(0, 0, 0), name='t'):
    bpy.ops.mesh.primitive_torus_add(location=c, major_radius=R, minor_radius=r, major_segments=24, minor_segments=8, rotation=rot)
    o = bpy.context.active_object; o.name = name; return link(o, m)
def tape(p0, p1, r, at, width, m, name):
    p0, p1 = Vector(p0), Vector(p1); c = p0 + (p1 - p0) * at; d = (p1 - p0).normalized()
    return cyl(c - d * width / 2, c + d * width / 2, r, m, 24, name)
FRONT = []
# ---------- tankitorn ----------
bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1, location=(255, 0, 0))
t = bpy.context.active_object; t.scale = (82, 62, 52); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
bm = bmesh.new(); bm.from_mesh(t.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 8), plane_no=(0, 0, 1), clear_inner=True)
bm.to_mesh(t.data); bm.free(); link(t, OLIVE)
cyl((255, 0, 0), (255, 0, 12), 86, OLIVE, 48, 'ring')
cyl((282, 10, 48), (282, 10, 56), 14, OLIVE, 24, 'luuk')                                   # luuk
cyl((285, 10, 56), (285, 10, 62), 9, OLIVE, 24, 'kupli')
# reaktiivsoomuse klotsid: rida kupli esiküljel, igaüks pinna normaali suunas
for k in range(9):
    x = 190 + k * 16
    if abs(x - 260) < 20: continue
    for zz in (20, 36):
        u = (x - 255) / 82; v = zz / 52; q = max(0.05, 1 - u * u - v * v); yy = -62 * math.sqrt(q)
        nrm = Vector((u / 82, yy / (62 * 62), v / 52)).normalized()
        b = box((x, yy - 3, zz), (14, 7, 12), OLIVE, 'era', 1)
        b.rotation_mode = 'QUATERNION'; b.rotation_quaternion = Vector((0, -1, 0)).rotation_difference(nrm)
# suitsugranaadiheitjad
for k in range(3):
    cyl((190 + k * 7, -20, 40), (184 + k * 7, -30, 52), 3, STEEL, 12, 'suits%d' % k)
    cyl((330 - k * 7, -20, 40), (336 - k * 7, -30, 52), 3, STEEL, 12, 'suitsb%d' % k)
box((215, 0, 30), (22, 70, 18), OLIVE, 'kast'); box((300, -30, 26), (20, 16, 14), OLIVE, 'kast2')   # kastid torni küljel
# kahurimask ja püstine toru (ragulka post)
box((260, 0, 52), (34, 30, 14), OLIVE, 'mask')
cyl((260, 0, 52), (260, 0, 101), 7.5, STEEL, 28, 'post')
cyl((260, 0, 70), (260, 0, 84), 10, STEEL, 28, 'eemaldaja')                                # suitsueemaldaja
box((260, 0, 101), (34, 22, 9), WELD, 'plaat')                                             # keevitatud plaat
# harud
TIP_B, TIP_F = (282, 8, 156), (238, -8, 156)
for tip, nm, front in [(TIP_B, 'harB', False), (TIP_F, 'harF', True)]:
    base = (260 + (tip[0] - 260) * 0.12, tip[1], 104)
    objs = [cyl(base, tip, 6, STEEL, 24, nm), cyl((tip[0] - (tip[0] - 260) * 0.08, tip[1], tip[2] - 7), tip, 7.5, STEEL, 24, nm + 'suu')]
    objs.append(tape(base, tip, 6.8, 0.30, 7, BLUE, nm + 't1')); objs.append(tape(base, tip, 6.8, 0.30 + 0.13, 7, YELL, nm + 't2'))
    objs.append(tape(base, tip, 6.6, 0.68, 2.2, BLACK, nm + 'zip'))                       # kaabliköidik
    # keevisõmblus haru alguses
    objs.append(torus(base, 6.5, 2.0, WELD, (0, 0, 0), nm + 'keevis'))
    if front: FRONT.extend(objs)
# teip ka postil
tape((260, 0, 52), (260, 0, 101), 8.3, 0.75, 6, YELL, 'pt1'); tape((260, 0, 52), (260, 0, 101), 8.3, 0.86, 5, BLUE, 'pt2')
# ---------- kett tornist traktori haakesse ----------
A, B, sag = Vector((180, -12, 18)), Vector((40, -12, 42)), 20
n = 22
for i in range(n + 1):
    k = i / n; p = A + (B - A) * k; p.z -= sag * 4 * k * (1 - k)
    rot = (0, math.radians(90 if i % 2 else 0), math.atan2((B - A).z, (B - A).x))
    torus(p, 4.2, 1.3, CHAIN, (math.radians(90) if i % 2 else 0, 0, 0), 'kett%d' % i)
# ---------- traktor (näoga vasakule, tagaosa ja haake ragulka poole) ----------
box((-75, 0, 72), (230, 56, 36), TRAC, 'raam', 3)                                          # raam
box((-150, 0, 108), (110, 48, 40), TRAC, 'kapott', 5)                                     # mootorikapott
box((-15, 0, 150), (78, 66, 104), TRAC, 'kabiin', 4)                                      # kabiin
box((-15, -34, 162), (62, 2, 62), GLASS, 'aken'); box((-15, 34, 162), (62, 2, 62), GLASS, 'aken2')
box((-15, 0, 206), (90, 76, 8), TRAC, 'katus', 3)
cyl((-118, -20, 128), (-118, -20, 190), 4, BLACK, 16, 'korsten')
for side in (-1, 1):
    cyl((5, side * 30, 62), (5, side * 52, 62), 62, TIRE, 40, 'tagaratas%d' % side)       # tagaratas
    cyl((5, side * 52, 62), (5, side * 54, 62), 28, RED, 32, 'rumm%d' % side)
    cyl((-175, side * 22, 34), (-175, side * 38, 34), 34, TIRE, 32, 'esiratas%d' % side)
    cyl((-175, side * 38, 34), (-175, side * 40, 34), 16, RED, 24, 'esirumm%d' % side)
box((52, -12, 42), (30, 10, 8), STEEL, 'haak')
for k in range(30):                                                           # tagaratta mustri klotsid (kalasaba)
    a = k / 30 * math.pi * 2; cx, cz = 5 + math.cos(a) * 61, 62 + math.sin(a) * 61
    b = box((cx, -48, cz), (9, 12, 4), TIRE, 'lug%d' % k, 1); b.rotation_euler = (math.radians(25 if k % 2 else -25), a, 0)
for k in range(20):
    a = k / 20 * math.pi * 2; cx, cz = -175 + math.cos(a) * 33.5, 34 + math.sin(a) * 33.5
    b = box((cx, -36, cz), (6, 8, 3), TIRE, 'flug%d' % k, 1); b.rotation_euler = (0, a, 0)
# porilaud tagaratta kohal (poolring)
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=72, depth=30, end_fill_type='NOTHING', location=(5, 0, 62), rotation=(math.radians(90), 0, 0))
f = bpy.context.active_object; bm = bmesh.new(); bm.from_mesh(f.data)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 1, 0), clear_inner=True)
bm.to_mesh(f.data); bm.free(); sol = f.modifiers.new('s', 'SOLIDIFY'); sol.thickness = 4; link(f, TRAC)
box((-207, 0, 100), (6, 40, 30), BLACK, 'vore', 1)
for k in range(5): box((-211, 0, 88 + k * 6), (2, 40, 2), STEEL, 'vorel%d' % k, 0)
cyl((-200, -26, 122), (-212, -26, 122), 7, STEEL, 16, 'tuli'); cyl((-212, -26, 122), (-213, -26, 122), 5.5, mat('lamp', (1, 0.95, 0.7), 0.2), 16, 'tuli2')
cyl((-118, -20, 190), (-118, -20, 196), 6, BLACK, 16, 'korstnamyts')
# ---------- valgus, kaamera, varjupüüdja ----------
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0.35
sd = bpy.data.lights.new('sun', 'SUN'); sd.energy = 4.2; sd.angle = math.radians(4)
sun = bpy.data.objects.new('sun', sd); sc.collection.objects.link(sun)
sun.rotation_mode = 'QUATERNION'; sun.rotation_quaternion = Vector((0.55, 0.55, -0.62)).normalized().to_track_quat('-Z', 'Y')   # valgus ülevalt vasakult ja eest
fd = bpy.data.lights.new('fill', 'SUN'); fd.energy = 0.6; fill = bpy.data.objects.new('fill', fd); sc.collection.objects.link(fill)
fill.rotation_mode = 'QUATERNION'; fill.rotation_quaternion = Vector((-0.6, 0.6, -0.2)).normalized().to_track_quat('-Z', 'Y')
bpy.ops.mesh.primitive_plane_add(size=2000, location=(0, 0, 0)); pl = bpy.context.active_object; pl.is_shadow_catcher = True
cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cd.ortho_scale = (X1 - X0)
cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
cam.location = ((X0 + X1) / 2, -600, (Z0 + Z1) / 2); cam.rotation_euler = (math.radians(90), 0, 0)
sc.render.resolution_x = (X1 - X0) * PX; sc.render.resolution_y = (Z1 - Z0) * PX; sc.render.resolution_percentage = 100
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 48
try: sc.cycles.use_denoising = True
except Exception: pass
sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
# pass 1: tagumine kiht (kõik peale eesmise haru)
for o in FRONT: o.hide_render = True
sc.render.filepath = os.path.join(OUT, 'sling-back.png'); bpy.ops.render.render(write_still=True)
# pass 2: ainult eesmine haru (teised nähtamatud, aga varjud jäävad)
for o in bpy.data.objects:
    if o.type == 'MESH' and o not in FRONT and o != pl: o.visible_camera = False
for o in FRONT: o.hide_render = False
pl.hide_render = True
sc.render.filepath = os.path.join(OUT, 'sling-front.png'); bpy.ops.render.render(write_still=True)
print('VALMIS', X0, X1, Z0, Z1, PX)
