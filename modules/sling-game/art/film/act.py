# flamingo mäng: võtmepoosid -> vedrud (järellainetus) -> luustik (flam.py). Aeg sekundites, taktid bt() järgi.
import numpy as np
from core import ss,per,pose,ring,hopc,T,LANDT,tau
import flam
BAR=2.08; T0=3.2; TE=1727/60; HZ=240
def bt(b): return T0+b*BAR
tB=bt(8); L0,L1,N1=bt(9.55),bt(10.05),bt(10.5)
#      sagedus Hz, sumbuvus
SP=dict(n0=(1.9,.62),n1=(2.5,.55),nh=(3.1,.55),st=(2.2,.6),by=(3.4,.55),bx=(3,.6),lean=(1.9,.5),hip=(2.4,.55),knee=(2.9,.5),foot=(3.6,.45),wing=(3.4,.5),tail=(3,.4),jaw=(8,.9),px=(8,1),py=(8,1),lid=(6,.9),blink=(9,1),brow=(5,.65),brot=(5,.7))
N={k:0 for k in SP}; N.update(px=8,lid=.05)
def track(keys,n,add=None,kick=(),t0=0,per_=0):   # keys: (aeg, {muudatused}); poos püsib järgmise võtmeni
    tt=np.arange(n)/HZ+t0; keys=sorted(keys,key=lambda k:k[0]); cur=dict(N); out={}; tr={k:np.zeros(n) for k in SP}; 
    marks=[(-1e9,dict(N))]
    for a,d in keys: cur={**cur,**d}; marks.append((a,dict(cur)))
    tm=np.array([m[0] for m in marks]); ix=np.searchsorted(tm,tt,side='right')-1
    for k in SP: tr[k]=np.array([m[1][k] for m in marks])[ix]
    if add: add(tt,tr)
    for k,(f,z) in SP.items():
        w=tau*f; x=tr[k][0]; v=0; o=np.zeros(n); dt=1/HZ; ks=[(int((a-t0)*HZ),d[k]) for a,d in kick if k in d]
        for i in range(n):
            for j,val in ks:
                if i==j: x,v=val
            v+=(w*w*(tr[k][i]-x)-2*z*w*v)*dt; x+=v*dt; o[i]=x
        out[k]=o
    return tt,out
def scarf(o,rot,extra,wind,n):   # kaks otsa, kaks lüli: kiirendus tuleb salli rõnga liikumisest
    dt=1/HZ; X=o['bx']+o['lean']*240+rot*470+o['n0']*18; ax=np.gradient(np.gradient(X,dt),dt); k=np.exp(-np.linspace(-2.5,2.5,25)**2); ax=np.clip(np.convolve(ax,k/k.sum(),'same'),-9000,9000)+extra; R=[]
    for L,f1,f2,ph in((112,1.25,2.1,0),(136,1.08,1.85,1.7)):
        a=b=va=vb=0; A=np.zeros(n); Bb=np.zeros(n)
        for i in range(n):
            w1,w2=(tau*f1)**2,(tau*f2)**2; gust=wind[i]*(1+.35*np.sin(i*dt*23+ph)+.25*np.sin(i*dt*41+2*ph))
            va+=(-w1*np.sin(a)-2.6*va+ax[i]/L*.75+gust*w1*.62)*dt; vb+=(-w2*(b-a)-3.4*vb+gust*w2*.22*np.sin(i*dt*31+ph))*dt; a=np.clip(a+va*dt,-1.15,1.15); b=b+vb*dt; A[i]=a; Bb[i]=np.clip(b,a-.8,a+.8)
        R.append((A,Bb))
    g=-(o['lean']+.4*o['n0']+rot); (a1,b1),(a2,b2)=R; o['s1'],o['s2'],o['s3'],o['s4']=a1*.75+g,b1-a1,a2*.8+g,b2-a2
