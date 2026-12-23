// Un écureuil roux et son gland. 15 s, 24 i/s. Moteur lens.hpp / scene.hpp et méthode de pelage :
// C++ 3D Styles, Study 518 (MIT, petergpt et contributeurs). Personnage, gland, queue, jeu et forêt d'automne : nouveaux.
#include "lens.hpp"
#include <initializer_list>
enum Mat { PELT=1,IRIS,LID,LEATHER,NOSE,THROAT,LICK,NUT,CAP,TOOTH,SKIN };
struct KF{float t,v;};
float K(float t,std::initializer_list<KF> k){const KF*a=k.begin();if(t<=a->t)return a->v;for(auto p=k.begin()+1;p!=k.end();++p){if(t<p->t){return mix(a->v,p->v,soft((t-a->t)/(p->t-a->t)));}a=p;}return a->v;}
float bump(float t,float a,float r){return gauss((t-a)/r);}
float win(float a,float b,float c,float d,float t){return ss(a,b,t)-ss(c,d,t);}
V key=unit(V(.70f,.70f,.90f)),sun=unit(V(-.80f,.62f,-.46f));
float lobe(V a,V b,float k){return expf(-k*norm2(a-b));}
const float EX=.392f,EY=.075f,EZ=.505f,ER=.212f;
struct Sq {
 float t,yaw,pitch,roll,open,smile,ck,perk,flick,lidL,lidR,breath,tw,nib,offer,hug,bite,laugh;
 V pos,target,tip,ac;Axes A,N;
 Sq(float time):t(time){
  nib=win(4.95f,5.1f,6.85f,7.f,t);float j=sin(t*62.f);
  offer=K(t,{{11.95f,0},{12.55f,1},{14.02f,1},{14.24f,0}});
  hug=K(t,{{9.6f,0},{10.15f,1},{11.45f,1},{11.9f,0}});
  laugh=ss(14.2f,14.4f,t);bite=ss(5.f,6.8f,t);
  ck=K(t,{{5.1f,0},{6.9f,1},{9.5f,1},{10.2f,.35f},{11.8f,.12f}})+.13f*win(8.25f,8.4f,9.4f,9.6f,t)*sin(t*19);
  yaw=K(t,{{0,.13f},{1.25f,.10f},{1.42f,-.62f},{1.95f,-.58f},{2.14f,.66f},{2.68f,.60f},{2.9f,.08f},{4.6f,.05f},{7.05f,0},{7.12f,.0f},{8.2f,.02f},{9.6f,.0f},{10.15f,.20f},{11.5f,.17f},{12.f,-.05f},{14.f,-.03f},{14.25f,.26f},{15,.20f}})+.02f*sin(t*1.7f)+.014f*nib*j;
  pitch=K(t,{{0,.20f},{.5f,.26f},{1.25f,.18f},{1.42f,-.05f},{2.68f,-.05f},{2.95f,.24f},{4.5f,.20f},{4.95f,.13f},{6.95f,.15f},{7.08f,-.07f},{8.2f,-.05f},{9.6f,.0f},{10.2f,.15f},{11.5f,.13f},{12.f,-.03f},{14.02f,-.02f},{14.25f,-.13f},{15,-.09f}})+.018f*sin(t*2.3f)+.024f*nib*j+.035f*laugh*sin(t*21);
  roll=K(t,{{0,-.05f},{1.4f,.0f},{2.6f,.02f},{3.1f,.13f},{4.4f,-.12f},{4.95f,.0f},{7.05f,0},{7.9f,0},{8.15f,.10f},{9.5f,.08f},{10.2f,-.27f},{11.5f,-.25f},{12.05f,.09f},{13.35f,.10f},{13.5f,.15f},{14.02f,.11f},{14.25f,-.10f},{15,-.07f}});
  tw=(win(.15f,.3f,1.1f,1.25f,t)+.8f*win(3.f,3.2f,4.4f,4.6f,t))*sin(t*34);
  perk=K(t,{{0,.3f},{1.3f,.35f},{1.45f,1},{2.7f,.9f},{3.f,.4f},{5.f,.1f},{6.95f,.15f},{7.08f,1.2f},{8.1f,1.f},{8.4f,.4f},{10.f,-.3f},{11.5f,-.3f},{12.f,.7f},{14.f,.6f},{14.2f,.0f},{15,.2f}});
  flick=bump(t,.75f,.05f)-bump(t,3.6f,.05f)+bump(t,7.62f,.05f)+bump(t,12.9f,.05f);
  float bl=0;for(float b:{.80f,2.04f,2.95f,4.3f,8.22f,8.9f,12.2f})bl=max(bl,bump(t,b,.062f));
  float lid=K(t,{{0,.92f},{1.4f,1.02f},{2.7f,1},{3.1f,.9f},{4.9f,.86f},{5.2f,.60f},{6.9f,.62f},{7.06f,1.17f},{8.1f,1.12f},{8.3f,.82f},{9.6f,.75f},{10.1f,.02f},{11.45f,.02f},{11.75f,1},{14.f,.97f},{14.22f,.60f},{14.5f,.30f},{15,.34f}});
  lidL=lidR=lid*(1-bl);lidR*=1-win(13.36f,13.46f,13.72f,13.86f,t);
  smile=K(t,{{0,.12f},{1.4f,0},{2.9f,.3f},{4.8f,.3f},{5.1f,0},{8.f,0},{8.3f,.25f},{10.1f,.8f},{11.4f,.8f},{12.1f,.75f},{14.f,.8f},{14.25f,1.15f}});
  open=.30f*nib*(.5f+.5f*j)+.10f*K(t,{{2.9f,0},{3.2f,1},{4.4f,1},{4.7f,0}})+.16f*K(t,{{4.6f,0},{4.85f,1},{5.f,0}})+K(t,{{12.1f,0},{12.5f,.17f},{14.f,.17f},{14.22f,.80f},{15,.62f}})+.10f*laugh*sin(t*21)+.04f*win(8.25f,8.4f,9.4f,9.6f,t)*(1+sin(t*19));
  open=max(0.f,open);
  breath=.014f*sin(3.1f*t);
  float hop=K(t,{{6.98f,0},{7.07f,.10f},{7.2f,.03f},{7.4f,.04f},{8.3f,0}})+.05f*laugh*sin(t*21)+.05f*bump(t,14.2f,.1f);
  pos=V(-.20f+K(t,{{1.25f,0},{1.45f,-.06f},{2.0f,-.06f},{2.16f,.07f},{2.8f,0},{10.f,0},{10.3f,.05f},{11.8f,0}}),.40f+breath+hop-.04f*nib,.05f+.10f*win(4.7f,5.f,6.9f,7.05f,t)-.12f*win(6.98f,7.07f,8.f,8.4f,t)+.08f*offer);
  A=Axes{}.turn(Z,roll).turn(X,pitch).turn(Y,yaw);
  tip=V(.008f*tw,-.165f+.016f*tw,.915f);
  // le gland
  V chest(-.20f+.02f*sin(t*2),-.76f+breath,.98f),mouth=loc(V(0,-.70f,.97f)),cheek=loc(V(.34f,-.70f,.99f));
  float up=K(t,{{0,.12f},{.5f,.42f},{1.2f,.2f},{4.55f,.1f},{4.95f,1},{6.9f,1},{7.05f,.66f},{8.2f,.62f},{8.6f,.3f},{9.6f,.1f}});
  ac=mix(chest,mouth,up);ac=mix(ac,cheek,hug);ac=mix(ac,V(-.08f,-.70f,1.85f),offer);
  ac+=V(0,.012f*nib*j,0);
  float spin=K(t,{{2.95f,0},{3.35f,1.1f},{3.55f,1.1f},{3.95f,2.4f},{4.12f,2.4f},{4.5f,6.2832f},{9.6f,6.2832f},{11.6f,9.4248f}})+.35f*nib*sin((t-5)*4);
  float tilt=K(t,{{0,.18f},{4.45f,.12f},{4.92f,2.90f},{9.5f,2.75f},{10.3f,.15f},{12.f,.1f},{12.6f,-.28f},{14.2f,-.1f}});
  N=Axes{}.turn(Y,spin).turn(X,tilt).turn(Z,.16f*sin(t*1.3f)-.45f*hug);
  float cam=ss(6.98f,7.06f,t);
  target=mix(ac+V(0,.1f,0),V(-2.6f,.7f,3.2f),win(1.32f,1.4f,1.98f,2.05f,t));
  target=mix(target,V(2.8f,.8f,3.2f),win(2.02f,2.1f,2.72f,2.84f,t));
  target=mix(target,V(.05f,.35f,7.f),cam);
 }
 V loc(V p)const{return pos+A(p);}
 V eyeAt(float d)const{return loc(V(d*EX,EY,EZ));}
 float brow(float d)const{return .035f*max(0.f,perk)+.045f*smile-.03f*nib+.01f*d;}
 float width(float y)const{return .775f+(.105f+.10f*ck)*gauss((y+.24f)/.27f)-.12f*ss(.25f,.76f,y)-.10f*ss(-.42f,-.76f,y);}
 float lip(float x)const{return -.385f+(.045f+.075f*smile)*sq(x/.22f)-.016f*gauss(x/.040f)+.006f*tw;}
 float muzzle(float x,float y)const{
  float cheek=(.075f+.20f*ck+.05f*smile)*gauss((abs(x)-.43f)/(.24f+.03f*ck))*gauss((y+.25f-.05f*smile)/.21f);
  float bridge=.235f*gauss(x/.235f)*gauss((y+.225f)/.235f);
  float pads=.110f*gauss((abs(x)-.105f)/.120f)*gauss((y+.285f-.02f*smile)/.115f);
  float socket=-.060f*gauss((abs(x)-EX)/.22f)*gauss((y-EY)/.22f);
  float ridge=.050f*gauss((abs(x)-.38f)/.22f)*gauss((y-.31f-brow(x<0?-1:1))/.10f);
  float chin=.125f*gauss(x/.19f)*gauss((y+.455f+.05f*open)/.17f);
  float seam=.022f*gauss((y-lip(x))/.016f)*ss(.24f,.19f,abs(x));
  return cheek+bridge+pads+socket+ridge+chin-seam;
 }
 float front(float x,float y)const{return .70f*sqrt(sat(1-sq(x/width(y))-sq(y/.76f)))+muzzle(x,y);}
 V skull(float a,float y)const{float r=sqrt(sat(1-sq(y/.76f))),x=width(y)*r*sin(a);return {x,y,.70f*r*cos(a)+muzzle(x,y)*ss(.03f,.47f,cos(a))};}
 V face(V p)const{
  float x=abs(p.x),y=p.y,w=fbm3(p*15.f,3)*.014f;
  V base=mix(col(0xb8461a),col(0xf0812c),ss(-.5f,.7f,y+.3f*noise3(p*2.5f)));
  base=mix(base,col(0xa83c18),.55f*gauss(x/.13f)*ss(.05f,.5f,y));
  if(p.z<-.18f)return base;
  float ring=ss(1.35f,.86f,sq((x-EX)/.300f)+sq((y-EY-.012f)/.300f)+w*5);
  float mz=ss(1.1f,.72f,sq(x/(.47f+.10f*ck))+sq((y+.44f)/.30f)+w*5);
  float nosebr=ss(.15f,.08f,x+w)*ss(-.30f,-.10f,y)*ss(.35f,.0f,y);
  base=mix(base,col(0xfff0da),sat(max(ring*.93f,mz)-.55f*nosebr)*ss(-.15f,.2f,p.z));
  base=mix(base,col(0xf29a6a),.45f*gauss((x-.52f)/.12f)*gauss((y+.21f)/.10f));
  float sock=sq((x-EX)/.232f)+sq((y-EY)/.225f),nost=gauss(x/.13f)*gauss((y-tip.y)/.10f),ls=gauss((y-lip(x))/.030f)*ss(.24f,.14f,x);
  return base*(.95f+.10f*fbm3(p*7,3))*(1-.34f*ss(1.30f,1.02f,sock))*(1-.45f*ls)*(1-.45f*nost);
 }
 V ear(float d,float a,float b)const{
  float up=.17f*perk+.05f*sin(3*t+d)+.42f*flick*(d>0)-.10f*laugh,f=sin(a),h=cos(a),r=cos(b),y=sin(b),shell=ss(-.08f,.36f,h);
  V q(.225f*r*f*(1-.52f*y),.375f*y,.110f*h*r-.150f*sq(h*r)*shell+.05f*y*y);
  q=rot(q,Z,d*(-.40f+up));q=rot(q,Y,d*(-.20f+.5f*flick*(d>0)));
  return q+V(.455f*d,.80f+.05f*up,-.10f);
 }
 V earColor(float a,float b)const{float e=cos(a)*cos(b);return mix(mix(col(0xa03a17),col(0xe0702a),ss(-.7f,-.1f,e)),mix(col(0xf6b48e),col(0xc4694f),ss(.7f,.95f,e)),ss(.42f,.7f,e+.03f*sin(a*9)*sin(b*13)));}
 V body(float a,float y)const{float r=sqrt(sat(1-y*y))*(1-.27f*y);return V(-.20f+.45f*(pos.x+.20f)*(y*.5f+.5f),-1.30f+y*1.12f,-.22f)+V(.80f*sin(a)*r,breath,(.72f+.03f*sin(3.1f*t))*cos(a)*r);}
 V coat(float a,float y)const{return mix(col(0xc9511c),col(0xfff0da),ss(.52f,.80f,cos(a)+.10f*sin(5*a)*.4f+.05f*noise(a*6,y*6)));}
 // bras : épaule noyée dans le corps, coude calculé (deux os), poignet qui entre dans la paume
 V shoulder(float d)const{return V(-.20f+.55f*(pos.x+.20f)+.10f*hug+d*.40f,-.50f+breath+.04f*hug*d,.0f+.10f*offer);}
 V hand(float d)const{return ac+V(d*(.235f-.01f*offer),-.10f,.0f)+Y*(.02f*sin(t*11+d)*win(2.95f,3.1f,4.4f,4.55f,t));}
 V wrist(float d)const{return hand(d)+V(d*.055f,-.055f,-.075f);}
 V elbow(float d)const{
  V a=shoulder(d),b=wrist(d),q=b-a;float D=length(q),L=max(.60f,D*.53f);V n=q/D,pole=V(d*.62f,-1.f,-.10f);pole=unit(pole-n*dot(pole,n));
  return a+q*.5f+pole*sqrt(max(0.f,L*L-D*D*.25f));
 }
 V arm(float d,float u)const{V a=shoulder(d),b=wrist(d),e=elbow(d);return bez(a,mix(a,e,1.12f),mix(b,e,.92f),b,u);}
 float armR(float u)const{return .10f+.105f*ss(0,.26f,u)-.095f*ss(.30f,.82f,u)-.032f*ss(.80f,1.f,u);}
 float doigtR(int i,float u)const{return (i==0||i==3?.026f:.030f)*(1+.16f*gauss((u-.42f)/.12f)-.62f*ss(.70f,1.f,u))*sqrt(sat(1.02f-pow(u,8.f)));}
 V doigt(float d,int i,float u)const{float o=(i-1.5f)*(.050f+.012f*u),g=-.30f+u*(1.42f-.10f*abs(i-1.3f)),k=.024f*sin(PI*sat(u*1.15f));return ac+V(d*((.272f+k)*cos(g)-.010f),-.10f+o+.030f*u*(i-1.2f)*-.4f,.045f+(.258f+k)*sin(g));}
 V armc[2][13];
 void prep(){for(int k=0;k<2;++k)for(int i=0;i<13;++i)armc[k][i]=arm(k?1:-1,i/12.f);}
 float armShade(V p)const{float m=9;for(int k=0;k<2;++k)for(int i=2;i<13;++i)m=min(m,length((p-armc[k][i])*V(1,.85f,.75f))-armR(i/12.f));return 1-.62f*gauss(max(0.f,m)/.17f);}
 V tail(float u)const{
  float s=.10f*sin(t*1.5f-u*2.6f)*u+.10f*u*sin(t*7-u*4)*win(6.98f,7.06f,7.5f,8.3f,t)-.16f*u*hug+.09f*u*laugh*sin(t*10-u*3);
  V p=u<.62f?bez(V(.15f,-2.05f,-.55f),V(1.60f,-2.35f,-.95f),V(1.95f,-.85f,-1.10f),V(1.55f,.20f,-1.05f),u/.62f):bez(V(1.55f,.20f,-1.05f),V(1.30f,.89f,-1.02f),V(1.15f,1.45f,-.95f),V(1.86f,1.50f,-.85f),(u-.62f)/.38f);
  return p+V(s,.3f*abs(s),0);
 }
 float tailR(float u)const{return (.13f+.30f*pow(sat(sin(PI*pow(u,.78f))),.7f))*(1-.25f*u)+.02f;}
 V nut(float a,float v)const{ // v 0 pointe .. 1 sous la cupule
  float y=mix(-.36f,.14f,v),r=.235f*pow(sat(sin(PI*(.02f+.60f*v))),.62f);V q(r*sin(a),y,r*cos(a));
  if(v<.05f)q.y-=.035f*(1-v/.05f);
  return q;
 }
 float biteAt(V q)const{return bite>0?ss(.225f*bite+.02f,.185f*bite,length(q-V(.0f,-.24f,-.20f))+.018f*noise3(q*38)):0;}
 void pose(Stage&S);void groom(Stage&S);
};
void Sq::pose(Stage&S){
 S.mesh(110,70,[&](float u,float v){float a=u*TAU,y=v*2-1;V p=body(a,y);return Point{p,coat(a,y)*(.72f*armShade(p)),V(a,y,0),PELT};});
 S.mesh(224,141,[&](float u,float v){V p=skull(u*TAU,(v*2-1)*.76f);return Point{loc(p),face(p)*.74f,p,PELT};});
 S.pipe(60,28,[&](float u){return Point{tail(u),mix(col(0x8a3012),col(0xd9631f),u)*.6f,V(tailR(u)*.62f,0,0),PELT};});
 for(float d:{-1.f,1.f}){
  S.mesh(70,46,[&](float u,float v){float a=u*TAU,b=(v-.5f)*PI;V p=ear(d,a,b);return Point{loc(p),earColor(a,b)*.7f,p,PELT};});
  S.pipe(40,24,[&](float u){return Point{arm(d,u),mix(col(0xc9511c),col(0xb4552a),u)*.70f,V(armR(u),0,0),PELT};});
  // patte et doigts qui serrent le gland
  V h=mix(hand(d),wrist(d),.45f);S.oval(h,V(.088f,.098f,.094f),col(0xb65a2c),SKIN,{},26);
  for(int i=0;i<4;++i)S.pipe(22,12,[&](float u){return Point{doigt(d,i,u),mix(col(0xb05428),col(0x4a2418),ss(.62f,.95f,u)),V(doigtR(i,u),0,0),SKIN};});
  float open=d<0?lidL:lidR;V eye=eyeAt(d);Axes R=A.turn(A.y,d*.26f);V sight=unit(target-eye);
  S.oval(eye,V(ER),sight,IRIS,R,112,V(d,open,0));
  for(float sg:{-1.f,1.f}){
   auto lid=[&](float u,float v){float h=(u-.5f)*PI,phi=-.05f+.05f*d*sin(h)+open*(sg>0?1.10f:-.98f)+.22f*smile*(sg<0)*(1-.4f*sq(sin(h)))+(1-min(1.f,open))*(.10f*cos(2*h)+.30f*smile*cos(h));float f=mix(phi,sg*1.87f,v);V n(sin(h),cos(h)*sin(f),cos(h)*cos(f));return eye+R(n*(ER+.004f+.034f*sin(PI*v)));};
   S.mesh(70,24,[&](float u,float v){V p=lid(u,v);return Point{p,mix(col(0x2a1512),col(0xffe2c0),ss(.01f,.13f,v)),A.local(p-pos),LID};});
   S.pipe(58,8,[&](float u){float f=sin(u*PI);return Point{lid(u,0),col(sg>0?0x180c0c:0x3a1a14),.0025f+f*(sg>0?.0115f:.006f),LEATHER};});
  }
 }
 S.mesh(80,48,[&](float u,float v){float a=u*TAU,b=(v-.5f)*PI,s=sin(b),r=cos(b);V q(.098f*sin(a)*r*(1+.36f*s),.066f*s,.076f*cos(a)*r);float n=gauss((abs(q.x)-.050f)/.021f)*gauss((q.y+.010f)/.018f)*ss(.0f,.04f,q.z);q.z-=.015f*n+.004f*gauss(q.x/.007f)*ss(.02f,-.02f,q.y);return Point{loc(tip+q),mix(col(0x4a2023),col(0xa85a58),.35f+.3f*s)*(1-.8f*n),q,NOSE};});
 auto mouth=[&](float u,float v){float x=(2*u-1)*(.185f+.055f*smile),y=lip(x)-(.010f+.185f*open)*pow(sat(sin(u*PI)),.66f)*v;return V(x,y,front(x,y)+.016f+.025f*sin(u*PI)+.026f*open*sin(v*PI)*sin(u*PI));};
 S.mesh(76,22,[&](float u,float v){V q=mouth(u,v);return Point{loc(q),mix(col(0x2a0a14),col(0xf67a7c),ss(.50f,.60f,v-.7f*sq((u-.5f)*2))*ss(.12f,.30f,open)),V(u,v,0),v>.46f?LICK:THROAT};});
 S.pipe(65,9,[&](float u){return Point{loc(mouth(u,.01f)),col(0x4a2018),.0055f+.005f*sin(PI*u),THROAT};});
 S.pipe(65,10,[&](float u){return Point{loc(mouth(u,1)),col(0x7a3a26),(.003f+.010f*open)*sin(PI*u),LEATHER};});
 S.pipe(23,7,[&](float u){float y=mix(-.215f,lip(0),u);V p(0,y,front(0,y)+.013f);return Point{loc(p),col(0x5e2a1e),.005f+.004f*cos(u*PI),LEATHER};});
 for(float d:{-1.f,1.f}){V q(.031f*d,lip(.02f)-.040f-.012f*open,front(0,lip(0))+.034f);S.oval(loc(q),V(.0295f,.056f,.016f),col(0xfff6e2),TOOTH,A,24);}
 // le gland : amande lisse, cupule à écailles, queue
 S.mesh(96,60,[&](float u,float v){V q=nut(u*TAU,v);float b=biteAt(q);V c=mix(col(0xc06a1e),col(0x7a3610),ss(.1f,.95f,v)+.10f*sin(u*TAU*11)*.5f);c=mix(c,col(0xffe2a8),b);q=q+(V(0,-.10f,.02f)-q)*(.26f*b);return Point{ac+N(q),c,V(u,v,b),NUT};});
 S.mesh(150,60,[&](float u,float v){float a=u*TAU,f=v*PI*.56f,r=.285f*sin(PI*.56f-f*.999f+.0f);r=.288f*cos(v*PI*.5f*.985f);float y=.075f+.215f*sin(v*PI*.5f);float rows=v*7,cell=a/TAU*18+.5f*(int(rows)&1);float sc=(1-sq(2*frac(cell)-1))*(1-sq(frac(rows)-.15f));r+=.017f*sc*cos(v*1.4f);y+=.006f*sc;return Point{ac+N(V(r*sin(a),y,r*cos(a))),mix(col(0x4a2a16),col(0xb98a52),.25f+.75f*sat(sc)),V(u,v,0),CAP};});
 S.mesh(60,6,[&](float u,float v){float a=u*TAU,r=mix(.225f,.29f,v);return Point{ac+N(V(r*sin(a),.074f,r*cos(a))),col(0x3a2010),V(u,v,0),CAP};});
 S.pipe(12,10,[&](float u){return Point{ac+N(V(.03f*u*u,.28f+.13f*u,0)),col(0x6b4526),V(.026f+.008f*u,0,0),CAP};});
}
V light(V p,V N,V view,V base,float root,float occ=1.f){
 float s=sat(.33f+.72f*dot(N,key)),b=sat(.37f+.78f*dot(N,sun)),rim=sq(sat(1-dot(N,view))),bounce=sat(.2f-.71f*N.y);
 V c=base*(V(.215f,.200f,.225f)+V(.30f,.215f,.13f)*bounce+V(1.02f,.84f,.62f)*s)*occ;
 c+=V(1.35f,.72f,.28f)*(base+V(.08f,.035f,.015f))*b*(.62f+2.35f*rim)*occ;
 return (c+V(.055f,.045f,.035f)*(rim+.15f)*occ)*root;
}
void Sq::groom(Stage&S){
 RNG G{10383};
 auto draw=[&](V p,V Nn,V g,float l,float r,V c,float occ,float curl=1){
  V view=unit(S.eye.p-p);float f=dot(view,Nn);if(f<-.42f)return;
  float turn=G.s(),streak=G.r();g=unit(g);V n=unit(Nn+g*.159f),tg=unit(g+Nn*.38f+G.v()*.128f*curl);
  float satin=.26f*sq(1-sq(dot(tg,unit(view+sun)))),q=G.r();l*=.70f+.46f*q+.26f*sq(sq(q));
  V d=tg*l,bend=unit(Nn-tg*.35f)*(.134f*l),e=p+d,m=mix(p,e,.52f)+bend,root=p-Nn*.009f;
  V dye=light(m,n,view,c,.81f+.40f*streak+.25f*turn,occ);float glow=sq(sat(.29f+dot(sun,Nn)))*sq(sat(1-f));
  V co=dye+V(1.85f,.86f,.26f)*(glow*(.43f+1.09f*streak)*occ);
  S.hair(root,m,r,co*.82f,.96f,true);S.hair(m,e,r*.71f,co*(1.02f+satin),.94f,true);
  if(q>.70f){V end=e+d*.24f-bend*.43f;S.hair(e,end,r*.348f,co*(1.16f+satin),.85f,true);}
 };
 auto fr=[](double x){return float(x-std::floor(x));};
 // queue : longs poils en panache
 for(int i=0;i<150000;++i){
  G.state=771+i*5147u;float u=sqrt(fr(i*.7548776662)*.985f+.012f),a=TAU*fr(i*.5698402910);
  V c=tail(u),T=unit(tail(min(1.f,u+.01f))-tail(max(0.f,u-.01f))),o=ortho(T),w=cross(T,o),n=o*cos(a)+w*sin(a);float r=tailR(u);
  if(dot(n,S.eye.n)>.55f)continue;
  float cl=noise3(u*26,a*3,1.f),strp=.5f+.5f*noise(u*40,a*2);
  V p=c+n*(r*.60f),g=n*(.95f+.3f*cl)+T*(.80f+.25f*cl)-Y*.10f;
  V cc=mix(mix(col(0x6e2310),col(0xe0702a),.12f+.62f*G.r()+.34f*cl),col(0xffd9a0),.42f*ss(.66f,1.f,u)*G.r()+.10f*strp);
  draw(p,n,g,(.36f+.12f*cl)*(.62f+.55f*sin(PI*sat(u*.92f+.06f))),.0026f,cc,(.40f+.42f*ss(-2.f,.6f,p.y))*(.80f+.25f*n.z),1.7f);
 }
 for(int i=0;i<90000;++i){
  G.state=14561+i*131u;float a=G.s()*2.2f,y=G.r()*1.62f-.72f;V p=body(a,y),n=unit(V(sin(a),.30f+y*.8f,cos(a)));V g=unit(V(.45f*sin(a)+.25f*noise(a*9,y*9),-1,-.12f));
  draw(p,n,g,.118f,.0020f,coat(a,y),(.34f+.62f*ss(pos.y-.55f,pos.y-1.15f,p.y))*(1-.34f*gauss(length(p-ac-V(0,-.25f,-.35f))/.42f))*armShade(p));
 }
 for(float d:{-1.f,1.f})for(int i=0;i<34000;++i){
  G.state=5501+i*97u;float u=fr(i*.7548776662),a=TAU*fr(i*.5698402910);V T=unit(arm(d,min(1.f,u+.02f))-arm(d,max(0.f,u-.02f))),o=ortho(T),w=cross(T,o),n=o*cos(a)+w*sin(a);
  if(dot(n,S.eye.n)>.4f)continue;V p=arm(d,u)+n*armR(u);
  draw(p,n,T+n*(.30f-.14f*u)+V(.10f*noise(u*14,a*2+9),.14f*noise(u*18,a*3),0),mix(.125f,.066f,ss(.1f,.9f,u)),.0018f,mix(col(0xdd6522),col(0xc0602f),ss(.35f,1.f,u)+.16f*noise(u*16,a*2)),(.56f+.40f*sat(n.y*.8f+.45f))*(.90f+.10f*ss(.02f,.42f,u)));
 }
 for(float d:{-1.f,1.f}){V h=mix(hand(d),wrist(d),.45f),T=unit(hand(d)-elbow(d));for(int i=0;i<5200;++i){G.state=9101+i*53u;V n=unit(G.v());if(dot(n,S.eye.n)>.4f||dot(n,ac-h)>.10f)continue;draw(h+n*V(.086f,.096f,.092f),n,T+n*.12f,.040f,.0016f,mix(col(0xc2622f),col(0xa84d26),G.r()),.62f+.35f*sat(n.y+.4f));}}
 for(float d:{-1.f,1.f})for(int f=0;f<4;++f)for(int i=0;i<1500;++i){G.state=70001+i*61u+f*9973u;float u=.02f+.66f*fr(i*.7548776662),a=TAU*fr(i*.5698402910);V T=unit(doigt(d,f,u+.02f)-doigt(d,f,u)),o=ortho(T),n=o*cos(a)+cross(T,o)*sin(a);if(dot(n,S.eye.n)>.4f)continue;draw(doigt(d,f,u)+n*doigtR(f,u)*.96f,n,T+n*.10f,.030f*(1.1f-.6f*u),.0015f,mix(col(0xc2622f),col(0x9a4726),ss(.2f,.7f,u)+.3f*G.s()),.60f+.35f*sat(n.y+.4f));}
 const int M=268739;
 for(int i=0;i<M;++i){
  G.state=41978+i*7919u;float a=TAU*fr(i*.61803398875),y=(i+.5f)/M*1.52f-.76f;if(cos(a)<-.9f&&y<.61f)continue;
  V q=skull(a,y);float x=abs(q.x),d=q.x<0?-1:1;V dx=skull(a+.003f,y)-skull(a-.003f,y),dy=skull(a,min(y+.003f,.76f))-skull(a,max(y-.003f,-.76f)),n=unit(cross(dx,dy)),p=loc(q);
  if(dot(A(n),S.eye.n)>.46f)continue;
  float w=ss(-.23f,.45f,q.z),mask=ss(.21f,.30f,sqrt(sq(x-EX)+sq((y-EY)*1.03f))),mz=ss(.0f,-.14f,y)*ss(.42f,.25f,x),cheek=ss(.36f,.80f,x)*ss(.30f,-.16f,y);
  float L=(.074f+.070f*cheek+.010f*sin(10*a))*(1-w*(1-mask)*.84f)*(1-.66f*mz*w);
  float seam=ss(.013f,.044f,abs(y-lip(x)+.09f*open)-.094f*open);if(w>.8f&&x<.25f)L*=.15f+.85f*seam;
  if(sq(x/.105f)+sq((y-tip.y)/.072f)<1&&q.z>.5f)continue;
  float fl=fbm3(q*8.86f,2),cb=noise3(q*18.4f);L*=1+.25f*fl+.13f*cb;float chin=ss(-.16f,-.53f,y);
  V g(.84f*q.x+.19f*d*mask+.18f*fl,-.37f-.24f*chin+.70f*ss(.18f,.60f,y)+.39f*fl,-.52f+.31f*cb),ar=unit(V(d*(.59f+.43f*max(0.f,y)),y-.015f-.15f*x,-.43f));
  g=mix(ar,g,mask);g=unit(g-n*dot(g,n)+n*(.28f+.109f*cb+.38f*ss(.57f,.745f,y)));
  float oc=.66f+.34f*ss(-.63f,-.31f,y)+.09f*fl;oc*=1-.42f*gauss(length(p-ac-V(0,.05f,0))/.34f);
  draw(p,A(n),A(g),L,.00177f,face(q),oc);
 }
 for(float d:{-1.f,1.f}){
  for(int i=0;i<24000;++i){G.state=2901+i*71u;float y=(i+.5f)*2/24000.f-1,a=TAU*fr(i*.61803398875),b=asinf(y);V q=ear(d,a,b),n=unit(cross(ear(d,a+.005f,b)-ear(d,a-.005f,b),ear(d,a,b+.005f)-ear(d,a,b-.005f)));float f=cos(a)*cos(b),ed=ss(.92f,.47f,f);V g=unit(V(d*.34f+.3f*noise3(q*12),.95f,-.18f+f*.5f));draw(loc(q),A(n),A(g),mix(.036f,.088f,ed)*(1+.9f*ss(.72f,1.f,y)),.0018f,earColor(a,b),.64f+.33f*ed);}
  // pinceaux des oreilles
  V top=ear(d,0,PI*.5f),up=unit(top-ear(d,0,0));
  for(int i=0;i<2600;++i){G.state=881+i*37u;V o=G.v()*.050f;V p=top+V(o.x,o.y-.045f,o.z*.6f);draw(loc(p),A(unit(V(o.x*8,.2f,.5f))),A(up+V(o.x*3.2f+.10f*d,0,o.z*2-.12f)),.27f*(.7f+.5f*G.r()),.0021f,mix(col(0x6e2310),col(0xc9511c),G.r()),.95f,.7f);}
 }
 G.state=364571;
 for(float d:{-1.f,1.f})for(int i=0;i<13;++i){float x=.125f+.085f*G.r(),y=-.275f+.060f*G.s();V r(d*x,y,front(d*x,y)),e=r+V(d*G.span(.40f,.85f),G.span(-.24f,.14f)+.03f*tw,G.span(.02f,.20f));float ah=G.span(.04f,.10f);V pv=loc(r);for(int k=1;k<=18;++k){float u=k/18.f;V nx=loc(mix(r,e,u)+Y*(sin(PI*u)*ah)+Z*(.08f*sin(u*PI)));S.hair(pv,nx,.0021f*(1-.76f*u),mix(V(.14f,.07f,.045f),V(1.5f,1.02f,.66f),ss(.03f,.79f,u)),.8f,true);pv=nx;}}
}
// sous-bois d'automne, soleil bas à gauche
Frame foret(Stage&S,float t,float px){
 Frame F(S.w0,S.h0);
 for(int y=0;y<F.h;++y)for(int x=0;x<F.w;++x){
  float u=(float(x)/F.w-.5f)*1.7778f+px,v=float(y)/F.h,fog=fbm(u*2.6f-5,v*2.6f,4),b=gauss((u+.62f)/.50f)*gauss((v-.20f)/.58f);
  V c=mix(V(.40f,.185f,.055f),V(.030f,.034f,.040f),ss(-.2f,1.05f,v*.9f+.34f*fog+.24f*u));
  c=mix(c,V(1.45f,.78f,.25f),b*.72f);
  c=mix(c,V(.34f,.050f,.028f),.60f*ss(.05f,.5f,noise(u*3.1f+7,v*3.4f+2)+.4f*fog)*(1-b));
  c=mix(c,V(.52f,.235f,.035f),.50f*ss(.08f,.5f,noise(u*4.2f-3,v*4.1f+9)+.3f*fog)*(1-b*.6f));
  for(int k=0;k<7;++k){float cx=-1.05f+.36f*k+.10f*sin(k*7.3f)+px*(.25f+.1f*(k%3)),w=.030f+.028f*frac(k*.618f),tr=ss(w,w*.62f,abs(u-cx-.03f*sin(v*3+k)));c=mix(c,mix(V(.060f,.034f,.028f),V(.40f,.15f,.05f),.75f*ss(w*.1f,-w,u-cx)),tr*(.80f-.4f*b));}
  float gr=ss(.80f,.98f,v+.05f*fog);c=mix(c,V(.15f,.055f,.022f)*(1+.8f*fog),gr);F(x,y)=c*(.97f+.17f*fog);
 }
 F.blur(max(1,F.w/90),3);RNG R{938};
 for(int i=0;i<150;++i){
  float u=R.span(-.08f,1.08f)+px*.35f*R.r(),v=R.r()*.92f,r=R.span(.008f,.040f)*F.w,l=(.035f+.115f*R.r())*(1+.35f*sin(t*(.8f+R.r())+i));V co=i%4==0?V(2.6f,.62f,.20f):i%4==1?V(1.2f,1.25f,.34f):V(2.7f,1.62f,.52f);if(u<.45f)l*=1.35f;
  float cx=u*F.w,cy=v*F.h;for(int y=max(0,int(cy-r*1.14f));y<min(F.h,int(cy+r*1.14f));++y)for(int x=max(0,int(cx-r*1.14f));x<min(F.w,int(cx+r*1.14f));++x){float k=(sq(x-cx)+sq(y-cy))/sq(r);F(x,y)+=co*(l*ss(1.13f,.63f,k)*(.65f+.45f*k));}
 }
 return F;
}
V paint(Stage&S,Sq&c,int k,V p,V N,V E,Film a){
 V R=reflect(-E,N),base=a.c;
 if(a.tag==IRIS){
  V n=unit(p-c.eyeAt(a.s.x)),g=unit(a.c);float rad=sqrt(sat(1-sq(dot(n,g))))*(dot(n,g)>0?1.f:9.f),az=atan2f(dot(n,c.A.y)-dot(g,c.A.y),dot(n,c.A.x)-dot(g,c.A.x));
  float f=.88f+.14f*sin(az*60+2*rad)+.14f*noise(az*55,rad*10),pu=.50f+.07f*sin(c.t*.7f)+.10f*ss(7.f,7.1f,c.t)*ss(8.4f,8.f,c.t);
  V iris=mix(col(0x2a0f08),col(0xd9772a),sat(-n.y*.9f+.30f)*f),b=mix(col(0x0a0508),iris,ss(.90f,.76f,rad)*ss(pu-.03f,pu+.04f,rad));
  b=mix(b,col(0x7a5140),ss(.90f,.99f,rad)*.5f);b*=.42f+.70f*ss(.9f,.08f,dot(n,c.A.y));
  b+=V(.95f,.62f,.30f)*(ss(-.02f,.5f,R.y)*(.05f+.22f*pow(1-sat(dot(E,n)),4.f)));
  b+=V(3.6f,3.5f,3.3f)*lobe(R,unit(V(-.46f,.66f,.80f)),34);b+=V(1.1f,.95f,.8f)*lobe(R,unit(V(.42f,-.30f,1)),60);return b+V(1.5f,1.0f,.6f)*lobe(R,key,120);
 }
 if(a.tag==THROAT)return base*.66f;
 if(a.tag==LICK)return base*(.55f+.43f*ss(.44f,.91f,a.s.y));
 if(a.tag==TOOTH)return base*(.62f+.42f*sat(dot(N,key)+.3f))+V(.30f)*lobe(R,key,14);
 float ao=(a.tag==PELT?1-.73f*S.occlusion(k,N,.19f):1-.75f*S.occlusion(k,N,.12f));V co=light(p,N,E,base,1,ao);
 if(a.tag==NUT){float g=1-a.s.z;co*=.9f+.13f*noise3(a.s.x*70,a.s.y*5,2.f);co+=g*(V(1.25f,1.08f,.85f)*lobe(R,key,16)+V(1.5f,.85f,.36f)*lobe(R,sun,9)+V(.16f,.13f,.10f)*sq(sat(1-dot(N,E))));return co;}
 if(a.tag==CAP)return co*(.86f+.22f*noise3(a.s*V(150,60,1)));
 if(a.tag==SKIN)return co+V(.10f,.08f,.06f)*pow(sat(dot(R,key)),14.f);
 if(a.tag==PELT)co*=.95f+.15f*noise3(a.s*163);
 if(a.tag==LID){co=light(p,unit(c.A.z+N*.28f+X*(a.s.x<0?-1:1)*.22f),E,mix(c.face(a.s)/(.66f),base,.70f),1.f,1.02f);co*=1.f+.20f*noise3(a.s*V(42,177,78));}
 if(a.tag==LEATHER)co+=V(.10f,.09f,.08f)*pow(sat(dot(R,key)),18.f);
 if(a.tag==NOSE){float n=fbm3(a.s*200,2);co*=.88f+n*.14f;co+=V(.62f,.52f,.46f)*lobe(R,key,8)*(.75f+.3f*n)+V(.8f,.42f,.2f)*lobe(R,sun,16);}
 return co;
}
void air(Stage&S,Sq&c){
 auto disc=[&](V p,V ax,V ay,V dye,float al,float so){ // feuille ou poussière, ellipse orientée
  V a=S.eye.scan(p);if(a.z<1)return;float f=S.eye.f/a.z;float x1=dot(ax,S.eye.u)*f,y1=-dot(ax,S.eye.v)*f,x2=dot(ay,S.eye.u)*f,y2=-dot(ay,S.eye.v)*f,D=x1*y2-x2*y1;if(abs(D)<.6f)return;float r=len(x1,y1)+len(x2,y2);
  for(int y=max(0,int(a.y-r));y<=min(S.h-1,int(a.y+r));++y)for(int x=max(0,int(a.x-r));x<=min(S.w-1,int(a.x+r));++x){int k=y*S.w+x;if(S.z[k]<a.z)continue;float X1=x+.5f-a.x,Y1=y+.5f-a.y,u=(X1*y2-Y1*x2)/D,v=(Y1*x1-X1*y1)/D,w=1-.75f*sq(u),d=max(abs(u),abs(v)/max(.05f,w*(1-.35f*u)));if(d>1)continue;float vein=1-.30f*gauss(v/.07f);S.image.px[k]=mix(S.image.px[k],dye*vein,ss(1.f,so,d)*al);}
 };
 RNG R{4711};
 for(int i=0;i<26;++i){float z=R.span(-3.6f,2.2f),sp=R.span(.42f,.80f),y=2.3f-4.8f*frac(R.r()+c.t*sp/4.8f),x=R.span(-3.7f,3.7f)+.35f*sin(c.t*1.3f+i*2)-.10f*c.t,a=c.t*R.span(1.f,2.4f)+i,s=R.span(.07f,.135f);if(z>.4f&&abs(x+.2f)<1.5f)z=-1.6f;
  Axes W=Axes{}.turn(X,a).turn(Y,a*.7f).turn(Z,sin(a)+i);V co=mix(i%3?col(0xf08a1e):col(0xd23a1a),V(1.5f,1.0f,.25f),.35f*R.r());float b=.05f+.5f*abs(z)/4;disc(V(x,y,z),W.x*s*1.35f,W.y*s,co*(.75f+.7f*abs(W.z.z)),.95f,1-b);}
 for(int i=0;i<90;++i){V p(R.span(-3.4f,3.4f)+.2f*sin(c.t*.5f+i),R.span(-1.8f,2.f)+.15f*sin(c.t*.7f+i*3),R.span(-2.5f,1.8f));float s=R.span(.006f,.016f),g=.35f+.35f*sin(c.t*2+i*5);disc(p,V(s,0,0),V(0,s,0),V(2.6f,1.7f,.7f),max(0.f,g)*(p.x<.6f?1.f:.4f),.1f);}
 // miettes
 V m=c.loc(V(0,-.45f,1.f));for(int i=0;i<150;++i){float b=5.02f+1.85f*R.r(),v=c.t-b;V dr(R.span(-1.1f,1.1f),R.span(.2f,1.5f),R.span(.1f,1.0f));float s=R.span(.008f,.022f);if(v<0||v>1.1f)continue;V p=V(-.2f,-.12f,1.12f)+dr*v-Y*(3.4f*v*v);float a=v*11+i;disc(p,V(cos(a),sin(a),0)*s,V(-sin(a),cos(a),0)*s*.7f,i%3?V(1.25f,.86f,.42f):V(.62f,.27f,.08f),.95f,.55f);}
}
void shot(int w,int h,float t){
 Sq c(t);c.prep();Stage S(w,h,2);
 float in=K(t,{{0,0},{4.6f,.45f},{5.4f,1},{6.9f,1.1f},{7.02f,1.25f},{8.1f,1.3f},{9.6f,.75f},{11.6f,1.f},{12.5f,.25f},{14.f,.3f},{14.3f,.75f},{15,.9f}}),sw=-.55f+.075f*t;
 S.aim(V(.15f+sw,.30f-.05f*in,7.4f),V(.24f-.28f*in+.05f*sw,.17f+.13f*in,0),6.42f-1.24f*in);
 Frame F=foret(S,t,.05f*sw-.03f*in);c.pose(S);
 S.resolve([&](int k,V p,V N,V E,Film a){return paint(S,c,k,p,N,E,a);},[&](V dir){float q=dot(dir,S.eye.n);return F.sample((S.eye.f*dot(dir,S.eye.u)/q+S.w*.5f)*.5f,(S.h*.5f-S.eye.f*dot(dir,S.eye.v)/q)*.5f);});
 if(!control)c.groom(S);
 air(S,c);float fo=mix(6.65f,5.75f,.55f*c.offer);
 S.print(fo,8.5f,3.6f,.075f,.008f,.85f,1.00f).write();
}
int main(int n,char**v){ // largeur hauteur début fin pas(images)
 if(n<5)return 1;initNoise();int w=atoi(v[1]),h=atoi(v[2]);
 if(n>5&&!strcmp(v[5],"t")){for(int i=6;i<n;++i)shot(w,h,atof(v[i]));return 0;}
 for(int f=atoi(v[3]);f<atoi(v[4]);++f)shot(w,h,f/24.f);
}
