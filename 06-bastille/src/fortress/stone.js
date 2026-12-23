// Materials: STONE (ashlar / paving / single blocks / rubble / moat ground), WOOD, IRON. MeshStandardMaterial + analytic height & colour.
import * as THREE from 'three';
import { NOISE_GLSL } from '../lib/noise.js';
// shared by every fortress material
export const shared = { uPatch: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uPatchC: { value: new THREE.Color(0, 0, 0) }, uFire: { value: new THREE.Color(0, 0, 0) }, uBounce: { value: new THREE.Color(0, 0, 0) }, uSlit: { value: Array.from({ length: 7 }, () => new THREE.Vector4()) }, uSlitC: { value: new THREE.Color(0, 0, 0) }, uSlitN: { value: Array.from({ length: 7 }, () => new THREE.Vector3()) } };

const VERT_HEAD = `attribute vec4 aM; varying vec4 vM; varying vec3 vP; varying vec3 vW; varying vec3 vNW;\n`;
const VERT_BODY = `#include <project_vertex>
  vM=aM; vP=position; vec4 fw=vec4(transformed,1.); vec3 fn=objectNormal;
  #ifdef USE_INSTANCING
    fw=instanceMatrix*fw; fn=mat3(instanceMatrix)*fn; vP+=vec3(float(gl_InstanceID)*3.71,float(gl_InstanceID)*1.37,0.); vM.z+=float(gl_InstanceID)*.317;
  #endif
  vW=(modelMatrix*fw).xyz; vNW=normalize(mat3(modelMatrix)*fn);`;

