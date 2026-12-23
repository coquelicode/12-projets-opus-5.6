// Traits fins orientés par la vitesse : braises, gouttes, cristaux, bombes, segments d'éclair.
import { THREE, uni, GLSL_FXDEPTH, U } from '../core.js'; import { BB } from './sprites.js';
const N = 1700;
export const FXBLEND = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
export const STREAK = /* glsl */`uniform float uPx; varying vec2 vQ; varying vec4 vC; varying vec2 vZ; varying float vK;
void streak(vec3 a,vec3 b,float w,vec4 col,float cap,float nr){ // cap = demi-largeur max en pixels FX (négatif : trait continu, sans effilement), nr = distance d'estompage // a = queue, b = tête (monde)
  vec3 A=(viewMatrix*vec4(a,1.)).xyz,B=(viewMatrix*vec4(b,1.)).xyz; if(B.z>-.8||A.z>-.8){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec2 d=B.xy/-B.z-A.xy/-A.z; float l=length(d); d=l>1e-5?d/l:vec2(0.,1.); float dist=-B.z,m=uPx*dist*1.3; w=min(w,uPx*dist*abs(cap)); float ww=max(w*1.25,m); float k=min(w*1.6/m,1.); vec2 q=position.xy; vec3 p=mix(A,B,q.y*.5+.5); p.xy+=vec2(d.y,-d.x)*q.x*ww+d*q.y*ww*(cap<0.?.6:1.9); vK=cap<0.?1.:0.; gl_Position=projectionMatrix*vec4(p,1.); vQ=cap<0.?vec2(q.x,.5):q; float hz=exp(-dist*.00011); vC=col*vec4(vec3(hz),1.)*mix(.10,1.,k)*smoothstep(nr*.25+.8,nr+4.,dist); vZ=vec2(-p.z,1.5); }`;