# ---- põhifilm
E=ss
KM=[(0,dict(px=0)),(1.25,dict(px=22,nh=.05)),(2.32,dict(lid=.95,brow=12,n0=-.14,nh=-.05,st=.07,by=-5)),(3.0,dict(lid=.1,brow=0,n0=.04,nh=.03,st=0,by=0,px=20)),
 (bt(1.35),dict(px=26,py=2,nh=.07,brow=7,brot=.06)),(bt(2.05),dict(px=18,brow=0,brot=0,nh=0)),(bt(2.4),dict(px=-4,py=-11,lid=.5,nh=-.10,n0=-.05)),(bt(2.75),dict(px=20,py=0,lid=.05,nh=.04,n0=.05)),(bt(3.3),dict(n0=.24,n1=-.06,nh=-.10,st=.05,lid=.35,brow=6)),
 (bt(3.93),dict(n0=-.26,n1=-.16,nh=-.20,lid=.2,blink=.85,brow=12,st=.04)),(bt(4.16),dict(n0=-.12,n1=.02,nh=.06,blink=0,st=.15,by=-7,lid=.35,brow=14,brot=-.08,px=22,hip=-.12)),
 (bt(4.52),dict(lean=.19,hip=1.05,knee=1.62,foot=-.35,n0=-.02,n1=-.30,nh=-.02,st=.10,blink=.42,lid=0,brow=8,wing=-.16,tail=-.12,by=-9)),(bt(5.04),dict(blink=.25,px=26)),(bt(5.2),dict(lean=0,hip=0,knee=0,foot=0,n0=0,n1=0,nh=.10,st=.03,blink=0,brow=0,brot=0,wing=0,tail=0,by=0,px=18)),
 (bt(5.45),dict(nh=0)),(bt(5.72),dict(px=27,py=-7,lid=.6,brow=10,nh=-.14,n0=-.06,st=.07)),(bt(6.3),dict(px=25,py=-10,nh=-.20,n0=-.16,n1=.06,lid=.5,lean=-.05,by=6)),(bt(7.05),dict(py=-17,lid=1,brow=16,nh=-.30,n0=-.08,n1=-.04,st=.15,lean=0,by=-6,jaw=.05)),(bt(7.62),dict(jaw=.17,px=24)),(bt(7.80),dict(py=3,px=26,nh=-.04,lid=1.05)),
 (bt(7.88),dict(by=44,bx=-16,n0=-.40,n1=.62,nh=-.16,st=-.05,blink=1,jaw=0,lid=.3,brow=-3,hip=-.25,wing=.12)),(bt(8.32),dict(by=16,bx=-6,n0=-.10,n1=.16,nh=.02,blink=0,lid=1,brow=14,px=24,hip=0,wing=0,st=0)),(bt(8.6),dict(by=2,bx=0,n0=0,n1=0,nh=0,blink=.95,lid=0,brow=0)),(bt(8.88),dict(blink=0,px=27,py=1,lid=-.02,brow=-5,brot=.08,nh=.07,n0=.05)),
 (bt(9.05),dict(px=24,py=6,n0=.14,nh=.05,lid=.4,brow=8,brot=0)),(bt(9.28),dict(px=26,py=-8,nh=-.08,n0=0,lid=.3,brow=-2)),(L0-.34,dict(by=42,lean=.14,n0=.30,n1=-.34,nh=.04,st=-.05,wing=-.24,tail=.16,hip=.25)),
 (L1,dict(by=0,lean=0,n0=0,n1=0,nh=0,st=.03,wing=0,tail=0,hip=0,knee=0,foot=0,px=10,py=0,lid=.2,brow=0,brot=0,jaw=0,blink=0)),(L1+.45,dict(px=20,blink=.35,nh=.05)),(N1-.18,dict(px=26,py=-8,lid=.8,blink=0,nh=-.06)),(N1+.42,dict(px=27,py=2,lid=-.03,brow=-6,brot=.09,nh=.09,n0=.06)),(bt(11.35),dict(px=-3,py=-12,lid=.5,brow=3,brot=0,nh=-.10,n0=-.03)),(bt(11.7),dict(px=16,py=0,lid=.05,brow=0,nh=0,n0=0,st=.05)),
 (bt(12.56),dict(px=12,py=11,lid=.75,brow=13,n0=.20,n1=.20,nh=.10,jaw=.10,st=0)),(bt(12.95),dict(px=16,py=3,lid=.1,brow=0,n0=0,n1=0,nh=.03,jaw=0,st=.05,blink=.35)),(bt(13.3),dict(blink=0,px=-5,py=3,nh=-.03)),(bt(13.9),dict(px=10,py=0,nh=0,st=0))]
