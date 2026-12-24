# peatükkide taustad: eraldab taeva ja linna silueti, teeb linna korduvaks, eemaldab paigal seisvad helbed
import cv2,numpy as np,sys,os
D=os.path.dirname(os.path.abspath(__file__)); SRC=sys.argv[1]; O=sys.argv[2]
def sil(im,top,bot,thr,sub):   # linn algab igas veerus esimesest järsust servast allpool
    d=cv2.GaussianBlur(cv2.bilateralFilter(im,5,10,3),(0,0),.7).astype(np.float32); g=np.abs(d[4:]-d[:-4]).max(2); g=np.vstack([g,np.zeros((4,g.shape[1]),np.float32)]); e=(g>thr); e[:top]=0; e=cv2.morphologyEx(e.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((3,3)))
    n,L,st,_=cv2.connectedComponentsWithStats(e,connectivity=8); e=np.isin(L,[k for k in range(1,n) if st[k,4]>60]); y=np.where(e.any(0),e.argmax(0)+3,bot); y=np.minimum(y,bot-20); m=(np.arange(im.shape[0])[:,None]>=y[None]).astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((1,15)))
    full=m.copy()
    if sub:   # eenduvate kuplite all paistev taevas välja
        sk=np.array([np.median(im[r][m[r]==0],axis=0) if (m[r]==0).sum()>40 else [0,0,0] for r in range(im.shape[0])],np.float32); sk=cv2.GaussianBlur(sk[:,None],(1,41),0); like=(np.abs(im.astype(np.float32)-sk).max(2)<sub)&(m>0); like[bot-45:]=0
        like=cv2.morphologyEx(like.astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5))); m=np.where(like>0,0,m).astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((2,2)))
    return m,full
def deflake(im,k,dl):
    md=cv2.medianBlur(im,k); g=im.astype(np.int16); df=(g.mean(2)-md.astype(np.int16).mean(2)); warm=g[...,2]-g[...,0]>8
    m=cv2.dilate(((df>dl)&~warm).astype(np.uint8),np.ones((9,9))); m=cv2.GaussianBlur(m.astype(np.float32),(0,0),2)[...,None]; return (im*(1-m)+md*m).astype(np.uint8)
