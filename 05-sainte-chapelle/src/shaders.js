export const common = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform vec3 uSunD,uSunC,uSkyC; uniform mat4 uSM; uniform vec4 uSB; uniform highp sampler2D tSunT,tSunZ; uniform vec4 uRnd; uniform float uTime,uFr;
const float PI=3.14159265;
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
vec3 h31(float p){vec3 q=fract(vec3(p)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
/* bruit bleu approche (gradient entrelace) decale par une suite R2 : converge vite en accumulation */
float ign(vec2 p,float k){return fract(52.9829189*fract(dot(floor(p)+k*5.588238*vec2(1,1),vec2(.06711056,.00583715)))+uRnd.x*1.+k*.618034);}
vec2 rnd2(vec2 p,float k){p+=uFr*vec2(13.,29.);return fract(vec2(h12(floor(p)+k*17.13),h12(floor(p.yx)+k*31.7+5.))+uRnd.xy+k*vec2(.754877,.569840)*uRnd.z);}
vec2 disk(vec2 r){float a=6.2831853*r.y;return sqrt(r.x)*vec2(cos(a),sin(a));}
/* soleil : transmittance coloree des vitraux x visibilite, penombre du disque solaire + diffusion du verre ancien */
vec3 sunAt(vec3 p,float bias,vec2 r,float wide){vec4 q=uSM*vec4(p,1.);vec3 s=q.xyz*.5+.5;if(any(lessThan(s.xy,vec2(.001)))||any(greaterThan(s.xy,vec2(.999))))return vec3(0);
 float zr=uSB.z,z=s.z*zr;s.xy+=(vec2(fract(r.x*31.7+r.y*7.),fract(r.y*23.3+r.x*3.))-.5)*1.8/8192.;vec4 g=texture(tSunT,s.xy);float dg=max(.2,z-g.a*zr);if(g.a<.004)dg=9.;vec2 px=1./uSB.xy;vec2 os=disk(r);vec2 o=disk(r);float hz=r.x*7.;hz=fract(hz);float cone=hz<.17?.017:.0031;cone*=wide;o=disk(vec2(fract(r.x*7.),r.y))*cone;
 float z0=texture(tSunZ,s.xy).r*zr,z1=texture(tSunZ,s.xy+os*(.0047*dg+.003)*px).r*zr;float db=0.;if(z0<z-bias)db=z-z0;if(z1<z-bias)db=max(db,z-z1);if(db>0.){float z2=texture(tSunZ,s.xy+os*(.0047*min(db,dg)+.0045)*px).r*zr;if(z2<z-bias)return vec3(0);}
 vec3 t=texture(tSunT,s.xy+o*dg*px).rgb;t=t*t*.82;float l=dot(t,vec3(.3,.5,.2));return max(vec3(0),mix(vec3(l),t,1.22));}
vec3 sunCheap(vec3 p){vec4 q=uSM*vec4(p,1.);vec3 s=q.xyz*.5+.5;if(any(lessThan(s.xy,vec2(.001)))||any(greaterThan(s.xy,vec2(.999))))return vec3(0);if(texture(tSunZ,s.xy).r<s.z-.0012)return vec3(0);vec3 t=texture(tSunT,s.xy).rgb;return t*t*.82;}
`;
export const stoneV = /* glsl */`
in vec3 position,normal,info;in vec4 tangent;in vec2 uv,uv2;uniform mat4 uVP;out vec3 vP,vN;out vec4 vT;out vec2 vU,vL;flat out vec3 vI;invariant gl_Position;
void main(){vP=position;vN=normal;vT=tangent;vU=uv;vL=uv2;vI=info;gl_Position=uVP*vec4(position,1.);}`;
export const depthV = /* glsl */`precision highp float;in vec3 position;uniform mat4 uVP;out float vY;invariant gl_Position;void main(){vY=position.y;gl_Position=uVP*vec4(position,1.);}`;
export const stoneF = common + /* glsl */`
in vec3 vP,vN;in vec4 vT;in vec2 vU,vL;flat in vec3 vI;out vec4 o;
uniform sampler2DArray tLM;uniform sampler2D tSA,tSN,tFA,tFN,tRefl;uniform samplerCube tEnv;uniform vec3 uCam;uniform vec2 uRes;uniform float uMirror,uDbg;uniform vec3 uAmb;
vec2 dx,dy;float px;
float D(float a,float c){float d=c*c*(a*a-1.)+1.;return a*a/(PI*d*d+1e-7);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return .5*vn(p)+.27*vn(p*2.1+7.)+.14*vn(p*4.3+3.)+.09*vn(p*8.7+1.);}
void main(){
 int m=int(vI.x+.5);if(uMirror>.5&&(m==4||vP.y<.002))discard;
 vec3 N0=normalize(vN),T=normalize(vT.xyz-N0*dot(vT.xyz,N0)),B=cross(N0,T)*vT.w,V=normalize(uCam-vP);float dist=length(uCam-vP);if(dot(N0,V)<0.&&m!=7){}
 vec2 st=vU;dx=dFdx(st);dy=dFdy(st);px=max(length(dx),length(dy));float seed=vI.y,pr=vI.z;
 vec3 alb;vec3 n;float rough=.8,ao=1.,metal=0.,h=0.;vec2 suv;float sc=.5;vec2 gx=dx*sc,gy=dy*sc;bool isStone=true;float f0=.04;
 if(m==4){vec2 q=vP.xz/2.4;gx=dFdx(q);gy=dFdy(q);vec4 a=texture(tFA,q),b=texture(tFN,q);alb=a.rgb*a.rgb;rough=a.a;n=vec3(b.xy*2.-1.,0.);ao=b.a;
   float g=dot(alb,vec3(.3,.6,.1));alb=mix(vec3(g),alb,.80)*vec3(1.,.985,.95)*.92;float ww=fbm(vP.xz*.55);rough=clamp(rough*.72+.20*(ww-.5),.11,.9);alb*=.86+.28*fbm(vP.xz*.8+4.);suv=q;isStone=false;T=vec3(1,0,0);B=vec3(0,0,1);N0=vec3(0,1,0);f0=.062;}
 else{
  // appareil : assises et joints propres a chaque organe
  vec2 c=vec2(9.);vec2 id=vec2(0.);vec2 jd=vec2(1.);float jw=.0016;
  if(m==0||m==9){float ch=m==0?.355:.31;float row=floor(vP.y/ch);float bl=.62+.30*h11(row*3.7+seed*91.);float x=st.x/bl+h11(row*1.7+seed*13.)*3.;id=vec2(floor(x),row);jd=vec2(min(fract(x),1.-fract(x))*bl,min(fract(vP.y/ch),1.-fract(vP.y/ch))*ch);}
  else if(m==1){float y=vP.y/1.32+seed*3.;id=vec2(0,floor(y));jd.y=min(fract(y),1.-fract(y))*1.32;}
  else if(m==2||m==8){float L=m==2?.46:.74;float y=st.y/L+seed;id=vec2(0,floor(y));jd.y=min(fract(y),1.-fract(y))*L;}
  else if(m==3){float L=.27;float y=st.y/L;float row=floor(y);float x=st.x/.62+h11(row)*2.;id=vec2(floor(x),row);jd=vec2(min(fract(x),1.-fract(x))*.62,min(fract(y),1.-fract(y))*L);jw=.0022;}
  else if(m==10){float x=st.y/1.15+.3;id.x=floor(x);jd.x=min(fract(x),1.-fract(x))*1.15;}
  float hid=h12(id*1.37+seed*57.);vec3 hv=h31(hid*911.+3.);vec2 q=st*sc+hv.xy*7.;if(hv.z>.5){q=q.yx;gx=gx.yx;gy=gy.yx;}suv=q;
  vec4 a=textureGrad(tSA,q,gx,gy),b=textureGrad(tSN,q,gx,gy);alb=a.rgb*a.rgb;ao=a.a;n=vec3(b.xy*2.-1.,0.);if(hv.z>.5)n.xy=n.yx;h=(b.z-.55)*6.;rough=.62+.3*b.a;
  // teinte de carriere bloc par bloc, patine a grande echelle, noir de cierge en pied et sous les moulures
  float mac=fbm(st*vec2(1.3,.9)+seed*31.),mac2=fbm(vP.xz*.7+vP.y*.43+9.);alb*=mix(vec3(.90,.88,.84),vec3(1.10,1.09,1.07),hid)*(.80+.40*mac);alb=mix(alb,alb*vec3(1.05,.93,.76),smoothstep(.45,.75,mac2)*.55);
  float soot=smoothstep(1.1,.0,vP.y)*.30+smoothstep(.55,.85,fbm(vec2(st.x*5.+seed*9.,vP.y*.55)))*.30*step(.5,abs(N0.y)<.5?1.:0.);alb*=1.-soot*vec3(.75,.85,1.);
  // joints : epaufrures irregulieres, mortier de chaux creuse
  if(m!=5&&m!=6&&m!=7){float wob=(b.z-.55)*.010+(vn(st*160.)-.5)*.0011;vec2 e=jd+wob;float w=max(jw,px*.5);float jx=1.-smoothstep(w*.7,w*1.5,e.x),jy=1.-smoothstep(w*.7,w*1.5,e.y);float j=max(jx,jy)*min(1.,jw/w*1.3);
   vec2 sg=vec2(fract(st.x*1e-9),0.);float sy=(m==0||m==9)?sign(fract(vP.y/(m==0?.355:.31))-.5):sign(fract(m==1?vP.y/1.32+seed*3.:m==3?st.y/.27:st.y/(m==2?.46:.74)+seed)-.5);float ar=exp(-max(e.y-jw,0.)/.0035)*step(e.y,.03);n.y-=sy*ar*.42*(1.-j)*smoothstep(.006,.0,px*.5);
   alb=mix(alb,vec3(.50,.455,.375)*(.62+.5*vn(st*90.)),j*.80);ao*=1.-.42*j;rough=mix(rough,.95,j);alb*=1.-.22*exp(-min(e.x,e.y)/.010)*(1.-j);}
  float wearN=fbm(st*6.+seed*77.)+.55*(b.z-.55)+.28*(fbm(st*37.)-.5);
  if(m==3){ // voute d'azur etoilee d'or
   vec2 g=st/vec2(.40,.40);float r=mod(floor(g.y),2.);g.x+=.5*r;vec2 u=(fract(g)-.5)*.40;float an=atan(u.x,u.y),rr=length(u);float s=rr*(1.+.38*cos(an*6.));float w=max(px,.0008);float star=1.-smoothstep(.036-w,.036+w,s);float k=smoothstep(.72,.60,wearN);vec3 az=mix(vec3(.028,.070,.235),vec3(.060,.125,.310),mac);alb=mix(alb*.75,az*(.7+.5*a.g),k*.94);star*=smoothstep(.74,.62,wearN);alb=mix(alb,vec3(1.,.76,.33),star);metal=star*.9;rough=mix(rough,.36,star);}
  if(m==2){ // nervures peintes : tore dore, gorges rouge et azur
   float d=abs(pr-.5);float k=smoothstep(.68,.54,wearN);vec3 pc=d<.10?vec3(1.,.74,.32):d<.30?vec3(.36,.035,.030):vec3(.035,.085,.26);float g=d<.10?1.:0.;float ch=fract(st.y/.24);if(d>=.10&&d<.30&&abs(ch-.5)<.07){pc=vec3(1.,.74,.32);g=1.;}alb=mix(alb,pc*(.75+.4*a.g),k*.92);metal=g*k*.92;rough=mix(rough,mix(.7,.33,g),k);}
  if(m==5){ // feuille d'or sur bol rouge, usee sur les saillies
   float k=smoothstep(.66,.44,wearN);float bo=smoothstep(.80,.62,wearN);alb=mix(alb,vec3(.34,.11,.045),bo*.70);alb=mix(alb,vec3(1.,.76,.33)*(.86+.2*mac),k);metal=k;rough=mix(.78,.36+.26*fbm(st*60.),k);n.xy*=mix(1.,.72,k);ao=mix(ao,1.,k*.5);}
  if(m==6){alb=vec3(.045,.040,.036)*(.6+.8*mac);rough=.55;metal=.4;}
  if(m==8){float k=smoothstep(.36,.30,wearN)*.55;alb=mix(alb,pr<.5?vec3(.34,.055,.040):vec3(.045,.095,.24),k*.45);}
  if(m==7){o=vec4(0,0,0,1);return;}
 }
 n.xy*=1.5;n.z=sqrt(max(.05,1.-dot(n.xy,n.xy)));vec3 N=normalize(T*n.x+B*n.y+N0*n.z);if(dot(N,V)<.02)N=normalize(N+V*(.04-dot(N,V)));
 // --- lumiere indirecte path-tracee : flux vectoriel par canal, reagit au relief
 vec3 Nl=N;vec3 S,K;S.r=dot(Nl,texture(tLM,vec3(vL,0)).xyz);S.g=dot(Nl,texture(tLM,vec3(vL,1)).xyz);S.b=dot(Nl,texture(tLM,vec3(vL,2)).xyz);K.r=dot(Nl,texture(tLM,vec3(vL,3)).xyz);K.g=dot(Nl,texture(tLM,vec3(vL,4)).xyz);K.b=dot(Nl,texture(tLM,vec3(vL,5)).xyz);
 vec3 E=max(vec3(0),S)*uSunC+max(vec3(0),K)*uSkyC;{float l=dot(E,vec3(.30,.50,.20));E=max(vec3(0),mix(vec3(l),E,.60))*vec3(1.22,1.56,1.64);}float aoI=mix(1.,ao,.85);E*=aoI;
 vec3 R=reflect(-V,N);vec3 Er;{vec3 s,k;s.r=dot(R,texture(tLM,vec3(vL,0)).xyz);s.g=dot(R,texture(tLM,vec3(vL,1)).xyz);s.b=dot(R,texture(tLM,vec3(vL,2)).xyz);k.r=dot(R,texture(tLM,vec3(vL,3)).xyz);k.g=dot(R,texture(tLM,vec3(vL,4)).xyz);k.b=dot(R,texture(tLM,vec3(vL,5)).xyz);Er=max(vec3(0),mix(E,(s*uSunC+k*uSkyC)*1.6,.5))*aoI;}
 // --- soleil direct a travers les vitraux
 vec3 sun=vec3(0);float nl=dot(N,uSunD),ng=dot(N0,uSunD);if(ng>.0&&nl>0.){sun=sunAt(vP+N0*.006,.016+.02*(1.-ng),rnd2(gl_FragCoord.xy,1.),1.)*uSunC;
  if(max(sun.r,max(sun.g,sun.b))>1e-4&&px<.0022&&(isStone||m==4)){ // ombre portee du micro-relief
   vec3 L=vec3(dot(uSunD,T),dot(uSunD,B),ng);vec2 dv=L.xy/max(L.z,.12);float sh=0.;float r=h12(gl_FragCoord.xy+uRnd.xy*97.);float h0=(m==4)?(texture(tFN,suv).z-.6)*6.:h;for(int i=0;i<7;i++){float t=(float(i)+r)/7.;t=t*t*4.5;vec2 mm=dv*t*.001;vec2 q;float hh;if(m==4)hh=(textureGrad(tFN,suv+mm/2.4,gx,gy).z-.6)*6.;else{vec2 w=mm*sc;float hid=h12(vec2(0));q=suv+(gx.x==dx.x*sc?w:w.yx);hh=(textureGrad(tSN,q,gx,gy).z-.55)*6.;}sh=max(sh,smoothstep(.02,.16,hh-h0-t));}sun*=1.-.88*sh;}}
 vec3 H=normalize(uSunD+V);float nh=max(0.,dot(N,H)),nv=max(.02,dot(N,V)),vh=max(0.,dot(V,H));float al=max(.03,rough*rough);vec3 F0=mix(vec3(f0),alb,metal);vec3 F=F0+(1.-F0)*pow(1.-vh,5.);float kk=al*.5;float G=1./(4.*mix(max(nl,.01),1.,kk)*mix(nv,1.,kk));
 vec3 Lo=alb*(1.-metal)/PI*(E+sun*max(nl,0.))+sun*max(nl,0.)*F*D(al,nh)*G;
 vec3 Fa=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.);
 if(m==4&&uMirror<.5){vec2 r=rnd2(gl_FragCoord.xy,3.);float a2=al*al;float ct=sqrt((1.-r.x)/(1.+(a2-1.)*r.x)),sn=sqrt(1.-ct*ct),ph=6.2831853*r.y;vec3 hn=normalize(vec3(n.x*.55+sn*cos(ph),1.,n.y*.55+sn*sin(ph)));vec3 rd=reflect(-V,hn);vec3 r0=reflect(-V,vec3(0,1,0));
   // la geometrie refletee est lointaine : decalage angulaire -> decalage ecran
   vec4 sp;vec2 su=gl_FragCoord.xy/uRes;vec3 dl=rd-r0;vec3 rt=normalize(cross(V,vec3(0,1,0)));float asp=uRes.x/uRes.y;float zf=1.35;su+=vec2(-dot(dl,rt)/asp,dl.y)*zf*.5*vec2(1.,1.);su=clamp(su,vec2(.002),vec2(.998));vec3 rf=texture(tRefl,su).rgb;rf=min(rf,vec3(6.));Lo+=rf*(f0+(1.-f0)*pow(1.-max(.0,dot(V,hn)),5.))*ao*(rd.y>0.?1.:.3);}
 else{vec3 env=textureLod(tEnv,vec3(R.x,R.y,R.z),rough*6.).rgb;vec3 am=max(uAmb,vec3(1e-3));vec3 occ=clamp((E/PI)/am,0.,2.2);Lo+=Fa*mix(Er/PI,env*occ,metal>.3?.72:.15)*mix(1.,ao,.7);}
 if(uDbg>.5){Lo=uDbg<1.5?E*.3:uDbg<2.5?alb:N*.5+.5;}
 o=vec4(min(Lo,vec3(60.)),1.);
}`;
export const glassV = /* glsl */`in vec3 position;in vec4 guv;uniform mat4 uVP;out vec3 vP;out vec4 vG;invariant gl_Position;void main(){vP=position;vG=guv;gl_Position=uVP*vec4(position,1.);}`;
const glassT = /* glsl */`uniform sampler2DArray tGlass;uniform sampler2D tHead;
vec4 gtex(vec4 g){vec2 q=vec2(g.x,-g.y);if(g.z>7.5)return texture(tHead,vec2(g.x,1.-g.y),-.6);return texture(tGlass,vec3(q,g.z),-.7);}`;
export const glassSunF = `precision highp float;precision highp sampler2DArray;in vec3 vP;in vec4 vG;out vec4 o;uniform mat4 uVP;` + glassT + /* glsl */`void main(){vec4 c=gtex(vG);o=vec4(c.rgb,gl_FragCoord.z);}`;
export const glassF = common + glassT + /* glsl */`
in vec3 vP;in vec4 vG;out vec4 o;uniform vec3 uCam,uAmb;uniform vec3 uWn[15];uniform float uMirror;
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 V=normalize(uCam-vP);vec3 n=uWn[int(vG.w+.5)];float px=length(fwidth(vP));vec3 t=normalize(cross(vec3(0,1,0),n));vec2 q=vec2(dot(vP,t),vP.y);
 vec4 c=gtex(vG);float lead=1.-smoothstep(.235,.285,c.a);
 // verre souffle : ondulation, stries, bulles (visibles de pres)
 float near=smoothstep(.0035,.0008,px);float w1=vn(q*vec2(46.,17.)),w2=vn(q*vec2(210.,60.)+3.);vec2 g=vec2(dFdx(c.a),dFdy(c.a));
 vec3 T=c.rgb*c.rgb*.82;T*=mix(1.,.72+.42*w1+.22*w2,near);
 vec3 d=-V;float up=d.y;float sky=up>.02?mix(1.25,.85,smoothstep(0.,.8,up)):.30+.0*up;sky=mix(.30,sky,smoothstep(-.12,.10,up));
 float sil=smoothstep(.0,1.,vn(vec2(q.x*.32+vG.w*3.,q.y*.12)))*.62+.50;sil*=mix(.62,1.12,smoothstep(3.8,10.5,vP.y));sil*=.74+.52*vn(q*vec2(1.7,1.1)+vG.w*9.);
 float lit=0.;float ns=-dot(n,uSunD);if(ns>0.){vec3 p=vP-n*.10;vec4 s=uSM*vec4(p,1.);vec3 z=s.xyz*.5+.5;vec2 r=disk(rnd2(gl_FragCoord.xy,5.))*.05/uSB.xy;lit=texture(tSunZ,z.xy+r).r<z.z-.0006?0.:1.;}
 float hot=pow(max(0.,dot(d,uSunD)),7.);
 vec3 L=T*(uSkyC*sky*sil+uSunC*lit*ns*(.115+.20*hot));
 // plomb : baguette bombee eclairee par la nef
 float hgt=1.-c.a*4.;vec3 lc=vec3(.26,.255,.25)*uAmb*(.8+.9*vn(q*300.))*(.55+1.1*clamp((g.y-g.x)*6.,-.4,1.)*near);L=mix(L,lc*.9,lead);
 L+=uAmb*.035*(1.-lead)*(.6+.8*w1);o=vec4(L,1.);}`;
export const quadV = `precision highp float;in vec3 position;out vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
export const volF = common + /* glsl */`in vec2 vU;out vec4 o;uniform sampler2D tDepth;uniform mat4 uIVP;uniform vec3 uCam,uAmb;uniform vec4 uFog;
float n3(vec3 p){return .5+.25*(sin(p.x*1.7+sin(p.z*1.1+p.y*.6))+sin(p.y*1.3+p.z*.9+sin(p.x*.8)));}
void main(){float z=texture(tDepth,vU).r;vec4 a=uIVP*vec4(vU*2.-1.,z*2.-1.,1.);vec3 P=a.xyz/a.w;vec3 d=P-uCam;float L=min(length(d),34.);d=normalize(d);const int N=18;float r=h12(gl_FragCoord.xy+uFr*vec2(17.,5.)+floor(uRnd.zw*1000.));r=fract(r+uRnd.x);vec3 s=vec3(0);float c=dot(d,uSunD);float g=.62;float ph=.32+.68*(1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*.55;
 for(int i=0;i<N;i++){float t=L*(float(i)+r)/float(N);vec3 p=uCam+d*t;float den=uFog.x*(.55+.9*n3(p*vec3(.55,.9,.55)+vec3(uTime*.05,-uTime*.03,uTime*.02))*n3(p*1.7+uTime*.04));vec3 sc=sunCheap(p);s+=(sc*sc*3.2*uSunC*ph*uFog.y+uAmb*uFog.z)*den*exp(-uFog.x*t);}
 o=vec4(s*L/float(N),exp(-uFog.x*L));}`;
