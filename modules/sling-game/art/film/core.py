import os,cv2,numpy as np,sys,subprocess,io
from PIL import Image,ImageDraw,ImageFont
from fontTools.ttLib import TTFont
cv2.setNumThreads(1)
U=os.path.join(os.path.dirname(os.path.abspath(__file__)),'src/'); A0=cv2.imread(U+'2f48664d-image.jpg'); C0=cv2.imread(U+'ce2caa66-image.jpg'); B0=cv2.imread(U+'d79c284f-image.jpg')
S=float(os.environ.get('SK','.7702')); W,H=round(2576*S/2)*2,round(1449*S/2)*2; KS=S/.7702; T=8.0; FPS=60; TXT=sys.argv[1]
B=cv2.resize(B0,(W,H),interpolation=cv2.INTER_AREA).astype(np.float32); A=cv2.resize(A0,(W,H),interpolation=cv2.INTER_AREA).astype(np.float32)
gx,gy=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32)); PX,PY=gx/S,gy/S
def ss(a,b,x): 
    x=np.clip((x-a)/(b-a),0,1); return x*x*(3-2*x)
tau=2*np.pi
def per(t,n,ph=0): return np.sin(tau*(n*t/T+ph))
# ---------- tegelased
i=C0.astype(np.float32); mx=np.maximum(i[...,0],i[...,2]); a=1-np.clip((i[...,1]-mx-34)/215,0,1)
col=(i-(1-a)[...,None]*np.float32([0,255,0]))/np.maximum(a,.25)[...,None]; edge=cv2.dilate((a<.97).astype(np.uint8),np.ones((9,9)))>0
g=col[...,1]; g[edge]=np.minimum(g,np.maximum(col[...,0],col[...,2]))[edge]; col=np.clip(col,0,255)
n,L,ST,_=cv2.connectedComponentsWithStats((a>.35).astype(np.uint8)); K=sorted([k for k in range(1,n) if ST[k,4]>20000],key=lambda k:ST[k,0])
REG=dict(seeme=(.5515,564.85,548.95),flamingo=(.5397,736.39,33.61),nafo=(.5562,821.02,152.05),traktorist=(.5113,929.0,629.23),bavovna=(.5191,901.76,616.39))
EYE=dict(seeme=[(245,773,50,60),(378,752,46,58)],flamingo=[(917,408,38,26),(1000,398,18,22)],nafo=[(1280,770,38,22),(1415,775,28,22)],traktorist=[(1755,777,36,20),(1865,768,28,20)],bavovna=[(2262,778,48,34),(2372,765,40,34)])
FOOT=dict(seeme=(290,1032),flamingo=(800,1100),nafo=(1290,985),traktorist=(1790,985),bavovna=(2275,972))
CH={}
for k,nm in zip(K,REG):
    x,y,w,h=ST[k,:4]; p=8; q=REG[nm]; f=q[0]*S; m=cv2.dilate((L==k).astype(np.uint8),np.ones((7,7)))[y-p:y+h+p,x-p:x+w+p]; aa=a[y-p:y+h+p,x-p:x+w+p]*m; cc=col[y-p:y+h+p,x-p:x+w+p]*aa[...,None]
    # eelkorrutatud, 1:1 lõppmõõdus (1.15x varuga)
    r=f*1.15; sz=(round(aa.shape[1]*r),round(aa.shape[0]*r)); al=cv2.resize(aa,sz,interpolation=cv2.INTER_AREA); cp=cv2.resize(cc,sz,interpolation=cv2.INTER_AREA)
    # valgus suurelt pildilt: madalsageduslik suhe
    M=np.float32([[1/1.15,0,(q[0]*(x-p)+q[1])*S],[0,1/1.15,(q[0]*(y-p)+q[2])*S]]); fa=cv2.warpAffine(al,M,(W,H)); fc=cv2.warpAffine(cp,M,(W,H)); sg=26
    ra=(cv2.GaussianBlur(A*fa[...,None],(0,0),sg)+2)/(cv2.GaussianBlur(fc,(0,0),sg)+2); ra=np.clip(ra,.72,1.3); ra=cv2.warpAffine(ra,cv2.invertAffineTransform(M),sz,borderMode=cv2.BORDER_REPLICATE)
    cp=np.minimum(cp*ra,al[...,None]*255); CH[nm]=dict(im=np.dstack([cp,al*255]).astype(np.float32),x0=x-p,y0=y-p,r=r,q=q)
