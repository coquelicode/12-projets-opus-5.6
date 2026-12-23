// Rivers of torches flowing through the streets toward the Bastille (T7). Stateless: everything in the vertex shader.
import * as THREE from 'three'; import { ENV } from './mat.js'; import { rng } from '../lib/noise.js';
const HUB = [0, -38], N = 9000;
export function torches(streets, squares) {
  const r = rng(140789), A = [], B = [], C = [], pos = []; const L = streets.map(([ax, az, bx, bz, w, k]) => { let a = [ax, az], b = [bx, bz]; const d = p => Math.hypot(p[0] - HUB[0], p[1] - HUB[1]); if (d(b) > d(a)) [a, b] = [b, a]; const len = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, D = Math.hypot(mx - HUB[0], mz - HUB[1]);
    const seen = mz < 60 && Math.abs(mx) < 60 + (90 - mz) * 1.02 ? 1 : .12; return { a, b, len, w, W: len * (k < 1.5 && D < 420 ? 2.1 : k) * Math.pow(w / 6, .6) * seen * (.62 + .75 * Math.exp(-D / 260)) }; });
  for (const [x, z, R] of squares) L.push({ sq: [x, z, R], W: 520 * (.4 + 1.2 * Math.exp(-Math.hypot(x, z) / 300)) });
  const tot = L.reduce((s, l) => s + l.W, 0);
  for (const l of L) { const n = l.W / tot * N, m = Math.floor(n) + (r() < n % 1 ? 1 : 0); const clump = Array.from({ length: 1 + Math.floor(m / 14) }, () => r());
    for (let i = 0; i < m; i++) { let a, b, lat, ph, sp = .7 + r() * .9; if (l.sq) { const [x, z, R] = l.sq, q = r() * 6.283, d = Math.sqrt(r()) * R * .92, h = r() * 6.283, s = 4 + r() * 8; a = [x + Math.cos(q) * d - Math.cos(h) * s, z + Math.sin(q) * d - Math.sin(h) * s]; b = [x + Math.cos(q) * d + Math.cos(h) * s, z + Math.sin(q) * d + Math.sin(h) * s]; lat = 0; ph = r(); sp *= .35; }
      else { a = l.a; b = l.b; lat = (r() * 1.3 + r() * .7 - 1) * (l.w * .5 - .8); ph = r() < .55 ? clump[Math.floor(r() * clump.length)] + (r() + r() - 1) * 9 / l.len : r(); }
      const len = Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])); A.push(a[0], a[1], b[0], b[1]); B.push((ph + 1) % 1, sp / len, lat, r()); C.push(r(), r(), r()); pos.push(0, 0, 0); } }
  const g = new THREE.BufferGeometry(), F = THREE.Float32BufferAttribute; g.setAttribute('position', new F(pos, 3)); g.setAttribute('aA', new F(A, 4)); g.setAttribute('aB', new F(B, 4)); g.setAttribute('aC', new F(C, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, toneMapped: false,
    uniforms: { uTime: ENV.uTime, uK: { value: 0 }, uPx: { value: 1 }, uMin: { value: 1.4 }, uMist: ENV.uMist },
    vertexShader: `attribute vec4 aA,aB; attribute vec3 aC; uniform float uTime,uK,uPx,uMin,uMist; varying vec3 vC; varying float vS;
void main(){ float f=fract(aB.x+uTime*aB.y); vec2 d=normalize(aA.zw-aA.xy); vec2 p=mix(aA.xy,aA.zw,f)+vec2(-d.y,d.x)*(aB.z+.35*sin(uTime*.7+aB.w*40.)); float bob=.06*sin(uTime*7.+aB.w*90.);
 float dc=distance(p,cameraPosition.xz); vec4 mv=viewMatrix*vec4(p.x,2.25+aC.x*.5+bob+12.*smoothstep(45.,200.,dc)*(.35+.65*aB.w),p.y,1.); mv.z+=.6; gl_Position=projectionMatrix*mv; float D=-mv.z;
 float fl=.74+.17*sin(uTime*(13.+aC.y*7.)+aC.x*50.)+.13*sin(uTime*(23.+aC.z*9.)+aC.y*70.);
 float on=smoothstep(aB.w*.86,aB.w*.86+.14,uK)*smoothstep(0.,.03,f)*smoothstep(1.,.97,f);
 float s=uPx*(.62+.42*aC.y)/D; vS=max(s,uMin*2.4); gl_PointSize=vS; float e=min(1.,s/vS); // the disc is larger than the flame: soft halo, energy kept when clamped (but stars never vanish)
 float far=1.7*exp(min(D,620.)*uMist)*mix(1.,.45,smoothstep(330.,640.,D)); vC=mix(vec3(1.,.33,.06),vec3(1.,.58,.21),aC.z*aC.z)*fl*on*far*mix(.42,1.,e*e)*(.65+.8*aC.x)*15.; if(on<=0.) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `varying vec3 vC; varying float vS; void main(){ vec2 q=gl_PointCoord*2.-1.; q.y=-q.y; q.x*=1.15; float big=smoothstep(5.,14.,vS); q.x*=mix(1.,1.+.9*smoothstep(-.2,.6,q.y),big); float r=dot(q,q); if(r>1.) discard; float c=exp(-r*mix(4.5,11.,big)); float h=(1.-r)*(1.-r)*.10; vec3 col=vC*(c+h)+vC.r*vec3(.35,.28,.12)*c*c*c; gl_FragColor=vec4(col,1.); }` });
  // light carried by the mist above the streets: one torch in five gets a wide, very faint halo
  const pick = [], n0 = A.length / 4; for (let i = 0; i < n0; i += 5) pick.push(i); const gh = new THREE.BufferGeometry(); for (const k of ['position', 'aA', 'aB', 'aC']) gh.setAttribute(k, g.attributes[k]); gh.setIndex(pick);
  const mh = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, toneMapped: false, uniforms: m.uniforms,
    vertexShader: `attribute vec4 aA,aB; attribute vec3 aC; uniform float uTime,uK,uPx,uMist; varying vec3 vC;
void main(){ float f=fract(aB.x+uTime*aB.y); vec2 p=mix(aA.xy,aA.zw,f); vec4 mv=viewMatrix*vec4(p.x,5.+5.*aC.y,p.y,1.); mv.z+=9.; gl_Position=projectionMatrix*mv; float D=max(-mv.z,8.); gl_PointSize=min(uPx*(20.+16.*aC.x)/D,260.);
 float on=smoothstep(aB.w*.86,aB.w*.86+.14,uK)*smoothstep(0.,.06,f)*smoothstep(1.,.94,f); vC=vec3(1.,.40,.12)*on*(.85+.15*sin(uTime*9.+aC.x*40.))*.055*exp(min(D,520.)*uMist*.9)*smoothstep(25.,90.,D); if(on<=0.) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `varying vec3 vC; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; r=1.-r; gl_FragColor=vec4(vC*r*r*r,1.); }` });
  const halo = new THREE.Points(gh, mh); halo.frustumCulled = false; halo.renderOrder = 4;
  const mesh = new THREE.Points(g, m); mesh.add(halo); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.visible = false; const n = A.length / 4;
  return { mesh, count: n, update(t, c, k) { m.uniforms.uK.value = k; m.uniforms.uPx.value = c.H * .5 * c.camera.projectionMatrix.elements[5]; m.uniforms.uMin.value = Math.max(1.0, 1.2 * c.H / 804); } };
}
// low resolution map of the light carried by the streets, sampled by facades and ground
export function glowMap(streets, squares) {
  const n = 1024, S = n / 1440, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.lineCap = 'round'; g.filter = 'blur(2.5px)'; g.globalCompositeOperation = 'lighter'; const X = v => (v + 720) * S;
  for (const [ax, az, bx, bz, w, k] of streets) { const D = Math.hypot((ax + bx) / 2, (az + bz) / 2 + 38), v = Math.min(1, (.14 + .17 * Math.min(k, 3.4)) * (.45 + .8 * Math.exp(-D / 280))); g.strokeStyle = `rgba(255,255,255,${v})`; g.lineWidth = Math.max(2, w * S * 1.05); g.beginPath(); g.moveTo(X(ax), X(az)); g.lineTo(X(bx), X(bz)); g.stroke(); }
  for (const [x, z, R] of squares) { g.fillStyle = 'rgba(255,255,255,.62)'; g.beginPath(); g.arc(X(x), X(z), R * S, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; return t;
}
