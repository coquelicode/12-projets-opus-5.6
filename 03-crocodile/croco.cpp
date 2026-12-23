// Le crocodile. 20 s, 24 i/s, un seul mouvement de caméra : de la paupière à l'animal entier.
// Base mathématique et rasteriseur : lens.hpp / scene.hpp (C++ 3D Styles, MIT). Animal, eau, brume, caméra : nouveaux.
#include "lens.hpp"
#include <initializer_list>
enum{SKIN=1,PATCH,BACK,LEG,EYE,RIM,TOOTH,MOUTH,TREE,PLATE};
struct KF{float t,v;};
float K(float t,std::initializer_list<KF>k){auto a=k.begin();if(t<=a->t)return a->v;for(auto p=a+1;p!=k.end();++p){if(t<p->t)return mix(a->v,p->v,soft((t-a->t)/(p->t-a->t)));a=p;}return a->v;}
// table lissée (Catmull-Rom non uniforme simplifiée)
struct Tab{vector<KF>k;float operator()(float x)const{int n=k.size();if(x>=k[0].t)return k[0].v;if(x<=k[n-1].t)return k[n-1].v;int i=0;while(x<k[i+1].t)++i;float h=k[i].t-k[i+1].t,u=(k[i].t-x)/h;auto m=[&](int j){if(j<=0||j>=n-1)return 0.f;return (k[j+1].v-k[j-1].v)/(k[j-1].t-k[j+1].t);};float a=m(i)*h,b=m(i+1)*h,u2=u*u,u3=u2*u;return k[i].v*(2*u3-3*u2+1)+a*(u3-2*u2+u)+k[i+1].v*(3*u2-2*u3)+b*(u3-u2);}};
const Tab Wd{{{6.35f,.02f},{6.30f,.34f},{6.16f,.62f},{5.9f,.86f},{5.5f,1.0f},{5.f,.97f},{4.4f,.86f},{3.f,1.12f},{1.4f,1.55f},{0,1.95f},{-1.7f,2.45f},{-3.4f,2.35f},{-6,2.95f},{-9,3.8f},{-13,4.3f},{-17,3.85f},{-20,2.9f},{-23,2.05f},{-28,1.35f},{-34,.75f},{-40,.28f},{-43,.04f}}};
const Tab Tp{{{6.35f,.02f},{6.30f,.24f},{6.16f,.44f},{5.9f,.64f},{5.5f,.76f},{5.f,.70f},{4.f,.70f},{2.5f,.80f},{1.2f,1.02f},{0,1.28f},{-1.7f,1.32f},{-3.4f,1.45f},{-6,1.9f},{-9,2.35f},{-13,2.6f},{-17,2.35f},{-20,1.95f},{-23,1.6f},{-28,1.25f},{-34,.85f},{-40,.35f},{-43,.04f}}};
const Tab Bt{{{6.35f,.03f},{5.5f,.10f},{-.6f,.10f},{-1.9f,.42f},{-3.2f,1.25f},{-6,1.45f},{-13,1.5f},{-20,1.45f},{-28,1.25f},{-34,1.0f},{-40,.6f},{-43,.3f}}};
const Tab Ax{{{6.35f,1.32f},{4.f,1.36f},{0,1.45f},{-3.2f,1.42f},{-6,1.45f},{-13,1.5f},{-20,1.45f},{-28,1.2f},{-34,.95f},{-40,.55f},{-43,.28f}}};
V sunD=unit(V(-.215f,.178f,.96f));
const V HA(1.62f,1.02f,.52f),CO(.22f,.36f,.40f);
V sky(V d,bool detail=true){
 float s=sat(dot(d,sunD)),y=max(0.f,d.y);
 V c=mix(V(.66f,.47f,.27f),V(.07f,.18f,.25f),pow(sat(y*1.35f),.55f));
 c=mix(c,CO*.75f,.55f*sat(.5f-.5f*(d.x*sunD.x+d.z*sunD.z)));
 c+=HA*(.55f*pow(s,5.f)+.9f*pow(s,40.f))+V(11.f,7.6f,4.0f)*ss(.9978f,.9990f,s)+V(1.6f,.95f,.42f)*pow(s,220.f);
 if(detail&&d.y<.45f){float a=atan2f(d.z,d.x);for(int l=0;l<2;++l){float f=l?46.f:27.f,h=(l?.10f:.17f)+.07f*noise(a*9+l*31,3.f)+.05f*noise(a*31,l*7.f)+.03f*noise(a*90,1.f);float tr=ss(.20f,.0f,abs(frac(a*f/6.2832f*3.f+.3f*noise(a*20,l*3.f))-.5f)-.02f)*ss(.40f,.10f,d.y);float m=max(ss(h+.015f,h-.02f,d.y),tr*.55f);c=mix(c,c*V(.34f,.36f,.34f)+V(.10f,.085f,.055f),m*(l?.42f:.62f)*(1-.55f*pow(s,6.f)));}}
 return c;
}
V fogc(V d){float s=sat(dot(d,sunD));return mix(V(.21f,.265f,.27f),HA*.95f,.20f*s+.62f*pow(s,6.f));}
static constexpr float WL=1.0f; // tirant d'eau
struct Croc{
 float t,open,gaze,gy,veil,pupil,jaw,breath,ring;V C[232],D[232];
 static constexpr float X0=6.4f,DX=.215f;
 Croc(float time):t(time){
  open=K(t,{{0,0},{.55f,.03f},{1.55f,1},{4.9f,1},{5.f,.05f},{5.13f,.05f},{5.36f,1},{8.3f,.92f},{9.3f,.72f},{10.25f,1.1f},{12,1}});
  open*=1-gauss((t-13.6f)/.09f);
  pupil=K(t,{{.8f,.42f},{1.9f,.13f},{3.2f,.16f},{9.f,.12f},{10.f,.3f}});
  veil=K(t,{{2.75f,0},{3.0f,1},{3.12f,1},{3.55f,0}});
  gaze=K(t,{{1.6f,-.20f},{2.2f,-.20f},{2.32f,.16f},{3.7f,.16f},{3.82f,.34f},{6,.40f},{9,.30f}});gy=K(t,{{1.6f,-.10f},{2.2f,-.06f},{2.32f,.05f}});
  jaw=K(t,{{7.7f,.012f},{9.35f,.30f},{9.95f,.35f},{10.1f,.0f},{10.4f,.004f},{11.f,.012f}});
  breath=.05f*sin(t*1.5f);
  V p(X0,0,0);float th=0;
  for(int i=0;i<232;++i){float x=X0-i*DX;float q=ss(-3.f,-14.f,x),r=ss(-19.f,-42.f,x);
   th=.10f*ss(-1.f,-6.f,x)-.34f*q+.95f*r+.75f*r*sin(t*.75f+x*.13f)+.05f*sin(t*.5f);
   V d(cos(th),0,sin(th));C[i]=p;D[i]=d;p-=d*DX;}
  // ramène l'œil à l'origine
  int e=int(X0/DX);V o=C[e]+D[e]*(X0-e*DX-0)*-1.f;float lf=K(t,{{7.3f,0},{9.3f,1.f},{9.95f,1.10f},{10.11f,.03f},{10.42f,.07f},{11.1f,0}});for(int i=0;i<232;++i){float x=X0-i*DX,u=max(0.f,x+7.f),g=u<5.f?u*u*.1f:u-2.5f;C[i]-=V(o.x,WL+.42f*ss(-3.f,-9.f,x)*(1-ss(-24.f,-38.f,x))-.185f*lf*g-.035f*sin(t*1.15f-x*.10f),o.z);}
 }
 void frame(float x,V&c,V&d)const{float f=clip((X0-x)/DX,0,230.99f);int i=f;f-=i;c=mix(C[i],C[i+1],f);d=unit(mix(D[i],D[i+1],f));}
 V world(V q)const{V c,d;frame(q.x,c,d);return c+Y*q.y+V(-d.z,0,d.x)*q.z;}
 V axis(float x)const{V c,d;frame(x,c,d);return d;}
 // surface tête-corps-queue ; a : 0 côté +z, PI/2 dessus
 V surf(float x,float a)const{
  float w=Wd(x),h=Tp(x),b=Bt(x),c=cos(a),s=sin(a),hd=ss(-3.f,-1.f,x),tl=ss(-20.f,-27.f,x);
  float sw=1+.05f*breath*20*gauss((x+11)/5);w*=sw;
  float p=mix(mix(.86f,.72f,hd),1.05f,tl),q=mix(mix(.86f,.80f,hd),1.15f,tl);
  float z=w*spow(c,p),y=(s>0?h:b)*spow(s,q);
  if(s>0){
   float az=abs(z);
   y+=.52f*gauss((x+.05f)/.72f)*gauss((az-.98f)/.42f);          // orbites
   y-=.16f*gauss((x+.05f)/.9f)*gauss(az/.42f);
   y+=.13f*gauss((x-5.60f)/.34f)*ss(.70f,.22f,az)-.05f*gauss((x-5.6f)/.3f)*gauss(az/.09f);               // naseaux
   y-=.19f*gauss((x-5.68f-.35f*(az-.24f))/.085f)*gauss((az-.24f)/.10f);
   y+=.07f*gauss((x-1.6f)/.8f)*gauss((az-.62f)/.22f)+.05f*gauss((az-.45f)/.14f)*ss(1.f,2.f,x)*ss(5.f,4.f,x);
   y-=.10f*gauss((az-1.45f)/.10f)*gauss((x+1.1f)/.45f);        // fente de l'oreille
  }
  if(x>-1.6f&&s<=0)y+=.055f*sin(x*3.1f+.6f)*abs(c);            // feston de la mâchoire
  return V(x,Ax(x)+y,z);
 }
 float keel(float x,float z)const{ // écailles du dos : rangées et carènes
  float w=Wd(x)*.80f;if(abs(z)>w)return 0;float r=6,u=(z/w*.5f+.5f)*r,cx=x/.92f+.5f*(int(u)&1)*.0f;float du=abs(frac(u)-.5f)*2,dx=frac(cx);
  return ss(-3.f,-4.6f,x)*(1-ss(-20.f,-25.f,x))*(.20f*sq(sat(1-du*1.25f))*pow(sat(sin(PI*dx)),.7f)*(.8f+.4f*abs(sin(int(u)*2.3f)))-.05f*ss(.86f,1.f,du)-.05f*ss(.92f,1.f,abs(dx*2-1)));
 }
 V eyeC(float d)const{return V(.0f,Ax(0)+1.36f,d*1.10f);}
 void eyeF(float d,V&f,V&u,V&s)const{f=unit(V(.20f,.27f,d*1.f));s=unit(cross(Y,f))*d;s=unit(s-f*dot(s,f));u=cross(f,s)*d;if(u.y<0)u=-u;}
 static constexpr float ER=.40f;
 V patch(float d,float ph,float r)const{ // peau autour de l'œil : du bord de la paupière à la tête
  V f,u,s;eyeF(d,f,u,s);float sn=sin(ph),cs=cos(ph),o=max(.012f,open);
  float h0=1.02f*cs,v0=-.10f-.10f*cs+(sn>0?.68f*o*pow(sn,.80f)*(1-.16f*cs):-.46f*o*pow(-sn,.9f));
  float R1=ss(0,.62f,r),h=mix(h0,1.45f*cs,R1),v=mix(v0,1.35f*sn,R1);
  float th=.012f+.075f*ss(0,.10f,r)+.022f*sin(r*38+.8f*sin(ph*3))*ss(.05f,.15f,r)*ss(.7f,.3f,r);
  V sp=eyeC(d)+(f*cos(v)*cos(h)+s*sin(h)*cos(v*.6f)+u*sin(v))*(ER+th);
  float ro=.42f+1.15f*r,a0=.92f;float a=a0+ro*sn/1.55f;V q=surf(ro*cs*1.15f,a);q.z*=1;if(d<0)q.z=-q.z;
  V n=unit(V(.0f,.75f,d*.75f));q+=n*(.030f*(1-r)-.007f+.030f*sin(r*30+cs)*ss(.9f,.45f,r)*ss(.2f,.5f,r));
  return mix(sp,q,ss(.16f,.80f,r));
 }
 V jawP(V q)const{V h(-1.9f,1.42f,0);V p=q-h;float c=cos(-jaw),s=sin(-jaw);return h+V(p.x*c-p.y*s,p.x*s+p.y*c,p.z);}
 void leg(Stage&S,float x,float d,bool hind)const{
  float k=hind?1.25f:1.f,m=.10f*sin(t*.6f+x);V c0,d0;V a=world(V(x,1.75f,d*Wd(x)*.72f)),e=world(V(x-(hind?-2.3f:1.6f),1.75f*k+.2f,d*(Wd(x)+1.35f*k))),w=world(V(x+(hind?-.7f:.9f)+m,.42f,d*(Wd(x)+2.0f*k)));V ax=axis(x),sd=V(-ax.z,0,ax.x)*d;
  S.pipe(46,40,[&](float u){V p=bez(a,mix(a,e,1.2f),mix(w,e,.95f),w,u);float r=(mix(.98f,.40f,ss(0,.92f,u))+.10f*gauss((u-.52f)/.13f))*k;return Point{p,V(.5f),V(r,0,0),LEG};});
  S.oval(w+ax*.25f-Y*.10f,V(.62f,.30f,.52f)*k,V(.45f),LEG,Axes{ax,Y,sd},30,V(x,2,0));
  int n=hind?4:5;for(int i=0;i<n;++i){float g=(i-(n-1)*.5f)*.42f+.35f;V dr=unit(ax*cos(g)+sd*sin(g));float L=(1.25f-.10f*abs(i-1.5f))*k;
   S.pipe(16,14,[&](float u){V p=w+dr*(.35f+L*u)+Y*(-.05f-.24f*u+.17f*sin(PI*u));return Point{p,V(.42f),V(mix(.20f,.10f,u)*k,0,0),LEG};});
   S.pipe(8,8,[&](float u){V p=w+dr*(.35f+L+.38f*u)+Y*(-.29f-.05f*u+.10f*sin(PI*u));return Point{p,V(.05f,.045f,.04f),V(.085f*k*(1-u)+.004f,0,0),RIM};});}
 }
 void pose(Stage&S,bool fine)const{
  auto put=[&](float x,float a){V q=surf(x,a);float s=sin(a);if(abs(x)<2.2f){float aa=a>PI*.5f?PI-a:a;float ro=len(x/1.15f,(aa-.92f)*1.55f);float k=ss(1.50f,1.28f,ro);q.y-=.42f*k;q.z*=1-.16f*k;}if(s>0)q.y+=keel(x,q.z)*pow(s,.4f);return q;};
  auto skin=[&](float x0,float x1,int U,int J){S.mesh(U,J,[&](float u,float v){float a=u*TAU-PI*.5f,x=mix(x0,x1,v);V q=put(x,a);return Point{world(q),V(q.y,q.z,sin(a)),V(x,a*(.5f*Wd(x)+.8f),a),sin(a)>.25f&&x<-3.6f?BACK:(sin(a)<-.42f&&x>-1.9f&&x<6.1f)?MOUTH:SKIN};});};
  skin(6.35f,-3.f,fine?300:150,fine?520:240);skin(-3.f,-22.f,fine?260:160,fine?640:380);skin(-22.f,-43.f,90,300);
  // mâchoire inférieure
  S.mesh(120,260,[&](float u,float v){float a=u*TAU-PI*.5f,x=mix(6.05f,-3.2f,v),w=(Wd(x+.12f)*.93f)*ss(6.08f,5.7f,x)+.02f,b=mix(.55f,1.25f,ss(3.f,-2.f,x))*ss(6.1f,5.6f,x)+.02f,s=sin(a),c=cos(a);V q(x,Ax(x)-.075f+(s>0?.05f*sin(x*3.1f+.6f)*abs(c)-.34f*pow(s,.55f)*ss(6.0f,5.2f,x)+.17f*gauss(c*w/.42f)*ss(5.1f,4.f,x):b*spow(s,.75f)),w*spow(c,.7f));q=jawP(q);return Point{world(q),V(q.y,q.z,s-1),V(x,a*1.1f+7,a),s>.42f?MOUTH:SKIN};});
  S.mesh(40,120,[&](float u,float v){float x=mix(5.9f,-1.6f,v),z=(u*2-1)*Wd(x)*.86f;V q(x,Ax(x)-.09f+.16f*(1-sq(u*2-1))+.02f*sin(x*9),z);return Point{world(q),V(.30f,.16f,.12f),V(x,z,0),MOUTH};});
  RNG R{77};
  for(float d:{-1.f,1.f})for(int i=0;i<17;++i){float x=5.95f-.385f*i;float L=(.24f+.20f*abs(sin(i*1.35f+.6f)))*(i>13?.7f:1);for(int lo=0;lo<2;++lo){float xx=x-(lo?.19f:0),z=d*(Wd(xx)*(lo?.86f:.95f));if(xx>5.9f)z*=.72f;float y=Ax(xx)+(lo?-.05f:-.03f),l=L*(lo?.9f:1);if(lo&&i==4)l=.56f;
    V b(xx,y,z);S.pipe(9,12,[&](float u){V q=b+V(-.05f*u*u,(lo?l:-l)*u,d*.05f*sin(PI*u*.8f));if(lo)q=jawP(q);return Point{world(q),mix(V(.30f,.21f,.10f),V(.80f,.72f,.52f),ss(0,.45f,u)),V(.085f*pow(1-u,.62f)+.003f,0,0),TOOTH};});}}
  // crêtes de la queue
  for(int i=0;i<34;++i){float x=-19.5f-i*.66f;float mg=ss(-31.f,-34.f,x);for(float d:{-1.f,1.f}){if(mg>=1&&d<0)continue;float z=d*Wd(x)*.42f*(1-mg),H=(.30f+.62f*ss(-19.f,-27.f,x)*ss(-43.f,-36.f,x));V q=surf(x,PI*.5f);q.y-=.10f*abs(z);
    S.mesh(10,10,[&](float u,float v){float px=(u-.5f)*.70f,py=v*H*pow(sat(1-sq(u*2-1.05f)),.7f);return Point{world(V(x+px-.30f*v,q.y-.08f+py,z+(u-.5f)*.0f+.05f*(1-v)*((i&1)?1:-1))),V(q.y+1,z,1),V(x+px,py*1.5f,1.57f),PLATE};});
    S.mesh(10,10,[&](float u,float v){float px=(u-.5f)*.70f,py=v*H*pow(sat(1-sq(u*2-1.05f)),.7f);return Point{world(V(x+px-.30f*v,q.y-.08f+py,z-.06f*(1-v))),V(q.y+1,z,1),V(x+px,py*1.5f,1.57f),PLATE};});}}
  for(float d:{-1.f,1.f}){
   leg(S,-6.6f,d,false);leg(S,-18.6f,d,true);
   V f,u,s;eyeF(d,f,u,s);V ax,cc;Axes E{s,u,f};
   {V p=world(eyeC(d));auto dirw=[&](V v){return unit(world(eyeC(d)+v*.01f)-p);};V sight=unit(f+s*gaze+u*gy);V fx=dirw(f),ux=dirw(u),sx=dirw(s),sg=dirw(sight);S.mesh(fine?150:60,fine?70:26,[&](float a,float v){float th=v*1.16f;V n=fx*cos(th)+(sx*cos(a*TAU)+ux*sin(a*TAU))*sin(th);float hh=atan2f(dot(n,sx),dot(n,fx)),vv=asinf(clip(dot(n,ux),-1,1)),cs=clip(hh/1.02f,-1,1),sn=sqrt(1-cs*cs),o=max(.012f,open),up=-.10f-.10f*cs+.68f*o*pow(sn,.80f)*(1-.16f*cs);return Point{p+n*(ER*(1-.40f*ss(.10f,.40f,vv-up))),sg,V(d,0,0),EYE};});}
   S.mesh(fine?420:120,fine?200:60,[&](float a,float r){float ph=a*TAU;V q=patch(d,ph,r*r*.35f+r*.65f);return Point{world(q),V(q.y,q.z,.7f),V(r,ph,d),PATCH};});
   S.pipe(150,10,[&](float a){V q=patch(d,a*TAU,.012f);return Point{world(q),V(.05f,.035f,.03f),V(.0105f,0,0),RIM};});
  }
 }
};
// cellules de Voronoï : vecteur vers le centre et distance au bord
const float HD=7.4f;
struct Cell{V d;float edge,id;};
Cell cell(float x,float y,float j=.85f){int ix=floorf(x),iy=floorf(y);float b=9,b2=9;V bd;float id=0;for(int a=-1;a<=1;++a)for(int c=-1;c<=1;++c){unsigned h=hash32((ix+a)*7349+(iy+c)*9151+77);float px=ix+a+.5f+j*(randf(h)-.5f)-x,py=iy+c+.5f+j*(randf(h+5)-.5f)-y,q=px*px+py*py;if(q<b){b2=b;b=q;bd=V(px,py,0);id=randf(h+9);}else if(q<b2)b2=q;}return{bd,sqrt(b2)-sqrt(b),id};}
struct Scene{
 const Croc&c;float t;bool cheap;
 V lit(V p,V N,V E,V alb,float occ,float sh,float wet,float rough)const{
  V R=reflect(-E,N);float nl=sat(dot(N,sunD)),wrap=sat(.35f+.65f*dot(N,sunD));
  V amb=mix(V(.075f,.062f,.038f),V(.27f,.37f,.40f),.5f+.5f*N.y)+HA*.07f*sat(.5f-.5f*N.y+.4f*N.x*sunD.x);
  V o=alb*(amb*occ+V(2.9f,2.0f,1.15f)*(nl*.85f+.12f*wrap)*sh);
  float fr=.035f+.75f*pow(1-sat(dot(N,E)),4.5f);V env=mix(sky(R,false),V(.22f,.24f,.22f),rough*.65f);
  o+=env*(fr*wet*occ*mix(1.f,.45f,rough));
  float sp=pow(sat(dot(R,sunD)),mix(70.f,9.f,rough));o+=V(4.2f,2.9f,1.7f)*(sp*wet*sh*mix(.34f,.12f,rough));
  float rim=pow(1-sat(dot(N,E)),3.f)*sat(.3f-dot(E,sunD));return o+HA*(alb*2.6f+V(.05f))*rim*mix(sh,1.f,.3f)*1.5f;
 }
 V fog(V col,V p,V e,V d,float dist)const{float h=max(0.f,min(p.y,e.y)),k=.0030f*(.45f+1.1f*expf(-h/6.f))*(1+.55f*noise(p.x*.05f+t*.12f,p.z*.05f-t*.07f));float f=1-expf(-max(0.f,dist-2)*k);return mix(col,fogc(d),f);}
 V paint(Stage&S,int k,V p,V N,V E,Film a)const{
  float sh=S.shade(p,.10f,1.6f),occ=cheap?.8f:1-.80f*S.occlusion(k,N,1.1f);occ*=.45f+.55f*ss(-.1f,1.6f,p.y+N.y*.6f);
  if(a.tag==EYE){
   float d=a.s.x;V ce=c.world(c.eyeC(d)),n=unit(p-ce),g=unit(a.c),f,u,s;c.eyeF(d,f,u,s);auto dw=[&](V v){return unit(c.world(c.eyeC(d)+v*.01f)-ce);};V uu=dw(u),sv=dw(s);sv=unit(sv-g*dot(sv,g));uu=unit(uu-g*dot(uu,g)-sv*dot(uu,sv));
   V rel=n-g*dot(n,g);float x=dot(rel,sv),y=dot(rel,uu),r=len(x,y),az=atan2f(y,x);
   float wv=.35f*fbm(az*3+7,r*4,2),fa=az+wv*.25f,fib=.5f+.5f*noise(fa*30+3,r*3.5f),fin=.5f+.5f*noise(fa*84,r*7+3),blot=fbm(x*6+5,y*6,3);
   V iris=mix(V(.20f,.085f,.012f),V(.86f,.50f,.085f),sat(.10f+.62f*fib+.42f*fin*fin));iris=mix(iris,V(1.05f,.74f,.22f),.55f*gauss((r-.24f-.10f*fib)/.10f));iris=mix(iris,V(.33f,.37f,.10f),.50f*ss(.34f,.78f,r+.12f*wv));iris=mix(iris,V(.055f,.022f,.008f),.75f*ss(.12f,.48f,blot)*ss(.12f,.4f,r)+.45f*ss(.62f,.95f,1-fin)*ss(.1f,.5f,r));
   iris*=1.10f-.45f*r;iris=mix(iris,V(.022f,.012f,.006f),ss(.66f,.82f,r));
   float pw=c.pupil*sqrt(sat(1-sq(y/.66f)));float pu=ss(pw+.022f,pw-.012f,abs(x));if(abs(y)>.66f)pu=0;
   iris+=V(.85f,.55f,.12f)*(ss(pw+.09f,pw+.015f,abs(x))*(1-pu)*ss(.75f,.5f,abs(y))*.35f);
   V b=mix(iris,V(.004f,.004f,.006f),pu);b*=mix(.30f,1.f,ss(.62f,.05f,dot(n,uu)-.10f*c.open));
   float cau=sat(dot(unit(rel*-1.f+g*.35f),sunD));b*=.55f+1.2f*sq(cau)+.45f*sat(dot(n,sunD));
   V fr,q=n;float vx=dot(n,sv);float edge=mix(1.15f,-1.15f,c.veil);float ve=ss(edge-.03f,edge+.05f,vx+.10f*noise(dot(n,uu)*4,1.f));if(c.veil<.001f)ve=0;
   V milk=mix(V(.42f,.47f,.46f),V(.70f,.72f,.66f),.5f+.5f*noise(dot(n,uu)*34,vx*3))*(.35f+.75f*sat(.4f+dot(n,sunD)));b=mix(b,milk*.62f,ve*.80f);b+=V(.6f,.55f,.45f)*(gauss((vx-edge)/.035f)*(c.veil>.001f)*.5f);
   float ap=ss(.30f,.0f,S.occlusion(k,n,.16f));b*=.45f+.55f*ap;
   V w=unit(n+V(noise3(p*9),noise3(p*9+V(7)),noise3(p*9+V(3)))*.012f),R=reflect(-E,w);float F=.045f+.80f*pow(1-sat(dot(w,E)),5.f);
   V sk=sky(V(R.x,abs(R.y),R.z));float tr=ss(.32f,.10f,abs(frac(atan2f(R.z,R.x)*2.9f+.3f*noise(R.x*4,R.z*4))-.5f))*ss(.75f,.25f,R.y);b+=sk*(R.y>0?1.f-.75f*tr:.30f)*(F*1.1f+.075f);b+=V(7.f,5.4f,3.6f)*pow(sat(dot(R,sunD)),900.f)+V(1.2f,.85f,.5f)*pow(sat(dot(R,sunD)),60.f)*.5f+V(1.5f,1.8f,1.9f)*ss(.955f,.992f,dot(R,unit(V(.35f,.80f,E.z>0?.5f:-.5f))))*(1-.7f*ss(.05f,.6f,noise(R.x*9,R.z*9)));
   return b;
  }
  if(a.tag==TOOTH)return lit(p,N,E,a.c*(.85f+.15f*noise3(p*14)),occ,sh,.9f,.25f);
  if(a.tag==RIM)return lit(p,N,E,a.c,occ,sh,1.7f,.10f);
  if(a.tag==MOUTH){V mp(a.s.x,a.s.z!=0?a.c.y:a.s.y,0);V al=mix(V(.40f,.15f,.12f),V(.62f,.34f,.25f),.5f+.35f*noise3(mp*2.2f)+.30f*sin(a.s.x*11+1.2f*noise3(mp*1.7f))*ss(-.5f,1.f,a.s.x));float in=ss(5.2f,-.6f,a.s.x);al*=(.88f+.12f*noise3(mp*9)+.10f*noise3(mp*31))*mix(1.f,.07f,in);V m=unit(N+V(noise3(mp*13),noise3(mp*13+V(4)),noise3(mp*13+V(8)))*.30f);return lit(p,m,E,al,occ*mix(.8f,.12f,in),sh*mix(.6f,.1f,in),mix(1.2f,.15f,in),.22f);}
  if(a.tag==TREE){float b=noise(a.s.x*14,p.y*.35f)*.6f+.4f*noise(a.s.x*40,p.y*1.1f);V al=mix(V(.050f,.042f,.032f),V(.15f,.125f,.09f),.5f+.5f*b);al=mix(al,V(.06f,.085f,.035f),.6f*ss(6.f,0.f,p.y));return lit(p,unit(N+V(.4f*b,0,.3f*b)),E,al,.8f,1,.25f,.9f);}
  // peau
  float X=a.s.x,Vv=a.s.y;V ax=a.tag==LEG?ortho(N):c.axis(clip(X,-43,6)),tx=unit(ax-N*dot(ax,N)),tv=cross(N,tx);
  float cs,cr,id;V tilt;float dome,su=0,sw=0,hs=0,hm=0;
  if(a.tag==PATCH){float r=a.s.x,ph=a.s.y,sn=sin(ph),cs=cos(ph),o=max(.012f,c.open),R1=ss(0,.62f,r),h0=1.02f*cs,v0=-.10f-.10f*cs+(sn>0?.68f*o*pow(sn,.80f)*(1-.16f*cs):-.46f*o*pow(-sn,.9f));
   float U=mix(h0,1.45f*cs,R1),W=mix(v0,1.35f*sn,R1);V er=p-c.world(c.eyeC(a.s.z)),f,u,sx;c.eyeF(a.s.z,f,u,sx);auto dw=[&](V v){V g=unit(c.world(c.eyeC(a.s.z)+v*.01f)-c.world(c.eyeC(a.s.z)));return unit(g-N*dot(g,N));};V tU=dw(sx),tW=dw(u);
 float gr=1+2.7f*max(0.f,r-.17f)+1.2f*max(0.f,r-.6f);U*=gr;W*=gr;Cell q=cell(U*5.6f+40,W*6.4f+40,.9f);float c1=ss(.02f,.17f,q.edge);V t1=tU*q.d.x+tW*q.d.y;
   float ro=.42f+1.15f*r,hx=ro*cs*1.15f,ha=.92f+ro*sn/1.55f,hv=ha*(.5f*Wd(hx)+.8f);if(a.s.z<0)hv=(PI-ha)*(.5f*Wd(hx)+.8f);Cell q2=cell(hx*HD,hv*HD);float c2=ss(.02f,.18f,q2.edge);V t2=tx*q2.d.x+tv*q2.d.y;
   float m=ss(.82f,.95f,r);su=mix(U*.75f,hx,m);sw=mix(W*.75f,hv,m);hs=sin(ha);hm=m;cr=mix(c1,c2,m);id=mix(q.id,q2.id,m);tilt=mix(t1,t2,m);dome=.9f;cs=1;}
  else if(a.tag==BACK||a.tag==PLATE){V q0=a.c;float w=Wd(X)*.80f,u=(q0.y/w*.5f+.5f)*6,cx=X/.92f;if(abs(q0.y)<w&&X>-24.f&&a.tag==BACK){float du=frac(u)-.5f,dx=frac(cx)-.5f;float e=min(.5f-abs(du),.5f-abs(dx));cr=ss(.0f,.09f,e+.02f*noise(X*5,Vv*5));id=randf(int(u)*31+int(floorf(cx))*17+900);Cell q=cell(X*4.2f,Vv*4.2f);tilt=(tx*q.d.x+tv*q.d.y)*.5f*ss(.0f,.3f,q.edge);dome=.75f;cr*=.72f+.28f*ss(.02f,.2f,q.edge);}
   else{Cell q=cell(X*2.1f,Vv*2.6f,.6f);cr=ss(.02f,.17f,q.edge);id=q.id;tilt=tx*q.d.x+tv*q.d.y;dome=.8f;}}
  else{float den=a.tag==LEG?2.7f:X>-2.4f?HD:2.6f;V rs=a.tag==LEG?p:V(X,Vv,0);float U=a.tag==LEG?p.x*.8f+p.y*.6f:X,W=a.tag==LEG?p.z+p.y*.7f:Vv;if(a.s.z<-.1f&&a.tag==SKIN&&X<-3){U*=.75f;W*=.8f;}if(a.tag==SKIN&&X>5.5f&&dot(N,ax)>.55f){U=a.c.y;W=a.c.x;tx=unit(Z-N*N.z);tv=cross(N,tx);}Cell q=cell(U*den,W*den);cr=ss(.02f,.18f,q.edge);id=q.id;tilt=tx*q.d.x+tv*q.d.y;dome=.85f;}
  float dist=length(p-S.eye.p);float det=ss(60.f,9.f,dist);
  float mi=noise3(p*V(17,17,17)),mi2=noise3(p*41+V(9)),lo=fbm3(p*.55f+V(3),3);
  if(dist<16.f&&a.tag!=LEG){float k=ss(16.f,6.f,dist);float qu=a.tag==PATCH?su:X,qv=a.tag==PATCH?sw:Vv;Cell q3=cell(qu*27+3*id,qv*27+9*id,.95f);float c3=ss(.02f,.30f,q3.edge);tilt+=(tx*q3.d.x+tv*q3.d.y)*(.42f*k);cr*=1-.30f*k*(1-c3);float w3=noise(qu*60,qv*22)+noise(qu*19+5,qv*64);tilt+=(tx*w3+tv*noise(qu*52+9,qv*47))*(.10f*k);}
  tilt=tilt*(.75f+.6f*id);
  V n=unit(N-tilt*(dome*(.35f+.65f*det)*(1.2f-.6f*cr))+(tx*mi+tv*mi2)*(.17f*det)+(tx*noise3(p*83)+tv*noise3(p*83+V(5)))*(.06f*ss(16.f,4.f,dist)));
  float side=a.tag==LEG?.3f:ss(.35f,-.75f,a.s.z>3.2f?-1.f:sin(a.s.z));if(a.tag==PATCH)side=mix(.12f+.25f*ss(.2f,-1.f,sin(a.s.y)),ss(.35f,-.75f,hs),hm);else{su=X;sw=Vv;}if(a.tag==BACK||a.tag==PLATE)side*=.4f;
  V al=mix(V(.085f,.078f,.040f),V(.31f,.25f,.115f),sat(side*.95f+.10f+.20f*lo));al=mix(al,al*V(.55f,.62f,.55f),.6f*ss(.05f,.5f,noise3(p*V(.6f,.6f,.6f)+V(5))));
  al=mix(al,V(.115f,.070f,.035f),.55f*ss(.55f,.95f,frac(id*7.3f)));al*=(.50f+.85f*id)*(.16f+.84f*cr)*(1+.22f*mi*det);al=mix(al,V(.10f,.12f,.035f),.35f*ss(.1f,.6f,lo+N.y*.35f));if(a.tag!=LEG&&a.tag!=PATCH)al*=1-.45f*ss(.25f,.8f,sin(X*1.55f+1.2f*lo))*ss(-3.f,-6.f,X);al*=.86f+.30f*noise3(p*29);
  if(a.tag==SKIN&&X>5.f){float nz=gauss((X-5.68f-.35f*(abs(a.c.y)-.24f))/.10f)*gauss((abs(a.c.y)-.24f)/.105f)*(a.c.z>0);al*=1-.92f*nz;}
  if(a.tag==SKIN&&a.c.z>0)al*=1-.75f*gauss((abs(a.c.y)-1.45f)/.06f)*gauss((X+1.1f)/.38f);
  if(a.tag==PATCH)al*=1-.45f*ss(.08f,.0f,a.s.x);
  float wet=.55f+.65f*ss(-.2f,.35f,noise3(p*1.3f+V(1)))+.9f*ss(.55f,.05f,p.y);al*=1-.45f*ss(.34f,.10f,p.y+.10f*noise(X*1.3f,Vv));
  V o=lit(p,n,E,al,occ*(.45f+.55f*cr),sh,wet,mix(.62f,.30f,sat(wet-.6f)));
  // gouttes d'eau en gros plan
  if(dist<9.f&&a.tag!=LEG&&(a.tag==PATCH||X>-3.f)){Cell q=cell(su*5.5f+.5f,sw*5.5f,1.f);float ra=.10f+.14f*q.id,l=length(q.d);if(q.id>.74f&&l<ra){V bn=unit(n+(tx*-q.d.x+tv*-q.d.y)*(3.2f*l/ra));V R=reflect(-E,bn);float ed=l/ra;V in=o*(1.25f-.75f*ss(.55f,1.f,ed));in+=sky(V(R.x,abs(R.y),R.z),false)*(.05f+.5f*pow(ed,4.f)*.5f)+V(6,4.6f,3.f)*pow(sat(dot(R,sunD)),110.f)*sh+V(.9f,1.f,1.f)*ss(.955f,.985f,dot(R,unit(V(.3f,.85f,E.z>0?.4f:-.4f))));o=mix(in,o,ss(.90f,1.f,ed));}}
  return o;
 }
};
// eau peu profonde et vase
struct Water{const Croc&c;float t;
 V normal(V p,float dist,float&mud,float ct,V dr)const{
  float a=1/(1+dist*.035f);V n(0,1,0);auto wv=[&](float f,float s,float k){n.x+=k*noise(p.x*f+t*s,p.z*f*.8f-t*s*.6f);n.z+=k*noise(p.x*f*.9f-t*s*.5f+31,p.z*f+t*s+17);};
  wv(.16f,.10f,.030f);wv(.55f,.28f,.034f*a);wv(1.9f,.55f,.030f*a);if(dist<40)wv(6.f,1.1f,.016f*a);
  float r=len(p.x-4.6f,p.z),s=t-10.08f;if(s>0&&s<5){float f=r-s*7.f;float w=.34f*expf(-s*.65f)*gauss(f/2.4f)*cos(f*3.f);n.x+=w*(p.x-4.6f)/max(r,.1f);n.z+=w*p.z/max(r,.1f);}
  {float w=.035f*cos(r*2.6f-t*3.1f)*expf(-r*.16f);n.x+=w*(p.x-4.6f)/max(r,.1f);n.z+=w*p.z/max(r,.1f);}
  {float q=max(0.f,ct),w=.11f*expf(-q*.75f)*cos(q*4.2f-t*2.6f+.8f*noise(p.x*.6f,p.z*.6f));n.x+=w*dr.x;n.z+=w*dr.z;}
  mud=0;return unit(n);}
};
struct Trunk{float x,z,r,h,l;};
void trees(Stage&S,V eye){static vector<Trunk>T;if(T.empty()){RNG R{4242};for(int i=0;i<70;++i){float a=R.r()*TAU,d=R.span(58,270);V p(cos(a)*d-12,0,sin(a)*d);if(p.z<-20&&abs(p.x+14)<34&&p.z>-100)continue;T.push_back({p.x,p.z,R.span(1.3f,3.1f),R.span(90,150),R.s()*.05f});}}
 for(auto&k:T){float d=len(k.x-eye.x,k.z-eye.z);int U=d<120?28:16;S.mesh(U,34,[&](float u,float v){float y=k.h*v*v,a=u*TAU,r=k.r*(1+1.7f*expf(-y/4.5f)*(1+.35f*sin(a*5+k.x))-.35f*v);return Point{V(k.x+k.l*y+r*cos(a),y-.3f,k.z+r*sin(a)),V(.1f),V(u*k.r*3+k.x,y,0),TREE};});
  for(int b=0;b<5;++b){float y=k.h*(.32f+.12f*b),a=b*2.4f+k.x;V p0(k.x+k.l*y,y,k.z),dr(cos(a),.35f,sin(a));S.pipe(6,6,[&](float u){return Point{p0+dr*(u*16)-Y*(u*u*4),V(.1f),V(k.r*.32f*(1-u)+.08f,0,0),TREE};});}}
}
struct Cam{V p,a;float f;};
V cr(V a,V b,V c,V d,float u){return (b*2+(c-a)*u+(a*2-b*5+c*4-d)*(u*u)+(b*3-a-c*3+d)*(u*u*u))*.5f;}
Cam camera(float t){
 struct P{float t;V p,a;float f;};static const vector<P>k={
  {-2,V(.05f,3.35f,3.55f),V(.02f,2.82f,1.2f),1.75f},{0,V(.35f,3.20f,3.30f),V(.03f,2.80f,1.2f),1.80f},{2.6f,V(.62f,3.02f,2.95f),V(.05f,2.79f,1.2f),1.90f},{4.6f,V(1.5f,2.85f,3.15f),V(.25f,2.72f,1.15f),1.70f},
  {6.4f,V(5.0f,2.35f,4.1f),V(2.6f,2.05f,.8f),1.35f},{8.2f,V(10.7f,2.1f,3.5f),V(4.2f,2.25f,.2f),1.16f},{10.1f,V(12.6f,1.85f,-1.8f),V(3.6f,2.35f,0),1.16f},{11.7f,V(7.4f,3.6f,-7.6f),V(-1.f,2.2f,0),1.25f},
  {13.4f,V(-5.f,6.6f,-9.8f),V(-8.5f,2.2f,0),1.12f},{15.2f,V(-19.f,9.6f,-20.f),V(-13.f,2.2f,0),1.10f},{17.3f,V(-22.f,9.8f,-43.f),V(-17.f,4.2f,.5f),1.18f},{20.f,V(-20.f,7.6f,-56.f),V(-18.4f,7.0f,1),1.27f},{22.f,V(-19.5f,7.3f,-58.f),V(-18.4f,7.2f,1),1.27f}};
 int i=1;while(i+2<(int)k.size()&&t>=k[i+1].t)++i;float u=(t-k[i].t)/(k[i+1].t-k[i].t);
 // vitesse continue malgré des intervalles inégaux
 auto H=[&](auto g){V p1=g(k[i]),p2=g(k[i+1]),m1=(p2-g(k[i-1]))/(k[i+1].t-k[i-1].t),m2=(g(k[i+2])-p1)/(k[i+2].t-k[i].t);float h=k[i+1].t-k[i].t,u2=u*u,u3=u2*u;return p1*(2*u3-3*u2+1)+m1*(h*(u3-2*u2+u))+p2*(3*u2-2*u3)+m2*(h*(u3-u2));};
 Cam c{H([](const P&q){return q.p;}),H([](const P&q){return q.a;}),H([](const P&q){return V(q.f);}).x};
 float s=t-10.08f;if(s>0&&s<.7f){float w=.07f*expf(-s*6);c.p+=V(0,sin(s*70)*w,cos(s*60)*w);}
 c.p+=V(sin(t*.9f),sin(t*1.3f+1),cos(t*.8f))*(.0035f*length(c.p-c.a));c.p.y=max(c.p.y-WL,.42f);c.a.y-=WL;return c;
}
void shot(int w,int h,float t){
 Croc c(t);Cam q=camera(t);Stage S(w,h,2);float di=length(q.a-q.p);
 S.aim(q.p,q.a,di*q.f*.80f);bool close=di<9;
 // ombre portée : cadrée sur ce que l'on voit
 V sc=close?q.a:V(-15,1,0);S.light(sunD,sc,close?16.f:62.f,1600);
 c.pose(S,close);trees(S,q.p);
 Stage M(w,h,1);M.eye=S.eye;M.eye.w=w;M.eye.h=h;M.eye.f*=.5f;M.eye.shiftX*=.5f;M.eye.shiftY*=.5f;auto mi=[](V&v){v.y=-v.y;};mi(M.eye.p);mi(M.eye.n);mi(M.eye.u);mi(M.eye.v);M.key=S.key;M.sun=S.sun;M.ls=S.ls;M.cast=false;c.pose(M,false);trees(M,q.p);M.shadow=S.shadow;
 Scene G{c,t,false},Gm{c,t,true};Water Wt{c,t};
 for(int k=0;k<w*h;++k){int i=k%w,j=k/w;V r=M.eye.ray(i+.5f,j+.5f),d=unit(r);if(!M.hit[k].tag){M.image.px[k]=sky(d);continue;}V p=M.eye.p+r*M.z[k],E=-d,N=unit(M.hit[k].n);if(dot(N,E)<0)N=-N;if(p.y<-.05f){M.image.px[k]=sky(V(d.x,abs(d.y),d.z));continue;}V o=Gm.paint(M,k,p,N,E,M.hit[k]);M.image.px[k]=Gm.fog(o,p,M.eye.p*V(1,-1,1),V(d.x,abs(d.y),d.z),length(p-M.eye.p));}
 auto one=[&](float fx,float fy,int k,Film a,float z,float&zo){
  V r=S.eye.ray(fx,fy),d=unit(r);V p;float dist;bool hit=a.tag&&z<9000;if(hit)p=S.eye.p+r*z;zo=z;
  if(hit&&p.y>0){V N=unit(a.n),E=-d;if(dot(N,E)<0)N=-N;V o=G.paint(S,k,p,N,E,a);dist=length(p-S.eye.p);return G.fog(o,p,S.eye.p,d,dist);}
  if(d.y<-.0005f){float s=-S.eye.p.y/d.y;p=S.eye.p+d*s;zo=dot(d,S.eye.n)*s;if(s<1500){float mud,ct=1e9f;V dr;for(int i=2;i<200;i+=2){float X=Croc::X0-i*Croc::DX;V q(p.x-c.C[i].x,0,p.z-c.C[i].z);float l=length(q),e=l-Wd(X)*.93f;if(c.C[i].y>-WL+.5f)e+=c.C[i].y+WL-.5f;if(e<ct){ct=e;dr=q*(1/max(l,.01f));}}V n=Wt.normal(p,s,mud,ct,dr),E=-d;float F=.03f+.97f*pow(1-sat(dot(n,E)),5.f);
    V R=reflect(d,n);R.y=abs(R.y)+.002f;float ox=dot(n,S.eye.u)*(w*.42f)/(1+s*.012f),oy=-(dot(n,S.eye.v)-dot(Y,S.eye.v))*(h*.9f)/(1+s*.012f);V rf=M.image.sample(clip(fx*.5f+ox*.5f,0,w-2),clip(fy*.5f+oy*.5f,0,h-2));
    float sh=S.shade(p,.14f,2.f);float dp=.5f+.5f*fbm(p.x*.12f,p.z*.12f,3);V bed=mix(V(.040f,.050f,.034f),V(.12f,.095f,.055f),dp)*(.45f+.9f*sh);
    if(hit){V hp=S.eye.p+r*z,N=unit(a.n);if(dot(N,E)<0)N=-N;float th=length(hp-p);float vis=expf(-th*1.15f);if(vis>.01f){V u=G.paint(S,k,hp,N,E,a);bed=mix(bed,u*V(.62f,.66f,.46f),vis);}}
    V o=bed*(1-F)+rf*F*1.02f;o+=V(6.f,4.2f,2.3f)*pow(sat(dot(R,sunD)),420.f)*sh;
    if(mud>0){V mn=unit(n+V(noise(p.x*1.3f,p.z*1.3f),0,noise(p.x*1.3f+9,p.z*1.3f))*.45f+V(noise(p.x*5,p.z*5),0,noise(p.x*5+3,p.z*5))*.25f);V m=G.lit(p,mn,E,mix(V(.075f,.058f,.036f),V(.15f,.12f,.07f),dp),1,sh,.9f,.35f);o=mix(o,m,mud);}
    o*=1-.50f*gauss(max(0.f,ct)/.55f);o+=(HA*.09f+V(.05f,.06f,.06f))*(gauss((ct-.05f-.05f*noise(p.x*3+t*.3f,p.z*3))/.075f)*(.10f+.90f*ss(-.05f,.6f,noise(p.x*2.2f,p.z*2.2f+t*.4f))));
    return G.fog(o,p,S.eye.p,d,s);}}
  zo=2500;return mix(sky(d),fogc(d),ss(.16f,.0f,abs(d.y))*.75f);
 };
 for(int j=0;j<h;++j)for(int i=0;i<w;++i){int k0=(j*2)*S.w+i*2,ks[4]={k0,k0+1,k0+S.w,k0+S.w+1};Film a=S.hit[k0];bool same=true;V n=0,co=0,s=0;float z=0;for(int k:ks){auto&b=S.hit[k];if(b.tag!=a.tag||(a.tag&&(abs(S.z[k]-S.z[k0])>.012f*S.z[k0]||dot(unit(b.n),unit(a.n))<.985f)))same=false;n+=b.n;co+=b.c;s+=b.s;z+=S.z[k];}
  if(same){Film b{n*.25f,co*.25f,s*.25f,a.tag};if(a.tag==PATCH)b.s=a.s;float zo;V o=one(i*2+1.f,j*2+1.f,k0,b,z*.25f,zo);for(int k:ks){S.image.px[k]=o;}S.z[k0]=S.z[k0+1]=S.z[k0+S.w]=S.z[k0+S.w+1]=zo;}
  else{float zz[4];for(int m=0;m<4;++m)S.image.px[ks[m]]=one(ks[m]%S.w+.5f,ks[m]/S.w+.5f,ks[m],S.hit[ks[m]],S.z[ks[m]],zz[m]);for(int m=0;m<4;++m)S.z[ks[m]]=zz[m];}}
 // poussières dorées
 RNG R{99};for(int i=0;i<150;++i){V b(R.span(-1,1),R.span(-.1f,1),R.span(-1,1));V p=q.a+b*(di*1.2f)+V(sin(t*.4f+i),sin(t*.3f+i*2)*.5f,cos(t*.35f+i))*(di*.05f);if(p.y<.1f)continue;V v=S.eye.scan(p);if(v.z<di*.15f)continue;float g=.25f+.75f*sq(sin(t*1.1f+i*4)),r=max(1.f,.0035f*di*S.eye.f/v.z);for(int y=max(0,int(v.y-r));y<=min(S.h-1,int(v.y+r));++y)for(int x=max(0,int(v.x-r));x<=min(S.w-1,int(v.x+r));++x){int k=y*S.w+x;if(S.z[k]>v.z)S.image.px[k]+=HA*(.45f*g*ss(1.f,.1f,(sq(x+.5f-v.x)+sq(y+.5f-v.y))/sq(r+.5f)));}}
 {float q=t-10.06f;if(q>0&&q<1.7f){RNG R{7};for(int i=0;i<1700;++i){float a=R.r()*TAU,L=R.r(),up=R.span(1.6f,9.5f)*(.35f+.65f*R.r()),ou=R.span(1.2f,5.2f),x=mix(-.5f,6.2f,L),sz=.007f+.034f*pow(R.r(),3.5f),sd=R.r()<.5f?-1.f:1.f,de=.07f*R.r();float q1=q-de;if(q1<=0)continue;V b=c.world(V(x,0,sd*Wd(x)*1.02f));b.y=0;V dr=c.world(V(x,0,sd*(Wd(x)+1)))-c.world(V(x,0,sd*Wd(x)));V v0=unit(dr)*ou+V(cos(a),0,sin(a))*.8f+Y*up;if(x>5.4f)v0+=V(2.6f*R.r(),0,0);auto P=[&](float u){return b+v0*u-Y*(8.5f*u*u);};V p=P(q1);if(p.y<0)continue;
  V v1=S.eye.scan(p),v2=S.eye.scan(P(max(0.f,q1-.022f)));if(v1.z<.5f)continue;float rr=max(.7f,sz*S.eye.f/v1.z);int st=1+int(len(v1.x-v2.x,v1.y-v2.y)/max(1.f,rr*.7f));st=min(st,24);for(int m=0;m<st;++m){float f=st>1?m/(st-1.f):0,X=mix(v1.x,v2.x,f),Yy=mix(v1.y,v2.y,f),rm=rr*(1-.45f*f);for(int y=max(0,int(Yy-rm));y<=min(S.h-1,int(Yy+rm));++y)for(int xx=max(0,int(X-rm));xx<=min(S.w-1,int(X+rm));++xx){int k=y*S.w+xx;if(S.z[k]>v1.z){float g=ss(1.f,.35f,sqrt(sq(xx+.5f-X)+sq(y+.5f-Yy))/rm),hi=ss(.9f,.1f,len(xx+.5f-X+rm*.3f,y+.5f-Yy+rm*.35f)/rm);S.image.px[k]=mix(S.image.px[k],V(.20f,.23f,.23f)+HA*(.16f+1.0f*hi*hi),g*.62f/(1+.10f*st));}}}}}}
 float fo=di;if(t<4.6f)fo=length(c.world(c.eyeC(1)+V(.03f,.1f,.36f))-q.p);
 Frame f=S.print(fo,close?mix(7.f,3.f,ss(3.f,8.f,di)):1.2f,6.f,.10f,.012f,.85f,K(t,{{0,0},{.45f,1.10f},{11.6f,1.10f},{13.2f,1.50f},{15.6f,1.55f},{17.6f,1.08f},{19.3f,1.02f},{20,.0f}}));f.write();
}
int main(int n,char**v){if(n<5)return 1;initNoise();int w=atoi(v[1]),h=atoi(v[2]);if(n>5&&!strcmp(v[5],"t")){for(int i=6;i<n;++i)shot(w,h,atof(v[i]));return 0;}for(int f=atoi(v[3]);f<atoi(v[4]);++f)shot(w,h,f/24.f);}
