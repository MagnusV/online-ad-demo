# Angry Kremlinsi plokkide tekstuurid (klaas, puit, kivi): korduv tekstuur, 9-slice raam, 3 prao järku.
# Käivita taustal (sinu avatud faili ei puutu):
#   blender -b --factory-startup --python make-textures.py -- <väljundkaust>
# Seejärel teisenda webp-ks ja pane kausta img/ (vt README.md, osa "Plokkide pildid").

import bpy, numpy as np, os, sys, math
OUT = sys.argv[sys.argv.index('--') + 1]
os.makedirs(OUT, exist_ok=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'; sc.cycles.samples = 24; sc.cycles.use_denoising = False
sc.render.resolution_x = sc.render.resolution_y = 512; sc.render.resolution_percentage = 100
sc.render.film_transparent = True
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cd.ortho_scale = 1.0
cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); cam.location = (0, 0, 5); sc.camera = cam
w = bpy.data.worlds.new('w'); sc.world = w
try:
    w.use_nodes = True
except Exception:
    pass
bg = w.node_tree.nodes.get('Background')
if bg: bg.inputs[1].default_value = 0.35

def plane():
    me = bpy.data.meshes.new('pl'); me.from_pydata([(-.5,-.5,0),(.5,-.5,0),(.5,.5,0),(-.5,.5,0)], [], [(0,1,2,3)])
    ob = bpy.data.objects.new('pl', me); sc.collection.objects.link(ob); return ob

def clear():
    for o in list(bpy.data.objects):
        if o.name != 'cam': bpy.data.objects.remove(o, do_unlink=True)

def node(nt, t, **kw):
    n = nt.nodes.new(t)
    for k, v in kw.items(): setattr(n, k, v)
    return n

def ramp(nt, cols):
    r = node(nt, 'ShaderNodeValToRGB'); el = r.color_ramp.elements
    el[0].position, el[0].color = cols[0][0], cols[0][1] + (1,)
    el[1].position, el[1].color = cols[-1][0], cols[-1][1] + (1,)
    for p, c in cols[1:-1]:
        e = el.new(p); e.color = c + (1,)
    return r

def emis_mat(build, alpha=1.0):
    m = bpy.data.materials.new('m'); m.use_nodes = True; nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    out = node(nt, 'ShaderNodeOutputMaterial'); tc = node(nt, 'ShaderNodeTexCoord')
    col, fac = build(nt, tc.outputs['Object'])
    em = node(nt, 'ShaderNodeEmission'); nt.links.new(col, em.inputs['Color'])
    tr = node(nt, 'ShaderNodeBsdfTransparent'); mx = node(nt, 'ShaderNodeMixShader')
    if fac is None:
        mx.inputs[0].default_value = alpha
    else:
        nt.links.new(fac, mx.inputs[0])
    nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs['Surface'])
    return m

def render_arr(path):
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path); a = np.array(img.pixels[:], dtype=np.float32).reshape(img.size[1], img.size[0], 4)
    bpy.data.images.remove(img); return a

def save(a, path, size):
    h, wd = a.shape[:2]
    img = bpy.data.images.new('o', wd, h, alpha=True); img.pixels.foreach_set(np.ascontiguousarray(a, dtype=np.float32).ravel())
    img.scale(size, size); img.filepath_raw = path; img.file_format = 'PNG'; img.save(); bpy.data.images.remove(img)

