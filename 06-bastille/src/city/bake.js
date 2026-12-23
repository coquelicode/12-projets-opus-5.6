// Procedural tileable material maps, baked on the GPU once: RGBA8 texture array + a cobblestone map (normal.xy, height, variation)
import * as THREE from 'three'; import { NOISE_GLSL } from '../lib/noise.js';
// layer: [name, tile size in metres]
export const LAYERS = [['plaster', 4], ['ashlar', 4], ['slate', 2.4], ['tile', 2.4], ['brick', 1.76], ['wood', 2], ['iron', 1], ['cloth', 2], ['straw', 1]];
const PER = /* glsl */`
float ph(vec2 i,vec2 p){return n_hash12(mod(i,p)+.37);} 
float pv(vec2 x,vec2 p){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(ph(i,p),ph(i+vec2(1,0),p),f.x),mix(ph(i+vec2(0,1),p),ph(i+vec2(1,1),p),f.x),f.y);}
float pf(vec2 uv,vec2 p,int o){float a=.5,s=0.;for(int i=0;i<o;i++){s+=a*pv(uv*p+float(i)*3.1*0.,p);p*=2.;a*=.5;}return s;}
// periodic voronoi : F1,F2,id
vec3 pvor(vec2 x,vec2 p,float j){vec2 i=floor(x),f=fract(x);float a=8.,b=8.,h=0.;for(int y=-2;y<=2;y++)for(int k=-2;k<=2;k++){vec2 g=vec2(k,y);vec2 c=mod(i+g,p);vec2 o=(n_hash22(c+.5)-.5)*j+.5;float d=length(g+o-f);if(d<a){b=a;a=d;h=n_hash12(c+3.7);}else if(d<b)b=d;}return vec3(a,b,h);} 
`;
// each returns vec2(height in metres, albedo variation 0..1 (0.5 = neutral))
const H = /* glsl */`
vec2 H0(vec2 u){ // lime plaster: trowel waves, pitting, hairline cracks
  float a=pf(u,vec2(5),6), b=pf(u.yx+.3,vec2(23),4), c=pf(u,vec2(90),3);
  float w=pf(u+.6,vec2(4),5); float cr=abs(pf(u+.17,vec2(6),5)-.48); cr=smoothstep(.012,.0,cr)*smoothstep(.45,.6,w);
  float ch=smoothstep(.60,.64,pf(u+.4,vec2(7),5)); // chipped areas
  return vec2(a*.02+b*.006+c*.0025-cr*.004-ch*.006, .5+(a-.5)*.55+(c-.5)*.25-cr*.35-ch*.14);
}
vec2 H1(vec2 u){ // ashlar, courses .4 m
  vec2 p=u*vec2(5.,10.); float r=floor(p.y); p.x+=.5*mod(r,2.)+.24*(ph(vec2(3.,r),vec2(10.))-.5); vec2 id=vec2(mod(floor(p.x),5.),r); vec2 f=fract(p);
  vec2 d=min(f,1.-f)*vec2(.8,.4); float n=pf(u,vec2(40),4); float e=min(d.x,d.y)+(n-.5)*.02; float j=smoothstep(.002,.022,e);
  float h=n_hash12(id+7.); return vec2(j*.014+(h-.5)*.006+n*.006+pf(u,vec2(9),4)*.006, mix(.30,.5+(h-.5)*.45+(n-.5)*.35,j));
}
vec2 tiles(vec2 u,vec2 n,float tw){ // overlapped shingles; row 0 at bottom, each one thicker at its lower edge
  float best=-1.,v=.5; for(int k=0;k<2;k++){ float y=u.y*n.y+float(k)*0.; float r=floor(y)-float(k); float yy=(y-r); // 0..2 along the slate
    float rr=mod(r,n.y); float x=u.x*n.x+.5*mod(rr,2.); float c=floor(x); float cc=mod(c,n.x); float h=n_hash12(vec2(cc,rr)+1.3), h2=n_hash12(vec2(cc,rr)+8.1);
    float fx=fract(x)-.5; float low=(h-.5)*.16+fx*(h2-.5)*.14; if(yy<low) continue; float gap=smoothstep(.5,.465,abs(fx));
    float z=(2.-yy)*.5*(.75+.5*h2)*gap+fx*(h-.5)*.25*tw; if(z>best){best=z;v=h*.7+h2*.3-(1.-gap)*.3-smoothstep(low+.12,low,yy)*.15;} }
  return vec2(best,v);
}
vec2 H2(vec2 u){ vec2 t=tiles(u,vec2(12.,16.),1.); float n=pf(u,vec2(12.,50.),4); return vec2(t.x*.013+n*.003, .12+t.y*.62+(n-.5)*.4); }
vec2 H3(vec2 u){ vec2 t=tiles(u,vec2(14.,16.),1.6); float n=pf(u,vec2(40),4), m=smoothstep(.52,.68,pf(u+.3,vec2(5),5)); return vec2(t.x*.022+n*.004+m*n*.006, .10+t.y*.68+(n-.5)*.4-m*.22); }
vec2 H4(vec2 u){ vec2 p=u*vec2(8.,22.); float r=floor(p.y); p.x+=.5*mod(r,2.); vec2 id=vec2(mod(floor(p.x),8.),r); vec2 f=fract(p); vec2 d=min(f,1.-f)*vec2(.22,.08); float n=pf(u,vec2(50),3);
  float j=smoothstep(.003,.012,min(d.x,d.y)+(n-.5)*.008); float h=n_hash12(id+2.); return vec2(j*.008+n*.004+h*.003, mix(.72,.22+h*.55,j)+(n-.5)*.3); }
vec2 H5(vec2 u){ // planks along v
  float x=u.x*10.; float c=floor(x), f=fract(x); float h=ph(vec2(c,1.),vec2(10.,9.)); float g=pf(vec2(u.x+h*.0,fract(u.y+h)),vec2(80.,3.),4); float g2=pf(vec2(u.x,u.y+h),vec2(20.,2.),4);
  float gap=smoothstep(.0,.045,min(f,1.-f)); float knot=0.; return vec2(gap*.012+g*.005+g2*.004+h*.003, mix(.05,.5+(h-.5)*.5+(g-.5)*.7,gap)); }
vec2 H6(vec2 u){ // forged iron: facets of the hammer, pitting
  vec3 v=pvor(u*24.,vec2(24.),.9); float n=pf(u,vec2(12),6), p=pf(u,vec2(110),3); float pit=smoothstep(.60,.75,p); return vec2(v.x*v.x*.0016+n*.0014-pit*.0006, .5+(n-.5)*1.2-pit*.25); }
vec2 H7(vec2 u){ float f=pf(u,vec2(6.,3.),4), w=sin(u.x*6.28318*160.)*.5+sin(u.y*6.28318*160.)*.5, n=pf(u,vec2(60),3); return vec2(f*.03+w*.0003+n*.001, .5+(f-.5)*.5+(n-.5)*.35); }
vec2 H8(vec2 u){ float best=0.,v=.5; for(int k=0;k<7;k++){ float fk=float(k); vec2 dir=k%2==0?vec2(1.,floor(mod(fk*1.7,3.))-1.):vec2(floor(mod(fk*2.3,3.))-1.,1.); vec2 q=k%2==0?u:u.yx; float sh=q.y+q.x*(floor(mod(fk*1.7,3.))-1.)+.03*sin(6.28318*(q.x*2.+fk*.37)); float n=26.+fk*3.; float y=sh*n; float r=mod(floor(y),n); float seg=q.x*3.+n_hash12(vec2(r,fk))*3.; float hh=n_hash12(vec2(r+mod(floor(seg),3.)*31.,fk+5.)); float d=abs(fract(y)-.5); float z=hh*(1.-d*2.2)*step(.35,hh); if(z>best){best=z;v=hh;} } return vec2(best*.02,.1+.8*best*(.4+.6*v)); }
`;
const COB = /* glsl */`
vec2 HC(vec2 u){ // worn Paris sandstone setts, ~17 x 14 cm, laid in irregular rows, muddy joints. tile 5.12 m
  vec2 q=u+vec2(pf(u,vec2(5),3)-.5,pf(u+.5,vec2(5),3)-.5)*.045+vec2(pf(u+.2,vec2(19),2)-.4,pf(u+.7,vec2(19),2)-.4)*.012;
  float R=36.; float y=q.y*R; float r=floor(y); float bestd=9.,id=0.,dome=0.;
  float rr=mod(r,R); float n=28.+floor(ph(vec2(rr,2.),vec2(R,9.))*6.); float x=q.x*n+ph(vec2(rr,5.),vec2(R,9.)); float c=mod(floor(x),n); id=n_hash12(vec2(c,rr)+.7);
  // variable stone width: move the joints
  float jl=(n_hash12(vec2(c,rr)+4.)-.5)*.42, jr=(n_hash12(vec2(mod(c+1.,n),rr)+4.)-.5)*.42; float fx=(fract(x)-jl)/(1.+jr-jl); if(fx<0.){c=mod(c-1.,n);jr=jl;jl=(n_hash12(vec2(c,rr)+4.)-.5)*.42;fx=(fract(x)+1.-jl)/(1.+jr-jl);id=n_hash12(vec2(c,rr)+.7);} else if(fx>1.){c=mod(c+1.,n);jl=jr;jr=(n_hash12(vec2(mod(c+1.,n),rr)+4.)-.5)*.42;fx=(fract(x)-1.-jl)/(1.+jr-jl);id=n_hash12(vec2(c,rr)+.7);} 
  float ylow=(id-.5)*.12; float fy=clamp((fract(y)-.0+ylow*(1.-abs(fract(y)*2.-1.))),0.,1.);
  float n1=pf(u,vec2(40),4), n2=pf(u,vec2(160),4);
  vec2 d=abs(vec2(fx,fy)*2.-1.); d+= (n1-.5)*.34; float e=pow(pow(max(d.x,0.),3.2)+pow(max(d.y,0.),3.2),.3125); // superellipse
  dome=1.-smoothstep(.55,.99,e); dome=dome*.72+.28*(1.-min(1.,e*e))*step(e,1.);
  float tilt=((fx-.5)*(n_hash12(vec2(id*91.,3.))-.5)+(fy-.5)*(n_hash12(vec2(id*47.,8.))-.5))*.5;
  float h=dome*(.030+.017*(id-.5)+tilt*.022)+(n1-.5)*.006*dome+n2*.0035; float mud=pf(u+.2,vec2(20),5)*.010+n2*.004; float k=smoothstep(-.002,.004,h-mud); h=max(h,mud);
  float worn=n_hash12(vec2(id*33.,1.)); return vec2(h, k<.5? .08+.1*n2 : .28+.62*fract(id*7.31+worn*.2)+(n2-.5)*.18);
}`;
const FS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.);} `;
function run(renderer, frag, uniforms, target, layer) {
  const m = new THREE.ShaderMaterial({ vertexShader: FS, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const s = new THREE.Scene(), q = new THREE.Mesh(g, m); q.frustumCulled = false; s.add(q); renderer.setRenderTarget(target, layer); renderer.render(s, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)); m.dispose(); g.dispose();
}
const NRM = sz => `uniform sampler2D h; uniform float px,size,hmax; varying vec2 vUv; void main(){ vec2 c=texture2D(h,vUv).rg; float l=texture2D(h,vUv-vec2(px,0)).r,r=texture2D(h,vUv+vec2(px,0)).r,d=texture2D(h,vUv-vec2(0,px)).r,u=texture2D(h,vUv+vec2(0,px)).r;
 vec3 n=normalize(vec3((l-r)/(2.*px*size),(d-u)/(2.*px*size),1.)); gl_FragColor=vec4(n.xy*.5+.5,clamp(c.r/hmax,0.,1.),clamp(c.g,0.,1.)); }`;
let cached = null;
export function bakeMaps(renderer) {
  if (cached) return cached; const S = 1024;
  const mk = (n, C, extra) => new THREE[C](...(C === 'WebGLRenderTarget' ? [n, n] : [n, n, LAYERS.length]), { format: THREE.RGBAFormat, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false, ...extra });
  const raw = { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, fin = { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 8 };
  const hr = mk(S, 'WebGLRenderTarget', raw), arr = new THREE.WebGLArrayRenderTarget(S, S, LAYERS.length, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, ...fin });
  const hmax = [.03, .03, .02, .034, .018, .024, .004, .035, .022];
  LAYERS.forEach(([n, size], i) => {
    run(renderer, `varying vec2 vUv; ${NOISE_GLSL}${PER}${H} void main(){ gl_FragColor=vec4(H${i}(vUv),0.,1.);} `, {}, hr);
    run(renderer, NRM(), { h: { value: hr.texture }, px: { value: 1 / S }, size: { value: size }, hmax: { value: hmax[i] } }, arr, i);
  });
  const C = 2048, hc = mk(C, 'WebGLRenderTarget', raw), cob = mk(C, 'WebGLRenderTarget', { type: THREE.HalfFloatType, ...fin });
  run(renderer, `varying vec2 vUv; ${NOISE_GLSL}${PER}${COB} void main(){ gl_FragColor=vec4(HC(vUv),0.,1.);} `, {}, hc);
  run(renderer, NRM(), { h: { value: hc.texture }, px: { value: 1 / C }, size: { value: 5.12 }, hmax: { value: .05 } }, cob);
  hr.dispose(); hc.dispose(); renderer.setRenderTarget(null);
  return cached = { mat: arr.texture, cob: cob.texture };
}
