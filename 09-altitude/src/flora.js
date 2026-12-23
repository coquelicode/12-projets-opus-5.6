// The coral forest: leaf atlas, four species, three levels of detail, and the meadow underfoot.
import * as THREE from 'three';
import { G, COMMON, std, useG, mulberry, clamp, smooth } from './common.js';
import { X0, X1, Z0, Z1, centerX, HALO, CENOTE, TREE, CAVE, table, TN } from './path.js';
import { ground, groundN, maskAt } from './bake.js';
import { Geo, V, fb } from './geo.js';

// ---- leaf atlas, 4 x 2 cells
export function leafAtlas() {
  const S = 512, c = document.createElement('canvas'); c.width = S * 4; c.height = S * 2; const g = c.getContext('2d'), R = mulberry(7);
  const cell = (i, f) => { g.save(); g.translate(i % 4 * S, (i >> 2) * S); g.beginPath(); g.rect(4, 4, S - 8, S - 8); g.clip(); f(); g.restore(); };
  const leaf = (x, y, a, l, w, v) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * .25, -w, l * .75, -w, l, 0); g.bezierCurveTo(l * .75, w, l * .25, w, 0, 0); g.fill(); g.fillStyle = `rgba(255,255,255,.16)`; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * .25, -w, l * .75, -w, l, 0); g.fill(); g.restore(); };
  const spray = (n, l, w, rad) => { for (let k = 0; k < n; k++) { const q = k / n, a = R() * 6.283, r = Math.pow(R(), .55) * rad * (1 - .22 * Math.sin(a * 3 + 1) * Math.sin(a * 5)); leaf(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r, a + (R() - .5) * 2, l * (.6 + R() * .7), w * (.7 + R() * .6), 95 + q * 120 + R() * 40 | 0); } };
  cell(0, () => spray(230, 74, 17, 205)); cell(1, () => spray(900, 30, 8, 226));
  cell(2, () => { g.lineCap = 'round'; for (let s = 0; s < 1; s += .013) { const x = S / 2, y = S - 14 - s * (S - 40), l = 210 * Math.pow(Math.sin(Math.min(1, s * 1.05 + .06) * Math.PI), .6); for (const d of [-1, 1]) leaf(x, y, -Math.PI / 2 + d * (1.25 - s * .75), l, 9, 120 + R() * 110 | 0); } g.strokeStyle = '#ddd'; g.lineWidth = 7; g.beginPath(); g.moveTo(S / 2, S - 8); g.lineTo(S / 2, 20); g.stroke(); });
  cell(3, () => { for (let k = 0; k < 15; k++) { const x0 = 30 + k / 14 * (S - 60) + (R() - .5) * 20, L = S * (.30 + R() * R() * .30 + .38 * Math.sin((k + .5) / 15 * 3.14)); for (let y = 6; y < L; y += 9) { const x = x0 + Math.sin(y * .012 + k) * 9; for (const d of [-1, 1]) leaf(x, y, Math.PI / 2 + d * (.75 + R() * .3), 30 * (1 - y / L * .45), 7, 100 + R() * 80 + y / S * 70 | 0); } } });
  cell(4, () => { for (let k = 0; k < 95; k++) { const x = S * (.12 + R() * .76), h = S * (.35 + R() * .58), b = (R() - .5) * 170, v = 90 + R() * 130 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(x - 7, S); g.quadraticCurveTo(x - 2, S - h * .6, x + b, S - h); g.quadraticCurveTo(x + 7, S - h * .55, x + 8, S); g.fill(); } });
  cell(5, () => { for (let k = 0; k < 26; k++) { const x = S * (.14 + R() * .72), h = S * (.3 + R() * .58), b = (R() - .5) * 90; g.strokeStyle = '#777'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, S); g.quadraticCurveTo(x, S - h * .6, x + b, S - h); g.stroke(); const n = 6, rr = 20 + R() * 16; for (let q = 0; q < n; q++) leaf(x + b, S - h, q / n * 6.283 + k, rr, rr * .38, 200 + R() * 55 | 0); } });
  cell(6, () => { g.translate(S / 2, S / 2); g.rotate(.5); const q = g.createLinearGradient(-190, 0, 200, 0); q.addColorStop(0, '#fff'); q.addColorStop(1, '#9a9a9a'); g.fillStyle = q; g.beginPath(); g.moveTo(-190, 0); g.bezierCurveTo(-120, -130, 90, -165, 200, -34); g.quadraticCurveTo(172, 0, 200, 40); g.bezierCurveTo(80, 150, -120, 110, -190, 0); g.fill(); });
  cell(7, () => { const q = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2 - 8); q.addColorStop(0, '#fff'); q.addColorStop(.3, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, S, S); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}
