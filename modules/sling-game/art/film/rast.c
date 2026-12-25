#include <math.h>
// kolmnurkadega pildi moonutamine: tex on eelkorrutatud float BGRA
void rast(float*D,int w,int h,const float*T,int tw,int th,const float*V,const float*U,const int*F,int n){
 for(int k=0;k<n;k++){const float*a=V+2*F[3*k],*b=V+2*F[3*k+1],*c=V+2*F[3*k+2],*p=U+2*F[3*k],*q=U+2*F[3*k+1],*r=U+2*F[3*k+2];
  double A=(double)(b[0]-a[0])*(c[1]-a[1])-(double)(b[1]-a[1])*(c[0]-a[0]); if(fabs(A)<1e-6)continue; if(A<0){const float*t=b;b=c;c=t;t=q;q=r;r=t;A=-A;}
  int x0=floor(fminf(a[0],fminf(b[0],c[0]))),x1=ceil(fmaxf(a[0],fmaxf(b[0],c[0]))),y0=floor(fminf(a[1],fminf(b[1],c[1]))),y1=ceil(fmaxf(a[1],fmaxf(b[1],c[1])));
  if(x0<0)x0=0;if(y0<0)y0=0;if(x1>w-1)x1=w-1;if(y1>h-1)y1=h-1;
#define TL(P,Q) (((Q)[1]==(P)[1]&&(Q)[0]>(P)[0])||((Q)[1]<(P)[1]))
  int ta=TL(b,c),tb=TL(c,a),tc=TL(a,b);
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){
   double e0=(double)(c[0]-b[0])*(y-b[1])-(double)(c[1]-b[1])*(x-b[0]),e1=(double)(a[0]-c[0])*(y-c[1])-(double)(a[1]-c[1])*(x-c[0]),e2=(double)(b[0]-a[0])*(y-a[1])-(double)(b[1]-a[1])*(x-a[0]);
   if(e0<0||e1<0||e2<0||(e0==0&&!ta)||(e1==0&&!tb)||(e2==0&&!tc))continue;
   double u=(e0*p[0]+e1*q[0]+e2*r[0])/A,v=(e0*p[1]+e1*q[1]+e2*r[1])/A; int ix=floor(u),iy=floor(v); if(ix<0||iy<0||ix>=tw-1||iy>=th-1)continue; float fx=u-ix,fy=v-iy;
   const float*s=T+4*(iy*tw+ix),*t=s+4*tw; float o[4]; for(int j=0;j<4;j++)o[j]=(s[j]*(1-fx)+s[j+4]*fx)*(1-fy)+(t[j]*(1-fx)+t[j+4]*fx)*fy;
   if(o[3]<=0)continue; float*d=D+4*(y*w+x),g=1-o[3]/255; for(int j=0;j<4;j++)d[j]=d[j]*g+o[j];}}}
