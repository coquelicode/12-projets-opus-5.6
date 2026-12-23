// Accumulation renderer: every frame = N sub-frames, each with its own shutter time, sub-pixel jitter, lens sample,
// sun-disc sample (soft shadows) and sky-hemisphere sample (real sky occlusion). Then bloom + grade + titles.
import * as THREE from 'three';
import { L } from './layout.js';

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const FSQ = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

class Pass {
  constructor(fragmentShader, uniforms, extra = {}) {
    this.mat = new THREE.ShaderMaterial({ vertexShader: FSQ, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
    this.scene = new THREE.Scene(); const m = new THREE.Mesh(Pass.geo, this.mat); m.frustumCulled = false; this.scene.add(m);
    this.u = this.mat.uniforms;
  }
  render(r, target, clear = false) { r.setRenderTarget(target); if (clear) r.clear(); r.render(this.scene, Pass.cam); }
}
Pass.geo = new THREE.BufferGeometry();
Pass.geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
Pass.geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
Pass.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
export { Pass, FSQ };

export const DEFAULT_LIGHT = {
  sunDir: [0.4, 0.5, 0.6],        // vector pointing TOWARD the sun
  sunColor: [1.0, 0.82, 0.6], sunIntensity: 5, sunSize: 0.012, // sunSize = angular radius (rad)
  skyTop: [0.30, 0.42, 0.62], skyHorizon: [0.75, 0.68, 0.6], skyIntensity: 1,
  ground: [0.16, 0.13, 0.10],     // bounce
  shadow: { center: [0, 5, 20], size: 90, depth: 260 }, // ortho box (full width = size) of the sun shadow map
};
export const DEFAULT_GRADE = { exposure: 1, contrast: 1.06, saturation: 1, lift: [0, 0, 0], gamma: [1, 1, 1], gain: [1, 1, 1], bloom: 0.12, streak: 0.0, vignette: 0.32, grain: 0.035, ca: 0.0007, fade: 0 };

export class Engine {
  constructor(canvas, W, H, N) {
    this.W = W; this.H = H; this.N = N;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.setSize(W, H, false); r.autoClear = false; r.toneMapping = THREE.NoToneMapping;
    r.outputColorSpace = THREE.LinearSRGBColorSpace; // the grade pass does the sRGB encode itself
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false;
    const gl = r.getContext(); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend'); gl.getExtension('OES_texture_float_linear');
    const rt = (w, h, type = THREE.HalfFloatType, depth = false) => {
      const t = new THREE.WebGLRenderTarget(w, h, { type, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: depth, generateMipmaps: false });
      if (depth) { t.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType); t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.NearestFilter; }
      return t;
    };
    this.rtScene = rt(W, H, THREE.HalfFloatType, true); this.rtComp = rt(W, H); this.rtAccum = rt(W, H, THREE.FloatType);
    this.bloom = []; for (let i = 0; i < 7; i++) this.bloom.push(rt(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1))));
    this.bloomUp = this.bloom.map(b => rt(b.width, b.height));
    this.rtStreak = [rt(W >> 2, H >> 2), rt(W >> 2, H >> 2)];
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(35, W / H, 0.08, 2500);
    this.sun = new THREE.DirectionalLight(0xffffff, 1); this.sun.castShadow = true; this.sun.shadow.mapSize.set(3072, 3072);
    this.sky = new THREE.DirectionalLight(0xffffff, 1); this.sky.castShadow = true; this.sky.shadow.mapSize.set(1536, 1536);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
    for (const l of [this.sun, this.sky]) { l.shadow.bias = -0.0006; l.shadow.normalBias = 0.05; this.scene.add(l, l.target); }
    this.scene.add(this.hemi);
    const S = s => ({ value: s });
    this.pAdd = new Pass(`uniform sampler2D t; uniform float w; varying vec2 vUv; void main(){ vec3 c=texture2D(t,vUv).rgb; c=(c.r>=0.&&c.g>=0.&&c.b>=0.)?min(c,vec3(60.)):vec3(0.); gl_FragColor=vec4(c*w,w);} `,
      { t: S(null), w: S(1) }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true });
    this.pCopy = new Pass(`uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor=vec4(texture2D(t,vUv).rgb,1.);} `, { t: S(null) });
    this.pDown = new Pass(`uniform sampler2D t; uniform vec2 px; uniform float first; varying vec2 vUv;
      vec3 s(vec2 o){ vec3 c=texture2D(t,vUv+o*px).rgb; if(first>.5){ c=c/(1.+max(c.r,max(c.g,c.b))*.05);} return c; }
      void main(){ vec3 a=s(vec2(0))*.125; a+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125; a+=(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125; a+=(s(vec2(0,-2))+s(vec2(0,2))+s(vec2(-2,0))+s(vec2(2,0)))*.0625; gl_FragColor=vec4(a,1.);} `, { t: S(null), px: S(new THREE.Vector2()), first: S(0) });
    this.pUp = new Pass(`uniform sampler2D t,base; uniform vec2 px; uniform float k; varying vec2 vUv;
      void main(){ vec3 a=vec3(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ float w=(x==0?2.:1.)*(y==0?2.:1.)/16.; a+=w*texture2D(t,vUv+vec2(x,y)*px).rgb; } gl_FragColor=vec4(mix(texture2D(base,vUv).rgb,a,k),1.);} `, { t: S(null), base: S(null), px: S(new THREE.Vector2()), k: S(0.62) });
    this.pStreak = new Pass(`uniform sampler2D t; uniform float px,first; varying vec2 vUv;
      void main(){ vec3 a=vec3(0.); float W=0.; for(int i=-12;i<=12;i++){ float w=exp(-abs(float(i))*.16); vec3 c=texture2D(t,vUv+vec2(float(i)*px,0.)).rgb; if(first>.5){ float m=max(c.r,max(c.g,c.b)); c=mix(vec3(m),c,.5)*max(m-3.5,0.)/max(m,.001); } a+=w*c; W+=w;} gl_FragColor=vec4(a/W,1.);} `, { t: S(null), px: S(0), first: S(0) });
    this.titleCanvas = document.createElement('canvas'); this.titleCanvas.width = W; this.titleCanvas.height = H;
    this.titleTex = new THREE.CanvasTexture(this.titleCanvas); this.titleTex.colorSpace = THREE.NoColorSpace; this.titleTex.generateMipmaps = false; this.titleTex.minFilter = THREE.LinearFilter; this.titleTex.premultiplyAlpha = true;
    this.pGrade = new Pass(/* glsl */`
      uniform sampler2D t,b,st,title; uniform vec2 res; uniform float exposure,contrast,saturation,bloom,streak,vignette,grain,ca,fade,frame; uniform vec3 lift,gamma,gain; varying vec2 vUv;
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float gn(vec2 p){ return h(p)+h(p+17.3)-1.; }
      // AgX (Troy Sobotka), minimal fit
      vec3 agx(vec3 v){ const mat3 m=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
        v=m*v; v=clamp(log2(max(v,1e-10)),-12.47393,4.026069); v=(v+12.47393)/16.5;
        vec3 x2=v*v,x4=x2*x2; return 15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232; }
      vec3 agxEotf(vec3 v){ const mat3 m=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116); return m*v; }
      void main(){
        vec2 d=vUv-.5; vec2 o=d*dot(d,d)*ca*8.;
        vec3 c=vec3(texture2D(t,vUv+o).r,texture2D(t,vUv).g,texture2D(t,vUv-o).b);
        vec3 bl=texture2D(b,vUv).rgb; c=mix(c,bl,bloom); c+=texture2D(st,vUv).rgb*vec3(.55,.75,1.)*streak;
        float asp=res.x/res.y; float v=length(d*vec2(asp/2.,1.)*1.15); c*=mix(1.,smoothstep(1.05,.25,v),vignette);
        c*=exposure;
        c=agx(c);
        // look, in display-ish log space
        c=pow(max(c*gain+lift*(1.-c),0.),1./gamma);
        // filmic contrast: power curve under the pivot (no per-channel clipping -> no red shadows), linear shoulder above
        vec3 lo=.45*pow(max(c,0.)/.45,vec3(contrast)), hi=(c-.45)*contrast+.45; c=mix(lo,hi,step(.45,c));
        float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,saturation*mix(.45,1.,smoothstep(.0,.30,l)));
        c=clamp(agxEotf(c),0.,1.);
        l=dot(c,vec3(.2126,.7152,.0722));
        vec2 gp=floor(vUv*res); float g=mix(gn(gp+frame*vec2(37.,71.)),gn(floor(gp*.5)+frame*vec2(13.,97.)),.4); c+=g*grain*(.35+.65*(1.-abs(2.*l-1.)));
        c*=1.-fade;
        vec4 T=texture2D(title,vUv); c=c*(1.-T.a)+T.rgb;
        gl_FragColor=vec4(clamp(c,0.,1.),1.);
      }`, { t: S(null), b: S(null), st: S(null), title: S(this.titleTex), res: S(new THREE.Vector2(W, H)), frame: S(0), exposure: S(1), contrast: S(1), saturation: S(1), bloom: S(0), streak: S(0), vignette: S(0), grain: S(0), ca: S(0), fade: S(0), lift: S(new THREE.Vector3()), gamma: S(new THREE.Vector3(1, 1, 1)), gain: S(new THREE.Vector3(1, 1, 1)) });
    this.ctx = { THREE, L, renderer: r, scene: this.scene, camera: this.camera, sun: this.sun, sky: this.sky, W, H, N, light: null, lens: { w: W, h: H } };
  }

  applyLight(light, i, N) {
    const l = this.ctx.light = { ...DEFAULT_LIGHT, ...light, shadow: { ...DEFAULT_LIGHT.shadow, ...(light.shadow || {}) } };
    const c = new THREE.Vector3(...l.shadow.center), d = l.shadow.depth, s = l.shadow.size / 2;
    const fit = (L_, dir, res) => {
      L_.target.position.copy(c); L_.position.copy(c).addScaledVector(dir, d * 0.5); L_.target.updateMatrixWorld(); L_.updateMatrixWorld();
      const k = L_.shadow.camera; k.left = -s; k.right = s; k.top = s; k.bottom = -s; k.near = 0.5; k.far = d; k.updateProjectionMatrix();
      L_.shadow.normalBias = Math.min(0.12, (l.shadow.size / res) * 1.4); L_.shadow.bias = -0.0004;
    };
    const sd = new THREE.Vector3(...l.sunDir).normalize();
    const up = Math.abs(sd.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const tx = new THREE.Vector3().crossVectors(up, sd).normalize(), ty = new THREE.Vector3().crossVectors(sd, tx);
    const a1 = halton(i + 1, 5) * Math.PI * 2, r1 = Math.sqrt(halton(i + 1, 7)) * l.sunSize;
    const sj = sd.clone().addScaledVector(tx, Math.cos(a1) * r1).addScaledVector(ty, Math.sin(a1) * r1).normalize();
    fit(this.sun, sj, 3072); this.sun.color.setRGB(...l.sunColor); this.sun.intensity = l.sunIntensity;
    // sky: stratified direction over the upper hemisphere (uniform in solid angle, y in (0.06,1))
    const y = 0.06 + 0.94 * ((i + 0.5) / N), ph = i * 2.399963 + 0.7, h = Math.sqrt(1 - y * y);
    fit(this.sky, new THREE.Vector3(Math.cos(ph) * h, y, Math.sin(ph) * h), 1536);
    const m = Math.pow(1 - y, 2.0), mix = (a, b) => a + (b - a) * m;
    this.sky.color.setRGB(mix(l.skyTop[0], l.skyHorizon[0]), mix(l.skyTop[1], l.skyHorizon[1]), mix(l.skyTop[2], l.skyHorizon[2]));
    this.sky.intensity = 2 * Math.PI * 0.94 * l.skyIntensity * 0.8;
    // low ambient fill: a bit of sky + ground bounce
    this.hemi.color.setRGB(...l.skyHorizon); this.hemi.groundColor.setRGB(...l.ground); this.hemi.intensity = 0.55 * l.skyIntensity;
  }

  // Several overlapping segments of the same continuous camera move may cover a frame: they are mixed in linear light.
  // parts = [{shot, modules(fn returning active modules after enter), w}]
  async renderFrame(parts, frame) {
    const r = this.renderer; r.setRenderTarget(this.rtAccum); r.setClearColor(0, 0); r.clear(); r.info.reset();
    for (const p of parts) { const modules = await p.enter(); this.accumulate(p.shot, modules, frame, p.w); }
    this.post(parts[parts.length - 1].shot, frame);
  }

  accumulate(shot, modules, frame, weight) {
    const { renderer: r, scene, camera } = this, N = Math.round(this.N * (shot.q || 1)); const gl = r.getContext(); const fps = L.FPS;
    const shutter = (shot.shutter ?? 0.5) / fps; const dur = (shot.f1 - shot.f0) / fps;
    for (let i = 0; i < N; i++) {
      // time order decorrelated from lens/pixel jitter through halton bases
      const lt = (frame - shot.f0) / fps + shutter * ((i + 0.5) / N);
      const time = { t: shot.f0 / fps + lt, lt, u: lt / dur, dur, st: shot.simTime ? shot.simTime(lt) : lt, frame, sub: i, N, shot };
      const cam = shot.camera(lt, time);
      camera.near = cam.near ?? 0.08; camera.far = cam.far ?? 2500; camera.fov = cam.fov ?? 35; camera.aspect = this.W / this.H;
      camera.setViewOffset(this.W, this.H, halton(i + 1, 2) * 1.2 - 0.6, halton(i + 1, 3) * 1.2 - 0.6, this.W, this.H);
      const p = new THREE.Vector3(...cam.pos), tg = new THREE.Vector3(...cam.target);
      camera.up.set(0, 1, 0); camera.position.copy(p); camera.lookAt(tg); if (cam.roll) camera.rotateZ(cam.roll);
      camera.updateMatrixWorld(true);
      if (cam.aperture) { // thin lens (aperture radius in metres), focus distance along view axis
        const foc = cam.focus ?? p.distanceTo(tg), a = halton(i + 1, 11) * 6.28318, q = Math.sqrt((i + 0.5) / N) * cam.aperture;
        const ox = Math.cos(a) * q, oy = Math.sin(a) * q;
        camera.updateProjectionMatrix();
        camera.position.add(new THREE.Vector3(ox, oy, 0).applyQuaternion(camera.quaternion)); camera.updateMatrixWorld(true);
        camera.projectionMatrix.elements[8] -= camera.projectionMatrix.elements[0] * ox / foc;
        camera.projectionMatrix.elements[9] -= camera.projectionMatrix.elements[5] * oy / foc;
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      } else camera.updateProjectionMatrix();
      const light = typeof shot.light === 'function' ? shot.light(lt, time) : shot.light; this.applyLight(light, i, N);
      shot.update?.(time, this.ctx);
      for (const m of modules) m.update?.(time, this.ctx);
      const atm = modules.find(m => m.composite);
      atm?.prepare?.(time, this.ctx); // may render to its own targets (needs last sub-frame's nothing; must be stateless)
      r.setRenderTarget(this.rtScene); r.setClearColor(0x000000, 1); r.clear(); r.render(scene, camera);
      let src = this.rtScene;
      if (atm && !shot.noAtmosphere) { atm.composite(time, this.ctx, this.rtScene, this.rtComp); src = this.rtComp; }
      this.pAdd.u.t.value = src.texture; this.pAdd.u.w.value = weight / N; this.pAdd.render(r, this.rtAccum);
      gl.flush(); if (i % 2) { const px = new Float32Array(4); r.readRenderTargetPixels(this.rtAccum, 0, 0, 1, 1, px); }
    }
  }

  post(shot, frame) {
    const { renderer: r } = this; let src = this.rtAccum;
    this.bloom.forEach((b, i) => { const u = this.pDown.u; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.first.value = i ? 0 : 1; this.pDown.render(r, b); src = b; });
    let up = this.bloom[6];
    for (let i = 5; i >= 0; i--) { const u = this.pUp.u; u.t.value = up.texture; u.base.value = this.bloom[i].texture; u.px.value.set(1 / up.width, 1 / up.height); this.pUp.render(r, this.bloomUp[i]); up = this.bloomUp[i]; }
    const lt = (frame - shot.f0) / L.FPS; const g = { ...DEFAULT_GRADE, ...(typeof shot.grade === 'function' ? shot.grade(lt, frame / L.FPS) : shot.grade) };
    if (g.streak > 0) { let s = this.bloom[1]; for (let k = 0; k < 3; k++) { const o = this.rtStreak[k % 2]; this.pStreak.u.t.value = s.texture; this.pStreak.u.first.value = k ? 0 : 1; this.pStreak.u.px.value = Math.pow(4.5, k) / o.width; this.pStreak.render(r, o); s = o; } this.pGrade.u.st.value = s.texture; }
    const c2 = this.titleCanvas.getContext('2d'); c2.clearRect(0, 0, this.W, this.H); shot.title?.(c2, lt, this.W, this.H, frame / L.FPS); this.titleTex.needsUpdate = true;
    const u = this.pGrade.u; u.t.value = this.rtAccum.texture; u.b.value = up.texture; u.frame.value = frame % 997;
    for (const k of ['exposure', 'contrast', 'saturation', 'bloom', 'streak', 'vignette', 'grain', 'ca', 'fade']) u[k].value = g[k];
    for (const k of ['lift', 'gamma', 'gain']) u[k].value.set(...g[k]);
    this.pGrade.mat.fragmentShader = this.pGrade.mat.fragmentShader; r.setRenderTarget(null); r.render(this.pGrade.scene, Pass.cam);
    // manual sRGB: AgX output is already display-encoded
  }
}
