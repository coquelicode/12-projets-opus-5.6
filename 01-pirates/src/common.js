import * as THREE from 'three';
// ---------- Direction artistique : soleil rasant sous un plafond d'orage ----------
export const SUN = new THREE.Vector3(-0.50, 0.125, -0.84).normalize();
export const SUN_COL = new THREE.Color(1.0, 0.56, 0.25);
const v = a => `vec3(${a.map(x => x.toFixed(5)).join(',')})`;
export const HAZE = /* glsl */`
const vec3 SUN_DIR=${v(SUN.toArray())};
const vec3 SUN_COL=${v(SUN_COL.toArray())};
vec3 hazeColor(vec3 d){
  vec2 a=normalize(d.xz+1e-5), b=normalize(SUN_DIR.xz);
  float s=clamp(dot(a,b)*.5+.5,0.,1.);
  vec3 c=mix(vec3(.030,.048,.072),vec3(.105,.098,.112),smoothstep(.25,.8,s));
  c=mix(c,vec3(.62,.27,.10),pow(s,10.)*.85);
  c+=vec3(1.2,.46,.13)*pow(s,80.)*.75;
  return c;
}
float hazeAmt(float dist,float y){ return 1.-exp(-dist*.0021*exp(-max(y,0.)*.012)); }
`;
THREE.ShaderChunk.fog_pars_vertex = `varying vec3 vFogW;`;
THREE.ShaderChunk.fog_vertex = `vFogW=(inverse(viewMatrix)*mvPosition).xyz;`;
THREE.ShaderChunk.fog_pars_fragment = `varying vec3 vFogW;\n${HAZE}`;
THREE.ShaderChunk.fog_fragment = `{vec3 fd=vFogW-cameraPosition;float fl=length(fd);
 gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeColor(fd/fl),hazeAmt(fl,vFogW.y));}`;

export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- Bruit 3D tuilable (Perlin + Worley) ----------
export function makeNoise3D(N = 96) {
  const r = rng(7), perm = new Uint8Array(512), p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const G = [[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],[0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1]];
  const f = t => t * t * t * (t * (t * 6 - 15) + 10);
  const perlin = (x, y, z, P) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = x - X, b = y - Y, c = z - Z, u = f(a), v = f(b), w = f(c);
    const g = (i, j, k) => { const h = G[perm[perm[perm[(X + i) % P] + (Y + j) % P] + (Z + k) % P] % 12]; return h[0] * (a - i) + h[1] * (b - j) + h[2] * (c - k); };
    return lerp(lerp(lerp(g(0,0,0), g(1,0,0), u), lerp(g(0,1,0), g(1,1,0), u), v), lerp(lerp(g(0,0,1), g(1,0,1), u), lerp(g(0,1,1), g(1,1,1), u), v), w);
  };
  const mkW = P => { const q = new Float32Array(P * P * P * 3); for (let i = 0; i < q.length; i++) q[i] = r(); return q; };
  const W = { 4: mkW(4), 8: mkW(8), 16: mkW(16), 32: mkW(32) };
  const worley = (x, y, z, P) => {
    const q = W[P], X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let m = 9;
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) {
      const o = (((X + i + P) % P) + ((Y + j + P) % P) * P + ((Z + k + P) % P) * P * P) * 3;
      const dx = X + i + q[o] - x, dy = Y + j + q[o + 1] - y, dz = Z + k + q[o + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d;
    } return 1 - Math.min(1, Math.sqrt(m));
  };
  const D = new Uint8Array(N * N * N * 4); let o = 0;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = x / N, b = y / N, c = z / N;
    const pf = perlin(a*4, b*4, c*4, 4) * .55 + perlin(a*8, b*8, c*8, 8) * .28 + perlin(a*16, b*16, c*16, 16) * .14;
    const w1 = worley(a*4, b*4, c*4, 4), w2 = worley(a*8, b*8, c*8, 8), w3 = worley(a*16, b*16, c*16, 16);
    D[o++] = clamp(pf * .85 + .5) * 255; D[o++] = clamp(w1 * .6 + w2 * .28 + w3 * .12) * 255;
    D[o++] = clamp(w2 * .6 + w3 * .4) * 255; D[o++] = clamp(perlin(a*24, b*24, c*24, 24) * .7 + .5) * 255;
  }
  const t = new THREE.Data3DTexture(D, N, N, N); t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
// ---------- Passe plein écran ----------
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.PlaneGeometry(2, 2);
export const FSV = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export function fsPass(frag, uniforms, extra = {}) {
  const m = new THREE.ShaderMaterial({ vertexShader: FSV, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
  const mesh = new THREE.Mesh(fsGeo, m); mesh.frustumCulled = false; const sc = new THREE.Scene(); sc.add(mesh);
  return { u: uniforms, m, draw(r, target) { r.setRenderTarget(target ?? null); r.render(sc, fsCam); } };
}