def seamless(a):
    # pool nihkega koopia, segatud nii, et servad tulevad nihutatud pildist (ilma õmbluseta)
    h, wd = a.shape[:2]; r = np.roll(np.roll(a, h // 2, 0), wd // 2, 1)
    t = np.sin(np.linspace(0, math.pi, wd)) ; m = np.outer(np.sin(np.linspace(0, math.pi, h)), t)[..., None]
    m = np.clip(m * 1.6, 0, 1)
    return a * m + r * (1 - m)

C = {
  'glass': dict(cols=[(0.0, (0.55, 0.78, 0.9)), (0.5, (0.7, 0.88, 0.97)), (1.0, (0.92, 0.98, 1.0))], alpha=0.72, crack=(0.97, 0.99, 1.0), frame=(0.55, 0.8, 0.92)),
  'wood':  dict(cols=[(0.25, (0.48, 0.29, 0.13)), (0.5, (0.66, 0.44, 0.22)), (0.75, (0.79, 0.57, 0.31))], alpha=1.0, crack=(0.18, 0.1, 0.04), frame=(0.6, 0.38, 0.17)),
  'stone': dict(cols=[(0.3, (0.26, 0.27, 0.3)), (0.5, (0.44, 0.45, 0.48)), (0.68, (0.62, 0.63, 0.66))], alpha=1.0, crack=(0.12, 0.12, 0.14), frame=(0.5, 0.52, 0.55)),
}

def tex_build(mat):
    def b(nt, co):
        if mat == 'glass':
            wv = node(nt, 'ShaderNodeTexWave', wave_type='BANDS', bands_direction='DIAGONAL'); wv.inputs['Scale'].default_value = 1.6; wv.inputs['Distortion'].default_value = 1.5
            nt.links.new(co, wv.inputs['Vector']); f = wv.outputs['Fac']
        elif mat == 'wood':
            # pikad kiud: müra venitatud süü suunas (y), lisaks harv aastarõngaste laine
            mp = node(nt, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = (14, 1.2, 1); nt.links.new(co, mp.inputs['Vector'])
            ns = node(nt, 'ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 3; ns.inputs['Detail'].default_value = 8; ns.inputs['Roughness'].default_value = 0.6; nt.links.new(mp.outputs[0], ns.inputs['Vector'])
            wv = node(nt, 'ShaderNodeTexWave', wave_type='BANDS', bands_direction='X'); wv.inputs['Scale'].default_value = 2.2; wv.inputs['Distortion'].default_value = 3; wv.inputs['Detail'].default_value = 2
            nt.links.new(co, wv.inputs['Vector'])
            mx = node(nt, 'ShaderNodeMix', data_type='FLOAT'); mx.inputs['Factor'].default_value = 0.3
            nt.links.new(ns.outputs['Fac'], mx.inputs['A']); nt.links.new(wv.outputs['Fac'], mx.inputs['B']); f = mx.outputs['Result']
        else:
            # graniit: peen täpiline müra + suuremad laigud
            n1 = node(nt, 'ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 40; n1.inputs['Detail'].default_value = 10; n1.inputs['Roughness'].default_value = 0.75; nt.links.new(co, n1.inputs['Vector'])
            n2 = node(nt, 'ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 4; n2.inputs['Detail'].default_value = 3; nt.links.new(co, n2.inputs['Vector'])
            mx = node(nt, 'ShaderNodeMix', data_type='FLOAT'); mx.inputs['Factor'].default_value = 0.35
            nt.links.new(n1.outputs['Fac'], mx.inputs['A']); nt.links.new(n2.outputs['Fac'], mx.inputs['B']); f = mx.outputs['Result']
        r = ramp(nt, C[mat]['cols']); nt.links.new(f, r.inputs['Fac']); return r.outputs['Color'], None
    return b

def crack_build(mat, stage):
    def b(nt, co):
        # pragude võrk: voronoi servad, moonutatud müraga, piiratud raadiusega löögikoha ümber
        ns = node(nt, 'ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 6; nt.links.new(co, ns.inputs['Vector'])
        dv = node(nt, 'ShaderNodeVectorMath', operation='MULTIPLY_ADD'); nt.links.new(ns.outputs['Color'], dv.inputs[0]); dv.inputs[1].default_value = (0.08, 0.08, 0.08); nt.links.new(co, dv.inputs[2])
        vo = node(nt, 'ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); vo.inputs['Scale'].default_value = [4.5, 6, 7.5][stage]
        if mat == 'wood':
            mp = node(nt, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = (3.2, 0.35, 1); nt.links.new(dv.outputs[0], mp.inputs['Vector']); nt.links.new(mp.outputs[0], vo.inputs['Vector'])
        else:
            nt.links.new(dv.outputs[0], vo.inputs['Vector'])
        ln = node(nt, 'ShaderNodeMapRange'); nt.links.new(vo.outputs['Distance'], ln.inputs[0]); ln.inputs[1].default_value = 0.0; ln.inputs[2].default_value = 0.035 + 0.01 * stage; ln.inputs[3].default_value = 1; ln.inputs[4].default_value = 0
        pt = node(nt, 'ShaderNodeVectorMath', operation='DISTANCE'); nt.links.new(co, pt.inputs[0]); pt.inputs[1].default_value = (-0.08, 0.06, 0)
        rr = node(nt, 'ShaderNodeMapRange'); nt.links.new(pt.outputs['Value'], rr.inputs[0]); rr.inputs[1].default_value = [0.12, 0.28, 0.5][stage]; rr.inputs[2].default_value = [0.26, 0.45, 0.75][stage]; rr.inputs[3].default_value = 1; rr.inputs[4].default_value = 0
        mul = node(nt, 'ShaderNodeMath', operation='MULTIPLY'); nt.links.new(ln.outputs[0], mul.inputs[0]); nt.links.new(rr.outputs[0], mul.inputs[1])
        rgb = node(nt, 'ShaderNodeRGB'); rgb.outputs[0].default_value = C[mat]['crack'] + (1,)
        return rgb.outputs[0], mul.outputs[0]
    return b

files = []
for mat in ['glass', 'wood', 'stone']:
    clear(); p = plane(); p.data.materials.append(emis_mat(tex_build(mat), C[mat]['alpha']))
    a = render_arr(os.path.join(OUT, '_r.png')); a = seamless(a)
    save(a, os.path.join(OUT, f'{mat}-tex.png'), 256); files.append(f'{mat}-tex.png')
    for st in range(3):
        clear(); p = plane(); p.data.materials.append(emis_mat(crack_build(mat, st)))
        a = render_arr(os.path.join(OUT, '_r.png')); save(a, os.path.join(OUT, f'{mat}-crack-{st + 1}.png'), 256); files.append(f'{mat}-crack-{st + 1}.png')
    # raam: faasiga kast ülevalt, valgus vasakult ülevalt, keskosa läbipaistvaks (9-slice)
    clear()
    me = bpy.data.meshes.new('box'); s = 0.5
    v = [(x, y, z) for z in (0, 0.08) for y in (-s, s) for x in (-s, s)]
    me.from_pydata(v, [], [(0,1,3,2),(4,6,7,5),(0,4,5,1),(1,5,7,3),(3,7,6,2),(2,6,4,0)])
    box = bpy.data.objects.new('box', me); sc.collection.objects.link(box)
    bv = box.modifiers.new('bv', 'BEVEL'); bv.width = 0.055; bv.segments = 4; bv.limit_method = 'NONE'
    m = bpy.data.materials.new('fm'); m.use_nodes = True; bs = m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = C[mat]['frame'] + (1,); bs.inputs['Roughness'].default_value = 0.45
    box.data.materials.append(m)
    ld = bpy.data.lights.new('sun', 'SUN'); ld.energy = 3.2; ld.angle = 0.2
    sun = bpy.data.objects.new('sun', ld); sc.collection.objects.link(sun); sun.rotation_euler = (math.radians(38), math.radians(-28), 0)
    a = render_arr(os.path.join(OUT, '_r.png'))
    b = 64; a[b:-b, b:-b, 3] = 0   # 512 px pildil 64 = 96 px pildil 12 (raami laius)
    if mat == 'glass': a[..., 3] *= 0.9
    save(a, os.path.join(OUT, f'{mat}-frame.png'), 96); files.append(f'{mat}-frame.png')
os.remove(os.path.join(OUT, '_r.png'))
print('VALMIS', ','.join(files))
