// Sans état, tout au vertex shader : fontaines de lave (fonction du temps d'allumage), lucioles de braise des volcans endormis, braises au vent.
import { THREE, uni } from '../core.js'; import { STREAK, STREAK_FS, FXBLEND, quadGeo, uPx } from './sparks.js'; import { BB } from './sprites.js';
const H = `vec4 h4(float n){ vec4 p=fract(vec4(n)*vec4(.1031,.1030,.0973,.1099)); p+=dot(p,p.wzxy+33.33); return fract((p.xxyz+p.yzzw)*p.zywx); }`;
export function createFountains(ctx, world, rnd) {
  const seeds = n => { const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = rnd(); return new THREE.InstancedBufferAttribute(a, 4); };
  const S = seeds(1500), S2 = seeds(110);
  const mk = (vs, u, attr, n, ord) => { const g = quadGeo(); if (attr) g.setAttribute('aS', attr); g.instanceCount = n; const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: uni({ uPx, ...u }), ...FXBLEND, vertexShader: `attribute vec4 aS; uniform float uTime; ${STREAK}${H}${BB}${vs}`, fragmentShader: STREAK_FS })); m.frustumCulled = false; m.visible = false; m.renderOrder = ord; ctx.fxScene.add(m); return m; };
  const LAVA = `uniform vec3 uB; uniform float uT0,uAmp,uRad;
    vec2 jet(float t){ return vec2(sin(t*2.13)+.8*sin(t*5.1+1.3)+.4*sin(t*11.7),cos(t*1.71+.6)+.8*cos(t*4.3)+.4*sin(t*9.9+2.)); }
    vec3 at(vec3 v,vec3 b,float t){ float k=.055; float e=(1.-exp(-k*t))/k; return b+v*e+vec3(5.*t*t*.12,-7.4*t*t,0.); }
    void main(){ float L=mix(4.2,8.5,aS.x*aS.x); float k=floor((uTime-uT0)/L+aS.y); float tb=(k-aS.y)*L; float tau=uTime-uT0-tb; vec4 r=h4(k*17.31+aS.z*913.7+aS.w*57.); if(tb<0.||uAmp<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
      float e=.36+.64*exp(-max(tb-2.5,0.)*.22); e*=.74+.26*sin(tb*1.9+sin(tb*.7)*2.)*sin(tb*3.3+1.); vec2 J=jet(tb)*(.055+.07*e); vec2 sp=(r.xy-.5)+(r.zw-.5); float hh=300.*e*uAmp*mix(.22,1.,pow(aS.w,.7));
      vec3 v=normalize(vec3(J+sp*(.14+.2*(1.-aS.w)),1.).xzy)*sqrt(2.*14.8*hh)*1.12; vec3 b=uB+vec3(sp.x,0.,sp.y)*uRad*.35; vec3 p=at(v,b,tau),q=at(v,b,max(tau-.075,0.)); float u=tau/L;
      float T=1.02-.72*u-.12*r.x; float w=mix(.2,1.0,r.y*r.y*r.y)*(1.-.45*u); vec4 c=vec4(bb(T)*mix(1.,.55,r.z)*smoothstep(1.,.8,u)*.7,.3); streak(q,p,w,c,2.,25.); }`;
  // jets continus : chaque filament = 16 segments nés l'un après l'autre dans la même direction ; reliés bout à bout, étirés par la vitesse, rompus en fin de course
  const JETS = `uniform vec3 uB; uniform float uT0,uAmp,uRad; const float NS=16.,DT=.062; float S1(float x){ return sin(x)*.6+sin(x*2.3+1.)*.4; }
    vec3 pos(vec4 r,vec4 r2,float tb,float tau,float e){ float k=.06; float W=(1.-exp(-k*tau))/k; float hh=290.*e*uAmp*mix(.30,1.,r.x*sqrt(r.x))*(1.+.10*S1(tb*5.+r.y*30.)); float A=r.y*6.2832; float sp=mix(.03,.46,r.z*sqrt(r.z)); vec2 d=vec2(cos(A),sin(A))*sp+vec2(S1(tb*2.1+r2.x*9.),S1(tb*1.7+r2.y*9.+2.))*.045; vec3 v=normalize(vec3(d.x,1.,d.y))*sqrt(2.*14.8*hh)*1.12; vec2 b=(r2.zw-.5)*uRad*.7;
      float wb=min(tau*.35,1.)*tau; return uB+vec3(b.x,0.,b.y)+v*W+vec3(.6*tau*tau+S1(tb*13.+r2.x*40.)*wb*1.5,-7.4*tau*tau+S1(tb*11.+r2.y*50.)*wb*1.4,S1(tb*12.+r2.z*60.)*wb*1.1); }
    void main(){ float id=float(gl_InstanceID),sg=mod(id,NS),st=floor(id/NS); vec4 q0=h4(st*3.7+11.); float L=mix(5.,8.,q0.x); float k=floor((uTime-uT0)/L+q0.y); float t0=(k-q0.y)*L; vec4 r=h4(st*7.13+k*31.7),r2=h4(st*5.9+k*17.3+70.); float tb=t0+sg*DT; float tau=uTime-uT0-tb; if(t0<0.||uAmp<=0.||tau<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; } float dtt=min(DT,tau);
      float e=.36+.64*exp(-max(t0-2.5,0.)*.22); vec3 a=pos(r,r2,tb+dtt,tau-dtt,e),b=pos(r,r2,tb,tau,e); float u=tau/6.5; float br=smoothstep(.16,.55,u+.25*(h4(id*1.3+k).x-.5)); vec4 r3=h4(id*2.1+k*9.); b=mix(b,a+(b-a)*.6,br*step(.4,r3.y)); float en=sin((sg+.5)/NS*3.14159); float w=mix(.32,1.25,r2.x*r2.x)*(.35+.65*en)*mix(1.25,.34,smoothstep(0.,.5,u))*(.75+.4*r3.z);
      float T=.83-.46*smoothstep(0.,.95,u)-.10*r2.z; float I=smoothstep(1.,.72,u)*mix(1.,step(.35,r3.x),br); streak(a,b,w,vec4(bb(T)*.40*I,.40*I),-4.5,15.); }`;
  const EMB = `uniform vec3 uB; uniform float uAmp,uRad;
    void main(){ float L=mix(9.,17.,aS.x); float a=uTime/L+aS.y; float k=floor(a),u=a-k; vec4 r=h4(k*7.7+aS.z*771.); if(r.w>uAmp){ gl_Position=vec4(2.,2.,2.,1.); return; } float h=u*mix(110.,330.,aS.w);
      float ph=r.x*6.28+u*mix(3.,9.,r.y); float rr=uRad*mix(.12,.5,r.z)*(1.-.55*smoothstep(0.,.35,u))+u*16.; vec3 p=uB+vec3(cos(ph)*rr+u*u*46.,h,sin(ph)*rr+sin(u*9.+r.x*9.)*6.); vec3 q=p-vec3(cos(ph+1.57)*3.4+1.,7.,sin(ph+1.57)*3.4);
      float f=.45+.55*sin(uTime*(5.+r.y*9.)+r.x*40.); float I=smoothstep(0.,.06,u)*smoothstep(1.,.55,u)*(.35+f); streak(q,p,mix(.06,.24,r.z*r.z*r.z),vec4(vec3(1.,.27,.04)*13.*I*(.3+r.x),0.),1.05,30.); }`;
  const AIR = `uniform vec3 uCam,uCV; uniform float uAmp;
    void main(){ if(aS.w*110.>uAmp*110.){ gl_Position=vec4(2.,2.,2.,1.); return; } vec3 B=vec3(130.,70.,130.); vec3 w=vec3(9.,2.2,3.); vec3 p=aS.xyz*B+w*uTime+vec3(sin(uTime*.9+aS.x*50.),sin(uTime*1.3+aS.y*60.)*1.2,cos(uTime*.8+aS.z*40.))*2.5; p=mod(p-uCam+B*.5,B)-B*.5; float e=max(abs(p.x)/65.,max(abs(p.y)/35.,abs(p.z)/65.)); p+=uCam; vec3 rv=w-uCV; vec3 q=p-rv*.014;
      float f=.5+.5*sin(uTime*(7.+aS.x*11.)+aS.y*80.); streak(q,p,mix(.03,.09,aS.z*aS.z),vec4(vec3(1.,.26,.045)*(2.+6.*f)*smoothstep(1.,.75,e),0.),1.05,22.); }`;
  const V = world.volcanoes, lava = V.map(() => mk(LAVA, { uB: { value: new THREE.Vector3() }, uT0: { value: 0 }, uAmp: { value: 0 }, uRad: { value: 20 } }, S, 600, 4)), jets = V.map(() => mk(JETS, { uB: { value: new THREE.Vector3() }, uT0: { value: 0 }, uAmp: { value: 0 }, uRad: { value: 20 } }, null, 2240, 4)), emb = V.map(v => mk(EMB, { uB: { value: new THREE.Vector3(v.x, v.craterY + 2, v.z) }, uAmp: { value: 1 }, uRad: { value: v.rc } }, S2, 110, 4)), air = mk(AIR, { uCam: { value: new THREE.Vector3() }, uCV: { value: new THREE.Vector3() }, uAmp: { value: 0 } }, S2, 110, 6);
  return { lava, jets, emb, air };
}