def seam(im,al,bot,lo):   # kaks võimalikult sarnast veergu
    a=np.dstack([im.astype(np.float32),al.astype(np.float32)*160])[:bot]; a=cv2.resize(a,(a.shape[1]//2,a.shape[0]//4),interpolation=cv2.INTER_AREA); w=8; W=a.shape[1]; C=np.stack([a[:,x:x+w].reshape(-1) for x in range(W-w)]).astype(np.float32); C=C[:,::3]; best=(1e18,0,0); n2=(C**2).sum(1); G=C@C.T; Dm=n2[:,None]+n2[None]-2*G
    for i in range(0,W-w):
        j=np.arange(i+lo//2,W-w)
        if len(j): q=j[np.argmin(Dm[i,j])]; best=min(best,(float(Dm[i,q]),i,int(q)))
    return best[1]*2,best[2]*2,best[0]
JOBS=dict(ohtu=dict(f='ohtu.jpg',top=380,bot=1112,thr=3.2,sc=.62),virmalised=dict(f='virmalised.jpg',top=615,bot=1096,thr=5.5,sc=.92,sub=8),torm=dict(f='torm.jpg',top=615,bot=1096,thr=2,sc=.92,mask='virmalised'))
M={}; SE={}
for n,j in JOBS.items():
    im=cv2.imread(os.path.join(SRC,j['f'])); bot=j['bot']; al,full=M[j['mask']] if 'mask' in j else sil(im,j['top'],bot,j['thr'],j.get('sub',0)); M[n]=(al,full)
    if n=='torm': im=deflake(deflake(im,31,7),75,9)
    a0,a1,e=SE[j['mask']] if 'mask' in j else seam(im,al,bot,1450); SE[n]=(a0,a1,e); print(n,a0,a1,round(e))
    al8=cv2.GaussianBlur(al.astype(np.float32),(0,0),1.0); y0=max(0,np.where(al[:bot,a0:a1].any(1))[0].min()-4); fl=im.astype(np.float32)
    er=cv2.erode(al,np.ones((3,3))); w=er.astype(np.float32); c=np.dstack([cv2.blur(fl[...,k]*w,(7,7)) for k in range(3)])/np.maximum(cv2.blur(w,(7,7)),1e-3)[...,None]; col=np.where(er[...,None]>0,fl,c)
    L=np.dstack([col,al8*255]); ov=14; t=np.linspace(0,1,ov)[None,:,None]; lay=L[y0:bot,a0:a1].copy()
    if a0>=0: lay[:,:ov]=L[y0:bot,a1:a1+ov][:, :min(ov,L.shape[1]-a1)]*(1-t)+lay[:,:ov]*t if a1+ov<=L.shape[1] else lay[:,:ov]
    if n=='torm':   # sama linn, tormi värvid; aknad jäävad kollaseks
        q=LAST[...,:3]; lu=q.mean(2,keepdims=True); wm=np.clip((q[...,2:3]-q[...,0:1]-10)/50,0,1); k=np.clip((lu-75)/75,0,1); lay=LAST.copy(); lay[...,3]=cv2.erode(lay[...,3],np.ones((3,3))); lay[...,:3]=(np.float32([96,72,60])*(1-k)+np.float32([142,120,104])*k)*(1-wm)+(q*.85+np.float32([20,20,20]))*wm
    LAST=lay.copy()
    s=j['sc']; lay=cv2.resize(np.dstack([lay[...,:3]*lay[...,3:]/255,lay[...,3]]),(round((a1-a0)*s),round((bot-y0)*s)),interpolation=cv2.INTER_AREA); lay[...,:3]=lay[...,:3]/np.maximum(lay[...,3:]/255,.02); cv2.imwrite(f'{O}/linn-{n}.webp',lay.clip(0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,86])
    # taevas: linna koht täidetakse sujuvalt
    H=im.shape[0]; hole=cv2.dilate(full,np.ones((25,25))); hole[bot-30:]=1; z=8; sm=cv2.resize(im,(im.shape[1]//z,H//z),interpolation=cv2.INTER_AREA); hs=(cv2.resize(hole.astype(np.float32),(sm.shape[1],sm.shape[0]),interpolation=cv2.INTER_AREA)>.02).astype(np.uint8); f=cv2.inpaint(sm,hs,7,cv2.INPAINT_TELEA).astype(np.float32)
    row=np.array([np.average(f[y],axis=0) for y in range(f.shape[0])]); f=f*.35+row[:,None]*.65 if n!='torm' else f; f=cv2.GaussianBlur(f,(0,0),5); f=cv2.resize(f,(im.shape[1],H),interpolation=cv2.INTER_CUBIC); hb=cv2.GaussianBlur(cv2.dilate(hole,np.ones((41,41))).astype(np.float32),(0,0),22)[...,None]; hb=np.maximum(hb,hole[...,None]); sky=im*(1-hb)+(f+np.random.default_rng(1).normal(0,1.1,im.shape))*hb
    sky=cv2.resize(sky[:bot+20].clip(0,255).astype(np.uint8),(2216,round((bot+20)*2216/2576)),interpolation=cv2.INTER_AREA); cv2.imwrite(f'{O}/taevas-{n}.webp',sky,[cv2.IMWRITE_WEBP_QUALITY,88])
    bg=cv2.resize(sky,(1200,round(sky.shape[0]*1200/2216))); l=cv2.resize(np.hstack([lay,lay]),(round(lay.shape[1]*2*.5),round(lay.shape[0]*.5)))[:, :1200]; h=l.shape[0]; w=l.shape[1]; A=l[...,3:]/255; v=bg.copy(); v[-h:,:w]=v[-h:,:w]*(1-A)+l[...,:3].clip(0,255)*A; cv2.imwrite(f'/tmp/bg-{n}.png',v)
