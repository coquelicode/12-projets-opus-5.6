// Effets : explosions, tirs, glace, rayon, agonie du géant. API : voir CONTRAT.md.
// Principe : particules SANS ÉTAT. Chaque instance est écrite une fois à la naissance (anneau de tampons), tout le
// mouvement est analytique dans le vertex shader. Le feu vient d'un atlas (flipbook) calculé au démarrage par
// marche dans un volume de bruit : R opacité, G température, BA normale -> éclairage directionnel réel.
import * as THREE from 'three';
import { U, rng, clamp, smooth, NOISE } from './shared.js';

const TILE = 320, COLS = 8, ROWS = 6, FRAMES = 16; // 3 variantes x 16 images : 0,1 feu ; 2 fumée filandreuse
const FAR = -1e6;

// ------------------------------------------------------------------ précalcul
const FSV = 'out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
function bake(renderer) {
  const cam = new THREE.Camera(), sc = new THREE.Scene();
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const mesh = new THREE.Mesh(tri); mesh.frustumCulled = false; sc.add(mesh);
  const oldRT = renderer.getRenderTarget(), oldAC = renderer.autoClear; renderer.autoClear = false;
  const mk = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FSV, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending });

  const GN = /* glsl */`
  vec3 hg(vec3 p,float per){ p=mod(p,per); p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5453)*2.-1.; }
  float gn(vec3 x,float per){ vec3 i=floor(x),f=x-i,u=f*f*f*(f*(f*6.-15.)+10.);
    #define G(a) dot(hg(i+a,per),f-a)
    return mix(mix(mix(G(vec3(0,0,0)),G(vec3(1,0,0)),u.x),mix(G(vec3(0,1,0)),G(vec3(1,1,0)),u.x),u.y),
               mix(mix(G(vec3(0,0,1)),G(vec3(1,0,1)),u.x),mix(G(vec3(0,1,1)),G(vec3(1,1,1)),u.x),u.y),u.z); }`;
  // volume de bruit périodique : R fbm, G crêtes, B fbm décalé, A crêtes fines
  const N3 = 64;
  const vol = new THREE.WebGL3DRenderTarget(N3, N3, N3, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false });
  vol.texture.wrapS = vol.texture.wrapT = vol.texture.wrapR = THREE.RepeatWrapping; vol.texture.minFilter = vol.texture.magFilter = THREE.LinearFilter;
  const mv = mk(`precision highp float; in vec2 vUv; out vec4 o; uniform float uZ; uniform int uN; ${GN}
  void main(){ vec3 p=vec3(vUv,uZ); vec4 s=vec4(0.);
    for(int i=0;i<uN;i++){ int j=i&3; bool b=i>3; float f=float(4<<j), a=1./float(2<<j); float n=gn(p*f+(b?vec3(13.,7.,29.):vec3(0.)),f), rd=1.-min(abs(n)*2.6,1.);
      if(b){ s.z+=a*n; if(j>0) s.w+=a*2.*rd; } else { s.x+=a*n; s.y+=a*rd; } }
    o=vec4(s.x*1.05+.5, s.y/.9375, s.z*1.05+.5, s.w/.875); }`, { uZ: { value: 0 }, uN: { value: 8 } });
  mesh.material = mv;
  for (let i = 0; i < N3; i++) { mv.uniforms.uZ.value = (i + .5) / N3; renderer.setRenderTarget(vol, i); renderer.render(sc, cam); }

  // petit bruit 2D répétable (détail, rayon)
  const n2 = new THREE.WebGLRenderTarget(256, 256, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const m2 = mk(`precision highp float; precision highp sampler3D; in vec2 vUv; out vec4 o; uniform sampler3D uV;
  void main(){ vec4 a=texture(uV,vec3(vUv,.37)), b=texture(uV,vec3(vUv*2.,.71)); o=vec4(a.x*.65+b.x*.35, a.y*.6+b.y*.4, a.z*.6+b.w*.4, b.w); }`, { uV: { value: vol.texture } });
  mesh.material = m2; renderer.setRenderTarget(n2); renderer.render(sc, cam);

  // atlas
  const atlas = new THREE.WebGLRenderTarget(TILE * COLS, TILE * ROWS, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 1 });
  const ma = mk(/* glsl */`precision highp float; precision highp sampler3D; in vec2 vUv; out vec4 o; uniform sampler3D uV; uniform float uRow; uniform int uST;
  float tau; vec3 sd;
  // champ : >0 dans la matière. c = crêtes (nervures chaudes)
  float field(vec3 p, out float c){
    float r=length(p); vec3 q=p*.27+sd;
    vec3 w=textureLod(uV,q*.55+vec3(0,0,tau*.05),0.).xzy-vec3(.5,.5,.45);
    vec3 pw=q+w*(.20+.13*tau);
    vec4 a=textureLod(uV,pw,0.), b=textureLod(uV,pw*2.7+vec3(.31,.17,tau*.09),0.);
    // lobes et jets : bruit de direction, presque constant le long du rayon -> silhouette déchirée
    vec3 dn=p/max(r,1e-3); float lobe=textureLod(uV,dn*.17+sd.zxy,0.).x-.5, jet=textureLod(uV,dn*.42+sd.yzx,0.).y;
    c=mix(a.y,b.y,.45);
    float R=.50+lobe*1.15+(jet-.52)*.62;
    float d=R-r+(a.x-.5)*.95+(b.x-.5)*.62-(b.w-.5)*.20;
    d-=tau*tau*.40+smoothstep(.25,1.,tau)*(b.y-.35)*.75;            // érosion : se troue et s'effiloche
    return d*smoothstep(1.,.80,r)-smoothstep(.86,1.,r); }
  float wisp(vec3 p, out float c){
    float r=length(p*vec3(1.,1.15,1.)); vec3 q=p*vec3(.21,.40,.27)+sd;
    vec3 w=textureLod(uV,q*.6+vec3(0,tau*.04,0),0.).xzy-.5; vec3 pw=q+w*(.42+.25*tau);
    vec4 a=textureLod(uV,pw,0.), b=textureLod(uV,pw*2.3+.37,0.);
    c=a.y; float sheet=.060-abs(a.x-.5)*1.15+(b.y-.60)*.26;         // nappes minces repliées = volutes
    return (sheet-tau*.055)*smoothstep(1.,.25,r+(b.x-.5)*.6)-smoothstep(.55,1.,r)*.10; }
  float mat(vec3 p,bool ws,out float c){ float d; if(ws) d=wisp(p,c); else d=field(p,c); return d; }
  void main(){
    vec2 g=vec2(vUv.x*${COLS}.,uRow+vUv.y); vec2 id=floor(g); vec2 uv=(fract(g)*2.-1.)*1.02;
    float idx=id.y*${COLS}.+id.x, v=floor(idx/${FRAMES}.), fr=mod(idx,${FRAMES}.); tau=fr/${FRAMES - 1}.;
    sd=vec3(.13+v*.37,.71+v*.23,.29+v*.51);
    float r2=dot(uv,uv); if(r2>1.){ o=vec4(0.,0.,.5,.5); return; }
    float h=sqrt(1.-r2); float dz=2.*h/float(uST), z=h-dz*fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*437.5)*.5;
    float T=1., heat=0., aa=0.; vec3 nn=vec3(0.); bool ws=v>1.5;
    for(int i=0;i<uST;i++){ vec3 p=vec3(uv,z); float c,c2; float d=mat(p,ws,c);
      if(d>0.){
        float den=ws? min(d*16.,1.)*3.0 : smoothstep(0.,.09,d)*22.;
        float al=1.-exp(-den*dz); 
        vec3 n=vec3(0.,0.,ws?.012:.045); for(int j=0;j<uST/12;j++){ vec3 e=j==0?vec3(.075,0,0):vec3(0,.075,0); float q=d-mat(p+e,ws,c2); if(j==0) n.x=q; else n.y=q; }
        n=normalize(n+1e-5);
        // température : intérieur + nervures ; la croûte de suie refroidit d'abord
        float ht=.69-.90*tau+(c-.55)*(1.5+.7*tau)+min(d,.35)*(1.1-.4*tau)-length(p)*.16;
        aa+=T*al; heat+=T*al*clamp(ht,0.,1.); nn+=T*al*n; T*=1.-al; if(T<.02) break; }
      z-=dz; }
    vec2 nxy=aa>.001? nn.xy/aa : vec2(0.);
    o=vec4(1.-T, aa>.001?heat/aa:0., nxy*.5+.5); }`, { uV: { value: vol.texture }, uRow: { value: 0 }, uST: { value: 24 } });
  mesh.material = ma;
  for (let r = 0; r < ROWS; r++) { atlas.viewport.set(0, r * TILE, TILE * COLS, TILE); atlas.texture.generateMipmaps = r === ROWS - 1; ma.uniforms.uRow.value = r; renderer.setRenderTarget(atlas); renderer.render(sc, cam); }
  atlas.viewport.set(0, 0, TILE * COLS, TILE * ROWS);
  renderer.setRenderTarget(oldRT); renderer.autoClear = oldAC; mv.dispose(); m2.dispose(); ma.dispose(); tri.dispose(); vol.dispose();
  return { atlas: atlas.texture, noise: n2.texture };
}

