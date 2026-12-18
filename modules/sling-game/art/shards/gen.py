# Murru mallid: igale materjalile ruut (100x100) ja pikk (240x60) plokk, Voronoi rakud.
import json, math, random
def clip(poly, a, b, c):  # hoia punktid, kus a*x+b*y<=c
    out=[]; n=len(poly)
    for i in range(n):
        p=poly[i]; q=poly[(i+1)%n]
        fp=a*p[0]+b*p[1]-c; fq=a*q[0]+b*q[1]-c
        if fp<=0: out.append(p)
        if fp*fq<0:
            t=fp/(fp-fq); out.append((p[0]+t*(q[0]-p[0]), p[1]+t*(q[1]-p[1])))
    return out
def cells(W,H,seeds,sx=1.0):
    res=[]
    for i,s in enumerate(seeds):
        poly=[(-W/2,-H/2),(W/2,-H/2),(W/2,H/2),(-W/2,H/2)]
        for j,t in enumerate(seeds):
            if i==j: continue
            # anisotroopne kaugus: x jagatud sx-ga (puidu pinnud piki x)
            ax=(t[0]-s[0])/sx**2; ay=(t[1]-s[1])
            mx=(s[0]+t[0])/2; my=(s[1]+t[1])/2
            poly=clip(poly, ax, ay, ax*mx+ay*my)
            if len(poly)<3: break
        if len(poly)>=3: res.append(poly)
    return res
def area(p): return abs(sum(p[i][0]*p[(i+1)%len(p)][1]-p[(i+1)%len(p)][0]*p[i][1] for i in range(len(p))))/2
def shrink(p,d):
    cx=sum(x for x,_ in p)/len(p); cy=sum(y for _,y in p)/len(p)
    out=[]
    for x,y in p:
        dx,dy=x-cx,y-cy; l=math.hypot(dx,dy) or 1; k=max(0.3,(l-d)/l); out.append((cx+dx*k,cy+dy*k))
    return out
def simplify(p,tol=1.5):
    q=[]
    for x,y in p:
        if not q or math.hypot(x-q[-1][0],y-q[-1][1])>tol: q.append((x,y))
    if len(q)>3 and math.hypot(q[0][0]-q[-1][0],q[0][1]-q[-1][1])<tol: q.pop()
    return q
T={}
R=random.Random(7)
def seeds_uniform(W,H,n,jit=0.35):
    cols=max(1,round(math.sqrt(n*W/H))); rows=max(1,math.ceil(n/cols)); s=[]
    for r in range(rows):
        for c in range(cols):
            if len(s)>=n: break
            s.append(((c+0.5+R.uniform(-jit,jit))*W/cols-W/2,(r+0.5+R.uniform(-jit,jit))*H/rows-H/2))
    return s
def seeds_glass(W,H,n):  # löögipunkti ümber tihedamad, kiirjad killud
    cx,cy=R.uniform(-W*0.15,W*0.15),R.uniform(-H*0.15,H*0.15); s=[(cx,cy)]
    for i in range(n-1):
        a=i/(n-1)*2*math.pi+R.uniform(-0.25,0.25); rr=R.uniform(0.35,0.9)
        s.append((cx+math.cos(a)*rr*W/2, cy+math.sin(a)*rr*H/2))
    return s
for name,(W,H) in {'sq':(100,100),'long':(240,60)}.items():
    T['glass_'+name]=cells(W,H,seeds_glass(W,H,9 if name=='sq' else 8))
    T['wood_'+name]=cells(W,H,[((c+0.5)*W/2-W/2+R.uniform(-40,40),(r+0.5)*H/3-H/2+R.uniform(-3,3)) for r in range(3) for c in range(2)],sx=8.0) if name=='long' else \
        cells(W,H,[((i+0.5)*W/4-W/2+R.uniform(-5,5),R.uniform(-H*.4,H*.4)) for i in range(4)]+[(R.uniform(-W/2,W/2),R.uniform(-H*.3,H*.3))],sx=1/3.0)
    T['stone_'+name]=cells(W,H,seeds_uniform(W,H,6,0.45))
out={}
for k,cs in T.items():
    W,H=(100,100) if k.endswith('sq') else (240,60)
    ps=[]
    for p in cs:
        if area(p)<40: continue
        q=simplify(shrink(p,1.2)); ps.append([[round(x,2),round(y,2)] for x,y in q])
    out[k]={'w':W,'h':H,'pieces':ps}
    print(k,len(ps),[len(p) for p in ps])
json.dump(out,open('templates.json','w'))

# Renderdamiseks sakilised murdeservad (füüsika jääb kumeraks): ainult servad, mis ei ole ploki välisserval.
def onBorder(p,q,W,H,e=2.0):
    return (abs(p[0]-q[0])<e*3 and abs(abs(p[0])-W/2)<e*2 and abs(abs(q[0])-W/2)<e*2) or (abs(p[1]-q[1])<e*3 and abs(abs(p[1])-H/2)<e*2 and abs(abs(q[1])-H/2)<e*2)
JAG={'glass':(0,0),'wood':(7,3.2),'stone':(5,1.6)}  # (lõikude pikkus, amplituud)
R2=random.Random(11)
for k,t in out.items():
    mat=k.split('_')[0]; W,H=t['w'],t['h']; seg,amp=JAG[mat]; rr=[]
    for p in t['pieces']:
        q=[]; n=len(p); cx=sum(x for x,_ in p)/n; cy=sum(y for _,y in p)/n
        for i in range(n):
            a=p[i]; b=p[(i+1)%n]; q.append(a)
            L=math.hypot(b[0]-a[0],b[1]-a[1])
            if amp==0 or L<seg*1.5 or onBorder(a,b,W,H): continue
            m=int(L//seg); nx,ny=(b[1]-a[1])/L,-(b[0]-a[0])/L
            if (a[0]+b[0])/2*nx+(a[1]+b[1])/2*ny - (cx*nx+cy*ny) < 0: nx,ny=-nx,-ny  # välisnormaal
            ex,ey=(b[0]-a[0])/L,(b[1]-a[1])/L
            if mat=='wood':
                gx,gy=(1,0) if k.endswith('long') else (0,1)   # süü suund
                along=abs(ex*gx+ey*gy)>0.75
                f=0
                while True:
                    f+=R2.uniform(3,9)/L
                    if f>=1-2/L: break
                    px,py=a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f
                    if along:
                        d=R2.uniform(-0.8,0.8); q.append([round(px+nx*d,2),round(py+ny*d,2)])
                    else:
                        # pind: tipp piki süüd väljapoole, vahel pikk
                        sg=1 if (gx*nx+gy*ny)>=0 else -1; ln=R2.choice([1.5,2.5,3,4,7,10])*sg
                        q.append([round(px,2),round(py,2)])
                        f2=min(f+R2.uniform(1,2.5)/L,1-1/L)
                        q.append([round(a[0]+(b[0]-a[0])*f2+gx*ln,2),round(a[1]+(b[1]-a[1])*f2+gy*ln,2)])
                        f=f2+R2.uniform(1,2)/L
            else:
                for j in range(1,m):
                    f=j/m+R2.uniform(-0.3,0.3)/m; d=R2.uniform(-amp,amp*0.6)
                    q.append([round(a[0]+(b[0]-a[0])*f+nx*d,2),round(a[1]+(b[1]-a[1])*f+ny*d,2)])
        rr.append(q)
    t['render']=rr
json.dump(out,open('templates.json','w'))
print('jag ok')
