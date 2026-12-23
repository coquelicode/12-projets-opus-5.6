import { GLSL_SKY, GLSL_LIGHT } from '../core.js';
const SKIN = `attribute vec3 tang; attribute vec4 aA,aB,si,sw; uniform sampler2D tBones; uniform float uResp,uNos,uSwell; uniform vec3 uNosP;
vec4 r0,r1,r2; void bones(){ r0=r1=r2=vec4(0.); for(int i=0;i<4;i++){ float w=sw[i]; if(w<.002) continue; int b=int(si[i]+.5)*3; r0+=w*texelFetch(tBones,ivec2(b,0),0); r1+=w*texelFetch(tBones,ivec2(b+1,0),0); r2+=w*texelFetch(tBones,ivec2(b+2,0),0); } }
vec3 deform(vec3 p,vec3 n){ float c=exp(-(p.z+2.)*(p.z+2.)*.16)*smoothstep(3.,2.2,abs(p.x)); vec2 q=(p.z+6.2)*vec2(.4,.4); float th=exp(-q.x*q.x)*smoothstep(.4,-.4,p.y);
  p+=n*(uResp*.085*c*smoothstep(1.2,-.5,p.y)+uSwell*.09*th); vec3 d=vec3(abs(p.x),p.yz)-uNosP; p+=n*uNos*.028*exp(-dot(d,d)*70.); return p; }`;
export const SHADOW_VS = `${SKIN} void main(){ bones(); vec4 p=vec4(deform(position,normal),1.); gl_Position=projectionMatrix*modelViewMatrix*vec4(dot(r0,p),dot(r1,p),dot(r2,p),1.); }`;
export const SHADOW_FS = `void main(){ gl_FragColor=vec4(1.); }`;
export const BODY_VS = `${SKIN} varying vec3 vW,vN,vT,vR; varying vec2 vUv; varying vec4 vA,vB; varying float vPl;
void main(){ bones(); vPl=abs(normal.x)-abs(normal.y); vec3 q=deform(position,normal); vec4 p=vec4(q,1.); vec4 w=modelMatrix*vec4(dot(r0,p),dot(r1,p),dot(r2,p),1.); vW=w.xyz; mat3 m=mat3(modelMatrix);
  vN=m*vec3(dot(r0.xyz,normal),dot(r1.xyz,normal),dot(r2.xyz,normal)); vT=m*vec3(dot(r0.xyz,tang),dot(r1.xyz,tang),dot(r2.xyz,tang)); vR=position; vUv=uv; vA=aA; vB=aB; gl_Position=projectionMatrix*viewMatrix*w; }`;
