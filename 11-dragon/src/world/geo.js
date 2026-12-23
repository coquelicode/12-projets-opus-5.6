// Géographie : relief analytique cuit sur la carte graphique puis relu (heightAt = même donnée que le rendu), coulées, sentiers, routes, villages.
import { THREE, U, makeRng, clamp, smooth } from '../core.js'; import { VOLCANOES, LAKE, MAP_HALF, START } from '../layout.js';
export const N = 2048, TX = 2 * MAP_HALF / N, WATER = 46;
export const VILLAGES = [ // x, z, altitude du replat, rayon
  { x: 350, z: 1500, y: 44, r: 120 }, { x: -860, z: 960, y: 50, r: 105 }, { x: 60, z: -270, y: 42, r: 125 }, { x: 1230, z: -260, y: 54, r: 110 },
  { x: -1330, z: -120, y: 56, r: 95 }, { x: -330, z: -1420, y: 46, r: 110 }, { x: 1120, z: 1420, y: 52, r: 95 }, { x: 960, z: -2050, y: 55, r: 95 } ];
export const MINOR = [ // petits puys : x, z, R, H, rc, profondeur (0 = dôme)
  [-980, 1720, 330, 120, 62, 34], [980, 1960, 300, 95, 0, 0], [1180, 640, 340, 130, 70, 40], [-1240, 420, 360, 150, 0, 0], [-1320, -760, 380, 165, 80, 46], [1240, -920, 360, 140, 72, 40],
  [-1050, -1560, 400, 185, 0, 0], [1180, -1560, 260, 90, 48, 26], [-1180, -2480, 420, 170, 90, 52], [900, -2760, 420, 180, 84, 50], [-420, -3420, 460, 190, 95, 50], [700, -3560, 380, 150, 0, 0],
  [-2050, 900, 420, 190, 0, 0], [2060, 160, 420, 170, 85, 45], [-2000, -1500, 460, 210, 95, 55], [2050, -1900, 460, 200, 0, 0], [-40, -920, 190, 58, 40, 20], [-1700, 2300, 360, 130, 65, 36] ];
export const OUTER = [[545, 440, 520, 128, 215, 46], [395, -1255, 470, 118, 205, 44], [-90, -2340, 800, 250, 330, 40]]; // cratères emboîtés plus anciens
export const FLOWS = [ // par volcan : [angle au pied (rad), phase1, phase2]
  [[.35, .3, 1.1], [1.75, 2.2, .4]], [[1.2, 1.4, 2.0], [2.75, .2, .9], [-.6, 2.6, .1]], [[.55, .9, 2.4], [1.9, 2.9, 1.2]], [[1.35, 1.9, .2], [2.85, .5, 2.2], [4.3, 1.1, 1.6]], [[1.05, .6, .7], [2.05, 2.4, 1.9], [.05, 1.5, 2.7]] ];
export const flowAngle = (f, d) => f[0] + .20 * Math.sin(d * .0165 + f[1]) + .07 * Math.sin(d * .043 + f[2]);
// --- bruit entier partagé GLSL / JS ---
export const GLSL_N = /* glsl */`
float h21(ivec2 p,int s){ uint h=uint(p.x)*374761393u^uint(p.y)*668265263u^uint(s)*1274126177u; h=(h^(h>>13))*1274126177u; return float((h^(h>>16))&0xffffffu)/16777215.; }
`;
export const GLSL_VN = /* glsl */`
uniform sampler2D tHash; // 4 coins de cellule empaquetés : un seul accès par octave
float vn(vec2 p,int s){ ivec2 i=ivec2(floor(p)); vec2 f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); vec4 h=texelFetch(tHash,(i+ivec2(s*37,s*91+(s>>3)*13))&255,0); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }
const mat2 RT=mat2(1.6,1.2,-1.2,1.6);
float fb(vec2 p,int s){ float a=.533,r=0.; for(int i=0;i<4;i++){ r+=a*vn(p,s+i); p=RT*p; a*=.5; } return r; }
float rg(vec2 p,int s){ float w=.6,k=1.,r=0.; for(int i=0;i<3;i++){ float a=1.-abs(vn(p,s+i)*2.-1.); a*=a; r+=a*w*k; k=a; w*=.47; p=RT*p; } return r; }
`;
export const h21 = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) & 0xffffff) / 16777215; };
// --- parcellaire : bandes déformées, identique en GLSL et en JS ---
export const GLSL_PARCEL = /* glsl */`
vec4 parcel(vec2 p){ // x distance au muret, y numéro 0..1, z position en travers, w en long
  vec2 q=vec2(.92*p.x+.39*p.y,-.39*p.x+.92*p.y)+vec2(sin(p.y*.0061+1.3)*34.+sin(p.x*.0047+p.y*.002)*28.,sin(p.x*.0057)*36.+sin(p.y*.0053-p.x*.0033)*25.);
  float r=floor(q.y/78.),fy=q.y-r*78.,h=h21(ivec2(int(r),7),5),L=85.+120.*h,ux=q.x+h*700.,c=floor(ux/L),fx=ux-c*L;
  return vec4(min(min(fx,L-fx),min(fy,78.-fy)),h21(ivec2(int(c),int(r)),9),fy,fx); }`;
