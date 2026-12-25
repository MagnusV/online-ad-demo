import os,sys; TX=sys.argv[1]; from core import *; import act,flam
TE=1727/60; BAR=2.08; T0=3.2
def bt(b): return T0+b*BAR
tB=bt(8.0); tREL=bt(7.62); tUP=bt(7.02)
O=cv2.resize(cv2.imread(U+'fe059cdd-image.jpg'),(W,H),interpolation=cv2.INTER_AREA).astype(np.float32); I=cv2.resize(cv2.imread(U+'5bdd1e45-image.jpg'),(W,H),interpolation=cv2.INTER_AREA).astype(np.float32)
D=I-O; bx=(PX>1020)&(PX<1465)&(PY>740)&(PY<1078); m=((D.mean(2)>55)&bx).astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((15,15))); cn,_c=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); cn=max(cn,key=cv2.contourArea); m=cv2.drawContours(np.zeros_like(m),[cv2.convexHull(cn)],-1,1,-1); MI=cv2.GaussianBlur(cv2.erode(m,np.ones((3,3))).astype(np.float32),(0,0),1.4)[...,None]
bbx=np.array(cv2.boundingRect(cn))/S; print('ekraan',bbx.round(),file=sys.stderr); DS=cv2.GaussianBlur(np.clip(D,0,90)*(1-MI),(0,0),2)*(ss(560,700,PY)*np.exp(-((PX-1250)/620)**2))[...,None]
# ---------- lehed: droon, arbuus, killud, lendav flamingo
def key(fn,lo,hi):
    i=cv2.imread(U+fn).astype(np.float32); mx=np.maximum(i[...,0],i[...,2]); d=i[...,1]-mx; a=1-np.clip((d-lo)/(hi-lo),0,1); c=(i-(1-a)[...,None]*np.float32([0,255,0]))/np.maximum(a,.2)[...,None]; return i,a,np.clip(c,0,255),d
def spr(a,c,x0,y0,x1,y1,k,des=True):   # eelkorrutatud, k = plaadi px lehe px kohta, 1.1x varu
    a=a[y0:y1,x0:x1]; c=c[y0:y1,x0:x1].copy()
    if des:
        e=cv2.dilate((a<.96).astype(np.uint8),np.ones((7,7)))>0; g=c[...,1]; g[e]=np.minimum(g,np.maximum(c[...,0],c[...,2])*1.02)[e]
    r=k*S*1.1; sz=(max(2,round((x1-x0)*r)),max(2,round((y1-y0)*r))); return dict(im=np.dstack([cv2.resize(c*a[...,None],sz,interpolation=cv2.INTER_AREA),cv2.resize(a,sz,interpolation=cv2.INTER_AREA)*255]).astype(np.float32),r=r,x0=x0,y0=y0,k=k)
def stamp(sp,px,py,ax,ay,rot=0,sc=1,sx=1,al=1,fx=None):   # lehe punkt (ax,ay) plaadi kohta (px,py)
    h,w=sp['im'].shape[:2]; k=S/sp['r']*sp['k']*sc if 0 else sc/1.1; R0=np.hypot(w,h)*k*max(1,sx)+4; cx,cy=px*S,py*S; X0,X1,Y0,Y1=int(cx-R0),int(cx+R0),int(cy-R0),int(cy+R0); X0,Y0=max(0,X0),max(0,Y0); X1,Y1=min(W,X1),min(H,Y1)
    if X1-X0<2 or Y1-Y0<2: return (0,0,1,1,np.zeros((1,1,4),np.float32))
    yy,xx=np.mgrid[Y0:Y1,X0:X1].astype(np.float32); u,v=(xx-cx)/k,(yy-cy)/k; c,s=np.cos(-rot),np.sin(-rot); u,v=(u*c-v*s)/sx,u*s+v*c; u+= (ax-sp['x0'])*sp['r']; v+=(ay-sp['y0'])*sp['r']
    if fx: u,v=fx(u/sp['r']+sp['x0'],v/sp['r']+sp['y0']); u,v=(u-sp['x0'])*sp['r'],(v-sp['y0'])*sp['r']
    return (X0,Y0,X1,Y1,cv2.remap(sp['im'],u.astype(np.float32),v.astype(np.float32),cv2.INTER_LINEAR,borderValue=0)*al)