export const dustV = common + /* glsl */`in vec3 position;uniform mat4 uVP;uniform vec3 uCam,uBoxO,uBoxS;uniform float uH;uniform vec2 uLens;out vec3 vC;void main(){vec3 s=h31(position.x*17.3+1.);vec3 p=uBoxO+(fract(position+vec3(.010,-.006,.008)*uTime*(.4+s)+.015*sin(uTime*.5*(s.yzx+.3)+s*6.28))-.5)*uBoxS;vec4 c=uVP*vec4(p,1.);gl_Position=c;float sz=(.0011+.0022*s.x*s.x*s.x)*uH/c.w;float k=max(sz,1.4)+min(26.,1.5*uLens.x*uH*abs(1./max(.3,c.w)-1./uLens.y));gl_PointSize=k;vC=sunCheap(p)*uSunC*(.35+s.y)*(sz*sz)/(k*k)*smoothstep(.8,1.8,c.w)*.30;}`;
export const dustF = `precision highp float;in vec3 vC;out vec4 o;void main(){float r=length(gl_PointCoord*2.-1.);o=vec4(vC*smoothstep(1.,.3,r),0.);}`;
export const copyF = `precision highp float;in vec2 vU;out vec4 o;uniform sampler2D tA,tB;uniform float uK;void main(){vec4 v=texture(tB,vU);o=vec4((texture(tA,vU).rgb*v.a+v.rgb)*uK,uK);}`;
export const downF = `precision highp float;in vec2 vU;out vec4 o;uniform sampler2D tA;uniform vec2 uPx;uniform float uFirst;void main(){vec3 s=vec3(0);float W=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 q=vec2(x,y);float w=exp(-dot(q,q)*.45);vec3 c=texture(tA,vU+q*uPx).rgb;if(uFirst>.5)c=min(c,vec3(12.));s+=c*w;W+=w;}o=vec4(s/W,1.);}`;
export const upF = `precision highp float;in vec2 vU;out vec4 o;uniform sampler2D tA,tB;uniform vec2 uPx;uniform float uK;void main(){vec3 s=vec3(0);float W=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float w=(2.-abs(float(x)))*(2.-abs(float(y)));s+=texture(tB,vU+vec2(x,y)*uPx).rgb*w;W+=w;}o=vec4(mix(texture(tA,vU).rgb,s/W,uK),1.);}`;
export const finalF = /* glsl */`precision highp float;in vec2 vU;out vec4 o;uniform sampler2D tA,tB;uniform float uExp,uFlip,uFade,uSeed;uniform vec2 uRes;
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 agxC(vec3 x){vec3 a=x*x,b=a*a;return 15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232;}
vec3 agx(vec3 c){const mat3 M=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);const mat3 I=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
 c=M*max(c,vec3(1e-9));c=clamp((log2(c)+12.47393)/16.5,0.,1.);c=agxC(c);float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,0.),vec3(1.27,1.26,1.23));l=dot(c,vec3(.2126,.7152,.0722));c=l+(c-l)*1.36;return pow(max(I*c,vec3(0)),vec3(2.2));}
void main(){vec2 u=vU;if(uFlip>.5)u.y=1.-u.y;vec2 q=u-.5;float r2=dot(q*vec2(1.,.7),q);vec2 ca=q*r2*.0022;vec4 w=texture(tA,u);vec3 c=vec3(texture(tA,u+ca).r,w.g,texture(tA,u-ca).b)/w.a;vec3 b=texture(tB,u).rgb/w.a;c=mix(c,b,.085)+max(b-c,vec3(0))*.05;c*=uExp*(1.-.62*r2)*uFade;c=agx(c);c=mix(c*12.92,1.055*pow(max(c,vec3(1e-6)),vec3(1./2.4))-.055,step(.0031308,c));
 float g=h12(gl_FragCoord.xy+uSeed*37.7)+h12(gl_FragCoord.xy*1.3+uSeed*11.1+9.)-1.;float l=dot(c,vec3(.3,.6,.1));c+=g*(.012*(1.-l)*smoothstep(0.,.12,l)+.002);o=vec4(clamp(c,0.,1.),1.);}`;
