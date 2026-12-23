// Ground: worn wet setts (relief-mapped + sun self-shadowing), gutter, mud, straw, puddles. y = 0 everywhere outside the moat.
import * as THREE from 'three'; import { L } from '../layout.js'; import { hook, uberMaterial } from './mat.js';
export function groundMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff }); m.shadowSide = THREE.DoubleSide;
  return hook(m, { key: 'ground', fPars: /* glsl */`
float cobH(vec2 p,vec2 dx,vec2 dy){ return textureGrad(uCob,p/5.12,dx/5.12,dy/5.12).b*.05; }`, fColor: /* glsl */`
vec2 p=vWP.xz; vec2 dx=dFdx(p),dy=dFdy(p); vec3 Vw=normalize(cameraPosition-vWP); float dist=length(cameraPosition-vWP); float vy=max(Vw.y,.06);
float gsh=1.; float HT=.05; vec2 q=p; float near=smoothstep(34.,18.,dist);
if(near>0.){ vec2 st=Vw.xz/vy*HT*near; const int NS=14; float jit=fract(n_hash12(gl_FragCoord.xy)+uSub*.61803); float lay=1.; float prev=1.,ph=1.; vec2 qp=p; bool hit=false;
  for(int i=0;i<NS;i++){ lay=1.-(float(i)+jit)/float(NS); vec2 qq=p-st*(1.-lay); float h=cobH(qq,dx,dy)/HT; if(h>=lay){ float a=(h-lay)/max(1e-4,(h-lay)+(prev-ph)); q=mix(qq,qp,clamp(a,0.,1.)); hit=true; break; } prev=lay; ph=h; qp=qq; q=qq; } }
vec4 c=textureGrad(uCob,q/5.12,dx/5.12,dy/5.12); float h=c.b*HT; float f1=n_fbm2(q*.13,4), f2=n_fbm2(q*.55+9.,4), f3=n_v2(q*3.1);
float street=step(70.5,p.y)*step(p.y,301.)*smoothstep(8.6,8.,abs(p.x)); float court=step(16.,p.y)*step(p.y,70.5)*step(abs(p.x),30.); float far=1.-max(street,court);
// gutter in the axis of the street (runs through the courtyard too), wandering a little
float gx=abs(q.x-.25*sin(q.y*.13)-.12*sin(q.y*.41)); float gut=(street+court*step(40.,p.y))*smoothstep(1.1,.15,gx); float edge=street*smoothstep(6.4,7.9,abs(q.x));
float mud=smoothstep(.47,.66,f2*.6+f1*.45+.32*gut+.16*edge+.10*far+(f3-.5)*.10); float rut=0.; if(court+street>0.){ float cx=5.*sin(q.y*.055+.6)+1.6*sin(q.y*.17); float d1=q.x-cx*court, d2=q.x*.72+q.y*.30-22.+2.*sin(q.x*.21), d3=q.x*.62-q.y*.42+27.+2.*sin(q.y*.19); float wv=(f3-.5)*.35; for(int i=0;i<3;i++){ float d=(i==0?d1:i==1?d2:d3)+wv; float two=abs(abs(d)-.76); rut=max(rut,smoothstep(.30,.06,two)*(i==0?1.:.85*court)); rut=max(rut,smoothstep(1.9,.4,abs(d))*.45*(i==0?1.:court)); } rut*=smoothstep(.25,.55,f2+.12); mud=max(mud,rut*.95); }
float lvl=mud*.034+gut*.008; // mud level fills the joints, then buries stones
float mk=smoothstep(-.004,.006,lvl-h+(n_v2(q*31.)-.5)*.006);
vec3 stone=mix(vec3(.105,.095,.082),vec3(.235,.205,.165),c.a)*(.75+.5*f1); stone=mix(stone,stone*vec3(1.1,.95,.8),n_hash12(floor(q*.5)));
vec3 mudc=mix(vec3(.050,.036,.024),vec3(.115,.085,.056),n_fbm2(q*2.3,3)); 
mudc*=1.-.38*rut; vec4 mt_=texture(uMat,vec3(q/1.7,0.)); vec3 al=mix(stone,mudc*(.6+.8*mt_.a),mk); vec2 nn=mix(c.rg*2.-1.,(mt_.rg*2.-1.)*1.4,mk);
gAO=mix(.45+.55*smoothstep(.004,.030,h),.95,mk); gR=mix(.34+.30*f2+.2*(1.-c.a),.62,mk);
// straw & horse dung crumbs trodden in the mud
float sm=smoothstep(.58,.72,n_fbm2(q*.33+40.,4)+.05*edge)*(street+court); if(sm>0.){ vec4 s=texture(uMat,vec3(q*1.0,8.)); float s2=smoothstep(.34,.5,s.b)*sm; s2*=mix(.85,.42,smoothstep(12.,45.,dist)); al=mix(al,vec3(.25,.185,.10)*(.35+1.1*s.a),s2); nn=mix(nn,(s.rg*2.-1.)*1.2,s2); gR=mix(gR,.75,s2); gAO=mix(gAO,.8,s2); }
// puddles
float pud=smoothstep(.60,.80,n_fbm2(q*.34+17.,5)+.20*gut*street+.04*gut*court+.05*mud+.07*rut); float wl=pud*.040; float wt=smoothstep(-.002,.004,wl-h)*step(.001,pud)*(1.-.0*mk);
float wet=smoothstep(.40,.62,n_fbm2(q*.21+17.,4)+.10*gut); al*=mix(1.,.62,wet*.8); wet=max(wet,uWet*(.6+.4*smoothstep(.3,.6,f2))*max(street,.45)); gR=mix(gR,gR*mix(.58,.40,uWet),wet);
al=mix(al,al*.35+vec3(.006,.005,.004),wt); nn=mix(nn,(vec2(n_v2(q*9.+uTime*.7),n_v2(q*9.+31.-uTime*.6))-.5)*.030,wt); gR=mix(gR,.19,wt); gAO=mix(gAO,1.,wt); gSpec=mix(1.,1.15,wt);
if(near>0.&&wt<.9){ vec2 sd=uSunDir.xz/max(uSunDir.y,.08); float jt=fract(n_hash12(gl_FragCoord.yx+3.)+uSub*.7549); float o=0.; for(int i=0;i<6;i++){ float t=(float(i)+jt)/6.*.032; o=max(o,(cobH(q+sd*t,dx,dy)-h-t)/.006); } gsh=1.-clamp(o,0.,1.)*.75*near*(1.-wt); }
gR=mix(gR,max(gR,.66),smoothstep(6.,45.,dist)*(1.-wt)); gSpec*=mix(1.,.40,smoothstep(8.,55.,dist)*(1.-.6*wt)); float ff=smoothstep(60.,300.,dist); nn*=1.-.75*ff; gR=mix(gR,.85,ff*.7);
if(uGlowK>0.) totalEmissiveRadiance+=(al+.015)*streetGlow(vec3(q.x,0.,q.y),vec3(0.))*.8; diffuseColor.rgb=al; vec3 nw=normalize(vec3(nn.x,sqrt(max(.05,1.-dot(nn,nn))),nn.y)); gN=normalize((viewMatrix*vec4(nw,0.)).xyz); gSh=gsh;` });
}
export function ground() {
  const g = new THREE.Group(), R = 760, m = groundMaterial(), M = L.MOAT; const add = (x0, z0, x1, z1) => { const w = x1 - x0, d = z1 - z0, nx = Math.ceil(w / 60), nz = Math.ceil(d / 60); const a = new THREE.PlaneGeometry(w, d, nx, nz); a.rotateX(-Math.PI / 2); a.translate((x0 + x1) / 2, 0, (z0 + z1) / 2); const o = new THREE.Mesh(a, m); o.receiveShadow = true; o.castShadow = false; o.matrixAutoUpdate = false; g.add(o); };
  add(-R, M.zFront, R, R); add(-R, -R, R, M.zBack); add(-R, M.zBack, -M.x, M.zFront); add(M.x, M.zBack, R, M.zFront); return g;
}
