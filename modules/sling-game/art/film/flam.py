# flamingo luustik: kihid ühest pildist, võrgu moonutus (rast.c). Mõõdud tegelaste lehe pikslites.
import ctypes,os,cv2,numpy as np
from core import CH,S,W,H,KS,ss
_L=ctypes.CDLL(os.path.join(os.path.dirname(os.path.abspath(__file__)),'rast.so')); fp=np.ctypeslib.ndpointer(np.float32,flags='C'); ip=np.ctypeslib.ndpointer(np.int32,flags='C')
_L.rast.argtypes=[fp,ctypes.c_int,ctypes.c_int,fp,ctypes.c_int,ctypes.c_int,fp,fp,ip,ctypes.c_int]
c=CH['flamingo']; Q=c['q']; r=c['r']; x0,y0=c['x0'],c['y0']; PAD=60   # veeris, et osad mahuks
IM=cv2.copyMakeBorder(c['im'],PAD,PAD,PAD,PAD,cv2.BORDER_CONSTANT,value=0).astype(np.float32); x0-=PAD/r; y0-=PAD/r; th_,tw_=IM.shape[:2]
def P(L): return (np.float32(L)-[x0,y0])*r
def poly(L,sg=.6,ss_=4):
    m=np.zeros((th_*ss_,tw_*ss_),np.uint8); cv2.fillPoly(m,[(P(L)*ss_).round().astype(np.int32)],255); m=cv2.resize(m,(tw_,th_),interpolation=cv2.INTER_AREA).astype(np.float32)/255; return cv2.GaussianBlur(m,(0,0),sg)[...,None] if sg else m[...,None]
def smp(x,y): p=P([(x,y)])[0].round().astype(int); return IM[p[1]-1:p[1]+2,p[0]-1:p[0]+2].mean((0,1))
def curve(L,n=40):   # sile joon läbi punktide
    from scipy.interpolate import PchipInterpolator as I
    L=np.float32(L); d=np.r_[0,np.cumsum(np.hypot(*np.diff(L,axis=0).T))]; u=np.linspace(0,d[-1],n); return np.stack([I(d,L[:,0])(u),I(d,L[:,1])(u)],1)
def paint(im,fill=None,line=None,w=8,col=(255,)*3,dark=None,sc=4):   # joonistab täidise ja kontuuri tekstuuri
    A=np.zeros((th_*sc,tw_*sc),np.uint8)
    if fill is not None: cv2.fillPoly(A,[(P(fill)*sc).round().astype(np.int32)],255); a=cv2.resize(A,(tw_,th_),interpolation=cv2.INTER_AREA).astype(np.float32)[...,None]/255; im=im*(1-a)+np.float32([*col[:3],255])*a
    if line is not None: A[:]=0; cv2.polylines(A,[(P(line)*sc).round().astype(np.int32)],False,255,max(1,round(w*r*sc))); a=cv2.resize(A,(tw_,th_),interpolation=cv2.INTER_AREA).astype(np.float32)[...,None]/255; im=im*(1-a)+np.float32([*dark[:3],255])*a
    return im
