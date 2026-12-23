// Esprits de glace : une gueule-fleur d'éclats facettés refermée sur un noyau bleu, couronne d'échardes, voiles de givre en lambeaux qui suivent la trajectoire.
import { THREE, uni, GLSL_SKY, GLSL_LIGHT, clamp } from '../core.js';
const MAXS = 12, HN = 6;
function build(rnd) {
  const P = [], N = [], A = [], B = [], v = () => new THREE.Vector3(), tri = (a, b, c, pa, pb) => { const n = v().subVectors(b, a).cross(v().subVectors(c, a)).normalize(); for (const p of [a, b, c]) { P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); A.push(...pa(p)); B.push(...pb); } };
  // éclat : bipyramide irrégulière. A = (type, s le long, id, -) ; B = charnière xyz + phase
  const shard = (o, dir, len, w, type, id) => { dir = dir.clone().normalize(); const x = v().set(Math.abs(dir.y) > .9 ? 1 : 0, Math.abs(dir.y) > .9 ? 0 : 1, 0).cross(dir).normalize(), y = v().crossVectors(dir, x), k = 5 + (rnd() * 2 | 0), tw = rnd() * 6, rg = (t, r) => Array.from({ length: k }, (_, i) => { const a = i / k * 6.2832 + tw, q = r * (.65 + rnd() * .6); return v().copy(o).addScaledVector(dir, len * t * (.9 + rnd() * .2)).addScaledVector(x, Math.cos(a) * q).addScaledVector(y, Math.sin(a) * q * .6); });
    const r0 = rg(.05, w * .55), r1 = rg(.27, w), r2 = rg(.62, w * .62), b = v().copy(o).addScaledVector(dir, -len * .06), t = v().copy(o).addScaledVector(dir, len).addScaledVector(x, (rnd() - .5) * w), pa = p => [type, v().subVectors(p, o).dot(dir) / len, id, 0], pb = [o.x, o.y, o.z, rnd()];
    for (let i = 0; i < k; i++) { const j = (i + 1) % k; tri(b, r0[j], r0[i], pa, pb); for (const [a, c] of [[r0, r1], [r1, r2]]) { tri(a[i], a[j], c[i], pa, pb); tri(a[j], c[j], c[i], pa, pb); } tri(r2[i], r2[j], t, pa, pb); } };
  // gueule : 8 pétales vers l'avant (-z), longueurs inégales
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832 + rnd() * .35, c = Math.cos(a), s = Math.sin(a), L = 2.5 + rnd() * 1.9 + (s > .4 ? 1. : 0); shard(v().set(c * .78, s * .92 + .2, -.35), v().set(-c * .20, -s * .22, -1), L, .40 + rnd() * .16, 0, i); }
  // couronne : longues échardes vers l'arrière et le haut, asymétriques
  for (let i = 0; i < 13; i++) { const a = (i / 13 - .5) * 4.6 + 1.5708 + (rnd() - .5) * .25, c = Math.cos(a), s = Math.sin(a), up = Math.max(0, s), L = 1.5 + up * up * 3.6 * (.6 + rnd() * .7) + rnd() * .9; shard(v().set(c * .7, s * .75 + .25, .25), v().set(c * .95, s + .25, .55 + rnd() * .5), L, .20 + .12 * up + rnd() * .08, 1, i); }
  // bras : deux chaînes d'éclats terminées par des griffes
  for (const g of [-1, 1]) { let o = v().set(g * .9, -.2, 0), d = v().set(g * .8, -.35, -.25); for (let k = 0; k < 3; k++) { const L = [1.9, 2.3, 1.5][k]; shard(o, d, L, .20 - k * .035, 3, g * (k + 1)); o = o.clone().addScaledVector(d.clone().normalize(), L * .93); d = [v().set(g * .25, -1, -.35), v().set(-g * .15, -.7, -.9), d][k]; } for (let f = 0; f < 3; f++) shard(o, v().set(g * (.5 - f * .5), -.8, -.55), .95 + rnd() * .4, .075, 3, g * 4); }
  // noyau : cristal irrégulier
  shard(v().set(0, .1, .9), v().set(0, .1, -1), 2.2, .62, 4, 0);
  // voiles : bandes effilochées, A=(2, s, id, bord -1..1), position = racine ; tout se déploie au vertex shader
  const VN = 11, SEG = 16; for (let i = 0; i < VN; i++) { const a = -.35 - (i / (VN - 1)) * (Math.PI - .7) + 0, c = Math.cos(a), s = Math.sin(a), L = 5.2 + rnd() * 4.6 * (1 - Math.abs(c) * .45), w = .55 + rnd() * .55, ph = rnd() * 9; const at = (k, m) => ({ p: [c * .72, s * .55 + .1, .45], a: [2, k / SEG, i, m], b: [L, w, ph, a] }); for (let k = 0; k < SEG; k++) for (let m = 0; m < 2; m++) { const q = [at(k, m - 1), at(k, m), at(k + 1, m - 1), at(k, m), at(k + 1, m), at(k + 1, m - 1)]; for (const z of q) { P.push(...z.p); N.push(c, s, 0); A.push(...z.a); B.push(...z.b); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 4)); return g;
}
const VS = /* glsl */`attribute vec4 aA,aB; uniform mat4 uM; uniform vec3 uHist[${HN}]; uniform float uTime,uAtk,uMelt,uPh,uBorn; varying vec3 w,n; varying vec4 vA; varying vec3 vL;
vec3 rot(vec3 p,vec3 k,float a){ float c=cos(a),s=sin(a); return p*c+cross(k,p)*s+k*dot(k,p)*(1.-c); }
void main(){ vA=aA; vec3 p=position,N=normal; float t=uTime+uPh; float shrink=1.-.45*uMelt;
  if(aA.x>1.5&&aA.x<2.5){ float s=aA.y,L=aB.x*(1.-.35*uMelt); vec3 r=(uM*vec4(p,1.)).xyz; float sc=length(uM[1].xyz); // voile : pend, et traîne le long de la trajectoire
    float h=s*float(${HN - 1}); int i=int(min(floor(h),${HN - 2}.)); vec3 tr=mix(uHist[i],uHist[i+1],h-float(i))-uHist[0]; float tl=length(tr); tr*=min(1.,L*sc*.95/max(tl,.01));
    vec3 side=normalize(uM[0].xyz),dn=vec3(0.,-1.,0.); float a=aB.w; vec3 rad=normalize(side*cos(a)+vec3(0.,1.,0.)*sin(a)*.4+normalize(uM[2].xyz)*.4); vec3 c=r+tr*pow(s,.8)+dn*s*L*sc*(1.-.6*smoothstep(0.,L*sc,tl))+rad*sc*(s*1.5+sin(s*3.)*.35);
    float wv=s*s*1.+s*.35; c+=side*sin(t*1.7-s*5.2+aB.z)*wv*1.15*sc+normalize(uM[2].xyz)*cos(t*1.35-s*4.3+aB.z*1.7)*wv*.9*sc; c.y-=uMelt*s*s*3.*sc;
    vec3 ax=normalize(cross(rad,vec3(0.,1.,0.))+side*.25*sin(aB.z+t*.6+s*3.)); float wd=aB.y*(.55+1.05*sin(min(s*1.25+.25,1.)*3.0))*sc*(1.-.3*uMelt); w=c+ax*aA.w*wd+rad*(1.-aA.w*aA.w)*.28*sc*sin(s*9.+aB.z+t); n=normalize(rad+ax*aA.w*.8); vL=vec3(aB.z+aA.w*aB.y,s*L,aA.z); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); return; }
  vec3 hg=aB.xyz; vec3 q=p-hg; float br=sin(t*1.9+aB.w*6.)*.5+.5;
  if(aA.x<.5){ vec3 r=normalize(vec3(hg.xy-vec2(0.,.2),0.)); vec3 k=normalize(cross(vec3(0.,0.,-1.),r)); float op=.10+.10*br+uAtk*.85+uMelt*.3; q=rot(q,k,op); N=rot(N,k,op); }
  else if(aA.x<1.5){ q*=1.+.06*sin(t*2.3+aB.w*20.); vec3 k=vec3(0.,0.,1.); float a=.07*sin(t*.8+aB.w*3.)+uAtk*.12*sign(hg.x); q=rot(q,k,a); N=rot(N,k,a); }
  else if(aA.x<3.5){ float g=sign(aA.z); vec3 o=vec3(g*.9,-.2,0.); vec3 z=p-o; float a=(sin(t*1.25+g)*.16-uAtk*.75); z=rot(z,vec3(1.,0.,0.),-a); z=rot(z,vec3(0.,1.,0.),g*(.1+.12*sin(t*.9+g*2.))); N=rot(rot(N,vec3(1.,0.,0.),-a),vec3(0.,1.,0.),g*.1); q=z+o-hg; }
  else { float a=t*.7; q=rot(q,vec3(0.,0.,1.),a); N=rot(N,vec3(0.,0.,1.),a); }
  q*=shrink; q.y-=uMelt*uMelt*max(0.,aA.y)*.8; p=hg*mix(1.,.8,uMelt)+q; p+=normalize(hg+.01)*max(0.,uMelt-.7)*1.5*aB.w; vL=p; w=(uM*vec4(p,1.)).xyz; n=normalize(mat3(uM)*N); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const FS = /* glsl */`varying vec3 w,n; varying vec4 vA; varying vec3 vL; uniform vec3 uCamPos,uCore; uniform float uTime,uAtk,uMelt,uPh; uniform sampler2D tNoise; ${GLSL_SKY}${GLSL_LIGHT}