def eyes(x,y,L,c):
    if c<=.01: return y
    for cx,cy,rx,ry in L:
        d=y-cy; ad=np.abs(d); h=ry*(1-.93*c); Hh=ry*1.8; src=np.where(ad<h,ad*ry/h,ry+(ad-h)/(Hh-h)*(Hh-ry)); wx=1-ss(rx*1.15,rx*1.7,np.abs(x-cx)); y=np.where(ad<Hh,y+(np.sign(d)*src-d)*wx,y)
    return y
def draw(img,nm,hop=0,dx=0,sq=0,rot=0,neck=0,scarf=0,leg=0,bob=0,br=0,blink=0,flip=1,spin=0,mg=0):
    c=CH[nm]; q=c['q']; fx,fy=FOOT[nm]; mg=(260 if spin or flip<1 else 0)+mg; X0=int((q[0]*(c['x0']-60-mg)+q[1]+dx)*S)-4; Y0=int((q[0]*(c['y0']-70-mg)+q[2]-hop)*S)-6; w=int(c['im'].shape[1]/1.15+q[0]*(120+2*mg)*S)+8; h=int(c['im'].shape[0]/1.15+q[0]*(130+2*mg)*S)+12
    X1,Y1=min(W,X0+w),min(H,Y0+h); X0,Y0=max(0,min(W-1,X0)),max(0,min(H-1,Y0)); X1,Y1=max(X1,X0+1),max(Y1,Y0+1); yy,xx=np.mgrid[Y0:Y1,X0:X1].astype(np.float32)
    x=((xx/S)-dx-q[1])/q[0]; y=((yy/S)+hop-q[2])/q[0]; u,v=x-fx,y-fy
    if spin: vm=(c['y0']-fy)/2; v-=vm; cs,sn=np.cos(-spin),np.sin(-spin); u,v=u*cs-v*sn,u*sn+v*cs; v+=vm
    if flip!=1: u=u/flip
    co,si=np.cos(-rot),np.sin(-rot); u,v=(u*co-v*si)/(1+.6*sq),(u*si+v*co)/(1-sq); x,y=u+fx,v+fy
    if nm=='flamingo':
        y=y-bob*ss(1085,880,y); wd=np.exp(-(((x-720)/190)**2+((y-720)/150)**2)); x=x-(x-720)*br*wd; y=y-(y-720)*br*wd
        wn=ss(650,430,y)*np.where(y<530,1,ss(790,870,x)); an=-neck*wn; bx,by=925,640; ux,uy=x-bx,y-by; x,y=bx+ux*np.cos(an)-uy*np.sin(an),by+ux*np.sin(an)+uy*np.cos(an)
        x=x-scarf*np.clip((y-705)/130,0,1.1)**1.6*ss(872,905,x)*(1-ss(850,880,y)); wl=ss(806,836,x)*ss(900,970,y)*(1-ss(1036,1056,y)); y=y-leg*wl; x=x-leg*.5*wl
    else:
        cy=(fy+c['y0'])/2; y=y-br*(fy-y); x=x+br*.5*(x-fx)
    y=eyes(x,y,EYE[nm],blink); s=cv2.remap(c['im'],((x-c['x0'])*c['r']).astype(np.float32),((y-c['y0'])*c['r']).astype(np.float32),cv2.INTER_LINEAR,borderValue=0)
    return (X0,Y0,X1,Y1,s)
