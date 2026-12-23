import * as THREE from 'three';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// bruit de valeur 3D (CPU) pour modeler les formes
const PT = (() => { const r = rng(5), p = new Float32Array(4096); for (let i = 0; i < 4096; i++) p[i] = r() * 2 - 1; return p; })();
const hi = (x, y, z) => PT[(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 5 & 4095];
export function vnoise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let a = x - X, b = y - Y, c = z - Z; a *= a * (3 - 2 * a); b *= b * (3 - 2 * b); c *= c * (3 - 2 * c);
  const l = lerp; return l(l(l(hi(X, Y, Z), hi(X + 1, Y, Z), a), l(hi(X, Y + 1, Z), hi(X + 1, Y + 1, Z), a), b), l(l(hi(X, Y, Z + 1), hi(X + 1, Y, Z + 1), a), l(hi(X, Y + 1, Z + 1), hi(X + 1, Y + 1, Z + 1), a), b), c);
}
// ---------- lumière : tout est piloté par ces uniformes partagés ----------
export const KEY = V(.30, .13, -.95).normalize();
export const FLASH_COL = new THREE.Color(.72, .84, 1.0);
export const U = {
  uSky: { value: null }, uNoise: { value: null }, uTime: { value: 0 },
  uKey: { value: new THREE.Color(1, .9, .7) }, uAmb: { value: new THREE.Color(.1, .13, .16) },
  uFlash: { value: [new THREE.Vector4(0, .2, -1, 0), new THREE.Vector4(0, .2, -1, 0)] }, uHaze: { value: .0022 },
  uLan: { value: V() }, uLanC: { value: new THREE.Color(0, 0, 0) },
};
const v3 = a => `vec3(${a.map(x => x.toFixed(5)).join(',')})`;
export const LIGHT = /* glsl */`
#define PI 3.14159265
uniform sampler2D uSky; uniform vec3 uKey,uAmb; uniform vec4 uFlash[2]; uniform float uHaze;
const vec3 KEY=${v3(KEY.toArray())}; const vec3 FCOL=${v3(FLASH_COL.toArray())};
vec2 eq(vec3 d){return vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5);}
vec3 skyCol(vec3 d,float lod){
  vec4 c=textureLod(uSky,eq(d),lod); vec3 o=uKey*c.r+uAmb*c.g;
  for(int i=0;i<2;i++){float k=max(0.,dot(d,uFlash[i].xyz)); o+=FCOL*uFlash[i].w*(c.b+.02)*(.030+.20*pow(k,7.)+.60*pow(k,70.));}
  return o;
}
vec3 hazeCol(vec3 d){return skyCol(normalize(vec3(d.x,.035*length(d.xz),d.z)),4.2);}
float hazeAmt(float dist,float y){return 1.-exp(-dist*uHaze*exp(-max(y,0.)*.012));}
`;
THREE.ShaderChunk.fog_pars_vertex = `varying vec3 vFogW;`;
THREE.ShaderChunk.fog_vertex = `vFogW=(inverse(viewMatrix)*mvPosition).xyz;`;
THREE.ShaderChunk.fog_pars_fragment = `varying vec3 vFogW;\n${LIGHT.replace('#define PI 3.14159265', '')}`;
THREE.ShaderChunk.fog_fragment = `{vec3 fd=vFogW-cameraPosition;float fl=length(fd);gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeCol(fd/fl),hazeAmt(fl,vFogW.y));}`;
// Ajoute les uniformes partagés + des morceaux de GLSL à un matériau standard
export function patch(m, { vp = '', v = [], fp = '', f = [], u = {}, key = '' } = {}) {
  m.fog = true;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, u);
    s.vertexShader = vp + '\n' + s.vertexShader; s.fragmentShader = s.fragmentShader.replace('void main() {', fp + '\nvoid main() {');
    for (const [a, b] of v) s.vertexShader = s.vertexShader.replace(a, b);
    for (const [a, b] of f) s.fragmentShader = s.fragmentShader.replace(a, b);
  }; m.customProgramCacheKey = () => key + vp.length + '_' + fp.length + '_' + f.join().length + '_' + v.join().length; return m;
}
// ---------- passes plein écran ----------
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.BufferGeometry();
fsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
export function fsPass(frag, uniforms, extra = {}) {
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: `out vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`, fragmentShader: `precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;in vec2 vUv;\n${/layout\(/.test(frag) ? '' : 'layout(location=0) out vec4 O;\n'}${frag}`, uniforms, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, ...extra });
  const mesh = new THREE.Mesh(fsGeo, m); mesh.frustumCulled = false; const sc = new THREE.Scene(); sc.add(mesh);
  return { u: uniforms, m, draw(r, target = null, layer = 0) { r.setRenderTarget(target, layer); r.render(sc, fsCam); } };
}
export const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false, ...o });
// ---------- bruit 3D tuilable (GPU) : r perlin fbm, g worley fbm, b worley fin, a perlin fin ----------
const HASH = /* glsl */`
uvec3 pcg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 h3(ivec3 p,int P){p=((p%P)+P)%P;return vec3(pcg(uvec3(p)+uint(P)*17u)>>8u)/16777216.;}
float perlin(vec3 x,int P){ivec3 i=ivec3(floor(x));vec3 f=fract(x),u=f*f*f*(f*(f*6.-15.)+10.);float r=0.;for(int k=0;k<8;k++){ivec3 o=ivec3(k&1,(k>>1)&1,(k>>2)&1);vec3 g=normalize(h3(i+o,P)*2.-1.),fo=vec3(o);vec3 w=mix(1.-u,u,fo);r+=w.x*w.y*w.z*dot(g,f-fo);}return r;}
vec2 worley(vec3 x,int P){ivec3 i=ivec3(floor(x));vec3 f=fract(x);vec2 m=vec2(9.);for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)for(int c=-1;c<2;c++){ivec3 o=ivec3(a,b,c);vec3 d=vec3(o)+h3(i+o,P)-f;float q=dot(d,d);if(q<m.x){m.y=m.x;m.x=q;}else if(q<m.y)m.y=q;}return sqrt(m);}
`;
export function bakeNoise(r) {
  const N = 128, t = new THREE.WebGL3DRenderTarget(N, N, N, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); t.texture.wrapS = t.texture.wrapT = t.texture.wrapR = THREE.RepeatWrapping;
  const p = fsPass(`uniform float z;${HASH}void main(){vec3 x=vec3(vUv,z);
    float a=perlin(x*4.,4)*.6+perlin(x*8.,8)*.3+perlin(x*16.,16)*.15+perlin(x*32.,32)*.07;
    float w1=1.-worley(x*4.,4).x,w2=1.-worley(x*8.,8).x,w3=1.-worley(x*16.,16).x;
    O=vec4(a*1.0+.5,w1*.6+w2*.27+w3*.13,w2*.55+w3*.45,perlin(x*24.,24)*.8+.5);}`, { z: { value: 0 } });
  for (let i = 0; i < N; i++) { p.u.z.value = (i + .5) / N; p.draw(r, t, i); } U.uNoise.value = t.texture; return t.texture;
}
export function bakeFoam(r) { // dentelle d'écume : r = réseau large, g = réseau fin, b = bulles, a = mousse dense
  const t = rt(1024, 1024, { type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); t.texture.wrapS = t.texture.wrapT = THREE.RepeatWrapping; t.texture.anisotropy = 8;
  fsPass(`${HASH}float edge(vec2 p,int P,float z){vec2 w=worley(vec3(p*float(P),z),P);return w.y-w.x;}
  void main(){vec2 u=vUv;vec2 q=u+.035*vec2(perlin(vec3(u*6.,.5),6),perlin(vec3(u*6.,3.5),6))+.012*vec2(perlin(vec3(u*22.,.5),22),perlin(vec3(u*22.,7.5),22));
    vec2 q2=q+.05*vec2(perlin(vec3(q*4.,5.5),4),perlin(vec3(q*4.,9.5),4));float R1=abs(perlin(vec3(q2*6.,2.5),6)),R2=abs(perlin(vec3(q2*13.,4.5),13)),R3=abs(perlin(vec3(q*29.,6.5),29));float a=mix(1.-smoothstep(0.,.42,edge(q2,7,.5)),1.-smoothstep(0.,.16,R1),.68),b=mix(1.-smoothstep(0.,.5,edge(q2,17,.5)),1.-smoothstep(0.,.20,R2),.65),c=mix(1.-smoothstep(0.,.55,edge(q,41,.5)),1.-smoothstep(0.,.24,R3),.5),d=1.-smoothstep(0.,.6,edge(u,90,.5));
    float n=perlin(vec3(u*5.,1.5),5)*.7+perlin(vec3(u*12.,1.5),12)*.4+perlin(vec3(u*30.,1.5),30)*.25;
    O=vec4(clamp(a*.55+b*.35+c*.22+n*.35,0.,1.),clamp(b*.5+c*.4+d*.2+n*.3,0.,1.),clamp(c*.5+d*.6,0.,1.),clamp(.5+n*.8+(c-.4)*.25+(d-.4)*.2,0.,1.));}`, {}).draw(r, t); return t.texture;
}
// ---------- maillage d'un champ de distance (surface nets) ----------
export function meshSDF(f, lo, hi, h) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, D = new Float32Array(nx * ny * nz), id = (i, j, k) => (k * ny + j) * nx + i;
  // échantillonnage grossier d'abord : on saute les blocs loin de la surface
  const B = 4; for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(lo[0] + (i + 1.5) * h, lo[1] + (j + 1.5) * h, lo[2] + (k + 1.5) * h), far = Math.abs(c) > h * B * 2.2;
    for (let c2 = k; c2 < Math.min(nz, k + B); c2++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) D[id(a, b, c2)] = far ? c : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c2 * h);
  }
  const vi = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, x = 0, y = 0, z = 0; const v = (a, b, c) => D[id(i + a, j + b, k + c)];
    const e = (a, b, c, a2, b2, c2) => { const p = v(a, b, c), q = v(a2, b2, c2); if ((p < 0) !== (q < 0)) { const t = p / (p - q); x += a + (a2 - a) * t; y += b + (b2 - b) * t; z += c + (c2 - c) * t; n++; } };
    e(0,0,0,1,0,0); e(0,1,0,1,1,0); e(0,0,1,1,0,1); e(0,1,1,1,1,1); e(0,0,0,0,1,0); e(1,0,0,1,1,0); e(0,0,1,0,1,1); e(1,0,1,1,1,1); e(0,0,0,0,0,1); e(1,0,0,1,0,1); e(0,1,0,0,1,1); e(1,1,0,1,1,1);
    if (n) { vi[id(i, j, k)] = P.length / 3; P.push(lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (k + z / n) * h); }
  }
  const q = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = D[id(i, j, k)] < 0;
    if (s !== D[id(i + 1, j, k)] < 0) q(vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], vi[id(i, j, k)], vi[id(i, j - 1, k)], s);
    if (s !== D[id(i, j + 1, k)] < 0) q(vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], vi[id(i, j, k)], vi[id(i, j, k - 1)], s);
    if (s !== D[id(i, j, k + 1)] < 0) q(vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], vi[id(i, j, k)], vi[id(i - 1, j, k)], s);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1)); g.computeVertexNormals(); return g;
}
export function merge(list) { // fusion simple position/normal + attribut aK (identifiant de matière)
  let n = 0, m = 0; for (const { g } of list) { n += g.attributes.position.count; m += g.index ? g.index.count : g.attributes.position.count; }
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), K = new Float32Array(n), I = new Uint32Array(m); let o = 0, q = 0;
  for (const { g, k } of list) { const c = g.attributes.position.count; P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); typeof k === 'number' ? K.fill(k, o, o + c) : K.set(k, o); if (g.index) for (const i of g.index.array) I[q++] = i + o; else for (let i = 0; i < c; i++) I[q++] = i + o; o += c; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aK', new THREE.BufferAttribute(K, 1)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