export const cellUV = i => { const x = (i % 4) / 4, y = 1 - ((i >> 2) + 1) / 2, e = .004; return [x + e, y + e * 2, x + .25 - e, y + .5 - e * 2]; };

// ---- species. aK = (kind 0 wood / 1 leaf, occlusion, sway)
function canopy(g, R, lobes, n, size, cell, flat = 0) {
  const tot = lobes.reduce((s, l) => s + l.r * l.r, 0), C = V(), N = V(), r = V(), u = V();
  for (const l of lobes) {
    const m = Math.max(3, Math.round(n * l.r * l.r / tot)), sq = l.sq ?? .6;
    for (let k = 0; k < m; k++) {
      const y = 1 - 2 * (k + .5) / m, a = k * 2.39996 + R() * .6, q = Math.sqrt(Math.max(0, 1 - y * y)); N.set(Math.cos(a) * q, y, Math.sin(a) * q); const dep = .62 + R() * .42;
      C.set(l.x + N.x * l.r * dep, l.y + N.y * l.r * sq * dep, l.z + N.z * l.r * dep); const oc = clamp(.42 + .36 * dep * (.5 + .5 * N.y) + .32 * smooth(-.4, .9, N.y)), sn = V(N.x, N.y / sq * .8 + .25, N.z).normalize();
      const f = V(N.x + (R() - .5) * 1.1, N.y * (1 + flat) + (R() - .5) * .9 + flat, N.z + (R() - .5) * 1.1).normalize(); r.set(R() - .5, R() - .5, R() - .5).cross(f).normalize(); u.crossVectors(f, r); const s = size * (.75 + R() * .5);
      const rr = r.clone(), uu = u.clone(); g.card(C, rr, uu, s, s, cellUV(cell), (a, b) => V().copy(sn).addScaledVector(rr, a * .42).addScaledVector(uu, b * .42).normalize(), { aK: [1, oc, .4 + C.y * .02] });
    }
  }
}
const limb = (g, pts, r0, r1, rs) => g.tube(new THREE.CatmullRomCurve3(pts).getPoints(pts.length * 3), t => r0 + (r1 - r0) * Math.pow(t, .75), rs, t => ({ aK: [0, .55 + .3 * (1 - t), 0] }));
const SPECIES = [
  { name: 'parasol', rad: 13, h: 27, make(q) { const g = new Geo({ aK: 3 }), R = mulberry(11), L = []; const T = V(1.5, 14, .6); limb(g, [V(0, -3, 0), V(.8, 4, -.4), V(-.7, 9, .5), T], 1.35, .7, q ? 5 : 8);
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 + .4, d = 6.5 + R() * 3.5, y = 19.5 + R() * 4.5, e = V(T.x + Math.cos(a) * d, y, T.z + Math.sin(a) * d); if (!q || k % 2 === 0) limb(g, [T, V(T.x + Math.cos(a) * d * .45, 16.5, T.z + Math.sin(a) * d * .45), e], .55, .16, q ? 3 : 5); L.push({ x: e.x, y: e.y + 1, z: e.z, r: 6.4 + R() * 1.6, sq: .36 }); } L.push({ x: 1, y: 25, z: .5, r: 7.8, sq: .38 }); canopy(g, R, L, q ? 40 : 130, q ? 9.2 : 6, 0, .7); return g; } },
  { name: 'plume', rad: 6, h: 36, make(q) { const g = new Geo({ aK: 3 }), R = mulberry(23), L = []; limb(g, [V(0, -3, 0), V(.4, 8, .2), V(0, 20, 0), V(.2, 33, 0)], .95, .12, q ? 4 : 7); for (let k = 0; k < 8; k++) { const t = k / 7; L.push({ x: Math.sin(k * 2.4) * 1.5, y: 7 + t * 27, z: Math.cos(k * 2.4) * 1.5, r: 4.7 * Math.pow(Math.sin((t * .84 + .14) * Math.PI), .7) + .8, sq: .95 }); } canopy(g, R, L, q ? 34 : 110, q ? 7.2 : 4.9, 0); return g; } },
  { name: 'weeper', rad: 12, h: 23, make(q) { const g = new Geo({ aK: 3 }), R = mulberry(37), L = [], T = V(-1.5, 12, 0); limb(g, [V(0, -3, 0), V(-1.4, 5, .4), T], 1.5, .85, q ? 5 : 8);
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283, e = V(T.x + Math.cos(a) * 7, 18.5, T.z + Math.sin(a) * 7); if (!q) limb(g, [T, V(T.x + Math.cos(a) * 3, 17, T.z + Math.sin(a) * 3), e], .6, .2, 5); L.push({ x: e.x * .8, y: 18.5, z: e.z * .8, r: 5.6, sq: .55 }); } canopy(g, R, L, q ? 16 : 56, q ? 8.5 : 6, 0, .4);
    const n = q ? 18 : 46; for (let k = 0; k < n; k++) { const a = k * 2.4, d = 3 + R() * 9, h = (6 + R() * 11) * (1 - d * .02), r = V(-Math.sin(a + (R() - .5) * 1.6), 0, Math.cos(a + (R() - .5) * 1.6)), o = V(Math.cos(a), .45, Math.sin(a)).normalize(), top = 21.5 - d * d * .036; g.card(V(T.x + Math.cos(a) * d, top - h * .5, T.z + Math.sin(a) * d), r, V(Math.cos(a) * .16, 1, Math.sin(a) * .16), q ? 7.5 : 4.6, h, cellUV(3), () => o, { aK: [1, .62 + R() * .3, 1.4] }); } return g; } },
  { name: 'fan', rad: 9, h: 20, make(q) { const g = new Geo({ aK: 3 }), R = mulberry(53), T = V(2.2, 15, 0); limb(g, [V(0, -3, 0), V(.3, 5, 0), V(1.1, 10, 0), T], .8, .45, q ? 4 : 6); const n = q ? 9 : 17; for (let k = 0; k < n; k++) { const a = k * 2.4, t = k / n, el = 1.15 - t * 1.5, L = 11 + R() * 3, d = V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), r = V(-Math.sin(a), 0, Math.cos(a)); const c1 = V().copy(T).addScaledVector(d, L * .25), d2 = V(d.x, d.y - .75, d.z).normalize(), up = V().crossVectors(d, r).normalize(); if (up.y < 0) up.negate();
      const [u0, v0, u1, v1] = cellUV(2), vm = (v0 + v1) / 2, x = { aK: [1, .6 + .4 * (1 - t), .9] }; g.card(c1, r, d, 7, L * .5, [u0, v0, u1, vm], () => up, x); const j = V().copy(T).addScaledVector(d, L * .5).addScaledVector(d2, L * .25); g.card(j, r, d2, 7, L * .5, [u0, vm, u1, v1], () => up, x); } return g; } }
];
const INST = /* glsl */`
attribute vec4 iA;attribute vec4 iB;varying vec3 vK;varying vec3 vTint;varying float vD;varying float vSeed;
vec3 tintOf(float s,float k){vec3 a;
  if(k<.5)a=s<.42?mix(vec3(.88,.15,.055),vec3(.95,.27,.09),s/.42):s<.72?mix(vec3(.95,.36,.11),vec3(.98,.52,.17),(s-.42)/.30):s<.88?mix(vec3(.72,.07,.05),vec3(.60,.05,.07),(s-.72)/.16):vec3(.95,.70,.52);
  else if(k<1.5)a=s<.5?mix(vec3(.96,.74,.58),vec3(.97,.60,.46),s*2.):mix(vec3(.93,.36,.18),vec3(.98,.50,.20),s*2.-1.);
  else if(k<2.5)a=mix(vec3(.97,.42,.10),vec3(.98,.66,.22),s); else a=mix(vec3(.05,.27,.17),vec3(.16,.42,.16),s); return a;}
`;
const XF = /* glsl */`
  float cr=cos(iB.x),sr=sin(iB.x); vec3 lp=transformed*iA.w; lp.xz=mat2(cr,-sr,sr,cr)*lp.xz; lp.x+=lp.y*iB.z;
  float wv=sin(uTime*1.3+iA.x*.05+iA.z*.04+lp.y*.08)+.5*sin(uTime*2.9+iA.x*.21+lp.x*.3); lp.xz+=vec2(.8,-.6)*wv*aK.z*.10*step(.5,aK.x)*iA.w;
  // the slipstream of the flyer
  vec3 pd=iA.xyz+lp-uPlayer; lp+=normalize(pd+vec3(0.,.01,0.))*exp(-dot(pd,pd)*.0045)*aK.z*1.6*step(.5,aK.x);
  transformed=iA.xyz+lp; vD=distance(iA.xyz,cameraPosition);`;