export function parcel(x, z) { const qx = .92 * x + .39 * z + Math.sin(z * .0061 + 1.3) * 34 + Math.sin(x * .0047 + z * .002) * 28, qy = -.39 * x + .92 * z + Math.sin(x * .0057) * 36 + Math.sin(z * .0053 - x * .0033) * 25; const r = Math.floor(qy / 78), fy = qy - r * 78, h = h21(r, 7, 5), L = 85 + 120 * h, ux = qx + h * 700, c = Math.floor(ux / L), fx = ux - c * L; return [Math.min(fx, L - fx, fy, 78 - fy), h21(c, r, 9)]; }
const NM = MINOR.length + OUTER.length;
const GLSL_H = /* glsl */`
#define NM ${NM}
uniform vec4 uM[NM+5],uVil[8],uFl[15]; uniform vec2 uMb[NM+5];
float smn(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smx(float a,float b,float k){ return -smn(-a,-b,k); }
float puy(vec2 q,float R,float H,float rc,float dep,int s,out float k,out float dd){
  float d=length(q); vec2 u=q/max(d,1.); float a0=max(rc,R*.12); float w=1.+.16*(vn(u*1.9+17.,s)-.5)+.10*(vn(u*4.3+9.,s+1)-.5); dd=a0+(d-a0)/mix(1.,w,smoothstep(a0,a0*1.7,d)); if(d<a0) dd=d;
  k=1.-(dd-rc)/(R-rc); float kk=max(k,0.); float c; if(dep<=0.){ c=H*(1.-exp(-3.4*pow(kk,1.55)))*(1./.967); } else { c=kk<1.?H*mix(pow(kk,1.36),kk*kk*(3.-2.*kk),.22):H*(1.+1.15*(kk-1.));
    float z=dd/rc; float bowl=H-dep+dep*pow(min(z,3.),2.1); float K=dep*.5; c=smn(c+K*.2,bowl+K*.12,K); }
  float rav=rg(u*R/104.+q*.0021+(vn(q/130.,s+3)-.5)*.5,s+5); float am=smoothstep(.0,.3,kk)*smoothstep(1.02,.72,kk); c-=rav*am*H*(.022+.040*vn(u*1.3+q*.004,s+4)); // ravines douces
  c+=(vn(q/46.,s+8)-.5)*7.*smoothstep(-.35,.05,k)*smoothstep(.45,.12,k); return max(c,0.); }
float land(vec2 p){
  float r=length(p); vec2 w=p+vec2(vn(p/700.,61),vn(p/700.,62))*220.; float b=26.+34.*fb(w/620.,3)+6.*(vn(p/75.,31)-.5)+2.2*(vn(p/23.,32)-.5);
  float side=smoothstep(1500.,3700.,abs(p.x+260.*sin(p.y*.0009+.7))+max(0.,-p.y-2700.)*.8); b+=side*(70.+230.*rg(w/1500.,41)+60.*fb(w/300.,45));
  float mt=smoothstep(3600.,7200.,r)*smoothstep(11200.,8600.,r); float a=atan(p.x,-p.y); b+=mt*(180.+760.*rg(w/2900.,71)*(.45+.55*vn(vec2(a*1.6,3.),75))+90.*rg(w/700.,77)); return b*smoothstep(11800.,9800.,r); }
PASS2
vec4 world(vec2 p){ // relief des puys : hauteur, couronne boisée, haut de pente, scories
  float h=texelFetch(tIn,ivec2(gl_FragCoord.xy),0).r,hb=h; float cin=0.,ring=0.,up=0.,k,dd;
  for(int i=0;i<NM+5;i++){ vec4 v=uM[i]; vec2 q=p-v.xy; float R=v.z,H=v.w,rc=uMb[i].x,dep=uMb[i].y; if(dot(q,q)>R*R*1.8) continue; bool big=i>=NM; float c=puy(q,R,H,rc,dep,200+i*17,k,dd);
    h=i<NM-3?h+c:smx(h,hb+c,big?10.:14.); float rf=smoothstep(-.36,.01,k)*smoothstep(.59,.28,k); ring=max(ring,rf); up=max(up,smoothstep(.27,.57,k)); if(dep>0.) cin=max(cin,smoothstep(rc*.95,rc*.5,dd)*(big?1.:.6));
    if(big){ float d=length(q); cin=max(cin,smoothstep(.60,.95,k)*(.22+.55*smoothstep(.42,.66,vn(q/max(d,1.)*1.7+q*.009+(vec2(vn(q/34.,720+i),vn(q/34.,730+i))-.5)*.85,700+i)))); int m=(i-NM)*3; float at=atan(q.y,q.x),wd=11.+d*.018,al=smoothstep(rc*.62,rc*.98,d)*smoothstep(R*1.18,R*.9,d),dq=5.5+4.*smoothstep(rc*1.35,rc,d),e=0.;
      for(int j=0;j<3;j++){ vec4 f=uFl[m+j]; if(f.w>.5){ float da=at-(f.x+.20*sin(d*.0165+f.y)+.07*sin(d*.043+f.z)); da=abs(mod(da+3.14159265,6.2831853)-3.14159265); if(da<1.2){ float x=da*d/wd; float y=(x-2.)/.7; e+=exp(-y*y)*1.6-exp(-x*x)*dq; } } } h+=e*al; } }
  return vec4(h,ring,up,cin); }
PASS3
vec4 world(vec2 p){ // villages, lac, falaise, couvert : hauteur, forêt, champs, scories
  vec4 I=texelFetch(tIn,ivec2(gl_FragCoord.xy),0); float h=I.r,ring=I.g,up=I.b,cin=I.a; float vil=0.; for(int i=0;i<8;i++){ float d=length(p-uVil[i].xy); h=mix(h,uVil[i].z+(vn(p/60.,90)-.5)*3.,smoothstep(uVil[i].w*2.1,uVil[i].w*.9,d)); vil=max(vil,smoothstep(uVil[i].w*2.4,uVil[i].w*1.35,d)); }
  // lac de cratère, parfaitement rond
  vec2 lq=p-vec2(${LAKE.x}.,${LAKE.z}.); float l=length(lq); float rim=34.+9.*(vn(lq/90.,51)-.5); float lp=l<${LAKE.r}.?-7.*smoothstep(0.,60.,${LAKE.r}.-l):l<${LAKE.rim}.?(rim*pow(smoothstep(${LAKE.r - 14}.,${LAKE.rim}.,l),.85)):rim*exp(-pow((l-${LAKE.rim}.)/78.,2.)); h=mix(h,${WATER}.+lp,smoothstep(540.,360.,l));
  float lk=smoothstep(222.,236.,l)*smoothstep(470.,400.,l);
  // plateau et falaise de basalte
  float ax=abs(p.x),ns=smoothstep(16.,70.,ax); float edge=${START.z - 6}.+86.*(1.-exp(-p.x*p.x/52000.))+ns*((vn(vec2(p.x/55.,1.),95)-.5)*44.+(vn(vec2(p.x/17.,4.),96)-.5)*12.); float s=p.y-edge;
  float amp=smoothstep(2300.,650.,ax+max(0.,p.y-3300.)*.8); float top=236.+(1.-smoothstep(260.,40.,length(p-vec2(0.,2540.))))*((vn(p/210.,97)-.5)*38.+(vn(p/40.,98)-.5)*5.);
  float f=s>=0.?1.:s>-13.?mix(.40,1.,(s+13.)/13.):.40*pow(smoothstep(-210.,-13.,s),1.5); float rg1=(rg(vec2(p.x/70.,p.y/160.),99)-.4)*26.*smoothstep(0.,-20.,s)*smoothstep(-210.,-60.,s); h=mix(h,max(top,h),f*amp)+rg1*amp*.6;
  float pl=smoothstep(-10.,20.,s)*amp;
  // couvert
  float m=fb(p/430.,120)+(fb(p/52.,125)-.5)*.30; vec4 pc=parcel(p); float fo=m+ring*.27-up*.55*(1.-.35*rg(p/90.,130))-vil*.8+lk*.5+smoothstep(1500.,2600.,ax)*.07-smoothstep(130.,60.,length(p-vec2(0.,2545.)))*2.-pl*.06; fo-=smoothstep(12.,-4.,s)*smoothstep(-34.,-14.,s)*amp;
  if(pc.y>.88) fo+=.14*(1.-up)*(1.-vil); fo+=(1.-up)*(1.-vil)*(.30*smoothstep(.80,.88,vn(p/37.,140))+.22*smoothstep(.84,.90,vn(p/19.,143))); fo-=1.-smoothstep(216.,224.,l); fo=smoothstep(.545,.60,fo);
  float fld=(1.-smoothstep(.0,.25,ring))*(1.-up)*(1.-smoothstep(480.,440.,l))*(1.-smoothstep(2700.,3800.,ax))*smoothstep(.62,.5,fo)*(1.-smoothstep(260.,110.,length(p-vec2(0.,2560.)))); if(s<0.&&s>-215.) fld*=1.-amp;
  return vec4(h,fo,fld,cin); }
`;
export const bakeVS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
export function hashTexture() { const M = 256, a = new Float32Array(M * M), d = new Float32Array(M * M * 4), r = makeRng(31); for (let i = 0; i < a.length; i++) a[i] = r(); for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const X = (x + 1) & 255, Y = (y + 1) & 255; d.set([a[y * M + x], a[y * M + X], a[Y * M + x], a[Y * M + X]], (y * M + x) * 4); } const t = new THREE.DataTexture(d, M, M, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }
export function makeBaker(renderer) { const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); q.frustumCulled = false; sc.add(q);
  return { hash: hashTexture(), rt: (n, o) => new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o }), mat: (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: bakeVS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending }), draw(target, m) { q.material = m; const o = renderer.getRenderTarget(); renderer.setRenderTarget(target); renderer.render(sc, cam); renderer.setRenderTarget(o); return target; }, run(target, fs, uniforms) { const m = this.mat(fs, uniforms); this.draw(target, m); return target; } }; }