DK=smp(1036,563); PK=smp(880,745); PD=smp(850,840)
# ---- lõikekujud
JL=curve([(926,445),(945,454),(970,460),(990,467),(1008,478),(1021,492),(1030,512),(1034,535),(1034,566)])
JAW=[*(JL-[0,2.5]),(1024,574),(1012,540),(1001,515),(985,501),(962,492),(945,489),(930,470),(921,450)]; JAWX=[*(JL+[0,3.5]),(1024,574),(1010,545),(998,519),(983,504),(960,496),(949,487),(932,458)]
NK=[(780,270),(1110,270),(1110,590),(985,590),(961,601),(961,630),(957,638),(940,642),(918,636),(893,617),(877,593),(866,568),(858,548),(842,535),(790,515)]
RING=[(870,560),(856,561),(846,575),(832,592),(832,622),(846,652),(872,682),(900,699),(935,707),(965,704),(985,686),(993,662),(990,632),(983,610),(966,597),(961,601),(961,630),(957,638),(940,642),(918,636),(893,617),(877,593)]
T1=[(903,690),(933,690),(934,760),(926,800),(926,815),(872,806),(872,790),(890,745)]; T2=[(927,690),(972,690),(984,740),(986,800),(984,836),(912,844),(914,815),(925,790),(931,740)]
LEGS=[(640,872),(700,868),(722,871),(760,872),(778,883),(805,887),(840,880),(900,900),(900,1130),(640,1130)]
STAND=[(774,874),(822,874),(806,935),(806,1048),(880,1075),(884,1115),(735,1112),(735,1062),(762,1042),(764,955)]
THIGH=[(699,867),(722,871),(712,886),(699,903),(690,922),(664,922),(662,905),(676,892)]; SHIN=[(690,901),(699,902.5),(740,911),(778,918),(800,922),(838,929),(858,940),(826,952),(815,947),(796,943),(750,936),(700,929),(690,928.5)]
KC=[(684+19.5*np.cos(a),909+19.5*np.sin(a)) for a in np.linspace(0,2*np.pi,40)]; KI=[(684+14*np.cos(a),909+14*np.sin(a)) for a in np.linspace(0,2*np.pi,40)]; TOES=[(818,930),(845,918),(862,930),(886,980),(890,1015),(872,1050),(845,1046),(818,1034),(808,975),(806,945)]
# ---- kihid
one=np.ones((th_,tw_,1),np.float32)
neck=IM*poly(NK)
neck=neck*1; ext=paint(np.zeros_like(IM),fill=[(866,560),(962,600),(966,640),(955,690),(905,690),(885,640)],col=smp(925,600)); ext=paint(ext,line=curve([(868,566),(884,610),(905,690)]),w=9,dark=DK); ext=paint(ext,line=[(962,600),(964,640),(955,690)],w=9,dark=DK); neck=ext*(1-neck[...,3:]/255)+neck
# kulm eraldi, alla nahk
bm=poly([(884,358),(912,357),(938,365),(950,361),(957,368),(952,382),(938,384),(915,374),(886,374)],.4); hd=neck.copy(); bmk=(cv2.dilate(bm,np.ones((3,3)))>.05).astype(np.uint8); skin=cv2.inpaint(np.clip(hd[...,:3],0,255).astype(np.uint8),bmk,3,cv2.INPAINT_TELEA).astype(np.float32); BROW=neck*np.clip((smp(925,350)[1]*.80-cv2.GaussianBlur(neck[...,1],(0,0),.01))/40,0,1)[...,None]*bm; neck[...,:3]=np.where(bmk[...,None]>0,skin,neck[...,:3])
JAWT=IM*poly(JAW,.4); UP=neck*(1-poly(JAWX,.3)*poly([(800,440),(1100,440),(1100,600),(800,600)],0))
ring=IM*poly(RING); tail1=IM*poly(T1); tail2=IM*poly(T2)
lm=poly(LEGS,.4); body=IM*(1-poly(NK))*(1-lm)
body=body*(1-poly(T2+[],.3)*0); CHEST=curve([(968,672),(963,715),(951,765),(930,808),(900,842)]); rest=poly([(868,680),(1000,680),(1000,850),(868,850)],0)*np.clip(poly(T1,.8)+poly(T2,.8)+poly([(925,690),(1000,690),(1000,850),(905,850),(920,815)],.4),0,1)
pt=paint(np.zeros_like(IM),fill=[(850,640),*CHEST,(850,850)],col=PK); low=np.clip((np.arange(th_)/r+y0-790)/45,0,1)[:,None,None]; pt[...,:3]=pt[...,:3]*(1-low)+PD[:3]*low*pt[...,3:]/255; pt=paint(pt,line=CHEST,w=8.5,dark=DK); body=body*(1-rest)+pt*rest; body=body*(1-poly(RING,.4))+paint(np.zeros_like(IM),fill=[(866,585),(960,640),*CHEST[:3],(900,700)],col=PK)*poly(RING,.4)
stand=IM*lm*poly(STAND,.4); leg=IM*lm
# tugijala varjatud koht (kõver jalg läheb eest läbi): ridade vahel ühtlane üleminek
Y=lambda y:int(round((y-y0)*r)); a_,b_=Y(897),Y(958); sa,sb=IM[a_].copy(),IM[b_].copy(); shf=(P([(785,958)])-P([(793,897)]))[0][0]; ux=np.arange(tw_,dtype=np.float32)
sft=lambda q,d:np.stack([np.interp(ux-d,ux,q[:,j]) for j in range(4)],1).astype(np.float32)
for y in range(a_,b_+1):
    k=(y-a_)/(b_-a_); ra=sft(sa,shf*k); rb=sft(sb,-shf*(1-k)); cx=(793-8*k-x0)*r; w_=(np.abs(ux-cx)<22*r)[:,None]; stand[y]=np.where(w_,ra*(1-k)+rb*k,0)