const COMMON = NOISE_GLSL + /* glsl */`
varying vec4 vM; varying vec3 vP; varying vec3 vW; varying vec3 vNW;
uniform vec3 uBounce,uSlitC,uPatchC,uFire; uniform vec4 uPatch[6]; uniform vec4 uSlit[7]; uniform vec3 uSlitN[7];
float sat(float x){return clamp(x,0.,1.);}
float gRough,gCav,gMetal; vec3 gCol; vec2 gD; // gD = screen-space differential of the height, built from ANALYTIC gradients (no 2x2 quad blocks)
vec3 nd2(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f),d=6.*f*(1.-f); float a=n_hash12(i),b=n_hash12(i+vec2(1,0)),c=n_hash12(i+vec2(0,1)),e=n_hash12(i+vec2(1,1)); float k1=b-a,k2=c-a,k4=a-b-c+e; return vec3(a+k1*u.x+k2*u.y+k4*u.x*u.y,d*(vec2(k1,k2)+k4*u.yx)); }
vec4 nd3(vec3 p){ vec3 i=floor(p),w=fract(p),u=w*w*(3.-2.*w),du=6.*w*(1.-w); float a=n_hash13(i),b=n_hash13(i+vec3(1,0,0)),c=n_hash13(i+vec3(0,1,0)),d=n_hash13(i+vec3(1,1,0)),e=n_hash13(i+vec3(0,0,1)),f=n_hash13(i+vec3(1,0,1)),g=n_hash13(i+vec3(0,1,1)),h=n_hash13(i+vec3(1,1,1));
  float k1=b-a,k2=c-a,k3=e-a,k4=a-b-c+d,k5=a-c-e+g,k6=a-b-e+f,k7=-a+b+c-d+e-f-g+h; return vec4(a+k1*u.x+k2*u.y+k3*u.z+k4*u.x*u.y+k5*u.y*u.z+k6*u.z*u.x+k7*u.x*u.y*u.z,du*vec3(k1+k4*u.y+k6*u.z+k7*u.y*u.z,k2+k5*u.z+k4*u.x+k7*u.z*u.x,k3+k6*u.x+k5*u.y+k7*u.x*u.y)); }
vec3 fd2(vec2 p,int o){ float a=.5,f=1.; vec3 s=vec3(0.); const mat2 R=mat2(.8,.6,-.6,.8); mat2 T=mat2(1.); for(int i=0;i<o;i++){ vec3 n=nd2(p); s+=a*vec3(n.x,f*(n.yz*T)); p=R*p*2.03+7.1; T=R*T; f*=2.03; a*=.5; } return s; }
vec4 fd3(vec3 p,int o){ float a=.5,f=1.; vec4 s=vec4(0.); for(int i=0;i<o;i++){ vec4 n=nd3(p); s+=a*vec4(n.x,f*n.yzw); p=p*2.03+vec3(7.1,3.3,5.7); f*=2.03; a*=.5; } return s; }
vec3 fBump(vec3 N,vec3 vp,vec2 dh,float fd){ vec3 sx=dFdx(vp),sy=dFdy(vp); vec3 r1=cross(sy,N),r2=cross(N,sx); float det=dot(sx,r1)*fd; vec3 g=sign(det)*(dh.x*r1+dh.y*r2); float lg=length(g),ad=abs(det)+1e-12; g*=min(1.,1.3*ad/max(lg,1e-12)); return normalize(ad*N-g); }
// irregular coursed blocks. returns edge distance (m), block id hash, row, and centre
struct Blk{ float d; float id; float id2; vec2 c; vec2 f; vec2 g; vec2 sz; };
Blk blocks(vec2 p,float ch,vec2 wr,float warp,float sd){
  float dv=1.+warp*(.187*cos(p.y*1.7)+.2*cos(p.y*4.1+1.)); float v=(p.y+warp*(.11*sin(p.y*1.7)+.049*sin(p.y*4.1+1.)))/ch;
  float r=floor(v),fv=v-r; float w=mix(wr.x,wr.y,n_hash11(r+sd*17.3)); float u=p.x/w+n_hash11(r*7.13+sd)*31.; float i=floor(u),f=u-i;
  #define JB(k) (.42*(n_hash12(vec2((k)+sd*3.1,r))-.5))
  float b0=JB(i),b1=1.+JB(i+1.); if(f<b0){ i-=1.; f+=1.; b1=1.+b0; b0=JB(i); } else if(f>b1){ i+=1.; f-=1.; b0=b1-1.; b1=1.+JB(i+1.); }
  Blk o; o.sz=vec2((b1-b0)*w,ch/dv); float ex=min(f-b0,b1-f)*w,ey=min(fv,1.-fv)*o.sz.y; o.d=min(ex,ey); o.g=ex<ey?vec2(f-b0<b1-f?1.:-1.,0.):vec2(0.,fv<.5?1.:-1.); o.id=n_hash12(vec2(i*1.7+sd,r*3.1+.5)); o.id2=n_hash12(vec2(i*5.3+9.,r*1.3+sd)); o.c=vec2(p.x+((b0+b1)*.5-f)*w,p.y+(.5-fv)*ch/dv); o.f=vec2((f-b0)/(b1-b0),fv); return o; }
`;
const FRAG_COLOR = `#include <color_fragment>\n fSurface(); diffuseColor.rgb=gCol;`;
const LIGHT_AO = /* glsl */`
  { float a=vM.w*gCav; reflectedLight.indirectDiffuse*=a;
    #ifdef PASSAGE
      float zk=smoothstep(-15.,-12.,vW.z)*smoothstep(-2.4,-3.6,vW.z)*step(abs(vW.x),4.7)*step(vW.y,11.2)*step(-.2,vW.y);
      vec3 toF=normalize(vec3(-vW.x*.35,-1.6-.25*vW.y,-1.6)); reflectedLight.indirectDiffuse+=uBounce*zk*gCav*(.25+.75*sat(dot(vNW,toF)))*(1.1-.06*vW.y)*mix(.45,1.,smoothstep(-3.,-12.,vW.z))*diffuseColor.rgb;
    #endif
    #ifdef DECK // glow of the torches gathered under the falling deck
      reflectedLight.indirectDiffuse+=uFire*gCav*(.25+.75*sat(dot(vNW,normalize(vec3(0.,-.55,.85)))))*exp(-max(vW.y,0.)*.10)*diffuseColor.rgb;
    #endif
    #ifdef STAIRWELL // soft sky fill coming in through the slits (area light, limited to its own flight of steps)
      vec3 E=vec3(0.); for(int k=0;k<7;k++){ vec3 l=uSlit[k].xyz-vW; float d2=dot(l,l)+.12; vec3 n=l/sqrt(d2); float dy=l.y-.8; E+=uSlit[k].w*(.12+.88*sat(dot(vNW,n)))*sat(.12-dot(n,uSlitN[k]))*exp(-dy*dy*.30)/d2; } reflectedLight.indirectDiffuse+=E*uSlitC*gCav*diffuseColor.rgb;
      if(length(vW.xz)>3.02){ float h=atan(-vW.z,-vW.x),m=0.; for(int k=0;k<6;k++){ float da=h-uPatch[k].x; da-=6.2831853*floor(da/6.2831853+.5); vec2 q=vec2(da*3.25,vW.y-uPatch[k].y); q.y+=q.x*.55; q/=vec2(.30,.80); float e=smoothstep(1.15,.45,abs(q.x))*smoothstep(1.1,.70,abs(q.y)); float b=abs(fract(q.y*2.+.5)-.5); m+=e*smoothstep(.03,.10,b)*uPatch[k].w; } reflectedLight.directDiffuse+=m*uPatchC*gCav*diffuseColor.rgb; } // sun patches of the slits on the opposite wall
    #endif
  }`;