void main(){ vec3 V=normalize(uCamPos-w),N=normalize(n); if(!gl_FrontFacing) N=-N; float dc=length(w-uCore); float pulse=.82+.18*sin(uTime*2.6+uPh)+uAtk*.7; vec3 blue=vec3(.10,.42,1.); vec3 c;
  if(vA.x>1.5&&vA.x<2.5){ float s=vA.y; vec4 a=texture2D(tNoise,vec2(vL.x*.13+vL.z*.21,vL.y*.035)),b=texture2D(tNoise,vec2(vL.x*.42+vL.z*.37,vL.y*.085)); float edge=abs(vA.w); float th=a.r*.55+b.a*.45; float lim=.16+.34*s*s+.42*smoothstep(.45,1.,edge)*(.35+s)+.5*uMelt+.15*smoothstep(.75,1.,s); if(th<lim) discard;
    float rim=1.-smoothstep(0.,.09,th-lim); float thr=pow(abs(b.g-.5)*2.,2.); vec3 alb=vec3(.42,.56,.68)*(.55+.5*b.a); c=shade(w,N,V,alb,.55,0.,.9,1.,1.); c/=1.+1.5*max(c.r,c.g); float bk=pow(max(dot(-V,uMoonDir),0.),3.); c+=uMoonCol*alb*(.18+.8*bk); c+=blue*pulse*(1.7*exp(-dc*.16)+.10)*(.35+.9*thr)+vec3(.25,.55,1.)*rim*(.30+.55*exp(-dc*.10)); }
  else { vec4 a=texture2D(tNoise,vL.xy*.17+vL.z*.11+vA.z*.3),b=texture2D(tNoise,vL.yz*.5+vL.x*.3); float fr=pow(1.-max(dot(N,V),0.),3.); N=normalize(N+(b.rag-.5)*.22); vec3 alb=vec3(.16,.27,.36)*(.6+.7*a.a); c=shade(w,N,V,alb,.13,0.,1.,1.,1.); c/=1.+.7*max(c.r,c.g); vec3 R=reflect(-V,N); c+=skyColor(R)*(.12+1.2*fr)*1.6; float cr=smoothstep(.80,.97,a.g)+.6*smoothstep(.86,.98,b.g); float deep=exp(-dc*.42);
    c+=blue*pulse*deep*(2.4+4.*cr)*(.45+.55*a.r)+blue*cr*.22+vec3(.35,.68,1.)*fr*.30; if(vA.x>3.5) c+=vec3(.22,.62,1.)*(3.2+3.*fr)*pulse*(1.+uAtk);
    float mk=uMelt*1.25; float m2=smoothstep(1.-mk*.55,1.05-mk*.4,a.g+b.a*.25); c+=vec3(1.,.38,.09)*m2*uMelt*4.; if(uMelt>.35&&a.r*.6+b.a*.4<(uMelt-.35)*.75) discard; }
  gl_FragColor=vec4(c,1.); }`;
export function createSpirits(ctx, rnd) {
  const geo = build(rnd), slots = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), O = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Vector3();
  const slot = () => { const u = uni({ uM: { value: new THREE.Matrix4() }, uHist: { value: Array.from({ length: HN }, () => new THREE.Vector3()) }, uAtk: { value: 0 }, uMelt: { value: 0 }, uPh: { value: 0 }, uBorn: { value: 0 }, uCore: { value: new THREE.Vector3() } }); const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide })); m.frustumCulled = false; m.visible = false; m.name = 'fx-esprit'; ctx.scene.add(m); const s = { u, m, id: null, q: new THREE.Quaternion(), tr: [], used: false }; slots.push(s); return s; };
  for (let i = 0; i < 6; i++) slot();
  return { slots, reset() { for (const s of slots) { s.id = null; s.m.visible = false; } }, of: id => slots.find(s => s.id === id),
    update(dt, t, list, aim) { for (const s of slots) s.used = false; const vp = ctx.camera; O.setFromMatrixPosition(vp.matrixWorld);
      for (const s of list) { if (!s.alive && s.melt >= 1) continue; let k = slots.find(q => q.id === s.id) || slots.find(q => q.id === null) || (slots.length < MAXS ? slot() : null); if (!k) continue; const fresh = k.id !== s.id; k.used = true;
        aim(s, Z); if (Z.lengthSq() < .01) Z.set(0, 0, -1); Z.normalize(); Z.y *= .55; Z.normalize(); M.lookAt(E.set(0, 0, 0), Z, Y); Q.setFromRotationMatrix(M); if (fresh) { k.id = s.id; k.q.copy(Q); k.tr = Array.from({ length: 26 }, () => s.pos.clone()); k.u.uPh.value = (s.id * 2.399) % 6.283; k.ac = 0; } else k.q.slerp(Q, 1 - Math.exp(-4 * dt));
        k.ac += dt; while (k.ac > .05) { k.ac -= .05; const l = k.tr.pop(); l.copy(s.pos); k.tr.unshift(l); } k.u.uHist.value[0].copy(s.pos); for (let i = 1; i < HN; i++) k.u.uHist.value[i].copy(k.tr[i * 5]);
        const g = (s.scale > 4 ? s.scale / 11 : s.scale || 1) * 1.12 * (.05 + .95 * clamp((t - (s.born ?? 0)) / .8)); k.u.uM.value.compose(s.pos, k.q, S.set(g, g, g)); k.u.uAtk.value += (clamp(s.attack || 0) - k.u.uAtk.value) * (1 - Math.exp(-6 * dt)); k.u.uMelt.value = clamp(s.melt); k.u.uCore.value.copy(s.pos); const d2 = s.pos.distanceTo(O); k.m.visible = d2 < 3200; }
      for (const s of slots) if (!s.used) { s.id = null; s.m.visible = false; } } };
}