const COMMON = `uniform vec3 uCamPos; uniform sampler2D tNoise; uniform float uTime,uFrost,uGlow,uGlowF;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 env(vec3 r){ float g=smoothstep(-.12,.1,r.y); return mix(uAmbGnd*1.3,skyColor(normalize(vec3(r.x,abs(r.y)+.02,r.z))),g); }`;
export const BODY_FS = `${GLSL_SKY}${GLSL_LIGHT}${COMMON}
varying vec3 vW,vN,vT,vR; varying vec2 vUv; varying vec4 vA,vB; varying float vPl;
// écailles imbriquées : la rangée de devant recouvre la suivante. sort (pente x, pente y, bord, creux), id
vec4 scales(vec2 uv,out float id){ float sh=1.; for(int i=2;i>=0;i--){ float row=floor(uv.y)-float(i); float cx=uv.x+mod(row,2.)*.5,col=floor(cx),x=cx-col-.5,y=uv.y-row; float k=max((y-.75)/1.32,0.); float w=k<1.?.60*sqrt(1.-k*k):0.; float e=w-abs(x); if(y>2.07) e=-1.;
    if(e>0.||i==0){ id=h1(vec2(col,row)); float ed=min(e,(2.07-y)*.6); return vec4(1.5*x+sign(x)*.42*exp(-abs(x)*13.)*smoothstep(2.,1.,y),-.34+.9*max(y-1.1,0.),1.-smoothstep(.015,.13,ed),sh*mix(.55,1.,smoothstep(.0,.5,y))); }
    sh=min(sh,mix(.22,1.,smoothstep(0.,.24,-e))); } id=.5; return vec4(0.,0.,0.,1.); }
void main(){ vec3 V=uCamPos-vW; float dist=length(V); V/=dist; vec3 N=normalize(vN),T=normalize(vT-N*dot(vT,N)),S=cross(N,T); vec3 px=dFdx(vW),py=dFdy(vW); vec2 ux=dFdx(vUv),uy=dFdy(vUv);
  if(ux.x*dot(px,S)+uy.x*dot(py,S)<0.) S=-S; vec3 G=N; float pat=vB.x,horn=vB.y,flesh=vB.z,wear=vB.w,ao=vA.z,tone=vA.x; float fw=max(length(vec2(ux.x,uy.x)),length(vec2(ux.y,uy.y))); float fade=smoothstep(.85,.22,fw)*pat;
  float gap=0.,edge=wear,id=.5; vec2 sl=vec2(0.);
  if(pat>.01){ vec4 s=scales(vUv,id); vec4 v=s; // plaques ventrales
    if(vA.y>.01){ float row=vUv.y*.62,fy=fract(row); vec4 p=vec4(0.,-.30+1.5*max(fy-.72,0.),smoothstep(.80,.96,fy),mix(.25,1.,smoothstep(0.,.22,fy))); s=mix(s,p,step(.5,vA.y)); id=mix(id,h1(vec2(floor(row),3.)),step(.5,vA.y)); }
    sl=s.xy*fade; edge=max(edge,s.z*fade*.8); gap=(1.-s.w)*fade; ao*=mix(1.,s.w,fade); tone+=(id-.5)*.20*fade; }
  // grain : bruit sur la pose de repos, plan dominant
  vec2 qa=vR.zy,qb=vR.zx+.37; float wp=smoothstep(-.3,.3,vPl); vec2 q=vPl>0.?qa:qb; vec4 n1=mix(texture2D(tNoise,qb*.23),texture2D(tNoise,qa*.23),wp),n2=mix(texture2D(tNoise,qb*1.35),texture2D(tNoise,qa*1.35),wp); float near=smoothstep(16.,3.,dist);
  if(near>.01){ vec2 e=vec2(.0032,0.); vec2 b=q*vec2(1.9,1.9); float a0=texture2D(tNoise,b).a+texture2D(tNoise,b*4.7).a*.45+.35*texture2D(tNoise,b*2.3).g,a1=texture2D(tNoise,b+e.xy).a+texture2D(tNoise,(b+e.xy)*4.7).a*.45+.35*texture2D(tNoise,(b+e.xy)*2.3).g,a2=texture2D(tNoise,b+e.yx).a+texture2D(tNoise,(b+e.yx)*4.7).a*.45+.35*texture2D(tNoise,(b+e.yx)*2.3).g; sl+=vec2(a1-a0,a2-a0)*vec2(.72)*near*(1.-flesh*.5)*(1.-horn*.7); }
  if(pat<.01&&horn<.01&&flesh<.01){ float rr=length(vUv*vec2(1.,.82)+vec2(0.,.12)); float w=fwidth(rr)*46.; float am=smoothstep(2.6,.6,w)*smoothstep(.12,.4,rr); float gr=sin(rr*46.+n2.r*5.+n1.g*3.); sl+=vUv/max(rr,.1)*gr*.13*am; gap+=0.; ao*=1.-.22*am*smoothstep(.2,-1.,gr); tone-=.05*am*gr; }
  if(horn>.01&&vUv.y<1.01){ float ph=vUv.y*62.+n2.r*2.2+n1.a*1.5,s1=sin(ph),r=abs(s1),am=horn*(1.-vUv.y)*smoothstep(26.,8.,dist)*step(tone,.7); sl.y+=cos(ph)*sign(s1)*(1.-r)*1.1*am; ao*=1.-.55*am*smoothstep(.35,0.,r); float fb=texture2D(tNoise,vec2(vUv.x*2.,vUv.y*.22)).a+texture2D(tNoise,vec2(vUv.x*6.,vUv.y*.5)).a*.5; float fb2=texture2D(tNoise,vec2(vUv.x*2.+.012,vUv.y*.22)).a+texture2D(tNoise,vec2(vUv.x*6.+.036,vUv.y*.5)).a*.5; sl.x+=(fb2-fb)*3.2*horn*near; }
  N=normalize(N-S*sl.x*.62-T*sl.y*.62*-1.);
  tone+=(n1.r-.5)*.34; float soot=smoothstep(.52,.78,n1.a*.6+n2.r*.4);
  vec3 alb=mix(vec3(.050,.020,.019),vec3(.30,.066,.030),smoothstep(-.02,.34,tone)); alb=mix(alb,vec3(.56,.185,.065),smoothstep(.30,.58,tone)); alb=mix(alb,vec3(.70,.40,.21),smoothstep(.55,.98,tone)); alb=mix(alb,alb*vec3(.45,.43,.47),soot*.75*(1.-horn));
  float scar=smoothstep(.735,.765,texture2D(tNoise,vec2(q.x*.09+q.y*.31,q.y*.05-q.x*.02)).a)*smoothstep(.55,.7,n1.r); alb=mix(alb,vec3(.42,.24,.18),scar*.45*(1.-horn));
  float ed=edge*(.35+.95*n2.r)*(1.-soot*.45); vec3 cop=mix(vec3(.80,.27,.055),vec3(1.,.47,.20),near); alb*=mix(vec3(.78,.60,.44),vec3(1.),max(near,horn)); alb=mix(alb,cop,clamp(ed,0.,1.)*mix(.42,.62,near)*(1.-horn)); float me=mix(.42,.95,clamp(ed,0.,1.)),ro=mix(.47,.30,clamp(ed,0.,1.))+.22*(n2.a-.5)+soot*.18;
  if(horn>.01){ vec3 hc=tone>.7?vec3(.86,.70,.47):mix(vec3(.060,.034,.028),vec3(.60,.36,.19),smoothstep(.30,1.,vUv.y+n2.r*.25-.1)); hc*=.72+.5*n2.a; alb=mix(alb,hc,horn); me=mix(me,.12,horn); ro=mix(ro,.36+.25*(1.-vUv.y),horn); }
  if(flesh>.01){ alb=mix(alb,vec3(.30,.055,.045)*(.6+.8*n2.r),flesh); me*=1.-flesh; ro=mix(ro,.24,flesh); }
  float fr=smoothstep(1.0-uFrost*.78,1.22-uFrost*.42,n2.r*.45+n1.g*.45+.22*(N.y*.5+.5)+edge*.12)*step(.01,uFrost); alb=mix(alb,vec3(.40,.58,.74)*(.45+.35*n2.b+.6*n2.a),fr*.84); me*=1.-fr*.8; ro=mix(ro,.28+.3*n2.a,fr);
  ro=clamp(ro+(1.-smoothstep(.85,.22,fw))*pat*.08,.2,.95); vec3 c=shade(vW,N,V,alb,ro,me,ao,1.,1.);
  vec3 R=reflect(-V,N); float nv=max(dot(N,V),0.); vec3 F0=mix(vec3(.04),alb,me),F=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.); c+=env(R)*F*ao*mix(1.5,2.1,near); // reflet du ciel
  c+=(uMoonCol*.30+uSunCol*.12+uSkyHor*.5)*(alb+.03)*pow(1.-nv,2.5)*ao*mix(.75,1.6,near); // duvet de contre-jour
  // braises entre les écailles
  float front=smoothstep(uGlowF-1.6,uGlowF+.8,vR.z); float pul=.62+.38*sin(uTime*7.+vR.z*2.6+n1.r*6.); float g=vA.w*uGlow*front*(.55+.9*n1.r)*pul; vec3 em=mix(vec3(2.6,.32,.03),vec3(5.,1.5,.28),clamp(g,0.,1.)); c+=em*g*(gap*2.6+.10+vA.y*.10+flesh*1.6)*(1.-horn);
  gl_FragColor=vec4(c,1.); }`;