LD=smp(730,933); PL=smp(794,900); ov=lambda a,b:a*(1-b[...,3:]/255)+b
up=paint(np.zeros_like(IM),fill=[(784,830),(812,830),(808,892),(783,892)],col=PL); up=paint(paint(up,line=[(790,830),(785,892)],w=5.5,dark=LD),line=[(811,830),(806,892)],w=5.5,dark=LD); stand=ov(up,stand)
kc=paint(np.zeros_like(IM),fill=KC,col=LD); ki=paint(np.zeros_like(IM),fill=KI,col=PL)
thu=paint(np.zeros_like(IM),fill=[(722,843),(746,845),(713,882),(690,880)],col=PL); thu=paint(paint(thu,line=[(724,843),(692,879)],w=5.5,dark=LD),line=[(745,845),(712,881)],w=5.5,dark=LD)
thigh=ov(ov(ov(kc,ki),thu),leg*poly(THIGH,.4)); thin=ov(ki,leg*poly([(700,882),(710,882),(694,905),(690,918),(675,918),(671,908),(678,900)],.8))
shin=ov(ov(kc,ki),leg*poly(SHIN,.4)); toes=leg*poly(TOES,.4)
# ---- võrk
def mesh(t,cell=9):
    yy,xx=np.where(t[...,3]>2); a0,a1,b0,b1=max(0,xx.min()-3),min(tw_-2,xx.max()+3),max(0,yy.min()-3),min(th_-2,yy.max()+3); nx=max(2,int(np.ceil((a1-a0)/(cell*r)))+1); ny=max(2,int(np.ceil((b1-b0)/(cell*r)))+1); X,Yv=np.meshgrid(np.linspace(a0,a1,nx),np.linspace(b0,b1,ny)); uv=np.stack([X,Yv],-1).reshape(-1,2).astype(np.float32); cum=cv2.integral((t[...,3]>1).astype(np.float32)); F=[]
    for j in range(ny-1):
        for i in range(nx-1):
            k=j*nx+i; u0,v0=np.floor(uv[k]).astype(int); u1,v1=np.ceil(uv[k+nx+1]).astype(int)+1
            if cum[v1,u1]-cum[v0,u1]-cum[v1,u0]+cum[v0,u0]>0: F+=[(k,k+1,k+nx+1),(k,k+nx+1,k+nx)]
    return np.ascontiguousarray(t,np.float32),uv.copy(),np.ascontiguousarray(np.int32(F)),uv/r+[x0,y0]
M=dict(stand=mesh(stand),thigh=mesh(thigh),shin=mesh(shin),thin=mesh(thin,5),toes=mesh(toes),body=mesh(body,14),neck=mesh(UP,8),jaw=mesh(JAWT,8),brow=mesh(BROW,6),ring=mesh(ring,8),tail1=mesh(tail1,7),tail2=mesh(tail2,7))
def R(a,p,sx=1,sy=None):   # pööre (rad, päripäeva) ümber punkti
    c_,s_=np.cos(a),np.sin(a); sy=sx if sy is None else sy; A=np.float64([[c_*sx,-s_*sy],[s_*sx,c_*sy]]); return np.c_[A,np.float64(p)-A@np.float64(p)]
