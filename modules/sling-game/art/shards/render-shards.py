# Angry Kremlinsi killud: Voronoi murru mallid (templates.json) -> 3D tükid paksuse, kaldserva ja valgusega.
# Käivita taustal: blender -b --factory-startup -P render-shards.py -- <kaust>
# Kaustas peavad olema templates.json ja glass-tex.png, wood-tex.png, stone-tex.png.
# Väljund: <kaust>/out/<mall>_<nr>.png, iga pilt on terve malli kaader (3 px ühiku kohta).
import bpy, json, os, sys, math, random
D = sys.argv[sys.argv.index('--') + 1]
ONLY = sys.argv[sys.argv.index('--') + 2:]  # valikuliselt mallide nimed
OUT = os.path.join(D, 'out'); os.makedirs(OUT, exist_ok=True)
T = json.load(open(os.path.join(D, 'templates.json')))
PX, M, THICK, BEV = 3, 12, 16, 2.6
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
try:
    pr = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
        try:
            pr.compute_device_type = t; pr.get_devices()
            if any(d.type == t for d in pr.devices):
                for d in pr.devices: d.use = True
                sc.cycles.device = 'GPU'; break
        except Exception: pass
except Exception as e: print('GPU fail', e)
sc.cycles.samples = 48
try: sc.cycles.use_denoising = True
except Exception: pass
sc.render.film_transparent = True
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'
cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); cam.location = (0, 0, 100); sc.camera = cam
w = bpy.data.worlds.new('w'); sc.world = w
try: w.use_nodes = True
except Exception: pass
bg = w.node_tree.nodes.get('Background')
if bg: bg.inputs[1].default_value = 0.3
sd = bpy.data.lights.new('sun', 'SUN'); sd.energy = 4.5; sd.angle = math.radians(8)
sun = bpy.data.objects.new('sun', sd); sc.collection.objects.link(sun)
sun.rotation_euler = (math.radians(38), math.radians(-30), 0)   # valgus ülevalt vasakult

def imgtex(nt, mat, rot):
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1/256, 1/256, 1/256)
    mp.inputs['Rotation'].default_value = (0, 0, math.pi/2 if rot else 0)
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = bpy.data.images.load(os.path.join(D, mat + '-tex.png'))
    tx.extension = 'REPEAT'
    nt.links.new(tc.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], tx.inputs[0])
    return tx

def material(mat, rot):
    m = bpy.data.materials.new(mat); m.use_nodes = True; nt = m.node_tree
    out = nt.nodes['Material Output']; pb = nt.nodes['Principled BSDF']
    tx = imgtex(nt, mat, rot)
    nt.links.new(tx.outputs['Color'], pb.inputs['Base Color'])
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Distance'].default_value = 1.5
    bump.inputs['Strength'].default_value = {'glass': 0.15, 'wood': 0.35, 'stone': 0.6}[mat]
    nt.links.new(tx.outputs['Color'], bump.inputs['Height']); nt.links.new(bump.outputs[0], pb.inputs['Normal'])
    pb.inputs['Roughness'].default_value = {'glass': 0.06, 'wood': 0.7, 'stone': 0.85}[mat]
    if mat == 'glass':
        for k in ('Specular IOR Level', 'Specular'):
            if k in pb.inputs: pb.inputs[k].default_value = 1.0
        tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mix = nt.nodes.new('ShaderNodeMixShader')
        lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = 0.6
        mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = 0.12; mr.inputs['To Max'].default_value = 1.0
        nt.links.new(lw.outputs['Facing'], mr.inputs[0]); nt.links.new(mr.outputs[0], mix.inputs[0])
        nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(pb.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs['Surface'])
    return m

def prism(poly, m, rng):
    n = len(poly)
    vs = [(x, -y, 0) for x, y in poly] + [(x, -y, -THICK) for x, y in poly]
    fs = [tuple(range(n)), tuple(range(2*n-1, n-1, -1))] + [(i, (i+1) % n, n + (i+1) % n, n + i) for i in range(n)]
    me = bpy.data.meshes.new('p'); me.from_pydata(vs, [], fs); me.validate(); me.update()
    import bmesh as _b
    bm0 = _b.new(); bm0.from_mesh(me); _b.ops.triangulate(bm0, faces=[f for f in bm0.faces if len(f.verts) > 4]); bm0.to_mesh(me); bm0.free()
    # normaalid väljapoole: ülemine tahk +z
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new('p', me); sc.collection.objects.link(ob); me.materials.append(m)
    bv = ob.modifiers.new('b', 'BEVEL'); bv.width = {'glass': 0.9, 'wood': 1.4, 'stone': 1.8}[m.name.split('.')[0]]; bv.segments = 2; bv.limit_method = 'ANGLE'; bv.angle_limit = math.radians(50)
    
    cx = sum(p[0] for p in poly)/n; cy = -sum(p[1] for p in poly)/n
    # väike kalle ümber keskpunkti, et tahud püüaksid valgust eri moodi (pivot = origin objekti nihutamisega)
    me.transform(__import__('mathutils').Matrix.Translation((-cx, -cy, 0)))
    ob.location = (cx, cy, 0)
    ob.rotation_euler = (math.radians(rng.uniform(-6, 6)), math.radians(rng.uniform(-6, 6)), 0)
    return ob

for key, t in T.items():
    if ONLY and key not in ONLY: continue
    mat, kind = key.split('_'); W, H = t['w'], t['h']
    cd.ortho_scale = max(W, H) + 2*M
    sc.render.resolution_x = (W + 2*M) * PX; sc.render.resolution_y = (H + 2*M) * PX; sc.render.resolution_percentage = 100
    m = material(mat, mat == 'wood' and kind == 'long')
    rng = random.Random(hash(key) & 0xffff)
    for i, poly in enumerate(t.get('render') or t['pieces']):
        ob = prism(poly, m, rng)
        sc.render.filepath = os.path.join(OUT, '%s_%d.png' % (key, i))
        bpy.ops.render.render(write_still=True)
        bpy.data.objects.remove(ob, do_unlink=True)
    print('DONE', key, flush=True)
open(os.path.join(OUT, 'done.txt'), 'w').write('ok')