i,a,c,d=key('dd8f85b6-image.jpg',8,250); a2=a.copy(); a2[765:,470:548]=0
# keres mitte läbipaistev, ainult labade kettad
body=cv2.morphologyEx((d<60).astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3))); a2=np.where(body>0,np.maximum(a2,.98*(a2>0)),a2)
DRONE=spr(a2,c,80,460,920,910,.5); ROPE=spr(a,c,466,762,552,1035,.5)
i,a,c,d=key('dd8f85b6-image.jpg',95,215); MELON=spr(a,c,980,385,1595,1075,.37,False)
mm=(a>.5).astype(np.uint8); mm[:,:1640]=0; n_,L_,St_,_x=cv2.connectedComponentsWithStats(mm); ch=[]
for k in range(1,n_):
    x,y,w,h,ar=St_[k]
    if ar<250: continue
    msk=cv2.dilate((L_==k).astype(np.uint8),np.ones((5,5))); ch.append((ar,spr(a*msk,c,x-4,y-4,x+w+4,y+h+4,.62 if ar<30000 else .5,False),x+w/2,y+h/2))
ch.sort(key=lambda q:-q[0]); BURST=ch[0]; CHK=[q for q in ch[1:] if q[0]>2500]; DRP=[q for q in ch[1:] if q[0]<=2500]; print('killud',len(CHK),len(DRP),file=sys.stderr)
i,a,c,d=key('7b516b48-image.jpg',34,249); FLY=spr(a,c,640,130,1935,1325,.375); g_=CH['flamingo']['im']; FLY['im'][...,:3]=np.minimum(FLY['im'][...,:3]*np.float32([.97,.95,.97]),FLY['im'][...,3:])
def cutp(sp,ins=None,out=None):   # lahtilõikamine hulknurgaga (lehe px)
    m=np.ones(sp['im'].shape[:2],np.float32)
    for pl,sg in((ins,1),(out,0)):
        if pl is None: continue
        z=np.zeros(m.shape,np.uint8); cv2.fillPoly(z,[((np.float32(pl)-[sp['x0'],sp['y0']])*sp['r']).round().astype(np.int32)],255,cv2.LINE_AA); z=cv2.GaussianBlur(z.astype(np.float32)/255,(0,0),1.6*KS); m*=z if sg else 1-z
    return dict(sp,im=sp['im']*m[...,None])
LW=[(600,90),(960,240),(1090,320),(1200,495),(1262,556),(1245,612),(1205,692),(1095,718),(1028,694),(960,706),(600,640)]; RW=[(1452,508),(1545,412),(1602,342),(1690,250),(1960,90),(1960,780),(1496,780),(1494,690),(1487,600),(1478,540)]
WL=cutp(FLY,ins=LW); WR=cutp(FLY,ins=RW); FB=cutp(cutp(FLY,out=[(600,90),(960,240),(1090,320),(1188,497),(1120,610),(1040,672),(1015,700),(960,706),(600,640)]),out=RW)
def over(a,b):
    X0,Y0,X1,Y1=min(a[0],b[0]),min(a[1],b[1]),max(a[2],b[2]),max(a[3],b[3]); o=np.zeros((Y1-Y0,X1-X0,4),np.float32)
    for l in(a,b): v=o[l[1]-Y0:l[3]-Y0,l[0]-X0:l[2]-X0]; v[:]=v*(1-l[4][...,3:]/255)+l[4]
    return X0,Y0,X1,Y1,o
def bend(bx,by,sg,lag):   # sulgede otsad jäävad löögist maha
    def fx(x,y): r=np.hypot(x-bx,y-by); th=-sg*lag*ss(90,620,r); u,v=x-bx,y-by; return bx+u*np.cos(th)-v*np.sin(th),by+u*np.sin(th)+v*np.cos(th)
    return fx
def flyer(px,py,ax,ay,rot,an,lag,legs):
    c,s_=np.cos(rot),np.sin(rot); at_=lambda x,y:(px+((x-ax)*c-(y-ay)*s_)*FLY['k'],py+((x-ax)*s_+(y-ay)*c)*FLY['k'])
    def leg(x,y): w=ss(840,1300,y); return x+legs*170*w,y+legs*20*w
    return over(over(stamp(WR,*at_(1488,575),1488,575,rot-an,fx=bend(1488,575,-1,lag)),stamp(FB,px,py,ax,ay,rot,fx=leg)),stamp(WL,*at_(1200,585),1200,585,rot+an,fx=bend(1200,585,1,lag)))