def put(img,r):
    X0,Y0,X1,Y1,s=r; d=img[Y0:Y1,X0:X1]; d*=1-s[...,3:]/255; d+=s[...,:3]
# ---------- maskid
bx=(PX>1030)&(PX<1492)&(PY>708)&(PY<1085); m=((B[...,0]>178)&(B[...,2]>105)&(B[...,0]>B[...,2]-4)&bx).astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3))); nn,LL,SS,_=cv2.connectedComponentsWithStats(m); m=(LL==LL[int(880*S),int(1240*S)]).astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(13,13)))
cn,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); m=cv2.drawContours(np.zeros_like(m),cn,-1,1,-1); SM=cv2.GaussianBlur(m.astype(np.float32),(0,0),1.0)[...,None]
RIM=cv2.GaussianBlur(cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(29,29))).astype(np.float32),(0,0),3.5)[...,None]*np.clip((B[...,0:1]-B[...,2:3])/40+.35,0,1)
sb=cv2.GaussianBlur(B*m[...,None],(0,0),9)/np.maximum(cv2.GaussianBlur(m.astype(np.float32),(0,0),9),.05)[...,None]; CR=np.clip(B/np.maximum(sb,1),.55,1.35); CR=1+(CR-1)*m[...,None]
# taevas: üleujutus taevast, kuust ja linnast (kontuurid peatavad)
gr=cv2.cvtColor(B.astype(np.uint8),cv2.COLOR_BGR2GRAY); ff=np.zeros((H+2,W+2),np.uint8); bb=cv2.GaussianBlur(B.astype(np.uint8),(3,3),0)
for s in [(200,200),(2300,300),(1300,320),(1500,500),(700,300),(560,500),(1850,500),(1000,520),(1650,560)]: cv2.floodFill(bb,ff,(int(s[0]*S),int(s[1]*S)),0,(3,)*3,(3,)*3,4|cv2.FLOODFILL_MASK_ONLY|(255<<8))
SKY=ff[1:-1,1:-1]; SKY[(PY>1000)]=0; SKY=cv2.GaussianBlur(cv2.morphologyEx(SKY,cv2.MORPH_CLOSE,np.ones((5,5))).astype(np.float32)/255,(0,0),1.0)[...,None]
# ---------- tekst ekraanil
b=io.BytesIO(); t_=TTFont(os.path.dirname(os.path.abspath(__file__))+'/../../fonts/'+('Rubik-900.woff2' if any(ord(c)>0x3ff for c in TXT) else 'LilitaOne-Regular.woff2')); t_.flavor=None; t_.save(b); b.seek(0); fs=330; fo=ImageFont.truetype(b,fs); wt=fo.getlength(TXT); b.seek(0); fo=ImageFont.truetype(b,int(fs*min(1,690/wt)))
_b=fo.getbbox(TXT,anchor='mm'); ti=Image.new('L',(800,600)); ImageDraw.Draw(ti).text((402-(_b[0]+_b[2])/2,308-(_b[1]+_b[3])/2),TXT,255,font=fo,anchor='mm'); ti=cv2.GaussianBlur(np.array(ti),(0,0),1.6).astype(np.float32)/255
QD=np.float32([[1082,716],[1482,786],[1434,1080],[1036,1006]])*S; HM=cv2.getPerspectiveTransform(np.float32([[0,0],[800,0],[800,600],[0,600]]),QD)
def spot(cx,cy,rx,ry): return np.exp(-(((PX-cx)/rx)**2+((PY-cy)/ry)**2)).astype(np.float32)[...,None]
SPILL=spot(1250,1130,430,95)*(1-SM); FIRE=spot(1288,1300,420,230); FWIN=ss(1180,1215,PX)*(1-ss(1362,1400,PX))*ss(1120,1150,PY)*(1-ss(1290,1345,PY)); FH=np.clip((1350-PY)/230,0,1.2)
TVW=ss(885,985,PX)*(1-ss(1660,1740,PX))*ss(360,560,PY)*(1-ss(1090,1125,PY)); ANT=np.exp(-(((PX-1235)/75)**2+((PY-500)/95)**2)).astype(np.float32); ANT*=(PY<640)
SNOWG=ss(1100,1200,PY)[...,None].astype(np.float32)
rng=np.random.default_rng(4); E1=rng.random((46,5)); F1=rng.random((260,6)); F2=rng.random((240,6))
def hopc(t,t0,d,h):
    u=(t-t0)/d; return h*4*u*(1-u) if 0<u<1 else 0
