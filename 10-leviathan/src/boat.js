import * as THREE from 'three';
import { V, clamp, lerp, smooth, smin, smax, vnoise, rng, meshSDF, merge, patch, U } from './common.js';
export const hB = u => .88 * (u > .42 ? 1 - Math.pow(Math.abs((u - .42) / .58), 2.4) : 1 - .40 * Math.pow((.42 - u) / .42, 2));
export const hG = u => .44 + .38 * Math.pow(Math.max(0, (u - .35) / .65), 2) + .11 * Math.pow(Math.max(0, (.35 - u) / .35), 2);
export const hK = u => -.27 + .42 * Math.pow(Math.max(0, (u - .72) / .28), 2.2) + .07 * Math.pow(Math.max(0, (.25 - u) / .25), 2);
const hp = (u, t, sd, off = 0) => V(-2.8 + 5.6 * u + .38 * t * smooth(.62, 1, u), lerp(hK(u), hG(u), t), sd * Math.max(0, hB(u) * Math.pow(t, lerp(.40, .85, smooth(.5, 1, u))) + off));
const grid = (nu, nv, f) => { const P = [], I = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) P.push(...f(i / nu, j / nv).toArray()); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
const flip = g => { const i = g.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; } g.computeVertexNormals(); return g; };
const box = (w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d, Math.max(1, w * 12 | 0), 1, Math.max(1, d * 12 | 0)); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), n = vnoise(X * 7 + x * 9, Y * 9, Z * 7 + z * 9) * .004; p.setXYZ(i, X + n, Y + n * 1.4, Z - n); } g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)); g.computeVertexNormals(); return g; };
const tube = (pts, r, seg = 40, rs = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, rs);
const cyl = (a, b, r0, r1 = r0, s = 12) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), s, 4); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); g.translate(...a.clone().add(b).multiplyScalar(.5).toArray()); return g; };
// matières : 0 peinture crème, .5 liston rouge, 1 bois (fil selon x), 2 bois (fil selon z), 3 corde, 4 métal, 5 ciré jaune, 6 peau, 7 barbe, 8 caoutchouc, 9 verre lumineux, 10 filet
const MATF = /* glsl */`varying vec3 vPo;varying float vK;uniform sampler3D uNoise;uniform float uTime;uniform vec3 uLanC;
vec4 nz(vec3 p){return texture(uNoise,p);} float gBump,gRough,gMet;vec3 gCol,gEm;
vec3 gP;const float uBF=9000.;
void matter(){ vec3 p=gP;float k=floor(vK*2.+.5)*.5;gMet=0.;gEm=vec3(0.);gBump=0.;gRough=.5;float n=nz(p*.9).r,m=nz(p*4.1+.3).r;
  if(k<2.5&&k>=0.){ vec3 q=k>1.5?p.zyx:p; float gr=nz(vec3(q.x*.55,q.y*5.,q.z*5.)).r,gf=nz(vec3(q.x*1.7,q.y*21.,q.z*21.)).r;vec3 w=mix(vec3(.105,.046,.020),vec3(.27,.135,.060),smoothstep(.32,.68,gr))*mix(.62,1.12,gf);w=mix(w,vec3(dot(w,vec3(.4)))*vec3(1.,.97,.9),.25+.4*smoothstep(.45,.65,n));gBump=(gf-.5)*.010+(gr-.5)*.008;gRough=mix(.30,.62,smoothstep(.35,.65,m));gCol=w;
    if(k<.75){ vec3 pa=k<.25?vec3(.56,.52,.42):vec3(.30,.040,.022);float wear=nz(vec3(p.x*.7,p.y*2.5,p.z*2.5)+.2).r+ (gf-.5)*.35+(m-.5)*.4;float pk=smoothstep(.70,.62,wear);pa*=mix(.62,1.05,nz(vec3(p.x*2.,p.y*.7,p.z)).r);pa=mix(pa,pa*vec3(.42,.50,.40),smoothstep(.05,-.16,p.y+(n-.5)*.25));gCol=mix(w*.8,pa,pk);gRough=mix(gRough,.34,pk);gBump+=pk*.004; } }
  else if(k<3.5){float s=sin((p.x+p.y*1.3+p.z)*170.);gCol=vec3(.36,.27,.15)*(.6+.4*s*.5+.3*(m-.5));gBump=s*.003;gRough=.75;}
  else if(k<4.5){gCol=mix(vec3(.10,.095,.09),vec3(.22,.09,.035),smoothstep(.45,.62,n+m*.3-.15));gMet=.7;gRough=mix(.32,.7,m);}
  else if(k<5.5){float f=nz(p*vec3(3.,1.6,3.)).r;gCol=vec3(.66,.36,.035)*mix(.60,1.08,f);gCol=mix(gCol,vec3(.13,.085,.03),smoothstep(.60,.74,m*.55+n*.5)*.55);gRough=.24+.18*m;gBump=(f-.5)*.012+(m-.5)*.004;}
  else if(k<6.5){gCol=vec3(.42,.21,.14)*mix(.75,1.1,m);gRough=.42;gBump=(m-.5)*.004;}
  else if(k<7.5){float f=nz(vec3(p.x*22.,p.y*3.,p.z*22.)).r;gCol=mix(vec3(.10,.095,.09),vec3(.34,.33,.31),f);gRough=.7;gBump=(f-.5)*.012;}
  else if(k<8.5){gCol=vec3(.022,.026,.024);gRough=.30+.2*m;gBump=(m-.5)*.004;}
  else if(k<9.5){gCol=vec3(.02);gRough=.2;gEm=uLanC*mix(.22,1.4,smoothstep(.11,.02,length(p.xz)))*mix(1.,.4,smoothstep(0.,.1,abs(p.y)));}
  else {gCol=vec3(.09,.12,.09)*(.5+m);gRough=.8;gBump=(m-.5)*.02;}
  float dr=nz(p*vec3(9.,3.,9.)+vec3(0.,uTime*.07,0.)).b;gRough=max(.24,gRough*mix(1.,.65,smoothstep(.52,.66,dr)));gBump+=smoothstep(.55,.70,dr)*.0010; }`;