export const WING_VS = `attribute vec4 ax; attribute float al; varying float vL; varying vec3 vW,vN; varying vec2 vUv; varying vec4 vX; void main(){ vL=al; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; vUv=uv; vX=ax; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const WING_FS = `${GLSL_SKY}${GLSL_LIGHT}${COMMON} uniform sampler2D tVein; varying float vL; varying vec3 vW,vN; varying vec2 vUv; varying vec4 vX;
float hgt(vec2 u){ vec4 t=texture2D(tVein,u); return t.r*.9+t.g*1.3+texture2D(tNoise,u*vec2(9.,5.)).r*.35+texture2D(tNoise,u*vec2(46.,27.)).g*.10; }
void main(){ vec2 m=vUv*vec2(20.,12.93); vec4 nl=texture2D(tNoise,m*.09),nf=texture2D(tNoise,m*.55); vec4 t=texture2D(tVein,vUv);
  float ed=vX.y; vec4 e1=texture2D(tNoise,vec2(vL*.043,.37)),e2=texture2D(tNoise,vec2(vL*.31,.61)); float tear=pow(e1.a,7.)*1.5*(.4+e2.r)+max(e2.r-.38,0.)*.55+(e2.a-.35)*.10+(nf.a-.5)*.05; if(ed<tear) discard; if(t.b>.62) discard; float rim=smoothstep(.16,.02,ed-tear)+smoothstep(.25,.6,t.b);
  vec3 V=uCamPos-vW; float dist=length(V); V/=dist; vec3 N=normalize(vN); vec3 px=dFdx(vW),py=dFdy(vW); vec2 ux=dFdx(vUv),uy=dFdy(vUv);
  float e=max(max(length(ux),length(uy))*.8,.0004); float h0=hgt(vUv),hx=hgt(vUv+vec2(e,0.))-h0,hy=hgt(vUv+vec2(0.,e))-h0; vec3 r1=cross(py,N),r2=cross(N,px); float det=dot(px,r1); vec3 gu=(r1*ux.x+r2*uy.x)/(det+sign(det)*1e-9),gv=(r1*ux.y+r2*uy.y)/(det+sign(det)*1e-9);
  if(dot(N,V)<0.) N=-N; vec3 B=N-(gu*hx+gv*hy)/e*.080; N=normalize(mix(N,B,.85)); if(dot(N,V)<.02) N=normalize(N+V*(.04-dot(N,V)));
  float vein=t.r,thick=clamp(.10+1.05*smoothstep(1.15,0.,vX.z)+.55*smoothstep(.42,0.,vX.x)+vX.w*.18+vein*1.35+rim*.9+(nl.r-.5)*.7+t.g*.7,0.,2.2);
  vec3 alb=mix(vec3(.30,.066,.014),vec3(.052,.011,.009),smoothstep(.05,1.0,thick)); alb*=.55+.9*nl.r; alb*=.82+.45*nf.r; alb*=1.-.62*smoothstep(.10,.45,vein); alb*=1.-.35*smoothstep(.05,.35,t.g);  alb+=vec3(.16,.06,.03)*smoothstep(.2,.45,t.b);
  float fr=smoothstep(1.02-uFrost*.9,1.15-uFrost*.6,nf.r*.6+nl.g*.35+vein*.3); alb=mix(alb,vec3(.45,.62,.76),fr*.75); float ro=.60+.25*(nf.a-.5)-.1*vein;
  float ds=mix(.35,1.,dragonShadow(vW)); vec3 c=mix(uAmbGnd,uAmbSky,N.y*.5+.5)*alb*1.4+(uMoonCol*max(dot(N,uMoonDir),0.)*vec3(1.25,.8,.6)+uSunCol*max(dot(N,uSunDir),0.))*alb*ds+vec3(.6,.7,1.)*uFlash*(.5+.5*dot(N,uFlashDir))*alb*.5; c+=fireLights(vW,N,V,alb,max(ro,.75),0.);
  vec3 Hm=normalize(V+uMoonDir),Hs=normalize(V+uSunDir); float cr=.35+vein; c+=(uMoonCol*pow(max(dot(N,Hm),0.),38.)*step(0.,dot(N,uMoonDir))+uSunCol*.6*pow(max(dot(N,Hs),0.),30.)*step(0.,dot(N,uSunDir)))*vec3(.62,.34,.20)*.16*cr*ds; vec3 R=reflect(-V,N); float nv=max(dot(N,V),0.); c+=env(R)*vec3(1.,.7,.55)*(.010+.07*pow(1.-nv,5.));
  // lumière qui traverse : rouge-orangé profond, veines sombres
  vec3 tr=exp(-thick*vec3(1.25,2.3,3.6))*vec3(1.,.43,.085)*(1.-fr*.6); vec3 bk=vec3(0.);
  bk+=uMoonCol*vec3(1.75,1.15,.8)*(max(dot(-N,uMoonDir),0.)*.85+.9*pow(max(dot(-V,uMoonDir),0.),5.)); bk+=uSunCol*vec3(1.3,.9,.6)*(max(dot(-N,uSunDir),0.)*.8+1.4*pow(max(dot(-V,uSunDir),0.),6.));
  bk+=skyColor(normalize(vec3(-V.x,abs(V.y)*.6+.02,-V.z)))*vec3(3.4,1.9,1.); for(int i=0;i<NFIRE;i++){ float RR=uFirePos[i].w; vec3 l=uFirePos[i].xyz-vW; float d2=dot(l,l); if(d2>RR*RR) continue; float d=sqrt(d2),x=d/RR,at=(1.-x*x); at*=at; at/=1.+x*x*22.; bk+=uFireCol[i]*at*(max(dot(-N,l/d),0.)*.8+.1); }
  c+=bk*tr*1.15; c+=vec3(1.2,.16,.02)*uGlow*.05*vX.w*vX.w; gl_FragColor=vec4(c,1.); }`;
export const EYE_VS = `attribute float side; uniform mat4 uHeadM; uniform vec3 uC,uA,uE1,uE2; uniform vec3 uCamPos; uniform float uR; varying vec3 vP,vW,vCam,wA,w1,w2; varying float vS;
void main(){ vec3 m=vec3(side,1.,1.); mat3 h=mat3(uHeadM); wA=h*(uA*m); w1=h*(uE1*m); w2=h*(uE2*m); vec3 p=position; p.z+=.035*exp(-dot(p.xy,p.xy)*3.)*step(0.,p.z); vec4 c=uHeadM*vec4(uC*m,1.); vec3 w=c.xyz+(w1*p.x+w2*p.y+wA*p.z)*uR; vP=p; vW=w; vec3 d=(uCamPos-c.xyz)/uR; vCam=vec3(dot(d,w1),dot(d,w2),dot(d,wA)); vS=side; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
export const EYE_FS = `${GLSL_SKY}${GLSL_LIGHT}${COMMON} uniform float uPup,uNict,uLidU,uLidL,uEye; uniform vec2 uGaze; varying vec3 vP,vW,vCam,wA,w1,w2; varying float vS;
float fib(vec2 p,float a){ float r=length(p); float w=a/6.28318; vec4 x=texture2D(tNoise,vec2(w*3.,r*.16+.1)),y=texture2D(tNoise,vec2(w*8.+r*.12,r*.30)),z=texture2D(tNoise,vec2(w*19.-r*.2,r*.55+.4)),k=texture2D(tNoise,vec2(w*41.,r*.8)); 
  float h=x.a*.34+y.r*.36+z.a*.30+k.r*.16; h+=.22*smoothstep(.30,.75,texture2D(tNoise,vec2(w*4.+.3,r*.62)).g); return h; }
void main(){ vec3 n=normalize(vP),v=normalize(vCam-vP); vec3 r=refract(-v,n,1./1.34); float tt=(.70-vP.z)/min(r.z,-.05); vec2 q=(vP+r*max(tt,0.)).xy-uGaze; float rad=length(q)/.80,a=atan(q.y,q.x); 
  vec3 L=normalize(vec3(dot(uMoonDir,w1),dot(uMoonDir,w2),dot(uMoonDir,wA))); if(L.z<.25) L=normalize(vec3(L.xy,.25+.0));
  float e=.012; vec2 qn=q/max(length(q),1e-4),qt=vec2(-qn.y,qn.x); float h0=fib(q,a),hr=fib(q+qn*e,a),ha=fib(q+qt*e,atan(q.y+qt.y*e,q.x+qt.x*e)); vec3 iN=normalize(vec3(-(qn*(hr-h0)+qt*(ha-h0))/e*.085,1.)); iN=normalize(iN+vec3(qn*.35*(1.-smoothstep(.35,.6,rad)),0.));
  // pupille : fente verticale au bord finement festonné, qui se dilate
  float yy=q.y/.66; float pw=uPup*pow(max(1.-yy*yy,0.),.75)*.62; float cren=(texture2D(tNoise,vec2(q.y*.35,.3+sign(q.x)*.2)).a-.5+(texture2D(tNoise,vec2(q.y*1.6,.7)).r-.5)*.4)*.013*smoothstep(0.,.06,pw); float pd=abs(q.x)-pw-cren; float pup=smoothstep(-.004,.012,pd+(abs(yy)>1.?1.:0.));
  float col=smoothstep(.02,.20,pd); vec3 gold=vec3(.88,.49,.095),emb=vec3(.86,.215,.028),deep=vec3(.24,.028,.010); vec3 iris=mix(gold,emb,smoothstep(.03,.34,pd+(h0-.5)*.28)); iris=mix(iris,deep,smoothstep(.42,.96,rad+(h0-.5)*.42)); iris*=.35+1.45*smoothstep(.22,.82,h0); iris+=vec3(.55,.34,.08)*pow(smoothstep(.55,.95,h0),2.)*(1.-smoothstep(.5,.9,rad)); iris*=mix(.35,1.,smoothstep(0.,.05,pd));
  float limb=smoothstep(.86,1.02,rad); iris=mix(iris,vec3(.018,.006,.005),limb); 
  float cau=pow(max(dot(normalize(vec3(-L.xy*1.2,1.)),normalize(vec3(q,.55))),0.),6.); float dl=max(dot(iN,L),0.); vec3 c=iris*(uAmbSky*2.2+uMoonCol*(dl*.95+cau*1.25)); c+=iris*uEye; // la braise propre de l'iris
  c+=iris*fireLights(vW,normalize(wA),normalize(uCamPos-vW),vec3(1.),.6,0.)*.35; c*=pup; c*=pup; 
  // ombre et ourlet humide des paupières
  float ph=atan(vP.y,vP.z); float du=uLidU-ph,dl2=ph-uLidL; float sh=smoothstep(-.02,.34,du)*smoothstep(-.05,.16,dl2)*smoothstep(1.02,.62,length(vP.xy)); c*=mix(.10,1.,sh);
  // membrane nictitante : voile laiteux tiré depuis le coin avant
  float nx=vP.x*1.15-.30*vP.y*vP.y; float ne=mix(1.25,-1.3,uNict); float nk=smoothstep(ne-.015,ne+.10,nx); float nv2=smoothstep(.48,.7,texture2D(tNoise,vP.xy*vec2(.42,.9)+.2).a); vec3 nm=mix(vec3(.46,.20,.12),vec3(.36,.05,.03),nv2)*(uAmbSky*2.2+uMoonCol*(.28*max(dot(n,L),0.)+.08)); c=mix(c,c*vec3(.50,.40,.36)+nm*sh,nk*.80); c+=vec3(.5,.4,.35)*uMoonCol*smoothstep(.03,.0,abs(nx-ne))*.35*sh*step(.01,uNict)*step(uNict,.99);
  // cornée : ciel, crêtes, lune et son halo, film lacrymal
  vec3 rn=normalize(n+vec3((texture2D(tNoise,vP.xy*.55+uTime*.004).ra-.5)*.018,0.)); vec3 R=reflect(-v,rn); vec3 Rw=normalize(w1*R.x+w2*R.y+wA*R.z); float F=.026+.974*pow(1.-max(dot(n,v),0.),5.); float az=atan(Rw.x,Rw.z); float ridge=.02+.10*texture2D(tNoise,vec2(az*.13,.21)).r+.025*texture2D(tNoise,vec2(az*.6,.71)).a+.13*exp(-pow((az-2.6)*3.4,2.))+.09*exp(-pow((az+2.2)*4.,2.)); 
  vec3 sky=skyColor(normalize(vec3(Rw.x,max(Rw.y,.01),Rw.z)))*1.5+uSkyHor*exp(-max(Rw.y-ridge,0.)*9.)*1.1; float el=smoothstep(ridge-.006,ridge+.006,Rw.y); vec3 E=mix(uAmbGnd*.35,sky,el); float md=dot(Rw,uMoonDir); E+=uMoonCol*el*(38.*smoothstep(.99955,.9997,md)*0.+30.*smoothstep(.9982,.9988,md)+1.1*pow(max(md,0.),240.)+.28*pow(max(md,0.),24.)); E+=uSunCol*10.*smoothstep(.998,.999,dot(Rw,uSunDir)); 
  c+=E*(F*2.2+.035)*mix(.25,1.,sh); c+=fireLights(vW,normalize(w1*n.x+w2*n.y+wA*n.z),normalize(uCamPos-vW),vec3(.02),.16,0.);
  float tear=exp(-pow((dl2-.035)/.022,2.))+.5*exp(-pow((du-.03)/.016,2.)); c+=tear*(uMoonCol*.30+uSkyHor*.8)*(.35+.65*texture2D(tNoise,vec2(vP.x*.9,.4)).r)*smoothstep(1.,.7,length(vP.xy));
  float fr=uFrost*smoothstep(.45,.95,length(vP.xy)+texture2D(tNoise,vP.xy*.7).r*.4-.2); c=mix(c,vec3(.35,.5,.62)*(uAmbSky*3.+uMoonCol*.4),fr*.7); gl_FragColor=vec4(c,1.); }`;