def ring(t,t0,a,dec,fr): 
    e=t-t0; return a*np.exp(-e*dec)*np.cos(e*fr) if e>0 else 0
def pre(t,t0,l,a): u=(t-t0+l)/l; return a*float(ss(0,.75,u))*(1 if u<1 else 0) if 0<u<1 else 0
def blinkf(t,ts): return max([float(np.exp(-((t-q)/.055)**2)) for q in ts]+[0])
LANDT=4.22; ON=6.95
def power(t):
    if t<LANDT: 
        j=ss(2.85,3.0,t)*(1-ss(3.5,3.6,t)); return 1+.03*np.sin(t*41)*np.sin(t*7)*0+j*.16*np.sin(t*63)*np.sin(t*23)
    if t<ON: return 0
    e=t-ON; return [0,.75,.1,.95,.35][min(4,int(e/.07))] if e<.35 else float(1+.25*np.exp(-(e-.35)*7)*np.cos((e-.35)*20))
BUR=[(4.72,430,330,1.0,0),(5.25,2130,300,1.1,1),(5.75,690,215,.85,1),(6.05,1960,470,.7,0)]; BP=[np.random.default_rng(20+k).random((150,4)) for k in range(len(BUR))]
def pose(t):   # kõik tegelased hetkel t
    nl=LANDT; P={}
    P['seeme']=dict(hop=hopc(t,4.5,.42,62)+hopc(t,4.98,.36,34),rot=.10*per(t,1,.1)*.35+(.16*np.sin((t-4.5)*7.5) if 4.5<t<5.34 else 0),sq=pre(t,4.5,.2,.14)+ring(t,4.92,.12,9,24)*(t<4.98)+ring(t,5.34,.11,7,21)+pre(t,nl+.14,.14,.05),br=.012*per(t,4,.2),blink=blinkf(t,[1.35,3.9,6.6]))
    P['traktorist']=dict(hop=hopc(t,4.68,.4,46)+hopc(t,5.14,.34,26),rot=-.035*per(t,1,.45)+(.09*np.sin((t-4.68)*7.8) if 4.68<t<5.48 else 0),sq=pre(t,4.68,.2,.12)+ring(t,5.08,.10,9,24)*(t<5.14)+ring(t,5.48,.1,7,21),br=.011*per(t,4,.55),blink=blinkf(t,[.7,2.6,5.9]))
    P['bavovna']=dict(hop=hopc(t,4.84,.42,56)+hopc(t,5.32,.34,28),rot=.03*per(t,2,.3)+(-.12*np.sin((t-4.84)*7.5) if 4.84<t<5.66 else 0),sq=pre(t,4.84,.2,.14)+ring(t,5.26,.12,9,24)*(t<5.32)+ring(t,5.66,.11,7,21),br=.015*per(t,4,.8),blink=blinkf(t,[2.0,6.3]))
    lean=ss(7.15,7.45,t)*(1-ss(7.65,7.98,t)); look=ss(2.95,3.2,t)*(1-ss(3.9,4.15,t))
    P['flamingo']=dict(hop=hopc(t,nl+.05,.34,46),rot=.012*per(t,1)-(.05*np.sin((t-nl-.05)/.34*np.pi) if nl+.05<t<nl+.39 else 0),sq=ring(t,nl+.39,.055,8,22),neck=.05*per(t,2,.15)+.03*per(t,3,.6)+.16*look+.13*lean+ring(t,nl+.03,-.2,4.2,11),scarf=9*per(t,3,.2)+5*per(t,5,.7)+ring(t,nl+.1,26,3,13),leg=5*per(t,2,.5)+ring(t,nl+.39,12,5,15),bob=6*per(t,4,.05),br=.016*per(t,4,.3),blink=blinkf(t,[.95,3.05,5.6,7.3]))
    P['nafo']=dict(hop=hopc(t,3.78,LANDT-3.78,168),rot=.02*per(t,2,.2)+(-.22*np.sin((t-3.78)/(LANDT-3.78)*tau) if 3.78<t<LANDT else 0),dx=0,sq=pre(t,3.78,.34,.2)+ring(t,LANDT,.24,8,23)-(.10*np.sin((t-3.78)/(LANDT-3.78)*np.pi) if 3.78<t<LANDT else 0),br=.012*per(t,4,.4),blink=blinkf(t,[1.8,LANDT+.03,6.9]))
    return P
