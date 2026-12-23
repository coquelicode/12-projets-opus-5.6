import * as THREE from 'three';
import { SUN, SUN_COL, V, clamp, lerp, smooth, makeNoise3D, rng, fsPass } from './common.js';
import { bakeSky, makeSkyMesh } from './sky.js';
import { Ocean, Swell, MAXRING } from './ocean.js';
import { Ship, sharedU } from './ship.js';
import { bakeSmoke, Particles, FX } from './fx.js';
import { Post } from './post.js';
import { SHOTS, FPS, FRAMES, buildBattle } from './timeline.js';
const Q = new URLSearchParams(location.search), SC = +(Q.get('scale') || 1), W = Math.round(1920 * SC / 2) * 2, H = Math.round(804 * SC / 2) * 2;
const log = m => { document.title = m; console.log(m); };
const canvas = document.createElement('canvas'); document.body.appendChild(canvas);
const R = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); R.setPixelRatio(1); R.setSize(W, H, false); R.autoClear = false; R.outputColorSpace = THREE.LinearSRGBColorSpace; R.toneMapping = THREE.NoToneMapping;
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
const t0 = performance.now(); const lap = s => log(`${s} ${(performance.now() - t0 | 0)}ms`);
const noise = makeNoise3D(); lap('bruit'); const sky = bakeSky(R, noise); lap('ciel'); const atlas = bakeSmoke(R, noise); lap('fumee');
R.setRenderTarget(null); R.setViewport(0, 0, W, H);
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0, .001); const skyM = makeSkyMesh(sky); scene.add(skyM);
{ const s = new THREE.Scene(), m = makeSkyMesh(sky); m.material.uniforms.uDisc.value = 0; m.geometry = new THREE.SphereGeometry(5, 48, 32); s.add(m); const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(s, .01, .1, 100).texture; scene.environmentIntensity = 1.5; }
const sun = new THREE.DirectionalLight(SUN_COL, 6.2); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = 1.6; scene.add(sun, sun.target);
const PL = [...Array(4)].map(() => { const l = new THREE.PointLight(0xffffff, 0, 0, 2); scene.add(l); return l; });
const ocean = new Ocean(sky, noise); scene.add(ocean.mesh); const swell = new Swell(ocean.c[0]);
// ---------- Navires : trajectoire + flottaison ----------
class Actor {
  constructor(style, x0, z, heading, heel, seed) { this.model = new Ship(style); this.x0 = x0; this.z = z; this.hd = heading; this.heel = heel; this.cache = new Map(); this.recoil = []; this.hits = []; scene.add(this.model.root); }
  x(t) { return this.x0 + 5 * t; }
  raw(t) { const cx = this.x(t), cz = this.z; let h = 0, sx = 0, sz = 0, n = 0, nx = 0, nzz = 0; for (let i = -3; i <= 3; i++) for (let j = -1; j <= 1; j++) { const a = i * 5.2, b = j * 3.6, y = swell.h(cx + a, cz + b, t); h += y; sx += y * a; sz += y * b; n++; nx += a * a; nzz += b * b; } return { h: h / n, p: Math.atan(sx / nx), r: Math.atan(sz / nzz) }; }
  st(t) { const k = Math.round(t * 48); let c = this.cache.get(k); if (!c) { c = this.raw(k / 48); this.cache.set(k, c); } return c; }
  state(t) { const k = Math.floor(t * 48), f = t * 48 - k, a = this.st(k / 48), b = this.st((k + 1) / 48); return { h: lerp(a.h, b.h, f), p: lerp(a.p, b.p, f), r: lerp(a.r, b.r, f) }; }
  poseAt(t) { const s = this.state(t), k = this.sink ? this.sink(t) : 0; const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-s.r * .55 + this.heel + k * .16, this.hd, s.p * .95 + .012 - k * .05, 'YZX')); m.setPosition(this.x(t), s.h * .95 - .15 - k * 1.5, this.z); return m; }
  at(x, y, z, stable = false) { if (stable) { const M = new THREE.Matrix4().makeRotationY(this.hd).setPosition(this.x(this.T), 0, this.z); return V(x, y, z).applyMatrix4(M); } return V(x, y, z).applyMatrix4(this.poseAt(this.T)); }
  wave(x, z, t) { return swell.h(x, z, t); }
  dive(t) { const p = V(17, 0, 0).applyMatrix4(this.poseAt(t)); return swell.h(p.x, p.z, t) - p.y; }
  water(t) { const p = V(17, 0, 0).applyMatrix4(this.poseAt(t)); return swell.h(p.x, p.z, t); }
}
const A = new Actor('A', 0, 31, 0, -.035), B = new Actor('B', 6, -31, .04, .03); lap('navires');
const P = new Particles(atlas), fx = new FX(P, scene); fx.dm.setColorAt(0, new THREE.Color(1, 1, 1));
const ctx = { A, B, fx, swell, boom: 41.72 }; B.sink = t => smooth(ctx.boom + .1, ctx.boom + 5.5, t) * 1.6; buildBattle(ctx); lap('bataille');
// ---------- Cibles ----------
const mk = (w, h, d) => { const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); if (d) t.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType); return t; };
const rtMain = mk(W, H, true), rtPart = mk(W, H), rtRef = mk(W / 2, H / 2); rtRef.texture.generateMipmaps = false; const post = new Post(W, H);
P.u.uDepth.value = rtMain.depthTexture; P.u.uRes.value.set(W, H); ocean.u.uRefl.value = rtRef.texture;
const cam = new THREE.PerspectiveCamera(40, W / H, .2, 9000); P.u.uNF.value.set(.2, 9000); const rc = new THREE.PerspectiveCamera();
const n1 = (t, s) => Math.sin(t * 1.0 + s * 7.1) * .5 + Math.sin(t * 2.13 + s * 3.7) * .3 + Math.sin(t * 4.7 + s * 11.3) * .2;
export const shotAt = f => SHOTS.find(s => f >= s.f0 && f < s.f1) || SHOTS[SHOTS.length - 1];
const simAt = (sh, ff) => sh.sim((ff - sh.f0) / (sh.f1 - sh.f0));
function setCam(sh, ff, T) {
  A.T = B.T = T; const s = (ff - sh.f0) / (sh.f1 - sh.f0), c = sh.cam(clamp(s, 0, 1.05), T, ctx); let k = 0; const t = ff / FPS;
  for (const l of fx.lights) { const d = T - l.t0; if (d < 0 || d > 1.2) continue; const p = typeof l.pos === 'function' ? l.pos(T) : l.pos; const I = Math.min(1.5, l.I / (700 + p.distanceToSquared(c.p) * 2.2)); k += I * Math.exp(-d * 5.5); } k = Math.min(k, 2.2) * sh.shake;
  const a = .0035, j = q => n1(t * 1.5, q) * a + (Math.sin(t * 61 + q * 5) * .6 + Math.sin(t * 97 + q * 9) * .4) * k * .0085;
  cam.position.copy(c.p); const g = Math.max(ocean.height(cur, c.p.x, c.p.z, 2), swell.h(c.p.x, c.p.z, T)); cam.position.y = Math.max(c.p.y, g + .75); cam.up.set(0, 1, 0); cam.fov = c.fov; cam.lookAt(c.t); cam.rotateY(j(1)); cam.rotateX(j(2)); cam.rotateZ((c.roll || 0) + j(3) * .8); cam.updateMatrixWorld();
}
let cur = 0;
const refM = new THREE.Matrix4().makeScale(1, -1, 1);
function reflectCam() { // caméra miroir / plan y=0, avec plan de coupe oblique
  rc.copy(cam, false); rc.matrixAutoUpdate = false; const p = cam.position, d = V(); cam.getWorldDirection(d); const up = V(0, 1, 0).applyQuaternion(cam.quaternion); rc.position.set(p.x, -p.y, p.z); rc.up.set(-up.x, up.y, -up.z).multiplyScalar(1); const tg = V(p.x + d.x, -(p.y + d.y), p.z + d.z); rc.up.set(up.x, -up.y, up.z).negate(); rc.matrixAutoUpdate = true; rc.lookAt(tg); rc.updateMatrixWorld(); rc.matrixWorldInverse.copy(rc.matrixWorld).invert(); rc.projectionMatrix.copy(cam.projectionMatrix);
  ocean.u.uReflM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(rc.projectionMatrix).multiply(rc.matrixWorldInverse);
  const pl = new THREE.Plane(V(0, 1, 0), .25).applyMatrix4(rc.matrixWorldInverse), c4 = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = rc.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(c4.x) + e[8]) / e[0], (Math.sign(c4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c4.multiplyScalar(2 / c4.dot(q)); e[2] = c4.x; e[6] = c4.y; e[10] = c4.z + 1; e[14] = c4.w; rc.projectionMatrixInverse.copy(rc.projectionMatrix).invert();
}
function setState(T, sh) {
  sharedU.uTime.value = T; ocean.u.uTime.value = T;
  for (const s of [A, B]) { s.T = T; const m = s.model.root; m.matrixAutoUpdate = false; m.matrix.copy(s.poseAt(T)); m.matrixWorldNeedsUpdate = true;
    s.model.setGuns((sd, i) => { let r = 0; for (const e of s.recoil) if (e.s === sd && e.i === i) { const d = T - e.t; if (d > 0 && d < 3) r = Math.max(r, .85 * Math.min(1, d * 22) * Math.exp(-Math.max(0, d - .35) * 1.6)); } return r; });
    const hs = s.hits.filter(h => h.t <= T).slice(-12); s.model.hits.forEach((v, i) => hs[i] ? v.set(hs[i].l.x, hs[i].l.y, hs[i].l.z, T - hs[i].t + .01) : v.set(0, 0, 0, 0)); }
  ocean.u.uShip.value[0].set(A.x(T), A.z, Math.cos(A.hd), -Math.sin(A.hd)); ocean.u.uShip.value[1].set(B.x(T), B.z, Math.cos(B.hd), -Math.sin(B.hd)); ocean.u.uShipK.value.set(1, 1 - .7 * smooth(ctx.boom, ctx.boom + 1.2, T));
  // démâtage du navire B
  B.model.burn.value = T > ctx.boom ? .22 + .11 * (T - ctx.boom) : .0; const d = Math.max(0, T - ctx.boom), M = B.model.masts; M[0].rotation.set(0, 0, 0); M[1].rotation.set(0, 0, 0); M[2].rotation.set(0, 0, 0); M[0].position.y = B.model.deckY(11.2); B.model.jibs.forEach(j => j.visible = d < .25);
  if (d > 0) { const f = Math.min(1.5, .10 * d + .24 * d * d); M[1].rotation.x = f * .95; M[1].rotation.z = -f * .25; M[2].rotation.z = Math.min(1.4, .28 * d * d); M[2].rotation.x = -.12 * d; M[0].position.y += 15 * d - 4.6 * d * d; M[0].rotation.z = -.55 * d; M[0].rotation.x = .35 * d; }
  const rg = fx.rings.filter(r => T > r.t0 && T < r.t0 + 9).map(r => { const [a, b] = r.f(T - r.t0); return [r.x, r.z, a, b]; }).sort((a, b) => b[3] - a[3]); for (let i = 0; i < MAXRING; i++) { const v = ocean.u.uRing.value[i]; rg[i] ? v.set(...rg[i]) : v.set(0, 0, 1, 0); }
  const q = fx.shock; if (q && T > q.t0) { const s = T - q.t0; ocean.u.uShock.value.set(q.x, q.z, 4 + 34 * s, 1.5 * Math.exp(-s * 1.1) * Math.min(1, s * 8)); } else ocean.u.uShock.value.set(0, 0, 0, 0);
}
async function renderFrame(f, S = 8, opt = {}) {
  const sh = shotAt(f), shut = .5; let flash = 0; post.begin(R); const nO = opt.fast ? 1 : 2;
  for (let i = 0; i < S; i++) {
    const g = Math.floor(i * nO / S); if (i === 0 || Math.floor((i - 1) * nO / S) !== g) { cur = 0; ocean.update(simAt(sh, f + shut * (g + .5) / nO), 0); ocean.bind(0); }
    const ff = f + shut * (i + .5) / S, T = simAt(sh, ff); setState(T, sh); setCam(sh, ff, T); if (opt.cam) opt.cam(cam, ctx, T);
    const jx = halton(i + 1, 2) - .5, jy = halton(i + 1, 3) - .5; cam.setViewOffset(W, H, jx, jy, W, H); cam.updateProjectionMatrix();
    fx.eval(T, cam.position); for (let k = 0; k < 4; k++) { const l = fx.active[k]; if (l) { PL[k].position.copy(l.p); PL[k].color.setRGB(...l.c); PL[k].intensity = l.I * .8; } else PL[k].intensity = 0; for (const u of [P.u, ocean.u]) { u.uFL.value[k].copy(l ? l.p : V(0, -999, 0)); l ? u.uFC.value[k].set(...l.c).multiplyScalar(l.I) : u.uFC.value[k].set(0, 0, 0); } }
    const c = sh.focus === 'A' ? V(A.x(T), 12, A.z) : sh.focus === 'B' ? V(B.x(T), 12, B.z) : V(A.x(T) + 2, 12, 0), e = sh.focus === 'M' ? 62 : 36; sun.target.position.copy(c); sun.position.copy(c).addScaledVector(SUN, 160); const sc = sun.shadow.camera; if (sc.right !== e) { sc.left = -e; sc.right = e; sc.top = Math.min(e, 36); sc.bottom = -Math.min(e, 36); sc.near = 10; sc.far = 340; sc.updateProjectionMatrix(); } if (i === 0) R.shadowMap.needsUpdate = true;
    const d = V(); cam.getWorldDirection(d); ocean.u.uCam.value.set(cam.position.x, cam.position.z); ocean.u.uYaw.value = Math.atan2(d.z, d.x); const hf = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect); ocean.u.uHalf.value = d.y < -.45 ? Math.PI : Math.min(Math.PI, hf * 1.25 + .12);
    skyM.visible = true; scene.updateMatrixWorld();
    if (i % (opt.fast ? 99 : 2) === 0) { reflectCam(); skyM.visible = false; ocean.mesh.visible = false; R.setRenderTarget(rtRef); R.setClearColor(0, 0); R.clear(); R.render(scene, rc); P.mesh.material = P.hard; P.upload(rc); R.render(P.scene, rc); skyM.visible = true; ocean.mesh.visible = true; }
    P.mesh.material = P.soft; P.upload(cam); R.setRenderTarget(rtMain); R.setClearColor(0, 1); R.clear(); R.render(scene, cam); R.setRenderTarget(rtPart); R.setClearColor(0, 0); R.clear(); R.render(P.scene, cam);
    post.accumulate(R, rtMain.texture, rtPart.texture, S);
    if (opt.stats) window.stats = { parts: P.n, tris: R.info.render.triangles, cam: cam.position.toArray() };
  }
  cam.clearViewOffset(); cam.updateProjectionMatrix(); const s = SUN.clone().multiplyScalar(5000).add(cam.position).project(cam), d = V(); cam.getWorldDirection(d); const vis = d.dot(SUN) > .2 ? smooth(1.9, 1.0, Math.max(Math.abs(s.x), Math.abs(s.y))) : 0;
  post.finish(R, { x: s.x * .5 + .5, y: s.y * .5 + .5, on: vis }, { exposure: sh.exposure || 1, seed: f % 97, fade: (f < 8 ? smooth(-1, 8, f) : 1) * (1 - smooth(FRAMES - 16, FRAMES - 2, f)), flash, bloom: .040 });
}
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const toPNG = () => new Promise(r => canvas.toBlob(r, 'image/png'));
window.shoot = async (f, S, opt) => { const a = performance.now(); await renderFrame(f, S, opt); const b = await toPNG(); await fetch(`/save/${String(f).padStart(4, '0')}`, { method: 'POST', body: b }); return performance.now() - a; };
window.debugShoot = async (name, T, S, p, t, fov, focus = 'M') => { const sh = { f0: 100, f1: 101, sim: () => T, shake: 0, focus, cam: (s, T, c) => ({ p: V(...p).add(V(A.x(T), 0, 0)), t: V(...t).add(V(A.x(T), 0, 0)), fov }) }; SHOTS.unshift(sh); await renderFrame(100, S, {}); SHOTS.shift(); const b = await toPNG(); await fetch(`/save/${name}`, { method: 'POST', body: b }); };
window.dumpAtlas = async () => { const p = fsPass(`varying vec2 vUv;uniform sampler2D a,b;void main(){vec2 u=vec2(vUv.x,vUv.y*.42);vec4 A=texture2D(a,u),B=texture2D(b,u);gl_FragColor=vec4(mix(vec3(.05,.08,.15),vec3(1.,.8,.6)*A.r+vec3(.1,.15,.2)*A.b,A.a),1.);}`, { a: { value: atlas[0] }, b: { value: atlas[1] } }); p.draw(R, null); await fetch('/save/atlas', { method: 'POST', body: await toPNG() }); };
window.dumpSky = async () => { const p = fsPass(`varying vec2 vUv;uniform sampler2D a;void main(){float el=vUv.y*.9;vec3 c=textureLod(a,vec2(vUv.x,sqrt(el/1.5708)),0.).rgb;c=c*1.55;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);gl_FragColor=vec4(pow(c,vec3(.4545)),1.);}`, { a: { value: sky } }); p.draw(R, null); await fetch('/save/sky', { method: 'POST', body: await toPNG() }); };
window.renderFrame = renderFrame; window.ctx = ctx; await renderFrame(0, 1, {}); lap('pret'); window.ready = true;
if (Q.has('play')) { let f = 0; const loop = async () => { await renderFrame(f, 1, { fast: true }); f = (f + 1) % FRAMES; requestAnimationFrame(loop); }; loop(); }