function patch(mat, surface, defs, uniforms, key) {
  mat.defines = { ...(mat.defines || {}), ...defs };
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, uniforms);
    s.vertexShader = VERT_HEAD + s.vertexShader.replace('#include <project_vertex>', VERT_BODY);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON + surface)
      .replace('#include <color_fragment>', FRAG_COLOR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMetal;')
      .replace('#include <normal_fragment_maps>', 'normal=fBump(normal,-vViewPosition,gD,faceDirection);')
      .replace('#include <aomap_fragment>', LIGHT_AO);
  };
  mat.customProgramCacheKey = () => key + JSON.stringify(defs); return mat;
}

const STONE = /* glsl */`
uniform vec4 uOpen[14]; uniform int uNOpen; uniform float uWarpA,uCourse,uRough,uSeed,uMoist,uSoot,uWarm; uniform vec2 uWid; uniform vec3 uTint; uniform vec4 uLedge;
void fSurface(){
  gMetal=0.; gCav=1.; gD=vec2(0.); float h=0.; vec3 c; 
  vec3 pale=vec3(.405,.350,.268),grey=vec3(.205,.188,.158),ochre=vec3(.30,.215,.128),dark=vec3(.062,.055,.047);
#if defined(BLOCKS)
  vec2 p=vM.xy,px=dFdx(p),py=dFdy(p); float fp=max(length(px),length(py));
  float dN=1.-smoothstep(.004,.022,fp), dM=1.-smoothstep(.012,.07,fp), dB=1.-smoothstep(.12,.5,fp);
  vec2 q=p; if(dM>0.) q+=(vec2(n_v2(p*6.5),n_v2(p*6.5+40.))-.5)*uWarpA*dM+(vec2(n_v2(p*23.),n_v2(p*23.+40.))-.5)*.012*dM;
  Blk b=blocks(q,uCourse,uWid,WARP,uSeed); float jw=.010+.010*b.id2*uRough;
  #ifdef PATCHES
    float pm=n_fbm2(b.c*vec2(.21,.17)+uSeed*3.7,2); bool pt=pm>.485; float fresh=0.; if(pt){ b=blocks(q+vec2(.13,.07),uCourse*.62,uWid*.62,WARP,uSeed+5.); jw=.008; fresh=1.; }
  #else
    const float fresh=0.;
  #endif
  float macro=n_fbm2(p*.23+uSeed*7.,3); vec3 mD=fd2(p*1.9+uSeed,3); float mid=mD.x;
  float e=max(b.d-jw,0.); float wear=(.014+.05*b.id2*b.id2)*(.6+.9*mid)*uRough; float ew=sat(e/wear),edge=ew*ew*(3.-2.*ew), inn=smoothstep(-.35*fp,.35*fp+.004,b.d-jw);
  vec2 bf=b.f-.5,tl=vec2(b.id2-.5,b.id-.5)*.034*uRough; float fine=0.,pits=0.; vec3 fD=vec3(0.),pD=vec3(0.);
  if(dN>0.){ fD=fd2(p*24.+b.id*50.,4); fine=fD.x-.46; pD=nd2(p*46.+b.id*19.); pits=smoothstep(.66,.95,pD.x)*step(.45,b.id2)*smoothstep(.3,.7,mid+.1); }
  float rel=((b.id-.5)*.034+(mid-.44)*.030)*uRough+dot(bf,tl);
  { float A=dB*rel+.016*uRough*dM; vec2 g=edge*(dB*(.35+.65*dM)*(tl/b.sz+mD.yz*1.9*.030*uRough))+dM*(6.*ew*(1.-ew)/wear)*A*b.g*step(1e-5,e);
    g+=dN*uRough*(fD.yz*24.*.0062-step(.2,pits)*pD.yz*46.*.0022)*mix(.6,1.,inn); gD=vec2(dot(g,px),dot(g,py)); }
  float val=sat((b.id-.5)*1.15*dB+.46+(macro-.44)*1.6);
  c=mix(grey,pale,smoothstep(.12,.95,val)); c=mix(c,ochre,(step(.86,b.id2)*.55*dB+.25*smoothstep(.42,.7,macro))*uWarm); c=mix(c,c*vec3(.86,.93,1.03),step(.7,b.id)*step(b.id2,.4)*dB); 
  c=mix(c,mix(c,vec3(.47,.42,.33),.35),fresh);
  c*=1.+(mid-.44)*.85; c*=1.+fine*1.0*dN; c*=1.-.45*step(.90,b.id2*.5+n_hash11(b.id*91.)*.5)*dB; c*=1.-pits*.45*dN; c*=mix(1.,.72+.28*edge,dM);
  vec3 mortar=mix(vec3(.30,.27,.22),vec3(.085,.075,.062),smoothstep(.36,.58,n_v2(p*2.3+3.)))*(.8+.4*mid); float mv=mix(1.,.45,smoothstep(.02,.2,fp)); c=mix(mix(c,mortar,mv),c,inn);
  gCav=mix(1.,mix(.55,1.,sat(edge+.15)),dM);
  #ifdef WALL
    // black crusts and rain streaks
    float s1=n_v2(vec2(p.x*1.15+uSeed,p.y*.06)),s2=n_v2(vec2(p.x*4.7+uSeed*3.,p.y*.17+3.)),s3=dM>0.?n_v2(vec2(p.x*17.,p.y*.5)):.5; float soot=0.;
    float l1=uLedge.x-p.y, l2=uLedge.y-p.y; float len=.6+7.5*s1*s1;
    if(l1>0.) soot+=exp(-l1/len)*(.35+.9*s2); if(l2>0.) soot+=.8*exp(-l2/(len*.5))*(.2+s2)*step(0.,uLedge.y+7.);
    for(int k=0;k<14;k++){ if(k>=uNOpen) break; vec4 o=uOpen[k]; float dx=(p.x-o.x+(s1-.5)*.35)/o.z, dy=o.y-p.y; if(dy>-.05&&abs(dx)<2.2&&dy<o.w*3.) soot+=exp(-dx*dx*1.1)*exp(-dy/(o.w*(.35+s2)))*(.55+.75*s3)*1.1; }
    soot+=smoothstep(.47,.66,macro)*.55*(.5+s2)+smoothstep(.63,.80,s1)*smoothstep(.35,.75,s2)*.55;
    soot=sat(soot*uSoot*(.55+.9*mid)); soot*=mix(1.,.55+.6*step(.3,b.id2),dB); c=mix(c,dark*(1.+.8*fine*dN+ .5*b.id),soot*.86);
    float wash=smoothstep(.55,.8,n_v2(vec2(p.x*2.3+9.,p.y*.05+uSeed)))*(1.-soot); c=mix(c,c*vec3(1.22,1.2,1.15),wash*.7);
    // putlog holes
    vec2 g=vec2(p.x/2.7,(p.y+.4)/3.15); vec2 gi=floor(g),gf=(fract(g)-.5)*vec2(2.7,3.15); if(n_hash12(gi+uSeed*7.)<PUTLOG){ gf+=(n_hash22(gi+3.)-.5)*.8; vec2 a=abs(gf)-vec2(.075,.085); float k=max(a.x,a.y); float ho=smoothstep(.012+fp*.6,-.012-fp*.2,k)*sat(.11/fp); c=mix(c,vec3(.012),ho); gCav*=1.-.7*ho; }
    // damp foot, moss, efflorescence
    float damp=smoothstep(2.2,-5.5,vW.y+(s1-.5)*5.+(mid-.44)*4.); c=mix(c,c*vec3(.42,.43,.40),damp*.85*uMoist); float mo=smoothstep(.42,.6,mid*.75+macro*.35+.12*(1.-inn)*dM)*damp*uMoist; c=mix(c,vec3(.055,.070,.022)*(.7+.9*n_v2(p*13.)),mo*.85);
  #endif
  #ifdef FLOOR
    float wx=smoothstep(.36,.62,macro); c=mix(c,c*vec3(.50,.51,.52),wx*.85); c*=.62*mix(1.,.62+.38*smoothstep(0.,.11,e+.05*(mid-.44)),dM); if(dM>0.&&b.id2>.62){ vec3 vo=n_voro(p*.9+b.id*40.+(mid-.44)*.5); float ck=vo.y-vo.x; c*=1.-.8*dM*smoothstep(.022+fp*.8,.004,ck); } { float pd=smoothstep(.54,.66,n_fbm2(p*.55+31.,4)); c*=1.-.35*pd; gRough=1.-.35*pd; } float jm=(1.-inn)*smoothstep(.35,.6,n_v2(p*1.1)); c=mix(c,vec3(.07,.075,.03)*(.6+n_v2(p*30.)),jm*.8*mv); c=mix(c,vec3(.10,.085,.065),smoothstep(.5,.75,n_fbm2(p*.9+4.,3))*.6);
    #ifdef SLATE
      c=mix(vec3(.045,.050,.060),vec3(.095,.098,.105),b.id)*(.7+.6*mid)*mix(.5,1.,inn);
    #endif
  #endif
  // lichen on exposed stones
  #if defined(WALL)||defined(FLOOR)
    float li=smoothstep(.60,.72,n_fbm2(p*3.1+17.,3)+.10*smoothstep(12.,27.,vW.y)); li*=smoothstep(.25,.6,mid+fine*dN+.1*b.id); c=mix(c,mix(vec3(.33,.325,.26),vec3(.27,.19,.065),step(.6,n_v2(p*1.3))),li*LICH*dB);
  #endif
  #ifdef FRONTAO
    { float cw=mix(.50,1.,smoothstep(.0,2.2,6.6-abs(vW.x))); gCav*=cw; c*=mix(1.,cw,.45); }
  #endif
#elif defined(GROUND)
  vec2 p=vW.xz,px=dFdx(p),py=dFdy(p); float fp=length(abs(px)+abs(py)); float a=n_fbm2(p*.13,4),d=1.-smoothstep(.02,.15,fp); vec3 bD=fd2(p*1.3+7.,4),gd2=fd2(p*9.,3); float b=bD.x,g2=gd2.x;
  vec3 grass=mix(vec3(.045,.058,.018),vec3(.13,.12,.045),smoothstep(.3,.65,b)),mud=mix(vec3(.10,.078,.052),vec3(.05,.040,.030),smoothstep(.35,.6,b)); float m=smoothstep(.43,.52,a+.25*(b-.45)); c=mix(grass,mud,m); c*=.6+.85*g2; { vec2 g=(bD.yz*1.3*.12+gd2.yz*9.*.05*d)*mix(1.,.45,m); gD=vec2(dot(g,px),dot(g,py)); } gCav=.6+.6*g2;
  float wet=m*smoothstep(.52,.6,a+.2*(b-.45)); gRough=mix(.95,.62,wet); c*=1.-.45*wet;
#else // single dressed blocks : id in vM.z
  vec3 P=vP,Px=dFdx(P),Py=dFdy(P); float fp=length(abs(Px)+abs(Py)); float dN=1.-smoothstep(.005,.03,fp),dM=1.-smoothstep(.02,.10,fp); float id=n_hash11(vM.z*7.31+.7),id2=n_hash11(vM.z*3.17+4.1);
  vec4 mD=fd3(P*2.1+id*9.,3),fD=dN>0.?fd3(P*19.+id*30.,4):vec4(.46,0.,0.,0.); float mid=mD.x,fine=fD.x-.46,mc=n_v3(P*vec3(.33,.2,.33));
  vec4 pD=dN>0.?nd3(P*44.):vec4(0.); float pits=smoothstep(.68,.95,pD.x)*smoothstep(.35,.65,mid)*step(.4,id2);
  c=mix(grey,pale,sat(id*.85-.05+.5*(mc-.4))); c=mix(c,ochre,step(.86,id2)*.5); c*=1.+(mid-.44)*1.1; c*=1.+fine*1.25; c*=1.-.4*pits*dN;
  { vec3 g=mD.yzw*2.1*.05*dM+(fD.yzw*19.*.0080-step(.2,pits)*pD.yzw*44.*.0022)*dN;
  #ifdef COBBLE
    g*=.6;
  #endif
  gD=vec2(dot(g,Px),dot(g,Py)); }
  #ifdef FRESH
    c=mix(vec3(.50,.44,.34),vec3(.34,.28,.2),mid)*(.75+.7*n_v3(P*9.));
  #else
    float up=sat(vNW.y),dn=sat(-vNW.y); float st=n_v2(vec2((abs(vNW.x)>.7?P.z:P.x)*4.3,P.y*.35)); float st2=n_v2(vec2((abs(vNW.x)>.7?P.z:P.x)*13.,P.y*1.1+7.)); float soot=sat((smoothstep(.38,.62,mid*.6+mc*.45)*.75+smoothstep(.42,.8,st*.7+st2*.3)*.8*(1.-up)+dn*.35+up*.30*smoothstep(.3,.6,mid))*uSoot); c=mix(c,dark*(1.+.9*fine),soot*.74);
    float li=smoothstep(.54,.64,n_fbm3(P*4.3+11.,3)+.06*up); li*=smoothstep(.3,.6,mid+fine); c=mix(c,mix(vec3(.34,.335,.27),vec3(.28,.195,.065),step(.6,n_v3(P*1.4))),li*.5*dM);
    c*=mix(1.,.68,smoothstep(.45,.75,n_v3(P*vec3(1.9,.8,1.9)+5.))*dM);
    c=mix(c,vec3(.05,.063,.02)*(.7+.8*n_v3(P*12.)),smoothstep(.45,.62,mid)*uMoist*smoothstep(2.,-4.,vW.y)); c=mix(c,c*.6,uMoist*smoothstep(1.,-5.,vW.y));
    #ifdef COBBLE
      c=mix(vec3(.15,.135,.115),vec3(.27,.235,.185),id)*(.75+.6*mid)*(1.+fine*.7); c=mix(c,vec3(.06,.05,.04),smoothstep(-.002,-.045,vW.y-vM.y)*.9);
    #endif
  #endif
  gCav=1.;
#endif
#ifndef GROUND
  #ifdef FLOOR
    gRough=min(gRough,.9);
  #else
    gRough=.93;
  #endif
  #ifdef COBBLE
    gRough=mix(.42,.8,smoothstep(.3,.6,n_v3(vP*3.)));
  #endif
#endif
  gCol=clamp(c*uTint,0.004,.62);
}`;
const V4 = () => Array.from({ length: 14 }, () => new THREE.Vector4());
export function stone(kind, o = {}) {
  const open = V4(); (o.open || []).slice(0, 14).forEach((q, i) => open[i].set(...q));
  const u = { uOpen: { value: open }, uNOpen: { value: Math.min(14, (o.open || []).length) }, uCourse: { value: o.course ?? .43 }, uWarpA: { value: o.warpA ?? .017 }, uTint: { value: new THREE.Vector3(...(o.tint || [1, 1, 1])) }, uWid: { value: new THREE.Vector2(...(o.wid || [.55, 1.15])) }, uRough: { value: o.rough ?? 1 }, uSeed: { value: o.seed ?? 1 }, uMoist: { value: o.moist ?? 1 }, uSoot: { value: o.soot ?? 1 }, uWarm: { value: o.warm ?? 1 }, uLedge: { value: new THREE.Vector4(...(o.ledge || [23.8, -99]), 0, 0) } };
  const D = { wall: { LICH: '.5', BLOCKS: 1, WALL: 1, PATCHES: 1, WARP: '1.', PUTLOG: '.42' }, rubble: { BLOCKS: 1, WARP: '.6' }, floor: { LICH: '.28', BLOCKS: 1, FLOOR: 1, WARP: '0.' }, ground: { GROUND: 1 }, block: {}, cobble: { COBBLE: 1 }, fresh: { FRESH: 1 } }[kind];
  return patch(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), STONE, { ...D, ...(o.defs || {}) }, u, 'stone' + kind);
}