export function heightPrograms(ctx, bk) {
  const r = ctx.renderer; r.getContext().getExtension('OES_texture_float_linear'); r.getContext().getExtension('EXT_color_buffer_float');
  const V4 = (...a) => new THREE.Vector4(...a), all = [...MINOR, ...OUTER, ...VOLCANOES.map(v => [v.x, v.z, v.R, v.H, v.rc, v.depth])];
  const u = { uM: { value: all.map(m => V4(m[0], m[1], m[2], m[3])) }, uMb: { value: all.map(m => new THREE.Vector2(m[4], m[5])) }, uVil: { value: VILLAGES.map(v => V4(v.x, v.z, v.y, v.r)) }, uFl: { value: VOLCANOES.flatMap((_, i) => [0, 1, 2].map(j => { const f = FLOWS[i][j]; return f ? V4(f[0], f[1], f[2], 1) : V4(); })) }, tHash: { value: bk.hash } };
  const HD = `varying vec2 vUv; uniform float uExt; uniform sampler2D tIn; ${GLSL_N}${GLSL_VN}`, MN = ` void main(){ gl_FragColor=world((vUv*2.-1.)*uExt); }`, [g1, r1] = GLSL_H.split('PASS2'), [g2, g3] = r1.split('PASS3'), i0 = g1.indexOf('float land('), decl = g1.slice(0, g1.indexOf('float puy('));
  const ms = [HD + g1.slice(i0) + 'vec4 world(vec2 p){ return vec4(land(p),0.,0.,0.); }' + MN, HD + g1.slice(0, i0) + g2 + MN, HD + GLSL_PARCEL + decl + g3 + MN].map(f => bk.mat(f, { ...u, tIn: { value: null }, uExt: { value: MAP_HALF } })); return { ms };
}
export function bakeHeight(ctx, bk, { ms }) {
  const r = ctx.renderer, F = { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
  const chain = (n, ext, o) => { let p = null; ms.forEach((m, i) => { m.uniforms.tIn.value = p && p.texture; m.uniforms.uExt.value = ext; const t = bk.draw(bk.rt(n, i === 2 ? { ...F, ...o } : F), m); p && p.dispose(); p = t; }); return p; };
  const raw = chain(N, MAP_HALF), far = chain(512, 13000, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), px = new Float32Array(N * N * 4); r.readRenderTargetPixels(raw, 0, 0, N, N, px);
const H = new Float32Array(N * N), cov = new Uint8Array(N * N), fld = new Uint8Array(N * N); for (let i = 0, j = 0; i < H.length; i++, j += 4) { H[i] = px[j]; cov[i] = px[j + 1] * 255; fld[i] = px[j + 2] * 255; }
  const tH = bk.run(bk.rt(N, { type: THREE.FloatType, format: THREE.RedFormat }), `varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor=vec4(texelFetch(t,ivec2(gl_FragCoord.xy),0).r,0.,0.,1.); }`, { t: { value: raw.texture } });
  U.tHeight.value = tH.texture; return { H, cov, fld, raw, far };
}
export function makeHeightAt(H) { const M = N - 1.001; return (x, z) => { let u = (x + MAP_HALF) / TX - .5, v = (z + MAP_HALF) / TX - .5; u = u < 0 ? 0 : u > M ? M : u; v = v < 0 ? 0 : v > M ? M : v; if (u !== u || v !== v) return 0; const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i; const h = (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + N] * (1 - a) + H[k + N + 1] * a) * b; if (h < WATER) { const dx = x - LAKE.x, dz = z - LAKE.z; if (dx * dx + dz * dz < 53000) return WATER; } return h; }; }
export function makeFlows(hAt) { return VOLCANOES.map((v, i) => FLOWS[i].map(f => { const a = []; for (let d = v.rc * .8; d <= v.R * 1.12; d += 10) { const t = flowAngle(f, d), x = v.x + Math.cos(t) * d, z = v.z + Math.sin(t) * d; a.push({ x, y: hAt(x, z), z }); } return a; })); }
// ---------- chemins, routes, villages, lampes ----------
function dijkstra(hAt, a, b, G = 128, C = 64) { // route à flanc : coût = longueur × pente
  const id = (x, z) => clamp(Math.floor((z + MAP_HALF) / C), 0, G - 1) * G + clamp(Math.floor((x + MAP_HALF) / C), 0, G - 1); const hs = dijkstra.h ||= Float32Array.from({ length: G * G }, (_, i) => hAt((i % G + .5) * C - MAP_HALF, ((i / G | 0) + .5) * C - MAP_HALF) + (Math.hypot((i % G + .5) * C - MAP_HALF - LAKE.x, ((i / G | 0) + .5) * C - MAP_HALF - LAKE.z) < 300 ? 900 : 0));
  const s = id(...a), e = id(...b), D = new Float32Array(G * G).fill(1e9), P = new Int32Array(G * G).fill(-1), heap = [[0, s]]; D[s] = 0;
  while (heap.length) { const [d, n] = heap[0], l = heap.pop(); if (heap.length) { let i = 0; heap[0] = l; for (; ;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[i][0]) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c; } } if (d > D[n]) continue; if (n === e) break; const x = n % G, y = n / G | 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (!i && !j) continue; const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= G || Y >= G) continue; const m = Y * G + X, L = Math.hypot(i, j), dh = Math.abs(hs[m] - hs[n]) / (L * C), nd = d + L * (1 + dh * 9 + dh * dh * 60 + Math.max(0, hs[m] - 90) * .012); if (nd < D[m]) { D[m] = nd; P[m] = n; let k = heap.length; heap.push([nd, m]); while (k) { const q = (k - 1) >> 1; if (heap[q][0] <= heap[k][0]) break;[heap[q], heap[k]] = [heap[k], heap[q]]; k = q; } } } }
  let o = []; for (let n = e; n >= 0; n = P[n]) o.push([(n % G + .5) * C - MAP_HALF, ((n / G | 0) + .5) * C - MAP_HALF]); o[0] = [...b]; o[o.length - 1] = [...a]; o.reverse(); return chaikin(chaikin(chaikin(o.filter((_, i) => i % 2 === 0 || i === o.length - 1)))); }
