# jutumullide kohad ekraanil (osa pildist): rida: kes, tekst, algus, lõpp taktides, x,y alguses ja lõpus
import sys,json; sys.argv=['x','X','n','0','0','x']; src=open('film2.py').read(); src=src[:src.index("def fr(k)")]; exec(src)
A=dict(nafo=(1000,790-110),seeme=(700,1060-215),flamingo=(330,752),traktorist=(1880,905),bavovna=(2100,905),tv=(1250,745),tv2=(1180,775))
def scr(t,x,y):
    cx,cy,z,ox,oy=mcam(t); e=t-tB
    if e>0: ox=oy=0
    k=z*.7702; hw,hh=960/k,540/k; cx=min(max(cx-ox/k,hw+1),2575-hw); cy=min(max(cy-oy/k,hh+1),1448-hh); return [round((960+(x-cx)*k)/1920,3),round((540+(y-cy)*k)/1080,3)]
L=[('heavy','Viimati sai pärast seda riik otsa.',1.25,2.3,'traktorist'),('boost','Ühel jalal? Amatöörid.',4.2,5.05,'flamingo'),('tv','Kõik on plaanipärane!',5.1,5.56,'tv'),('tv','Miks mu kindral balletiseelikus on?',5.62,6.3,'tv'),('tv','Õhutõrje töötab plaanipäraselt!',6.38,7.05,'tv'),('tv','Näete? Läks minema.',7.14,7.76,'tv'),
('bomb','See polnud mina.',8.5,9.0,'bavovna'),('tv','Kõik on plaanipärane!',9.02,9.5,'tv2'),('split','Vabandust, see on mu nõbu.',10.62,11.4,'seeme'),('heavy','Telekat ei ole enam.',11.5,12.2,'traktorist'),('tv','On küll!',12.62,13.15,'tv2'),('split','Kas homme tuleb kordus?',13.3,14.05,'seeme')]
for w,s,a,b,n in L: print(json.dumps([w,s,a,b]+scr(bt(a),*A[n])+scr(bt(b),*A[n]),ensure_ascii=False)+',')
