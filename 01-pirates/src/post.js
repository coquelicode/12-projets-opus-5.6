import * as THREE from 'three';
import { fsPass, HAZE } from './common.js';
const HF = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
export class Post {
  constructor(W, H) {
    this.W = W; this.H = H; const RT = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { ...HF, ...o });
    this.acc = RT(W, H, { type: THREE.FloatType });
    this.add = fsPass(`precision highp float;varying vec2 vUv;uniform sampler2D a,p;uniform float k;void main(){vec4 b=texture2D(p,vUv);vec3 c=texture2D(a,vUv).rgb*(1.-clamp(b.a,0.,1.))+b.rgb;c=min(max(c,0.),vec3(90.));gl_FragColor=vec4(c*k,1.);}`, { a: { value: null }, p: { value: null }, k: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.mips = []; let w = W, h = H; for (let i = 0; i < 7; i++) { w = Math.ceil(w / 2); h = Math.ceil(h / 2); this.mips.push([RT(w, h), RT(w, h)]); }
    this.down = fsPass(`precision highp float;varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 s=vec3(0.);float W=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec3 c=texture2D(t,vUv+vec2(i,j)*px).rgb;float w=(2.-abs(float(i)))*(2.-abs(float(j)));if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th,th*3.,l);w/=1.+l*.12;}s+=c*w;W+=w;}gl_FragColor=vec4(s/W,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
    this.up = fsPass(`precision highp float;varying vec2 vUv;uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 s=vec3(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=texture2D(t,vUv+vec2(i,j)*px).rgb*(2.-abs(float(i)))*(2.-abs(float(j)))/16.;gl_FragColor=vec4(texture2D(b,vUv).rgb+s*k,1.);}`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } });
    this.ray = RT(W / 2, H / 2); this.rays = fsPass(`precision highp float;varying vec2 vUv;uniform sampler2D t;uniform vec2 s;uniform float on;void main(){vec3 c=vec3(0.);float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5);vec2 d=(s-vUv)*.92;float W=0.;for(int i=0;i<72;i++){float f=(float(i)+j)/72.;vec2 q=vUv+d*f;float w=pow(1.-f,.6);vec3 a=vec3(0.);if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)a=min(texture2D(t,q).rgb,vec3(5.));c+=a*w;W+=w;}gl_FragColor=vec4(c/W*on,1.);}`, { t: { value: null }, s: { value: new THREE.Vector2() }, on: { value: 1 } });
    this.final = fsPass(/* glsl */`precision highp float;varying vec2 vUv;uniform sampler2D t,b,r;uniform float exposure,seed,fade,flash,bloom,asp,ca;uniform vec2 uJ;
      vec3 aces(vec3 v){v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){ vec2 c=vUv-.5; vec2 uv=vUv; float r2=dot(c*vec2(1.,1./asp),c*vec2(1.,1./asp)); vec2 o=c*r2*ca;
        vec3 x=vec3(texture2D(t,uv-o).r,texture2D(t,uv).g,texture2D(t,uv+o).b);
        x+=texture2D(b,uv).rgb*bloom; x+=texture2D(r,uv).rgb*.26; x+=vec3(1.,.62,.3)*flash;
        x*=exposure*(1.-r2*1.05);
        float l=dot(x,vec3(.2126,.7152,.0722)); x=mix(vec3(l),x,1.10);
        x=aces(x*1.55); l=dot(x,vec3(.2126,.7152,.0722));
        x=mix(x,x*vec3(.86,1.02,1.13)+vec3(.0,.004,.010),(1.-smoothstep(0.,.42,l))*.75); x=mix(x,x*vec3(1.05,1.,.92),smoothstep(.35,.9,l)*.8);
        x=mix(x,x*x*(3.-2.*x),.22); x=pow(max(x,0.),vec3(1./2.2));
        float g=(h(gl_FragCoord.xy+seed*vec2(37.,91.))+h(gl_FragCoord.xy*1.7+seed*71.)-1.); x+=g*.028*(1.-l*.7);
        gl_FragColor=vec4(x*fade,1.); }`, { t: { value: null }, b: { value: null }, r: { value: null }, exposure: { value: 1 }, seed: { value: 0 }, fade: { value: 1 }, flash: { value: 0 }, bloom: { value: .05 }, asp: { value: W / H }, ca: { value: .012 } });
  }
  begin(r) { r.setRenderTarget(this.acc); r.setClearColor(0, 0); r.clear(); }
  accumulate(r, main, part, n) { this.add.u.a.value = main; this.add.u.p.value = part; this.add.u.k.value = 1 / n; r.autoClear = false; this.add.draw(r, this.acc); }
  finish(r, sun, o) {
    let src = this.acc.texture, w = this.W, h = this.H; this.mips.forEach(([a], i) => { this.down.u.t.value = src; this.down.u.px.value.set(1 / w, 1 / h); this.down.u.th.value = i ? 0 : .9; this.down.draw(r, a); src = a.texture; w = a.width; h = a.height; });
    this.rays.u.t.value = this.mips[1][0].texture; this.rays.u.s.value.set(sun.x, sun.y); this.rays.u.on.value = sun.on; this.rays.draw(r, this.ray);
    let up = this.mips[6][0]; for (let i = 5; i >= 0; i--) { this.up.u.t.value = up.texture; this.up.u.b.value = this.mips[i][0].texture; this.up.u.px.value.set(1 / up.width, 1 / up.height); this.up.u.k.value = .92; this.up.draw(r, this.mips[i][1]); up = this.mips[i][1]; }
    const u = this.final.u; u.t.value = this.acc.texture; u.b.value = up.texture; u.r.value = this.ray.texture; Object.entries(o).forEach(([k, v]) => u[k].value = v); this.final.draw(r, null);
  }
}
