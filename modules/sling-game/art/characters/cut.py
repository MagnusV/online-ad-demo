# Kuulide tegelased: lõikab lähtepildi (sheet_src.webp, Magnus Vulpi kunst) kaadriteks ja eemaldab tausta. Käivita selles kaustas: python3 cut.py
from PIL import Image, ImageFilter
import numpy as np
from scipy import ndimage as nd
src=Image.open('sheet_src.webp').convert('RGB'); A=np.asarray(src).astype(np.float32)
bg=np.array([219,223,228],np.float32)
CELLS={
 'farmer':[(0,245,x0,x1) for x0,x1 in [(0,290),(290,580),(580,920),(940,1330),(1380,1626)]],
 'nafo':[(245,480,x0,x1) for x0,x1 in [(0,290),(290,560),(570,900),(900,1330),(1330,1626)]],
 'seed':[(480,690,x0,x1) for x0,x1 in [(0,260),(260,560),(640,880),(940,1260)]],
 'bomb':[(690,931,x0,x1) for x0,x1 in [(0,260),(260,560),(640,900),(960,1300)]],
}
out={}
for name,cells in CELLS.items():
    for k,(y0,y1,x0,x1) in enumerate(cells):
        c=A[y0:y1,x0:x1]; d=np.sqrt(((c-bg)**2).sum(-1))
        mx=c.max(-1); mn=c.min(-1)
        shadow=(mx-mn<14)&(mx>150)&(mx<222)
        cand=(d<=16)|shadow
        lab,n=nd.label(cand)
        border=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
        trans=np.isin(lab,list(border))
        alpha=(~trans).astype(np.float32)
        # pehme serv: läbipaistvate kõrval olevad pikslid poolläbipaistvaks vastavalt kaugusele taustast
        edge=nd.binary_dilation(trans,iterations=1)&~trans
        alpha[edge]=np.clip((d[edge]-8)/40,0.25,1)
        # väikesed hõljuvad tükid välja (alla 30 px)
        lab2,n2=nd.label(alpha>0)
        sizes=nd.sum(np.ones_like(alpha),lab2,range(1,n2+1))
        for i,sz in enumerate(sizes):
            if sz<30: alpha[lab2==i+1]=0
        rgba=np.dstack([c,alpha*255]).astype(np.uint8)
        im=Image.fromarray(rgba,'RGBA'); bb=im.getbbox(); im=im.crop(bb)
        im.save(f'cell_{name}_{k}.png'); out[(name,k)]=im.size
print(out)
