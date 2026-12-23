// Path tracing de la lumiere globale par texel (techniques et modules de pissang/mutracer, MIT).
import { buildBinnedSahBvh, layoutBvh2 } from '../vendor_mutracer/src/renderer/binnedSahBvh.ts';
import { sobolD1Steps } from '../vendor_mutracer/src/renderer/sampling.ts';
import { loadMesh, SUN, bitmap } from './load.js';
const log = (...a) => console.log('[bake]', ...a), S = GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC;
window.bake = async (SPP = 32, bounces = 5) => {
  const t0 = performance.now(), m = await loadMesh(), ad = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }); log(ad.info?.vendor, ad.info?.architecture, ad.info?.description);
  const dev = await ad.requestDevice({ requiredLimits: { maxStorageBufferBindingSize: ad.limits.maxStorageBufferBindingSize, maxBufferSize: ad.limits.maxBufferSize, maxStorageBuffersPerShaderStage: 8 } }); dev.onuncapturederror = e => console.error('GPU', e.error.message); dev.lost.then(i => (window.lostDev = 1) && console.log('ERROR perdu', i.message));
  { const k = [], P = m.pos, I = m.idx; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], u = [0, 1, 2].map(q => P[b + q] - P[a + q]), v = [0, 1, 2].map(q => P[c + q] - P[a + q]); if (Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) > 1e-9) k.push(I[i], I[i + 1], I[i + 2]); } log('degeneres', (I.length - k.length) / 3); m.idx = new Uint32Array(k); }
  const nt = m.idx.length / 3, bb = new Float32Array(nt * 6); for (let i = 0; i < nt; i++) for (let c = 0; c < 3; c++) { const a = m.pos[m.idx[i * 3] * 3 + c], b = m.pos[m.idx[i * 3 + 1] * 3 + c], d = m.pos[m.idx[i * 3 + 2] * 3 + c]; bb[i * 6 + c] = Math.min(a, b, d); bb[i * 6 + 3 + c] = Math.max(a, b, d); }
  const bvh = buildBinnedSahBvh(bb, nt); const depth = layoutBvh2(bvh).maxDepth; log('profondeur', depth); log('BVH', nt, 'triangles', bvh.nodeCount, 'noeuds', (performance.now() - t0) | 0, 'ms');
  const nodes = new Float32Array(bvh.nodeCount * 8), nu = new Uint32Array(nodes.buffer); for (let i = 0; i < bvh.nodeCount; i++) { nodes.set(bvh.bounds.subarray(i * 6, i * 6 + 3), i * 8); nu[i * 8 + 3] = bvh.leftFirst[i]; nodes.set(bvh.bounds.subarray(i * 6 + 3, i * 6 + 6), i * 8 + 4); nu[i * 8 + 7] = bvh.primCount[i]; }
  const tris = new Float32Array(nt * 12); for (let i = 0; i < nt; i++) { const t = bvh.primIndices[i], a = m.idx[t * 3] * 3, b = m.idx[t * 3 + 1] * 3, c = m.idx[t * 3 + 2] * 3; for (let k = 0; k < 3; k++) { tris[i * 12 + k] = m.pos[a + k]; tris[i * 12 + 4 + k] = m.pos[b + k] - m.pos[a + k]; tris[i * 12 + 8 + k] = m.pos[c + k] - m.pos[a + k]; } tris[i * 12 + 3] = m.info[a]; }
  const N = m.AW * m.AH, list = []; for (let i = 0; i < N; i++) if (m.tp[i * 4 + 3] > 0) list.push(i); const nx = list.length, tex = new Float32Array(nx * 8); list.forEach((i, k) => { tex.set(m.tp.subarray(i * 4, i * 4 + 4), k * 8); tex.set(m.tn.subarray(i * 4, i * 4 + 4), k * 8 + 4); });
  const buf = (d, u = S) => { const b = dev.createBuffer({ size: d.byteLength ?? d, usage: u }); if (d.byteLength) dev.queue.writeBuffer(b, 0, d); return b; };
  const win = new Float32Array(m.windows.length * 20); m.windows.forEach((w, i) => win.set([...w.o, w.W, ...w.t, w.S, ...w.n, w.sill, w.nl, w.tw, 0, w.id * .21, ...w.layers, ...(w.nl < 4 ? [0, 0] : [])], i * 20));
  const GW = 128, GH = 768, gt = dev.createTexture({ size: [GW, GH, 9], format: 'rgba8unorm', usage: 7 | 16 }); await Promise.all([...Array(9).keys()].map(async i => { const b = await bitmap(`/assets/glass${i < 8 ? i : 'head'}.png`, GW, GH); dev.queue.copyExternalImageToTexture({ source: b }, { texture: gt, origin: [0, 0, i] }, [GW, GH]); }));
  const bN = buf(nodes), bT = buf(tris), bX = buf(tex), bA = buf(nx * 112), bW = buf(win), bU = buf(new Float32Array(16), GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST);
  const code = /* wgsl */`
struct U { a: vec4u, sun: vec4f, b: vec4u };
struct Win { o: vec3f, W: f32, t: vec3f, S: f32, n: vec3f, sill: f32, nl: f32, tw: f32, pad: f32, off: f32, lay: vec4f };
@group(0) @binding(0) var<storage,read> nodes: array<vec4f>; @group(0) @binding(1) var<storage,read> tris: array<vec4f>; @group(0) @binding(2) var<storage,read> tex: array<vec4f>;
@group(0) @binding(3) var<storage,read_write> acc: array<vec4f>; @group(0) @binding(4) var<storage,read> win: array<Win>; @group(0) @binding(5) var<uniform> u: U; @group(0) @binding(6) var gl: texture_2d_array<f32>; @group(0) @binding(7) var sm: sampler;
const PI=3.14159265;
// --- suites Owen-Sobol de mutracer (sobol.wgsl.ts, Burley 2020)
fn sampleHash(v:u32)->u32{var x=v;x^=x>>16u;x*=0x7feb352du;x^=x>>15u;x*=0x846ca68bu;return x^(x>>16u);}
fn sampleSeed(a:u32,b:u32)->u32{return sampleHash(a^sampleHash(b+0x9e3779b9u));}
fn lkPermute(v:u32,seed:u32)->u32{var x=v+seed;x^=x*0x6c50b47cu;x^=x*0xb82f1e52u;x^=x*0xc7afe638u;x^=x*0x8d22f6e6u;return x;}
fn owen(x:u32,seed:u32)->u32{return reverseBits(lkPermute(reverseBits(x),seed));}
fn sobolD1(v:u32)->u32{var r=reverseBits(v);${sobolD1Steps.map(([s, k]) => `r^=(r<<${s}u)&0x${k.toString(16)}u;`).join('')}return r;}
fn sobol2D(index:u32,seed:u32)->vec2f{let i=owen(index,sampleSeed(seed,0u));let x=reverseBits(lkPermute(i,sampleSeed(seed,1u)));let y=owen(sobolD1(i),sampleSeed(seed,2u));return vec2f(f32(x>>8u),f32(y>>8u))/16777216.0;}
// --- traversee BVH2
var<private> stk: array<u32,${depth + 2}>;
fn box(i:u32,o:vec3f,inv:vec3f,tm:f32)->f32{let a=(nodes[i*2u].xyz-o)*inv;let b=(nodes[i*2u+1u].xyz-o)*inv;let mn=min(a,b);let mx=max(a,b);let n=max(max(mn.x,mn.y),max(mn.z,0.0));let f=min(min(mx.x,mx.y),min(mx.z,tm));return select(1e30,n,n<=f);}
struct Hit{t:f32,tri:i32,back:bool};
fn trace(o:vec3f,d:vec3f,tmax:f32,any:bool)->Hit{var h=Hit(tmax,-1,false);let inv=1.0/select(d,vec3f(1e-9),abs(d)<vec3f(1e-9));var sp=0u;var n=0u;
 var it=0u;loop{it++;if(it>900u){break;}let c=bitcast<u32>(nodes[n*2u+1u].w);let f=bitcast<u32>(nodes[n*2u].w);
  if(c>0u){for(var i=f;i<f+c;i++){let v=tris[i*3u];let e1=tris[i*3u+1u].xyz;let e2=tris[i*3u+2u].xyz;let p=cross(d,e2);let det=dot(e1,p);if(abs(det)<1e-12){continue;}let id=1.0/det;let s=o-v.xyz;let a=dot(s,p)*id;if(a<0.0||a>1.0){continue;}let q=cross(s,e1);let b=dot(d,q)*id;if(b<0.0||a+b>1.0){continue;}let t=dot(e2,q)*id;if(t>1e-5&&t<h.t){h.t=t;h.tri=i32(i);h.back=det<0.0;if(any){return h;}}}
   if(sp==0u){break;}sp--;n=stk[sp];}
  else{let a=box(f,o,inv,h.t);let b=box(f+1u,o,inv,h.t);if(a>1e29&&b>1e29){if(sp==0u){break;}sp--;n=stk[sp];}else if(b>1e29){n=f;}else if(a>1e29){n=f+1u;}else if(a<b){stk[sp]=f+1u;sp++;n=f;}else{stk[sp]=f;sp++;n=f+1u;}}}
 return h;}
// --- verre : traverse analytique des 15 verrieres, transmittance des panneaux peints
struct GH{t:f32,T:vec3f,w:i32};
fn glass(o:vec3f,d:vec3f,tm:f32)->GH{var r=GH(tm,vec3f(0),-1);for(var i=0;i<${m.windows.length};i++){let w=win[i];let dn=dot(d,w.n);if(abs(dn)<1e-6){continue;}let t=dot(vec3f(w.o.x,0.0,w.o.z)-vec3f(o.x,0.0,o.z),w.n)/dn;if(t<1e-4||t>=r.t){continue;}let p=o+d*t;let a=dot(p-vec3f(w.o.x,0.0,w.o.z),w.t);let y=p.y;if(y<w.sill||abs(a)>w.W*.5){continue;}var uv:vec2f;var l:i32;
  if(y>w.S){if(length(vec2f(abs(a)+w.W*.5,y-w.S))>w.W){continue;}let big=w.nl>3.0;uv=vec2f(select((a*2.35/w.W-1.175)/4.7+.5,a/4.7+.5,big),1.0-(y-w.S)*select(2.35/w.W,1.0,big)/4.2227);l=8;}
  else{let sp=w.W/w.nl;let k=min(floor((a+w.W*.5)/sp),w.nl-1.0);let ac=-w.W*.5+(k+.5)*sp;uv=vec2f((a-ac)/w.tw+.5,1.0-fract((y-w.sill)/(w.tw*6.0)+fract(k*.37+w.off)));l=i32(w.lay[u32(k)]);}
  let c=textureSampleLevel(gl,sm,uv,l,0.0).rgb;r=GH(t,c*c*.82,i);}return r;}
const ALB=array<vec3f,11>(vec3f(.52,.44,.32),vec3f(.52,.44,.33),vec3f(.44,.32,.18),vec3f(.10,.13,.26),vec3f(.40,.32,.23),vec3f(.62,.42,.17),vec3f(.04),vec3f(.03),vec3f(.52,.44,.33),vec3f(.52,.44,.32),vec3f(.48,.41,.31));
fn onb(n:vec3f)->mat3x3f{let s=select(-1.0,1.0,n.z>=0.0);let a=-1.0/(s+n.z);let b=n.x*n.y*a;return mat3x3f(vec3f(1.0+s*n.x*n.x*a,s*b,-s*n.x),vec3f(b,s+n.y*n.y*a,-n.y),n);}
fn cosd(x:vec2f,n:vec3f)->vec3f{let r=sqrt(x.x);let f=2.0*PI*x.y;return onb(n)*vec3f(r*cos(f),r*sin(f),sqrt(max(0.0,1.0-x.x)));}
fn sky(d:vec3f)->f32{return select(.30,mix(1.25,.85,smoothstep(0.0,.8,d.y)),d.y>.02);}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g:vec3u){
 let k=g.x+u.a.x;if(k>=u.a.y){return;}let P=tex[k*2u];let nn=tex[k*2u+1u];var n=nn.xyz;if(dot(n,n)<1e-6){n=vec3f(0,1,0);}n=normalize(n);let sun=u.sun.xyz;
 for(var s=0u;s<u.b.x;s++){let si=u.a.z+s;var o=P.xyz+n*2.5e-3;let sd=sampleSeed(k,77u);var d=cosd(sobol2D(si,sd),n);let d0=d;var thr=vec3f(1);var LS=vec3f(0);var LK=vec3f(0);var bad=0.0;
  for(var b=0u;b<u.a.w;b++){let h=trace(o,d,100.0,false);let q=glass(o,d,h.t);
   if(q.w>=0){LK+=thr*q.T*sky(d);let w=win[q.w];LS+=thr*q.T*max(0.0,-dot(w.n,sun))*.115;break;}
   if(h.tri<0){break;}if(b==0u&&h.back&&h.t<.30){bad=1.0;break;}
   let t=u32(h.tri)*3u;var N=cross(tris[t+1u].xyz,tris[t+2u].xyz);if(dot(N,N)<1e-24){break;}N=normalize(N*1e4);if(dot(N,d)>0.0){N=-N;}let A=ALB[u32(tris[t].w)];o=o+d*h.t+N*2.5e-3;
   let c=dot(N,sun);if(c>0.0){let gh=glass(o,sun,60.0);if(gh.w>=0){let sh=trace(o,sun,60.0,true);if(sh.tri<0){LS+=thr*A*gh.T*c/PI;}}}
   thr*=A;if(b>1u){let p=clamp(max(thr.x,max(thr.y,thr.z))*2.2,.1,1.0);if(sobol2D(si,sampleSeed(k,900u+b)).x>p){break;}thr/=p;}
   d=cosd(sobol2D(si,sampleSeed(k,200u+b)),N);}
  let w=d0*PI/max(dot(d0,n),.12);let i=k*7u;for(var c=0u;c<3u;c++){acc[i+c]+=vec4f(w*LS[c],0.0);acc[i+3u+c]+=vec4f(w*LK[c],0.0);}acc[i+6u]+=vec4f(bad,1.0,0.0,0.0);}
}`;
  const mod = dev.createShaderModule({ code }), pipe = await dev.createComputePipelineAsync({ layout: 'auto', compute: { module: mod, entryPoint: 'main' } }), sm = dev.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeV: 'repeat' });
  const bg = dev.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [bN, bT, bX, bA, bW, bU].map((b, i) => ({ binding: i, resource: { buffer: b } })).concat([{ binding: 6, resource: gt.createView() }, { binding: 7, resource: sm }]) });
  let zn = 0; for (let k = 0; k < nx; k++) { const q = Math.hypot(tex[k * 8 + 4], tex[k * 8 + 5], tex[k * 8 + 6]); if (!(q > 1e-3)) zn++; } log('normales nulles', zn);
  const CH = 65536; let spp = 0; const t1 = performance.now(); const u = new ArrayBuffer(48), uu = new Uint32Array(u); new Float32Array(u).set(SUN, 4);
  while (spp < SPP) { for (let o = 0; o < nx; o += CH) { uu.set([o, nx, spp, bounces]); uu[8] = 1; dev.queue.writeBuffer(bU, 0, u); const e = dev.createCommandEncoder(), p = e.beginComputePass(); p.setPipeline(pipe); p.setBindGroup(0, bg); p.dispatchWorkgroups(Math.ceil(Math.min(CH, nx - o) / 64)); p.end(); dev.queue.submit([e.finish()]); await dev.queue.onSubmittedWorkDone(); } spp++; if (spp === 1 || spp % 32 === 0) log(spp, 'spp', ((performance.now() - t1) / 1000).toFixed(1), 's'); if (window.lostDev) throw Error('GPU perdu'); }
  const rb = dev.createBuffer({ size: nx * 112, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }); { const e = dev.createCommandEncoder(); e.copyBufferToBuffer(bA, 0, rb, 0, nx * 112); dev.queue.submit([e.finish()]); } await rb.mapAsync(1); const R = new Float32Array(rb.getMappedRange());
  // ---- debruitage guide (chart + normale), bouche-trous, dilatation
  const { AW, AH } = m, at = new Int32Array(N).fill(-1); list.forEach((i, k) => at[i] = k); const F = 18; let A = new Float32Array(nx * F), ok = new Uint8Array(nx); let nb = 0;
  for (let k = 0; k < nx; k++) { const q = R.subarray(k * 28, k * 28 + 28), c = q[25]; ok[k] = q[24] / c < .30 ? 1 : 0; nb += !ok[k]; const g = 1 / Math.max(1, c - q[24]); for (let l = 0; l < 6; l++) for (let x = 0; x < 3; x++) A[k * F + l * 3 + x] = q[l * 4 + x] * g; } log('texels', nx, 'enfouis', nb);
  const lum = (A, k) => { let s = 0; for (let l = 0; l < 6; l++) { const o = k * F + l * 3; s += Math.hypot(A[o], A[o + 1], A[o + 2]) * (l < 3 ? 8 : 1); } return s; };
  const pass = (step, sig, fill) => { const B = new Float32Array(nx * F), ok2 = ok.slice(), L = new Float32Array(nx); for (let k = 0; k < nx; k++) L[k] = lum(A, k); for (let k = 0; k < nx; k++) { const i = list[k], x = i % AW, y = (i / AW) | 0, id = tex[k * 8 + 7]; let W = 0; if (fill && ok[k]) { for (let f = 0; f < F; f++) B[k * F + f] = A[k * F + f]; continue; }
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const X = x + dx * step, Y = y + dy * step; if (X < 0 || Y < 0 || X >= AW || Y >= AH) continue; const j = at[Y * AW + X]; if (j < 0 || !ok[j] || tex[j * 8 + 7] !== id) continue; let w = [6, 4, 1][Math.abs(dx)] * [6, 4, 1][Math.abs(dy)]; if (!fill) { const c = tex[k * 8 + 4] * tex[j * 8 + 4] + tex[k * 8 + 5] * tex[j * 8 + 5] + tex[k * 8 + 6] * tex[j * 8 + 6]; w *= Math.max(0, c) ** 24 * Math.exp(-Math.abs(L[k] - L[j]) / (sig * (L[k] + L[j]) + 1e-5)); } W += w; const a = k * F, b = j * F; for (let f = 0; f < F; f++) B[a + f] += A[b + f] * w; }
      if (W > 0) { for (let f = 0; f < F; f++) B[k * F + f] /= W; ok2[k] = 1; } } A = B; ok = ok2; };
  for (let i = 0; i < 6; i++) pass(1, 1, true); const sg = 1.1 / Math.sqrt(SPP); pass(1, sg * 1.6, false); pass(2, sg, false);
  const h16 = new Float16Array(N * 4 * 6); for (let k = 0; k < nx; k++) for (let l = 0; l < 6; l++) for (let c = 0; c < 3; c++) h16[(l * N + list[k]) * 4 + c] = A[k * F + l * 3 + c];
  await fetch('/save/assets/light.bin', { method: 'POST', body: h16.buffer }); let m1 = [0, 0]; for (let k = 0; k < nx; k += 97) { m1[0] += lum(A, k); m1[1]++; } log('ecrit', AW, AH, 'moyenne', (m1[0] / m1[1]).toFixed(4), ((performance.now() - t0) / 1000) | 0, 's'); return 1;
};
window.ready = 1;