def mul(A,B): return np.c_[A[:,:2]@B[:,:2],A[:,:2]@B[:,2]+A[:,2]]
def ap(A,p): return p@A[:,:2].T+A[:,2]
def mix(p,Ts,Ws): return sum(ap(T,p)*w[:,None] for T,w in zip(Ts,Ws))
def sx_(a,b,x): return ss(a,b,x)
# silm: kogu tegevus silmamunas joonistatakse iga kaadri jaoks tekstuuri peale
EB=P([(880,366),(1018,436)]); ea0,eb0=np.floor(EB[0]).astype(int); ea1,eb1=np.ceil(EB[1]).astype(int); eS=6; LID=smp(915,388); 
def eyes(tex,px,py,lid,blink):
    t=tex.copy(); h_,w__=(eb1-eb0)*eS,(ea1-ea0)*eS; T=lambda L:(((np.float32(L)-[x0,y0])*r-[ea0,eb0])*eS); lay=np.zeros((h_,w__,4),np.float32); D=np.float32([*DK[:3],255]); k=r*eS
    def fillm(fn): m=np.zeros((h_,w__),np.uint8); fn(m); return m>0
    def oneeye(E,pc,pr,line,rng,pg):
        yl=line-23*lid+rng*blink*(.82+.95*lid); xs=np.arange(w__)/k+(ea0/r+x0); ys=np.arange(h_)/k+(eb0/r+y0); XX,YY=np.meshgrid(xs,ys); bow=YY-(yl+((XX-917)/60)**2*-6*(1-2*blink)+(XX-917)*.05*(1-lid))
        ins=fillm(lambda m:cv2.fillPoly(m,[T(E).round().astype(np.int32)],255)); lay[ins]=np.float32([252,250,248,255]); pu=fillm(lambda m:cv2.circle(m,tuple(int(v) for v in T([(pc[0]+px*pg,pc[1]+py*pg)])[0].round()),int(pr*k),255,-1)); lay[ins&pu]=D; lay[ins&(bow<0)]=np.float32([*LID[:3],255]); lay[ins&(np.abs(bow)<3.6+blink)]=D; q=fillm(lambda m:cv2.polylines(m,[T(E).round().astype(np.int32)],True,255,int(5*k))); lay[q]=D
    an=np.linspace(0,2*np.pi,48); el=np.stack([917+27.5*np.cos(an),402+27*np.sin(an)],1); oneeye(el,(905.5,403),10.5,400.5,24,1)
    oneeye([(987,399),(985,389),(992,381),(1001,381),(1008,390),(1010,402),(1010,414),(1001,409),(992,403)],(990,405),6.5,399.5,12,.42)
    s=cv2.resize(lay,(w__//eS,h_//eS),interpolation=cv2.INTER_AREA); d=t[eb0:eb1,ea0:ea1]; d*=1-s[...,3:]/255; d+=s; return t
nJ=len(JL)-6; JM=np.float64(JL[2:2+nJ]); M['mouth']=(np.ascontiguousarray(np.zeros_like(IM)+np.float32([48,20,92,255])),np.full((2*nJ,2),20,np.float32),np.ascontiguousarray(np.int32([t for i in range(nJ-1) for t in((i,i+1,nJ+i+1),(i,nJ+i+1,nJ+i))])),None)
D0=dict(hop=0,dx=0,sq=0,rot=0,bx=0,by=0,lean=0,n0=0,n1=0,nh=0,st=0,jaw=0,px=0,py=0,lid=0,blink=0,brow=0,brot=0,s1=0,s2=0,s3=0,s4=0,hip=0,knee=0,foot=0,tail=0,wing=0,br=0)
FT=(800,1100); HP=np.float64([797,868]); KN=np.float64([783,950]); AN=np.float64([779,1056]); J0,J1,JH=(925,628),(868,520),(868,432); HB=np.float64([712,858]); KB=np.float64([676,911]); AB=np.float64([840,936])
def rig(p):
    p={**D0,**p}; B=mul(np.float64([[1,0,p['bx']],[0,1,p['by']]]),R(p['lean'],HP)); out=[]
    # tugijalg: pahkluu püsib maas, põlv paindub taha
    h=ap(B,HP[None])[0]; L1,L2=np.hypot(*(HP-KN)),np.hypot(*(KN-AN)); d=h-AN; D=np.hypot(*d); k=max(1,D/(L1+L2)*1.0005); a,b=L1*k,L2*k; c_=np.clip((b*b+D*D-a*a)/(2*b*D),-1,1); an=np.arctan2(d[1],d[0])-np.arccos(c_); kn=AN+b*np.array([np.cos(an),np.sin(an)])
    rest_=lambda u,v:np.arctan2(v[1]-u[1],v[0]-u[0]); da=rest_(kn,h)-rest_(KN,HP); db=rest_(AN,kn)-rest_(AN,KN); Ts=R(da,HP); Ts[:,2]+=h-HP; Tk=R(db,AN); v=M['stand'][3]; w1=ss(965,935,v[:,1]); w2=ss(1064,1046,v[:,1]); I=np.float64([[1,0,0],[0,1,0]]); out.append(('stand',mix(v,[Ts,Tk,I],[w1,w2-w1,1-w2])))
    # kõver jalg
    Th=mul(B,R(p['hip'],HB)); Tn=mul(Th,R(p['knee'],KB)); Tt=mul(Tn,R(p['foot'],AB)); v=M['shin'][3]; wt=ss(822,848,v[:,0]); out+=[('thigh',ap(Th,M['thigh'][3])),('shin',mix(v,[Tn,Tt],[1-wt,wt])),('thin',ap(Th,M['thin'][3])),('toes',ap(Tt,M['toes'][3]))]
    # keha: saba, tiib, hingamine
    v=M['body'][3].copy(); wb=np.exp(-(((v[:,0]-740)/170)**2+((v[:,1]-730)/130)**2))[:,None]; v=v+(v-[740,740])*p['br']*wb; wt=ss(650,560,v[:,0]); wg=np.exp(-(((v[:,0]-660)/95)**2+((v[:,1]-705)/60)**2))*ss(845,760,v[:,0]); v=ap(R(p['tail'],(660,740)),v)*wt[:,None]+v*(1-wt[:,None]); v=ap(R(p['wing'],(840,650)),v)*wg[:,None]+v*(1-wg[:,None]); out.append(('body',ap(B,v)))
    # kael ja pea
    A0=mul(B,R(p['n0'],J0,1,1+p['st'])); A1=mul(A0,R(p['n1'],J1)); A2=mul(A1,R(p['nh'],JH,1,1/(1+p['st'])))
    def head(v):
        x,y=v[:,0],v[:,1]; t0=ss(650,575,y); t1=ss(585,470,y); hb=np.maximum(ss(500,425,y),ss(905,945,x-np.clip(y-485,0,None)*.62)*ss(592,570,y)); t1=np.maximum(t1,hb); t0=np.maximum(t0,t1); return mix(v,[B,A0,A1,A2],[1-t0,t0-t1,t1-hb,hb])
    Aj=mul(A2,R(p['jaw'],(930,447))); out.append(('mouth',np.concatenate([ap(A2,JM-[0,3]),ap(Aj,JM+[0,3])]) if p['jaw']>.008 else None)); out.append(('jaw',ap(Aj,M['jaw'][3]))); out.append(('neck',head(M['neck'][3]))); out.append(('brow',ap(mul(A2,mul(np.float64([[1,0,0],[0,1,-p['brow']]]),R(p['brot'],(920,370)))),M['brow'][3])))
    # sall
    G=mul(B,R(p['n0']*.4,J0))
    for n,pv,a1,a2 in(('tail1',(916,692),p['s1'],p['s2']),('tail2',(950,692),p['s3'],p['s4'])):
        X=mul(G,R(a1,pv)); Yv=mul(X,R(a2,(pv[0],762))); v=M[n][3]; w0=ss(690,712,v[:,1]); w=ss(730,800,v[:,1]); out.append((n,mix(v,[G,X,Yv],[1-w0,w0-np.minimum(w0,w),np.minimum(w0,w)])))
    out.append(('ring',ap(G,M['ring'][3])))
    # terve kuju: vetrumine, kalle, asukoht -> ekraan
    Z=mul(R(p['rot'],FT),R(0,FT,1+.6*p['sq'],1-p['sq'])); q=Q[0]*S; Z=mul(np.float64([[q,0,(Q[1]+p['dx'])*S],[0,q,(Q[2]-p['hop'])*S]]),Z); return [(n,ap(Z,v)) for n,v in out if v is not None],p,mul(Z,A2)
def draw(p):
    L,p,HZ=rig(p); a=np.concatenate([v for _,v in L]); X0,Y0=np.floor(a.min(0)).astype(int)-2; X1,Y1=np.ceil(a.max(0)).astype(int)+3; X0,Y0=max(0,min(W-2,X0)),max(0,min(H-2,Y0)); X1,Y1=max(X0+1,min(W,X1)),max(Y0+1,min(H,Y1)); D=np.zeros((Y1-Y0,X1-X0,4),np.float32)
    for n,v in L:
        t,uv,F,_=M[n]
        if n=='neck': t=np.ascontiguousarray(eyes(t,p['px'],p['py'],p['lid'],p['blink']))
        _L.rast(D,D.shape[1],D.shape[0],t,tw_,th_,np.ascontiguousarray(v-[X0,Y0],np.float32),np.ascontiguousarray(uv,np.float32),F,len(F))
    return X0,Y0,X1,Y1,D
def beak(p): return ap(rig(p)[2],np.float64([[930,300]]))[0]/S   # pealagi plaadi pikslites (jutumulli koht)