// ------------------------------------------------------------------ GLSL commun
const HEAD = /* glsl */`
uniform float uT; uniform vec2 uRes; uniform vec3 uSunDir,uSunColor; uniform float uSunVis;
`;
const INST = /* glsl */`
in vec4 A,B,C,D,E;
float fxAge; float fxK;
bool fxDead(){ fxAge=uT-A.w; fxK=fxAge/C.w; return fxAge<0.||fxK>=1.; }
vec3 fxPos(float t){ t=max(t,0.); float e=B.w>0.001?(1.-exp(-B.w*t))/B.w:t; return A.xyz+C.xyz*t+B.xyz*e; }
`;
const BB = /* glsl */`vec3 bb(float T){ T=max(T,0.); float t2=T*T; return vec3(13.*pow(T,2.3), 8.6*t2*t2, 5.6*t2*t2*t2*T); }\n`;
// trait écran entre deux points monde. s.x -1 queue / +1 tête ; s.y travers. Sort vL (long, travers, longueur) en unités de demi-largeur.
const STREAK = /* glsl */`
out vec3 vL; out float vPx;
void streak(vec3 H, vec3 Q, vec2 s, float w, float minPx, float pad){
  vec4 h=viewMatrix*vec4(H,1.), q=viewMatrix*vec4(Q,1.); float nz=-.6;
  if(h.z>nz&&q.z>nz){ gl_Position=vec4(2.,2.,2.,1.); vL=vec3(0.); vPx=0.; return; }
  if(h.z>nz) h=mix(q,h,(nz-q.z)/(h.z-q.z)); if(q.z>nz) q=mix(h,q,(nz-h.z)/(q.z-h.z));
  vec4 ch=projectionMatrix*h, cq=projectionMatrix*q; vec2 hr=uRes*.5; vec2 sh=ch.xy/ch.w*hr, sq=cq.xy/cq.w*hr;
  vec2 d=sh-sq; float L=length(d); d=L>.01?d/L:vec2(1.,0.); vec2 n=vec2(-d.y,d.x);
  float k=projectionMatrix[1][1]*hr.y; float wh=w*k/ch.w, wq=w*k/cq.w; float raw=s.x>0.?wh:wq; float wp=max(raw,minPx);
  vPx=min(raw/minPx,1.); float m=max(max(wh,wq),minPx);
  vec2 p=(s.x>0.?sh:sq)+(d*s.x+n*s.y)*wp*pad; vec4 cc=s.x>0.?ch:cq;
  gl_Position=vec4(p/hr, cc.z/cc.w, 1.); vL=vec3(s.x>0.?L/m+pad:-pad, s.y*pad, L/m); }
`;
const TAIL = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export function createFX({ scene, renderer }) {
  const T0 = bake(renderer);
  const group = new THREE.Group(); group.name = 'fx'; scene.add(group);
  const uT = { value: 0 }, uRes = { value: new THREE.Vector2(1920, 1080) };
  const common = { uT, uRes, uSunDir: U.uSunDir, uSunColor: U.uSunColor, uSunVis: U.uSunVis, uAtlas: { value: T0.atlas }, uNoise: { value: T0.noise } };
  let rnd = rng(9173), time = 0;
  const R = (a, b) => a + (b - a) * rnd();
  const mat = (vs, fs, extra = {}, uni = {}) => new THREE.ShaderMaterial(Object.assign({
    glslVersion: THREE.GLSL3, uniforms: { ...common, ...uni }, vertexShader: HEAD + vs, fragmentShader: HEAD + fs,
    transparent: true, depthWrite: false, depthTest: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }, extra));
  const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
  const add = (g, m, order) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.matrixAutoUpdate = false; group.add(o); return o; };

  /** Anneau d'instances : 20 flottants (A position,naissance  B vitesse,frein  C vitesse de base,vie  D,E paramètres). */
  class Pool {
    constructor(n, geo) {
      this.n = n; this.geo = geo; this.i = 0; this.data = new Float32Array(n * 20); this.buf = new THREE.InstancedInterleavedBuffer(this.data, 20, 1); this.buf.setUsage(THREE.DynamicDrawUsage); this.buf.onUpload(() => { this.full = false; });
      'ABCDE'.split('').forEach((k, j) => geo.setAttribute(k, new THREE.InterleavedBufferAttribute(this.buf, 4, j * 4))); geo.instanceCount = n; this.warm = 3; this.cnt = 0; this.last = FAR; this.clear();
    }
    clear() { for (let i = 0; i < this.n; i++) this.data[i * 20 + 3] = FAR; for (let i = 0; i < this.n; i++) this.data[i * 20 + 11] = 1; this.buf.clearUpdateRanges(); this.buf.needsUpdate = true; this.i = 0; this.cnt = 0; this.full = true; this.last = FAR; }
    put(x, y, z, born, vx, vy, vz, drag, bx, by, bz, life, d0, d1, d2, d3, e0, e1, e2, e3) {
      const d = this.data, o = this.i * 20;
      d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = born; d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = drag; d[o + 8] = bx; d[o + 9] = by; d[o + 10] = bz; d[o + 11] = life;
      d[o + 12] = d0; d[o + 13] = d1; d[o + 14] = d2; d[o + 15] = d3; d[o + 16] = e0; d[o + 17] = e1; d[o + 18] = e2; d[o + 19] = e3;
      this.i = (this.i + 1) % this.n; this.cnt++; if (born + life > this.last) this.last = born + life;
    }
    flush() {
      this.geo.instanceCount = this.last > time || this.warm-- > 0 ? this.n : 0;
      if (this.buf.updateRanges.length > 32) this.full = true;
      if (this.full) { this.cnt = 0; this.buf.clearUpdateRanges(); this.buf.needsUpdate = true; return; } if (!this.cnt) return; const c = Math.min(this.cnt, this.n); const s = (this.i - c + this.n) % this.n; this.cnt = 0;
      if (s + c <= this.n) this.buf.addUpdateRange(s * 20, c * 20); else { this.buf.addUpdateRange(s * 20, (this.n - s) * 20); this.buf.addUpdateRange(0, (s + c - this.n) * 20); }
      this.buf.needsUpdate = true;
    }
  }

  // ---------------------------------------------------------------- volutes (feu, fumée)
  // D: taille0 taille1 rotation variante(+miroir .5)   E: chaleur opacité étirement type(0 feu,1 fumée,2 brume de glace)
  const gPuff = quad(), puffs = new Pool(700, gPuff);
  const mPuff = mat(INST + /* glsl */`
  out vec2 vP; out vec4 vF; out vec3 vS; out vec4 vG; out vec3 vN2; flat out vec2 vMir;
  void main(){ vP=vec2(0.);vF=vec4(0.);vS=vec3(0.);vG=vec4(0.);vN2=vec3(0.);vMir=vec2(1.,0.);
    if(fxDead()){ gl_Position=vec4(2.,2.,2.,1.); return; }
    vec4 c=viewMatrix*vec4(fxPos(fxAge),1.);
    float gr=1.-exp(-4.2*fxK); gr=mix(gr,fxK,.18); float sz=mix(D.x,D.y,gr); float dist=-c.z;
    float near=smoothstep(sz*.35+.5,sz*1.5+2.,dist); if(near<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
    float an=D.z+fxK*.25*(fract(D.w*7.3)-.5); vec2 st=vec2(1.);
    if(E.z>0.){ vec3 vv=(viewMatrix*vec4(B.xyz,0.)).xyz; float l=length(vv.xy), f=l/max(length(vv),1e-3); if(l>.001){ an=atan(vv.y,vv.x); st=vec2(1.+E.z*f,1./(1.+.25*E.z*f)); } }
    float ca=cos(an), sa=sin(an); vec2 p=position.xy*st*sz; vec2 q=vec2(p.x*ca-p.y*sa,p.x*sa+p.y*ca);
    c.xy+=q; gl_Position=projectionMatrix*c;
    float var=floor(D.w), mir=fract(D.w)>.25?-1.:1.; vMir=vec2(mir,var);
    vP=position.xy; float fr=E.w>.5? .06+fxK*.92 : pow(fxK,.72)*.98; float f=fr*${FRAMES - 1}.; vF=vec4(floor(f),fract(f),fxK,var);
    vec3 s=(viewMatrix*vec4(uSunDir,0.)).xyz; vS=vec3(s.x*ca+s.y*sa,-s.x*sa+s.y*ca,s.z);
    vec3 b=(viewMatrix*vec4(-B.xyz,0.)).xyz; b=normalize(b+vec3(0,0,1e-3)); vN2=vec3(b.x*ca+b.y*sa,-b.x*sa+b.y*ca,b.z);
    vG=vec4(E.x,E.y*near,E.w,fract(D.w*13.7+A.w*3.1)); }`,
  BB + /* glsl */`
  uniform sampler2D uAtlas,uNoise; in vec2 vP; in vec4 vF; in vec3 vS; in vec4 vG; in vec3 vN2; flat in vec2 vMir; 
  vec4 fr(float i,vec2 uv){ float k=vF.w*${FRAMES}.+min(i,${FRAMES - 1}.); vec2 id=vec2(mod(k,${COLS}.),floor(k/${COLS}.+.001)); return texture(uAtlas,(id+uv)/vec2(${COLS}.,${ROWS}.)); }
  void main(){
    vec2 p=vec2(vP.x*vMir.x,vP.y); if(dot(p,p)>.98) discard; vec2 uv=p*.49+.5;
    vec4 dt=texture(uNoise,p*.62+vG.w*vec2(3.1,7.7)); 
    uv+=(dt.xz-.5)*.022;                                   // micro-déformation : arêtes nettes même en gros plan
    vec4 s=mix(fr(vF.x,uv),fr(vF.x+1.,uv),vF.y); float k=vF.z;
    float th=.10+k*.34; float a=vG.z<.5? smoothstep(th,th+.30,s.r+(dt.y-.5)*.42*(1.-s.r*.6)) : smoothstep(.03+k*.12,1.05,s.r*(.45+1.1*dt.y)); if(a<.004) discard;
    vec3 n=vec3((s.ba*2.-1.)*vec2(vMir.x,1.),0.); n.xy+=(dt.xz-.5)*.7; n.z=sqrt(max(1.-dot(n.xy,n.xy),.04)); n=normalize(n);
    vec3 col; float al;
    float lam=max(dot(n,vS)*.75+.25,0.); lam*=lam*1.3; float back=pow(max(-vS.z,0.),3.)*(1.-s.r)*1.5;
    vec3 sun=uSunColor*uSunVis*(lam*3.6+back*2.);
    if(vG.z<.5){ // feu
      float T=s.g*1.02+(dt.y-.5)*.36*(.5+k); T=mix(T,T*T*1.25,.55*smoothstep(0.,.35,k)); T=T*vG.x*(1.02-.55*pow(k,.6))-k*k*.14; 
      float fade=smoothstep(1.,.55,k); al=a*fade*vG.y; T*=mix(.80,1.,smoothstep(.0,.16,k)); T-=(1.-s.g)*.30*smoothstep(.3,0.,k); vec3 soot=vec3(.050,.043,.040);
      col=(bb(clamp(T,0.,1.05))+soot*(sun+vec3(.05,.07,.12)))*al; al*=mix(.80,.94,smoothstep(.05,.5,k)); float dis=mix(1.,.06+.94*smoothstep(.03,.26,T),smoothstep(.06,.30,k)); al*=dis; col*=dis; }
    else if(vG.z<1.5){ // fumée filandreuse, éclairée par le soleil et, au début, par la boule de feu
      float fade=smoothstep(0.,.12,k)*(1.-k)*(1.-k); al=a*fade*vG.y*.80*mix(1.,.42,smoothstep(.35,.95,s.r));
      float hl=max(dot(n,vN2)*.65+.35,0.); vec3 fire=vec3(5.,1.25,.26)*hl*hl*hl*vG.x*exp(-k*5.);
      float one=max(dot(n,vS),0.); one=one*one*(3.-2.*one); // éclairage franc d'un seul côté
      col=vec3(.155,.134,.122)*(uSunColor*uSunVis*(one*3.3+.22+back*1.5)+vec3(.035,.055,.10)+fire)*al; }
    else { float fade=smoothstep(0.,.05,k)*pow(1.-k,1.6); al=a*fade*vG.y*.42; col=vec3(.50,.62,.74)*(sun*.55+vec3(.08,.13,.22))*al; float gl=smoothstep(.80,.93,dt.w)*(1.-k); col+=gl*al*uSunColor*uSunVis*3.; al*=.6; }
    gl_FragColor=vec4(col,al); ${TAIL} }`);
  // three (GLSL3) : on déclare nous-mêmes la sortie et on aliase gl_FragColor pour les includes
  const fixOut = m => { m.fragmentShader = 'layout(location=0) out highp vec4 fxOut;\n#define gl_FragColor fxOut\n' + m.fragmentShader; return m; };
  fixOut(mPuff); add(gPuff, mPuff, 10).onBeforeRender = r => { const rt = r.getRenderTarget(); if (rt) uRes.value.set(rt.width, rt.height); else r.getDrawingBufferSize(uRes.value); };

  // ---------------------------------------------------------------- étincelles
  // D: demi-largeur(m) durée de traîne(s) température teinte(0 feu,1 glace,2 bouclier,3 métal/blanc bleu)   E: gain scintillement minPx flou
  const gSpark = quad(), sparks = new Pool(3600, gSpark);
  const mSpark = fixOut(mat(INST + STREAK + /* glsl */`
  out vec4 vC; void main(){ vC=vec4(0.); vL=vec3(0.); vPx=0.; if(fxDead()){ gl_Position=vec4(2.,2.,2.,1.); return; }
    float tr=D.y*(1.-.35*fxK); streak(fxPos(fxAge),fxPos(fxAge-tr),position.xy,D.x*(1.-.6*fxK),E.z,1.);
    float fl=1.-E.y*.6*(.5+.5*sin(fxAge*(38.+E.y*50.)+A.x*7.+B.y)); vC=vec4(D.z*(1.-.62*fxK*fxK-.18*fxK),E.x*fl*smoothstep(1.,.72,fxK),D.w,0.); }`,
  BB + /* glsl */`in vec3 vL; in float vPx; in vec4 vC;
  void main(){ float u=clamp(vL.x/max(vL.z,1e-3),0.,1.); float ex=vL.x<0.?-vL.x:max(vL.x-vL.z,0.); float d=length(vec2(ex,vL.y)); float w=mix(.35,1.,u); 
    float i=smoothstep(w,w*.25,d)*mix(u*u,1.,step(vL.z,.5)); if(i<.003) discard; vec3 c;
    float T=vC.x*mix(.52,1.,u);
    if(vC.z<.5) c=bb(T); else if(vC.z<1.5) c=vec3(1.3,1.9,2.6)*T*1.4; else if(vC.z<2.5) c=vec3(.5,2.6,3.2)*T*1.8; else c=vec3(4.,5.4,8.)*T*T;
    gl_FragColor=vec4(c*i*vC.y*vPx,0.); ${TAIL} }`)); add(gSpark, mSpark, 12);

  // ---------------------------------------------------------------- lueurs (éclairs)  D: rayon0 rayon1 rotation type(0 éclair,1 étoile de bouche,2 cœur géant)  E: rgb, gain
  const gGlow = quad(), glows = new Pool(96, gGlow);
  const mGlow = fixOut(mat(INST + /* glsl */`out vec2 vP; out vec4 vC; flat out vec2 vK;
  void main(){ vP=vec2(0.);vC=vec4(0.);vK=vec2(0.); if(fxDead()){ gl_Position=vec4(2.,2.,2.,1.); return; }
    vec4 c=viewMatrix*vec4(fxPos(fxAge),1.); float sz=mix(D.x,D.y,sqrt(fxK)); c.z+=min(sz*.25,max(-c.z-1.,0.)*.5); float ca=cos(D.z),sa=sin(D.z); vec2 p=position.xy*sz; c.xy+=vec2(p.x*ca-p.y*sa,p.x*sa+p.y*ca);
    gl_Position=projectionMatrix*c; vP=position.xy; float f=1.-fxK; vC=vec4(E.xyz*E.w*f*f,1.); vK=vec2(D.w,fxK); }`,
  /* glsl */`in vec2 vP; in vec4 vC; flat in vec2 vK; uniform sampler2D uNoise;
  void main(){ float r=length(vP); if(r>1.) discard; float e=(1.-r)*(1.-r); float i;
    float a=atan(vP.y,vP.x); 
    if(vK.x<.5){ float ray=texture(uNoise,vec2(a*.955,vK.y*.05+.2)).y*texture(uNoise,vec2(a*.3183+.3,.6)).y; i=(.0055/(r*r+.0022)+.10*smoothstep(.22,.70,ray)*exp(-r*3.4)/(r+.22))*e; }
    else if(vK.x<1.5){ float s=pow(abs(cos(a)),90.); float ray=texture(uNoise,vec2(a*.955+vC.x,.45)).y; i=(.012/(r*r+.004)+s*.20/(r*5.+.4)+.10*smoothstep(.45,.9,ray)*exp(-r*5.))*e; }
    else i=(.05/(r*r+.02)+.12*exp(-r*3.))*e;
    gl_FragColor=vec4(vC.rgb*i,0.); ${TAIL} }`)); add(gGlow, mGlow, 14);

  // ---------------------------------------------------------------- anneaux de lumière   D: rayon0 rayon1 tiltX tiltY   E: rgb, finesse
  const NR = 128, gRing = new THREE.InstancedBufferGeometry(); {
    const p = [], ix = []; for (let i = 0; i <= NR; i++) { const a = i / NR * Math.PI * 2; p.push(Math.cos(a), Math.sin(a), 0, Math.cos(a), Math.sin(a), 1); if (i < NR) { const k = i * 2; ix.push(k, k + 1, k + 3, k, k + 3, k + 2); } }
    gRing.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); gRing.setIndex(ix); }
  const rings = new Pool(28, gRing);
  const mRing = fixOut(mat(INST + /* glsl */`out vec3 vP; out vec4 vC; flat out float vK; out float vA; out float vF;
  void main(){ vP=vec3(0.);vC=vec4(0.);vK=0.;vA=0.;vF=.05; if(fxDead()){ gl_Position=vec4(2.,2.,2.,1.); return; }
    float rad=mix(D.x,D.y,1.-pow(1.-fxK,2.6)); float cx=cos(D.z),sx=sin(D.z),cy=cos(D.w),sy=sin(D.w);
    float w=E.w*(.22+.55*fxK); float rr=rad*(1.-w*(1.-position.z)); vec3 q=vec3(position.xy*rr,0.); q=vec3(q.x,q.y*cx-q.z*sx,q.y*sx+q.z*cx); q=vec3(q.x*cy+q.z*sy,q.y,-q.x*sy+q.z*cy);
    vec4 c=viewMatrix*vec4(fxPos(fxAge)+q,1.); vec3 nv=(viewMatrix*vec4(sx*0.+sy*cx,-sx,cx*cy,0.)).xyz; float ti=1./max(abs(dot(normalize(nv),normalize(c.xyz))),.06); float pxw=-c.z/(projectionMatrix[1][1]*uRes.y*.5); vF=clamp(1.05*pxw*mix(1.,ti,.6)/(w*rad),.026,.6); vA=min(ti,2.6)*smoothstep(4.,46.,-c.z)*mix(1.,.026/vF,.6);
    gl_Position=projectionMatrix*c; vP=vec3(position.xy,position.z); float f=1.-fxK; vC=vec4(E.xyz*f*f*f,1.); vK=fxK; }`,
  /* glsl */`in vec3 vP; in vec4 vC; flat in float vK; in float vA; in float vF; uniform sampler2D uNoise;
  void main(){ float u=vP.z; float n=texture(uNoise,vec2(atan(vP.y,vP.x)*.955,u*.10+vK*.2)).y; 
    float edge=smoothstep(1.,1.-vF*.5,u)*smoothstep(1.-vF*2.2,1.-vF*.5,u); float veil=pow(u,5.)*smoothstep(1.,.97,u);
    float i=edge*2.4+veil*.30*smoothstep(.25,.9,n); i*=.55+.75*n; gl_FragColor=vec4(vC.rgb*i*vA,0.); ${TAIL} }`, { side: THREE.DoubleSide })); add(gRing, mRing, 13);

  // ---------------------------------------------------------------- éclats (métal incandescent / glace)   D: ex ey ez type(0 métal,1 glace)   E: spin xyz, chaleur
  const gShard = new THREE.InstancedBufferGeometry(); {
    // éclat facetté : bipyramide irrégulière à 5 côtés, non indexée, barycentriques pour les arêtes
    const r = rng(77), up = [.42, .78, .12], dn = [-.38, -.52, -.22], ring = []; for (let i = 0; i < 5; i++) { const a = (i + r() * .6) / 5 * 6.283; const k = .38 + r() * .85; ring.push([Math.cos(a) * k, (r() - .5) * .95, Math.sin(a) * k * .8]); }
    const p = [], b = []; const t3 = (x, y, z) => { p.push(...x, ...y, ...z); b.push(1, 0, 0, 0, 1, 0, 0, 0, 1); };
    for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; t3(ring[j], ring[i], up); t3(ring[i], ring[j], dn); }
    gShard.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); gShard.setAttribute('bary', new THREE.Float32BufferAttribute(b, 3)); }
  const shards = new Pool(620, gShard);
  const mShard = fixOut(mat(INST + /* glsl */`in vec3 bary; out vec3 vB,vW,vO; out vec4 vD;
  void main(){ vB=bary;vW=vec3(0.);vO=position;vD=vec4(0.); if(fxDead()){ gl_Position=vec4(2.,2.,2.,1.); return; }
    float sc=D.w>.5? smoothstep(1.,.55,fxK) : smoothstep(1.,.80,fxK); vec3 q=position*D.xyz*sc; float an=length(E.xyz)*fxAge+A.x+B.z; vec3 ax=normalize(E.xyz+1e-4); 
    q=q*cos(an)+cross(ax,q)*sin(an)+ax*dot(ax,q)*(1.-cos(an)); vec3 w=fxPos(fxAge)+q; vW=w; vD=vec4(D.w,E.w*exp(-fxAge*2.0),fxK,fract(A.x*3.7+B.x)); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
  BB + /* glsl */`in vec3 vB,vW,vO; in vec4 vD; uniform sampler2D uNoise;
  void main(){ vec3 n=normalize(cross(dFdx(vW),dFdy(vW))); vec3 v=normalize(cameraPosition-vW); if(dot(n,v)<0.) n=-n; float ed=min(vB.x,min(vB.y,vB.z)); float l=max(dot(n,uSunDir),0.); vec3 h=normalize(v+uSunDir); 
    float fr=pow(1.-max(dot(n,v),0.),4.); vec4 g=texture(uNoise,vO.xy*.7+vO.z*.4+vD.w);
    vec3 sun=uSunColor*uSunVis; vec3 c; float a=1.;
    if(vD.x<.5){ c=vec3(.055,.050,.048)*(.5+g.x)*(sun*l*3.6+vec3(.06,.09,.16)); c+=sun*pow(max(dot(n,h),0.),40.)*1.6*g.x; 
      float hot=vD.y*(smoothstep(.34,.0,vB.x+(g.x-.5)*.5)*.62+smoothstep(.50,.9,g.y)*.55+.10); c+=bb(min(hot,1.)); }
    else { float tr=pow(max(dot(-v,uSunDir),0.),3.); float cr=smoothstep(.62,.85,g.y); // transmission + fêlures internes
      c=vec3(.10,.24,.34)*(sun*(1.15*l*l+.07+.25*g.x*g.x)+vec3(.05,.08,.14))+sun*pow(max(dot(n,h),0.),70.)*7.+sun*vec3(.45,.75,1.)*tr*1.6+fr*vec3(.35,.55,.8)*(.25+sun.r)+cr*vec3(.30,.42,.5)*sun*.5+smoothstep(.035,0.,ed)*vec3(.45,.6,.72)*sun*.35; a=.42+.4*fr+.3*cr; c*=.95; }
    gl_FragColor=vec4(c,a); ${TAIL} }`, { side: THREE.DoubleSide, depthWrite: true })); add(gShard, mShard, 9);

  // ---------------------------------------------------------------- tirs
  const MAXB = 160, gBolt = quad(), bA = new THREE.InstancedBufferAttribute(new Float32Array(MAXB * 4), 4), bB = new THREE.InstancedBufferAttribute(new Float32Array(MAXB * 4), 4);
  bA.setUsage(THREE.DynamicDrawUsage); bB.setUsage(THREE.DynamicDrawUsage); gBolt.setAttribute('A', bA); gBolt.setAttribute('B', bB); gBolt.instanceCount = 0;
  const mBolt = fixOut(mat(STREAK + /* glsl */`in vec4 A,B; flat out vec2 vK;
  void main(){ float e=B.w; vK=vec2(e,A.w); float len=e<.5?mix(3.,15.,smoothstep(0.,.07,A.w)):6.; float w=e<.5?.17:.27; 
    streak(A.xyz+B.xyz*len*.5,A.xyz-B.xyz*len*.5,position.xy,w,e<.5?1.25:2.2,e<.5?5.:3.); }`,
  /* glsl */`in vec3 vL; in float vPx; flat in vec2 vK;
  void main(){ float u=clamp(vL.x/max(vL.z,1e-3),0.,1.); float ex=vL.x<0.?-vL.x:max(vL.x-vL.z,0.); vec3 c;
    if(vK.x<.5){ float w=mix(.30,1.,pow(u,.7)); float d=length(vec2(ex,vL.y/w)); float core=smoothstep(1.05,.45,d), halo=max(1.-d/5.,0.); halo*=halo*halo*halo; float f=mix(.25,1.,u);
      c=vec3(9.,12.,16.)*core*f+vec3(.16,.62,2.3)*halo*f*1.25; }
    else { float d=length(vec2(ex*.8,vL.y/mix(.72,1.05,u))); float p=.86+.14*sin(vK.y*46.); float core=smoothstep(.85,.2,d), body=smoothstep(1.55,.7,d), halo=max(1.-d/3.,0.); halo*=halo;
      c=(vec3(13.,8.2,3.8)*core+vec3(6.2,1.15,.10)*body*(1.-core*.6)*mix(.45,1.,u)+vec3(1.5,.16,.02)*halo)*p; }
    gl_FragColor=vec4(c*mix(.55,1.,vPx),0.); ${TAIL} }`)); add(gBolt, mBolt, 13);
  function bolts(list) {
    const n = Math.min(list.length, MAXB), a = bA.array, b = bB.array;
    for (let i = 0; i < n; i++) { const o = i * 4, s = list[i]; a[o] = s.pos.x; a[o + 1] = s.pos.y; a[o + 2] = s.pos.z; a[o + 3] = s.age || 0; b[o] = s.dir.x; b[o + 1] = s.dir.y; b[o + 2] = s.dir.z; b[o + 3] = s.kind; }
    gBolt.instanceCount = n; if (n) { bA.clearUpdateRanges(); bA.addUpdateRange(0, n * 4); bB.clearUpdateRanges(); bB.addUpdateRange(0, n * 4); bA.needsUpdate = bB.needsUpdate = true; }
  }

  // ---------------------------------------------------------------- poussière de vitesse
  const ND = 520, gDust = quad(); { const a = new Float32Array(ND * 4), r = rng(5); for (let i = 0; i < ND * 4; i++) a[i] = r(); gDust.setAttribute('A', new THREE.InstancedBufferAttribute(a, 4)); gDust.instanceCount = ND; }
  const uCam = { value: new THREE.Vector3() }, uVel = { value: new THREE.Vector3() };
  const mDust = fixOut(mat(STREAK + /* glsl */`in vec4 A; uniform vec3 uCam,uVel; out float vI; const vec3 BX=vec3(110.,80.,170.);
  void main(){ float sp=length(uVel); vec3 p=(fract(A.xyz-uCam/BX)-.5)*BX; float r=length(p); vec3 w=uCam+p;
    float k=smoothstep(8.,60.,sp)*smoothstep(4.,16.,r)*smoothstep(80.,42.,r); vI=k*(.25+.75*A.w*A.w*A.w); 
    if(k<=.001){ gl_Position=vec4(2.,2.,2.,1.); vL=vec3(0.); vPx=0.; return; } streak(w+uVel*.006,w-uVel*.011,position.xy,.009+.016*A.w,.62,1.); }`,
  /* glsl */`in vec3 vL; in float vPx; in float vI; void main(){ float u=clamp(vL.x/max(vL.z,1e-3),0.,1.); float i=smoothstep(1.,.3,abs(vL.y))*sin(u*3.1416)*vI*vPx;
    gl_FragColor=vec4((uSunColor*uSunVis*1.5+vec3(.10,.16,.26))*i,0.); ${TAIL} }`, {}, { uCam, uVel })); const oDust = add(gDust, mDust, 11);
  function speedDust(camera, vel) { uCam.value.copy(camera.position); uVel.value.copy(vel); }

  // ---------------------------------------------------------------- rayon du géant
  const NB = 80, gBeam = new THREE.BufferGeometry(); {
    const p = [], ix = []; for (let i = 0; i <= NB; i++) { p.push(i / NB, -1, 0, i / NB, 1, 0); if (i < NB) { const k = i * 2; ix.push(k, k + 2, k + 3, k, k + 3, k + 1); } }
    let k = p.length / 3; for (const e of [1, 2]) { p.push(-1, -1, e, 1, -1, e, 1, 1, e, -1, 1, e); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4; }
    gBeam.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); gBeam.setIndex(ix); }
  const uB = { uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3(0, 0, -1) }, uW: { value: 0 }, uK: { value: 0 } };
  const mBeam = fixOut(mat(/* glsl */`uniform vec3 uFrom,uTo; uniform float uW,uK; out vec4 vP; flat out float vE;
  void main(){ vE=position.z; vP=vec4(0.); if(uK<=.001){ gl_Position=vec4(2.,2.,2.,1.); return; } vec3 ax=uTo-uFrom; float L=length(ax); ax/=L; float w=uW*3.2;
    if(position.z<.5){ float s=pow(position.x,1.4); vec3 c=uFrom+ax*L*s; vec3 sd=normalize(cross(ax,c-cameraPosition)); vec3 q=c+sd*position.y*w; vP=vec4(s*L/uW,position.y*3.2,L/uW,distance(c,cameraPosition)/uW); gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }
    else { vec4 c=viewMatrix*vec4(position.z<1.5?uFrom:uTo,1.); float s=uW*(position.z<1.5?5.5:8.); c.z+=min(s*.4,max(-c.z-2.,0.)*.5); c.xy+=position.xy*s; vP=vec4(position.xy,0.,0.); gl_Position=projectionMatrix*c; } }`,
  BB + /* glsl */`uniform float uW,uK; uniform sampler2D uNoise; in vec4 vP; flat in float vE;
  void main(){ float pre=smoothstep(0.,.22,uK), full=smoothstep(.22,.5,uK); vec3 c;
    if(vE<.5){ float s=vP.x, y=vP.y; float n1=texture(uNoise,vec2(s*.055-uT*1.15,y*.16+uT*.05)).x-.5, n2=texture(uNoise,vec2(s*.17-uT*2.6,y*.30-uT*.11)).y, n3=texture(uNoise,vec2(s*.021-uT*.42,y*.09)).z-.5;
      float yy=y+(n1*.95+n3*.7)*full; float a=abs(yy); float rad=mix(.05,.40+.08*sin(s*.7-uT*21.)+n1*.35,full);
      float core=smoothstep(rad,rad*.35,a); float sh=smoothstep(1.5,.2,a)*(.18+1.5*pow(n2,2.6)); 
      float fil=0.; for(int i=0;i<3;i++){ float f=float(i); float ph=s*(.27+.11*f)-uT*(9.+3.*f)+f*2.1; float yc=sin(ph)*(.72+.22*sin(s*.13+f*2.+uT)); float dz=cos(ph); fil+=smoothstep(.12,.0,abs(y+n1*.9-yc))*(dz>0.?.8:.16)*(.25+1.1*n2); }
      float halo=max(1.-a/3.2,0.); halo*=halo*halo; float pulse=.78+.30*sin(s*.23-uT*14.)+.35*n1; float ends=smoothstep(0.,1.5,s);
      c=vec3(17.,11.5,7.)*core+(vec3(7.5,1.7,.22)*sh+vec3(9.,3.6,1.)*fil+vec3(.95,.13,.025)*halo)*full*pulse; c*=pre*ends*(.35+.65*full); 
      c*=mix(1.,.72,smoothstep(.0,.04,1.-min(vP.w*.25,1.))); }
    else { float r=length(vP.xy); if(r>1.) discard; float an=atan(vP.y,vP.x); float n=texture(uNoise,vec2(an*.4775,r*.35-uT*(vE<1.5?.5:-1.3))).y; float e=(1.-r)*(1.-r);
      c=(vec3(1.5,.9,.55)*.030/(r*r+.004)+vec3(1.4,.30,.05)*smoothstep(.42,.95,n)*exp(-r*2.6)*2.2)*e*mix(.25,1.6,full)*pre; }
    gl_FragColor=vec4(c,0.); ${TAIL} }`, { side: THREE.DoubleSide }, uB)); add(gBeam, mBeam, 11);
  function beam(from, to, width, k) { uB.uK.value = k; if (k > 0) { uB.uFrom.value.copy(from); uB.uTo.value.copy(to); uB.uW.value = width; if (k > .3) light(1, to, 2.2e5 * k * width / 30, .08, 1, .42, .15); } }

  // ---------------------------------------------------------------- lumières
  const lights = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 0, 2); l.userData = { peak: 0, born: 0, dur: 1, vel: new THREE.Vector3() }; group.add(l); return l; });
  function light(i, pos, peak, dur, r, g, b, vel) { const l = lights[i], u = l.userData, cur = u.peak * Math.pow(Math.max(1 - (time - u.born) / u.dur, 0), 2); if (peak < cur * .7) return; l.position.copy(pos); l.color.setRGB(r, g, b); u.peak = peak; u.born = time; u.dur = dur; if (vel) u.vel.copy(vel); else u.vel.set(0, 0, 0); }

  // ---------------------------------------------------------------- débris réels (pièces des vaisseaux)
  const PER = 9, debris = [null, null, null], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), QP = new THREE.Quaternion(), AX = new THREE.Vector3(), V = new THREE.Vector3(), S = new THREE.Vector3();
  function hotMaterial(material) {
    const m = material.clone(); if (material.isShaderMaterial) return m;
    const prev = material.onBeforeCompile, key = material.customProgramCacheKey ? material.customProgramCacheKey() : '';
    m.onBeforeCompile = (s, r) => {
      if (prev) prev.call(material, s, r); s.uniforms.uFxNoise = { value: T0.noise };
      s.vertexShader = 'attribute float aHeat; varying float vHeat; varying vec3 vHP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHeat=aHeat; vHP=position;');
      s.fragmentShader = 'uniform sampler2D uFxNoise; varying float vHeat; varying vec3 vHP;\n' + BB + s.fragmentShader.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        { vec4 h1=texture2D(uFxNoise,vHP.xy*.23+vHP.z*.17), h2=texture2D(uFxNoise,vHP.zy*.61+vHP.x*.37);
          float crack=smoothstep(.62,.84,h1.y*.62+h2.y*.38+(h2.x-.5)*.12); float edge=smoothstep(.10,.55,length(fwidth(normal)))*.70*smoothstep(.40,.62,h1.x+.1);
          totalEmissiveRadiance*=.15; totalEmissiveRadiance+=bb(min(vHeat*(crack*.90+edge),.92)); }`);
    };
    m.customProgramCacheKey = () => 'fxhot' + key + (prev ? prev.toString().length : ''); return m;
  }
  function registerDebris(type, chunks, material) {
    if (debris[type]) for (const c of debris[type]) { group.remove(c.mesh); c.mesh.dispose(); }
    const m = hotMaterial(material);
    debris[type] = chunks.map(ch => {
      // la géométrie est partagée ; on n'ajoute l'attribut de chaleur que sur une enveloppe légère
      const g = new THREE.BufferGeometry(); g.index = ch.geometry.index; for (const k in ch.geometry.attributes) g.setAttribute(k, ch.geometry.attributes[k]); g.groups = ch.geometry.groups;
      if (!ch.geometry.boundingSphere) ch.geometry.computeBoundingSphere(); g.boundingSphere = ch.geometry.boundingSphere.clone();
      const heat = new THREE.InstancedBufferAttribute(new Float32Array(PER), 1); g.setAttribute('aHeat', heat);
      const mesh = new THREE.InstancedMesh(g, m, PER); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = false; mesh.count = 0; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(mesh);
      return { mesh, heat, c: ch.geometry.boundingSphere.center.clone(), r: ch.geometry.boundingSphere.radius, offset: ch.offset.clone(), i: 0, live: false, S: Array.from({ length: PER }, () => ({ born: FAR, p: new THREE.Vector3(), v: new THREE.Vector3(), vb: new THREE.Vector3(), ax: new THREE.Vector3(1, 0, 0), w: 0, life: 1 })) };
    });
  }
  const DRAG = .55;
  function updateDebris() {
    for (let ty = 0; ty < 3; ty++) { const L = debris[ty]; if (!L) continue;
      for (let c = 0; c < L.length; c++) { const d = L[c]; if (!d.live) continue; let n = 0; const ma = d.mesh.instanceMatrix.array;
        for (let i = 0; i < PER; i++) { const s = d.S[i], a = time - s.born; if (a < 0 || a >= s.life) continue; const e = (1 - Math.exp(-DRAG * a)) / DRAG, sc = 1 - smooth(.8, 1, a / s.life);
          V.copy(s.p).addScaledVector(s.vb, a).addScaledVector(s.v, e); Q.setFromAxisAngle(s.ax, s.w * a); if (s.q) Q.multiply(s.q);
          S.copy(d.c).multiplyScalar(-sc).applyQuaternion(Q).add(V); M.compose(S, Q, V.setScalar(sc)); M.toArray(ma, n * 16); d.heat.array[n] = Math.exp(-a * 1.25) * 1.12; n++; }
        d.mesh.count = n; d.live = n > 0; d.mesh.instanceMatrix.needsUpdate = true; d.heat.needsUpdate = true; } }
  }

  // ---------------------------------------------------------------- recettes
  const shock = []; const shockPool = Array.from({ length: 8 }, () => ({ pos: new THREE.Vector3(), vel: new THREE.Vector3(), r: 0, width: 0, k: 0, born: FAR, dur: 1, rMax: 1, amp: 1 })); let shockI = 0;
  function addShock(pos, vel, rMax, dur, amp) { const s = shockPool[shockI++ % shockPool.length]; s.pos.copy(pos); s.vel.copy(vel); s.born = time; s.dur = dur; s.rMax = rMax; s.amp = amp; if (!shock.includes(s)) shock.push(s); }
  const d3 = new THREE.Vector3(), ZERO = new THREE.Vector3(), tmp = new THREE.Vector3();
  const dir = () => { const z = R(-1, 1), a = R(0, 6.2832), s = Math.sqrt(1 - z * z); return d3.set(Math.cos(a) * s, Math.sin(a) * s, z); };
  let flashV = 0;

  function boom(p, v, S0, o) { // S0 = rayon du vaisseau ; tout est proportionnel
    const x = p.x, y = p.y, z = p.z, vx = v.x, vy = v.y, vz = v.z, t = time, big = o.big || 1, L = o.slow || 1, warm = o.cold ? 3 : 0;
    // 1. éclair
    glows.put(x, y, z, t, 0, 0, 0, 0, vx, vy, vz, .07 * Math.min(L, 1.6), S0 * 2.6, S0 * 5.2, R(0, 6.28), 0, 1, .92, .82, 16);
    glows.put(x, y, z, t, 0, 0, 0, 0, vx, vy, vz, .34 * L, S0 * 2.2, S0 * 4.6, R(0, 6.28), 2, 1, .36, .09, 1.6);
    // 2. fumée d'abord (dessous), puis le feu
    for (let i = 0; i < 8 * big; i++) { dir(); const s = S0 * R(.7, 2.6) / L; puffs.put(x + d3.x * S0 * .3, y + d3.y * S0 * .3, z + d3.z * S0 * .3, t + R(.02, .12) * L, d3.x * s, d3.y * s, d3.z * s, 1.5 / L, vx, vy, vz, R(.8, 1.5) * L, S0 * .8, S0 * R(1.7, 2.7), R(0, 6.28), 2 + (rnd() > .5 ? .5 : 0), 1, R(.5, .9), R(.8, 2.4), 1); }
    for (let i = 0; i < 6 * big; i++) { dir(); const s = S0 * R(3.5, 8) / L; puffs.put(x + d3.x * S0 * .4, y + d3.y * S0 * .4, z + d3.z * S0 * .4, t, d3.x * s, d3.y * s, d3.z * s, 4.2 / L, vx, vy, vz, R(.42, .85) * L, S0 * .35, S0 * R(.75, 1.2), 0, (rnd() > .5 ? 1 : 0) + (rnd() > .5 ? .5 : 0), R(.74, .90), 1, R(1.3, 2.6), 0); }
    for (let i = 0; i < 5 * big; i++) { dir(); const s = S0 * R(1.2, 3.2) / L; puffs.put(x + d3.x * S0 * .5, y + d3.y * S0 * .5, z + d3.z * S0 * .5, t + R(0, .09) * L, d3.x * s, d3.y * s, d3.z * s, 3.2 / L, vx, vy, vz, R(.6, 1.25) * L, S0 * .5, S0 * R(.95, 1.5), R(0, 6.28), (rnd() > .5 ? 1 : 0) + (rnd() > .5 ? .5 : 0), R(.76, .92), 1, 0, 0); }
    puffs.put(x, y, z, t, 0, 0, 0, 0, vx, vy, vz, 1.05 * L, S0 * .75, S0 * 2.15, R(0, 6.28), rnd() > .5 ? 1 : .5, .94, 1, 0, 0);
    // 3. étincelles : gerbe rapide, gerbe lente, jets
    const ns = (o.sparks || 90);
    for (let i = 0; i < ns; i++) { dir(); const f = rnd(), s = S0 * (2.5 + 17 * f * f) / L; sparks.put(x + d3.x * S0 * .3, y + d3.y * S0 * .3, z + d3.z * S0 * .3, t + R(0, .03), d3.x * s, d3.y * s, d3.z * s, R(.9, 2.2) / L, vx, vy, vz, R(.45, 1.7) * L, S0 * R(.006, .015), R(.05, .15) * L, R(.72, 1.02), warm, R(.8, 1.5), rnd(), R(.75, 1.2), 0); }
    for (let j = 0; j < 4 * big; j++) { dir(); const jx = d3.x, jy = d3.y, jz = d3.z, s0 = S0 * R(9, 17) / L; for (let i = 0; i < 13; i++) { dir(); const c = .10, s = s0 * R(.35, 1); sparks.put(x, y, z, t + R(0, .05), (jx + d3.x * c) * s, (jy + d3.y * c) * s, (jz + d3.z * c) * s, 1.7 / L, vx, vy, vz, R(.5, 1.25) * L, S0 * R(.010, .022), R(.09, .22) * L, R(.85, 1.05), warm, 1.5, rnd() * .5, 1, 0); } }
    // 4. éclats
    for (let i = 0; i < 20 * big; i++) { dir(); const s = S0 * R(1, 6.5) / L, k = S0 * R(.03, .10), life = R(1.2, 2.6) * L; const px = x + d3.x * S0 * .4, py = y + d3.y * S0 * .4, pz = z + d3.z * S0 * .4, dx = d3.x * s, dy = d3.y * s, dz = d3.z * s;
      shards.put(px, py, pz, t, dx, dy, dz, DRAG / L, vx, vy, vz, life, k * R(.3, 1), k * R(.8, 2.2), k * R(.2, .8), 0, R(-9, 9) / L, R(-9, 9) / L, R(-9, 9) / L, R(.7, 1.1));
      if (i % 2) sparks.put(px, py, pz, t, dx, dy, dz, DRAG / L, vx, vy, vz, life * .6, k * .26, R(.10, .24) * L, .64, 0, .55, .4, .8, 0); }
    // 5. anneau et onde
    const tx = R(-.6, .6) + 1.2 * (rnd() > .5 ? 1 : -1), ty = R(-.5, .5);
    if (!o.noRing) rings.put(x, y, z, t, 0, 0, 0, 0, vx, vy, vz, .75 * L, S0 * .8, S0 * 6.2, tx, ty, 3.6, 2.2, 1.25, .30);
    addShock(p, v, S0 * 6.2, .7 * L, o.amp || 1);
    light(0, p, 42 * S0 * S0 * big, .75 * L, 1, .60, .30, v);
  }
  /** size : 1 = éclaireur (rayon 8 m) ; toutes les dimensions de l'explosion en découlent. o.quat facultatif : orientation du vaisseau détruit. */
  function explosion(pos, vel, o = {}) {
    const S0 = 8 * (o.size || 1), kind = o.kind || 'enemy', v = vel || ZERO;
    boom(pos, v, S0, kind === 'core' ? { big: 1.7, slow: 1.5, sparks: 170, amp: 1.5 } : kind === 'player' ? { big: 1.6, slow: 1.25, sparks: 150, amp: 1.3 } : { big: 1, sparks: 90 });
    if (kind !== 'enemy') for (let i = 0; i < 3; i++) { dir(); tmp.copy(pos).addScaledVector(d3, S0 * 1.1); const s = S0 * .9; const d = .12 + i * .1; puffs.put(tmp.x, tmp.y, tmp.z, time + d, d3.x * s, d3.y * s, d3.z * s, 2, v.x, v.y, v.z, 1.2, S0 * .3, S0 * 1.25, R(0, 6.28), i & 1, 1, 1, 0, 0); glows.put(tmp.x, tmp.y, tmp.z, time + d, 0, 0, 0, 0, v.x, v.y, v.z, .12, S0 * 1.5, S0 * 4, 0, 0, 1, .85, .65, 14); }
    const L = kind === 'enemy' ? debris[o.type | 0] : null;
    if (L) for (const c of L) { const s = c.S[c.i++ % PER]; c.live = true; dir(); s.born = time; s.life = R(2.4, 3.6); s.p.copy(c.offset); s.q = o.quat ? (s.qq || (s.qq = new THREE.Quaternion())).copy(o.quat) : null; if (o.quat) s.p.applyQuaternion(o.quat); s.v.copy(s.p).normalize().multiplyScalar(.8).add(d3).normalize().multiplyScalar(S0 * R(.9, 2.6)); s.p.add(pos); s.vb.copy(v); s.ax.copy(dir()); s.w = R(1.5, 6) * (rnd() > .5 ? 1 : -1);
      for (let i = 0; i < 3; i++) sparks.put(s.p.x + R(-.3, .3) * c.r, s.p.y + R(-.3, .3) * c.r, s.p.z + R(-.3, .3) * c.r, time, s.v.x, s.v.y, s.v.z, DRAG, v.x, v.y, v.z, s.life * R(.4, .7), c.r * R(.03, .07), R(.10, .24), .60, 0, .5, .5, .8, 0); }
  }
  function iceBurst(pos, r, vel) {
    const v = vel || ZERO, x = pos.x, y = pos.y, z = pos.z, t = time;
    glows.put(x, y, z, t, 0, 0, 0, 0, v.x, v.y, v.z, .10, r * 1.2, r * 2.6, R(0, 6.28), 0, .55, .8, 1, 5);
    for (let i = 0; i < 7; i++) { dir(); const s = r * R(.8, 3.2); puffs.put(x + d3.x * r * .4, y + d3.y * r * .4, z + d3.z * r * .4, t + R(0, .06), d3.x * s, d3.y * s, d3.z * s, 2, v.x, v.y, v.z, R(.7, 1.6), r * .6, r * R(1.4, 2.3), R(0, 6.28), 2 + (rnd() > .5 ? .5 : 0), 0, R(.7, 1), R(.2, 1), 2); }
    for (let i = 0; i < 46; i++) { dir(); const f = rnd(), s = r * R(.6, 5), k = r * (.04 + .22 * f * f * f); shards.put(x + d3.x * r * .6, y + d3.y * r * .6, z + d3.z * r * .6, t, d3.x * s, d3.y * s, d3.z * s, .7, v.x, v.y, v.z, R(1, 2.4), k * R(.35, .9), k * R(.8, 1.9), k * R(.3, .8), 1, R(-6, 6), R(-6, 6), R(-6, 6), 0); }
    for (let i = 0; i < 55; i++) { dir(); const s = r * R(1.5, 9); sparks.put(x + d3.x * r * .5, y + d3.y * r * .5, z + d3.z * r * .5, t, d3.x * s, d3.y * s, d3.z * s, 1.6, v.x, v.y, v.z, R(.4, 1.3), r * R(.004, .010), R(.03, .07), R(.5, 1), 1, 1, 1, .8, 0); }
    addShock(pos, v, r * 5, .45, .5);
  }
  const KIND = { ice: 1, metal: 0, shield: 2 };
  function spark(pos, normal, kind = 'metal', n = 14) {
    const h = KIND[kind] ?? 0, cv = camVel, k = h === 0 ? 0 : h;
    for (let i = 0; i < n; i++) { dir(); if (d3.dot(normal) < 0) d3.negate(); d3.addScaledVector(normal, .7); const s = R(6, 42); sparks.put(pos.x, pos.y, pos.z, time, d3.x * s, d3.y * s, d3.z * s, 2.4, cv.x, cv.y, cv.z, R(.2, .75), R(.012, .03), R(.03, .07), R(.75, 1), k, 1.2, rnd(), .9, 0); }
    const c = h === 1 ? [.6, .85, 1] : h === 2 ? [.25, .9, 1] : WARM; glows.put(pos.x, pos.y, pos.z, time, 0, 0, 0, 0, cv.x, cv.y, cv.z, .09, .8, 2.2, R(0, 6.28), 0, c[0], c[1], c[2], 5);
    if (h === 2) rings.put(pos.x, pos.y, pos.z, time, 0, 0, 0, 0, cv.x, cv.y, cv.z, .4, .4, 5, Math.asin(clamp(-normal.y, -1, 1)), Math.atan2(normal.x, normal.z), .6, 2.6, 3.2, .3);
    if (h === 1) for (let i = 0; i < 6; i++) { dir(); const s = R(4, 16), q = R(.05, .22); shards.put(pos.x, pos.y, pos.z, time, d3.x * s, d3.y * s, d3.z * s, 1, cv.x, cv.y, cv.z, R(.5, 1.1), q * .6, q, q * .5, 1, R(-8, 8), R(-8, 8), R(-8, 8), 0); }
  }
  const WARM = [1, .75, .45];
  function muzzle(pos, d) {
    const c = camVel; glows.put(pos.x, pos.y, pos.z, time, 0, 0, 0, 0, c.x, c.y, c.z, .05, .8, 1.35, R(-.15, .15), 1, .45, .72, 1, 10);
    sparks.put(pos.x + d.x * 2.6, pos.y + d.y * 2.6, pos.z + d.z * 2.6, time, d.x * 45, d.y * 45, d.z * 45, 0, c.x, c.y, c.z, .06, .13, .055, 1, 3, 1.3, 0, 1, 0);
    for (let i = 0; i < 5; i++) { dir(); const s = R(8, 26); sparks.put(pos.x, pos.y, pos.z, time, d.x * s * 2 + d3.x * s * .5, d.y * s * 2 + d3.y * s * .5, d.z * s * 2 + d3.z * s * .5, 3, c.x, c.y, c.z, R(.07, .18), .012, .03, .8, 3, .8, 0, .8, 0); }
    light(1, pos, 90, .09, .5, .75, 1, c);
  }
  function impact(pos) {
    glows.put(pos.x, pos.y, pos.z, time, 0, 0, 0, 0, 0, 0, 0, .10, 2, 5, R(0, 6.28), 0, 1, .86, .7, 12);
    for (let i = 0; i < 3; i++) { dir(); const s = R(3, 9); puffs.put(pos.x, pos.y, pos.z, time, d3.x * s, d3.y * s, d3.z * s, 3, 0, 0, 0, R(.25, .5), .5, R(1.3, 2.2), R(0, 6.28), i & 1, .95, 1, i ? 1 : 0, 0); }
    for (let i = 0; i < 22; i++) { dir(); const s = R(10, 85); sparks.put(pos.x, pos.y, pos.z, time, d3.x * s, d3.y * s, d3.z * s, 2.4, 0, 0, 0, R(.2, .7), R(.03, .07), R(.04, .09), R(.8, 1), 0, 1.3, rnd(), 1, 0); }
    light(1, pos, 1500, .16, 1, .7, .4);
  }
  let trailAcc = 0, trailDt = 1 / 60;
  function trailSmoke(pos, vel, k) {
    if (k <= 0) return; trailAcc += trailDt * (14 + 26 * k); const v = vel || ZERO;
    while (trailAcc >= 1) { trailAcc -= 1; dir(); const back = rnd() * trailDt, x = pos.x - v.x * back, y = pos.y - v.y * back, z = pos.z - v.z * back; // la fumée reste sur place, étirée dans le sens du vol
      puffs.put(x, y, z, time, -v.x * .10 + d3.x * 2, -v.y * .10 + d3.y * 2, -v.z * .10 + d3.z * 2, 1.2, v.x * .82, v.y * .82, v.z * .82, R(.7, 1.3), .35, R(1.5, 2.7) * (.6 + .5 * k), R(0, 6.28), 2 + (rnd() > .5 ? .5 : 0), .9 * k, .6 + .4 * k, R(1.4, 3), 1);
      if (k > .35 && rnd() < k * .8) puffs.put(x, y, z, time, -v.x * .07 + d3.x, -v.y * .07 + d3.y, -v.z * .07 + d3.z, 2, v.x * .97, v.y * .97, v.z * .97, R(.16, .34), .25, R(.6, 1.1), R(0, 6.28), rnd() > .5 ? 1 : 0, .9, .9, 1.4, 0);
      if (rnd() < .3 + k * .5) { const s = R(2, 9); sparks.put(x, y, z, time, d3.x * s, d3.y * s, d3.z * s, 1, v.x * .85, v.y * .85, v.z * .85, R(.3, .9), R(.012, .028), .04, R(.7, .95), 0, 1, 1, .9, 0); } }
  }

  // ---------------------------------------------------------------- agonie du géant
  const BR = 430, EV = []; { const r = rng(4242); for (let i = 0; i < 30; i++) { const u = (i + r() * .7) / 30, k = .02 + .76 * Math.pow(u, .72); const a = r() * 6.283, z = r() * 2 - 1, s = Math.sqrt(1 - z * z), q = BR * (.35 + .65 * r()); EV.push({ k, x: Math.cos(a) * s * q, y: z * q * .55, z: Math.sin(a) * s * q, S: 48 + 80 * r() * (.5 + k) }); } }
  let bk = 0, bFinal = false;
  function bossDeath(pos, k) {
    if (k < bk) { bk = 0; bFinal = false; }
    for (const e of EV) if (e.k > bk && e.k <= k) { tmp.set(pos.x + e.x, pos.y + e.y, pos.z + e.z); boom(tmp, ZERO, e.S, { big: 1, slow: 2.3, sparks: 60, amp: .35, noRing: true }); flashV = Math.max(flashV, .10); }
    if (k > .55 && k < .82) { // le cœur s'emballe : lumière qui se contracte
      const q = (k - .55) / .27; glows.put(pos.x, pos.y, pos.z, time, 0, 0, 0, 0, 0, 0, 0, .10, BR * (1.9 - 1.1 * q), BR * (2.1 - 1.1 * q), 0, 2, 1, .55 + .3 * q, .25 + .45 * q, .7 + 2.0 * q * q);
      if (rnd() < .8) { dir(); const s = BR * 1.6; sparks.put(pos.x + d3.x * s, pos.y + d3.y * s, pos.z + d3.z * s, time, -d3.x * s * 1.7, -d3.y * s * 1.7, -d3.z * s * 1.7, 0, 0, 0, 0, .5, 1.4, .16, .8, 0, 1, 0, 1, 0); } }
    if (k >= .82 && !bFinal) { bFinal = true; const x = pos.x, y = pos.y, z = pos.z, t = time;
      glows.put(x, y, z, t, 0, 0, 0, 0, 0, 0, 0, .22, BR * 5, BR * 10, .3, 0, 1, .93, .85, 14);
      glows.put(x, y, z, t, 0, 0, 0, 0, 0, 0, 0, 2.6, BR * 3, BR * 4.4, 0, 2, 1, .42, .13, 2.6);
      for (let i = 0; i < 14; i++) { dir(); const s = BR * R(.5, 1.6); puffs.put(x + d3.x * BR * .5, y + d3.y * BR * .4, z + d3.z * BR * .5, t + R(.1, .5), d3.x * s, d3.y * s, d3.z * s, .55, 0, 0, 0, R(4.5, 7), BR * .7, BR * R(1.5, 2.3), R(0, 6.28), 2 + (i & 1) * .5, 1, .85, R(.4, 1.6), 1); }
      for (let i = 0; i < 26; i++) { dir(); const s = BR * R(1, 4.2), j = i < 13; puffs.put(x + d3.x * BR * .4, y + d3.y * BR * .35, z + d3.z * BR * .4, t + R(0, .25), d3.x * s, d3.y * s * .8, d3.z * s, 1.3, 0, 0, 0, R(1.8, 4.2), BR * .3, BR * R(.55, 1.15), R(0, 6.28), (i & 1) + (i & 2 ? .5 : 0), .90, 1, j ? R(1.4, 3) : 0, 0); }
      puffs.put(x, y, z, t, 0, 0, 0, 0, 0, 0, 0, 3.4, BR * .6, BR * 2.5, 1, 0, .93, 1, 0, 0); puffs.put(x, y, z, t + .1, 60, 40, 0, .5, 0, 0, 0, 4.4, BR * .5, BR * 1.9, 4, 1.5, .97, 1, 0, 0);
      for (let i = 0; i < 620; i++) { dir(); const f = rnd(), s = BR * (.8 + 7 * f * f); sparks.put(x + d3.x * BR * .3, y + d3.y * BR * .3, z + d3.z * BR * .3, t + R(0, .12), d3.x * s, d3.y * s, d3.z * s, R(.35, .9), 0, 0, 0, R(2, 6), R(1, 3.4), R(.12, .34), R(.75, 1.05), 0, 1.4, rnd(), R(.8, 1.3), 0); }
      for (let i = 0; i < 170; i++) { dir(); const s = BR * R(.4, 3), q = R(5, 26); shards.put(x + d3.x * BR * .6, y + d3.y * BR * .5, z + d3.z * BR * .6, t, d3.x * s, d3.y * s, d3.z * s, .25, 0, 0, 0, R(5, 8), q * .6, q * R(1, 2.2), q * .4, 0, R(-2, 2), R(-2, 2), R(-2, 2), 1.2); if (i & 1) sparks.put(x + d3.x * BR * .6, y + d3.y * BR * .5, z + d3.z * BR * .6, t, d3.x * s, d3.y * s, d3.z * s, .25, 0, 0, 0, R(2, 4), q * .25, R(.5, 1), .66, 0, .8, .3, 1, 0); }
      rings.put(x, y, z, t, 0, 0, 0, 0, 0, 0, 0, 3.4, BR * .8, BR * 11, 1.33, .22, 7, 4.8, 2.9, .16);
      addShock(pos, ZERO, BR * 9, 2.4, 1.6); light(0, pos, 1.6e7, 3.2, 1, .74, .48); flashV = 1; }
    bk = k;
  }

  // ---------------------------------------------------------------- boucle
  const camVel = new THREE.Vector3(), camPrev = new THREE.Vector3(); let hasPrev = false; const sz = new THREE.Vector2();
  function update(dt, t, camera) {
    time += dt; uT.value = time; trailDt = dt || 1 / 60;
    if (camera) { if (hasPrev && dt > 0) { tmp.copy(camera.position).sub(camPrev).multiplyScalar(1 / dt); if (tmp.lengthSq() < 9e4) camVel.lerp(tmp, .5); } camPrev.copy(camera.position); hasPrev = true; }
    puffs.flush(); sparks.flush(); glows.flush(); rings.flush(); shards.flush(); updateDebris();
    for (let i = 0; i < 2; i++) { const l = lights[i], u = l.userData, a = (time - u.born) / u.dur; if (a >= 1 || u.peak === 0) { l.intensity = 0; u.peak = 0; } else { l.intensity = u.peak * (1 - a) * (1 - a) * (.88 + .12 * Math.sin(time * 71 + i)); l.position.addScaledVector(u.vel, dt); } }
    let n = 0; for (let i = 0; i < shock.length; i++) { const s = shock[i], a = (time - s.born) / s.dur; if (a >= 1) continue; const e = 1 - Math.pow(1 - a, 2.2); s.r = s.rMax * e; s.width = s.rMax * (.05 + .10 * a); s.k = s.amp * (1 - a) * (1 - a); s.pos.addScaledVector(s.vel, dt); shock[n++] = s; } shock.length = n;
    flashV = Math.max(0, flashV - dt * (flashV > .3 ? 1.6 : 1.2)); api.flash = flashV * flashV;
  }
  function reset() { puffs.clear(); sparks.clear(); glows.clear(); rings.clear(); shards.clear(); gBolt.instanceCount = 0; uB.uK.value = 0; uVel.value.set(0, 0, 0); shock.length = 0; for (const s of shockPool) s.born = FAR; for (const l of lights) { l.intensity = 0; l.userData.peak = 0; }
    for (const L of debris) if (L) for (const c of L) { c.live = false; c.mesh.count = 0; c.i = 0; for (const s of c.S) s.born = FAR; } rnd = rng(9173); time = 0; uT.value = 0; bk = 0; bFinal = false; hasPrev = false; camVel.set(0, 0, 0); trailAcc = 0; flashV = 0; api.flash = 0; shockI = 0; }
  const api = { registerDebris, explosion, iceBurst, spark, muzzle, impact, bolts, beam, trailSmoke, speedDust, bossDeath, update, reset, shock, group, lights, flash: 0, _atlas: T0.atlas };
  return api;
}