export const STREAK_FS = /* glsl */`${GLSL_FXDEPTH} varying vec2 vQ; varying vec4 vC; varying vec2 vZ; varying float vK; void main(){ float x=1.-abs(vQ.x); float y=vQ.y*.5+.5; float t=smoothstep(0.,.75,y)*smoothstep(1.,.86,y); float wp=sqrt(clamp((1.-y)*3.4,0.,1.))*smoothstep(0.,.72,y); if(vK>.5){ wp=1.; t=1.; } float s=clamp(1.-abs(vQ.x)/max(wp,.04),0.,1.); s*=sqrt(s)*mix(.35+.65*y,1.,vK)*smoothstep(0.,.15,wp); float f=s*softFade(vZ.x,vZ.y); if(f<.004) discard; gl_FragColor=vC*f; }`;
export function quadGeo() { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; }
export const uPx = { value: .001 }; // taille d'un pixel FX à 1 m
export function createSparks(ctx) {
  const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(N * 12), 12).setUsage(THREE.DynamicDrawUsage), g = quadGeo(); for (let i = 0; i < 3; i++) g.setAttribute('i' + i, new THREE.InterleavedBufferAttribute(buf, 4, i * 4));
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: uni({ uPx }), ...FXBLEND, fragmentShader: STREAK_FS, vertexShader: `attribute vec4 i0,i1,i2; ${STREAK} void main(){ streak(i1.xyz,i0.xyz,i0.w,vec4(i2.rgb,i1.w),i2.w,i2.w>1.22?25.:i2.w>0.?5.:0.); }` })); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = 'fx-sparks'; ctx.fxScene.add(mesh);
  // champs : pos vel âge vie taille type graine   | type 0 braise, 1 goutte d'eau, 2 cristal, 3 bombe, 4 lave
  const F = 12, P = new Float32Array(N * F); let n = 0; const W = ctx.state.dragon; const segs = []; const G = [-3, -9.8, -3.5, -12, -14], D = [1.1, .5, 1.6, .02, .15], SH = [.034, .02, .02, .05, .045];
  const spawn = (type, x, y, z, vx, vy, vz, life, size, seed) => { if (n >= (type === 1 ? 1300 : 860)) return; const o = n++ * F; P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = vx; P[o + 4] = vy; P[o + 5] = vz; P[o + 6] = 0; P[o + 7] = life; P[o + 8] = type ? size : size * (.25 + 1.1 * Math.pow(seed, 5)); P[o + 9] = type; P[o + 10] = seed; };
  return {
    spawn, reset() { n = 0; segs.length = 0; }, seg(a, b, w, col, i) { segs.push(a.x, a.y, a.z, b.x, b.y, b.z, w, col[0] * i, col[1] * i, col[2] * i); }, clearSegs() { segs.length = 0; },
    update(dt, t, onBomb) {
      const A = buf.array; let k = 0;
      for (let i = 0; i < n; i++) {
        let o = i * F; P[o + 6] += dt; const ty = P[o + 9]; let dead = P[o + 6] >= P[o + 7]; if (ty === 3 && !dead) dead = onBomb(P, o, dt); if (dead) { n--; if (i !== n) P.copyWithin(o, n * F, n * F + F); i--; continue; }
        const s = P[o + 10], u = P[o + 6] / P[o + 7], dr = Math.max(0, 1 - D[ty] * dt); P[o + 3] *= dr; P[o + 4] = P[o + 4] * dr + G[ty] * dt; P[o + 5] *= dr;
        if (ty === 1 && P[o + 4] < 0 && P[o + 1] < (ctx.world.lake?.y ?? -1e9)) P[o + 6] = P[o + 7]; if (ty === 0) { const a = 26 * dt; P[o + 3] += Math.sin(t * 3.1 + s * 40 + P[o + 1] * .11) * a + 5 * dt; P[o + 4] += (Math.sin(t * 2.3 + s * 71 + P[o] * .09) * .8 + .32) * a; P[o + 5] += Math.cos(t * 2.7 + s * 53 + P[o + 1] * .13) * a; }
        P[o] += P[o + 3] * dt; P[o + 1] += P[o + 4] * dt; P[o + 2] += P[o + 5] * dt;
        const q = k++ * 12, sh = SH[ty], rx = ty === 1 ? W.vel.x * .84 : 0, rz = ty === 1 ? W.vel.z * .84 : 0; /* gouttes : traînée vue depuis le vol */ A[q] = P[o]; A[q + 1] = P[o + 1]; A[q + 2] = P[o + 2]; A[q + 3] = P[o + 8] * (ty === 0 ? 1 - u * .6 : 1); A[q + 4] = P[o] - (P[o + 3] - rx) * sh; A[q + 5] = P[o + 1] - P[o + 4] * sh; A[q + 6] = P[o + 2] - (P[o + 5] - rz) * sh;
        const fl = .55 + .45 * Math.sin(t * (17 + s * 23) + s * 90), f = 1 - u; let r, v, b, al = 0;
        if (ty === 0) { const h = f * f * (.5 + fl) * 9; r = h; v = h * (.10 + .32 * f); b = h * .03 * f; } else if (ty === 1) { const h = 1.15 * Math.min(1, f * 2.2); r = h * .55; v = h * .75; b = h; al = .3 * f; } else if (ty === 2) { const h = (fl > .8 ? 5 : .9) * Math.min(1, f * 2); r = h * .45; v = h * .78; b = h; } else { const h = 7 * (.35 + .65 * f); r = h; v = h * (.10 + .36 * f * f); b = h * .05 * f; al = .5; }
        A[q + 11] = ty > 2 ? 3.2 : ty === 0 ? 1.25 : 1.2; A[q + 7] = al; A[q + 8] = r; A[q + 9] = v; A[q + 10] = b;
      }
      for (let i = 0; i < segs.length && k < N; i += 10) { const q = k++ * 12; for (let j = 0; j < 3; j++) { A[q + 4 + j] = segs[i + j]; A[q + j] = segs[i + 3 + j]; A[q + 8 + j] = segs[i + 7 + j]; } A[q + 3] = segs[i + 6]; A[q + 7] = 0; A[q + 11] = -segs[i + 6] * 5; }
      g.instanceCount = k; mesh.visible = k > 0; buf.clearUpdateRanges(); buf.addUpdateRange(0, k * 12); buf.needsUpdate = true;
    }, get n() { return n; },
  };
}
