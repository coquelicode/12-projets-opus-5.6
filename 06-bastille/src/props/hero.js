// Close-up quality modelling helpers + object-space weathered material (bronze, forged iron, painted oak, rope...).
import * as THREE from 'three'; import { hook } from '../city/mat.js';
export const M = { BRONZE: 0, IRON: 1, PAINT: 2, WOOD: 3, CASTIRON: 4, RUST: 5, ROPE: 6, LEATHER: 7, TYRE: 8, DARK: 9, STONE: 10, BRASS: 11 };
const v3 = (a, b, c) => new THREE.Vector3(a, b, c);
export class Geo {
  constructor() { this.P = []; this.N = []; this.A = []; this.I = []; this.T = new THREE.Matrix4(); this.st = []; this.seed = 1; }
  push(m) { this.st.push(this.T.clone()); this.T.multiply(m); return this; } pop() { this.T = this.st.pop(); return this; }
  at(x, y, z, rx = 0, ry = 0, rz = 0, s = 1) { return this.push(new THREE.Matrix4().compose(v3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), v3(s, s, s))); }
  v(p, n, m, e = 0) { const a = v3(...p).applyMatrix4(this.T), b = v3(...n).transformDirection(this.T); this.P.push(a.x, a.y, a.z); this.N.push(b.x, b.y, b.z); this.A.push(m, e, (this.seed * .6180339) % 1); return this.P.length / 3 - 1; }
  poly(pts, m, e = 0, n) { if (!n) { const a = v3(...pts[0]), b = v3(...pts[1]).sub(a), c = v3(...pts[2]).sub(a); n = b.cross(c).normalize().toArray(); } const i = pts.map(p => this.v(p, n, m, e)); for (let k = 2; k < i.length; k++) this.I.push(i[0], i[k - 1], i[k]); }
  // chamfered box centred at c. edges get wear = 1
  box(cx, cy, cz, w, h, d, m, b = Math.min(w, h, d) * .12) {
    this.seed++; const H = [w / 2, h / 2, d / 2], C = [cx, cy, cz], q = (s, ax) => { const p = [0, 0, 0]; for (let i = 0; i < 3; i++) p[i] = C[i] + s[i] * (H[i] - (i === ax ? 0 : b)); return p; };
    for (let ax = 0; ax < 3; ax++) { const u = (ax + 1) % 3, v = (ax + 2) % 3; for (const s of [-1, 1]) { const f = (a, bb) => { const t = [0, 0, 0]; t[ax] = s; t[u] = a; t[v] = bb; return q(t, ax); }; const P = [f(-1, -1), f(1, -1), f(1, 1), f(-1, 1)]; this.poly(s > 0 ? P : P.reverse(), m, 0); } }
    for (let ax = 0; ax < 3; ax++) { const u = (ax + 1) % 3, v = (ax + 2) % 3; for (const su of [-1, 1]) for (const sv of [-1, 1]) { const f = (t, face) => { const s = [0, 0, 0]; s[ax] = t; s[u] = su; s[v] = sv; return q(s, face); }; const P = [f(-1, u), f(1, u), f(1, v), f(-1, v)]; const n = [0, 0, 0]; n[u] = su * .7071; n[v] = sv * .7071; const a = v3(...P[1]).sub(v3(...P[0])), c = v3(...P[2]).sub(v3(...P[0])); this.poly(a.cross(c).dot(v3(...n)) > 0 ? P : P.reverse(), m, 1, n); } }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { const s = [sx, sy, sz]; const P = [q(s, 0), q(s, 1), q(s, 2)]; this.poly(sx * sy * sz > 0 ? P : P.reverse(), m, 1, s.map(x => x * .577)); }
    return this;
  }
  // revolution around local Z. prof: [[z, r, edge?], ...]; smooth where the profile angle is small
  lathe(prof, seg, m, crease = .8, a0 = 0, a1 = Math.PI * 2, flip = 1) {
    this.seed++; const n = prof.length, S = []; for (let i = 0; i < n - 1; i++) { const dz = prof[i + 1][0] - prof[i][0], dr = prof[i + 1][1] - prof[i][1], l = Math.hypot(dz, dr) || 1; S.push([-dr / l, dz / l]); } const av = (a, b) => { const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
    for (let i = 0; i < n - 1; i++) { const s = S[i], p = S[i - 1], q = S[i + 1]; const na = p && p[0] * s[0] + p[1] * s[1] > crease ? av(p, s) : s, nb = q && q[0] * s[0] + q[1] * s[1] > crease ? av(q, s) : s; const row = [];
      for (let j = 0; j <= seg; j++) { const a = a0 + (a1 - a0) * j / seg, c = Math.cos(a), sn = Math.sin(a); row.push([this.v([prof[i][1] * c, prof[i][1] * sn, prof[i][0]], [na[1] * c * flip, na[1] * sn * flip, na[0] * flip], m, prof[i][2] || 0), this.v([prof[i + 1][1] * c, prof[i + 1][1] * sn, prof[i + 1][0]], [nb[1] * c * flip, nb[1] * sn * flip, nb[0] * flip], m, prof[i + 1][2] || 0)]); }
      for (let j = 0; j < seg; j++) { const [a, b] = row[j], [c, d] = row[j + 1]; flip > 0 ? this.I.push(a, c, b, b, c, d) : this.I.push(a, b, c, b, d, c); } } return this;
  }
  cyl(x, y, z, r, l, m, seg = 16, b = r * .12, ax = 'z') { const e = { z: [0, 0], x: [0, Math.PI / 2], y: [-Math.PI / 2, 0] }[ax]; this.at(x, y, z, e[0], e[1]); this.lathe([[-l / 2, 0], [-l / 2, r - b], [-l / 2 + b, r, 1], [l / 2 - b, r, 1], [l / 2, r - b], [l / 2, 0]], seg, m, .9); return this.pop(); }
  bolt(x, y, z, r, m = M.IRON, ax = 'x', s = 1) { const e = { x: [0, s * Math.PI / 2], y: [-s * Math.PI / 2, 0], z: [0, s > 0 ? 0 : Math.PI] }[ax]; this.at(x, y, z, e[0], e[1]); this.lathe([[0, r * 1.25], [r * .25, r * 1.2, 1], [r * .3, r], [r * .7, r * .8, 1], [r * .95, r * .4], [r, 0]], 10, m, .5); return this.pop(); }
  // tube along points with radii (array or number). closed optional
  sweep(pts, rad, seg, m, closed = false, squash = null) {
    this.seed++; const P = pts.map(p => v3(...p)), n = P.length, R = i => Array.isArray(rad) ? rad[i] : rad; let pt = null, u = null; const rings = [];
    for (let i = 0; i < n; i++) { const a = closed ? P[(i - 1 + n) % n] : P[Math.max(0, i - 1)], b = closed ? P[(i + 1) % n] : P[Math.min(n - 1, i + 1)]; const t = b.clone().sub(a).normalize(); if (!u) { u = Math.abs(t.y) < .9 ? v3(0, 1, 0) : v3(1, 0, 0); u.addScaledVector(t, -u.dot(t)).normalize(); } else u.addScaledVector(t, -u.dot(t)).normalize(); const w = t.clone().cross(u); const row = []; for (let j = 0; j <= seg; j++) { const q = j / seg * Math.PI * 2, c = Math.cos(q), s = Math.sin(q); const d = u.clone().multiplyScalar(c).addScaledVector(w, s); row.push(this.v(P[i].clone().addScaledVector(d, R(i)).toArray(), d.toArray(), m, 0)); } rings.push(row); }
    const k = closed ? n : n - 1; for (let i = 0; i < k; i++) { const a = rings[i], b = rings[(i + 1) % n]; for (let j = 0; j < seg; j++) this.I.push(a[j], a[j + 1], b[j], a[j + 1], b[j + 1], b[j]); } return this;
  }
  // polygon outline in (z,y) extruded along x between x0,x1 with chamfer b
  extrude(out, x0, x1, b, m) {
    this.seed++; const n = out.length; let ar = 0; for (let i = 0; i < n; i++) { const p = out[i], q = out[(i + 1) % n]; ar += p[0] * q[1] - q[0] * p[1]; } if (ar < 0) out = out.slice().reverse(); // ccw in (z,y)
    const ins = out.map((c, i) => { const p = out[(i + n - 1) % n], q = out[(i + 1) % n]; const e1 = [c[0] - p[0], c[1] - p[1]], e2 = [q[0] - c[0], q[1] - c[1]], l1 = Math.hypot(...e1), l2 = Math.hypot(...e2); const n1 = [-e1[1] / l1, e1[0] / l1], n2 = [-e2[1] / l2, e2[0] / l2], k = b / Math.max(.3, 1 + n1[0] * n2[0] + n1[1] * n2[1]); return [c[0] + (n1[0] + n2[0]) * k, c[1] + (n1[1] + n2[1]) * k]; });
    const tri = THREE.ShapeUtils.triangulateShape(ins.map(p => new THREE.Vector2(p[0], p[1])), []); for (const [x, s] of [[x0, -1], [x1, 1]]) for (const t of tri) { const P = t.map(i => [x, ins[i][1], ins[i][0]]); const a = v3(...P[1]).sub(v3(...P[0])), c = v3(...P[2]).sub(v3(...P[0])); this.poly(a.cross(c).x * s > 0 ? P : P.reverse(), m, 0, [s, 0, 0]); }
    for (let i = 0; i < n; i++) { const p = out[i], q = out[(i + 1) % n], a = ins[i], c = ins[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nz = (q[1] - p[1]) / l, ny = -(q[0] - p[0]) / l; const f = (P, nn, e) => { const u = v3(...P[1]).sub(v3(...P[0])), w = v3(...P[2]).sub(v3(...P[0])); this.poly(u.cross(w).dot(v3(...nn)) > 0 ? P : P.reverse(), m, e, nn); };
      f([[x0 + b, p[1], p[0]], [x0 + b, q[1], q[0]], [x1 - b, q[1], q[0]], [x1 - b, p[1], p[0]]], [0, ny, nz], 0); f([[x1 - b, p[1], p[0]], [x1 - b, q[1], q[0]], [x1, c[1], c[0]], [x1, a[1], a[0]]], [.707, ny * .707, nz * .707], 1); f([[x0 + b, p[1], p[0]], [x0 + b, q[1], q[0]], [x0, c[1], c[0]], [x0, a[1], a[0]]], [-.707, ny * .707, nz * .707], 1); } return this;
  }
  // arc of a rim around the X axis, section r0..r1 x width, chamfered
  rim(r0, r1, w, a0, a1, seg, m, b) { this.seed++; const W = w / 2, S = [[-W, r0 + b], [-W, r1 - b], [-W + b, r1], [W - b, r1], [W, r1 - b], [W, r0 + b], [W - b, r0], [-W + b, r0]]; const pt = (s, a) => [s[0], Math.cos(a) * s[1], Math.sin(a) * s[1]];
    for (let k = 0; k < 8; k++) { const p = S[k], q = S[(k + 1) % 8], dx = q[0] - p[0], dr = q[1] - p[1], l = Math.hypot(dx, dr), nx = -dr / l, nr = dx / l; const row = []; for (let j = 0; j <= seg; j++) { const a = a0 + (a1 - a0) * j / seg, nn = [nx, Math.cos(a) * nr, Math.sin(a) * nr], e = k % 2; row.push([this.v(pt(p, a), nn, m, e), this.v(pt(q, a), nn, m, e)]); } for (let j = 0; j < seg; j++) { const [a, b2] = row[j], [c, d] = row[j + 1]; this.I.push(a, c, b2, b2, c, d); } }
    for (const [a, s] of [[a0, -1], [a1, 1]]) { const P = S.map(x => pt(x, a)); const nn = [0, -Math.sin(a) * s, Math.cos(a) * s]; const u = v3(...P[1]).sub(v3(...P[0])), w2 = v3(...P[3]).sub(v3(...P[0])); this.poly(u.cross(w2).dot(v3(...nn)) > 0 ? P : P.reverse(), m, .6, nn); } return this; }
  build(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(this.A, 3)); g.setIndex(this.I); g.computeBoundingSphere(); const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = true; return o; }
}
const F = /* glsl */`
flat varying vec3 vM; varying float vE; varying vec3 vOP; varying vec3 vON; uniform sampler2D uEng; uniform vec4 uSoot; uniform float uHeat,uBall; uniform vec4 uCut; uniform float uCutK;
vec3 bumpN(vec3 N,float h,float k){ vec3 p=-vViewPosition; vec3 sx=dFdx(p),sy=dFdy(p); vec3 r1=cross(sy,N),r2=cross(N,sx); float d=dot(sx,r1); float hx=dFdx(h),hy=dFdy(h); vec3 g=sign(d)*(hx*r1+hy*r2)*k; return normalize(abs(d)*N-g); }
float grain(vec3 p,vec3 n){ return 0.; }
`;
const FC = /* glsl */`
int m=int(vM.x+.5); float sd=vM.z; vec3 p=vOP+sd*3.7; vec3 N=faceN; float dist=length(vViewPosition); float px=length(dFdx(vOP)+dFdy(vOP)); float fd=smoothstep(.02,.002,px); // fade of the finest detail
float n1=n_fbm3(p*7.,4), n2=n_fbm3(p*31.,4), n3=n_v3(p*160.); float ed=smoothstep(.35,.95,vE+(n2-.5)*.9); vec3 a=vec3(.2); float h=0.; float low=smoothstep(.75,.05,vWP.y)*(vWP.y<20.?1.:0.);
if(m==0||m==11){ // bronze: rubbed highlights, brown patina, verdigris in the hollows
  float pat=smoothstep(.36,.66,n1*.75+n2*.3); vec3 br=vec3(.54,.325,.135), dk=vec3(.115,.066,.034); a=mix(br,dk,.10+pat*.74); float vg=smoothstep(.56,.70,n_fbm3(p*13.+9.,4))*(.35+.65*smoothstep(.2,-.6,vON.y)); a=mix(a,vec3(.10,.15,.105),vg*.38); float scr=smoothstep(.70,.80,n_v3(vec3(p.x*190.,p.y*190.,p.z*9.)))*fd; a=mix(a,br*1.1,scr*.35); a=mix(a,br*1.15,ed*.8);
  gM=mix(1.,.55,max(vg*.7,pat*.3)); gR=mix(.24,.50,pat)+.12*(n2-.5)+.2*vg; h=(n2-.5)*.0013+(n3-.5)*.00022*fd-scr*.00012+(n1-.5)*.0016;
  if(m==0){ vec2 eu=vec2(atan(vOP.x,vOP.y)/3.6652+.5,(vOP.z+1.0)/1.8); if(eu.x>0.&&eu.x<1.&&eu.y>0.&&eu.y<1.){ float e=texture2D(uEng,eu).r; h+=e*.0022; a=mix(a,br*1.2,smoothstep(.4,.9,e)*.35); a=mix(a,dk*.6,smoothstep(.02,.25,e)*smoothstep(.6,.3,e)*.7); gR-=.06*e; } }
  float so=0.; { float dz=vOP.z+1.2; so=smoothstep(.34,.0,dz+(n2-.5)*.25)*.75; float dv=length(vOP-vec3(0.,.155,.73)); so=max(so,smoothstep(.16,.03,dv+(n2-.5)*.10)*.85); if(m==11) so=0.; } a=mix(a,vec3(.022,.019,.017),so); gM*=1.-so*.8; gR=mix(gR,.8,so);
} else if(m==1||m==8){ // blackened wrought iron
  float ru=smoothstep(.50,.72,n1*.8+n2*.28+.10*low); a=mix(vec3(.085,.08,.075),vec3(.15,.062,.028)*(.5+n2),ru*.8); gM=.85-.7*ru; gR=mix(.42,.85,ru); h=(n2-.5)*.0022+(n_fbm3(p*60.,3)-.5)*.0009+ru*.0004; a=mix(a,vec3(.34,.33,.315),ed*.55*(1.-ru)); gR=mix(gR,.32,ed*.5);
  if(m==8){ float w=smoothstep(.25,.6,n2+.15); a=mix(a,vec3(.27,.258,.24),w*.55); gM=mix(gM,.9,w*.5); gR=mix(gR,.47,w*.6); }
} else if(m==2||m==3){ // oak, painted olive-green (2) or bare (3)
  vec3 an=abs(vON); vec3 q=an.x>.7?p.zyx:p.xyz; float gr=n_fbm3(vec3(p.x*46.,p.y*46.,p.z*3.2),4); float g2=n_v3(vec3(p.x*150.,p.y*150.,p.z*5.)); vec3 wood=mix(vec3(.085,.056,.034),vec3(.215,.150,.094),gr); vec3 grey=vec3(.165,.150,.128)*(.45+gr); wood=mix(wood,grey,smoothstep(.30,.62,n1)*.85); wood*=.72+.5*smoothstep(.3,.65,n_fbm3(p*2.3+4.,3));
  float cr=smoothstep(.66,.74,n_v3(vec3(p.x*34.,p.y*34.,p.z*1.7)+5.)); 
  if(m==2){ vec3 pc=mix(vec3(.090,.112,.062),vec3(.135,.150,.085),n1)*(.8+.4*n2); float n4=n_fbm3(vec3(p.x*95.,p.y*95.,p.z*42.),3); float chip=smoothstep(.0,.045,vE*.20+n4*.62+n1*.26+(gr-.5)*.22-.515); float thin=smoothstep(.40,.62,n1*.5+gr*.4+n2*.2); a=mix(mix(pc,mix(pc,wood,.55),thin*.65),wood*1.05,chip); h=(gr-.5)*.0009+(1.-chip)*.00045-cr*.0010+(n2-.5)*.0006; gR=mix(.50+.2*n2,.86,chip); }
  else { a=wood*(.85+.3*n2); a=mix(a,a*1.35,ed*.4); h=(gr-.5)*.0022+(g2-.5)*.0004*fd-cr*.0018; gR=.8; }
  a*=1.-.6*cr;
} else if(m==4){ // cast iron: pits, scale, seam ; optional faint heat
  float pit=smoothstep(.56,.72,n_fbm3(p*44.,3)), big=n_fbm3(p*15.,4); float ru=smoothstep(.42,.74,n1*.8+n2*.2); a=mix(vec3(.066,.062,.059),vec3(.098,.054,.034),ru*.7)*(.7+.6*n2); a*=1.-.55*pit; gM=.75-.55*ru; gR=.44+.30*ru+.15*pit; h=(big-.5)*.0045-pit*.0016+(n3-.5)*.0003*fd; a=mix(a,vec3(.28,.265,.25),smoothstep(.55,.75,big)*.35);
  if(uBall>0.){ vec3 cell=p*92.; vec3 ic=floor(cell),fc=fract(cell); float f1=8.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z); vec3 o=n_hash33(ic+g); float rad=.25+.75*n_hash13(ic+g+7.); f1=min(f1,length(g+o-fc)/rad); }
    float cr=smoothstep(.80,.42,f1); float seam=exp(-pow(vOP.y/.0011,2.)), side=step(0.,vOP.y); float soot=smoothstep(.38,.62,n1*.7+n2*.35); float wornr=smoothstep(.54,.70,n2)*(1.-cr);
    a=mix(vec3(.050,.048,.046),vec3(.017,.016,.015),soot); a=mix(a,vec3(.060,.034,.022),smoothstep(.55,.72,n1)*.45); a=mix(a,vec3(.105,.100,.095),wornr*.40+seam*.25); a*=.55*(1.-.65*cr); gSpec=.45; gM=.12; gR=mix(.74,.90,soot)-.14*wornr; h=-cr*.0015+(big-.5)*.0042+seam*.0010+side*.0004+(n3-.5)*.0005*fd;
    totalEmissiveRadiance+=vec3(1.,.10,.012)*uHeat*cr*cr*smoothstep(.42,.62,n1)*1.6; }
} else if(m==5){ // chain: hammered facets under flaking rust, rubbed bright at the contact points (vE)
  vec3 q=p*58.; vec3 ip=floor(q),fp=fract(q); float f1=8.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z); vec3 o=n_hash33(ip+g); f1=min(f1,length(g+o-fp)); }
  float ru=smoothstep(.34,.62,n1*.65+n2*.45); float fl=smoothstep(.50,.57,n_fbm3(p*52.+2.,4)); vec3 r1=mix(vec3(.105,.042,.020),vec3(.29,.105,.036),n2*1.25-.1), ir=vec3(.115,.105,.098); a=mix(ir,r1,clamp(ru*.9+.08,0.,1.)); a=mix(a,vec3(.36,.155,.055),fl*ru*.45); a*=.75+.5*n3;
  float rub=smoothstep(.45,.9,vE+(n2-.5)*.7); a=mix(a,vec3(.40,.375,.35),rub*.8); gM=mix(.75*(1.-ru)+.12,.95,rub); gR=mix(mix(.42,.88,ru),.30,rub); h=f1*f1*.0014+(n2-.5)*.0022+fl*ru*.0007+(n3-.5)*.00035*fd;
  if(uCutK>0.){ vec3 dd=vOP-uCut.xyz; float c=uCut.w>0.?smoothstep(.012,.004,abs(dd.z))*step(0.,dd.y+.03):0.; }
} else if(m==6){ float tw=sin((p.x+p.y+p.z)*420.); a=mix(vec3(.22,.16,.095),vec3(.36,.28,.18),n2)*(.7+.3*tw); gR=.95; h=tw*.0009+(n3-.5)*.0006; }
else if(m==7){ a=mix(vec3(.05,.028,.017),vec3(.13,.075,.042),n2); gR=.5+.3*n1; h=(n2-.5)*.001; }
else if(m==9){ a=vec3(.008); gR=1.; gSpec=.1; }
else { a=vec3(.36,.32,.25)*(.6+.8*n1)*(.8+.4*n2); gR=.95; h=(n2-.5)*.006+(n1-.5)*.01; }
if(m!=5&&m!=4&&m!=9&&vWP.y<3.){ float mu=clamp(low*1.05-.52+(n1-.4)*1.25+(n2-.5)*.55,0.,1.)*low; float dst=smoothstep(.3,.9,vON.y)*.20+.06; vec3 mc=vec3(.125,.092,.060)*(.55+.9*n2); a=mix(a,mc,clamp(mu*.95+dst*n1,0.,.95)); gM*=1.-mu; gR=mix(gR,.88,mu); h+=mu*.0016*n2; }
gAO=mix(.55,1.,smoothstep(.30,.6,n2)*.5+.5); diffuseColor.rgb=a; gN=bumpN(N,h,1.);
`;
let engTex = null;
function engraving() { // relief: royal cipher, scroll with the motto, lilies. 200 deg x 1.8 m
  if (engTex) return engTex; const c = document.createElement('canvas'); c.width = 1536; c.height = 2304; const g = c.getContext('2d'); g.scale(1.5, 1.5); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1536); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round'; const Y = z => 1536 - (z + 1) / 1.8 * 1536, X = a => (a / 3.6652 + .5) * 1024; void X;
  const lily = (x, y, s) => { g.save(); g.translate(x, y); g.scale(s, s * .36); g.beginPath(); g.moveTo(0, -10); g.bezierCurveTo(6, -3, 4, 3, 1.6, 5); g.lineTo(-1.6, 5); g.bezierCurveTo(-4, 3, -6, -3, 0, -10); g.fill(); for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * 2, 5); g.bezierCurveTo(d * 3, -3, d * 10, -8, d * 10.5, 0); g.bezierCurveTo(d * 9, 3, d * 8, 0, d * 7, -1); g.bezierCurveTo(d * 5, 0, d * 5, 3, d * 4, 5); g.fill(); } g.fillRect(-6, 5, 12, 2.2); g.beginPath(); g.moveTo(0, 13); g.lineTo(-2.4, 7); g.lineTo(2.4, 7); g.fill(); g.restore(); };
  g.save(); g.translate(512, Y(.02)); g.scale(1, .42); g.lineWidth = 11; for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.beginPath(); g.moveTo(-62, -78); g.bezierCurveTo(-100, -120, -20, -130, -34, -60); g.lineTo(-30, 50); g.bezierCurveTo(-24, 96, 60, 40, 92, 88); g.stroke(); g.restore(); } g.beginPath(); g.moveTo(-60, -138); g.lineTo(60, -138); g.lineTo(74, -186); g.lineTo(36, -160); g.lineTo(0, -204); g.lineTo(-36, -160); g.lineTo(-74, -186); g.closePath(); g.fill(); g.restore();
  g.font = 'bold 40px serif'; g.textAlign = 'center'; g.save(); g.translate(512, Y(-.55)); g.scale(1, .5); g.lineWidth = 6; g.beginPath(); g.moveTo(-190, -30); g.quadraticCurveTo(0, -62, 190, -30); g.lineTo(190, 26); g.quadraticCurveTo(0, -6, -190, 26); g.closePath(); g.stroke(); g.fillText('ULTIMA RATIO REGUM', 0, -2, 350); g.restore();
  for (const z of [-.72, -.36, .30, .5]) for (const x of [120, 300, 724, 904]) lily(x, Y(z), 3.4); for (const x of [150, 874]) { g.save(); g.translate(x, Y(.06)); g.scale(1, .36); g.lineWidth = 7; g.beginPath(); for (let i = 0; i < 60; i++) { const a = i * .28, r = 58 - i * .85; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); g.restore(); } g.font = 'bold 34px serif'; g.fillText('DOUAY  1768', 512, Y(.62));
  g.setTransform(1, 0, 0, 1, 0, 0); g.filter = 'blur(4px)'; g.drawImage(c, 0, 0); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return engTex = t;
}
export function heroMaterial(extra = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff }); m.shadowSide = THREE.DoubleSide; m.userData.u = { uEng: { value: engraving() }, uSoot: { value: new THREE.Vector4() }, uHeat: { value: 0 }, uBall: { value: 0 }, uCut: { value: new THREE.Vector4() }, uCutK: { value: 0 }, ...extra.uniforms };
  return hook(m, { key: 'hero' + (extra.key || ''), uniforms: m.userData.u, fPars: F, fColor: FC + (extra.fColor || ''), vPars: `attribute vec3 aM; flat varying vec3 vM; varying float vE; varying vec3 vOP; varying vec3 vON; ${extra.vPars || ''}`, vMain: `vM=vec3(aM.x,0.,aM.z);
#ifdef USE_INSTANCING
 vM.z=fract(aM.z+instanceMatrix[3].y*7.31+instanceMatrix[3].x*3.1);
#endif
 vE=aM.y; vOP=position; vON=normal; ${extra.vMain || ''}` });
}