export const BUMP = /* glsl */`vec3 bumpN(vec3 N,vec3 vp,float fd,float k){vec3 X=dFdx(vPo),Y=dFdy(vPo);float fw=max(length(X),length(Y));vec3 sx=dFdx(vp),sy=dFdy(vp);gP=vPo+X;matter();float hx=gBump;gP=vPo+Y;matter();float hy=gBump;gP=vPo;matter();
  vec2 dh=vec2(hx-gBump,hy-gBump)*k/(1.+fw*fw*uBF);vec3 r1=cross(sy,N),r2=cross(N,sx);float det=dot(sx,r1)*fd;vec3 g=sign(det)*(dh.x*r1+dh.y*r2);return normalize(abs(det)*N-g+N*1e-12);}`;
export function matter() {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide });
  return patch(m, { key: 'boat', vp: 'attribute float aK;varying float vK;varying vec3 vPo;', v: [['#include <begin_vertex>', '#include <begin_vertex>\nvPo=position;vK=aK;']], fp: MATF + BUMP, f: [
    ['#include <color_fragment>', 'gP=vPo;matter();diffuseColor.rgb=gCol;'], ['#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;'], ['#include <metalnessmap_fragment>', 'float metalnessFactor=gMet;'],
    ['#include <normal_fragment_maps>', 'normal=bumpN(normal,-vViewPosition,faceDirection,1.6);'], ['#include <emissivemap_fragment>', 'totalEmissiveRadiance=gEm;']] });
}
export class Boat {
  constructor() {
    const L = [], add = (g, k) => L.push({ g, k }), r = rng(3), S = 7, T = i => Math.pow(i / S, 1.45);
    for (const sd of [1, -1]) {
      for (let i = 0; i < S; i++) { const a = T(i), b = Math.min(1, T(i + 1) + .012), k = i === S - 1 ? .5 : 0; // bordé à clins
        const g = grid(72, 4, (u, v) => hp(u * .995, lerp(a, b, v), sd, .006 + .024 * (1 - v))); add(sd > 0 ? flip(g) : g, k);
        const l = grid(72, 1, (u, v) => hp(u * .995, a, sd, .006 + .024 * v)); add(sd > 0 ? l : flip(l), k); }
      const inn = grid(72, 18, (u, v) => hp(u * .985, Math.pow(v, 1.45), sd, -.014)); add(sd > 0 ? inn : flip(inn), 1);
      const rail = (o0, o1, y0, y1) => { const c = [[o0, y0], [o1, y0], [o1, y1], [o0, y1], [o0, y0]]; const g = grid(72, 4, (u, v) => { const j = Math.round(v * 4), p = hp(u * .99, 1, sd, c[j][0]); p.y += c[j][1]; return p; }).toNonIndexed(); g.computeVertexNormals(); return g; };
      add(rail(-.055, .045, -.012, .026), 1); add(rail(.012, .05, -.075, -.03), 1); add(rail(-.05, -.02, -.11, -.055), 1);
      for (let i = 0; i < 15; i++) { const u = .05 + i * .062, w = .017; const q = grid(16, 3, (v, s) => { const j = Math.round(s * 3), t = Math.pow(.004 + v * .97, 1.45), p = hp(u, t, sd, j === 1 || j === 2 ? -.046 : -.012); p.x += j < 2 ? -w : w; return p; }).toNonIndexed(); q.computeVertexNormals(); add(q, 2); }
      const zl = hB(.53) * 1.0; add(box(.26, .035, .075, .17, hG(.53) + .038, sd * zl), 1); // toletière
      add(tube([V(.17, 0, sd * zl).add(V(0, hG(.53) + .05, 0)), V(.17, hG(.53) + .09, sd * zl), V(.115, hG(.53) + .11, sd * zl), V(.105, hG(.53) + .18, sd * zl)], .011, 16), 4); add(tube([V(.17, hG(.53) + .09, sd * zl), V(.225, hG(.53) + .11, sd * zl), V(.235, hG(.53) + .18, sd * zl)], .011, 12), 4);
    }
    const tr = grid(18, 14, (a, v) => { const p = hp(0, Math.pow(v, 1.45), 1, .01); p.z *= a * 2 - 1; p.x -= .02; return p; }); add(tr, 0); const tr2 = grid(18, 14, (a, v) => { const p = hp(0, Math.pow(v, 1.45), 1, 0); p.z *= a * 2 - 1; p.x += .02; return p; }); add(flip(tr2), 2); add(box(.07, .05, hB(0) * 2 + .08, -2.8, hG(0) + .005, 0), 2);
    // étrave, quille
    const st = []; for (let i = 0; i <= 14; i++) { const v = i / 14, p = hp(1, v * 1.24, 1); p.z = 0; st.push(p.add(V(-.02, 0, 0))); } const sg = grid(14, 4, (u, v) => { const j = Math.round(v * 4), c = [[-.05, -.032], [.065, -.026], [.065, .026], [-.05, .032], [-.05, -.032]][j], p = st[Math.round(u * 14)].clone(); p.x += c[0]; p.z += c[1]; return p; }).toNonIndexed(); sg.computeVertexNormals(); add(sg, 1); add(box(.12, .02, .062, st[14].x, st[14].y + .008, 0), 1);
    add(grid(40, 4, (u, v) => { const j = Math.round(v * 4), c = [[.03, -.03], [-.07, -.022], [-.07, .022], [.03, .03], [.03, -.03]][j]; return V(-2.8 + 5.5 * u, hK(u) + c[0], c[1]); }), 1);
    const yf = -.15; for (let i = -2; i <= 2; i++) add(box(3.7, .022, .128, -.35, yf + (r() - .5) * .008, i * .142, 0, (r() - .5) * .006, (r() - .5) * .004), 1);
    for (const [x, u] of [[-1.95, .15], [-.42, .425], [.95, .67], [1.85, .83]]) add(box(.235, .036, 2 * hp(u, .62, 1).z - .05, x, lerp(hK(u), hG(u), .64), 0, 0, (r() - .5) * .02, 0), 2);
    add(box(.5, .03, .55, 2.42, .60, 0, 0, 0, .12), 2); // tillac avant
    // mât de lanterne
    const px = 1.86, pz = -.30; add(cyl(V(px, -.12, pz), V(px + .03, 1.62, pz), .026, .019), 1); this.hook = V(px + .30, 1.52, pz); add(tube([V(px + .03, 1.56, pz), V(px + .16, 1.62, pz), V(px + .28, 1.60, pz), V(px + .30, 1.53, pz)], .009, 18), 4);
    for (let i = 0; i < 5; i++) add(new THREE.TorusGeometry(.031, .0075, 6, 18).rotateX(Math.PI / 2).translate(px, .33 + i * .014, pz), 3);
    // cordages, seau, filet
    for (let i = 0; i < 6; i++) add(new THREE.TorusGeometry(.17 - i * .011, .014, 7, 40).rotateX(Math.PI / 2).translate(1.36 + r() * .012, yf + .03 + i * .021, .14 + r() * .012), 3);
    add(tube([V(1.5, -.1, .2), V(1.9, -.02, .1), V(2.3, .45, .05), V(2.62, .74, .03), V(3.02, .86, 0)], .013, 40), 3);
    add(new THREE.CylinderGeometry(.135, .105, .24, 24, 1, true).translate(-1.3, yf + .13, -.3), 4); add(new THREE.CylinderGeometry(.105, .105, .01, 24).translate(-1.3, yf + .02, -.3), 4); add(new THREE.TorusGeometry(.136, .008, 6, 24).rotateX(Math.PI / 2).translate(-1.3, yf + .25, -.3), 4);
    add(meshSDF((x, y, z) => Math.hypot((x + 2.3) / .34, (y + .02) / .16, z / .42) * .16 - .16 + vnoise(x * 11, y * 11, z * 11) * .035, [-2.7, -.25, -.55], [-1.9, .25, .55], .025), 10);
    this.mat = matter(); this.root = new THREE.Group(); const mk = (g, k) => { const m = new THREE.Mesh(k === undefined ? g : merge([{ g, k }]), this.mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
    this.mk = mk; this.root.add(mk(merge(L)));
    // lanterne suspendue
    const la = []; const al = (g, k) => la.push({ g, k }); al(new THREE.CylinderGeometry(.066, .066, .03, 20).translate(0, -.105, 0), 4); al(new THREE.CylinderGeometry(.028, .07, .05, 20).translate(0, .10, 0), 4); al(new THREE.CylinderGeometry(.02, .02, .04, 12).translate(0, .14, 0), 4); al(new THREE.TorusGeometry(.045, .005, 6, 20).translate(0, .19, 0), 4); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; al(cyl(V(Math.cos(a) * .062, -.10, Math.sin(a) * .062), V(Math.cos(a) * .062, .09, Math.sin(a) * .062), .0045), 4); }
    this.lan = new THREE.Group(); const cage = mk(merge(la)); cage.castShadow = false; const gl = mk(new THREE.CylinderGeometry(.050, .054, .17, 20), 9); gl.castShadow = false; const hang = new THREE.Group(); hang.position.y = -.24; hang.add(cage, gl); this.lan.add(hang); this.lan.position.copy(this.hook); this.root.add(this.lan);
    this.light = new THREE.PointLight(0xffa64d, 1, 60, 2); this.light.castShadow = true; this.light.shadow.mapSize.set(512, 512); this.light.shadow.camera.near = .09; this.light.shadow.bias = -.004; this.light.shadow.normalBias = .02; hang.add(this.light);
    // avirons
    this.oars = [1, -1].map(sd => { const q = []; q.push({ g: cyl(V(0, 0, -.92), V(0, 0, -.60), .019, .019), k: 1 }, { g: cyl(V(0, 0, -.62), V(0, 0, 1.55), .026, .021), k: 1 }, { g: cyl(V(0, 0, -.08), V(0, 0, .12), .031), k: 8 }); q.push({ g: meshSDF((x, y, z) => { const t = clamp((z - 1.5) / .75), w = lerp(.022, .078, smooth(0, .45, t)); return Math.max(Math.hypot(Math.max(Math.abs(x) - w + .01, 0), Math.max(Math.abs(y) - lerp(.02, .006, t), 0)) - .010, Math.abs(z - 1.86) - .38); }, [-.12, -.05, 1.44], [.12, .05, 2.28], .012), k: .5 }); const m = mk(merge(q)); m.position.set(.17, hG(.53) + .13, sd * hB(.53)); this.root.add(m); return m; });
    this.man(mk);
  }
  man(mk) {
    const cap = (x, y, z, a, b, r0, r1) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - lerp(r0, r1, h); };
    const ell = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = Math.hypot(a, b, d); return (k - 1) * Math.min(...r); };
    const fold = (x, y, z, f, a) => a * (1 - Math.abs(vnoise(x * f, y * f * .55, z * f)) * 2.2);
    // jambes et pans du ciré (repère : bassin à l'origine, +x vers l'avant)
    const legs = meshSDF((x, y, z0) => { const z = Math.abs(z0); let d = cap(x, y, z, [-.02, .02, .09], [.43, .06, .17], .125, .092); d = smin(d, ell(x, y, z, [-.03, .02, 0], [.23, .17, .24]), .08); d = smin(d, cap(x, y, z, [.44, .05, .17], [.50, -.22, .18], .088, .082), .05); return d + fold(x, y, z0, 9, .013); }, [-.32, -.36, -.36], [.66, .24, .36], .017);
    const boots = meshSDF((x, y, z0) => { const z = Math.abs(z0); let d = cap(x, y, z, [.495, -.18, .18], [.51, -.34, .18], .092, .066); d = smin(d, cap(x, y, z, [.52, -.375, .18], [.68, -.385, .19], .055, .052), .05); return d; }, [.36, -.46, -.32], [.78, -.08, .32], .016);
    const torso = meshSDF((x, y, z0) => { const z = Math.abs(z0); let d = cap(x, y * 1, z * .82, [0, .04, 0], [.02, .36, 0], .195, .172); d = smin(d, ell(x, y, z, [.0, .43, 0], [.155, .15, .235]), .09); d = smin(d, cap(x, y, z, [0, .50, .10], [0, .47, .20], .085, .083), .06); d = smin(d, cap(x, y, z, [.0, .52, 0], [.02, .61, 0], .10, .088), .05); d = Math.min(d, cap(x, y, z, [.10, .60, .055], [.155, .10, .05], .02, .02) + .004); return d + fold(x, y, z0, 7.5, .012); }, [-.32, -.20, -.36], [.32, .74, .36], .016);
    // tête : visage mangé par la barbe sous un suroît
    const face = meshSDF((x, y, z0) => { const z = Math.abs(z0); let d = ell(x, y, z, [0, .02, 0], [.098, .125, .080]); d = smin(d, cap(x, y, z, [.088, .035, 0], [.118, -.004, 0], .013, .021), .02); d = smin(d, ell(x, y, z, [.070, -.012, .042], [.030, .022, .026]), .02); d = smax(d, -ell(x, y, z, [.103, .036, .034], [.022, .014, .020]), .012); return d; }, [-.13, -.14, -.12], [.16, .18, .12], .008);
    const beard = meshSDF((x, y, z0) => { const z = Math.abs(z0); let d = ell(x, y, z, [.052, -.085, 0], [.075, .095, .078]); d = smin(d, cap(x, y, z, [.108, -.032, .008], [.098, -.055, .045], .014, .010), .015); d = smax(d, y - .0 - (z > .05 ? .045 : 0), .02); return d + vnoise(x * 60, y * 22, z0 * 60) * .010; }, [-.05, -.21, -.11], [.16, .07, .11], .008);
    const hat = meshSDF((x, y, z) => { const c = smax(ell(x, y, z, [-.008, .085, 0], [.122, .115, .108]), -(y - .055), .02); const a = Math.atan2(z, x), R = Math.hypot(x, z), bk = smooth(.2, 1, -x / Math.max(R, .001)), w = .165 + .115 * bk; const by = .062 - (R - .1) * (.28 + .62 * bk) - .012 * Math.cos(a * 2); const b = Math.max(Math.abs(y - by) - .007, R - w, .06 - R) - .002; let d = smin(c, b, .025); for (const q of [-.045, 0, .045]) d = smin(d, Math.max(Math.abs(z - q * 1.2) - .003, Math.abs(ell(x, y, z, [-.008, .085, 0], [.125, .118, .111])) - .003), .008); return d + vnoise(x * 24, y * 24, z * 24) * .002; }, [-.32, -.14, -.21], [.20, .23, .21], .0095);
    const sleeve = (l, r0, r1, s) => meshSDF((x, y, z) => cap(x, y, z, [0, 0, 0], [0, 0, l], r0, r1) + .010 * Math.sin((z + vnoise(x * 9, y * 9, z * 5 + s) * .07) * 62) * smooth(0, .4, Math.abs(vnoise(x * 5 + s, y * 5, z * 6)) + .15) + vnoise(x * 13, y * 13, z * 13 + s) * .008, [-.12, -.12, -.12], [.12, .12, l + .12], .013);
    const hand = meshSDF((x, y, z) => { let d = ell(x, y, z, [0, 0, .035], [.046, .036, .055]); for (let i = 0; i < 4; i++) { const a = (i - 1.5) * .021; d = smin(d, cap(x, y, z, [a, .012, .07], [a, -.030, .088], .0145, .0135), .008); d = smin(d, cap(x, y, z, [a, -.030, .088], [a, -.045, .055], .0135, .0125), .006); } d = smin(d, cap(x, y, z, [.042, -.005, .03], [.030, -.045, .062], .016, .0135), .012); return Math.min(d, cap(x, y, z, [0, 0, -.045], [0, 0, .0], .046, .044)); }, [-.08, -.09, -.10], [.08, .07, .13], .008);
    const M = this.fig = { root: new THREE.Group(), torso: new THREE.Group(), head: new THREE.Group(), arms: [] }; M.root.position.set(-.42, .255, 0); M.root.add(mk(legs, 5), mk(boots, 8), M.torso); M.torso.add(mk(torso, 5), M.head); M.head.position.set(.035, .73, 0); M.head.add(mk(merge([{ g: face, k: 6 }, { g: beard, k: 7 }, { g: hat, k: 5 }])));
    for (const sd of [1, -1]) { const u = mk(sleeve(.29, .082, .066, sd), 5), f = mk(sleeve(.25, .068, .056, 3 + sd), 5), h = mk(hand, 8); this.root.add(u, f, h); M.arms.push({ sd, u, f, h }); }
    this.root.add(M.root);
  }
  // s : état simulé (pos, quat, lanterne) ; a : { row: phase, amp, lean, look:[yaw,pitch], lan: intensité }
  pose(s, a, t) {
    this.root.position.copy(s.pos); this.root.quaternion.copy(s.quat); this.root.updateMatrix(); this.lan.rotation.set(s.lx, 0, s.lz);
    const fl = 1 + .10 * Math.sin(t * 17) + .08 * Math.sin(t * 29 + 1) + .07 * vnoise(t * 7, 3, 1); const I = (a.lan ?? 1) * fl; this.light.intensity = 6 * I; U.uLanC.value.setRGB(1, .50, .17).multiplyScalar(11 * I);
    for (const o of [this.fig.root, ...this.fig.arms.flatMap(A => [A.u, A.f, A.h])]) o.visible = !a.hide;
    const M = this.fig, ph = a.row ?? 0, am = a.amp ?? 1, push = Math.sin(ph); // aviron poussé, face à la vague
    M.torso.rotation.z = -.16 - .20 * push * am + (a.lean || 0); M.torso.rotation.x = a.tilt || 0; M.head.rotation.set(0, a.look?.[0] || 0, (a.look?.[1] || 0) + .12 + .12 * push * am, 'YZX');
    this.oars.forEach((o, i) => { const sd = i ? -1 : 1; const yaw = sd * (.10 + .30 * -push * am), dip = .20 + .15 * Math.cos(ph) * am + (a.dip || 0); o.rotation.set(0, 0, 0); const d = V(Math.sin(yaw) * sd, -Math.sin(dip), sd * Math.cos(yaw)).normalize(); const z = d, x = V(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); o.updateMatrix(); });
    M.torso.updateMatrix(); M.root.updateMatrix(); const TM = M.root.matrix.clone().multiply(M.torso.matrix);
    M.arms.forEach((A, i) => { const o = this.oars[i], tgt = V(0, .03, -.80).applyMatrix4(o.matrix), sh = V(.0, .475, A.sd * .235).applyMatrix4(TM), d = tgt.clone().sub(sh); let l = d.length(); const a1 = .325, a2 = .345; if (l > a1 + a2 - .01) { l = a1 + a2 - .01; } const dn = d.clone().normalize(), h = V(-.25, -1, A.sd * .75); h.addScaledVector(dn, -h.dot(dn)).normalize(); const c = (a1 * a1 + l * l - a2 * a2) / (2 * a1 * l), el = sh.clone().addScaledVector(dn, a1 * c).addScaledVector(h, a1 * Math.sqrt(Math.max(0, 1 - c * c)));
      const put = (m, p, q) => { m.position.copy(p); m.quaternion.setFromUnitVectors(V(0, 0, 1), q.clone().sub(p).normalize()); }; const wr = el.clone().add(sh.clone().addScaledVector(dn, l).sub(el).multiplyScalar(.86)); put(A.u, sh, el); put(A.f, el, wr); A.h.position.copy(wr); const fz = wr.clone().sub(el).normalize(), sx = V(0, 0, A.sd).addScaledVector(fz, -fz.z * A.sd).normalize(), up = fz.clone().cross(sx).multiplyScalar(-A.sd); const X = up.clone().cross(fz); A.h.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, up, fz)); });
    this.root.updateMatrixWorld(true); this.light.getWorldPosition(U.uLan.value);
  }
}
