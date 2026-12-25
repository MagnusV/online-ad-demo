# jutumullide jälgimisrajad: rääkija kinnituspunkt pildi osana iga 0,1 s tagant (hüpe, kaldumine ja kaamera sees) + tegelaste piirid
import sys,json; sys.argv=['x','X','n','0','0','x']; src=open('film2.py').read(); src=src[:src.index("def fr(k)")]; exec(src)
TOP={}
for nm in ('nafo','seeme','traktorist','bavovna'):
    c=CH[nm]; a=c['im'][...,3]>128; ys=np.where(a.any(1))[0]; y=ys[0]+int(6*c['r']); xs=np.where(a[y:y+int(24*c['r'])].any(0))[0]; TOP[nm]=(c['x0']+xs.mean()/c['r'],c['y0']+ys[0]/c['r'])
TOP['bavovna']=(2262,TOP['bavovna'][1]+62)   # süütenööri kõrval, pea peal
def cam(t,x,y):
    cx,cy,z,ox,oy=mcam(t) if t<TE else loopcam((t-TE+6.6)%T); k=z*.7702; hw,hh=960/k,540/k; cx=min(max(cx-ox/k,hw+1),2575-hw); cy=min(max(cy-oy/k,hh+1),1448-hh); return (960+(x-cx)*k)/1920,(540+(y-cy)*k)/1080
def body(t,nm):
    if t<TE: p=mpose(t)[nm]
    else: u=(t-TE+6.6)%T; p=act.loop(u) if nm=='flamingo' else dict(pose(u)[nm]); p['base']=0
    s=0
    if nm in('nafo','flamingo') and p['base']==0 and t>tB: s=tvtop(0,mq(t) if t<TE else tvq((t-TE+6.6)%T))
    return p,s
def anchor(t,nm):
    if nm=='tv': return 1085,640+(bq(t) if t<tB else 0)*300
    if nm=='tv2': q=mq(t) if t<TE else tvq((t-TE+6.6)%T); return 948,770+q*260
    p,s=body(t,nm)
    if nm=='flamingo':
        q={k:v for k,v in p.items() if k in flam.D0}; q['hop']=p['hop']+p['base']-s; x,y=flam.beak(q); return x+4,y-4
    q=CH[nm]['q']; fx,fy=FOOT[nm]; x,y=TOP[nm]; u,v=(x-fx)*(1+.6*p['sq']),(y-fy)*(1-p['sq']); r=p['rot']; return q[0]*(u*np.cos(r)-v*np.sin(r)+fx)+q[1]+p.get('dx',0),q[0]*(u*np.sin(r)+v*np.cos(r)+fy)+q[2]-p['hop']-p['base']+s-5
L=[('heavy','Viimati sai pärast seda riik otsa.',1.25,2.3,'traktorist'),('boost','Ühel jalal? Amatöörid.',4.2,5.05,'flamingo'),('tv','Kõik on plaanipärane!',5.1,5.56,'tv'),('tv','Miks mu kindral balletiseelikus on?',5.62,6.3,'tv'),('tv','Õhutõrje töötab plaanipäraselt!',6.38,7.05,'tv'),('tv','Näete? Läks minema.',7.14,7.76,'tv'),
('bomb','See polnud mina.',8.5,9.0,'bavovna'),('tv','Kõik on plaanipärane!',9.02,9.5,'tv2'),('split','Vabandust, see on mu nõbu.',10.62,11.4,'seeme'),('heavy','Telekat ei ole enam.',11.5,12.2,'traktorist'),('tv','On küll!',12.62,13.15,'tv2'),('split','Kas homme tuleb kordus?',13.3,14.05,'seeme')]
o=[]
for w,s,a,b,n in L:
    m=max(2,int(round((b-a)*BAR/.1))+1); P=[]
    for i in range(m): x,y=cam(bt(a+(b-a)*i/(m-1)),*anchor(bt(a+(b-a)*i/(m-1)),n)); P+=[round(x*1000),round(y*1000)]
    o.append('    '+json.dumps([w,s,a,b,'vasak' if n=='tv2' else '',P],ensure_ascii=False).replace('"',"'"))
open('lines.txt','w').write('[\n'+',\n'.join(o)+'\n  ]')
# tegelaste piirid pildis (x vasak, x parem, y ülemine)
B0_={nm:(CH[nm]['x0'],CH[nm]['y0'],CH[nm]['x0']+CH[nm]['im'].shape[1]/CH[nm]['r']) for nm in CH}; R_=[]
for i in range(0,int((TE+8)*5)):
    t=i/5; xs=[];ys=[]
    for nm in CH:
        p,s=body(t,nm); q=CH[nm]['q']; x0,y0,x1=B0_[nm]; h=p['hop']+p['base']-s
        if nm=='flamingo':
            if p.get('fly') is not None: v=p['fly']; X=[(288+880*v-250),(288+880*v+250)]; Y=1193-566*v-330*4*v*(1-v)-560
            else: L_,_p,_z=flam.rig({**{k:v for k,v in p.items() if k in flam.D0},'hop':h}); a_=np.concatenate([v for _,v in L_])/S; X=[a_[:,0].min(),a_[:,0].max()]; Y=a_[:,1].min()
        else: X=[q[0]*x0+q[1]+p.get('dx',0),q[0]*x1+q[1]+p.get('dx',0)]; Y=q[0]*y0+q[2]-h
        for x in X: u,v=cam(t,x,Y); xs.append(u); ys.append(v)
    R_.append((round(t,1),round(min(xs),3),round(max(xs),3),round(min(ys),3)))
A_=np.array(R_); 
for a,b in((0,tB),(tB,LF[0]),(LF[0],LN[1]),(LN[1],99)): m=(A_[:,0]>=a)&(A_[:,0]<b); print(a,b,A_[m,1].min(),A_[m,2].max(),A_[m,3].min())