const LEAF_A = /* glsl */`vec2 q8=vUv*vec2(2048.,1024.);vec2 dx=dFdx(q8),dy=dFdy(q8);float lodL=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));vec4 lt=texture2D(uLeaf,vUv);`;
const DITH = `float dt8=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));`;

export class Flora {
  constructor(r, opaque, q) {
    this.atlas = leafAtlas(); this.uLeaf = { value: this.atlas }; this.R = mulberry(99); this.q = q; this.f = 0;
    this.species = SPECIES.map(s => ({ ...s, g: [s.make(0).build(new THREE.InstancedBufferGeometry()), s.make(1).build(new THREE.InstancedBufferGeometry())] }));
    this.bakeImpostors(r); this.place(); this.rng = { d0: 120 * q.tree, d1: 420 * q.tree };
    const near = { value: new THREE.Vector4() }, mid = { value: new THREE.Vector4() }, far = { value: new THREE.Vector4() }; this.uR = [near, mid, far];
    const mk = (range, key) => std({ side: THREE.DoubleSide, roughness: .8 }, {
      vPars: INST + 'attribute vec3 aK;varying vec2 vUv;', vNormal: `{float c2=cos(iB.x),s2=sin(iB.x);objectNormal.xz=mat2(c2,-s2,s2,c2)*objectNormal.xz;}`,
      vMain: XF + `vUv=uv;vK=aK;vSeed=iB.y;vTint=tintOf(iB.y,iB.w);`,
      fPars: `uniform sampler2D uLeaf;uniform vec4 uRg;varying vec3 vK;varying vec3 vTint;varying float vD;varying float vSeed;varying vec2 vUv;`,
      fColor: `${DITH} float fd=smoothstep(uRg.x,uRg.y,vD)*(1.-smoothstep(uRg.z,uRg.w,vD)); if(fd<=dt8*.98+.01)discard; vec3 col; float leafy=step(.5,vK.x);
        if(leafy>.5){${LEAF_A} if(lt.a*(1.+lodL*.28)<.5)discard; float b=lt.r/max(lt.a,.05); col=vTint*(.42+.85*b)*(.30+.85*vK.y); col=mix(col,col*vec3(1.1,1.35,.9),(b-.6)*.35); oAO=.35+.65*vK.y; oTrans=(.55+.5*b)*vK.y;}
        else{float bk=texture2D(uDet,vec2(vUv.x*.6,vUv.y*.06)).b; col=mix(vec3(.12,.075,.055),vec3(.46,.36,.28),bk)*(.5+.6*vK.y); oAO=.8;} diffuseColor.rgb=col;`,
      fNormal: `if(vK.x>.5){normal=normalize(vNormal);}`, key
    }, { uLeaf: this.uLeaf, uRg: range });
    const m0 = mk(near), m1 = mk(mid); m1.onBeforeCompile = m0.onBeforeCompile.bind(null); m1.customProgramCacheKey = m0.customProgramCacheKey;
    // same program, different range: rebind the uniform per material
    m1.onBeforeCompile = s => { m0.onBeforeCompile(s); s.uniforms.uRg = mid; };
    const dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); dep.onBeforeCompile = s => { useG(s.uniforms); s.uniforms.uLeaf = this.uLeaf;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${COMMON}${INST}attribute vec3 aK;varying vec2 vUvL;`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${XF}vUvL=uv;vK=aK;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uLeaf;varying vec2 vUvL;varying vec3 vK;`).replace('#include <map_fragment>', `if(vK.x>.5&&texture2D(uLeaf,vUvL).a<.4)discard;`); };
    const mi = std({ roughness: .85, side: THREE.DoubleSide }, {
      vPars: INST + 'attribute vec3 aK;varying vec2 vUv;varying vec3 vRt;',
      vMain: `vec3 tc=cameraPosition-iA.xyz; vec3 rt=normalize(vec3(tc.z,0.,-tc.x)); vRt=rt; float cw=iB.w<.5?17.:iB.w<1.5?19.5:iB.w<2.5?14.5:15.; vec3 lp=(rt*position.x*cw+vec3(0.,(position.y*.5+.5)*cw*2.-3.,0.))*iA.w; transformed=iA.xyz+lp; vD=length(tc);
        float vw=step(.5,fract(iB.x*1.7)); vUv=vec2((iB.w+uv.x)/4.,(vw+uv.y)/2.); vSeed=iB.y; vTint=tintOf(iB.y,iB.w); vK=vec3(1.,1.,0.);`, vNormal: `{vec3 t9=normalize(cameraPosition-iA.xyz);objectNormal=t9;}`,
      fPars: `uniform sampler2D uImA,uImN;uniform vec4 uRg;varying vec3 vK;varying vec3 vTint;varying float vD;varying float vSeed;varying vec2 vUv;varying vec3 vRt;`,
      fColor: `${DITH} float fd=smoothstep(uRg.x,uRg.y,vD)*(1.-smoothstep(uRg.z,uRg.w,vD)); if(fd<=dt8*.98+.01)discard; vec4 ia=texture2D(uImA,vUv); if(ia.a<.42)discard; ia.rgb/=ia.a; vec4 im=texture2D(uImN,vUv); im.rgb/=max(im.a,.1); vec3 nb=im.rgb*2.-1.; vec3 fw=normalize(cross(vRt,vec3(0.,1.,0.)));
        vec3 oN=normalize(vRt*nb.x+vec3(0.,1.,0.)*nb.y+fw*nb.z); float lf=ia.g; vec3 col=mix(vec3(.30,.22,.17),vTint*1.12,lf)*(.10+1.15*ia.r); oAO=.4+.6*ia.b; oTrans=lf*.75*ia.b; diffuseColor.rgb=col;`,
      fNormal: `normal=normalize((viewMatrix*vec4(oN,0.)).xyz);`
    }, { uImA: { value: this.imp.textures[0] }, uImN: { value: this.imp.textures[1] }, uRg: far });
    this.sets = [];
    const add = (geo, mat, cap, shadow, sp, lod) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iA', a); geo.setAttribute('iB', b); const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.receiveShadow = lod === 0; if (shadow) { m.castShadow = true; m.customDepthMaterial = dep; } opaque.add(m); const s = { m, a, b, cap, n: 0, geo }; this.sets.push(s); return s; };
    this.s0 = this.species.map((s, i) => add(s.g[0], m0, 420, true, i, 0)); this.s1 = this.species.map((s, i) => add(s.g[1], m1, 2600, false, i, 1));
    const qg = new THREE.InstancedBufferGeometry(), pg = new THREE.PlaneGeometry(2, 2); for (const k of ['position', 'normal', 'uv']) qg.setAttribute(k, pg.attributes[k]); qg.setIndex(pg.index); qg.setAttribute('aK', new THREE.Float32BufferAttribute(new Float32Array(12), 3)); this.s2 = add(qg, mi, this.count + 1500, false, 0, 2);
    this.meadow(opaque); this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4();
  }
  bakeImpostors(r) {
    const S = 256, t = this.imp = new THREE.WebGLRenderTarget(S * 4, S * 2, { count: 2, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uLeaf: { value: this.atlas } }, vertexShader: `in vec3 aK;out vec3 k,n;out vec2 u;void main(){k=aK;u=uv;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}`,
      fragmentShader: `in vec3 k,n;in vec2 u;uniform sampler2D uLeaf;layout(location=0) out vec4 a;layout(location=1) out vec4 b;void main(){vec4 t=texture(uLeaf,u);if(k.x>.5&&t.a<.45)discard;float br=k.x>.5?(.42+.85*t.r/max(t.a,.05))*(.30+.85*k.y):.5*k.y;a=vec4(clamp((br-.10)/1.15,0.,1.),step(.5,k.x),k.y,1.);b=vec4(normalize(n)*.5+.5,1.);}` });
    const sc = new THREE.Scene(), m = new THREE.Mesh(undefined, mat); m.frustumCulled = false; sc.add(m); const W = [17, 19.5, 14.5, 15]; r.setClearColor(0, 0); r.setRenderTarget(t); r.clear(); r.autoClear = false;
    this.species.forEach((s, i) => { for (let v = 0; v < 2; v++) { const w = W[i], c = new THREE.OrthographicCamera(-w, w, w * 2 - 3, -3, -80, 80); m.geometry = s.g[0]; s.g[0].instanceCount = 1; m.rotation.y = v * 1.9; t.viewport.set(i * S, v * S, S, S); r.setRenderTarget(t); r.render(sc, c); } });
    t.viewport.set(0, 0, S * 4, S * 2); r.autoClear = true; r.setRenderTarget(null);
  }
  place() {
    const R = this.R, C = 128, n = V(), cells = new Map(); let cnt = 0; this.cell = C; this.colGrid = new Map(); const sp = 15.5;
    for (let z = Z0 + 200; z < Z1 - 20; z += sp) for (let x = -1640; x < 1640; x += sp) {
      const px = x + (R() - .5) * sp * 1.1, pz = z + (R() - .5) * sp * 1.1, rnd = R(), rs = R(), rr = R(), rk = R(), h = ground(px, pz); if (h < 2.2) continue; const dc = Math.abs(px - centerX(pz)); const far = dc > 700;
      const f = fb(px * .0052, 3.3, pz * .0052, 3) * 2; let den = smooth(-.42, .35, f) * .72; if (far) den *= .6; if (rnd > den) continue; groundN(px, pz, n); if (n.y < .74) continue; if (maskAt(px, pz) > .12) continue;
      if (Math.hypot(px - CENOTE.x, pz - CENOTE.z) < CENOTE.R + 22 || Math.hypot(px - TREE.x, pz - TREE.z) < 70) continue;
      let k; if (h < 16) k = rk < .42 ? 3 : rk < .84 ? 2 : 0; else if (h > 330) k = rk < .55 ? 1 : 0; else k = rk < .58 ? 0 : rk < .86 ? 1 : 2; if (pz < -6050 && pz > -7400 && k === 0 && rk < .3) k = 1;
      const hue = clamp(.5 + fb(px * .003 + 9, 1.1, pz * .003, 2) * 1.3 + (rs - .5) * .5, 0, .999), sc = (.62 + rr * rr * .95) * (h > 420 ? .7 : 1);
      const key = Math.floor((px - X0) / C) + Math.floor((pz - Z0) / C) * 100; let c = cells.get(key); if (!c) cells.set(key, c = { t: [], lo: 1e9, hi: -1e9, x: Math.floor((px - X0) / C) * C + X0, z: Math.floor((pz - Z0) / C) * C + Z0 }); c.t.push([px, h - .4, pz, sc, R() * 6.283, hue, (R() - .5) * .16, k]); c.lo = Math.min(c.lo, h); c.hi = Math.max(c.hi, h); cnt++;
    }
    this.count = cnt; this.cells = [...cells.values()].map(c => { const a = new Float32Array(c.t.length * 4), b = new Float32Array(c.t.length * 4); c.t.forEach((t, i) => { a.set(t.slice(0, 4), i * 4); b.set(t.slice(4), i * 4); }); return { a, b, n: c.t.length, cx: c.x + C / 2, cz: c.z + C / 2, key: 0, box: new THREE.Box3(V(c.x - 14, c.lo - 5, c.z - 14), V(c.x + C + 14, c.hi + 55, c.z + C + 14)), raw: c.t }; });
    this.lookup = new Map(); this.cells.forEach(c => this.lookup.set(Math.floor((c.cx - X0) / C) + Math.floor((c.cz - Z0) / C) * 100, c));
  }
  // nearest tree surface to a point: distance to crown, and whether the trunk is hit
  nearest(p) {
    let best = 1e3; const C = this.cell, i = Math.floor((p.x - X0) / C), j = Math.floor((p.z - Z0) / C);
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const c = this.lookup.get(i + a + (j + b) * 100); if (!c) continue; for (const t of c.raw) { const s = SPECIES[t[7]], dx = p.x - t[0], dz = p.z - t[2]; if (dx * dx + dz * dz > 1600) continue; const y = p.y - t[1], H = s.h * t[3], d = Math.hypot(dx, dz); if (y > H + 25 || y < -6) continue; const cy = t[7] === 1 ? H * .55 : H * .78, ry = t[7] === 1 ? H * .45 : H * .22, r = s.rad * t[3]; const e = Math.hypot(dx, (y - cy) * r / ry, dz) - r; const tr = Math.max(d - 1.2 * t[3], y - H * .8); best = Math.min(best, Math.max(e, (Math.abs(y - cy) - ry)), tr); } }
    return best;
  }
  meadow(opaque) {
    const N = this.q.grass, W = 150, g = new Geo({ aK: 3 }); for (let k = 0; k < 2; k++) { const a = k * 1.57 + .3, r = V(Math.cos(a), 0, Math.sin(a)); g.card(V(0, .95, 0), r, V(0, 1, 0), 2.7, 2, [0, 0, 1, 1], () => V(0, 1, 0), { aK: [1, 1, 1] }); }
    const ig = g.build(new THREE.InstancedBufferGeometry()), id = new Float32Array(N * N * 2); for (let i = 0; i < N * N; i++) { id[i * 2] = (i % N + this.R() * .95) / N; id[i * 2 + 1] = (Math.floor(i / N) + this.R() * .95) / N; } ig.setAttribute('iG', new THREE.InstancedBufferAttribute(id, 2)); ig.instanceCount = N * N;
    const m = std({ side: THREE.DoubleSide, roughness: .9 }, {
      vPars: `attribute vec2 iG;attribute vec3 aK;varying vec2 vUv;varying vec3 vC;varying float vF;`, vNormal: `{vec2 g0=uPlayer.xz+vec2(${W / 2}.)-mod(uPlayer.xz-iG*${W}.+vec2(${W / 2}.),vec2(${W}.));vec4 q0=textureLod(uMapB,mapUV(g0),0.);objectNormal=normalize(vec3(q0.x,q0.w,q0.y));}`,
      vMain: `vec2 gp=uPlayer.xz+vec2(${W / 2}.)-mod(uPlayer.xz-iG*${W}.+vec2(${W / 2}.),vec2(${W}.)); vec2 mu=mapUV(gp); vec4 ma=textureLod(uMapA,mu,0.),mb=textureLod(uMapB,mu,0.); vec2 rn=h22(floor(iG*911.)); float big=textureLod(uN3,vec3(gp.x,ma.r,gp.y)*.0036+.2,0.).a;
        float ok=smoothstep(.70,.80,mb.w+(big-.5)*.3)*step(2.6,ma.r)*step(ma.a,.1); float ed=1.-smoothstep(${W * .33},${W * .49},distance(gp,uPlayer.xz)); float sc=ok*ed*(.7+rn.x*.9); float c5=cos(rn.y*6.28),s5=sin(rn.y*6.28);
        vec3 lp=transformed; lp.xz=mat2(c5,-s5,s5,c5)*lp.xz; float bend=uv.y*uv.y; vec3 pd=vec3(gp.x,ma.r,gp.y)-uPlayer; lp.xz+=vec2(.8,-.6)*bend*(.35*sin(uTime*2.1+gp.x*.12+gp.y*.09)+.2)+normalize(pd.xz+.01)*bend*2.2*exp(-dot(pd,pd)*.006); transformed=vec3(gp.x,ma.r-.15,gp.y)+lp*sc;
        float fl=step(.62,textureLod(uN3,vec3(gp.x,ma.r,gp.y)*.0085+.3,0.).a+rn.x*.22); vUv=vec2((mix(0.,1.,fl)+uv.x*.98+.01)/4.,uv.y*.49+.005); float hs=rn.y; vC=mix(mix(vec3(.05,.20,.09),vec3(.24,.42,.11),hs),hs<.6?vec3(.92,.22,.09):vec3(.97,.62,.36),fl); vF=sc;`,
      fPars: `uniform sampler2D uLeaf;varying vec2 vUv;varying vec3 vC;varying float vF;`, fColor: `if(vF<.05)discard;${LEAF_A} if(lt.a*(1.+lodL*.3)<.45)discard; float up=fract(vUv.y*2.); diffuseColor.rgb=vC*(.35+.9*lt.r/max(lt.a,.05))*(.35+.75*up); oAO=.4+.6*up; oTrans=.6*up;`, fNormal: `normal=normalize(vNormal*(gl_FrontFacing?1.:-1.));`
    }, { uLeaf: this.uLeaf });
    const me = this.grass = new THREE.Mesh(ig, m); me.frustumCulled = false; me.receiveShadow = true; opaque.add(me);
  }
  update(cam, force) {
    if (!force && this.f++ % 2) return; const { d0, d1 } = this.rng, c = cam.position, b0 = 22, b1 = 60; this.grass.visible = c.y > ground(c.x, c.z) - 12; this.uR[0].value.set(-2, -1, d0 - b0, d0); this.uR[1].value.set(d0 - b0, d0, d1 - b1, d1); this.uR[2].value.set(d1 - b1, d1, 3600, 4300);
    this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const s of this.sets) s.n = 0;
    const put = (s, a, b, i) => { if (s.n >= s.cap) return; const o = s.n * 4; for (let k = 0; k < 4; k++) { s.a.array[o + k] = a[i * 4 + k]; s.b.array[o + k] = b[i * 4 + k]; } s.n++; };
    for (const q of this.cells) {
      const dc = Math.hypot(q.cx - c.x, q.cz - c.z); if (dc > 4300 || !this.fr.intersectsBox(q.box)) { if (dc > 230) continue; }
      if (dc > d1 + 110) { if (this.s2.n + q.n <= this.s2.cap) { this.s2.a.array.set(q.a, this.s2.n * 4); this.s2.b.array.set(q.b, this.s2.n * 4); this.s2.n += q.n; } continue; }
      for (let i = 0; i < q.n; i++) { const d = Math.hypot(q.a[i * 4] - c.x, q.a[i * 4 + 1] - c.y, q.a[i * 4 + 2] - c.z), k = q.b[i * 4 + 3]; if (d < d0 + 4) put(this.s0[k], q.a, q.b, i); if (d > d0 - b0 - 4 && d < d1 + 4) put(this.s1[k], q.a, q.b, i); if (d > d1 - b1 - 4) put(this.s2, q.a, q.b, i); }
    }
    for (const s of this.sets) { s.geo.instanceCount = s.n; s.m.visible = s.n > 0; for (const a of [s.a, s.b]) { a.clearUpdateRanges(); a.addUpdateRange(0, s.n * 4); a.needsUpdate = true; } }
  }
}
