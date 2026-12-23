// Image : rendu HDR, bloom multi-échelle, soleil (halo, rayons, reflets), ondes, flou radial, étalonnage, FXAA, grain.
import * as THREE from 'three';
import { U } from './shared.js';

const VS = 'out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const OUT = 'precision highp float; in vec2 vUv; layout(location=0) out highp vec4 o;\n';
const MAXS = 5;

export function createPost(renderer) {
  const HF = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
  const cam = new THREE.Camera(), qs = new THREE.Scene(), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const tri = new THREE.Mesh(geo); tri.frustumCulled = false; qs.add(tri);
  const mk = (frag, uniforms, extra = {}) => { const u = {}; for (const k in uniforms) u[k] = { value: uniforms[k] }; return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: OUT + frag, uniforms: u, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false, ...extra }); };
  const V2 = () => new THREE.Vector2();
  const targets = { scene: null, msaa: null, bloom: [], sun: null, sunA: null, ldr: null };
  let W = 0, H = 0, IW = 0, IH = 0, scale = 1;

  // ---- bloom : 13 points à la descente (Karis au 1er niveau), tente 9 points à la montée
  const mFirst = mk(/* glsl */`uniform sampler2D tS; uniform vec2 px; uniform float uTh;
    vec3 f(vec2 d){ vec3 c=min(texture(tS,vUv+d*px).rgb,vec3(60.)); return c; }
    float kw(vec3 c){ return 1./(1.+max(c.r,max(c.g,c.b))); }
    void main(){ vec3 a=f(vec2(-1.,-1.)),b=f(vec2(1.,-1.)),c=f(vec2(-1.,1.)),d=f(vec2(1.,1.)),e=f(vec2(0.)); 
      float wa=kw(a),wb=kw(b),wc=kw(c),wd=kw(d),we=kw(e)*1.5; vec3 s=(a*wa+b*wb+c*wc+d*wd+e*we)/(wa+wb+wc+wd+we);
      float m=max(s.r,max(s.g,s.b)); float k=clamp(m-uTh*.55,0.,uTh*.9); k=k*k/(uTh*1.8); s*=max(k,m-uTh)/max(m,1e-4); o=vec4(max(s,0.),1.); }`, { tS: null, px: V2(), uTh: 1 });
  const mDown = mk(/* glsl */`uniform sampler2D tS; uniform vec2 px; 
    void main(){ vec3 s=texture(tS,vUv).rgb*.125; 
      s+=(texture(tS,vUv+px*vec2(-1.,-1.)).rgb+texture(tS,vUv+px*vec2(1.,-1.)).rgb+texture(tS,vUv+px*vec2(-1.,1.)).rgb+texture(tS,vUv+px*vec2(1.,1.)).rgb)*.125;
      s+=(texture(tS,vUv+px*vec2(-2.,0.)).rgb+texture(tS,vUv+px*vec2(2.,0.)).rgb+texture(tS,vUv+px*vec2(0.,-2.)).rgb+texture(tS,vUv+px*vec2(0.,2.)).rgb)*.0625;
      s+=(texture(tS,vUv+px*vec2(-2.,-2.)).rgb+texture(tS,vUv+px*vec2(2.,-2.)).rgb+texture(tS,vUv+px*vec2(-2.,2.)).rgb+texture(tS,vUv+px*vec2(2.,2.)).rgb)*.03125; o=vec4(s,1.); }`, { tS: null, px: V2() });
  const mUp = mk(/* glsl */`uniform sampler2D tS; uniform vec2 px; uniform float uG;
    void main(){ vec3 s=texture(tS,vUv).rgb*4.; s+=(texture(tS,vUv+px*vec2(-1.,0.)).rgb+texture(tS,vUv+px*vec2(1.,0.)).rgb+texture(tS,vUv+px*vec2(0.,-1.)).rgb+texture(tS,vUv+px*vec2(0.,1.)).rgb)*2.;
      s+=texture(tS,vUv+px*vec2(-1.,-1.)).rgb+texture(tS,vUv+px*vec2(1.,-1.)).rgb+texture(tS,vUv+px*vec2(-1.,1.)).rgb+texture(tS,vUv+px*vec2(1.,1.)).rgb; o=vec4(s/16.*uG,1.); }`, { tS: null, px: V2(), uG: 1 },
    { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true });

  // ---- soleil : rayons (flou radial de l'image basse résolution, donc occulté par tout ce qui passe devant), halo, reflets
  // deux passes de n prises à échelles géométriques : équivalent à n*n prises, décroissance continue, sans grain ni contours
  const RAD = /* glsl */`uniform sampler2D tS; uniform vec2 uSun; uniform float uAsp,uS,uW; uniform int uN;
    vec3 rad(bool mask){ vec2 d=vUv-uSun, A=vec2(uAsp,1.); vec3 s=vec3(0.); float w=1.,ws=0.;
      for(int i=0;i<uN;i++){ vec2 u=uSun+d; vec3 c=textureLod(tS,u,0.).rgb; if(mask){ vec2 b=smoothstep(vec2(.5),vec2(.485),abs(u-.5)); float q=length(d*A), m=max(c.r,max(c.g,c.b)); c=min(c,vec3(16.))*smoothstep(.13,.03,q)*smoothstep(5.,14.,m)*b.x*b.y; } s+=c*w; ws+=w; w*=uW; d*=uS; } return s/ws; }`;
  const mRad = mk(RAD + 'void main(){ o=vec4(rad(true),1.); }', { tS: null, uSun: V2(), uAsp: 1.78, uS: .7, uW: .57, uN: 8 });
  const mSun = mk(RAD + /* glsl */`uniform float uVis;
    float dots(vec2 p,vec2 c,float r,float s){ return smoothstep(r,r*s,length(p-c)); }
    void main(){ vec2 A=vec2(uAsp,1.), d=uSun-vUv; float r=length(d*A); vec3 rays=rad(false)*vec3(1.,.84,.62)*exp(-r*1.8)*.78;
      vec2 p=(vUv-.5)*A, c=(uSun-.5)*A; vec3 g=vec3(0.);
      // reflets internes : images fantômes fines, à peine perceptibles
      g+=vec3(.20,.42,.50)*dots(p,-c*.42,.055,.86)*.5; g+=vec3(.55,.30,.12)*dots(p,-c*.72,.022,.6); 
      float rr=length(p+c*1.05); g+=vec3(.42,.30,.55)*smoothstep(.165,.150,rr)*smoothstep(.128,.150,rr)*.55; g+=vec3(.6,.42,.2)*dots(p,c*.36,.012,.5);
      g*=.045;
      float an=smoothstep(.55,.0,abs(d.x*uAsp))*exp(-abs(d.y)*220.); vec3 ana=vec3(.35,.55,1.)*an*.11; // filet anamorphique
      vec3 halo=vec3(1.,.78,.52)*(.022/(r*r*14.+.10))*exp(-r*1.8);
      o=vec4(rays+(g+ana+halo)*uVis,1.); }`, { tS: null, uSun: V2(), uVis: 0, uAsp: 1.78, uS: .95, uW: .93, uN: 8 });

  // ---- composition et étalonnage
  const mComp = mk(/* glsl */`uniform sampler2D tS,tB,tSun; uniform float uExp,uBloom,uFlash,uHurt,uSlow,uSpeed,uFade,uAsp,uT,uSunOn; uniform vec4 uSh[${MAXS}]; uniform vec2 uShk[${MAXS}]; uniform int uNS,uRad; uniform vec2 px;
    float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    vec3 rrt(vec3 v){ v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
    vec3 film(vec3 c){ // courbe filmique : par canal (blanchit) mêlée à une version à teinte préservée -> hautes lumières colorées
      vec3 a=rrt(c); float m=max(c.r,max(c.g,c.b)); vec3 k=c/max(m,1e-5); float t=rrt(vec3(m)).g; vec3 b=mix(k,vec3(1.),smoothstep(2.2,22.,m)*.92)*t; return mix(a,b,.42); }
    void main(){
      vec2 uv=vUv; vec2 A=vec2(uAsp,1.); float ab=0.;
      for(int i=0;i<uNS;i++){ vec2 d=(uv-uSh[i].xy)*A; float r=length(d); float x=(r-uSh[i].z)/uSh[i].w; float g=exp(-x*x*2.2)*x; uv+=d/max(r,1e-4)/A*g*uShk[i].x; ab+=abs(g)*uShk[i].x*.10; }
      vec2 c=uv-.5; float r2=dot(c*A,c*A);
      float rn=length(c)*2.; float edge=smoothstep(.62,1.35,rn); ab=(min(ab,.0003)*.25+uFlash*.00022+uHurt*.00022)*edge; vec3 col;
      if(uRad>0){ float am=(uSpeed*.034+uSlow*.012)*edge; float j=h12(gl_FragCoord.xy+uT*61.)-.5; col=vec3(0.); vec2 st=c*am/float(uRad); vec2 u=uv-c*am*.5+st*(j+.5); for(int i=0;i<uRad;i++){ col+=textureLod(tS,u,0.).rgb; u+=st; } col/=float(uRad); }
      else if(ab>1e-5){ vec2 q=c*ab*7.; col=vec3(texture(tS,uv+q).r,texture(tS,uv).g,texture(tS,uv-q).b); } else col=texture(tS,uv).rgb;
      col=min(max(col,0.),vec3(90.));
      col+=texture(tB,uv).rgb*uBloom; if(uSunOn>.0) col+=texture(tSun,uv).rgb*uSunOn;
      col*=uExp*(1.+uFlash*.8); col+=vec3(1.,.90,.76)*uFlash*.22;
      float v=1.-smoothstep(.10,1.25,r2)*(.62+uSlow*.35); col*=v; 
      // ralenti : couleurs resserrées, froid dans les ombres
      float lu=dot(col,vec3(.2126,.7152,.0722)); col=mix(col,mix(vec3(lu),col,.72)*vec3(.90,1.0,1.14),uSlow*.85*(1.-smoothstep(.12,1.1,max(col.r,max(col.g,col.b)))));
      col=film(col);
      lu=dot(col,vec3(.2126,.7152,.0722));
      col=mix(col,col*vec3(.90,.98,1.13),(1.-smoothstep(.0,.34,lu))*.75);         // ombres bleu nuit
      col=mix(col,col*vec3(1.07,1.0,.86),smoothstep(.16,.80,lu)*.85);              // hautes lumières chaudes
      col=mix(vec3(lu),col,1.07); col=clamp(col,0.,1.);
      col=pow(col,vec3(1.13))*1.055; col=col*col/(col+.0026)+vec3(.0004,.0008,.0020)*(1.-lu);                     // pied de courbe, noirs légèrement bleus
      if(uHurt>0.){ vec2 e2=abs(c)*2.; float e=max(smoothstep(.93,1.02,e2.x),smoothstep(.89,1.03,e2.y)); e=max(e*e,smoothstep(1.12,1.46,rn)*.6); float h=uHurt*uHurt; col=mix(col,vec3(.20,.008,.005)*(.35+lu*1.2),e*h*.62); }
      col*=1.-uFade; col=clamp(col,0.,1.);
      col=mix(col*12.92,1.055*pow(max(col,1e-5),vec3(1./2.4))-.055,step(.0031308,col));
      o=vec4(col+(h12(gl_FragCoord.xy+uT*17.)-.5)/255.,1.); }`,
    { tS: null, tB: null, tSun: null, uExp: 1, uBloom: .8, uFlash: 0, uHurt: 0, uSlow: 0, uSpeed: 0, uFade: 0, uAsp: 1.78, uT: 0, uSunOn: 0, uSh: Array.from({ length: MAXS }, () => new THREE.Vector4()), uShk: Array.from({ length: MAXS }, V2), uNS: 0, uRad: 0, px: V2() });

  // ---- sortie : FXAA (recherche d'arête), agrandissement, accentuation, grain, tramage
  const mOut = mk(/* glsl */`uniform sampler2D tS; uniform vec2 px; uniform float uT,uSharp,uGrain; uniform int uAA;
    float L(vec3 c){ return dot(c,vec3(.299,.587,.114)); } vec3 S(vec2 u){ return textureLod(tS,u,0.).rgb; }
    float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    void main(){ vec2 uv=vUv; vec3 m=S(uv), cn=S(uv+vec2(0.,px.y)), cs=S(uv-vec2(0.,px.y)), ce=S(uv+vec2(px.x,0.)), cw=S(uv-vec2(px.x,0.)); vec3 col=m;
      float lm=L(m),n=L(cn),s=L(cs),e=L(ce),w=L(cw); float hi=max(lm,max(max(n,s),max(e,w))), lo=min(lm,min(min(n,s),min(e,w))), rg=hi-lo;
      if(uAA>0&&rg>max(.035,hi*.11)){
        float nw=L(S(uv+vec2(-px.x,px.y))),ne=L(S(uv+px)),sw=L(S(uv-px)),se=L(S(uv+vec2(px.x,-px.y)));
        float eh=abs(nw+sw-2.*w)+2.*abs(n+s-2.*lm)+abs(ne+se-2.*e), ev=abs(nw+ne-2.*n)+2.*abs(w+e-2.*lm)+abs(sw+se-2.*s); bool hz=eh>=ev;
        float l1=hz?s:w,l2=hz?n:e; float g1=l1-lm,g2=l2-lm; bool st=abs(g1)>=abs(g2); float gs=.25*max(abs(g1),abs(g2)); float sl=hz?px.y:px.x; float la; if(st){ sl=-sl; la=.5*(l1+lm);} else la=.5*(l2+lm);
        vec2 cu=uv; if(hz) cu.y+=sl*.5; else cu.x+=sl*.5; vec2 of=hz?vec2(px.x,0.):vec2(0.,px.y); vec2 u1=cu-of,u2=cu+of; float e1=0.,e2=0.; bool r1=false,r2=false;
        for(int i=0;i<uAA;i++){ if(!r1) e1=L(S(u1))-la; if(!r2) e2=L(S(u2))-la; r1=abs(e1)>=gs; r2=abs(e2)>=gs; if(r1&&r2) break; float q=i<3?1.:i<6?1.6:3.; if(!r1) u1-=of*q; if(!r2) u2+=of*q; }
        float d1=hz?uv.x-u1.x:uv.y-u1.y,d2=hz?u2.x-uv.x:u2.y-uv.y; bool nr=d1<d2; float df=min(d1,d2),ln=d1+d2; bool lc=lm<la; bool ok=((nr?e1:e2)<0.)!=lc; float po=ok? .5-df/ln:0.;
        float av=(2.*(n+s+e+w)+nw+ne+sw+se)/12.; float sb=clamp(abs(av-lm)/rg,0.,1.); sb=(3.-2.*sb)*sb*sb; po=max(po,sb*sb*.55); vec2 fu=uv; if(hz) fu.y+=po*sl; else fu.x+=po*sl; col=S(fu); }
      if(uSharp>0.){ vec3 mn=min(m,min(min(cn,cs),min(ce,cw))), mx=max(m,max(max(cn,cs),max(ce,cw))); vec3 am=sqrt(clamp(min(mn,1.-mx)/max(mx,1e-3),0.,1.)); vec3 wt=-am*uSharp*.19; col=clamp((col+(cn+cs+ce+cw)*wt)/(1.+4.*wt),0.,1.); }
      float l=L(col); vec2 gp=gl_FragCoord.xy; float t=floor(uT*24.); float g=h12(gp+t*vec2(37.17,17.3))+h12(gp*1.0+t*vec2(11.9,53.1)+71.)-1.; col+=g*uGrain*(.35+.65*(1.-abs(2.*l-1.)))*mix(.5,1.,smoothstep(0.,.06,l));
      float d=h12(gp+uT*91.7)+h12(gp+uT*43.1+13.)-1.; o=vec4(col+d/255.,1.); }`, { tS: null, px: V2(), uT: 0, uSharp: 0, uGrain: .022, uAA: 8 });

  function free() { targets.scene?.dispose(); targets.msaa?.dispose(); targets.sun?.dispose(); targets.sunA?.dispose(); targets.ldr?.dispose(); for (const b of targets.bloom) b.dispose(); targets.scene = targets.msaa = targets.sun = targets.sunA = targets.ldr = null; targets.bloom.length = 0; }
  /** Résolution interne = w*scale, par pas de 8 px (les micro-variations de scale ne réallouent rien). */
  function setSize(w, h, s = 1) {
    const iw = Math.max(64, Math.round(w * s / 8) * 8), ih = Math.max(36, Math.round(iw * h / w)); scale = s;
    if (w === W && h === H && iw === IW && ih === IH && targets.scene) return; W = w; H = h; IW = iw; IH = ih; free();
    targets.scene = new THREE.WebGLRenderTarget(iw, ih, { ...HF, depthBuffer: true, stencilBuffer: false });
    let bw = iw, bh = ih; for (let i = 0; i < 6; i++) { bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); targets.bloom.push(new THREE.WebGLRenderTarget(bw, bh, HF)); }
    targets.sun = new THREE.WebGLRenderTarget(Math.max(2, iw >> 2), Math.max(2, ih >> 2), HF);
    targets.sunA = new THREE.WebGLRenderTarget(Math.max(2, iw >> 2), Math.max(2, ih >> 2), HF);
    targets.ldr = new THREE.WebGLRenderTarget(iw, ih, { depthBuffer: false, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  }
  const pass = (m, rt) => { tri.material = m; renderer.setRenderTarget(rt); renderer.render(qs, cam); };
  const v = new THREE.Vector3(), v2 = new THREE.Vector3();
  const N = (x, d) => x === undefined || x === null || x !== x ? d : x;

  function render(o) {
    if (!targets.scene) { const s = renderer.getDrawingBufferSize(V2()); setSize(s.x, s.y, 1); }
    const q = N(o.quality, 1), oldAC = renderer.autoClear, oldRT = renderer.getRenderTarget(); renderer.autoClear = false;
    let S = targets.scene; if (q >= 2) { if (!targets.msaa) targets.msaa = new THREE.WebGLRenderTarget(IW, IH, { ...HF, depthBuffer: true, samples: 4 }); S = targets.msaa; }
    renderer.setRenderTarget(S); renderer.clear(true, true, false);
    if (o.bgScene) { renderer.render(o.bgScene, o.bgCamera || o.camera); renderer.clearDepth(); }
    renderer.render(o.scene, o.camera);
    const t = N(o.t, 0) % 64, asp = IW / IH, B = targets.bloom, nl = q === 0 ? 5 : 6;
    // bloom
    mFirst.uniforms.tS.value = S.texture; mFirst.uniforms.px.value.set(1 / IW, 1 / IH); pass(mFirst, B[0]);
    for (let i = 1; i < nl; i++) { mDown.uniforms.tS.value = B[i - 1].texture; mDown.uniforms.px.value.set(1 / B[i - 1].width, 1 / B[i - 1].height); pass(mDown, B[i]); }
    // soleil : lit B[2] (1/8), avant la remontée, donc encore net
    const ss = o.sunScreen, slow = N(o.slow, 0), speed = N(o.speed, 0); let sunOn = 0;
    if (ss && ss.vis > .002 && Math.abs(ss.x) < 1.6 && Math.abs(ss.y) < 1.6) { const e = Math.max(Math.abs(ss.x), Math.abs(ss.y)); sunOn = Math.min(1, Math.max(0, (1.6 - e) / .5)); const n = q >= 2 ? 14 : 8, x = ss.x * .5 + .5, y = ss.y * .5 + .5;
      for (const m of [mRad, mSun]) { const u = m.uniforms; u.uSun.value.set(x, y); u.uAsp.value = asp; u.uN.value = n; } const s1 = Math.pow(.02, 1 / (n * n - 1)), w1 = Math.pow(Math.pow(s1, n), 1.75); mRad.uniforms.tS.value = B[1].texture; mRad.uniforms.uS.value = Math.pow(s1, n); mRad.uniforms.uW.value = w1; pass(mRad, targets.sunA);
      mSun.uniforms.tS.value = targets.sunA.texture; mSun.uniforms.uS.value = s1; mSun.uniforms.uW.value = Math.pow(w1, 1 / n); mSun.uniforms.uVis.value = Math.min(1, ss.vis); pass(mSun, targets.sun); }
    const G = [.75, .85, .95, 1.0, 1.0]; const top = q === 0 ? 1 : 0; for (let i = nl - 1; i > top; i--) { mUp.uniforms.tS.value = B[i].texture; mUp.uniforms.px.value.set(1 / B[i].width, 1 / B[i].height); mUp.uniforms.uG.value = G[i - 1]; pass(mUp, B[i - 1]); }
    // composition
    const c = mComp.uniforms; c.tS.value = S.texture; c.tB.value = B[top].texture; c.tSun.value = targets.sun.texture; c.uSunOn.value = sunOn; c.uExp.value = N(o.exposure, 1) * (1.06 + .38 * (1 - Math.min(1, Math.max(0, U.uSunVis.value)))); c.uBloom.value = N(o.bloom, 1) * .20; c.uFlash.value = N(o.flash, 0); c.uHurt.value = N(o.hurt, 0); c.uSlow.value = slow; c.uSpeed.value = speed; c.uFade.value = N(o.fade, 0); c.uAsp.value = asp; c.uT.value = t; c.px.value.set(1 / IW, 1 / IH);
    c.uRad.value = speed > .02 || slow > .05 ? (q === 0 ? 4 : q === 1 ? 6 : 14) : 0;
    let n = 0; const L = o.shock; if (L) for (let i = 0; i < L.length && n < MAXS; i++) { const s = L[i]; if (s.k < .01) continue; v.copy(s.pos).applyMatrix4(o.camera.matrixWorldInverse); const d = -v.z; if (d < 1) continue; const k = .5 * o.camera.projectionMatrix.elements[5] / d; v2.copy(v).applyMatrix4(o.camera.projectionMatrix);
      const r = s.r * k; if (r > 4 || Math.abs(v2.x) > 1.5 + r * 2 || Math.abs(v2.y) > 1.5 + r * 2) continue; const w = Math.max(.012, s.width * k); c.uSh.value[n].set(v2.x * .5 + .5, v2.y * .5 + .5, r, w); c.uShk.value[n].x = Math.min(.030, .30 * w) * s.k * (r > 1.5 ? Math.max(0, 1 - (r - 1.5) / 2) : 1); n++; }
    c.uNS.value = n; pass(mComp, targets.ldr);
    // sortie
    const u = mOut.uniforms; u.tS.value = targets.ldr.texture; u.px.value.set(1 / IW, 1 / IH); u.uT.value = t; u.uAA.value = q === 0 ? 4 : q === 1 ? 8 : 12; u.uSharp.value = IW < W * .985 ? Math.min(1, .35 + (1 - IW / W) * 1.6) : .12; u.uGrain.value = N(o.grain, .020); pass(mOut, N(o.target, null));
    renderer.setRenderTarget(oldRT); renderer.autoClear = oldAC;
  }
  return { setSize, render, targets, dispose: free, get internal() { return { w: IW, h: IH, scale }; } };
}