# lumeklombid
def lump(seed):
    n=10; rg=np.random.default_rng(seed); th=np.arange(n)/n*tau; r=34*(.78+.32*rg.random(n)); P=np.stack([48+np.cos(th)*r,48+np.sin(th)*r*.86],1); Q=np.concatenate([[(P[j]*(1-u)**2+2*u*(1-u)*P[(j+1)%n]+u*u*P[(j+2)%n]) if 0 else ((P[j]+P[(j+1)%n])/2*(1-u)**2+2*u*(1-u)*P[(j+1)%n]+u*u*(P[(j+1)%n]+P[(j+2)%n])/2) for u in np.linspace(0,1,6)[:-1]] for j in range(n)])
    big=np.zeros((384,384),np.uint8); cv2.fillPoly(big,[(Q*4).astype(np.int32)],255,cv2.LINE_AA); al=big.astype(np.float32)/255; dt=cv2.distanceTransform((big>127).astype(np.uint8),cv2.DIST_L2,5); yy,xx=np.mgrid[0:384,0:384]/4.; sh=np.clip(((xx-48)*.5+(yy-48)*.9)/34*.5+.5,0,1)[...,None]; col=np.float32([255,250,246])*(1-sh)+np.float32([226,196,168])*sh; ln=np.clip(1-(dt-7)/3,0,1)[...,None]; col=col*(1-ln)+np.float32([128,108,86])*ln
    im=np.dstack([col*al[...,None],al*255]).astype(np.float32); r=96*.77*KS*1.1/384; z=max(8,round(384*r)); return dict(im=cv2.resize(im,(z,z),interpolation=cv2.INTER_AREA),r=z/96,x0=0,y0=0,k=.77)
LM=[lump(k) for k in range(5)]
# ---------- drooni teekond ja lasti pendel (ette arvutatud, 240 Hz)
N=240*34; dt=1/240; tt=np.arange(N)*dt; tin,tar=bt(5.72),bt(6.45)
def path(t):
    u=np.clip((t-tin)/(tar-tin),0,1); e=1-(1-u)**3; x=2950+(1300-2950)*e; y=-190+(150+190)*(1-(1-u)**2.4); x=x-46*np.sin((t-tar)*4.2)*np.exp(-(t-tar)*2.2)*(t>tar); w=np.clip((t-tin)*2,0,1); y=y+7*np.sin(t*3.1)*w+4*np.sin(t*5.3+1)*w; x=x+6*np.sin(t*2.3)*w
    e=max(0,t-tUP); y=y+22*np.sin(np.clip(e/.26,0,1)*np.pi)-(900*max(0,e-.16)**2.1); return x+30*max(0,e-.16)**2,y
XY=np.array([path(q) for q in tt]); vx=np.gradient(XY[:,0],dt); ax_=cv2.GaussianBlur(np.gradient(vx,dt).astype(np.float32)[None],(0,0),10)[0]; th=np.zeros(N); w=0
for k in range(1,N):
    Lr=235 if tt[k]<tREL else 140; w+=(-(2600/Lr)*np.sin(th[k-1])-.42*ax_[k]/Lr*np.cos(th[k-1])-1.7*w)*dt; th[k]=th[k-1]+w*dt
tilt=cv2.GaussianBlur(np.clip(-ax_/5200-vx/9000,-.42,.42).astype(np.float32)[None]*-1,(0,0),16)[0]
def at(A,t): return A[int(np.clip(t*240,0,N-1))]
ROT=[(222,590,128,42),(415,506,116,34),(788,584,122,40),(650,701,128,42)]
def rotor(t):
    def fx(x,y):
        for j,(cx,cy,rx,ry) in enumerate(ROT):
            w=((x-cx)/rx)**2+((y-cy+2)/ry)**2<1; cc=.3+.7*abs(np.cos(t*61+j*1.3)); x=np.where(w&(y<cy+16),cx+(x-cx)/cc*np.where(np.abs(x-cx)<16,cc,1),x)
        return x,y
    return fx
def drone(f,t):
    if t<tin or t>tREL: return
    def lay(k,part):
        q=t+k/60*.6; x,y=at(XY,q); a=at(tilt,q); s=at(th,q); c,z=np.cos(a),np.sin(a)
        if part=='b': return stamp(DRONE,x,y,505,640,a,fx=rotor(t))
        rx,ry=x+(1.5*c-62*z),y+(1.5*z+62*c)
        if part=='r': return stamp(ROPE,rx,ry,508,766,s)
        return stamp(MELON,rx-np.sin(s)*122+3,ry+np.cos(s)*122,1478,425,s*1.15)
    sp=abs(at(vx,t)); sub=1 if sp<260 else 7
    for part in (('m',) if t<tREL else ())+('r','b'): put(f,lay(0,part)) if sub==1 else blurred(f,lambda k:lay(k,part),sub)
