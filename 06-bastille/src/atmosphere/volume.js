// World-space smoke volume. Puffs (pure functions of time, see cues.js) are splatted slice by slice into an RGBA16F 3D texture.
// A puff is NOT a ball: it is a soft anisotropic kernel, bent by a world-space warp shared by all its neighbours, then torn by 3 octaves of rolling
// billow noise in its own frame. Neighbours therefore melt into one folded mass.
// D: R white smoke, G dust, B heat, A soot (all extinction in 1/m, except heat). Then
// Lt (half res): R optical depth toward the sun, G sky visibility, B irradiance of flashes/torches through the smoke, A blurred density
// Sd (quarter res): 1 - distance to the nearest puff / dmax, for empty-space skipping.
import * as THREE from 'three'; import { Pass } from '../engine.js';
export const MAXP = 1600, NL = 8;
const AT = ['a0', 'a1', 'a2', 'a3'];
export class Puffs {
  constructor() { for (const k of AT) this[k] = new Float32Array(MAXP * 4); this.n = 0; this.min = null; }
  // roll: rotation of the noise (rad); amt: tearing (relative to r); fq: lobes; ax: stretch vector (direction * (stretch-1))
  add(x, y, z, r, w, d, s, heat, seed, roll = 0, amt = .9, fq = .30, ax = 0, ay = 0, az = 0, cz = null) { // cz: how far (z, m) this puff's front has travelled; its warp field travels with it
    if (this.n >= MAXP || w + d + s + heat < 1e-4 || r <= 0) return; const m = this.min, M = this.max, R = r * (1.6 + Math.hypot(ax, ay, az) * 1.2);
    if (m && (x + R < m.x || y + R < m.y || z + R < m.z || x - R > M.x || y - R > M.y || z - R > M.z)) return; const i = this.n++ * 4;
    this.a0[i] = x; this.a0[i + 1] = y; this.a0[i + 2] = z; this.a0[i + 3] = r; this.a1[i] = w; this.a1[i + 1] = d; this.a1[i + 2] = heat; this.a1[i + 3] = s; this.a2[i] = seed % 97; this.a2[i + 1] = roll; this.a2[i + 2] = amt; this.a2[i + 3] = fq; this.a3[i] = ax; this.a3[i + 1] = ay; this.a3[i + 2] = az; this.a3[i + 3] = cz ?? 1e6;
  }
}
const rt3 = (n, f = THREE.LinearFilter) => { const t = new THREE.WebGL3DRenderTarget(n[0], n[2], n[1], { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: f, magFilter: f, depthBuffer: false, generateMipmaps: false }); t.texture.wrapS = t.texture.wrapT = t.texture.wrapR = THREE.ClampToEdgeWrapping; return t; };
const VS = /* glsl */`
attribute vec4 a0,a1,a2,a3; uniform vec3 bmin,bmax; uniform float ys,ext,minR; varying vec3 vP; varying vec4 vA,vC,vD; varying vec3 vX; varying float vZ;
void main(){ float r=max(a0.w,minR); float k=a0.w/r; float R=r*1.5*(1.+length(a3.xyz)*.8)+ext; float dy=ys-a0.y; float h=R*R-dy*dy; vA=vec4(a0.xyz,r); vC=a1*k*k; vD=a2; vX=a3.xyz; vZ=a3.w; vP=vec3(0.);
  if(h<=0.){ gl_Position=vec4(9.,9.,9.,1.); return; }
  vec2 xz=a0.xz+position.xy*sqrt(h); vP=vec3(xz.x,ys,xz.y); vec2 q=(xz-bmin.xz)/(bmax.xz-bmin.xz); gl_Position=vec4(q*2.-1.,0.,1.); }`;
