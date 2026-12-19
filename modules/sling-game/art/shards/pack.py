# Kildude atlas: <mat>-shards.webp (2 px ühiku kohta) + andmed mootorisse (shards.js)
import json, os
from PIL import Image
S='/mnt/user-data/uploads/online_ad/_blender/killud/out/'; T=json.load(open('templates.json'))
PX, M, PA = 3, 12, 2
def centroid(p):
    a=cx=cy=0
    for i in range(len(p)):
        x0,y0=p[i]; x1,y1=p[(i+1)%len(p)]; c=x0*y1-x1*y0; a+=c; cx+=(x0+x1)*c; cy+=(y0+y1)*c
    a/=2; return cx/(6*a), cy/(6*a)
data={}; os.makedirs('img',exist_ok=True)
for mat in ['glass','wood','stone']:
    sprites=[]
    for kind in ['sq','long']:
        t=T[mat+'_'+kind]
        for i,poly in enumerate(t['pieces']):
            im=Image.open(S+f'{mat}_{kind}_{i}.png').convert('RGBA'); bb=im.getchannel('A').point(lambda v:255 if v>6 else 0).getbbox()
            x0,y0,x1,y1=bb; x0=max(0,x0-2); y0=max(0,y0-2); x1=min(im.width,x1+2); y1=min(im.height,y1+2)
            cr=im.crop((x0,y0,x1,y1)); sw=max(1,round(cr.width*PA/PX)); sh=max(1,round(cr.height*PA/PX))
            # premultiplied vähendus (ilma servahalota)
            import numpy as np
            a=np.asarray(cr).astype(np.float32); al=a[...,3:4]/255; pm=Image.fromarray(np.concatenate([a[...,:3]*al,a[...,3:4]],-1).clip(0,255).astype(np.uint8),'RGBA').resize((sw,sh),Image.LANCZOS)
            b=np.asarray(pm).astype(np.float32); al=np.maximum(b[...,3:4]/255,1e-4); sp=Image.fromarray(np.concatenate([b[...,:3]/al,b[...,3:4]],-1).clip(0,255).astype(np.uint8),'RGBA')
            cx,cy=centroid(poly)
            ox=x0/PX-(t['w']/2+M)-cx; oy=y0/PX-(t['h']/2+M)-cy
            sprites.append((kind,sp,[round(cx,2),round(cy,2),round(ox,2),round(oy,2),round(cr.width/PX,2),round(cr.height/PX,2)],[v for pt in poly for v in (round(pt[0]-cx,2),round(pt[1]-cy,2))]))
    # riiulpakkimine, laius 512
    AW=512; x=y=rh=0; pos=[]
    for s in sorted(range(len(sprites)),key=lambda i:-sprites[i][1].height):
        sp=sprites[s][1]
        if x+sp.width+2>AW: x=0; y+=rh+2; rh=0
        pos.append((s,x,y)); x+=sp.width+2; rh=max(rh,sp.height)
    atlas=Image.new('RGBA',(AW,y+rh),(0,0,0,0)); P={}
    for s,ax,ay in pos: atlas.alpha_composite(sprites[s][1],(ax,ay)); P[s]=(ax,ay)
    atlas.save(f'img/{mat}-shards.webp',quality=88,method=6); atlas.save(f'img/{mat}-shards.png')
    d={}
    for i,(kind,sp,meta,poly) in enumerate(sprites):
        t=T[mat+'_'+kind]; d.setdefault(kind,{'w':t['w'],'h':t['h'],'p':[]})['p'].append(meta+[P[i][0],P[i][1],sp.width,sp.height,poly])
    data[mat]=d
    print(mat,atlas.size,os.path.getsize(f'img/{mat}-shards.webp'))
js=json.dumps(data,separators=(',',':'))
open('shards.js','w').write(js)
print(len(js))
