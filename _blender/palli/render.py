import bpy, math, os, sys
OUT=os.path.dirname(os.path.abspath(__file__))
args=sys.argv[sys.argv.index('--')+1:]
RES=int(args[0]); SAMPLES=int(args[1]); IDX=[int(a) for a in args[2:]]
ROT={0:(0,0.0),1:(0,0.0),2:(0,0.0),3:(0,0.0),4:(0,0.0),5:(0,0.0),6:(0.55,0.5),7:(0.6,0.4),8:(0,0.0)}
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.engine='CYCLES'
try:
    pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='OPTIX'; pr.get_devices()
    for d in pr.devices: d.use=(d.type=='OPTIX')
    sc.cycles.device='GPU'
except Exception as e:
    print('GPU fail',e); sc.cycles.device='CPU'
sc.cycles.samples=SAMPLES; sc.cycles.use_denoising=False
sc.render.resolution_x=sc.render.resolution_y=RES; sc.render.resolution_percentage=100
sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'
sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
w=bpy.data.worlds.new('w'); w.use_nodes=True; bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(1,1,1,1); bg.inputs[1].default_value=1.0; sc.world=w
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=2.02; co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co)
co.location=(0,-6,0); co.rotation_euler=(math.pi/2,0,0); sc.camera=co
for i in IDX:
    bpy.ops.mesh.primitive_uv_sphere_add(segments=1024,ring_count=512,radius=1.0,location=(0,0,0)); ob=bpy.context.active_object
    bpy.ops.object.shade_smooth()
    rx,rz=ROT[i]; ob.rotation_euler=(rx,0,rz)
    ia=bpy.data.images.load(os.path.join(OUT,f'alb{i}.png')); ia.colorspace_settings.name='sRGB'
    ih=bpy.data.images.load(os.path.join(OUT,f'hgt{i}.png')); ih.colorspace_settings.name='Non-Color'
    m=bpy.data.materials.new('m'); m.use_nodes=True; nt=m.node_tree; pb=nt.nodes['Principled BSDF']
    t=nt.nodes.new('ShaderNodeTexImage'); t.image=ia; nt.links.new(t.outputs[0],pb.inputs['Base Color'])
    pb.inputs['Roughness'].default_value=1.0
    for k in ('Specular IOR Level','Specular'):
        if k in pb.inputs: pb.inputs[k].default_value=0.0
    ob.data.materials.append(m)
    tx=bpy.data.textures.new('t','IMAGE'); tx.image=ih
    dm=ob.modifiers.new('d','DISPLACE'); dm.texture=tx; dm.texture_coords='UV'; dm.strength=0.10; dm.mid_level=0.5
    sc.render.filepath=os.path.join(OUT,f'r{i}.png'); bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(ob,do_unlink=True)
open(os.path.join(OUT,'done_'+'_'.join(map(str,IDX))+'.txt'),'w').write('ok')
