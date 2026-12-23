// Décor : ciel, planète, anneaux, soleil/éclipse, champ de glace. Voir CONTRAT.md §env.js.
import * as THREE from 'three';
import { U, rng, clamp, lerp, smooth, NOISE, PLANET, CITY, BOSS_POS, SLALOMS, railAt } from './shared.js';

const V3 = THREE.Vector3, PI = Math.PI, DEG = PI / 180;

// ------------------------------------------------------------------ réglages
export const ENV = {
  ringNormal: new V3(-0.30, 0.90, 0.31).normalize(), ringFlip: 1, ringIn: 1.36, ringOut: 3.9,
  archNormal: new V3(.20, .966, -.152).normalize(), // arche extérieure visible caps +X/+Z/-X
  sunRadius: 0.85 * DEG, sunIntensity: 4.2, dustH: 170, dustRho: 1.15e-4,
};

// ------------------------------------------------------------------ GLSL commun
const DUST = /* glsl */`
uniform float uDustH,uDustRho; uniform vec3 uSunDir,uSunColor; uniform float uSunVis,uEcl;
float dustTau(float y0,float dy,float L){
  float H=uDustH, s0=y0<0.?-1.:1., y1=y0+dy*L, s1=y1<0.?-1.:1.;
  float I = abs(dy*L)<.5 ? L*exp(-abs(y0)/H) : (s1*(1.-exp(-abs(y1)/H))-s0*(1.-exp(-abs(y0)/H)))*H/dy;
  return max(I,0.)*uDustRho + L*uDustRho*.010;
}
vec3 dustColor(vec3 d){
  float c=max(dot(d,uSunDir),-1.);
  float ph=.19+.16*pow(max(.5+.5*c,0.),9.)+.30*pow(max(c,0.),40.);
  vec3 k=uSunColor*uSunVis*ph*vec3(1.,.76,.50)+vec3(.012,.020,.036);
  k+=vec3(.003,.008,.022)*uEcl+vec3(.55,.18,.06)*uEcl*.14*pow(max(c,0.),24.);
  return k;
}`;
// bruit de cuisson : même interface que NOISE, mais lu dans une texture 3D (compilation 10x plus rapide sous D3D)
const TNOISE = /* glsl */`
uniform highp sampler3D uR3;
float vnoise(vec3 x){ vec3 i=floor(x),f=x-i; f=f*f*f*(f*(f*6.-15.)+10.); return textureLod(uR3,(i+f+.5)/64.,0.).r; }
float fbm(vec3 p,int o){ float a=.5,s=0.,n=0.; for(int i=0;i<o;i++){ s+=a*vnoise(p); n+=a; a*=.5; p=p*2.03+vec3(17.1,3.7,9.2);} return s/n; }
vec2 h22(vec2 p,float s){ ivec2 q=ivec2(p); return texelFetch(uR3,ivec3(q.x&63,q.y&63,(int(s)*5+(q.x>>6)*7+(q.y>>6)*13)&63),0).rg; }
`;
const OUT = `
#include <tonemapping_fragment>
#include <colorspace_fragment>`;