const chaikin = p => { const o = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } o.push(p[p.length - 1]); return o; };
export function makeSettlements(hAt) {
  const r = makeRng(4242), paths = [], houses = [], churches = [], lamps = []; // paths : {p:[[x,z]], type}
  // sentiers en spirale
  const spiral = (x, z, R, r1, a0, turns, dir) => { const p = [], n = 130; for (let i = 0; i <= n; i++) { const t = i / n, d = R * .98 + (r1 - R * .98) * Math.pow(t, .92) + Math.sin(t * 31 + a0) * 5, a = a0 + dir * turns * 6.2832 * (t * .55 + .45 * t * t); p.push([x + Math.cos(a) * d, z + Math.sin(a) * d]); } return p; };
  VOLCANOES.forEach((v, i) => { const p = spiral(v.x, v.z, v.R, v.rc + 7, 1.2 + i * 1.7, i === 4 ? 2.3 : 1.55, i % 2 ? 1 : -1); paths.push({ p, type: .5 }); const c = []; for (let k = 0; k <= 60; k++) { const a = k / 60 * 6.2832; c.push([v.x + Math.cos(a) * (v.rc + 5), v.z + Math.sin(a) * (v.rc + 5)]); } paths.push({ p: c, type: .5 }); });
  MINOR.forEach((m, i) => { if (i % 3 !== 1 && Math.abs(m[0]) < 1500) paths.push({ p: spiral(m[0], m[1], m[2], m[4] + 6, i, .9, i % 2 ? 1 : -1), type: .5 }); });
  { const c = []; for (let k = 0; k <= 90; k++) { const a = k / 90 * 6.2832, d = 232 + 3 * Math.sin(a * 9); c.push([LAKE.x + Math.cos(a) * d, LAKE.z + Math.sin(a) * d]); } paths.push({ p: c, type: .5 }); }
  const V = VILLAGES.map(v => [v.x, v.z]); const link = [[0, 1], [0, 2], [2, 3], [1, 4], [2, 5], [5, 4], [3, 7], [0, 6], [6, 3]]; const roads = [];
  for (const [a, b] of link) { const p = dijkstra(hAt, V[a], V[b]); paths.push({ p, type: 1 }); roads.push(p); } for (const [a, b] of [[4, [-4000, 300]], [6, [4000, 1900]], [7, [3900, -2500]]]) { const p = dijkstra(hAt, V[a], b); paths.push({ p, type: 1 }); }
  const lamp = (x, z) => lamps.push([x, hAt(x, z), z]);
  // villages : rues courbes, maisons alignées, église
  VILLAGES.forEach((v, vi) => { const a0 = r() * 6.28, placed = []; const ok = (x, z, R) => placed.every(q => Math.hypot(q[0] - x, q[1] - z) > R + q[2]); const ca = r() * 6.28, cx = v.x + Math.cos(ca) * 20, cz = v.z + Math.sin(ca) * 20; churches.push([cx, hAt(cx, cz), cz, r() * 6.28]); placed.push([cx, cz, 15]);
    for (let s = 0; s < 5; s++) { let a = a0 + s * 1.2566 + (r() - .5) * .4, x = v.x, z = v.z; const p = [[x, z]], len = v.r * (.7 + r() * .4), bend = (r() - .5) * .16; for (let d = 0; d < len; d += 9) { a += bend; x += Math.cos(a) * 9; z += Math.sin(a) * 9; p.push([x, z]); if (d > 8) for (const sd of [-1, 1]) { if (r() < .16) continue; const w = 7 + r() * 3, L = 9 + r() * 6, off = 4.2 + w * .5 + r() * 2, hx = x - Math.sin(a) * off * sd, hz = z + Math.cos(a) * off * sd; if (!ok(hx, hz, L * .5 + .6)) continue; placed.push([hx, hz, L * .5]); let y = 1e9; for (const [i, j] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) y = Math.min(y, hAt(hx + i, hz + j)); houses.push([hx, y, hz, a + (r() - .5) * .16, w, 4.6 + (r() < .45 ? 2.7 : 0) + r(), L, r()]); } if (Math.round(d / 9) % 3 === 1) lamp(x - Math.sin(a) * 3.4, z + Math.cos(a) * 3.4); } paths.push({ p, type: 1 }); }
    for (let k = 0; k < 9; k++) { const a = r() * 6.28, d = v.r * (.75 + r() * .75), x = v.x + Math.cos(a) * d, z = v.z + Math.sin(a) * d; if (ok(x, z, 12)) { placed.push([x, z, 9]); houses.push([x, hAt(x, z) - .5, z, r() * 6.28, 8 + r() * 3, 4.5 + r() * 2, 12 + r() * 9, r()]); } } });
  // quelques lampadaires le long des routes, près des villages
  for (const p of roads) { let acc = 0; for (let i = 1; i < p.length; i++) { const dx = p[i][0] - p[i - 1][0], dz = p[i][1] - p[i - 1][1], L = Math.hypot(dx, dz); acc += L; if (acc > 46) { acc = 0; const x = p[i][0] - dz / L * 4, z = p[i][1] + dx / L * 4, d = Math.min(...VILLAGES.map(v => Math.hypot(v.x - x, v.z - z) - v.r)); if (d > 0 && d < 260) lamp(x, z); } } }
  return { paths, houses, churches, lamps };
}
export function bakePaths(S, flows) { // R distance signée au chemin (±16 m), V type (.5 sentier, 1 route), B lampe, A coulée
  const d = new Uint8Array(N * N * 4), w = new Uint32Array(d.buffer).fill(0x000000ff);
  const seg = (ax, az, bx, bz, R, f) => { const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - R + MAP_HALF) / TX)), i1 = Math.min(N - 1, Math.ceil((Math.max(ax, bx) + R + MAP_HALF) / TX)), j0 = Math.max(0, Math.floor((Math.min(az, bz) - R + MAP_HALF) / TX)), j1 = Math.min(N - 1, Math.ceil((Math.max(az, bz) + R + MAP_HALF) / TX)), ux = bx - ax, uz = bz - az, L2 = ux * ux + uz * uz + 1e-6; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = (i + .5) * TX - MAP_HALF - ax, z = (j + .5) * TX - MAP_HALF - az, t = clamp((x * ux + z * uz) / L2), dx = x - ux * t, dz = z - uz * t, q = Math.sqrt(dx * dx + dz * dz); if (q < R) f((j * N + i) * 4, q, x * uz - z * ux > 0 ? 1 : -1, t); } };
  for (const { p, type } of S.paths) for (let i = 1; i < p.length; i++) seg(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], 15, (k, q, s) => { const o = d[k + 1] ? Math.abs(d[k] - 128) / 8 : 99; if (q < o) { d[k] = 128 + s * q * 8; d[k + 1] = type * 255; } });
  for (const [x, , z] of S.lamps) seg(x, z, x, z, 26, (k, q) => { const v = 255 * Math.pow(1 - q / 26, 2.2); d[k + 2] = Math.min(255, d[k + 2] + v); });
  for (const h of S.houses) seg(h[0], h[2], h[0], h[2], 15, (k, q) => { d[k + 2] = Math.min(255, d[k + 2] + 26 * (1 - q / 15)); });
  for (const v of flows) for (const p of v) for (let i = 1; i < p.length; i++) seg(p[i - 1].x, p[i - 1].z, p[i].x, p[i].z, 44, (k, q) => { d[k + 3] = Math.max(d[k + 3], 255 * (1 - q / 44) * smooth(0, 6, p.length - i)); });
  const t = new THREE.DataTexture(d, N, N); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return { tex: t, data: d };
}
