// The sky of T7 seen from the hatch of the stair: same renderer, same cue, same light as the next segment, turned by the heading of the stair so that both match pixel for pixel in the cross-mix.
import * as THREE from 'three'; import film from '../shots.js'; import { smooth } from '../lib/noise.js'; import { hero, camera } from '../path.js'; import { Sky } from '../atmosphere/sky.js'; import { bakeNoise } from '../atmosphere/noise3d.js'; import { SHOTS } from '../atmosphere/cues.js';
const TC = 23.83, h = t => hero('stair', t).h, w = t => smooth(23.5, TC, t);
/** heading of the sky frame: fixed in the world while the hatch comes into view, then locked to the bearer as in T7 */
export function yaw(t) { if (t >= TC) return h(t); let s = 0; const n = 24, a = Math.max(t, 23.4), d = (TC - a) / n; for (let i = 0; i < n; i++) { const u = a + (i + .5) * d; s += (h(u + 1e-3) - h(u - 1e-3)) / 2e-3 * w(u) * d; } return h(TC) - s; }
export function buildTopSky(ctx, R) {
  const s7 = film.find(s => s.id === 'T7'), cue = SHOTS.T7(), sky = new Sky(ctx, bakeNoise(ctx.renderer)), fake = { camera: { matrixWorld: new THREE.Matrix4(), position: new THREE.Vector3(), fov: 50, aspect: 2.39 }, light: null }, M = new THREE.Matrix4(); const V = () => ({ value: new THREE.Vector3() });
  const U = { t: { value: sky.rt.texture }, ...sky.B, cs: { value: new THREE.Vector2(1, 0) }, air: V() };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: U, vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 p; uniform sampler2D t; uniform vec3 X,Y,Z,air; uniform vec2 tanh,cs; void main(){ vec3 e=normalize(p-cameraPosition),d=vec3(e.x*cs.x+e.z*cs.y,e.y,-e.x*cs.y+e.z*cs.x); vec3 q=vec3(dot(d,X),dot(d,Y),-dot(d,Z)); vec2 s=q.xy/max(q.z,1e-3)/tanh; vec3 c=texture2D(t,clamp(s*.5+.5,.002,.998)).rgb; float a=exp(-.0155/max(d.y,.02)); gl_FragColor=vec4(c*a+air*(1.-a),1.); }' })); mesh.name = 'dome';
  return { mesh, light: t => s7.light(t - s7.f0 / 24), update(time, c) { const y = yaw(time.st), l = s7.light(time.st - s7.f0 / 24); U.cs.value.set(Math.cos(y), Math.sin(y));
      if (time.sub === 0) { fake.light = l; fake.camera.fov = c.camera.fov; fake.camera.aspect = c.camera.aspect; M.makeRotationY(y); fake.camera.matrixWorld.multiplyMatrices(M, c.camera.matrixWorld); fake.camera.position.set(...camera('top', time.st).pos); sky.render(time, fake, cue.at(time.st).sky); c.renderer.setRenderTarget(null); }
      const k = l.sunIntensity * .19 * .12, A = [.17, .24, .60]; U.air.value.set(...A.map((v, i) => v * .32 * l.skyIntensity + l.sunColor[i] * k)); } };
}