export function createEnv({ renderer, scene, bgScene }) {
  const D0 = new V3(); const prof = {}; let pT = performance.now(); const mark = k => { if (globalThis.__envSync) { const g = renderer.getContext(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); } const n = performance.now(); prof[k] = Math.round(n - pT); pT = n; };
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // ================================================================ cuisson GPU
  const bakeScene = new THREE.Scene(), bakeCam = new THREE.Camera();
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const bakeMesh = new THREE.Mesh(tri); bakeMesh.frustumCulled = false; bakeScene.add(bakeMesh);
  const r3 = new Uint8Array(64 * 64 * 64 * 2); { let a = 12345; for (let i = 0; i < r3.length; i++) { a = (Math.imul(a, 1664525) + 1013904223) | 0; r3[i] = a >>> 24; } }
  const rand3 = new THREE.Data3DTexture(r3, 64, 64, 64); rand3.format = THREE.RGFormat; rand3.wrapS = rand3.wrapT = rand3.wrapR = THREE.RepeatWrapping; rand3.minFilter = rand3.magFilter = THREE.LinearFilter; rand3.unpackAlignment = 1; rand3.needsUpdate = true;
  let pnT = null;
  function bake(rt, frag, uniforms = {}, faces = 0) {
    const m = new THREE.ShaderMaterial({ uniforms: { ...uniforms, uFace: { value: 0 }, uR3: { value: rand3 }, uPN: { value: pnT && rt !== pnT ? pnT.texture : null } }, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: 'varying vec2 vUv; uniform int uFace;\n' + TNOISE + frag });
    jobs.push({ rt, m, faces: Math.max(1, faces) });
  }
  const jobs = [], trash = [];
  // lance toutes les compilations d'un coup : le pilote les traite en parallèle pendant que le JS construit les géométries
  function precompile() { const g = new THREE.Group(); for (const j of jobs) { const x = new THREE.Mesh(tri, j.m); x.frustumCulled = false; g.add(x); } const old = renderer.getRenderTarget(); renderer.setRenderTarget(jobs[0].rt); renderer.compile(g, bakeCam, new THREE.Scene()); renderer.compile(bgScene, bakeCam); renderer.setRenderTarget(old); }
  function runBakes() { const old = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false;
    for (const j of jobs) { bakeMesh.material = j.m; for (let i = 0; i < j.faces; i++) { j.m.uniforms.uFace.value = i; renderer.setRenderTarget(j.rt, i); renderer.render(bakeScene, bakeCam); } }
    renderer.setRenderTarget(old); renderer.autoClear = ac; for (const j of jobs) j.m.dispose(); for (const t of trash) t.dispose(); }
  const target = (w, h, o = {}) => { const t = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, ...o }); t.texture.anisotropy = o.aniso || 1; return t; };

  // --- tuile « glace » : R hauteur, GB pente, A grains
  const PN = /* glsl */`
  uniform sampler2D uPN; float pn(vec2 p,float per,float s){ return dot(textureLod(uPN,p*.25+fract(vec2(s*.377,s*.619)),0.),vec4(equal(ivec4(int(s)&3),ivec4(0,1,2,3)))); }
  float pf(vec2 p,float per,float s,int o){ float a=.5,r=0.; for(int k=0;k<o;k++){ r+=a*pn(p*per,per,s+float(k)); a*=.5; per*=2.; } return r; }
  vec3 vor(vec2 p,float per,float s){ p*=per; vec2 i=floor(p),f=p-i; float a=9.,b=9.; vec2 id=vec2(0),dl=vec2(0);
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y),c=mod(i+o,per),r=o+h22(c,s)-f; float d=dot(r,r); if(d<a){b=a;a=d;id=c;dl=r;}else if(d<b)b=d; }
    vec2 t=h22(id,s+5.)*2.-1.; return vec3(dot(dl,t)+t.x*.35, sqrt(b)-sqrt(a), h22(id,s+9.).x); }`;
  pnT = target(512, 512, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter });
  bake(pnT, /* glsl */`float g(vec2 i,vec2 o,vec2 p,float s){ return dot(h22(mod(i+o,4.),s)*2.-1.,p-i-o); }
  float pn0(vec2 p,float s){ vec2 i=floor(p),u=p-i; u=u*u*u*(u*(u*6.-15.)+10.); return mix(mix(g(i,vec2(0,0),p,s),g(i,vec2(1,0),p,s),u.x),mix(g(i,vec2(0,1),p,s),g(i,vec2(1,1),p,s),u.x),u.y); }
  void main(){ vec2 p=vUv*4.; gl_FragColor=vec4(pn0(p,1.),pn0(p,4.),pn0(p,7.),pn0(p,11.)); }`);
  const iceH = target(1024, 1024, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter });
  bake(iceH, PN + /* glsl */`
  void main(){ vec2 p=vUv; vec2 w=vec2(pf(p,4.,1.,4),pf(p,4.,7.,4))*.10;
    vec3 a=vor(p+w*.5,5.,2.), b=vor(p+w,13.,3.), c=vor(p+w*1.4,37.,4.);
    float st=p.y*1.+w.x*.8+pf(p,4.,31.,3)*.10; float strat=abs(fract(st*9.)-.5)*2.; strat=smoothstep(.0,.55,strat);
    float h=a.x*.42+b.x*.20+c.x*.075+pf(p,8.,11.,7)*.62;
    float cm=smoothstep(-.05,.18,pf(p,4.,41.,4)); float cr=((1.-smoothstep(0.,.045,a.y))*.09+(1.-smoothstep(0.,.08,b.y))*.045)*cm;
    h+=strat*.06-cr; 
    float cracks=max((1.-smoothstep(0.,.022,a.y)),(1.-smoothstep(0.,.05,b.y))*.6*step(.5,b.z))*cm;
    gl_FragColor=vec4(h*.5+.5,cracks,h22(floor(p*512.),8.).x,1.); }`);
  const ice = target(1024, 1024, { aniso: 4 });
  bake(ice, /* glsl */`uniform sampler2D t; void main(){ float e=1./1024.; vec4 c=texture(t,vUv);
    float dx=texture(t,vUv+vec2(e,0)).r-texture(t,vUv-vec2(e,0)).r, dy=texture(t,vUv+vec2(0,e)).r-texture(t,vUv-vec2(0,e)).r;
    vec2 g=clamp(-vec2(dx,dy)*16.,-1.,1.); gl_FragColor=vec4(c.r-c.g*.25,g*.5+.5,c.b); }`, { t: { value: iceH.texture } });
  trash.push(iceH);
  mark('tuileGlace');
  // --- tuile de bruits divers : R fbm, G crêtes, B fbm étiré, A fbm fin
  const nz = target(512, 512, { aniso: 4 });
  bake(nz, PN + /* glsl */`void main(){ vec2 p=vUv; vec2 w=vec2(pf(p,4.,1.,4),pf(p,4.,5.,4))*.16;
    float r=0.,a=.5,per=8.; for(int k=0;k<6;k++){ r+=a*(1.-abs(pn((p+w)*per,per,20.+float(k)))*2.6); a*=.5; per*=2.; }
    gl_FragColor=vec4(pf(p+w,4.,3.,7)*1.1+.5, clamp(r*1.1-.1,0.,1.), pf(vec2(p.x,p.y)+w*.4,16.,13.,5)*1.2+.5, pf(p,32.,17.,4)*1.2+.5); }`);

  mark('tuileBruit');
  // --- tuile de particules de glace : R éclat, G phase, B amas, A couverture
  const dots = target(1024, 1024, { aniso: 8 });
  bake(dots, PN + /* glsl */`void main(){ vec2 p=vUv; float c1=pf(p,8.,3.,5)*1.3+.5, c2=pf(p+.37,16.,5.,4)*1.3+.5; float br=0.,ph=0.,cv=0.;
    for(int l=0;l<3;l++){ float n=l==0?64.:l==1?128.:256.; vec2 q=p*n,i=floor(q),f=q-i; vec2 h=h22(i,float(l)+2.),k=h22(i,float(l)+31.); float rad=(l==0?.10:l==1?.17:.27)*(.45+k.x); float d=length(f-(.22+.56*h)); float on=step(l==0?.62:.50,k.y+(c1-.5)*.9);
      float a=(1.-smoothstep(rad*.55,rad*1.25,d))*on; if(a*(.4+h.y)>br){ br=a*(.35+.75*h.y*h.y+.2*k.x); ph=fract(h.x*7.+k.y*3.); } cv=max(cv,a); }
    gl_FragColor=vec4(br,ph,clamp(c1*.6+c2*.4,0.,1.),cv); }`);
  // --- nébuleuse (cubemap)
  const skyRT = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
  const FACE = /* glsl */`vec3 faceDir(vec2 u,int f){ float s=u.x*2.-1.,t=u.y*2.-1.; vec3 d= f==0?vec3(1,-t,-s):f==1?vec3(-1,-t,s):f==2?vec3(s,1,t):f==3?vec3(s,-1,-t):f==4?vec3(s,-t,1):vec3(-s,-t,-1); return normalize(d); }`;
  bake(skyRT, FACE + /* glsl */`
  float ridge(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ float n=1.-abs(vnoise(p)*2.-1.); s+=a*n*n; a*=.52; p=p*2.07+vec3(5.1,1.7,9.2);} return s; }
  void main(){ vec3 d=faceDir(vUv,uFace);
    vec3 q=d*1.7+7.; vec3 w=vec3(fbm(q,4),fbm(q+vec3(11,3,5),4),fbm(q+vec3(2,19,8),4))-.5;
    vec3 w2=vec3(fbm(d*8.+w*5.,4),fbm(d*8.+w*5.+13.,4),fbm(d*8.+w*5.+29.,4))-.5;
    vec3 p=d*2.3+w*1.9+w2*.62;
    vec3 gn=normalize(vec3(.62,.70,.35)); float g=dot(d,gn), gw=g+w.x*.22+w2.y*.05; float band=exp(-gw*gw*16.), core=exp(-gw*gw*70.);
    float bul=pow(max(dot(d,normalize(vec3(-.55,.18,.80)))*.5+.5,0.),7.);
    float body=smoothstep(.34,.86,fbm(p*1.25+3.,6)+band*.12-.03); body*=body*1.6;
    float fil2=pow(ridge(p*5.2+w2*1.6+3.),3.);
    float dust=fbm(vec3(d*5.+w*2.4+w2*1.4)+40.,6), fine=fbm(d*26.+w2*5.,5);
    float dark=smoothstep(.40,.66,dust+core*.13+(fine-.5)*.22);
    float hot=smoothstep(.52,.80,fbm(d*1.9+w*1.3+vec3(4.,41.,9.),4)+bul*.10);
    float mixv=smoothstep(.35,.68,fbm(d*1.5+w+vec3(9.,2.,33.),3));
    vec3 petrol=vec3(.012,.064,.092), viol=vec3(.030,.024,.074), cop=vec3(.34,.125,.034);
    vec3 c=mix(petrol,viol,mixv)*(1.-.75*hot)*body*(.62+.75*fil2)*(.7+.6*fine);
    c+=cop*hot*hot*body*(.24+.55*fil2)*(.6+.8*fine)*.75;
    // bande galactique : lumière d'étoiles non résolues, voilée de poussière
    float grain=.78+.44*vnoise(d*83.+w2*9.);
    vec3 gal=mix(vec3(.030,.044,.078),vec3(.105,.066,.046),bul)*(band*.34+core*.62)*(.35+1.15*bul)*grain*(.45+1.05*fine);
    c+=gal; c*=mix(1.,.045,dark*(.45+.55*min(band*1.2,1.)));
    c+=vec3(.12,.045,.018)*core*bul*smoothstep(.35,.5,dark)*(1.-smoothstep(.5,.9,dark))*.35;
    c+=vec3(.0016,.0024,.0046);
    gl_FragColor=vec4(c,1.); }`, {}, 6);

  mark('nebuleuse');
  // --- planète : fonction de courant -> vitesse -> advection de la couleur
  const psi = target(1024, 512, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter, wrapT: THREE.ClampToEdgeWrapping });
  const vel = target(1024, 512, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter, wrapT: THREE.ClampToEdgeWrapping });
  const R = rng(4242), storms = [];
  // lon/lat (rad), demi-taille lat, force. Le méridien face caméra est lon 0.
  const ST = [[0.30, -0.36, .105, 1.0], [-0.62, -0.30, .040, 1.], [0.95, -0.43, .045, 1.], [-0.25, 0.42, .050, -1.], [0.62, 0.36, .036, -1.], [-1.05, 0.20, .042, -1.], [1.5, 0.1, .05, 1], [2.4, -.35, .08, 1], [-2.2, .4, .07, -1]];
  for (const s of ST) storms.push(new THREE.Vector4(...s));
  for (let i = storms.length; i < 26; i++) { const la = (R() < .5 ? -1 : 1) * (.52 + R() * .55); storms.push(new THREE.Vector4((R() * 2 - 1) * PI, la, .014 + R() * .020, la < 0 ? 1 : -1)); }
  const STG = /* glsl */`uniform vec4 uS[26];
  #define PI 3.14159265
  vec3 sph(vec2 a){ return vec3(cos(a.y)*sin(a.x),sin(a.y),cos(a.y)*cos(a.x)); }
  float stormQ(vec2 a,vec4 s){ float dx=a.x-s.x; dx-=2.*PI*floor(dx/(2.*PI)+.5); dx*=cos(a.y); return length(vec2(dx/1.75,a.y-s.y))/s.z; }`;
  const uS = { value: storms };
  bake(psi, STG + /* glsl */`float hh(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float vn(vec3 x){ vec3 i=floor(x),f=x-i; f=f*f*f*(f*(f*6.-15.)+10.); float r=0.; for(int k=0;k<8;k++){ vec3 o=vec3(k&1,(k>>1)&1,(k>>2)&1); vec3 w=mix(1.-f,f,o); r+=w.x*w.y*w.z*hh(i+o);} return r; }
  float fb(vec3 p,int o){ float a=.5,s=0.,n=0.; for(int i=0;i<o;i++){ s+=a*vn(p); n+=a; a*=.5; p=p*2.03+vec3(17.1,3.7,9.2);} return s/n; }
  void main(){ vec2 a=vec2((vUv.x-.5)*2.*PI,(vUv.y-.5)*PI); vec3 p=sph(a);
    vec3 st=vec3(1.,2.9,1.);
    float f=0.; f+=(fb(p*4.*st+3.,2)-.5)*.021; f+=(fb(p*12.*st+9.,3)-.5)*.0078;
    float shear=.35+.65*pow(.5+.5*sin(a.y*21.+1.3),2.); f*=shear*mix(1.,.6,smoothstep(.7,1.2,abs(a.y)));
    float calm=1.; float s=0.; for(int i=0;i<26;i++){ float q=stormQ(a,uS[i]); s+=uS[i].w*uS[i].z*uS[i].z*2.6*exp(-q*q*.55); calm*=1.-.85*exp(-q*q*.8); }
    f=f*calm+s;
    // jets zonaux : U = -dψ/dφ
    f+=.0075*cos(a.y*17.+.4)+.0046*cos(a.y*31.+2.);
    gl_FragColor=vec4(f,0,0,1); }`, { uS });
  bake(vel, /* glsl */`uniform sampler2D t; void main(){ vec2 e=vec2(1./1024.,1./512.); float c=max(cos((vUv.y-.5)*3.14159),.12);
    float dx=(texture(t,vUv+vec2(e.x,0)).r-texture(t,vUv-vec2(e.x,0)).r)/(2.*6.28318*e.x), dy=(texture(t,vUv+vec2(0,e.y)).r-texture(t,vUv-vec2(0,e.y)).r)/(2.*3.14159*e.y);
    gl_FragColor=vec4(-dy/c,dx/c,0.,1.); }`, { t: { value: psi.texture } });
  const ptex = target(4096, 2048, { aniso: 4, wrapT: THREE.ClampToEdgeWrapping }), ptex0 = target(4096, 2048, { generateMipmaps: false, minFilter: THREE.LinearFilter, wrapT: THREE.ClampToEdgeWrapping });
  bake(ptex0, STG + /* glsl */`uniform sampler2D v;
  vec3 pal(float x){ // profil latitudinal
    vec3 cream=vec3(.80,.68,.52), ochre=vec3(.62,.36,.17), rose=vec3(.46,.20,.13), slate=vec3(.25,.33,.43), white=vec3(.88,.84,.77), umber=vec3(.20,.105,.07);
    float a=vnoise(vec3(x*8.5,1.3,0.)),b=vnoise(vec3(x*17.,7.7,3.)),c=vnoise(vec3(x*42.,3.1,8.)),e=vnoise(vec3(x*110.,5.1,2.));
    vec3 k=mix(cream,ochre,smoothstep(.38,.62,a)); k=mix(k,rose,smoothstep(.56,.74,b)*.85); k=mix(k,white,smoothstep(.60,.80,1.-b)*.75);
    k=mix(k,umber,smoothstep(.62,.82,c)*.60); k=mix(k,slate,smoothstep(.62,.80,vnoise(vec3(x*13.,21.,5.)))*.75);
    k*=.80+.40*e; return mix(k,slate*1.05,smoothstep(.75,1.25,abs(x))*.75); }
  void main(){ vec2 a0=vec2((vUv.x-.5)*2.*PI,(vUv.y-.5)*PI), a=a0; const float N=30.; float dt=2.1/N;
    vec2 s=vec2(1./(2.*PI),1./PI);
    for(float i=0.;i<N;i++){ a-=textureLod(v,a*s+.5,0.).xy*dt*2.; }
    a.y=clamp(a.y,-1.55,1.55); vec3 p=sph(a),p0=sph(a0);
    float n1=fbm(p*vec3(9.,26.,9.)+4.,5), n2=fbm(p*vec3(34.,110.,34.)+11.,4);
    float fila=1.-abs(vnoise(p*vec3(17.,60.,17.)+2.)*2.-1.); fila*=fila; float fil2=1.-abs(vnoise(p*vec3(48.,170.,48.)+8.)*2.-1.);
    vec3 c=pal(a.y+(n1-.5)*.085+(n2-.5)*.018);
    float h=.45+(n1-.5)*.8+(n2-.5)*.55+fila*.16+fil2*fil2*.12;
    c*=.62+.42*n2+.30*fila; c=mix(c,vec3(.90,.86,.78),smoothstep(.62,.95,h)*.42);
    c=mix(c,vec3(.17,.10,.08),smoothstep(.40,.12,h)*.5);
    for(int i=0;i<26;i++){ vec4 S=uS[i]; float q=stormQ(a0,S); if(q>4.)continue; float q2=stormQ(a,S)+ (n2-.5)*.5; float big=smoothstep(.03,.1,S.z);
      vec3 core=i==0?mix(vec3(.66,.24,.12),vec3(.80,.47,.27),n2):mix(vec3(.93,.90,.84),vec3(.70,.42,.28),smoothstep(.35,.65,fract(S.x*7.3))*.8);
      float rings=.5+.5*sin(q2*9.+n1*5.); core*=.78+.30*rings+.35*(n2-.5);
      c=mix(c,core,(1.-smoothstep(.95,1.25,q2))*.92); float col=smoothstep(.95,1.25,q2)*(1.-smoothstep(1.3,2.0,q2)); c=mix(c,vec3(.93,.88,.80)*(.75+.4*fila),col*.6);
      h+=(1.-smoothstep(.2,1.2,q2))*.20+col*.08; }
    gl_FragColor=vec4(sqrt(clamp(c,0.,1.)),clamp(h,0.,1.)); }`, { v: { value: vel.texture }, uS });
  bake(ptex, /* glsl */`uniform sampler2D t; void main(){ vec2 e=vec2(1./4096.,1./2048.); vec4 c=texture(t,vUv); vec4 l=texture(t,vUv+e*vec2(3.2,2.2)),r=texture(t,vUv-e*vec2(3.2,2.2)),l2=texture(t,vUv+e*vec2(12.,7.)),u=texture(t,vUv+e*vec2(-2.,2.)),d=texture(t,vUv+e*vec2(2.,-2.));
    vec3 k=c.rgb+(c.rgb-.25*(l+r+u+d).rgb)*.7; gl_FragColor=vec4(clamp(k,0.,1.),clamp(.5+(r.a-l.a)*1.0+(c.a-l2.a)*.55,0.,1.)); }`, { t: { value: ptex0.texture } });
  trash.push(ptex0, psi, pnT, rand3);

  mark('planete');
  // --- profil radial des anneaux (1D)
  const NR = 4096, rd = new Uint8Array(NR * 4);
  { const rr = rng(77), tab = Float32Array.from({ length: 4096 }, () => rr());
    const n1 = x => { const i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f); return lerp(tab[i & 4095], tab[(i + 1) & 4095], k); };
    const gaps = [[.372, .013], [.398, .0025], [.655, .006], [.71, .0022], [.235, .003], [.86, .018], [.53, .0018], [.565, .0012]];
    for (let i = 0; i < NR; i++) { const u = i / NR;
      let base = u < .12 ? lerp(.05, .26, u / .12) : u < .36 ? lerp(.55, .92, smooth(.12, .22, u)) : u < .39 ? .12 : u < .70 ? .66 : u < .85 ? .42 : lerp(.22, .10, (u - .85) / .15);
      const f = .42 * n1(u * 38) + .30 * n1(u * 130 + 9) + .22 * n1(u * 420 + 77) + .20 * n1(u * 1300 + 301) + .12 * n1(u * 2600 + 11);
      let d = base * (.28 + 1.15 * f); d *= .55 + .45 * smooth(.25, .5, n1(u * 210 + 500));
      for (const [g, w] of gaps) d *= lerp(.03, 1, smooth(w * .75, w, Math.abs(u - g)));
      d *= smooth(0, .01, u) * (1 - smooth(.95, 1, u));
      const b = .55 + .45 * n1(u * 260 + 40) * (.5 + n1(u * 60 + 3)), hue = clamp(.6 * n1(u * 22 + 90) + .4 * n1(u * 300 + 9));
      rd[i * 4] = clamp(d) * 255; rd[i * 4 + 1] = clamp(b) * 255; rd[i * 4 + 2] = hue * 255; rd[i * 4 + 3] = 255; } }
  const ringTex = new THREE.DataTexture(rd, NR, 1, THREE.RGBAFormat); ringTex.wrapS = THREE.RepeatWrapping; ringTex.generateMipmaps = true; ringTex.minFilter = THREE.LinearMipmapLinearFilter; ringTex.magFilter = THREE.LinearFilter; ringTex.anisotropy = maxAniso; ringTex.needsUpdate = true;

  mark('anneaux1D');
  // ================================================================ uniforms du décor
  const N0 = ENV.ringNormal, toCam = new V3().sub(PLANET.center).normalize();
  // repère planète : Y = axe, Z = face à la caméra (lon 0)
  const pY = N0.clone(), pZ = toCam.clone().addScaledVector(pY, -toCam.dot(pY)).normalize(), pX = new V3().crossVectors(pY, pZ);
  const G = {
    uTime: U.uTime, uSunDir: U.uSunDir, uSunColor: U.uSunColor, uSunVis: U.uSunVis,
    uPC: { value: PLANET.center }, uPR: { value: PLANET.radius }, uPL: { value: new V3(0.8, 0.42, 0.3).normalize() },
    uM: { value: new THREE.Matrix3().set(pX.x, pX.y, pX.z, pY.x, pY.y, pY.z, pZ.x, pZ.y, pZ.z) },
    uRN: { value: N0 }, uRR: { value: new THREE.Vector2(ENV.ringIn, ENV.ringOut) },
    uRing: { value: ringTex }, uNz: { value: nz.texture }, uIce: { value: ice.texture }, uDots: { value: dots.texture }, uSky: { value: skyRT.texture }, uTex: { value: ptex.texture }, uVel: { value: vel.texture },
    uDustH: { value: ENV.dustH }, uDustRho: { value: ENV.dustRho }, uEcl: { value: 0 }, uDia: { value: 0 }, uPx: { value: 1 }, uPlanetLit: { value: 1 }, uSunR: { value: ENV.sunRadius },
    uPDir: { value: PLANET.center.clone().normalize() },
  };
  const bgMat = (o) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, ...o, uniforms: { ...G, ...(o.uniforms || {}) } });
  const addBg = (g, m, order) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = order; bgScene.add(x); return x; };
  // direction du rayon : quad plein écran
  const RAYV = /* glsl */`varying vec3 vD; void main(){ vec4 e=inverse(projectionMatrix)*vec4(position.xy,1.,1.); vD=transpose(mat3(viewMatrix))*(e.xyz/e.w); gl_Position=vec4(position.xy,1.,1.); }`;

  addBg(tri, bgMat({ vertexShader: RAYV, fragmentShader: /* glsl */`varying vec3 vD; uniform samplerCube uSky; uniform float uEcl;
    void main(){ vec3 c=texture(uSky,vD).rgb; gl_FragColor=vec4(c*1.75*(1.+uEcl*.1),1.);${OUT} }` }), 0);

  // --- étoiles
  { const r = rng(9), n = 13000, dir = new Float32Array(n * 3), dat = new Float32Array(n * 4), g = new V3(.62, .70, .35).normalize(), v = new V3();
    for (let i = 0; i < n; i++) { do { v.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); } while (v.lengthSq() > 1 || v.lengthSq() < .01 || (r() > .22 + Math.exp(-((v.dot(g) / v.length()) ** 2) * 14))); v.normalize(); v.toArray(dir, i * 3);
      const m = Math.pow(r(), -0.72) * .085, T = r(); const c = T < .16 ? [1, .62, .38] : T < .45 ? [1, .88, .72] : T < .8 ? [.92, .95, 1] : [.62, .77, 1];
      dat[i * 4] = c[0]; dat[i * 4 + 1] = c[1]; dat[i * 4 + 2] = c[2]; dat[i * 4 + 3] = Math.min(m, 5.5); }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(dir, 3)); ge.setAttribute('aC', new THREE.BufferAttribute(dat, 4));
    const p = new THREE.Points(ge, bgMat({ transparent: true, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`attribute vec4 aC; varying vec3 vC; varying float vS; uniform float uPx,uEcl; void main(){ vec3 q=mat3(viewMatrix)*position; gl_Position=projectionMatrix*vec4(q*1e5,1.); float s=(1.15+1.35*pow(aC.a,.55))*uPx; gl_PointSize=s*2.; vS=s; vC=aC.rgb*aC.a*(1.05+uEcl*.35); }`,
      fragmentShader: /* glsl */`varying vec3 vC; varying float vS; void main(){ vec2 p=(gl_PointCoord-.5)*2.*vS; float r2=dot(p,p); float k=exp(-r2*1.15)+.05*exp(-r2*.22); gl_FragColor=vec4(vC*k,1.);${OUT} }` }));
    p.frustumCulled = false; p.renderOrder = 1; bgScene.add(p); }

  // --- lunes glacées
  { const mk = (dir, dist, rad, seed) => { const m = addBg(new THREE.SphereGeometry(1, 64, 40), bgMat({ uniforms: { uSeed: { value: seed } }, transparent: true,
      vertexShader: 'varying vec3 vP,vW; void main(){ vP=normal; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: NOISE + /* glsl */`varying vec3 vP,vW; uniform vec3 uSunDir,uSunColor; uniform float uSeed,uSunVis; uniform sampler2D uIce,uNz,uDots;
      vec4 tp(sampler2D t,vec3 p,vec3 w,float s){ return texture(t,p.zy*s)*w.x+texture(t,p.xz*s)*w.y+texture(t,p.xy*s)*w.z; }
      void main(){ vec3 n=normalize(vP),w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; vec4 a=tp(uIce,n+uSeed,w,.55),b=tp(uNz,n+uSeed,w,.8),c=tp(uNz,n+uSeed,w,2.7);
        vec3 lo=n+uSunDir*.022; float k1=tp(uDots,n+uSeed,w,.021).a,k2=tp(uDots,lo+uSeed,w,.021).a,k3=tp(uDots,n+uSeed+3.,w,.047).a,k4=tp(uDots,n+uSunDir*.012+uSeed+3.,w,.047).a; float crt=(k2-k1)*.55+(k4-k3)*.28; vec3 N=normalize(n+vec3(a.y-.5,a.z-.5,c.x-.5)*.26); vec3 V=normalize(cameraPosition-vW); float l=smoothstep(-.02,.9,dot(N,uSunDir))*smoothstep(-.08,.12,dot(n,uSunDir)); l*=clamp(1.+crt*1.3,.25,1.8);
        float cr=smoothstep(.55,.85,b.g); vec3 k=mix(vec3(.50,.52,.55),vec3(.27,.25,.245),smoothstep(.45,.65,b.r)); k=mix(k,vec3(.75,.80,.86),cr*.45); k*=1.-.22*k1; k*=.78+.44*c.a; k*=.80;
        float e=dot(n,V); gl_FragColor=vec4(k*(l*1.05*(.25+.75*uSunVis)*uSunColor+vec3(.006,.010,.020)),smoothstep(0.,.10,e));${OUT} }` }), 2); m.position.copy(dir).normalize().multiplyScalar(dist); m.scale.setScalar(rad); return m; };
    mk(new V3(-.70, .17, .69), 300000, 17500, 1.7); mk(new V3(.62, .40, .62), 260000, 3600, 5.2); mk(new V3(-.93, .33, -.22), 260000, 2600, 3.1); }

  // --- soleil
  addBg(new THREE.PlaneGeometry(2, 2), bgMat({ transparent: true, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`uniform vec3 uSunDir; varying vec2 vP; void main(){ vP=position.xy*16.; vec3 f=mat3(viewMatrix)*uSunDir; vec3 u=normalize(cross(f,vec3(0,1,0))),v=cross(u,f); gl_Position=projectionMatrix*vec4((f+(u*position.x+v*position.y)*.2773)*1e5,1.); }`,
    fragmentShader: /* glsl */`varying vec2 vP; uniform float uSunR,uSunVis; uniform vec3 uSunColor; void main(){ float d=length(vP)*.01745, r=d/uSunR, w=fwidth(r);
      float disc=1.-smoothstep(1.-w,1.+w,r); float limb=sqrt(max(1.-min(r*r,1.),0.));
      float edge=1.-smoothstep(9.,16.,length(vP));
      float cor=.85*exp(-max(r-1.,0.)*2.2)+.10*exp(-max(r-1.,0.)*.55)+.014*exp(-max(r-1.,0.)*.2);
      gl_FragColor=vec4((vec3(1.,.95,.86)*disc*mix(.55,1.,limb)*42.+vec3(1.,.72,.44)*cor*1.4)*edge,1.);${OUT} }` }), 3);

  // --- planète (disque analytique face caméra)
  const DISCV = /* glsl */`uniform vec3 uPC; uniform float uPR; varying vec3 vD; varying vec2 vQ; attribute vec2 aK;
    void main(){ vec3 o=cameraPosition-uPC; float D=length(o); vec3 w=o/D; vec3 u=normalize(cross(vec3(0,1,0),w)),v=cross(w,u); float rs=uPR*sqrt(1.-uPR*uPR/(D*D));
      vec3 p=uPC+w*(uPR*uPR/D)+(u*aK.x+v*aK.y)*rs; vD=p-cameraPosition; vQ=aK; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const annulus = (r0, r1, n) => { const p = [], ix = []; for (let i = 0; i <= n; i++) { const a = i / n * 2 * PI; p.push(Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1); if (i < n) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(p), 2)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.length / 2 * 3), 3)); g.setIndex(ix); return g; };
  addBg(annulus(0, 1.003, 180), bgMat({ transparent: true, side: THREE.DoubleSide, vertexShader: DISCV, fragmentShader: NOISE + /* glsl */`
    varying vec3 vD; varying vec2 vQ; uniform vec3 uPC,uPL,uRN,uSunColor,uSunDir; uniform float uPR,uTime,uEcl,uSunVis; uniform mat3 uM; uniform vec2 uRR; uniform sampler2D uTex,uVel,uNz,uRing;
    void main(){ vec3 d=normalize(vD), o=(cameraPosition-uPC)/uPR; float b=dot(o,d); vec3 q=o-b*d; float q2=dot(q,q),ql=sqrt(q2); float w=fwidth(ql); float al=clamp((1.-ql)/w+.5,0.,1.); if(al<=0.)discard;
      float h=sqrt(max(1.-q2,0.)); vec3 n=normalize(q-d*h); vec3 m=uM*n;
      vec2 uv=vec2(atan(m.x,m.z)/6.2831853+.5,asin(clamp(m.y,-1.,1.))/3.1415927+.5);
      float rot=uTime*.00042; vec2 V=texture(uVel,uv).xy; vec2 sc=vec2(.15915,.31831);
      float P=26.; float f1=fract(uTime/P),f2=fract(uTime/P+.5); float k=abs(f1*2.-1.);
      vec2 fl=V*sc*P*.055; vec2 u1=uv-fl*(f1-.5),u2=uv-fl*(f2-.5)+0.0; u1.x-=rot; u2.x-=rot;
      vec4 a=mix(texture(uTex,u1),texture(uTex,u2),k);
      vec2 ds=vec2(9.,24.); vec4 d1=mix(texture(uNz,u1*ds),texture(uNz,u2*ds),k); float d2=texture(uNz,(uv-vec2(rot,0.))*vec2(41.,83.)).g;
            vec3 c=a.rgb*a.rgb; float det=(d1.g-.5)*.42+(d2-.5)*.30; c*=1.+det*.60; float rel=(a.a-.5)*1.5+det*.22;
      float nl=dot(n,uPL); float mu=max(dot(n,-d),0.);
      // ombre des anneaux
      float sh=1.; float ln=dot(uPL,uRN); float t=-dot(n,uRN)/ln; if(t>0.){ float r=length(n+uPL*t); float x=(r-uRR.x)/(uRR.y-uRR.x); if(x>0.&&x<1.) sh=1.-.86*min(texture(uRing,vec2(x,.5)).r*1.25,1.); }
      float day=smoothstep(-.05,.52,nl+rel*.18*smoothstep(-.1,.25,nl));
      vec3 lit=mix(vec3(.80,.16,.045),vec3(1.,.93,.84),smoothstep(-.03,.34,nl)); lit*=day;
      lit*=1.+rel*(1.15-.6*day); vec3 col=pow(c,vec3(1.18))*lit*sh*.92; col+=c*vec3(.030,.040,.060)*(1.-sh)*day;
      col*=mix(.62,1.,pow(mu,.38)); // assombrissement au limbe
      // brume du limbe
      float rim=pow(1.-mu,3.6); vec3 haze=mix(vec3(.75,.30,.12),vec3(.50,.68,.92),smoothstep(-.05,.38,nl)); col=mix(col,haze*day*.62,rim*.60);
      // nuit : clair d'anneaux + éclairs
      float ngt=1.-smoothstep(-.12,.12,nl); vec3 amb=vec3(.010,.016,.030)*(1.+.8*uEcl); col+=c*amb*(1.+rel*.8)*ngt*1.5;
      col+=vec3(.012,.028,.070)*pow(1.-mu,2.4)*ngt*(.5+uEcl);
      if(ngt>.02){ vec2 g=(uv-vec2(rot,0.))*vec2(120.,66.); vec2 id=floor(g); vec3 hh=hash33(vec3(id,3.)); float cyc=uTime*(.22+.2*hh.x)+hh.y*17.; float fc=fract(cyc); float on=step(.955,hash13(vec3(id,floor(cyc))))*step(fc,.16)*(.4+.6*step(.5,fract(fc*37.)));
        vec2 e=fract(g)-.25-.5*hh.xy; float cl=smoothstep(.35,.8,d1.r+a.a*.35); float ll=exp(-dot(e,e)*30.)*(.03+cl*cl*.75)+exp(-dot(e,e)*900.)*2.6; col+=vec3(.50,.66,1.)*on*ll*ngt*.8; }
      gl_FragColor=vec4(max(col,0.),al);${OUT} }` }), 4);

  // --- limbe atmosphérique (couronne mince) + diamant
  addBg(annulus(.955, 1.12, 220), bgMat({ transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: DISCV, fragmentShader: /* glsl */`
    varying vec3 vD; varying vec2 vQ; uniform vec3 uPC,uPL,uSunDir,uSunColor; uniform float uPR,uEcl,uDia,uSunVis; uniform sampler2D uNz;
    void main(){ vec3 d=normalize(vD), o=(cameraPosition-uPC)/uPR; float b=dot(o,d); vec3 q=o-b*d; float ql=length(q); vec3 r=q/ql; float alt=ql-1., w=fwidth(ql);
      float cs=dot(d,uSunDir); float nl=dot(r,uPL);
      float H=.0042; float out1=exp(-max(alt,0.)/H), in1=exp(min(alt,0.)/.0055); float prof=alt>0.?out1:in1; float hi=alt>0.?exp(-alt/.013):exp(alt/.006);
      float day=smoothstep(-.22,.35,nl);
      vec3 c=(vec3(.42,.62,1.)*prof*.85+vec3(.20,.36,.80)*hi*.22)*day*(.25+.75*uSunVis);
      // éclipse : diffusion vers l'avant, dégradé rouge -> or -> bleu selon l'altitude
      float ang=acos(clamp(cs,-1.,1.)); float fw=.30+7.*exp(-ang*7.5)+30.*exp(-ang*24.);
      float a01=clamp(alt/.017,0.,1.); vec3 fire=mix(vec3(1.,.20,.045),vec3(1.,.52,.18),smoothstep(.0,.22,a01)); fire=mix(fire,vec3(.42,.58,1.),smoothstep(.22,.75,a01));
      float str=.85+.3*texture(uNz,vec2(atan(r.y,r.x)*1.9,.3)).r; float body=alt>0.?exp(-alt/.0062):exp(alt/.0022);
      c+=fire*body*(fw+.35)*uEcl*1.25*str; c+=vec3(1.,.34,.10)*(alt>0.?exp(-alt/.024):exp(alt/.012))*fw*uEcl*.10;
      // diamant
      c+=vec3(1.,.90,.74)*uDia*(26.*exp(-ang*150.)+2.2*exp(-ang*38.));
      float fade=smoothstep(1.12,1.07,length(vQ))*smoothstep(.955,.975,length(vQ)); gl_FragColor=vec4(c*fade,1.);${OUT} }` }), 5);

  // --- disque d'anneaux
  const DV = /* glsl */`uniform vec3 uPC; uniform float uPR; varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(uPC+position*uPR,1.); }`;
  const DF = /* glsl */`varying vec3 vP; uniform vec3 uPC,uPL,uRN,uA,uB,uSunDir,uSunColor; uniform vec2 uRR; uniform float uPR,uTime,uEcl,uSunVis,uArc; uniform sampler2D uRing,uNz,uDots;
      void main(){ float r=length(vP); float x=(r-uRR.x)/(uRR.y-uRR.x); if(x<0.||x>1.)discard;
        vec3 o=(cameraPosition-uPC)/uPR, D=vP-o; float tl=length(D); vec3 d=D/tl;
        float b=dot(o,d); vec3 q=o-b*d; float ql=length(q); float occ=1.; if(b<0.&&-b<tl){ occ=clamp((ql-1.)/fwidth(ql)+.5,0.,1.); if(occ<=0.)discard; }
        float th=atan(dot(vP,uB),dot(vP,uA));
        float near=smoothstep(2.6,.45,tl), grz=abs(dot(d,uRN));
        // sillons : nets au loin, interrompus et ondulés de près
        vec4 g=texture(uNz,vec2(th*5.3+x*2.,x*27.)), gb=texture(uNz,vec2(th*19.7-x*7.,x*73.));
        float xx=x+(gb.r-.5)*.0011*near; vec4 s=texture(uRing,vec2(xx,.5)); float so=texture(uRing,vec2(xx+.0016,.5)).r;
        float brk=smoothstep(.30,.72,gb.b*.6+g.r*.4); float s2=texture(uRing,vec2(xx*7.3,.5)).g, s3=texture(uRing,vec2(xx*17.+.17,.5)).r;
        s2=mix(s2,.66,near*(.45+.5*brk)); s3=mix(s3,.45,near*(.45+.5*brk));
        // particules : taille apparente constante (deux octaves fondues selon la distance)
        vec2 pl=mat2(.829,.559,-.559,.829)*vec2(th*2.4,r); float oc=log2(tl/sqrt(grz+.03)*.62)+20.; float fo=floor(oc), fk=smoothstep(.25,.75,oc-fo); float e1=exp2(20.-fo), e2=e1*.5; vec2 gx=dFdx(pl), gy=dFdy(pl);
        vec4 d1=textureGrad(uDots,pl*e1,gx*e1*.6,gy*e1*.6), d2=textureGrad(uDots,mat2(.36,.933,-.933,.36)*pl*e2,mat2(.36,.933,-.933,.36)*gx*e2*.6,mat2(.36,.933,-.933,.36)*gy*e2*.6); vec4 dt=mix(d1,d2,fk);
        float tw=.55+.45*sin(uTime*(1.2+2.5*d1.g)+d1.g*40.); float spk=pow(clamp(dt.r*1.2,0.,1.),2.6)*(.5+1.*tw);
        float clump=clamp((dt.b-.5)*.35+(g.r-.5)*.8+(g.b-.5)*.5+(gb.r-.5)*.65+.55,0.,1.);
        float den=clamp(s.r*(.62+.75*s2)*(.86+.22*g.b),0.,1.); den*=mix(1.,.22+1.45*clump,near*.75);
        float ombre=clamp(1.+(s.r-so)*1.6+(clump-.5)*.35*near,.45,1.45);
        float al=1.-exp(-den*mix(2.6,1.25,near)/(.22+grz)); float cov=dt.a*smoothstep(.02,.35,den+s.r*.35); al=mix(al,clamp(al*.80+cov*.55,0.,1.),near);
        // au plus près : la nappe se dissout, restent les particules sur le ciel
        float vn=smoothstep(.95,.30,tl); al=mix(al,clamp(al*(.10+.80*clump*clump)+cov*.75,0.,1.),vn);
        float sd=dot(vP,uPL); float sh=1.; if(sd<0.) sh=mix(.16,1.,smoothstep(.72,1.14,length(vP-sd*uPL)));
        float same=dot(uPL,uRN)*dot(-d,uRN); float cs=dot(d,uPL), cS=dot(d,uSunDir);
        float refl=.70*ombre*s.g*(.55+.65*s2); float tr=1.25*exp(-den*1.6)*s.g; float k=mix(tr,refl,smoothstep(-.02,.02,same));
        k*=.62+.55*pow(max(.5+.5*cs,0.),3.);
        float fwd=pow(max(cS,0.),12.)*.75+pow(max(cS,0.),90.)*1.6+.62*pow(max(cS,0.),3.); fwd*=exp(-den*1.0);
        float hue=clamp(s.b+(g.g-.5)*.35*near,0.,1.);
        vec3 tint=mix(vec3(1.,.88,.71),vec3(.62,.74,.88),smoothstep(.34,.60,hue)); tint=mix(tint,vec3(.98,.80,.60),smoothstep(.56,.80,g.b*.4+s.g*.6)*.6); tint*=mix(.55+.85*s3,.80+.45*s3,near);
        vec3 lum=k*sh*uSunColor*(.20+.80*uSunVis)*mix(1.,1.22,near)+fwd*uSunColor*vec3(1.,.80,.52)*uSunVis*.62*mix(.3,1.,sh);
        vec3 c=tint*lum*mix(1.,.95+.35*dt.r,near)*(1.-.30*vn);
        c+=tint*vec3(.010,.017,.036)*(1.+uEcl*.9); c+=tint*vec3(1.,.38,.14)*uEcl*(.60*pow(max(cS,0.),26.)+.05*pow(max(cS,0.),4.));
        c+=mix(vec3(1.),tint,.45)*spk*near*(1.+.9*vn)*(lum*1.7+vec3(.02,.035,.07)*(1.+uEcl))*(.35+.65*s.r);
        float arc=1.; if(uArc>.5){ vec3 q=vP/r; arc=smoothstep(.12,.55,q.z)*smoothstep(-.05,.45,d.z)*smoothstep(0.,.16,x)*smoothstep(.62,.18,q.x)*.85; c*=vec3(1.42,1.36,1.24); }
        gl_FragColor=vec4(c,al*occ*arc*smoothstep(1.,.78,x));${OUT} }`;
  const discMat = (N, a, b, rr, arc) => bgMat({ transparent: true, side: THREE.DoubleSide, uniforms: { uA: { value: a }, uB: { value: b }, uRN: { value: N }, uRR: { value: new THREE.Vector2(...rr) }, uArc: { value: arc } }, vertexShader: DV, fragmentShader: DF });
  const disc = (N0, rIn, rOut, arc) => { const n = 256, p = [], ix = [], a = new V3(1, 0, 0).cross(N0).normalize(), b = new V3().crossVectors(N0, a);
    for (let i = 0; i <= n; i++) { const t = i / n * 2 * PI; for (const r of [rIn * .999, rOut * 1.002]) { D0.copy(a).multiplyScalar(Math.cos(t) * r).addScaledVector(b, Math.sin(t) * r); p.push(D0.x, D0.y, D0.z); } if (i < n) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix);
    addBg(g, discMat(N0, a, b, [rIn, rOut], arc), 6); };
  disc(N0, ENV.ringIn, ENV.ringOut, 0); disc(ENV.archNormal, 2.95, 4.05, 1);
  // --- nappe de poussière à l'horizon local
  { const g = new THREE.CylinderGeometry(1, 1, 1.1, 64, 6, true);
    addBg(g, bgMat({ transparent: true, side: THREE.BackSide, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position*1e4,1.); }',
      fragmentShader: 'varying vec3 vD; uniform sampler2D uNz;' + DUST + /* glsl */`void main(){ vec3 d=normalize(vD); float az=atan(d.x,-d.z); float el=d.y;
        float t=dustTau(cameraPosition.y,d.y,16000.); float n=texture(uNz,vec2(az*.955,el*3.4+.2)).b*.9+texture(uNz,vec2(az*3.183,el*13.)).r*.7; t*=mix(1.,.30+n*.85,exp(-abs(el)*9.));
        float a=1.-exp(-t); a*=smoothstep(.55,.35,abs(vD.y)); gl_FragColor=vec4(dustColor(d)*a,a*.86);${OUT} }` }), 7); }

  mark('fond');
  precompile(); mark('compile');
  // ================================================================ géométries fracturées
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function clip(faces, n, d, tag) { const out = [], cap = [];
    for (const f of faces) { const P = f.p, q = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], da = dot3(n, a) - d, db = dot3(n, b) - d; if (da <= 0) q.push(a); if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db), c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; q.push(c); cap.push(c); } } if (q.length > 2) out.push({ p: q, n: f.n, tag: f.tag }); }
    if (cap.length > 5) { const c = [0, 0, 0]; for (const p of cap) { c[0] += p[0] / cap.length; c[1] += p[1] / cap.length; c[2] += p[2] / cap.length; }
      const u = Math.abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0], tx = cross(u, n), l = Math.hypot(...tx); tx[0] /= l; tx[1] /= l; tx[2] /= l; const ty = cross(n, tx);
      const s = cap.map(p => ({ p, a: Math.atan2((p[0] - c[0]) * ty[0] + (p[1] - c[1]) * ty[1] + (p[2] - c[2]) * ty[2], (p[0] - c[0]) * tx[0] + (p[1] - c[1]) * tx[1] + (p[2] - c[2]) * tx[2]) })).sort((a, b) => a.a - b.a);
      const r = []; for (const e of s) { const L = r[r.length - 1]; if (!L || Math.hypot(L[0] - e.p[0], L[1] - e.p[1], L[2] - e.p[2]) > 1e-4) r.push(e.p); }
      if (r.length > 1 && Math.hypot(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1], r[0][2] - r[r.length - 1][2]) < 1e-4) r.pop();
      if (r.length > 2) out.push({ p: r, n, tag }); }
    return out; }
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const cube = s => { const f = []; for (let a = 0; a < 3; a++) for (const g of [-1, 1]) { const n = [0, 0, 0]; n[a] = g; const u = (a + 1) % 3, v = (a + 2) % 3, P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { const p = [0, 0, 0]; p[a] = g * s; p[u] = x * s; p[v] = y * s; return p; }); if (g < 0) P.reverse(); f.push({ p: P, n, tag: 0 }); } return f; };
  function rockSpec(seed, nh, nc, ell) { const r = rng(seed), hull = [], gs = () => r() + r() + r() - 1.5;
    for (let i = 0; i < nh; i++) { const n = [gs(), gs(), gs()], l = Math.hypot(...n) || 1; n[0] /= l; n[1] /= l; n[2] /= l; hull.push([n, Math.hypot(n[0] * ell[0], n[1] * ell[1], n[2] * ell[2]) * (.74 + .26 * r())]); }
    // couche de clivage : graines comprimées suivant un axe incliné
    const ax = [gs() * .5, 1, gs() * .5], l = Math.hypot(...ax); ax[0] /= l; ax[1] /= l; ax[2] /= l; const kk = 1.5 + r() * 1.3, seeds = [];
    while (seeds.length < nc) { const p = [(r() * 2 - 1) * ell[0], (r() * 2 - 1) * ell[1], (r() * 2 - 1) * ell[2]]; if (hull.every(h => dot3(h[0], p) < h[1] * 1.02)) seeds.push(p); }
    return { hull, seeds, ax, kk, r }; }
  function build(spec, mode) { // mode 0 complet, 1 sans faces enfouies, 2 enveloppe
    const { hull, seeds, ax, kk } = spec, r = rng(seeds.length * 31 + hull.length), cells = [];
    const depthOf = p => { let m = 9; for (const h of hull) m = Math.min(m, h[1] - dot3(h[0], p)); return m; };
    if (mode === 2 || seeds.length < 2) { let f = cube(1.6); for (const h of hull.slice(0, 13)) f = clip(f, h[0], h[1], 0); cells.push([f, [0, 0, 0]]); }
    else for (let i = 0; i < seeds.length; i++) { const rem = r(), sh = [r() - .5, r() - .5, r() - .5], amt = r(); const s = seeds[i]; if (rem < (seeds.length > 20 ? .20 : .12) && depthOf(s) < (seeds.length > 20 ? .30 : .16)) continue;
      let f = cube(1.6); for (const h of hull) f = clip(f, h[0], h[1], 0);
      const sq = kk * kk - 1; for (let j = 0; j < seeds.length && f.length; j++) if (j !== i) { const t = seeds[j], dv = [t[0] - s[0], t[1] - s[1], t[2] - s[2]], pa = dot3(dv, ax); const n = [dv[0] + ax[0] * pa * sq, dv[1] + ax[1] * pa * sq, dv[2] + ax[2] * pa * sq], L = Math.hypot(...n); n[0] /= L; n[1] /= L; n[2] /= L; const m = [(t[0] + s[0]) / 2, (t[1] + s[1]) / 2, (t[2] + s[2]) / 2]; f = clip(f, n, dot3(n, m) - .004 - .010 * amt, 1); }
      if (f.length > 3) { { const cc = [0, 0, 0]; let nv = 0; const vs = []; for (const q of f) for (const p of q.p) { cc[0] += p[0]; cc[1] += p[1]; cc[2] += p[2]; nv++; vs.push(p); } cc[0] /= nv; cc[1] /= nv; cc[2] /= nv; const NC = seeds.length > 20 ? (mode ? 0 : 6) : 13;
          for (let c = 0; c < NC; c++) { const v = vs[Math.floor(r() * vs.length)], n = [v[0] - cc[0] + (r() - .5) * .30, v[1] - cc[1] + (r() - .5) * .30, v[2] - cc[2] + (r() - .5) * .30], L = Math.hypot(...n) || 1; n[0] /= L; n[1] /= L; n[2] /= L; let mx = -9; for (const q of f) for (const p of q.p) mx = Math.max(mx, dot3(n, p)); const c0 = dot3(n, cc); f = clip(f, n, c0 + (mx - c0) * (.80 + .17 * r()), 0); } }
        const o = amt * .045, L = Math.hypot(...s) || 1; cells.push([f, [s[0] / L * o * .6 + sh[0] * o, s[1] / L * o * .6 + sh[1] * o, s[2] / L * o * .6 + sh[2] * o]]); } }
    const cull = seeds.length > 20 ? .09 : .16;
    if (mode < 2 && cells.length > 1) { let f = cube(1.6); for (const h of hull) f = clip(f, h[0], h[1] - (mode ? cull + .015 : seeds.length > 20 ? .20 : .27), 1); cells.push([f, [0, 0, 0]]); }
    const pos = [], nor = [], uv = [], inf = []; let maxR = 0;
    for (const [f, o] of cells) for (const { p, n, tag } of f) { const c = [0, 0, 0]; for (const q of p) for (let a = 0; a < 3; a++) c[a] += q[a] / p.length;
      const dc = depthOf(c); if (mode === 1 && dc > cull && f !== cells[cells.length - 1][0]) continue; const fr = r();
      const u = Math.abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0], tx = cross(u, n), l = Math.hypot(...tx); tx[0] /= l; tx[1] /= l; tx[2] /= l; const ty = cross(n, tx);
      let e = 9; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], x = cross(ab, ac); e = Math.min(e, Math.hypot(...x) / (Math.hypot(...ab) || 1)); }
      const put = (q, ed) => { const w = [q[0] + o[0], q[1] + o[1], q[2] + o[2]], v = [q[0] - c[0], q[1] - c[1], q[2] - c[2]]; maxR = Math.max(maxR, Math.hypot(...w)); pos.push(...w); nor.push(...n); uv.push(dot3(v, tx), dot3(v, ty)); inf.push(ed, Math.max(0, depthOf(q)), fr + (tag ? 1 : 0)); };
      if (mode === 2) for (let i = 1; i < p.length - 1; i++) { put(p[0], .05); put(p[i], .05); put(p[i + 1], .05); }
      else for (let i = 0; i < p.length; i++) { put(c, e); put(p[i], 0); put(p[(i + 1) % p.length], 0); } }
    return { pos, nor, uv, inf, maxR }; }
  function geom(d, k, cap) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(d.pos.map(x => x * k)), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(d.nor), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(d.uv.map(x => x * k)), 2)); g.setAttribute('aInfo', new THREE.BufferAttribute(new Float32Array(d.inf), 3));
    const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iPos', a); g.setAttribute('iRot', b); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new V3(), 1e6); return g; }

  // ================================================================ matériau glace
  const ICEV = /* glsl */`
  #include <common>
  #include <shadowmap_pars_vertex>
  attribute vec3 aInfo; attribute vec4 iPos,iRot; uniform float uTime;
  varying vec3 vW,vI; varying vec2 vUv; flat varying vec3 vN,vT; flat varying vec2 vS;
  vec3 rot(vec3 v,vec3 k,float c,float s){ return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c); }
  void main(){ float S=iPos.w; float an=iRot.w*6.2831853*7.+uTime*(.05+.55*fract(iRot.w*13.7))/(1.+S*.16)*(fract(iRot.w*5.)<.5?-1.:1.); float c=cos(an),s=sin(an);
    vec3 n=normal, t=normalize(cross(abs(n.y)<.9?vec3(0,1,0):vec3(1,0,0),n)); vec3 p=rot(position,iRot.xyz,c,s)*S+iPos.xyz; vN=rot(n,iRot.xyz,c,s); vT=rot(t,iRot.xyz,c,s); vW=p; vI=aInfo; vUv=uv; vS=vec2(S,fract(iRot.w*91.7));
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      vDirectionalShadowCoord[0]=directionalShadowMatrix[0]*vec4(p+vN*.05,1.);
    #endif
  }`;
  const ICEF = /* glsl */`
  #include <common>
  #include <packing>
  #include <lights_pars_begin>
  #include <shadowmap_pars_fragment>
  varying vec3 vW,vI; varying vec2 vUv; flat varying vec3 vN,vT; flat varying vec2 vS;
  uniform sampler2D uIce,uNz; uniform samplerCube uSky; uniform vec3 uPDir; uniform float uPlanetLit;
  ${DUST}
  void main(){
    vec3 E=cameraPosition-vW; float dist=length(E); vec3 V=E/dist, L=uSunDir; float S=vS.x; vec3 N0=normalize(vN),T=normalize(vT),B=cross(N0,T);
    float fr=fract(vI.z), inner=step(1.,vI.z); vec2 off=vec2(fr*7.3,fr*3.1+vS.y);
    float f2=clamp(S*.20,1.6,26.); vec2 u1=vUv*.62*max(1.,S*.035)+off,u2=vUv*f2+off.yx;
    vec4 a=texture(uIce,u1),b=texture(uIce,u2); vec4 nn=texture(uNz,vUv*.45+off);
    vec2 g=(a.yz-.5)*1.25+(b.yz-.5)*1.15;
    #ifdef NEAR
    vec4 e=texture(uIce,vUv*f2*5.3+off); float nf=exp(-dist*.006*4./max(S*.2,1.)); g+=(e.yz-.5)*.9*nf;
    #else
    vec4 e=b;
    #endif
    float bw=.030+.02*nn.r; float bev=1.-smoothstep(0.,bw,vI.x+(b.r-.5)*.035);
    vec3 N=normalize(N0+T*g.x+B*g.y+(T*vUv.x+B*vUv.y)/(length(vUv)+.05)*bev*.8);
    float ndv=max(dot(N,V),0.),ndl=dot(N,L); float n0l=dot(N0,L);
    float ao=exp(-vI.y*3.2)*(.62+.38*smoothstep(.25,.62,a.r)); 
    // matière
    float dirt=smoothstep(.36,.62,nn.r+(.5-a.r)*.55+(b.r-.5)*.25-inner*.10+(vS.y-.5)*.22);
    float frost=clamp(bev*.9+smoothstep(.52,.72,nn.g+(b.r-.5)*.5)*.55,0.,1.);
    vec3 iceC=mix(vec3(.22,.275,.32),vec3(.42,.47,.51),a.r); iceC=mix(iceC,vec3(.20,.30,.37),inner*.4);
    vec3 alb=mix(iceC,vec3(.115,.098,.088),dirt*.86); alb=mix(alb,vec3(.62,.66,.70),frost*(1.-dirt*.65)*.75); alb*=.62+.62*fr; float strat=smoothstep(.35,.65,texture(uNz,vec2(dot(vUv,vec2(.13,.05)),dot(vUv,vec2(-.7,2.1)))+fr).b); alb*=.72+.42*strat; float clear=(1.-dirt)*(1.-frost*.8);
    float sh=1.;
    #if defined(NEAR) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      DirectionalLightShadow ds=directionalLightShadows[0]; sh=getShadow(directionalShadowMap[0],ds.shadowMapSize,ds.shadowIntensity,ds.shadowBias,ds.shadowRadius,vDirectionalShadowCoord[0]);
    #endif
    vec3 sun=uSunColor*uSunVis*2.0*sh; float dif=max(ndl,0.)*smoothstep(-.05,.12,n0l);
    float back=max(dot(-V,L),0.);
    vec3 col=alb*sun*dif*(.45+.55*ao);
    // ambiance : bleu nuit, clair de planète, poussière éclairée
    float pw=max(dot(N,uPDir)*.6+.4,0.); vec3 amb=vec3(.020,.030,.054)*(.75+.45*N.y)*(1.+uEcl*1.8)+vec3(.115,.078,.050)*pw*pw*uPlanetLit+vec3(.050,.095,.190)*pw*pw*uEcl+vec3(.030,.018,.012)*max(-N.y,0.)*uSunVis;
    col+=alb*amb*ao*2.1; col+=vec3(.70,.80,.86)*sun*back*(bev*.085+pow(1.-max(dot(N0,V),0.),4.)*.16)*(1.-dirt*.4);
    // diffusion translucide
    float thin=exp(-vI.x*7.)*.55+pow(1.-ndv,2.2)*.75;
    vec3 Vt=vec3(dot(V,T),dot(V,B),dot(V,N0)); 
    #ifdef NEAR
    vec4 dp=texture(uIce,u1*1.55-Vt.xy/(Vt.z+.35)*.10); float vein=smoothstep(.38,.60,dp.r*.5+b.r*.5)*(.55+.9*e.r);
    #else
    float vein=a.r;
    #endif
    float wrap=pow(clamp((-n0l+.55)/1.55,0.,1.),1.5);
    float tr=(back*back*1.25+.14)*thin*(.35+1.1*vein)*wrap+max(ndl+.35,0.)*.05*vein;
    col+=mix(vec3(.18,.275,.33),vec3(.70,.79,.83),thin*vein)*tr*clear*sun*(.35+.65*ao)*.95;
    col+=vec3(.09,.12,.14)*vein*clear*pw*.05*uPlanetLit;
    // spéculaire + reflets
    vec3 H=normalize(V+L); float ndh=max(dot(N,H),0.); float gl=mix(420.,26.,clamp(frost+dirt,0.,1.)); float F=.02+.98*pow(1.-max(dot(V,H),0.),5.); float Fv=.025+.6*pow(1.-ndv,5.);
    float sp=pow(ndh,gl)*(gl+8.)*.04*F; col+=sun*min(sp,14.)*smoothstep(-.02,.1,n0l)*(1.-dirt*.75);
    vec3 Rr=reflect(-V,N); vec3 rf=textureLod(uSky,Rr,3.).rgb*1.6+vec3(.55,.38,.25)*smoothstep(.84,.95,dot(Rr,uPDir))*uPlanetLit*.8; col+=rf*Fv*ao*(1.-dirt*.7)*1.3;
    // paillettes
    #ifdef NEAR
    float gk=fract(e.a*9.+dot(H,vec3(37.,51.,43.))*.55); float spk=smoothstep(.985,1.,gk)*step(.55,e.a)*nf*(1.-dirt*.6); col+=sun*spk*(.25+pow(ndh,6.)*3.)*max(n0l+.2,0.)*1.1;
    #endif
    col+=vec3(1.,.36,.12)*uEcl*.50*pow(1.-max(dot(N0,V),0.),3.)*(.4+.6*ao)*pow(max(dot(-V,L)*.5+.5,0.),6.);
    #if NUM_POINT_LIGHTS > 0
    { vec3 vp=(viewMatrix*vec4(vW,1.)).xyz,vn=mat3(viewMatrix)*N; IncidentLight il;
      #pragma unroll_loop_start
      for(int i=0;i<NUM_POINT_LIGHTS;i++){ getPointLightInfo(pointLights[i],vp,il); col+=il.color*(alb*max(dot(vn,il.direction),0.)*.32+vec3(.10,.22,.30)*clear*.10); }
      #pragma unroll_loop_end
    }
    #endif
    float tau=dustTau(cameraPosition.y,-V.y,dist); float fg=1.-exp(-tau); col=mix(col,dustColor(-V),fg);
    gl_FragColor=vec4(col,1.);
    ${OUT}
  }`;
  const iceMat = near => { const m = new THREE.ShaderMaterial({ lights: true, defines: near ? { NEAR: 1 } : {}, vertexShader: ICEV, fragmentShader: ICEF, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...G } }); return m; };
  const matNear = iceMat(true), matFar = iceMat(false);
  const matDepth = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime }, vertexShader: '#undef USE_SHADOWMAP\n' + ICEV.replace('#include <shadowmap_pars_vertex>', ''), fragmentShader: '#include <common>\n#include <packing>\nvoid main(){ gl_FragColor=vec4(1.); }' });

  // variantes
  const NV = 4, NH = 2, lods = [];   // lods[k] = { geo, n, cap }
  const ells = [[1, .62, .78], [.72, .55, 1], [.9, .8, .7], [1, .42, .66]];
  const addLod = (d, k, cap, mat, shadow) => { const g = geom(d, k, cap), m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = !!shadow; scene.add(m); const o = { g, m, n: 0, cap, p: g.attributes.iPos.array, r: g.attributes.iRot.array }; lods.push(o); return o; };
  const L0 = [], L1 = [], L2 = [], LH = [], LHm = [], obsLods = []; const specs = [];
  for (let v = 0; v < NV; v++) { const s = rockSpec(100 + v * 17, 17, 9 + v, ells[v]); const d = build(s, 0), k = 1 / d.maxR; specs.push([d, k]); L0.push(addLod(d, k, 500, matNear, true)); L1.push(addLod(build(s, 1), k, 1400, matFar)); }
  for (let v = 0; v < 2; v++) { const s = rockSpec(100 + v * 34, 17, 1, ells[v * 2]); const d = build(s, 2); L2.push(addLod(d, 1 / d.maxR, 5000, matFar)); }
  for (let v = 0; v < NH; v++) { const s = rockSpec(900 + v * 13, 26, 46, v ? [1, .5, .72] : [.7, 1, .62]); const d = build(s, 0), k = 1 / d.maxR; LH.push(addLod(d, k, 120, matNear, true)); LHm.push(addLod(build(s, 1), k, 400, matFar)); }

  mark('geometries');
  // ================================================================ placement
  const rail = [], fr = railAt(0), step = .4; for (let t = 0; t <= 160; t += step) { railAt(t, fr); const sl = SLALOMS.some(s => t > s[0] - .5 && t < s[1] + .5); rail.push(fr.pos.x, fr.pos.y, fr.pos.z, sl ? 27 : 62); }
  const RL = rail.length;
  const railClear = (x, y, z, r) => { for (let i = 0; i < RL; i += 4) { const dx = x - rail[i], dy = y - rail[i + 1], dz = z - rail[i + 2], c = rail[i + 3] + r + 6; if (dx * dx + dy * dy + dz * dz < c * c) return false; } return true; };
  const okPos = (x, y, z, r) => { if (Math.hypot(x, y, z) < CITY.clear + r) return false; if (Math.hypot(x - BOSS_POS.x, y - BOSS_POS.y, z - BOSS_POS.z) < (r > 6 ? 950 : 560) + r) return false;
    if (Math.abs(x) < 750 && z < -4300 && y > -160 - r * .2 && r > 6 && y + r > -60) return false; if (Math.hypot(x, y - 240, z + 3050) < 330 + r) return false; return railClear(x, y, z, r); };
  const B = [], rr = rng(2024), gaussR = () => (rr() + rr() + rr() + rr() - 2) * .87, lap = () => { const u = rr(); return (rr() < .5 ? -1 : 1) * -Math.log(1 - u * .985); };
  const push = (x, y, z, r, hero) => { const ax = D0.set(gaussR(), gaussR(), gaussR()).normalize(); B.push(x, y, z, r, ax.x, ax.y, ax.z, rr(), hero ? 1 : 0); };
  const pw = (a, b, e) => { const u = rr(); return Math.pow(Math.pow(a, -e) * (1 - u) + Math.pow(b, -e) * u, -1 / e); };
  const near = (n, r0, r1, e, spread, H, yk) => { for (let i = 0, g = 0; i < n && g < n * 6; g++) { const sl = rr() < .55, S = SLALOMS[rr() < .6 ? 0 : 1], t = sl ? lerp(S[0] - 2, S[1] + 2, rr()) : rr() * 160; railAt(t, fr); const r = pw(r0, r1, e), a = rr() * 2 * PI, q = 24 + r + Math.abs(gaussR()) * spread * (sl ? .6 : 1); const x = fr.pos.x + Math.cos(a) * q, z = fr.pos.z + Math.sin(a) * q, y = fr.pos.y * yk * (rr() < .5 ? 1 : .2) + lap() * H; if (!okPos(x, y, z, r)) continue; push(x, y, z, r); i++; } };
  near(3300, .7, 5, 1.5, 230, 32, .8); near(1300, 4, 16, 1.6, 620, 60, .6);
  const wide = (n, r0, r1, e, H, hero) => { for (let i = 0, g = 0; i < n && g < n * 6; g++) { const x = lerp(-6500, 8500, rr()), z = lerp(-10500, 5500, rr()), r = pw(r0, r1, e), y = lap() * H - 12; if (!okPos(x, y, z, r)) continue; push(x, y, z, r, hero); i++; } };
  wide(4200, 5, 30, 1.7, 62); wide(700, 26, 70, 1.8, 95, true); wide(110, 65, 150, 1.6, 120, true);
  // grands blocs frôlés + arches
  { let k = 0; for (const [a, b] of SLALOMS) for (let t = a + 2; t < b - 1; t += 2.35, k++) { railAt(t, fr); const r = 30 + rr() * 52, sd = k % 2 ? 1 : -1, up = (rr() - .45) * 46; let q = 27 + r * .93; let x, y, z; for (let j = 0; j < 12; j++) { D0.copy(fr.pos).addScaledVector(fr.right, sd * q).addScaledVector(fr.up, up); x = D0.x; y = D0.y; z = D0.z; if (railClear(x, y, z, r * .93)) break; q += 7; } push(x, y, z, r, true); }
    for (const t of [46.5, 57, 114.5]) { railAt(t, fr); for (const [dx, dy, r] of [[-78, -8, 44], [80, 4, 47], [8, 84, 50]]) { D0.copy(fr.pos).addScaledVector(fr.right, dx).addScaledVector(fr.up, dy); if (railClear(D0.x, D0.y, D0.z, r * .9)) push(D0.x, D0.y, D0.z, r, true); } } }
  const BN = B.length / 9, BF = new Float32Array(B), pick = new Uint8Array(BN); for (let i = 0; i < BN; i++) pick[i] = Math.floor(BF[i * 9 + 7] * 997) % 4;

  // --- obstacles du slalom
  const obstacles = [], oRot = []; { const PT = [[7.5, 1], [-8, -1.5], [2, 5.5], [9, -3], [-6.5, 3.5], [-1, -5.5], [-10, 1], [5, 4], [10, 0], [-3, 6], [-7.5, -4], [6, -5]]; let k = 0;
    for (const [a, b] of SLALOMS) for (let t = a + 1.2; t < b - .4; t += 1.1, k++) { railAt(t, fr); const q = PT[k % PT.length]; D0.copy(fr.pos).addScaledVector(fr.right, q[0] + (rr() - .5) * 2).addScaledVector(fr.up, q[1] + (rr() - .5) * 1.6); obstacles.push({ x: D0.x, y: D0.y, z: D0.z, r: 3.4 + rr() * 3.4, alive: true }); D0.set(gaussR(), gaussR(), gaussR()).normalize(); oRot.push(D0.x, D0.y, D0.z, rr()); } }
  for (let v = 0; v < NV; v++) { const o = addLod(specs[v][0], specs[v][1], 16, matNear, true); o.m.castShadow = true; o.m.customDepthMaterial = matDepth; obsLods.push(o); lods.pop(); }
  function writeObstacles() { for (const o of obsLods) o.n = 0; for (let i = 0; i < obstacles.length; i++) { const o = obsLods[i % NV], b = obstacles[i], j = o.n++ * 4; o.p[j] = b.x; o.p[j + 1] = b.y; o.p[j + 2] = b.z; o.p[j + 3] = b.alive ? b.r * 1.12 : 0; o.r.set(oRot.slice(i * 4, i * 4 + 4), j); } for (const o of obsLods) { o.g.instanceCount = o.n; o.g.attributes.iPos.needsUpdate = o.g.attributes.iRot.needsUpdate = true; } }
  writeObstacles();
  function shatter(i) { const b = obstacles[i]; if (!b) return; b.alive = false; const o = obsLods[i % NV]; o.p[Math.floor(i / NV) * 4 + 3] = 0; o.g.attributes.iPos.needsUpdate = true; }
  function resetObstacles() { for (const b of obstacles) b.alive = true; writeObstacles(); }

  // --- poussière de glace lointaine (points)
  { const n = 5200, p = new Float32Array(n * 3), a = new Float32Array(n * 2), v = rng(31); for (let i = 0; i < n; i++) { const t = v() * 160; railAt(t, fr); const q = Math.pow(v(), .8) * (i % 3 ? 900 : 4000), an = v() * 2 * PI; let y = (v() < .5 ? -1 : 1) * -Math.log(1 - v() * .98) * 95; let x = fr.pos.x + Math.cos(an) * q, z = fr.pos.z + Math.sin(an) * q; if (Math.hypot(x, y, z) < 700 || !railClear(x, y, z, -20)) y -= 90; p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; a[i * 2] = .08 + Math.pow(v(), 5) * .5; a[i * 2 + 1] = v(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(a, 2));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: G,
      vertexShader: DUST + /* glsl */`attribute vec2 aS; uniform float uPx,uTime; varying vec4 vC; void main(){ vec4 q=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*q; float d=length(q.xyz); float px=aS.x*900.*uPx/max(d,1.); float s=clamp(px,1.4*uPx,5.*uPx); gl_PointSize=s+2.; float cov=min(px*px/(s*s)*1.8,1.);
        vec3 D=normalize(position-cameraPosition); float c=max(dot(D,uSunDir),0.); float gl=pow(.5+.5*sin(uTime*(.6+3.*aS.y)+aS.y*300.),24.); float far=exp(-d/2600.)*smoothstep(6.,40.,d);
        vC=vec4(uSunColor*uSunVis*(.22+gl*1.1+.5*c*c*c)+vec3(.03,.05,.10)*(1.+uEcl),max(cov,.07)*far); }`,
      fragmentShader: /* glsl */`varying vec4 vC; void main(){ vec2 p=gl_PointCoord*2.-1.; float k=exp(-dot(p,p)*3.2)*smoothstep(1.,.7,length(p)); gl_FragColor=vec4(vC.rgb*vC.a*k,1.);${OUT} }` }));
    m.frustumCulled = false; m.renderOrder = 5; scene.add(m); }

  mark('placement');
  // ================================================================ soleil
  const sunLight = new THREE.DirectionalLight(0xffffff, ENV.sunIntensity); sunLight.castShadow = true; { const s = sunLight.shadow; s.mapSize.set(1024, 1024); const c = s.camera; c.left = c.bottom = -35; c.right = c.top = 35; c.near = 1; c.far = 260; s.bias = -.0006; s.normalBias = .03; s.radius = 1; }
  scene.add(sunLight, sunLight.target);
  const focus = new V3(), sx = new V3(), sy = new V3(), YY = new V3(0, 1, 0);
  function placeLight() { const d = U.uSunDir.value; sx.crossVectors(YY, d).normalize(); sy.crossVectors(d, sx); const q = 70 / 1024; const a = focus.dot(sx), b = focus.dot(sy);
    sunLight.target.position.copy(focus).addScaledVector(sx, Math.round(a / q) * q - a).addScaledVector(sy, Math.round(b / q) * q - b); sunLight.position.copy(sunLight.target.position).addScaledVector(d, 130); sunLight.updateMatrixWorld(); sunLight.target.updateMatrixWorld(); }
  function followShadow(v) { focus.copy(v); placeLight(); }

  const refC = new V3(0, 225, -3000), pd = PLANET.center.clone().sub(refC), thR = Math.asin(PLANET.radius / pd.length()); pd.normalize();
  const pu = new V3().crossVectors(pd, YY).normalize(), pv = new V3().crossVectors(pu, pd); // droite, haut
  const S0 = new V3(Math.sin(23 * DEG) * Math.cos(24 * DEG), Math.sin(24 * DEG), -Math.cos(23 * DEG) * Math.cos(24 * DEG)), th0 = Math.acos(S0.dot(pd)), al0 = Math.atan2(S0.dot(pv), S0.dot(pu));
  const PL0 = new V3(.80, .42, .30).normalize(), cW = new THREE.Color(1, .93, .82), cR = new THREE.Color(1, .42, .16), cB = new THREE.Color(.34, .50, 1);
  let sunP = 0; const camP = new V3(), tmp = new V3(), q4 = new THREE.Vector4(), sz = new THREE.Vector2();
  const sunScreen = { x: 0, y: 0, vis: 1 };
  function applySun() { const p = sunP; let th, al;
    if (p <= 1) { th = lerp(th0, thR - 4.6 * DEG, smooth(0, 1, p)); al = lerp(al0, al0 + .06, p); } else { th = lerp(thR - 4.6 * DEG, thR + 5.2 * DEG, smooth(0, 1, p - 1)); al = al0 + .06 + (p - 1) * .10; }
    U.uSunDir.value.copy(pd).multiplyScalar(Math.cos(th)).addScaledVector(pu, Math.sin(th) * Math.cos(al)).addScaledVector(pv, Math.sin(th) * Math.sin(al)).normalize();
    // visibilité réelle depuis la caméra
    tmp.copy(PLANET.center).sub(camP); const D = tmp.length(); tmp.multiplyScalar(1 / D); const an = Math.acos(clamp(tmp.dot(U.uSunDir.value), -1, 1)) - Math.asin(PLANET.radius / D);
    const vis = smooth(-ENV.sunRadius, ENV.sunRadius, an); U.uSunVis.value = vis;
    const low = smooth(-1 * DEG, 3.2 * DEG, an); U.uSunColor.value.copy(cR).lerp(cW, low);
    const e = p < .02 ? 0 : (1 - smooth(-.6 * DEG, 5 * DEG, an)); G.uEcl.value = e;
    G.uDia.value = smooth(-1.1 * DEG, -.1 * DEG, an) * (1 - smooth(.5 * DEG, 3.4 * DEG, an));
    const k = p <= 1 ? smooth(0, .85, p) : 1 - .88 * smooth(1.3, 2, p); G.uPL.value.copy(PL0).lerp(U.uSunDir.value, k).normalize();
    G.uPlanetLit.value = lerp(1, .07, k * k) * lerp(.35, 1, vis);
    sunLight.color.copy(cB).lerp(U.uSunColor.value, vis); sunLight.intensity = lerp(1.15, ENV.sunIntensity, vis); scene.environmentIntensity = lerp(1, .85, e); placeLight(); }
  function setSun(p) { sunP = clamp(p, 0, 2); applySun(); }

  // ================================================================ image par image
  function update(dt, t, camera) {
    camera.updateMatrixWorld(); camP.setFromMatrixPosition(camera.matrixWorld); applySun(); G.uPDir.value.copy(PLANET.center).sub(camP).normalize();
    renderer.getDrawingBufferSize(sz); G.uPx.value = Math.max(.6, sz.y / 1080);
    const m = camera.matrixWorld.elements, fx = -m[8], fy = -m[9], fz = -m[10], cx = camP.x, cy = camP.y, cz = camP.z;
    const hv = Math.tan(camera.fov * DEG * .5), hd = Math.atan(hv * Math.hypot(1, camera.aspect)), ct = Math.cos(hd), st = Math.sin(hd), foc = 540 / hv;
    for (let i = 0; i < lods.length; i++) lods[i].n = 0;
    for (let i = 0; i < BN; i++) { const j = i * 9, x = BF[j] - cx, y = BF[j + 1] - cy, z = BF[j + 2] - cz, r = BF[j + 3]; const d2 = x * x + y * y + z * z, d = Math.sqrt(d2); const px = r * foc / (d + .01); if (px < .75) continue;
      const a = x * fx + y * fy + z * fz; const b = Math.sqrt(Math.max(d2 - a * a, 0)); if (b * ct - a * st > r) continue;
      const h = BF[j + 8] === 1, v = pick[i]; const o = px < 7 ? L2[v & 1] : h ? (px > 60 ? LH[v & 1] : LHm[v & 1]) : (px > 42 ? L0[v] : L1[v]); if (o.n >= o.cap) continue; const k = o.n++ * 4;
      o.p[k] = BF[j]; o.p[k + 1] = BF[j + 1]; o.p[k + 2] = BF[j + 2]; o.p[k + 3] = r; o.r[k] = BF[j + 4]; o.r[k + 1] = BF[j + 5]; o.r[k + 2] = BF[j + 6]; o.r[k + 3] = BF[j + 7]; }
    for (let i = 0; i < lods.length; i++) { const o = lods[i], p = o.g.attributes.iPos, q = o.g.attributes.iRot; o.g.instanceCount = o.n; o.m.visible = o.n > 0; if (o.n) { p.clearUpdateRanges(); p.addUpdateRange(0, o.n * 4); p.needsUpdate = true; q.clearUpdateRanges(); q.addUpdateRange(0, o.n * 4); q.needsUpdate = true; } }
    // soleil à l'écran
    const s = U.uSunDir.value; tmp.copy(s).multiplyScalar(1000).add(camP); q4.set(tmp.x, tmp.y, tmp.z, 1).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix);
    if (q4.w > 0) { sunScreen.x = q4.x / q4.w; sunScreen.y = q4.y / q4.w; const e = Math.max(Math.abs(sunScreen.x), Math.abs(sunScreen.y)); sunScreen.vis = U.uSunVis.value * (1 - smooth(1.05, 1.6, e)); } else sunScreen.vis = 0;
  }

  // ---------------------------------------------------------------- reflets d'environnement
  setSun(0); mark('avantCuisson'); runBakes(); mark('cuisson');
  { const t = new THREE.WebGLRenderTarget(4, 4), c = new THREE.PerspectiveCamera(90, 1, 200, 600000); const o = renderer.getRenderTarget(); renderer.setRenderTarget(t); renderer.render(bgScene, c); renderer.setRenderTarget(o); t.dispose(); mark('fondPret'); }
  const pm = new THREE.PMREMGenerator(renderer); const envMap = pm.fromScene(bgScene, 0, 200, 600000, { size: 128 }).texture; pm.dispose(); scene.environment = envMap; mark('pmrem');

  return { update, setSun, sunLight, followShadow, envMap, obstacles, shatter, resetObstacles, sunScreen, G, prof, stats: () => ({ blocs: BN, dessines: lods.map(o => o.n), tris: Math.round(lods.reduce((s, o) => s + o.n * o.g.attributes.position.count / 3, 0)) }) };
}