const WOOD = /* glsl */`
uniform float uWet;
void fSurface(){ // vM.x along the grain, vM.y across, vM.z seed
  gMetal=0.; vec2 p=vM.xy,px=dFdx(p),py=dFdy(p); float s=vM.z*13.7; float fp=max(length(px),length(py)),dN=1.-smoothstep(.002,.012,fp),dM=1.-smoothstep(.01,.06,fp);
  float id=n_hash11(vM.z*5.1+1.); float w=n_v2(vec2(p.x*.9+s,p.y*5.+s)); vec3 gA=fd2(vec2(p.x*2.2+s,(p.y+w*.06)*46.),1),gB=nd2(vec2(p.x*4.7+s,(p.y+w*.05)*97.)),gC=nd2(vec2(p.x*7.+s,(p.y+w*.03)*190.)); float g=.16+(gA.x+.35*gB.x)*.80,g2=gC.x; float big=n_fbm2(vec2(p.x*.8+s*2.,p.y*3.),3);
  float ck=n_v2(vec2(p.x*1.1+s,(p.y+w*.05)*24.+s)); float crack=smoothstep(.80,.93,ck)*smoothstep(.35,.7,n_v2(vec2(p.x*.7+s,p.y*4.)));
  vec3 a=mix(vec3(.105,.070,.042),vec3(.20,.165,.125),smoothstep(.25,.8,id*.5+big*.7)); vec3 c=a*(.55+.9*g); c*=1.-.35*dN*(1.-g2); c=mix(c,vec3(.012,.009,.007),crack*.9*dM); c=mix(c,vec3(.045,.035,.026),smoothstep(.5,.75,n_fbm2(p*vec2(1.5,3.)+s,3))*.7);
  float k=length((p-vec2(floor(p.x/1.3)*1.3+.6+.4*n_hash11(floor(p.x/1.3)+s),n_hash11(floor(p.x/1.3)*3.+s)*.24-.12+0.))*vec2(.6,1.)); c=mix(c,vec3(.03,.018,.01),smoothstep(.030,.012,k)*dM);
  { vec2 q=vec2(0.,(gA.z*46.*.011+gB.z*97.*.0030)*dM+gC.z*190.*.0011*dN); gD=vec2(dot(q,px),dot(q,py)); } gRough=.78-.15*g; gCav=1.;
  #ifdef DECK // decades of rain on a raised deck: silver-grey oak, black drips below the irons, moss towards the hinge
    float wx=n_fbm2(vec2(vP.x*.9+3.,vP.z*.35),3); c=mix(c,vec3(dot(c,vec3(.4,.4,.2)))*vec3(1.02,.97,.90),.30+.4*wx); c*=.62+.6*wx; float dr=n_fbm2(vec2(vP.x*7.,vP.z*.45+3.),3); c*=1.-.62*smoothstep(.50,.72,dr); gRough-=.25*smoothstep(.50,.72,dr);
    float ms=n_fbm2(vP.xz*vec2(2.2,1.3)+11.,4)+.28*exp(-vP.z*.35)-.10; float mk=smoothstep(.56,.74,ms); c=mix(c,vec3(.050,.066,.020)*(.6+.8*n_v2(vP.xz*46.)),mk*.85); gRough=mix(gRough,.95,mk);
  #endif
  gCol=c; }`;
const IRON = /* glsl */`
void fSurface(){ vec3 P=vP,Px=dFdx(P),Py=dFdy(P); float fp=length(abs(Px)+abs(Py)),dN=1.-smoothstep(.003,.02,fp); vec4 bD=dN>0.?fd3(P*38.,2):vec4(.4,0.,0.,0.); float a=n_fbm3(P*6.,3),b=bD.x; vec3 c=mix(vec3(.040,.036,.034),vec3(.105,.045,.020),smoothstep(.38,.62,a)); c*=.7+.8*b;
#ifdef CHAIN
c=c*2.9+vec3(.060,.034,.018);
#endif
gCol=c; gD=vec2(dot(bD.yzw,Px),dot(bD.yzw,Py))*38.*.003*dN; gRough=mix(.60,.88,smoothstep(.35,.6,a)); gMetal=.15*(1.-smoothstep(.38,.62,a)); gCav=1.; }`;
export const wood = (defs = {}) => patch(new THREE.MeshStandardMaterial(), WOOD, defs, { uWet: { value: 0 } }, 'wood');
export const iron = (defs = {}) => patch(new THREE.MeshStandardMaterial(), IRON, defs, {}, 'iron');