def addM(t,q):
    k=(t-T0)/.52; on=E(T0-.1,T0+.6,t)*(1-E(bt(3.8),bt(3.95),t))+.8*E(bt(5.15),bt(5.3),t)*(1-E(bt(5.6),bt(5.8),t))+1.0*E(bt(11.6),bt(11.9),t)*(1-E(bt(12.4),bt(12.55),t))+.9*E(bt(12.95),bt(13.1),t)*(1-E(TE-1.2,TE-.6,t)); bd=np.abs(np.sin(np.pi*k)); sw=np.sin(np.pi*k/2)
    q['n0']=q['n0']+on*.075*sw; q['n1']=q['n1']-on*.05*np.sin(np.pi*k/2-.5); q['nh']=q['nh']+on*(.055*(1-bd)**2-.02); q['by']=q['by']+on*7*(1-bd)**1.5; q['foot']=q['foot']+on*.22*(1-bd)**2; q['tail']=q['tail']+on*.10*np.sin(np.pi*k)*1.0; q['knee']=q['knee']+on*.05*sw
    la=E(bt(3.95),bt(4.0),t)*(1-E(bt(4.12),bt(4.18),t)); q['jaw']=q['jaw']+la*(.10+.09*np.sin(t*42)); q['by']=q['by']+la*11*np.sin(t*42); q['nh']=q['nh']+la*.07*np.sin(t*42+1); q['wing']=q['wing']+la*.10*np.sin(t*42)
    for a,b,w in((4.24,4.44,'yhel'),(4.60,4.98,'ama')):   # noka liikumine silpide järgi
        g=E(bt(a),bt(a)+.05,t)*(1-E(bt(b)-.05,bt(b),t)); q['jaw']=q['jaw']+g*(.02+.14*np.abs(np.sin((t-bt(a))*np.pi/.165))); q['nh']=q['nh']+g*.035*np.sin((t-bt(a))*tau/.33)
    wd=E(bt(6.0),bt(6.4),t)*(1-E(bt(7.1),bt(7.45),t)); q['wing']=q['wing']+wd*.05*np.sin(t*27); q['tail']=q['tail']+wd*.09*np.sin(t*33); q['nh']=q['nh']+wd*.012*np.sin(t*19); q['by']=q['by']+wd*1.6*np.sin(t*24)
    sh=E(bt(8.6),bt(8.64),t)*np.exp(-np.clip(t-bt(8.64),0,None)*3.2)*(t<bt(9.2)); q['nh']=q['nh']+sh*.62*np.sin(t*44); q['n0']=q['n0']+sh*.28*np.sin(t*44-1.1); q['wing']=q['wing']+sh*.30*np.sin(t*44+.6); q['tail']=q['tail']+sh*.45*np.sin(t*44-.8); q['by']=q['by']+sh*8*np.sin(t*44)
    for a in(.95,bt(.6),bt(1.9),bt(3.1),bt(5.35),bt(6.7),bt(9.2),bt(11.05),bt(12.3),bt(13.6)): q['blink']=np.maximum(q['blink'],1.35*((t>a)&(t<a+.085)))