SHD=dict(seeme=(728,1108,95,15,.30),flamingo=(1166,632,50,9,.34),nafo=(1540,696,92,13,.34),traktorist=(1845,1130,82,14,.32),bavovna=(2084,1116,90,14,.30))
def tvq(t): return ring(t,LANDT,.034,8,25)+ring(t,LANDT+.39,.007,9,25)+(.0022*np.sin(t*75)*ss(2.85,3.0,t)*(1-ss(3.5,3.6,t)))
def tvtop(x,q): return q*(1110-650)   # kui palju teleri pealispind vajub
def frame(t):
    q=tvq(t); mxp=gx.copy(); myp=gy.copy()
    h=np.clip(1110-PY,0,470); myp-=(q*h*TVW*S).astype(np.float32); an=ring(t,LANDT,.0,5,19)+per(t,3,.3)*.004
    ay=ring(t,LANDT,26,4.2,24)+3*per(t,4,.2); mxp-=ay*ANT*S
    fl=FWIN*(FH**1.25)*S; mxp-=(fl*(13*np.sin(PY*.030+tau*11*t/T)+8*np.sin(PY*.055+tau*17*t/T+1))).astype(np.float32); myp-=(fl*(15*np.sin(tau*9*t/T+PX*.02)+10*np.sin(tau*14*t/T+PX*.045+2))).astype(np.float32)
    f=cv2.remap(B,mxp.astype(np.float32),myp.astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    # ekraan
    E=power(t); e2=t-LANDT; mv=np.float32([[1,0,0],[0,1,q*170*S]]); sm=cv2.warpAffine(SM,mv,(W,H))[...,None]; cr=cv2.warpAffine(CR,mv,(W,H)); jit=ss(2.85,3.0,t)*(1-ss(3.5,3.6,t)); ov=1-E
    tc=ti
    if jit>0 or (t>ON and t<ON+.6):
        k=jit if jit>0 else 1-ss(ON+.3,ON+.6,t); yy=np.arange(600,dtype=np.float32); off=k*(16*np.sin(yy*.05+t*70)*(np.sin(yy*.011+t*31)>.3)+5*np.sin(yy*.9+t*90)); tc=cv2.remap(ti,(np.arange(800,dtype=np.float32)[None]+off[:,None]).astype(np.float32),np.repeat(yy[:,None],800,1)+0,cv2.INTER_LINEAR)
    tx=cv2.warpPerspective(tc,mv.dot(np.eye(3,dtype=np.float32)).astype(np.float32) if 0 else np.vstack([mv,[0,0,1]]).dot(HM),(W,H),flags=cv2.INTER_AREA)[...,None]
    dark=np.float32([34,24,19])+f*.05+np.float32([52,40,30])*spot(1130,760,170,60)+np.float32([6,20,38])*spot(1300,1060,190,70)*(1+.25*per(t,13,.1)); on=f*np.float32([1.02,1.0,.98])*(.97+.03*np.sin(PY*2.1+t*0)[...,None]); on=on*(1-tx*.93)+np.float32([58,34,20])*tx*.93
    if E>1: on=np.minimum(on*E,255)
    sc=dark+(on-dark)*min(E,1)
    if 0<e2<.42:   # kineskoop kustub: triip ja täpp
        qx=np.dstack([gx,gy]); iv=cv2.invert(np.vstack([mv,[0,0,1]]).dot(HM))[1]; dn=iv[2,0]*gx+iv[2,1]*gy+iv[2,2]; u=(iv[0,0]*gx+iv[0,1]*gy+iv[0,2])/dn; v=(iv[1,0]*gx+iv[1,1]*gy+iv[1,2])/dn; hw=400*(1-ss(.08,.3,e2))+7; hh=300*(1-ss(0,.09,e2))+4; ln=np.exp(-np.clip(np.abs(u-400)-hw,0,None)**2/160-np.clip(np.abs(v-300)-hh,0,None)**2/60)*(1-ss(.28,.42,e2)); sc=sc+ln[...,None].astype(np.float32)*np.float32([255,244,225])
    f=f*(1-sm)+np.clip(sc*(1+(cr-1)*(tx if E>=.5 else .5)),0,255)*sm
    f*=1-SPILL*.24*max(0,1-E); f+=SPILL*np.float32([40,30,18])*max(0,E-1)*1.6
    if E<1: rk=cv2.warpAffine(RIM,mv,(W,H))[...,None]*(1-sm)*(1-E); f=f*(1-rk*np.float32([.80,.70,.58]))
    f=sky(f,t,BUR,BP); return finish(f,t,pose(t),q)
def sky(f,t,BUR,BP):
    lay=None; glow=0
    for (t0,cx,cy,sz,cl),P in zip(BUR,BP):
        e=t-t0
        if -.5<e<0 or 0<=e<1.9:
            if lay is None: lay=np.zeros((H,W,3),np.uint8)
        if -.5<e<0:
            u=1-(-e/.5); y=cy+(1-u)**2*560; pt=(int(cx*S*16),int(y*S*16)); cv2.line(lay,pt,(pt[0],pt[1]+int(46*(1-u)*S*16+30)),(110,190,255),2,cv2.LINE_AA,4)
        elif 0<=e<1.9:
            R=250*sz; al=(1-ss(.75,1.9,e)); glow+=np.exp(-e*4)*sz
            for ip,p in enumerate(P):
                an=(ip*.61803+p[0]*.03)*tau; rr=R*(.22+.78*np.sqrt(p[1])); tw=1 if e<.8 else .45+.55*np.sin(e*45+p[2]*40)
                def at(e): k=1-np.exp(-3.4*e); return cx+np.cos(an)*rr*k,cy+np.sin(an)*rr*k*.95+70*e*e
                if e<0: continue
                x1,y1=at(e); x0,y0=at(max(0,e-.075-.05*p[3])); base=np.array([(70,190,255),(255,170,80)][cl if p[3]>.28 else 1-cl]); hot=np.exp(-e*5); c=(base*(1-hot)+np.array([235,245,255])*hot)*al*max(.15,tw)*min(1,.22+e*1.7)
                cv2.line(lay,(int(x0*S*16),int(y0*S*16)),(int(x1*S*16),int(y1*S*16)),tuple(int(v) for v in c),2,cv2.LINE_AA,4)
    if lay is not None:
        sm4=cv2.resize(lay,(W//4,H//4),interpolation=cv2.INTER_AREA).astype(np.float32); bl=cv2.resize(cv2.GaussianBlur(sm4,(0,0),2.2)*1.5+cv2.GaussianBlur(sm4,(0,0),9)*3.2+cv2.GaussianBlur(sm4,(0,0),34)*5,(W,H),interpolation=cv2.INTER_LINEAR)
        f+=(lay.astype(np.float32)*.95+bl)*SKY*(1-f/330); f+=bl.mean(axis=(0,1))*2.2*SNOWG*(1-f/300)
    # kauge lumi (ainult taeva ees)
    ls=np.zeros((H,W),np.uint8)
    for p in F2:
        tl=H/3; y=(p[1]*tl+t/T*tl)%tl+int(p[4]*3)*tl; x=p[0]*W+14*KS*np.sin(tau*(t/T*(1+int(p[2]*2))+p[3])); cv2.circle(ls,(int(x*16),int(y*16)),int((.7+p[5]*.9)*16*KS),int(110+90*p[3]),-1,cv2.LINE_AA,4)
    f+=ls[...,None].astype(np.float32)*.75*SKY*(1-f/270)
    # tule valgus
    k=1+.5*per(t,13,.1)*.5+.5*per(t,21,.4)*.35+.2*per(t,8,.7); f+=FIRE*np.float32([14,40,78])*.42*k*(1-f/310)
    return f
def flakes(f,t):
    # lähedane lumi
    ln=np.zeros((H,W),np.uint8); lb=np.zeros((H//2,W//2),np.uint8)
    for j,p in enumerate(F1):
        tl=H if j%3==0 else H/2; y=(p[1]*tl+t/T*tl)%tl+(0 if tl==H else (p[4]>.5)*tl); x=p[0]*W+KS*(22 if tl==H else 14)*np.sin(tau*(t/T*(1+int(p[2]*2))+p[3]))
        if j%13==0: cv2.circle(lb,(int(x*8),int(y*8)),int((2.4+2.6*p[5])*16*KS),int(110+60*p[3]),-1,cv2.LINE_AA,4)
        else: cv2.circle(ln,(int(x*16),int(y*16)),int((1.0+1.5*p[5])*16*KS),int(170+80*p[3]),-1,cv2.LINE_AA,4)
    lb=cv2.resize(cv2.GaussianBlur(lb,(0,0),2.0),(W,H),interpolation=cv2.INTER_LINEAR); al=np.clip(cv2.GaussianBlur(ln,(0,0),.7).astype(np.float32)*.9+lb*.55,0,255)[...,None]/255; f=f*(1-al)+np.float32([255,250,246])*al
    return f
def embers(f,t):
    ad=np.zeros((H//2,W//2,3),np.uint8)
    for p in E1:
        u=(t/T*(2+int(p[2]*3))+p[1])%1; x=1288+(p[0]-.5)*110+34*np.sin(u*7+p[3]*6)*u; y=1290-u*(330+200*p[4]); c=min(1,u*8)*(1-u)**1.2; cv2.circle(ad,(int(x*S*8),int(y*S*8)),int((1.7-1.0*u)*16*.62),(int(60*c),int(170*c),int(255*c)),-1,cv2.LINE_AA,4)
    ad=cv2.resize(ad,(W,H),interpolation=cv2.INTER_LINEAR).astype(np.float32); f+=ad+cv2.resize(cv2.GaussianBlur(cv2.resize(ad,(W//4,H//4),interpolation=cv2.INTER_AREA),(0,0),3),(W,H))*1.6
    return f
def puffs(f,L,sg=3.2):   # L: x,y,r,alfa (plaadi px)
    pf=np.zeros((H//4,W//4),np.float32)
    for x,y,r,a in L: cv2.circle(pf,(int(x*S/4*8),int(y*S/4*8)),max(8,int(r*S/4*8)),float(a),-1,cv2.LINE_AA,3)
    pf=np.clip(cv2.resize(cv2.GaussianBlur(pf,(0,0),sg*KS),(W,H),interpolation=cv2.INTER_CUBIC),0,1)[...,None]; return pf
def view(f,cx,cy,z,ox=0,oy=0):   # cx,cy plaadi px; z=1: 1920 px = 2576*.968 plaadi px
    s4=cv2.resize(np.clip(f-190,0,65),(W//4,H//4),interpolation=cv2.INTER_AREA); f=f+cv2.resize(cv2.GaussianBlur(s4,(0,0),7*KS),(W,H))*.42
    k=z*.7702; hw,hh=960/k,540/k; cx=min(max(cx-ox/k,hw+1),2575-hw); cy=min(max(cy-oy/k,hh+1),1448-hh); k/=S
    return cv2.warpAffine(np.clip(f,0,255).astype(np.uint8),np.float32([[k,0,960-k*cx*S],[0,k,540-k*cy*S]]),(1920,1080),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
def loopcam(t): return 1288,724.5,1.012+.010*per(t,1,-.25)+ring(t,LANDT,.006,7,18),6*per(t,1),ring(t,LANDT,5,8,40)
def shadow(f,cx,cy,rx,ry,al,hp=0):
    g=1+hp/220; X0,X1,Y0,Y1=[max(0,int(v*S)) for v in (cx-rx*3,cx+rx*3,cy-ry*4,cy+ry*4)]
    if X1>X0 and Y1>Y0: f[Y0:Y1,X0:X1]*=1-(al/g/g*np.exp(-(((PX[Y0:Y1,X0:X1]-cx)/(rx*g))**2+((PY[Y0:Y1,X0:X1]-cy)/(ry*g))**2)))[...,None]
def blurred(f,fn,sub):   # liikumishägu: fn(j/(sub-1)-.5) -> kiht
    acc=None
    for j in range(sub):
        X0,Y0,X1,Y1,s=fn(j/(sub-1)-.5)
        if acc is None: acc=np.zeros((H,W,4),np.float32); bb=[X0,Y0,X1,Y1]
        acc[Y0:Y1,X0:X1]+=s/sub; bb=[min(bb[0],X0),min(bb[1],Y0),max(bb[2],X1),max(bb[3],Y1)]
    X0,Y0,X1,Y1=bb; put(f,(X0,Y0,X1,Y1,acc[Y0:Y1,X0:X1]))
def finish(f,t,P,q):   # lõpukaadri kordus
    for nm,(cx,cy,rx,ry,al) in SHD.items(): shadow(f,cx,cy+(tvtop(cx,q) if nm in('flamingo','nafo') else 0),rx,ry,al,P[nm]['hop'])
    for nm in ('flamingo','nafo','seeme','bavovna','traktorist'):
        d=pose(t+1/240)[nm]['hop']-pose(t-1/240)[nm]['hop']; sub=1 if abs(d)<1.6 else int(min(16,5+abs(d)*1.4))
        def fn(k,nm=nm):
            tt=t+k/FPS*.6; pj=pose(tt)[nm]; sk=tvtop(0,tvq(tt)) if nm in('flamingo','nafo') else 0
            if nm=='flamingo': import act,flam; pj=act.loop(tt); pj['hop']-=sk; return flam.draw(pj)
            pj['hop']-=sk; return draw(f,nm,**pj)
        put(f,fn(0)) if sub==1 else blurred(f,fn,sub)
    f=embers(f,t); e=t-LANDT
    if 0<e<1.1:
        rr=np.random.default_rng(8).random((34,4)); k=1-np.exp(-e*5); pf=puffs(f,[(1540+(1 if p[0]>.5 else -1)*(70+190*p[1]*k),690-60*p[2]*k+70*e*e,(10+26*k)*(.6+p[3]*.6),.5*(1-e/1.1)**2) for p in rr]); f=f*(1-pf)+np.float32([250,243,236])*pf
    return view(flakes(f,t),*loopcam(t))