const FS = /* glsl */`precision highp sampler3D;
uniform sampler3D tN,tC; uniform vec3 drift,bmin,bmax,edge,nmin,nmax; uniform float hole,vox; varying vec3 vP; varying vec4 vA,vC,vD; varying vec3 vX; varying float vZ;
void main(){ float r=vA.w; vec3 q=vP-vA.xyz; float al=length(vX); 
  vec3 wq=vZ>1e5?vP-drift:vP-vec3(0.,0.,vZ); vec3 w1=textureLod(tC,wq*.030/(1.+r*.08),0.).xyz-.5; q+=w1*r*1.5; 
  if(al>.01){ vec3 ax=vX/al; q-=ax*dot(q,ax)*(1.-1./(1.+al)); } q/=r;
  float l=length(q); if(l>1.5) discard;
  float s=sin(vD.y),c=cos(vD.y); vec3 k=q; k.yz=mat2(c,-s,s,c)*k.yz; vec3 sd=vec3(vD.x*.137,vD.x*.071,vD.x*.213);
  vec3 cu=textureLod(tC,k*.21+sd.zxy,0.).xyz-.5; vec3 kk=k+cu*.95; float f=min(vD.w,r/(16.*vox)); float c2=r/(17.*f*vox), w2=.36*smoothstep(.6,1.8,c2), w3=.12*smoothstep(1.2,3.,c2); // no detail finer than the voxels (it reads as sand)
  float b1=textureLod(tN,kk*f+sd,0.).g, b2=textureLod(tN,kk*f*2.1+sd.yzx,0.).g, b3=textureLod(tN,kk*f*3.9+sd.zxy,0.).g;
  float b=b1*(1.-w2-w3)+b2*w2+b3*w3;
  float d=.82-l+vD.z*1.7*(b-.60)+dot(cu,vec3(.4));
  float o=smoothstep(0.,.62,d); o*=mix(o,1.,.35); vec3 e0=(vP-bmin)/edge,e1=(bmax-vP)/edge; e0.y=1.; vec3 e=smoothstep(vec3(0.),vec3(1.),min(e0,e1)); o*=e.x*e.y*e.z; // never cut by the box
  if(hole>.5){ vec3 h0=(vP-nmin)/(nmax-nmin)*vec3(8.,8.,8.),h1=(nmax-vP)/(nmax-nmin)*8.; h0.y=1.; vec3 h=smoothstep(vec3(0.),vec3(1.),min(h0,h1)); o*=1.-h.x*h.y*h.z; } // the near box takes over there
  gl_FragColor=vC*o; }`;