KIK=[(L1,dict(by=(46,0),lean=(.20,1.2),n0=(.42,1.5),n1=(-.30,0),nh=(.12,0),wing=(-.34,0),tail=(-.2,0),hip=(.55,2),knee=(.7,0),foot=(-.4,0),blink=(.6,0),lid=(.2,0))),(N1,dict(by=(8,190),lean=(0,-2.6),n0=(0,-3.2),n1=(0,3.2),hip=(0,9),knee=(0,9),wing=(0,-6),lid=(1.05,0),brow=(14,0),jaw=(.16,0)))]
nM=int((TE+1.2)*HZ); tM,M=track(KM,nM,addM,KIK)
_s=ss(bt(8.6),bt(8.64),tM)*np.exp(-np.clip(tM-bt(8.66),0,None)*4.2)*(tM<bt(9.4))   # raputus otse, vedru ei summuta
for k_,a_,p_ in(('nh',.24,0),('n1',.10,-.7),('n0',.09,-1.3),('wing',.13,.6),('tail',.22,-.8),('by',4,.3),('lean',.03,-1.8)): M[k_]=M[k_]+_s*a_*np.sin((tM-bt(8.6))*46+p_)
def hrot(t): return ring(t,L1,0,1,1)
xM=np.zeros(nM); xM+=np.where((tM>L1)&(tM<L1+.05),-9000,0)+np.where((tM>tB)&(tM<tB+.06),14000,0)+np.where((tM>N1)&(tM<N1+.05),9000,0)
scarf(M,np.zeros(nM),xM,.95*E(bt(5.95),bt(6.4),tM)*(1-E(bt(7.1),bt(7.5),tM))+.05,nM)
# ---- kordusfilm: 8 s, lõpp = algus (simuleeritud kolm ringi)
KL=[(0,dict(px=10,lid=.05,st=0)),(1.0,dict(px=-6,py=2,nh=-.07,n0=-.03)),(1.75,dict(px=16,py=0,nh=.03,n0=0,blink=.3)),(2.3,dict(blink=0)),(2.88,dict(px=11,py=10,n0=.20,n1=.20,nh=.08,lid=.4,brow=9)),(3.5,dict(px=26,py=-2,n0=0,n1=0,nh=-.02,lid=.3,brow=0)),(3.8,dict(py=-12,nh=-.12,lid=.9,brow=12,by=6)),(4.10,dict(by=22,n0=-.10)),(LANDT+.02,dict(by=-4,py=-2,n0=0,jaw=0)),(4.75,dict(by=0,px=27,py=2,nh=.09,n0=.06,lid=-.03,brow=-6,brot=.09)),(5.55,dict(px=-3,py=-12,lid=.5,brow=3,brot=0,nh=-.10,n0=-.03)),(6.05,dict(px=14,py=0,lid=.05,nh=0,n0=0,brow=0,st=.05)),(6.98,dict(px=12,py=11,lid=.6,brow=11,n0=.15,n1=.14,nh=.08,st=0)),(7.35,dict(px=16,py=2,lid=.05,brow=0,n0=-.02,n1=0,nh=.04,blink=.35)),(7.75,dict(blink=0,px=10,py=0,nh=0,n0=0))]
def addL(t,q):
    u=t%8; q['n0']=q['n0']+.05*per(t,4,.1); q['n1']=q['n1']-.035*per(t,4,.02); q['by']=q['by']+3*per(t,4,.35)+2; tp=E(5.9,6.2,u)*(1-E(6.8,6.95,u))+E(1.7,1.9,u)*(1-E(2.7,2.85,u)); q['foot']=q['foot']+tp*.24*np.maximum(0,np.sin(tau*u*2))**2; q['nh']=q['nh']+tp*.04*np.sin(tau*u*2); q['tail']=q['tail']+.05*per(t,8,.3)+(np.abs(u-2.35)<.28)*.22*np.sin(u*38); q['hip']=q['hip']+.03*per(t,2,.4)
    for a in(.6,3.3,5.25,6.55): q['blink']=np.maximum(q['blink'],1.35*((u>a)&(u<a+.085)))
KL3=[(a+8*j,d) for j in range(3) for a,d in KL]; kL=[(LANDT+.03+8*j,dict(by=(20,-160),lean=(0,-2.4),n0=(-.05,-3),n1=(0,3),hip=(0,8),knee=(0,8),wing=(0,-6),lid=(1.05,0),brow=(14,0),jaw=(.15,0))) for j in range(3)]
nL=24*HZ; tL,LL=track(KL3,nL,addL,kL); scarf(LL,np.zeros(nL),np.where((tL%8>LANDT)&(tL%8<LANDT+.05),9000,0),.10+.08*per(tL,3,.2),nL)
def at(o,t,off=0): x=np.clip((t+off)*HZ,0,len(o['n0'])-2); i=int(x); f=x-i; return {k:float(v[i]*(1-f)+v[i+1]*f) for k,v in o.items()}
def loop(t): p=at(LL,t%T+16-8*(t%T>=7.99)*0); b=pose(t%T)['flamingo']; p.update(hop=b['hop'],sq=b['sq'],rot=b['rot'],br=b['br']); return p
def film(t): p=at(M,min(t,TE+1)); return p
