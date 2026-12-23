import { THREE, U, uni, GLSL_SKY, clamp } from './core.js';
const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
export function createPipeline(ctx) {
  const { renderer, scene, fxScene, camera } = ctx;
  const HF = THREE.HalfFloatType, rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
  const main = rt({ depthBuffer: true, samples: ctx.opts.msaa }); main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const fx = rt(), air = rt(), ldr = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), comp = rt();
  const NB = 6, dn = [], up = []; for (let i = 0; i < NB; i++) { dn.push(rt()); up.push(rt()); }
  const cam0 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), qs = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; qs.add(quad);
  const mat = (fs, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, ...o });
  const skip = new Set(); const pass = (m, target) => { if (skip.has(m)) return; quad.material = m; renderer.setRenderTarget(target); renderer.render(qs, cam0); };
  U.tDepth.value = main.depthTexture;
  // --- ombre du dragon ---
  const SH = 1024, sh = new THREE.WebGLRenderTarget(SH, SH, { depthBuffer: true }); sh.depthTexture = new THREE.DepthTexture(SH, SH, THREE.UnsignedIntType); sh.depthTexture.minFilter = sh.depthTexture.magFilter = THREE.NearestFilter;
  U.uShadowMap.value = sh.depthTexture; const shCam = new THREE.OrthographicCamera(-30, 30, 30, -30, 1, 900); shCam.layers.set(1); const depthMat = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  function shadowPass() {
    const sun = U.uSunCol.value.length() > U.uMoonCol.value.length() * .6, d = U.uShadowDir.value.copy(sun ? U.uSunDir.value : U.uMoonDir.value); if (d.y < .25) { d.y = .25; d.normalize(); }
    const p = ctx.state.dragon.pos; shCam.position.copy(p).addScaledVector(d, 80); shCam.lookAt(p); shCam.updateMatrixWorld(); U.uShadowMat.value.multiplyMatrices(shCam.projectionMatrix, shCam.matrixWorldInverse);
    const sw = []; scene.traverse(o => { if (o.isMesh && (o.layers.mask & 2)) { sw.push([o, o.material]); o.material = o.userData.shadowMaterial || depthMat; } });
    U.uShadowMap.value = null; renderer.setRenderTarget(sh); renderer.clear(); renderer.render(scene, shCam); U.uShadowMap.value = sh.depthTexture; for (const [o, m] of sw) o.material = m;
  }
  // --- atmosphère : brume marchée, demi-résolution, éclairée par lune, laves et souffle ---
  const cu = { uInv: { value: new THREE.Matrix4() }, uCP: { value: new THREE.Vector3() }, uFrame: { value: 0 } };
  const RECON = `uniform mat4 uInv; uniform vec3 uCP; uniform float uNear,uFar,uTime,uFrame; uniform sampler2D tDepth;
    float vz(float d){return uNear*uFar/(uFar-d*(uFar-uNear));}
    vec3 wpos(vec2 uv,float d){ vec4 p=uInv*vec4(uv*2.-1.,d*2.-1.,1.); return p.xyz/p.w; }`;
  const mAir = mat(`varying vec2 vUv; ${GLSL_SKY} ${RECON}
    uniform sampler2D tHeight,tNoise; uniform float uMapHalf; uniform vec3 uMoonDir,uMoonCol,uSunCol; uniform vec4 uFirePos[8]; uniform vec3 uFireCol[8];
    float dens(vec3 p){ float g=textureLod(tHeight,p.xz/(2.*uMapHalf)+.5,0.).r; float base=smoothstep(150.,20.,g); float h=p.y-g;
      float n=textureLod(tNoise,p.xz*.00042+uTime*.0011,0.).r*.65+textureLod(tNoise,p.xz*.0017-uTime*.0021,1.).a*.35;
      float top=20.+75.*n*base; return base*smoothstep(top,top*.15,h)*smoothstep(.34,.72,n)*.0105; }
    void main(){ float d=texture2D(tDepth,vUv).r; vec3 wp=wpos(vUv,d); vec3 r=wp-uCP; float L=length(r); vec3 dir=r/L; L=min(L,3600.);
      float t0=0.; if(uCP.y>330.){ if(dir.y>=0.){ gl_FragColor=vec4(0.,0.,0.,1.); return; } t0=(330.-uCP.y)/dir.y; } if(dir.y>0.) L=min(L,max((330.-uCP.y)/dir.y,0.)); if(t0>=L){ gl_FragColor=vec4(0.,0.,0.,1.); return; }
      float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+uFrame*5.588,vec2(.06711056,.00583715))));
      const int N=14; float T=1.; vec3 S=vec3(0.); float mp=pow(max(dot(dir,uMoonDir),0.),6.)*1.6+.35, sp=pow(max(dot(dir,uSunDir),0.),8.)*2.2+.3; vec3 amb=(uSkyHor*1.1+uSkyZen)*.75; float pt=t0;
      for(int i=0;i<N;i++){ float f=(float(i)+j)/float(N); float t=t0+(L-t0)*f*f; float ds=(L-t0)*(2.*f)/float(N); vec3 p=uCP+dir*t; float de=dens(p); vec3 li=amb+uMoonCol*mp*.32+uSunCol*sp*.25;
        float hz=.000010; vec3 fl=vec3(0.); for(int k=0;k<6;k++){ vec3 q=uFirePos[k].xyz-p; float R=uFirePos[k].w; float x=dot(q,q)/(R*R); if(x<1.) fl+=uFireCol[k]*(1.-x)*(1.-x)/(1.+x*40.); }
        li+=fl*.30; float a=1.-exp(-(de+hz)*ds); S+=T*a*li+T*fl*.0000045*ds; T*=1.-a; }
      gl_FragColor=vec4(S,T); }`, uni(cu));
  const mComp = mat(`varying vec2 vUv; ${GLSL_SKY} ${RECON} uniform sampler2D tMain,tFx,tAir,tNoise; uniform vec2 uHalf; uniform float uHeat;
    vec4 bil(sampler2D t,vec2 uv,float z){ vec2 e=uHalf; vec4 s=vec4(0.); float w=0.; for(int i=0;i<4;i++){ vec2 o=vec2(i==0||i==3?-.5:.5,i<2?-.5:.5)*e; float zz=vz(texture2D(tDepth,uv+o).r); float k=1./(1.+abs(zz-z)/z*60.); s+=texture2D(t,uv+o)*k; w+=k; } return s/w; }
    vec4 flou(vec2 uv,float z){ vec4 s=vec4(0.); float w=0.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 o=vec2(float(i),float(j))*1.5*uHalf; float zz=vz(texture2D(tDepth,uv+o).r); float k=(i==0?1.:.7)*(j==0?1.:.7)/(1.+abs(zz-z)/z*30.); s+=texture2D(tAir,uv+o)*k; w+=k; } return s/w; }
    void main(){ vec2 uv=vUv; float f0=texture2D(tFx,uv-vec2(0.,uHalf.y*8.)).a; vec2 n=texture2D(tNoise,uv*vec2(5.,3.)-vec2(0.,uTime*1.1)).ra-.5; uv+=n*f0*.0055*uHeat;
      float d=texture2D(tDepth,uv).r; vec3 c=texture2D(tMain,uv).rgb; vec3 wp=wpos(uv,d); vec3 r=wp-uCP; float L=length(r); vec3 dir=r/L; float z=vz(d);
      if(d<.999999){ float y=max(mix(uCP.y,wp.y,.5),0.); float k=.00016*mix(1.6,.5,clamp(y/700.,0.,1.)); float T=exp(-L*k); vec3 ex=pow(vec3(T),vec3(.85,1.,1.22)); c=c*ex+skyColor(normalize(vec3(dir.x,max(dir.y,.015),dir.z)))*(1.-ex)*.92; }
      vec4 a=flou(uv,z); c=c*a.a+a.rgb; vec4 f=bil(tFx,uv,z); c=c*(1.-clamp(f.a,0.,1.))+f.rgb; gl_FragColor=vec4(min(c,vec3(60.)),1.); }`,
    uni({ ...cu, tMain: { value: main.texture }, tFx: { value: fx.texture }, tAir: { value: air.texture }, uHalf: { value: new THREE.Vector2() }, uHeat: { value: 1 } }));
  const mDn = mat(`varying vec2 vUv; uniform sampler2D t; uniform vec2 e; uniform float first;
    vec3 s(vec2 o){ vec3 c=texture2D(t,vUv+o*e).rgb; if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.7,2.2,l); c/=1.+max(c.r,max(c.g,c.b))*.06; } return c; }
    void main(){ vec3 c=s(vec2(0.))*.125+(s(vec2(-2.,-2.))+s(vec2(2.,-2.))+s(vec2(-2.,2.))+s(vec2(2.,2.)))*.03125+(s(vec2(0.,-2.))+s(vec2(0.,2.))+s(vec2(-2.,0.))+s(vec2(2.,0.)))*.0625+(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.125; gl_FragColor=vec4(c,1.); }`, { t: { value: null }, e: { value: new THREE.Vector2() }, first: { value: 0 } });
  const mUp = mat(`varying vec2 vUv; uniform sampler2D t,b; uniform vec2 e; void main(){ vec3 c=texture2D(t,vUv).rgb*4.; c+=(texture2D(t,vUv+vec2(e.x,0.)).rgb+texture2D(t,vUv-vec2(e.x,0.)).rgb+texture2D(t,vUv+vec2(0.,e.y)).rgb+texture2D(t,vUv-vec2(0.,e.y)).rgb)*2.;
    c+=texture2D(t,vUv+e).rgb+texture2D(t,vUv-e).rgb+texture2D(t,vUv+vec2(e.x,-e.y)).rgb+texture2D(t,vUv+vec2(-e.x,e.y)).rgb; gl_FragColor=vec4(texture2D(b,vUv).rgb+c/16.*.82,1.); }`, { t: { value: null }, b: { value: null }, e: { value: new THREE.Vector2() } });
  const post = { exposure: { value: 1.25 }, uBloom: { value: .085 }, uVig: { value: .32 }, uFade: { value: 0 }, uSat: { value: 1.06 }, uBlur: { value: 0 }, uFrost: { value: 0 } }; // réglables par game (fondu, flou de vitesse, givre)
  const mGrade = mat(`varying vec2 vUv; uniform sampler2D t,b,tNoise; uniform float exposure,uBloom,uVig,uFade,uSat,uBlur,uFrost,uTime,uFrame;
    vec3 tone(vec3 x){ x*=.72; const mat3 mi=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),mo=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=mi*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081); return clamp(mo*x,0.,1.); }
    void main(){ vec2 q=vUv-.5; float r2=dot(q,q); vec3 c; if(uBlur>.01){ c=vec3(0.); float j=texture2D(tNoise,gl_FragCoord.xy/256.+vec2(uFrame*.379,uFrame*.617)).b; for(int i=0;i<10;i++) c+=texture2D(t,.5+q*(1.-uBlur*.03*smoothstep(.06,.5,r2)*2.2*(float(i)+j)/10.)).rgb; c/=10.; } else c=texture2D(t,vUv).rgb;
      c+=texture2D(b,vUv).rgb*uBloom; c*=exposure; c*=1.-uVig*smoothstep(.12,.62,r2*1.35); c=tone(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,uSat); c=mix(c,c*c*(3.-2.*c),.18);
      float fr=uFrost*smoothstep(.12,.5,r2+texture2D(tNoise,vUv*vec2(3.2,1.8)).g*.22-.05); c=mix(c,vec3(.62,.82,.95),fr*.7);
      c=pow(c,vec3(1./2.2)); c+=(texture2D(tNoise,gl_FragCoord.xy/256.+vec2(uFrame*.379,uFrame*.617)).b-.5)*.022; gl_FragColor=vec4(c*(1.-uFade),1.); }`, uni({ ...cu, ...post, t: { value: comp.texture }, b: { value: up[0].texture } }));
  const mAA = mat(`varying vec2 vUv; uniform sampler2D t; uniform vec2 e; float lu(vec3 c){return dot(c,vec3(.299,.587,.114));} // FXAA + netteté adaptative
    void main(){ vec3 m=texture2D(t,vUv).rgb,nw=texture2D(t,vUv+vec2(-1.,-1.)*e).rgb,ne=texture2D(t,vUv+vec2(1.,-1.)*e).rgb,sw=texture2D(t,vUv+vec2(-1.,1.)*e).rgb,se=texture2D(t,vUv+e).rgb;
      float M=lu(m),a=lu(nw),b=lu(ne),c=lu(sw),d=lu(se); float mn=min(M,min(min(a,b),min(c,d))),mx=max(M,max(max(a,b),max(c,d))); vec2 dir=vec2(-((a+b)-(c+d)),(a+c)-(b+d)); float rd=max((a+b+c+d)*.03125,.0078); dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+rd),-6.,6.)*e;
      vec3 A=.5*(texture2D(t,vUv+dir*(1./3.-.5)).rgb+texture2D(t,vUv+dir*(2./3.-.5)).rgb),B=A*.5+.25*(texture2D(t,vUv-dir*.5).rgb+texture2D(t,vUv+dir*.5).rgb); float l=lu(B); vec3 o=(l<mn||l>mx)?A:B;
      vec3 n=texture2D(t,vUv+vec2(0.,e.y)).rgb+texture2D(t,vUv-vec2(0.,e.y)).rgb+texture2D(t,vUv+vec2(e.x,0.)).rgb+texture2D(t,vUv-vec2(e.x,0.)).rgb; float con=clamp((mx-mn)*3.,0.,1.); o+=(m-n*.25)*.55*(1.-con*.7); gl_FragColor=vec4(clamp(o,0.,1.),1.); }`, { t: { value: ldr.texture }, e: { value: new THREE.Vector2() } });
  let W = 0, H = 0;
  function setSize(w, h) { w = Math.max(320, w & ~1); h = Math.max(180, h & ~1); if (w === W && h === H) return; W = w; H = h; main.setSize(w, h); comp.setSize(w, h); ldr.setSize(w, h); const a = w >> 1, b = h >> 1; fx.setSize(a, b); air.setSize(a, b); mComp.uniforms.uHalf.value.set(1 / a, 1 / b); mAA.uniforms.e.value.set(1 / w, 1 / h); for (let i = 0; i < NB; i++) { const s = 2 << i; dn[i].setSize(Math.max(2, w / s | 0), Math.max(2, h / s | 0)); up[i].setSize(dn[i].width, dn[i].height); } }
  let frame = 0;
  function render() {
    frame++; cu.uFrame.value = frame % 64; camera.updateMatrixWorld(); U.uNear.value = camera.near; U.uFar.value = camera.far; U.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
    cu.uCP.value.copy(U.uCamPos.value); cu.uInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    renderer.autoClear = false; renderer.setClearColor(0, 0);
    shadowPass();
    U.uRes.value.set(W, H); renderer.setRenderTarget(main); renderer.clear(); U.tDepth.value = null; renderer.render(scene, camera); U.tDepth.value = main.depthTexture;
    U.uRes.value.set(fx.width, fx.height); renderer.setRenderTarget(fx); renderer.clear(); renderer.render(fxScene, camera);
    pass(mAir, air); pass(mComp, comp);
    for (let i = 0; i < NB; i++) { const s = i ? dn[i - 1] : comp; mDn.uniforms.t.value = s.texture; mDn.uniforms.e.value.set(1 / s.width, 1 / s.height); mDn.uniforms.first.value = i ? 0 : 1; pass(mDn, dn[i]); }
    for (let i = NB - 2; i >= 0; i--) { const s = i === NB - 2 ? dn[NB - 1] : up[i + 1]; mUp.uniforms.t.value = s.texture; mUp.uniforms.b.value = dn[i].texture; mUp.uniforms.e.value.set(1 / s.width, 1 / s.height); pass(mUp, up[i]); }
    pass(mGrade, ldr); pass(mAA, null);
  }
  return { render, setSize, post, skip, mats: { mAir, mComp, mDn, mUp, mGrade, mAA }, get size() { return [W, H]; }, targets: { main, fx, air, comp } };
}