_s=((O.min(2)>150)&(PY>598)&(PY<735)&(PX>960)&(PX<1660)&(O[...,0]>=O[...,2]-6)).astype(np.uint8); SNOWM=cv2.GaussianBlur(cv2.morphologyEx(_s,cv2.MORPH_CLOSE,np.ones((9,9))).astype(np.float32),(0,0),1.2)
def melon(f,t):   # arbuus tuleb kõrgelt: enne kasvav vari lumel, siis sööst
    q0=tB-t
    if not 0<q0<=.62: return
    k=1-float(ss(.03,.62,q0)); f*=1-(SNOWM*.55*k**1.3*np.exp(-((PX-1300)/(190-80*k))**2-((PY-652)/(34-8*k))**2))[...,None]*np.float32([.72,.92,1.05])
    if q0>.42: return
    def fn(k):
        q=max(0,q0-k/60*.8); return stamp(MELON,1300+20*q,490-(2850*q-.5*2600*q*q),1287,748,.25-3.0*q,1.0,.94)
    yc=490-(2850*q0-1300*q0*q0); xc=1300+20*q0; ly=np.zeros((H//2,W//2),np.float32)   # kiirusjooned arbuusi taga: ühtlased kiilud, hajuvad üles
    for dx,l,w,a in((-84,300,9,.55),(-52,430,13,.8),(-14,540,10,.7),(24,470,14,.85),(58,390,10,.65),(88,260,8,.5)):
        v=np.zeros_like(ly); P_=np.float32([[xc+dx-w/2,yc-40],[xc+dx+w/2,yc-40],[xc+dx*.72,yc-40-l]])*S/2*16; cv2.fillPoly(v,[P_.astype(np.int32)],float(a),cv2.LINE_AA,4); ly=np.maximum(ly,v*np.clip(1-(yc-40-PY[::2,::2][:H//2,:W//2])/l,0,1)**.8)
    ly=cv2.resize(cv2.GaussianBlur(ly,(0,0),.8*KS),(W,H))[...,None]; f[:]=f*(1-ly)+np.float32([255,250,244])*ly
    blurred(f,fn,14)
# ---------- pauk
rb=np.random.default_rng(12); PC=rb.random((34,6)); PL=rb.random((58,7)); PD=rb.random((70,6)); PP=rb.random((44,6)); G_=2300
def boom(f,t):
    e=t-tB
    if e<0 or e>3.4: return f
    L=[]
    for p in PP:
        k=1-np.exp(-e*(2.4+2*p[4])); an=-np.pi*p[0]; rr=430*p[1]+90; L.append((1300+np.cos(an)*rr*k*1.25,720+np.sin(an)*rr*k*.72-60*e*p[2]+(130*p[5]-20)*(1-k),(52+120*k)*(.6+.7*p[3]),.62*np.exp(-e*1.5)*(1-ss(1.1,2.3,e))*min(1,e*22+.4)))
    pf=puffs(f,L,5); f=f*(1-pf)+(np.float32([246,238,232])*(1-.25*ss(0,.8,e))+np.float32([120,95,100])*.25*ss(0,.8,e))*pf
    def body(sp,cx,cy,p,x0,y0,vx,vy,sc,sub,rv):
        def fn(k):
            q=max(0,e+k/60*.6); return stamp(sp,x0+vx*(1-np.exp(-.6*q))/.6,y0+vy*q+.5*G_*q*q,cx,cy,p*tau+rv*q,sc)
        v=np.hypot(vx,vy+G_*e); blurred(f,fn,sub) if v>700 else put(f,fn(0))
    for j,p in enumerate(PL):
        x0=985+650*(j+.5)/len(PL); y0=655+(p[0]-.5)*60; vx_=(x0-1300)*1.5+(p[1]-.5)*620; vy_=-420-900*p[2]; y=y0+vy_*e+.5*G_*e*e
        if y<1130+170*p[3]: body(LM[j%5],48,48,p[4],x0,y0,vx_,vy_,.45+.75*p[5]**1.5,5,(p[6]-.5)*9)
    for j,p in enumerate(PD):
        sp=DRP[j%len(DRP)]; an=-np.pi*(.06+.88*p[0]); v=600+1100*p[1]; x,y=1300+np.cos(an)*v*e,640+np.sin(an)*v*e+.5*G_*e*e
        if y<1460: put(f,stamp(sp[1],x,y,sp[2],sp[3],np.arctan2(np.sin(an)*v+G_*e,np.cos(an)*v)-1.2,.7+.6*p[2]))
    for j,p in enumerate(PC):
        sp=CHK[j%len(CHK)]; an=-np.pi*(.08+.84*(j+.5)/len(PC)); an=-np.pi*(.08+.84*p[0]); v=620+980*p[1]; y=640+np.sin(an)*v*e+.5*G_*e*e
        if y<1560: body(sp[1],sp[2],sp[3],p[2],1300,640,np.cos(an)*v*1.05,np.sin(an)*v,.55+.85*p[3],5,(p[4]-.5)*22)
    if e<.24: put(f,stamp(BURST[1],1300,585-40*e,BURST[2],BURST[3],.1,.42+1.5*(1-np.exp(-e*16))*.62,al=1-float(ss(.13,.24,e))))
    if e<.7: f+=spot(1300,650,620,470)*np.float32([150,205,255])*1.5*np.exp(-e*13)
    return f
# ---------- poosid
LF=(bt(9.55),bt(10.05)); LN=(bt(10.12),bt(10.5)); SEAT=dict(seeme=(27,0),nafo=(-1018,-412),flamingo=(-880,-566),traktorist=(0,0),bavovna=(0,0))
def mpose(t):
    tl=t-TE+6.6; b=(t-T0)/BAR; k=(t-T0)/.52; on=float(ss(T0-.4,T0+.6,t)*(1-ss(tB-.9,tB-.3,t))); P={}; bs=np.sin(np.pi*k); bd=abs(np.sin(np.pi*k)); lau=float(ss(bt(3.95),bt(4.1),t)*(1-ss(bt(4.6),bt(4.95),t)))
    upl=float(ss(bt(6.0),bt(6.45),t)*(1-ss(tB,tB+.2,t)))*(1+.5*float(ss(bt(7.1),bt(7.5),t))); go=float(ss(bt(10.45),bt(10.6),t)*(1-ss(TE-1.0,TE-.5,t)))
    for j,nm in enumerate(('seeme','nafo','flamingo','traktorist','bavovna')):
        dx,h0=SEAT[nm]; sh=tB+.03+.02*j; w=dict(seeme=1,nafo=.8,flamingo=.7,traktorist=.7,bavovna=1)[nm]; ph=(j%2)*2-1
        hop=hopc(t,sh,.46+.03*j,92+10*j)+lau*24*abs(np.sin(t*9.5+j))+go*34*w*bd*(1 if nm not in('flamingo','nafo') else .35)
        P[nm]=dict(dx=dx,hop=hop,base=h0,sq=.03*w*on*(1-bd)+ring(t,sh+.46+.03*j,.16,8,22)*(t>sh)-.05*upl+.05*lau*np.sin(t*19+j)+go*.05*(1-bd),rot=(.05*w*on*bs*ph+.02*per(tl,2,j*.2)*(1-on)-.05*ph*lau*np.sin(t*9.5+j)-(.10*np.sin(np.clip((t-sh)/.4,0,1)*np.pi)*(1 if dx<0 or nm=='seeme' else -1))+go*.06*bs*ph),br=.012*per(tl,4,j*.21),blink=blinkf(t,[1.1+.37*j,5.2+.9*j,9.1+.6*j,13.0+.7*j,tB+.02,tB+.10,bt(9.0)+.3*j,26.4+.31*j]))
    F=P['flamingo']; F['rot']*=.25; F['sq']=.35*F['sq']; A_=act.film(t); F.update({k:v for k,v in A_.items() if k!='blink'}); F['blink']=A_['blink']
    # flamingo tiibadega teleri otsa
    a,z=LF; F['sq']+=pre(t,a,.30,.05)
    if t>=z: F.update(dx=0,base=0); F['sq']+=ring(t,z,.05,9,20)
    F['fly']=(t-a)/(z-a) if a<t<z else None
    a,z=LN; Q=P['nafo']; Q['sq']+=pre(t,a,.34,.22)
    if a<t<z: u=(t-a)/(z-a); v=u; Q.update(dx=-1018*(1-v),base=-412*(1-v)+430*4*v*(1-v)*1.0,hop=0,spin=tau*float(ss(.04,.96,u)),sq=-.09*np.sin(u*np.pi),rot=0)
    if t>=z: Q.update(dx=0,base=0); Q['sq']+=ring(t,z,.27,7.5,22)
    u=float(ss(bt(10.7),bt(10.9),t)); P['seeme']['dx']=27*(1-u); P['seeme']['hop']+=26*np.sin(u*np.pi)
    # lõpus täpselt kordusfilmi poosi
    m=float(ss(TE-.9,TE,t)); 
    if m>0:
        L=pose(tl); L['flamingo']=act.loop(tl)
        for nm in P:
            for kk in set(L[nm])|set(P[nm]):
                if kk in('fly','flip','spin'): continue
                P[nm][kk]=P[nm].get(kk,0)*(1-m)+L[nm].get(kk,0)*m
    return P
def mq(t): return ring(t,tB+.04,.085,5.5,23)+ring(t,LF[1],.016,9,25)+ring(t,LN[1],.034,8,25)+(.0025*np.sin(t*75)*float(ss(bt(8.85),bt(8.92),t)*(1-ss(bt(9.45),bt(9.55),t))))
def bq(t): return (.0035*abs(np.sin(np.pi*(t-T0)/.52))*float(ss(T0,T0+.5,t)*(1-ss(bt(4),bt(4.2),t))))+.012*ring(t,2.35,1,9,30)
def spos(nm,p): c=CH[nm]['q']; fx,fy=FOOT[nm]; return c[0]*fx+c[1]+p['dx'],c[0]*fy+c[2]-p['base']
def mchars(f,t,q):
    P=mpose(t); tv=t>=tB
    for nm in P:
        p=P[nm]; x,y=spos(nm,p); _x,_y,rx,ry,al=SHD[nm]
        if nm=='flamingo' and p['fly'] is not None: continue
        if nm=='nafo' and LN[0]<t<LN[1]: continue
        onTV=nm in('flamingo','nafo') and p['base']==0 and tv; shadow(f,x,y-(4 if nm!='nafo' else 6)+(tvtop(0,q) if onTV else 0),rx,ry,al,p['hop'])
    order=['flamingo','nafo','seeme','bavovna','traktorist']
    if LF[0]<t<LF[1]: order=['nafo','seeme','bavovna','traktorist','flamingo']
    if LN[0]<t<LN[1]: order=['flamingo','seeme','bavovna','traktorist','nafo']
    for nm in order:
        if nm=='flamingo' and LF[0]<=t<LF[1]:
            def fn(k):
                u=np.clip((t+k/60*.6-LF[0])/(LF[1]-LF[0]),0,1); v=u; x=288+(1168-288)*v; y=1193+(627-1193)*v-330*4*v*(1-v); ph=u*tau*3-.6; am=.52*(1-.35*u); return flyer(x,y-10*np.sin(ph+2.2)*np.sin(u*np.pi),1215,1300,-.16*np.cos(u*np.pi)+.05,am*np.sin(ph)-.10,am*.75*np.sin(ph-1.1),.5*np.sin(ph-.8)*np.sin(u*np.pi)+.35*np.sin(u*np.pi))
            blurred(f,fn,5); continue
        def fn(k,nm=nm):
            p=mpose(t+k/60*.6)[nm]; b=p.pop('base'); p.pop('fly',None); p['hop']+=b
            if nm in('flamingo','nafo') and b==0 and tv: p['hop']-=tvtop(0,mq(t+k/60*.6))
            if nm=='flamingo': return flam.draw({k_:v_ for k_,v_ in p.items() if k_ in flam.D0})
            return draw(f,nm,**p)
        v0,v1=mpose(t-1/240)[nm],mpose(t+1/240)[nm]; d=np.hypot(v1['hop']+v1['base']-v0['hop']-v0['base'],v1['dx']-v0['dx'])
        if d>200: d=0
        sub=1 if d<1.6 else int(min(14,5+d)); put(f,fn(0)) if sub==1 else blurred(f,fn,sub)
    return f
HI=cv2.getPerspectiveTransform(np.float32([[0,0],[960,0],[960,790],[0,790]]),np.float32([[bbx[0]-4,bbx[1]-8],[bbx[0]+bbx[2]+4,bbx[1]-8],[bbx[0]+bbx[2]+4,bbx[1]+bbx[3]+8],[bbx[0]-4,bbx[1]+bbx[3]+8]])*S)
BM=[(bt(10.55),610,300,1.0,1),(bt(10.95),1990,330,1.05,0)]+[(a-6.6+TE,b,c,d,e) for a,b,c,d,e in BUR]; BMP=[np.random.default_rng(40+k).random((150,4)) for k in range(2)]+BP
def warpmap(q,t):
    tl=t-TE+6.6; mxp=gx.copy(); h=np.clip(1110-PY,0,470); myp=gy-(q*h*TVW*S).astype(np.float32); fl=FWIN*(FH**1.25)*S; wash=1+1.1*float(ss(bt(6.0),bt(6.4),t)*(1-ss(bt(7.1),bt(7.45),t)))+1.3*float(ss(tB,tB+.05,t)*(1-ss(tB+.2,tB+1.1,t)))
    if t>=tB: mxp-=((ring(t,LF[1],20,4.2,24)+ring(t,LN[1],26,4.2,24)+3*per(tl,4,.2))*ANT*S)
    mxp-=(fl*wash*(13*np.sin(PY*.030+tau*11*tl/T)+8*np.sin(PY*.055+tau*17*tl/T+1))).astype(np.float32); myp-=(fl*(15*np.sin(tau*9*tl/T+PX*.02)+10*np.sin(tau*14*tl/T+PX*.045+2))).astype(np.float32); return mxp.astype(np.float32),myp.astype(np.float32)
def mcam(t):
    tl=t-TE+6.6; cx,cy,z,ox,oy=1288,724.5,1.0,0,0; k=float(ss(1.2,6.4,t))*(1-float(ss(bt(5.5),bt(6.4),t))); z=1.012+.045*k; cx+=(1186-1288)*k; cy+=(772-724)*k; k2=float(ss(bt(5.6),bt(6.4),t)*(1-ss(bt(8.5),bt(9.6),t))); cy-=30*k2
    e=t-tB-.02; 
    if e>0: ox+=40*np.exp(-e*4.6)*np.sin(e*61); oy+=52*np.exp(-e*4.6)*np.sin(e*47+1); z+=.05*np.exp(-e*7)
    ox+=ring(t,LN[1],5,7,44); oy+=ring(t,LN[1],10,7,40)+ring(t,LF[1],4,8,40); m=float(ss(bt(9.6),TE,t)); L=loopcam(tl); return [a*(1-m)+b*m for a,b in zip((cx,cy,z,ox,oy),L)]
def _fe():   # sulg: varreots, kumer leht, sälk servas
    im=np.zeros((200,360,4),np.float32); u=np.linspace(0,1,40); cx=60+270*u; cy=110-46*np.sin(u*np.pi*.9)*1.0; w=46*np.sin(np.pi*u**.72)**.75; top=np.stack([cx,cy-w*.75],1); bot=np.stack([cx,cy+w],1); bot[24]=[cx[23],cy[23]+w[23]*.35]; pl=np.concatenate([top,bot[::-1]]).round().astype(np.int32)
    def lay(m,c): a=m.astype(np.float32)[...,None]/255; im[:]=im*(1-a)+np.float32([*c,255])*a
    def msk(fn): m=np.zeros((200,360),np.uint8); fn(m); return m
    mid=np.stack([cx,cy],1).round().astype(np.int32); lay(msk(lambda m:cv2.fillPoly(m,[pl],255,cv2.LINE_AA)),(168,158,255)); lay(msk(lambda m:cv2.fillPoly(m,[np.concatenate([mid,bot[::-1].round().astype(np.int32)])],255,cv2.LINE_AA)),(138,120,246)); lay(msk(lambda m:cv2.polylines(m,[pl],True,255,8,cv2.LINE_AA)),(38,18,84)); lay(msk(lambda m:cv2.polylines(m,[np.concatenate([[[14,128]],mid[:30]]).astype(np.int32)],False,255,7,cv2.LINE_AA)),(38,18,84))
    r=S*1.1*.20; return dict(im=cv2.resize(im,None,fx=r,fy=r,interpolation=cv2.INTER_AREA),r=r,x0=0,y0=0,k=.20)
FE=_fe(); RF=np.random.default_rng(21).random((17,7))
def feathers(f,t):
    for j,p in enumerate(RF):
        up=j<7; a=(LF[0]+.02+.30*p[0]) if up else (LF[1]-.03+.05*p[0] if j<13 else bt(8.62)+.18*p[0]); e=t-a
        if e<0 or e>2.8: continue
        u=np.clip((a-LF[0])/(LF[1]-LF[0]),0,1); x0,y0=(330+880*u,960-560*u-330*2*u*(1-u)) if up else ((1130,430) if j<13 else (270,960)); x0+=(p[1]-.5)*120; y0+=(p[2]-.5)*90
        d=1-np.exp(-3.2*e); x=x0+(p[3]-.5)*330*d+42*np.sin(e*3.4+p[4]*6)*d; y=y0-(60+110*p[5])*d+(95+50*p[6])*max(0,e-.15); al=min(1,e*14)*(1-float(ss(2.1,2.8,e))); put(f,stamp(FE,x,y,180,100,.75*np.sin(e*3.4+p[4]*6+1.1)+(p[1]-.5)*1.4+1.8*np.exp(-e*3)*(p[2]-.5),.75+.5*p[5],al=al))
    e=t-bt(8.6)
    if 0<e<.95:
        L=[(268+(p[0]-.5)*150+(p[1]-.5)*420*(1-np.exp(-4*e)),835+190*p[2]-90*p[3]*(1-np.exp(-5*e))+420*e*e*p[4],(7+15*p[5])*(1+.8*e),.75*(1-e/.95)) for p in np.random.default_rng(5).random((36,6))]; pf=puffs(f,L,1.3); f[:]=f*(1-pf)+np.float32([252,247,241])*pf
def main(t):
    tl=t-TE+6.6; pre_=t<tB+.035
    if pre_:
        mp=warpmap(bq(t),t); f=cv2.remap(O,*mp,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
        if t>2.3:
            j=min(int(round(t*60)),1198)
            while not os.path.exists(f'tv/{j:04d}.jpg'): j+=1 if j<600 else -1
            pic=255*(cv2.imread(f'tv/{j:04d}.jpg').astype(np.float32)/255)**1.18; lu=float(pic.mean())/120; e=t-2.3; dst=1+.05*np.sin(t*37)*np.sin(t*5.1); k_=pic.shape[1]/960; w=cv2.warpPerspective(pic,HI.dot(np.diag([1/k_,1/k_,1])),(W,H),flags=cv2.INTER_AREA,borderMode=cv2.BORDER_REPLICATE)
            w=w*np.float32([1.16,1.10,1.02])*1.1*dst; bl=cv2.resize(cv2.GaussianBlur(cv2.resize(w*MI,(W//4,H//4),interpolation=cv2.INTER_AREA),(0,0),4*KS),(W,H)); scr=f*.30+w*.80+bl*.10; f=f*(1-MI)+np.clip(scr,0,255)*MI; f+=DS*min(1.25,lu*1.15)*dst*min(1,e*5)+bl*.30*(1-MI)
        q=0
    else:
        q=mq(t); mp=warpmap(q,t); f=cv2.remap(B,*mp,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); mv=np.float32([[1,0,0],[0,1,q*170*S]]); sm=cv2.warpAffine(SM,mv,(W,H))[...,None]; cr=cv2.warpAffine(CR,mv,(W,H))
        dark=np.float32([34,24,19])+f*.05+np.float32([52,40,30])*spot(1130,760,170,60)+np.float32([6,20,38])*spot(1300,1060,190,70)*(1+.25*per(tl,13,.1)); g=float(ss(bt(8.86),bt(8.92),t)*(1-ss(bt(9.45),bt(9.52),t)))
        if g>0: ns=np.random.default_rng(int(t*30)).random((H//5,W//5)).astype(np.float32); ns=cv2.resize(ns,(W,H),interpolation=cv2.INTER_LINEAR)[...,None]*(.6+.4*np.sin(PY*.09+t*26)[...,None]); lv=g*(.55+.45*np.sin(t*47)*np.sin(t*19)); dark=dark+ns*np.float32([190,172,150])*lv; f+=SPILL*np.float32([40,34,26])*lv
        f=f*(1-sm)+np.clip(dark*(1+(cr-1)*.5),0,255)*sm; rk=cv2.warpAffine(RIM,mv,(W,H))[...,None]*(1-sm); f=f*(1-rk*np.float32([.80,.70,.58])); f*=1-SPILL*.24
    f=sky(f,t if 0 else tl,[(a-TE+6.6,b,c,d,e) for a,b,c,d,e in BM],BMP)
    f=mchars(f,t,q)
    drone(f,t); melon(f,t); f=embers(f,tl); f=boom(f,t)
    e=t-LN[1]
    if 0<e<1.1: rr=np.random.default_rng(8).random((34,4)); k=1-np.exp(-e*5); pf=puffs(f,[(1540+(1 if p[0]>.5 else -1)*(70+190*p[1]*k),690-60*p[2]*k+70*e*e,(10+26*k)*(.6+p[3]*.6),.5*(1-e/1.1)**2) for p in rr]); f=f*(1-pf)+np.float32([250,243,236])*pf
    feathers(f,t)
    g=float(ss(bt(6.0),bt(6.4),t)*(1-ss(bt(7.1),bt(7.5),t)))
    if g>0:   # propellerituul: lumetolm maapinnal
        rr=np.random.default_rng(3).random((40,5)); L=[]
        for p in rr: u=(t*(.9+p[0]*.6)+p[1])%1; sd=1 if p[2]>.5 else -1; L.append((1300+sd*(120+900*u),1120+190*p[3]-30*np.sin(u*np.pi),(16+46*u)*(.6+p[4]*.6),.34*g*np.sin(u*np.pi)))
        pf=puffs(f,L,3.5); f=f*(1-pf)+np.float32([252,246,240])*pf
    f=flakes(f,tl)
    if t<.9: f*=float(ss(0,.9,t))
    return view(f,*mcam(t))
def fr(k): t=k/60; return main(t) if t<TE else frame((t-TE+6.6)%T)
if sys.argv[2]=='s':
    for k,t in enumerate(map(float,sys.argv[3].split(','))): cv2.imwrite(f'/tmp/f{k}.png',fr(round(t*60)))
else:
    a,b=int(sys.argv[2]),int(sys.argv[3]); p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s','1920x1080','-r','60','-i','-','-c:v','libx264','-crf','12','-preset','veryfast','-pix_fmt','yuv420p',sys.argv[4]],stdin=subprocess.PIPE)
    for k in range(a,b): p.stdin.write(fr(k).tobytes())
    p.stdin.close(); p.wait()