const FSD = /* glsl */`uniform float ext; varying vec3 vP; varying vec4 vA; varying vec3 vX; void main(){ float d=length(vP-vA.xyz)-vA.w*1.5*(1.+length(vX)*.8); gl_FragColor=vec4(clamp(1.-max(d,0.)/ext,0.,1.)); }`;
export class SmokeVolume {
  constructor(ctx, noise, def) {
    this.def = def; const n = this.dims = def.dims; const r = this.r = ctx.renderer; this.min = new THREE.Vector3(); this.max = new THREE.Vector3(); this.size = new THREE.Vector3(...def.size); this.drift = new THREE.Vector3(); this.place(def.min);
    this.D = rt3(n); this.nl = n.map(v => Math.ceil(v / 2)); this.Lt = rt3(this.nl); this.ns = n.map(v => Math.ceil(v / 4)); this.Sd = rt3(this.ns);
    this.vox = Math.max(this.size.x / n[0], this.size.y / n[1], this.size.z / n[2]);
    this.ext = Math.max(this.size.x, this.size.y, this.size.z) * .22;
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.puffs = new Puffs(); this.puffs.min = this.min; this.puffs.max = this.max; for (const k of AT) { const a = new THREE.InstancedBufferAttribute(this.puffs[k], 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
    const U = { bmin: { value: this.min }, bmax: { value: this.max }, minR: { value: this.vox * .8 }, tN: { value: noise.noise }, tC: { value: noise.curl }, drift: { value: this.drift }, edge: { value: this.size.clone().multiplyScalar(1 / 8) }, nmin: { value: new THREE.Vector3() }, nmax: { value: new THREE.Vector3(1, 1, 1) }, hole: { value: 0 }, vox: { value: this.vox } }; this.U = U; this.uy = { value: 0 };
    const mk = (fs, eq, ext) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: { ...U, ys: this.uy, ext: { value: ext } }, depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendEquation: eq, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
    const mesh = m => { const s = new THREE.Scene(), o = new THREE.Mesh(g, m); o.frustumCulled = false; s.add(o); return s; };
    this.sSplat = mesh(mk(FS, THREE.AddEquation, 0)); this.sSdf = mesh(mk(FSD, THREE.MaxEquation, this.ext));
    this.pLight = new Pass(/* glsl */`precision highp sampler3D; uniform sampler3D tD; uniform vec3 bmin,bsz,sun; uniform float yl,vx; uniform vec4 fl[${NL}]; varying vec2 vUv;
      float S(vec3 q){ if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))) return 0.; vec4 d=textureLod(tD,q.xzy,0.); return d.r+d.g+d.a; }
      void main(){ vec3 q=vec3(vUv.x,yl,vUv.y); vec3 sd=sun/bsz; float t=vx*.9,ds=vx*1.1,tau=0.; for(int i=0;i<18;i++){ tau+=S(q+sd*(t+ds*.5))*ds; t+=ds; ds*=1.17; }
        float sky=0.; for(int k=0;k<6;k++){ float a=float(k)*1.2566; vec3 dd=k==5?vec3(0.,1.,0.):normalize(vec3(cos(a),.75,sin(a))); float u=0.,tt=vx,dt=vx*1.8; for(int i=0;i<4;i++){ u+=S(q+dd/bsz*(tt+dt*.5))*dt; tt+=dt; dt*=1.8; } sky+=exp(-u*.55); }
        float f=0.; vec3 P=bmin+q*bsz; for(int k=0;k<${NL};k++){ if(fl[k].w<=0.) continue; vec3 v=fl[k].xyz-P; float l=length(v),u=0.; if(fl[k].w/(l*l)<.004) continue; for(int i=0;i<6;i++) u+=S(q+v/bsz*((float(i)+.5)/6.)); u*=l/6.; f+=fl[k].w/(l*l+.25)*(exp(-u)+.35*exp(-u*.3)); }
        float bl=0.; for(int x=0;x<8;x++){ vec3 o=vec3((x&1)*2-1,(x&2)-1,(x&4)/2-1); bl+=S(q+o*vx*1.6/bsz); }
        gl_FragColor=vec4(tau,sky/6.,min(f,2e4),bl/8.); }`,
      { tD: { value: this.D.texture }, bmin: { value: this.min }, bsz: { value: this.size }, sun: { value: new THREE.Vector3() }, yl: { value: 0 }, vx: { value: this.vox }, fl: { value: Array.from({ length: NL }, () => new THREE.Vector4()) } });
  }
  place(m) { const d = this.dims, v = [0, 1, 2].map(i => this.def.size[i] / d[i]); this.min.set(...m.map((x, i) => Math.round(x / v[i]) * v[i])); this.max.copy(this.min).add(this.size); } // snapped to voxels
  // lights: [[x,y,z,intensity]...] (max 8)
  fill(sunDir, lights) {
    const { r, geo } = this, n = this.puffs.n; geo.instanceCount = n; this.empty = !n; if (!n) return; for (const k of AT) { const a = geo.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
    r.setClearColor(0x000000, 0);
    for (let i = 0; i < this.dims[1]; i++) { this.uy.value = this.min.y + (i + .5) / this.dims[1] * this.size.y; r.setRenderTarget(this.D, i); r.clear(); r.render(this.sSplat, Pass.cam); }
    for (let i = 0; i < this.ns[1]; i++) { this.uy.value = this.min.y + (i + .5) / this.ns[1] * this.size.y; r.setRenderTarget(this.Sd, i); r.clear(); r.render(this.sSdf, Pass.cam); }
    const u = this.pLight.u; u.sun.value.copy(sunDir); u.fl.value.forEach((v, i) => lights[i] ? v.set(...lights[i]) : v.set(0, 0, 0, 0));
    for (let i = 0; i < this.nl[1]; i++) { u.yl.value = (i + .5) / this.nl[1]; r.setRenderTarget(this.Lt, i); r.render(this.pLight.scene, Pass.cam); }
  }
  dispose() { this.D.dispose(); this.Lt.dispose(); this.Sd.dispose(); this.geo.dispose(); }
}
