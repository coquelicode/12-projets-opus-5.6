import * as THREE from 'three';
import { HAZE, SUN, fsPass, rng, clamp, lerp, smooth, V } from './common.js';
const TILE = 256, GR = 8; // 8 variantes x 8 phases
export function bakeSmoke(renderer, noise) {
  const rt = new THREE.WebGLRenderTarget(TILE * GR, TILE * GR, { count: 2, type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true });
  const p = fsPass(/* glsl */`precision highp float;precision highp sampler3D;in vec2 vUv;uniform sampler3D uN;uniform vec2 uT;layout(location=0) out vec4 A;layout(location=1) out vec4 B;
  float D(vec3 p){ float r=length(p); if(r>1.)return 0.; float ph=uT.y; vec3 o=vec3(uT.x*.37,uT.x*.71,uT.x*.13+ph*.05);
    vec3 w=(textureLod(uN,p*.16+o,0.).rga-.5)*.45; vec3 q=p+w;
    float n=textureLod(uN,q*.19+o,0.).g*.55+textureLod(uN,q*.42+o*1.7,0.).g*.32+textureLod(uN,q*.95+o*2.3,0.).b*.17;
    n=smoothstep(.36,.74,n); float d=n*mix(1.25,1.05,ph)-pow(r,1.8)*mix(1.02,.98,ph)-mix(.0,.10,ph); return clamp(d*mix(4.6,2.0,ph),0.,1.)*(1.-smoothstep(.78,1.,r)); }
  float tau(vec3 p,vec3 l){float s=0.,t=.05;for(int i=0;i<5;i++){s+=D(p+l*t)*(.05+t*.45);t*=1.75;}return s;}
  float sh(float t){return exp(-t*4.2)*.74+exp(-t*1.1)*.26;}
  void main(){vec2 c=vUv*2.-1.;float T=1.;vec3 a=vec3(0.),b=vec3(0.);float ht=0.;
    if(dot(c,c)<1.) for(int i=0;i<34;i++){vec3 p=vec3(c,1.-(float(i)+.5)/17.);float d=D(p);if(d<.004)continue;float al=1.-exp(-d*.36);float w=T*al;
      a+=w*vec3(sh(tau(p,vec3(1,0,0))),sh(tau(p,vec3(-1,0,0))),sh(tau(p,vec3(0,1,0))));b+=w*vec3(sh(tau(p,vec3(0,-1,0))),sh(tau(p,vec3(0,0,1))),sh(tau(p,vec3(0,0,-1))));ht+=w*d;T*=1.-al;if(T<.01)break;}
    float A0=1.-T;float k=1./max(A0,.02);A=vec4(a*k,A0);B=vec4(b*k,ht*k);}`,
    { uN: { value: noise }, uT: { value: new THREE.Vector2() } }, { glslVersion: THREE.GLSL3, vertexShader: `out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}` });
  const gl = renderer.getContext(); renderer.autoClear = false; rt.textures.forEach(t => t.generateMipmaps = false);
  for (let v = 0; v < GR; v++) for (let k = 0; k < GR; k++) { rt.viewport.set(k * TILE, v * TILE, TILE, TILE); rt.scissor.copy(rt.viewport); rt.scissorTest = true; p.u.uT.value.set(v + 1, k / (GR - 1)); if (v === GR - 1 && k === GR - 1) rt.textures.forEach(t => t.generateMipmaps = true); p.draw(renderer, rt); gl.finish(); }
  return rt.textures;
}
function sprayTexture() { // 4 variantes de gouttelettes
  const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), r = rng(9); g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'lighter';
  for (let t = 0; t < 4; t++) { const cx = (t % 2) * 512 + 256, cy = (t >> 1) * 512 + 256; const q = g.createRadialGradient(cx, cy, 0, cx, cy, 190); q.addColorStop(0, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(cx - 250, cy - 250, 500, 500);
    const lob = [r() * 6.28, r() * 6.28, r() * 6.28]; for (let i = 0; i < 1000; i++) { const a = r() * 6.283, lb = .62 + .2 * Math.sin(a * 2 + lob[0]) + .18 * Math.sin(a * 5 + lob[1]), d = Math.pow(r(), .9) * 245 * lb, R = .55 + r() ** 7 * 4.2 * (1 - d / 300); g.fillStyle = `rgba(255,255,255,${(.12 + r() * .7) * Math.pow(Math.max(0, 1 - d / 262), 1.1)})`; g.beginPath(); g.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, R, R * (1 + r() * 1.6), 0, 0, 7); g.fill(); } }
  const x = new THREE.CanvasTexture(cv); x.anisotropy = 4; return x;
}
const MAX = 14000;
export class Particles {
  constructor(atlas) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.arr = ['iA', 'iB', 'iC', 'iD'].map(n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }); this.geo = g;
    this.buf = new Float32Array(MAX * 16); this.n = 0; this.order = new Uint32Array(MAX); this.key = new Float32Array(MAX);
    const u = this.u = { uA: { value: atlas[0] }, uB: { value: atlas[1] }, uS: { value: sprayTexture() }, uDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2(.2, 9000) }, uFL: { value: [...Array(4)].map(() => V()) }, uFC: { value: [...Array(4)].map(() => V()) } };
    const mk = soft => new THREE.ShaderMaterial({ uniforms: u, defines: soft ? { SOFT: 1 } : {}, transparent: true, depthWrite: false, depthTest: !soft, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */`attribute vec4 iA,iB,iC,iD;varying vec2 vC;varying vec4 vB,vCol;varying vec3 vW,vR,vU,vF;varying float vS;varying float vZ;
      void main(){ vC=position.xy;vB=iB;vCol=iC;vS=iA.w; vec3 c=iA.xyz,f=normalize(cameraPosition-c); vec3 r,u; vec3 p;
        if(iB.z>=100.){ vec3 ax=iD.xyz; float L=length(ax); ax=L>1e-4?ax/L:vec3(0.,1.,0.); r=normalize(cross(ax,f)); u=ax; p=c+r*position.x*iA.w+ax*position.y*(L*.5+iA.w); }
        else { vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); float s=sin(iB.x),k=cos(iB.x); r=R*k+U*s;u=U*k-R*s; p=c+(r*position.x+u*position.y)*iA.w; }
        vR=r;vU=u;vF=f;vW=p; vec4 v=viewMatrix*vec4(p,1.); vZ=-v.z; gl_Position=projectionMatrix*v; }`,
      fragmentShader: /* glsl */`precision highp float;varying vec2 vC;varying vec4 vB,vCol;varying vec3 vW,vR,vU,vF;varying float vS;varying float vZ;
      uniform sampler2D uA,uB,uS,uDepth;uniform vec2 uRes,uNF;uniform vec3 uFL[4],uFC[4];${HAZE}
      vec3 fire(float t){t=clamp(t,0.,1.6);return vec3(1.,.17,.018)*smoothstep(.10,.55,t)*1.55+vec3(1.,.33,.045)*smoothstep(.48,1.05,t)*2.7+vec3(1.,.66,.30)*smoothstep(.95,1.6,t)*6.5;}
      float six(vec3 l,vec3 a,vec3 b){vec3 q=l*l;return q.x*(l.x>0.?a.x:a.y)+q.y*(l.y>0.?a.z:b.x)+q.z*(l.z>0.?b.y:b.z);}
      vec3 loc(vec3 l){return vec3(dot(l,vR),dot(l,vU),dot(l,vF));}
      void main(){
        float soft=smoothstep(.15,1.6+vS*.25,vZ);
        #ifdef SOFT
          float z=texture2D(uDepth,gl_FragCoord.xy/uRes).r*2.-1.; float zl=2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); float dz=zl-vZ; if(dz<0.)discard; if(vB.z<200.)soft*=clamp(dz/(vS*.45+.05),0.,1.);
        #endif
        float dist=length(vW-cameraPosition); vec3 vd=(vW-cameraPosition)/dist; float hz=hazeAmt(dist,vW.y);
        if(vB.z>=200.){ // étincelles
          float d=exp(-vC.x*vC.x*5.)*smoothstep(1.,.2,abs(vC.y)); gl_FragColor=vec4(vCol.rgb*vCol.a*d*vB.y*soft*(1.-hz),0.); return; }
        if(vB.z>=100.){ // embruns
          float id=vB.z-100.; vec2 uv=(vC*.5+.5+vec2(mod(id,2.),floor(id*.5)))*.5; float a=texture2D(uS,uv).r; a=clamp(a*1.9-vB.w*.25,0.,1.)*vB.y*soft*smoothstep(1.,.8,length(vC)); if(a<.003)discard;
          float back=pow(max(dot(vd,SUN_DIR),0.),6.); vec3 L=SUN_COL*(.55+back*2.6)*vCol.a+vec3(.11,.145,.195)*.9;
          for(int i=0;i<4;i++){vec3 l=uFL[i]-vW;L+=uFC[i]/(dot(l,l)+6.)*.16;}
          vec3 c=mix(L*vCol.rgb,hazeColor(vd),hz); gl_FragColor=vec4(c*a,a); return; }
        float ph=clamp(vB.w,0.,.999)*7.; float k=floor(ph),fr=ph-k; vec2 q=vC*.49+.5; vec2 u0=(vec2(k,vB.z)+q)/8.,u1=(vec2(min(k+1.,7.),vB.z)+q)/8.;
        vec4 a=mix(texture2D(uA,u0),texture2D(uA,u1),fr),b=mix(texture2D(uB,u0),texture2D(uB,u1),fr); float al=a.a*vB.y*soft; if(al<.002)discard;
        vec3 sl=loc(SUN_DIR); float mu=dot(vd,SUN_DIR); float hg=.55+2.6*pow(max(mu,0.),5.)*(1.-a.a*.72);
        vec3 L=SUN_COL*1.75*six(sl,a.rgb,b.rgb)*hg*smoothstep(-2.,6.,vW.y+3.);
        vec3 up=loc(vec3(0.,1.,0.)); L+=vec3(.085,.115,.160)*(six(up,a.rgb,b.rgb)*.95+.22)+hazeColor(vd)*.10;
        for(int i=0;i<4;i++){vec3 l=uFL[i]-vW;float d2=dot(l,l);float dl=sqrt(d2);vec3 e=uFC[i]/(d2+16.)*(six(loc(l/dl),a.rgb,b.rgb)*.42+.03);L+=e/(1.+dot(e,vec3(.3))*.16);}
        vec3 c=vCol.rgb*L; c=mix(c,hazeColor(vd),hz);
        float t=vCol.a*(b.a*.75+a.a*.42); vec3 em=fire(t); float cover=1.-smoothstep(.25,1.,t)*.5; em*=mix(vec3(1.),vec3(b.y),.55)*1.25;
        gl_FragColor=vec4(c*al*cover+em*al*(1.-hz*.6),al);
      }` });
    this.soft = mk(true); this.hard = mk(false); this.mesh = new THREE.Mesh(g, this.soft); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh);
  }
  reset() { this.n = 0; }
  push(x, y, z, size, rot, alpha, kind, phase, r, g, b, heat, ax = 0, ay = 0, az = 0) { if (this.n >= MAX || alpha < .004) return; const o = this.n++ * 16, B = this.buf; B[o] = x; B[o + 1] = y; B[o + 2] = z; B[o + 3] = size; B[o + 4] = rot; B[o + 5] = alpha; B[o + 6] = kind; B[o + 7] = phase; B[o + 8] = r; B[o + 9] = g; B[o + 10] = b; B[o + 11] = heat; B[o + 12] = ax; B[o + 13] = ay; B[o + 14] = az; }
  upload(cam) { const p = cam.position, d = V(); cam.getWorldDirection(d); const n = this.n, B = this.buf; const ord = this.order.subarray(0, n); for (let i = 0; i < n; i++) { ord[i] = i; const o = i * 16; this.key[i] = (B[o] - p.x) * d.x + (B[o + 1] - p.y) * d.y + (B[o + 2] - p.z) * d.z; } ord.sort((a, b) => this.key[b] - this.key[a]); const A = this.arr.map(a => a.array); for (let i = 0; i < n; i++) { const s = ord[i] * 16, t = i * 4; for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) A[k][t + j] = B[s + k * 4 + j]; } this.arr.forEach(a => { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }); this.geo.instanceCount = n; }
}
const WIND = V(2.6, .15, .9);
const h1 = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// =============== Émetteurs (fonctions pures du temps) ===============
export class FX {
  constructor(P, scene) {
    this.P = P; this.ev = []; this.lights = []; this.rings = []; this.debris = []; this.balls = []; this.recoils = []; this.seed = 1;
    const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a34, roughness: .85 }); this.dm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), wood, 1600); this.dm.castShadow = true; this.dm.frustumCulled = false; scene.add(this.dm);
    this.bm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 4), new THREE.MeshStandardMaterial({ color: 0x100f0f, roughness: .62, metalness: .35, emissive: 0xff3a08, emissiveIntensity: .012 }), 40); this.bm.frustumCulled = false; this.bm.castShadow = true; scene.add(this.bm);
  }
  add(t0, t1, fn) { this.ev.push({ t0, t1, fn }); }
  light(t0, dur, pos, col, I, shape) { this.lights.push({ t0, dur, pos, col, I, shape }); }
  // ----- Tir de canon : p, d en repère monde ; ship : vitesse héritée
  cannon(t0, p, d, vel, big = 1) {
    const r = rng(this.seed++ * 977), P = this.P, N = 46, a = []; const sd = V(-d.z, 0, d.x);
    for (let i = 0; i < N; i++) { const q = r(), sp = .05 + .16 * r(), th = r() * 6.283; a.push({ v: lerp(5, 78, Math.pow(i / N, 1.7)) * big, lx: Math.cos(th) * sp, ly: Math.sin(th) * sp + .02, s: (1.0 + 2.1 * r() + (1 - i / N) * .9) * big, rot: r() * 6.28, w: (r() - .5) * 1.4, k: r() * 8 | 0, dl: r() * .045, g: .60 + r() * .22, life: 4 + r() * 4, ph: r() * 6.28 }); }
    this.add(t0, t0 + 11, t => { for (const o of a) { const s = t - t0 - o.dl; if (s < 0) continue; const D = o.v / 5.2 * (1 - Math.exp(-5.2 * s)), g = 1 - Math.exp(-s * 2.6); const wx = WIND.x * (s - g * .3) + Math.sin(s * .9 + o.ph) * .5 * g, wy = .35 * s + D * .02 + Math.cos(s * .7 + o.ph) * .3 * g, wz = WIND.z * s; const f = o.lx * D * 1.4, h = o.ly * D * 1.4; const size = (.32 + (o.s - .3) * g + s * .30) * 1.1, al = Math.min(1, s * 40) * Math.pow(clamp(1 - s / o.life), 1.3) * .92; const heat = 1.12 * Math.exp(-s * 11) * (1 - D / 22) + .0; P.push(p.x + d.x * D + sd.x * f + wx + vel.x * s * .35, p.y + d.y * D + h + wy, p.z + d.z * D + sd.z * f + wz, size, o.rot + o.w * g, al, o.k, clamp(s / o.life * 1.25), o.g, o.g * .985, o.g * .96, Math.max(0, heat)); } });
    const sp = []; for (let i = 0; i < 46; i++) sp.push({ v: 18 + r() * 62, a: (r() - .5) * .42, b: (r() - .4) * .36, l: .18 + r() * .5, s: .018 + r() * .022 });
    this.add(t0, t0 + .8, t => { const s = t - t0; for (const o of sp) { if (s > o.l) continue; const e = (1 - Math.exp(-4 * s)) / 4, q = Math.exp(-4 * s); const vx = (d.x + sd.x * o.a) * o.v, vy = (d.y + o.b) * o.v, vz = (d.z + sd.z * o.a) * o.v; P.push(p.x + vx * e, p.y + vy * e - 4.9 * s * s, p.z + vz * e, o.s, 0, 1 - s / o.l, 200, 0, 1, .5, .16, 34, vx * q * .02, (vy * q - 9.8 * s) * .02, vz * q * .02); } });
    // langue de feu
    this.add(t0, t0 + .16, t => { const s = t - t0, k = Math.exp(-s * 20); for (let i = 0; i < 9; i++) { const D = (i + .4) * .62 * (1 + s * 6); P.push(p.x + d.x * D, p.y + d.y * D, p.z + d.z * D, (.34 + .13 * Math.sin((i + 1) / 10 * 3.14) * 5) * (1 + s * 5) * big, h1(i + t0) * 6.28, k * .95, (i * 3) % 8, .12, .7, .6, .5, 1.45 * k * (1 - i * .06)); } });
    this.light(t0, .5, p.clone().addScaledVector(d, 2.2), [1, .46, .15], 620 * big, s => Math.min(1, s * 90) * Math.exp(-s * 15));
  }
  ball(t0, p, q, tof, ox = {}) { const v = V((q.x - p.x) / tof, (q.y - p.y) / tof + 4.905 * tof, (q.z - p.z) / tof); const at = t => { const s = t - t0; return V(p.x + v.x * s, p.y + v.y * s - 4.905 * s * s, p.z + v.z * s); }; this.balls.push({ t0, t1: t0 + tof, at, r: ox.r || .15 });
    this.add(t0, t0 + tof + 1.2, t => { const e = Math.min(t, t0 + tof); for (let k = 0; k < (ox.trail || 14); k++) { const tb = e - (k + 1) * (ox.step || .016) + ((t0 * 60) % 1) * .0; if (tb < t0 + .05) break; const a = t - tb, c = at(tb); const al = .16 * Math.exp(-a * 5) * (ox.tk || 1); this.P.push(c.x, c.y + a * .3, c.z, .13 + a * 1.1, h1(k + t0) * 6.28 + tb * 9, al, (Math.floor(tb * 60) % 8 + 8) % 8, .35, .62, .6, .58, 0); } }); return at; }
  // ----- Gerbe d'eau
  splash(t0, p, k = 1) {
    const r = rng(this.seed++ * 331), a = []; const n = Math.round(230 * k); for (let i = 0; i < n; i++) { const c = r(), th = r() * 6.283, core = i < n * .62; const up = core ? 6 + 11.5 * Math.pow(r(), .75) : 3 + 6 * r(), lat = core ? .25 + 1.15 * r() * r() : 2 + 3.4 * r(); a.push({ vx: Math.cos(th) * lat, vz: Math.sin(th) * lat, vy: up * Math.sqrt(k), s: core ? .30 + .55 * r() : .22 + .42 * r(), k: r() * 4 | 0, dl: r() * .10, g: .86 + r() * .14 }); }
    this.add(t0, t0 + 3.4, t => { for (const o of a) { const s = t - t0 - o.dl; if (s < 0) continue; const e = (1 - Math.exp(-.55 * s)) / .55; const y = p.y - .3 + o.vy * e - 4.6 * s * s; if (y < p.y - 1.2) continue; const vy = o.vy * Math.exp(-.55 * s) - 9.2 * s; const size = o.s * (.65 + s * 1.05) * Math.sqrt(k); this.P.push(p.x + o.vx * e * 1.25 + WIND.x * s * s * .28, y, p.z + o.vz * e * 1.25, size, 0, Math.min(1, s * 14) * clamp(1.15 - s * .42) * .85, 100 + o.k, clamp(s * .36), o.g, o.g, o.g, clamp(.55 + (y - p.y) * .1), o.vx * .16, vy * .16, o.vz * .16); } });
    for (let i = 0; i < 12; i++) { const th = r() * 6.28, q = r() * 1.6, sz = 1.2 + r() * 1.6, kk = r() * 8 | 0, vy = 2 + r() * 4.5; this.add(t0 + .05, t0 + 3.2, t => { const s = t - t0 - .05; this.P.push(p.x + Math.cos(th) * q * (1 + s) + WIND.x * s * .7, p.y + .5 + vy * (1 - Math.exp(-1.4 * s)), p.z + Math.sin(th) * q * (1 + s), sz * (.6 + s * .75) * k, th * 3 + s * .2, .40 * Math.min(1, s * 7) * Math.pow(clamp(1 - s / 3.1), 1.4), kk, clamp(.3 + s * .25), .92, .95, 1, 0); }); }
    this.rings.push({ t0, x: p.x, z: p.z, f: s => [1.0 + 3.2 * (1 - Math.exp(-s * 1.4)) * k, Math.exp(-s * .42) * Math.min(1, s * 9)] });
  }
  // ----- Impact dans la coque
  impact(t0, p, n, vel, k = 1) {
    const r = rng(this.seed++ * 613), P = this.P; const tg = V(-n.z, 0, n.x);
    for (let i = 0; i < 46 * k; i++) { const sp = 5 + 24 * r() ** 1.6, a = (r() - .5) * 1.8, b = (r() - .25) * 1.5; const v = n.clone().addScaledVector(tg, a).add(V(0, b, 0)).multiplyScalar(sp).add(vel); const L = .15 + r() ** 3 * 1.9; this.debris.push({ t0, p: p.clone().add(V((r() - .5) * .8, (r() - .5) * .7, 0)), v, w: V(r() - .5, r() - .5, r() - .5).multiplyScalar(26), rot: V(r() * 6, r() * 6, r() * 6), s: V(L, .03 + r() * .09, .04 + r() * .16), c: .35 + r() * .9 }); }
    for (let i = 0; i < 17 * k; i++) { const sp = 2 + 15 * r() ** 1.6, a = (r() - .5) * 1.5, b = (r() - .35) * 1.2, v = n.clone().addScaledVector(tg, a).add(V(0, b, 0)).multiplyScalar(sp), kk = r() * 8 | 0, ro = r() * 6.28, s1 = .7 + r() * 1.6, g = .30 + r() * .2, life = 1.8 + r() * 2.6; this.add(t0, t0 + life, t => { const s = t - t0, e = (1 - Math.exp(-4.4 * s)) / 4.4; P.push(p.x + v.x * e + (WIND.x * .6 + vel.x * .5) * s, p.y + v.y * e + .4 * s, p.z + v.z * e + WIND.z * s * .6, .25 + s1 * (1 - Math.exp(-s * 3)) + s * .35, ro + s * .3, Math.min(1, s * 30) * Math.pow(clamp(1 - s / life), 1.4) * .62, kk, clamp(.05 + s / life), g * 1.05, g * .88, g * .68, 1.15 * Math.exp(-s * 15)); }); }
    const sp = []; for (let i = 0; i < 80 * k; i++) sp.push({ v: n.clone().addScaledVector(tg, (r() - .5) * 2.2).add(V(0, (r() - .3) * 1.8, 0)).multiplyScalar(6 + 24 * r()), l: .3 + r() * .9, s: .015 + r() * .03 });
    this.add(t0, t0 + 1.2, t => { const s = t - t0; for (const o of sp) { if (s > o.l) continue; const e = (1 - Math.exp(-1.8 * s)) / 1.8, q = Math.exp(-1.8 * s); P.push(p.x + (o.v.x) * e + vel.x * s, p.y + o.v.y * e - 4.9 * s * s, p.z + o.v.z * e, o.s, 0, 1 - s / o.l, 200, 0, 1, .46, .13, 22, o.v.x * q * .024, (o.v.y * q - 9.8 * s) * .024, o.v.z * q * .024); } });
    this.light(t0, .5, p.clone().addScaledVector(n, 1.2), [1, .5, .18], 420 * k, s => Math.min(1, s * 60) * Math.exp(-s * 13));
  }
  // ----- Incendie attaché à un navire
  fire(t0, t1, ship, lp, R = 1, I = 1, smoke = 1) {
    const sd = this.seed++ * 57, rate = 34 * I, P = this.P;
    this.add(t0, t1 + 7, t => { const M = ship.poseAt(Math.min(t, t1)); const L = 1.15, i0 = Math.max(0, Math.ceil((t - L - t0) * rate)), i1 = Math.floor((Math.min(t, t1) - t0) * rate); for (let i = i0; i <= i1; i++) { const tb = t0 + i / rate, s = t - tb, a = h1(i + sd) * 6.283, q = Math.sqrt(h1(i * 1.7 + sd)) * R, up = 2.4 + 2.6 * h1(i * 2.3 + sd); const c = lp.clone().add(V(Math.cos(a) * q, 0, Math.sin(a) * q)).applyMatrix4(M); const gr = clamp((t - t0) / .6); const lf = L * (.6 + .4 * h1(i * 3.1 + sd)); if (s > lf) continue; P.push(c.x + WIND.x * s * s * .9 + Math.sin(s * 7 + i) * .15, c.y + up * s + .5 * s * s, c.z + WIND.z * s * s * .7, (.42 + .62 * R * (.4 + s * .7)) * gr, h1(i * 5.1) * 6.28 + s * 1.5, .82 * Math.min(1, s * 9) * Math.pow(1 - s / lf, .55), (i * 5 + sd) % 8 | 0, clamp(.25 + s / lf * .65), .16, .13, .11, 1.42 * Math.pow(1 - s / lf, .75)); }
      const rs = 9 * smoke, Ls = 6.5, k0 = Math.max(0, Math.ceil((t - Ls - t0) * rs)), k1 = Math.floor((Math.min(t, t1) - t0) * rs); for (let i = k0; i <= k1; i++) { const tb = t0 + i / rs, s = t - tb, a = h1(i * 7.7 + sd) * 6.283, q = h1(i * 4.3 + sd) * R * .8; const c = lp.clone().add(V(Math.cos(a) * q, 1.2 * R, Math.sin(a) * q)).applyMatrix4(M); const g = .085 + .06 * h1(i * 9.1); P.push(c.x - 1.5 * s + WIND.x * .62 * s * 1.3 + Math.sin(s * .8 + i) * .6, c.y + 3.1 * s - .12 * s * s, c.z + WIND.z * s * .8 + Math.cos(s * .7 + i * 2) * .5, (.8 + 1.05 * s) * (.6 + .5 * R), h1(i * 3.3) * 6.28 + s * .25, .74 * Math.min(1, s * 2.2) * Math.pow(clamp(1 - s / Ls), 1.1), (i * 3 + sd) % 8 | 0, clamp(s / Ls), g, g * .95, g * .9, .30 * Math.exp(-s * 3)); }
      const re = 26 * I, Le = 2.6, e0 = Math.max(0, Math.ceil((t - Le - t0) * re)), e1 = Math.floor((Math.min(t, t1) - t0) * re); for (let i = e0; i <= e1; i++) { const s = t - t0 - i / re, a = h1(i * 1.9 + sd) * 6.283; const c = lp.clone().add(V(Math.cos(a) * R * .7, .3, Math.sin(a) * R * .7)).applyMatrix4(M); const vy = 3 + 3.5 * h1(i * 8.8); const wx = WIND.x * s * .8 + Math.sin(s * 5 + i) * .4, wz = Math.cos(s * 4.1 + i * 3) * .5 + WIND.z * s; P.push(c.x + wx, c.y + vy * s, c.z + wz, .022, 0, clamp(1 - s / Le) * (.6 + .4 * Math.sin(s * 22 + i)), 200, 0, 1, .42, .1, 20, .05, vy * .02, .02); } });
    this.light(t0, t1 - t0 + 1, t => lp.clone().add(V(0, 1.5, 0)).applyMatrix4(ship.poseAt(t)), [1, .42, .12], 130 * I * R, (s, t) => clamp(s * 2) * (.8 + .2 * Math.sin(t * 23) * Math.sin(t * 17.3)));
  }
  // ----- Explosion de la sainte-barbe
  explosion(t0, p, k = 1) {
    const r = rng(this.seed++ * 419), P = this.P, a = [];
    for (let i = 0; i < 230; i++) { const th = r() * 6.283, cz = r() * 1.25 - .25, sn = Math.sqrt(Math.max(0, 1 - cz * cz)); const f = Math.pow(r(), .5), v = (9 + 46 * f) * k; a.push({ vx: Math.cos(th) * sn * v, vy: (cz * 1.05 + .25) * v, vz: Math.sin(th) * sn * v, dr: 2.5 + r() * 1.1, s: (2.6 + 3.8 * r()) * k, k: r() * 8 | 0, rot: r() * 6.28, w: (r() - .5) * 1.6, h: 1.0 + r() * .55, c: .75 + r() * 1.5, g: .055 + r() * .07, life: 4.5 + r() * 4, dl: r() * .07, b: 1.5 + r() * 3.5 }); }
    this.add(t0, t0 + 9, t => { for (const o of a) { const s = t - t0 - o.dl; if (s < 0) continue; const e = (1 - Math.exp(-o.dr * s)) / o.dr, g = 1 - Math.exp(-s * 3.4); P.push(p.x + o.vx * e + WIND.x * s * .6, p.y + o.vy * e + o.b * s * g, p.z + o.vz * e + WIND.z * s * .6, .5 + o.s * g + s * .95, o.rot + o.w * g + s * .1, Math.min(1, s * 50) * Math.pow(clamp(1 - s / o.life), .9), o.k, clamp(s / o.life * 1.05), o.g, o.g * .93, o.g * .87, o.h * Math.exp(-s * o.c * 1.05) * 1.12); } });
    const col = []; for (let i = 0; i < 70; i++) col.push({ y: r(), th: r() * 6.28, k: r() * 8 | 0, s: 2 + r() * 2.6, g: .06 + r() * .05, h: 1.2 + r() * .5 }); this.add(t0 + .1, t0 + 9, t => { const s = t - t0 - .1; for (const o of col) { const H = (6 + 24 * o.y) * (1 - Math.exp(-s * 1.7)); const R = (1.4 + 2.2 * o.y * o.y) * (1 - Math.exp(-s * 2)); P.push(p.x + Math.cos(o.th + s * .4) * R + WIND.x * s * .5 * o.y, p.y + H, p.z + Math.sin(o.th + s * .4) * R, o.s * (.4 + s * .55), o.th * 2 + s * .25, .9 * Math.min(1, s * 6) * clamp(1 - s / 8), o.k, clamp(s / 7), o.g, o.g * .93, o.g * .86, o.h * Math.exp(-s * 1.05)); } });
    const sp = []; for (let i = 0; i < 1500; i++) { const th = r() * 6.283, cz = r() * 1.2 - .15, sn = Math.sqrt(Math.max(0, 1 - cz * cz)), v = 12 + 62 * r() ** 1.3; sp.push([Math.cos(th) * sn * v, (cz + .2) * v, Math.sin(th) * sn * v, .8 + 2.9 * r(), .025 + .055 * r() ** 2, r()]); }
    this.add(t0, t0 + 3.8, t => { const s = t - t0; for (const [vx, vy, vz, l, sz, f] of sp) { if (s > l) continue; const e = (1 - Math.exp(-.95 * s)) / .95, q = Math.exp(-.95 * s); const y = p.y + vy * e - 4.6 * s * s; if (y < -1) continue; P.push(p.x + vx * e + Math.sin(s * 3 + f * 9) * .4 * s, y, p.z + vz * e, sz, 0, Math.pow(1 - s / l, .7) * (.7 + .3 * Math.sin(s * 30 + f * 60)), 200, 0, 1, .44 - s * .05, .11, 30, vx * q * .022, (vy * q - 9.2 * s) * .022, vz * q * .022); } });
    for (let i = 0; i < 26; i++) { const th = r() * 6.283, el = .25 + r() * 1.05, v = 17 + 20 * r(), vx = Math.cos(th) * Math.cos(el) * v, vy = Math.sin(el) * v, vz = Math.sin(th) * Math.cos(el) * v; const at = s => { const e = (1 - Math.exp(-.35 * s)) / .35; return [p.x + vx * e, p.y + vy * e - 4.7 * s * s, p.z + vz * e]; }; const kk = r() * 8 | 0; // traînées fumantes
      this.add(t0, t0 + 5.5, t => { const s = t - t0, st = .035; for (let j = 0; j < 62; j++) { const sb = j * st; if (sb > s) break; const c = at(sb); if (c[1] < 0) break; const g = s - sb; const al = .62 * clamp(1 - g / 2.6) * clamp(1 - sb / 2.6); P.push(c[0] + WIND.x * g * .5, c[1] + g * .4, c[2] + WIND.z * g * .5, .28 + g * .95, h1(j + i * 9) * 6.28 + g * .4, al, (kk + j) % 8, clamp(.1 + g / 2.6), .085, .078, .07, 1.4 * Math.exp(-g * 5.5)); } });
      this.debris.push({ t0, p: p.clone(), v: V(vx, vy, vz), w: V(r() - .5, r() - .5, r() - .5).multiplyScalar(14), rot: V(r() * 6, r() * 6, r() * 6), s: V(1.2 + r() * 3.2, .2 + r() * .25, .2 + r() * .4), c: .25, drag: .35, g: 9.4 }); }
    for (let i = 0; i < 420; i++) { const th = r() * 6.283, el = r() * 1.5, v = 8 + 34 * r(); const L = .3 + r() ** 2.5 * 3.6; this.debris.push({ t0: t0 + r() * .05, p: p.clone().add(V((r() - .5) * 14, (r() - .3) * 3, (r() - .5) * 5)), v: V(Math.cos(th) * Math.cos(el) * v, Math.sin(el) * v, Math.sin(th) * Math.cos(el) * v), w: V(r() - .5, r() - .5, r() - .5).multiplyScalar(18), rot: V(r() * 6, r() * 6, r() * 6), s: V(L, .05 + r() * .14, .08 + r() * .28), c: .2 + r() * .6 }); }
    this.light(t0, 7, p.clone().add(V(0, 7, 0)), [1, .38, .10], 5000 * k, s => Math.min(1, s * 45) * (Math.exp(-s * 3.2) + .20 * Math.exp(-s * .65)));
    this.shock = { t0, x: p.x, z: p.z };
  }
  // ----- Embruns d'étrave
  bowSpray(ship, T0, T1, amp = 1) { const P = this.P, sd = this.seed++ * 91; this.add(T0, T1, t => { const rate = 260, L = 1.5; for (let i = Math.ceil((t - L) * rate); i <= t * rate; i++) { const tb = i / rate, s = t - tb; const M = ship.poseAt(tb), sl = clamp(.40 + ship.dive(tb) * .8, 0.08, 1.6) * amp; if (h1(i * 1.31 + sd) > sl) continue; const sg = i & 1 ? 1 : -1, u = .985 - .22 * Math.pow(h1(i * 2.7 + sd), 1.6), mist = i % 5 === 0;
      const lp = ship.model.surf(u, .6, sg); lp.z += sg * .35; const c = lp.applyMatrix4(M); c.y = ship.wave(c.x, c.z, tb) + .1; const up = (1.6 + 4.6 * h1(i * 3.9 + sd)) * (.55 + sl * .55), lat = sg * (2.2 + 3.4 * h1(i * 5.3 + sd)); const e = (1 - Math.exp(-.7 * s)) / .7, y = c.y + up * e - 4.4 * s * s; if (y < c.y - 1.2) continue;
      if (mist) P.push(c.x + 2.6 * e, y + .2 + s * .5, c.z + lat * e * .8, .45 + s * 1.5, h1(i) * 6.28 + s * .4, .34 * Math.min(1, s * 8) * Math.pow(clamp(1 - s / L), 1.3), i % 8, clamp(.35 + s * .4), .95, .97, 1, 0);
      else P.push(c.x + 2.6 * e, y, c.z + lat * e, (.34 + .5 * h1(i * 7.1)) * (.7 + s * 1.2), 0, Math.min(1, s * 12) * clamp(1.05 - s / L) * .5, 100 + (i % 4), clamp(.1 + s * .6), 1, 1, 1, .75, .3, (up - 9 * s) * .16, lat * .14); } }); }
  // ----- Évaluation à l'instant t
  eval(t, cam) {
    const P = this.P; P.reset(); for (const e of this.ev) if (t >= e.t0 && t < e.t1) e.fn(t);
    const L = []; for (const l of this.lights) { const s = t - l.t0; if (s < 0 || s > l.dur) continue; const p = typeof l.pos === 'function' ? l.pos(t) : l.pos, I = l.I * l.shape(s, t); L.push({ p, I, c: l.col, k: I / (60 + p.distanceToSquared(cam)) }); } L.sort((a, b) => b.k - a.k); this.active = L.slice(0, 4);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), S = V(), c = new THREE.Color(); let n = 0;
    for (const d of this.debris) { const s = t - d.t0; if (s < 0 || s > 5 || n >= 1600) continue; const k = d.drag || .8, e = (1 - Math.exp(-k * s)) / k; const p = V(d.p.x + d.v.x * e, d.p.y + d.v.y * e - (d.g ? 4.7 : 4.5) * s * s, d.p.z + d.v.z * e); if (p.y < -2) continue; q.setFromEuler(new THREE.Euler(d.rot.x + d.w.x * s, d.rot.y + d.w.y * s, d.rot.z + d.w.z * s)); m.compose(p, q, d.s); this.dm.setMatrixAt(n, m); this.dm.setColorAt(n++, c.setRGB(d.c, d.c * .8, d.c * .62)); } this.dm.count = n; this.dm.instanceMatrix.needsUpdate = true; if (this.dm.instanceColor) this.dm.instanceColor.needsUpdate = true;
    n = 0; for (const b of this.balls) { if (t < b.t0 || t > b.t1 || n >= 40) continue; m.compose(b.at(t), q.identity(), S.setScalar(b.r)); this.bm.setMatrixAt(n++, m); } this.bm.count = n; this.bm.instanceMatrix.needsUpdate = true;
  }
}
