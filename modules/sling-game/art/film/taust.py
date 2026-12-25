# enne: python3 film2.py LÕPP s 29.9 (kirjutab /tmp/f0.png)
# film/taust.webp: taevas ja lumi filmi servadest edasi (auk keskel on läbipaistev). Koordinaadid filmi pikslites: x -1000..2920, y -1600..3000
import cv2,numpy as np
from PIL import Image
f=cv2.imread('/tmp/f0.png').astype(np.float32); Q=.36; X0,Y0,X1,Y1=-1000,-1600,2920,3000; w,h=round((X1-X0)*Q),round((Y1-Y0)*Q)
def ss(a,b,x): x=np.clip((x-a)/(b-a),0,1); return x*x*(3-2*x)
xx,yy=np.meshgrid(np.arange(w)/Q+X0,np.arange(h)/Q+Y0); rng=np.random.default_rng(3)
# taevas: ridade mediaan servadest (ilma kuuta)
side=np.concatenate([f[:,:330],f[:,1620:]],1); row=np.median(side,1); row=cv2.GaussianBlur(row[:,None],(1,0) if 0 else (1,81),0,sigmaY=24)[:,0]; ys=np.arange(1080)
hz=600; top=row[8]; deep=top*np.float32([.62,.58,.55])
sky=np.stack([np.interp(yy,np.r_[-1600,ys[8:hz]],np.r_[deep[c],row[8:hz,c]]) for c in range(3)],-1)
sn=np.median(f[1010:1070,20:300].reshape(-1,3)[f[1010:1070,20:300].reshape(-1,3).min(1)>150],0) if 1 else 0; print('lumi',sn,'taevas',top,row[590])
im=sky.astype(np.float32)
def layer(line,col,blur=1.2):
    global im
    m=np.clip((yy-line)*Q/blur+.5,0,1)[...,None]; im=im*(1-m)+np.float32(col)*m
wv=lambda s,a,l:a*np.sin(xx/l+s)+a*.5*np.sin(xx/l*2.3+s*3)
# kuused silmapiiril
cy=0; hills=720+wv(1,14,260); layer(hills,row[hz-10]*np.float32([.80,.74,.70]))
tr=np.full(w,9e9); 
for k in range(95):
    cx=X0+rng.random()*(X1-X0); hh=70+90*rng.random(); u=np.abs(xx[0]-cx); prof=np.where(u<hh*.36,790-hh+u*2.7+(u%14)*.5,9e9); tr=np.minimum(tr,prof)
layer(np.tile(tr,(h,1)),row[hz-10]*np.float32([.66,.58,.54]),1.0)
# lumeväli: kolm hanget, kauged jahedamad
for y0,k,s,a,l in((775,.86,2,10,300),(860,.95,5,16,420),(1010,1.0,8,20,520)): 
    line=y0+wv(s,a,l); layer(line,sn*np.float32([1,.985,.97])*k)
g=ss(1050,2900,yy)[...,None]; fl=ss(985,1100,yy)[...,None]; im=im*(1-fl*g*np.float32([.26,.46,.58]))
dr=np.zeros((h,w),np.float32)
for j,y0 in enumerate((1150,1290,1520,1690,2050,2380,2760)):
    c=X0+rng.random()*(X1-X0); L=700+900*rng.random(); line=y0+wv(j*1.7,30+7*j,400+60*j)+(xx-c)**2/L/9; d=(yy-line); e=np.exp(-((xx-c)/L)**2); dr+=e*np.where(d>0,np.exp(-d/(60+14*j))*-.085,np.exp(d/30)*.05)*(yy>1060)
dr=cv2.GaussianBlur(dr,(0,0),.8)
im*=1+dr[...,None]
# tähed
st=np.zeros((h,w),np.float32)
for k in range(520):
    x,y=rng.integers(2,w-2),rng.integers(2,int((560-Y0)*Q)); a=(.25+.6*rng.random())*(1-ss(250,560,y/Q+Y0)); cv2.circle(st,(int(x*16),int(y*16)),int(16*(.45+.6*rng.random())),float(a),-1,cv2.LINE_AA,4)
im=im+(255-im)*st[...,None]*.85
hole=ss(0,64,yy)*(1-ss(1020,1080,yy))*ss(0,70,xx)*(1-ss(1850,1920,xx)); al=255*(1-hole)
im+=rng.normal(0,.8,im.shape)   # triipude vastu
o=np.dstack([np.clip(im,0,255),al]).round().astype(np.uint8); Image.fromarray(cv2.cvtColor(o,cv2.COLOR_BGRA2RGBA)).save(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../../film/taust.webp'),quality=84,method=6)
F=np.zeros((h,w,3),np.float32); a=cv2.resize(f,(round(1920*Q),round(1080*Q)),interpolation=cv2.INTER_AREA); py,px=round(-Y0*Q),round(-X0*Q); F[py:py+a.shape[0],px:px+a.shape[1]]=a; k=al[...,None]/255; cv2.imwrite('/tmp/G.png',F*(1-k)+np.clip(im,0,255)*k)
