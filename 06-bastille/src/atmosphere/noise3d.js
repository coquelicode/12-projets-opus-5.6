// GPU-baked tileable 3D noise. tex: R = perlin-worley, G = billow (inverted worley fbm, low), B = billow (high), A = perlin fbm
// curl: xyz = divergence-free vector *.5+.5, w = perlin
import * as THREE from 'three'; import { Pass } from '../engine.js';
const G = /* glsl */`
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float wor(vec3 p,float n,float s){ p*=n; vec3 i=floor(p),f=fract(p); float d=1e3; for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z); vec3 o=h33(mod(i+g,n)+s*17.+1.5); vec3 v=g+o-f; d=min(d,dot(v,v)); } return 1.-clamp(sqrt(d),0.,1.); }
float per(vec3 p,float n,float s){ p*=n; vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); float r=0.;
  #define g(o) dot(normalize(h33(mod(i+o,n)+s*31.+.5)*2.-1.),f-o)
  return mix(mix(mix(g(vec3(0,0,0)),g(vec3(1,0,0)),u.x),mix(g(vec3(0,1,0)),g(vec3(1,1,0)),u.x),u.y),mix(mix(g(vec3(0,0,1)),g(vec3(1,0,1)),u.x),mix(g(vec3(0,1,1)),g(vec3(1,1,1)),u.x),u.y),u.z); }
float pf(vec3 p,float n,float s){ float a=.5,r=0.; for(int i=0;i<5;i++){ r+=a*per(p,n,s+float(i)); n*=2.; a*=.5; } return r; }
`;
export function bakeNoise(r) {
  const mk = (n) => { const t = new THREE.WebGL3DRenderTarget(n, n, n, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }); t.texture.wrapS = t.texture.wrapT = t.texture.wrapR = THREE.RepeatWrapping; return t; };
  const run = (rt, n, body) => { const p = new Pass(G + `uniform float z; varying vec2 vUv; void main(){ vec3 p=vec3(vUv,z); ${body} }`, { z: { value: 0 } });
    for (let i = 0; i < n; i++) { p.u.z.value = (i + .5) / n; r.setRenderTarget(rt, i); r.render(p.scene, Pass.cam); if (i % 16 === 15) r.getContext().flush(); } p.mat.dispose(); };
  const a = mk(128), c = mk(64);
  run(a, 128, `float w1=wor(p,4.,1.),w2=wor(p,8.,2.),w3=wor(p,16.,3.),w4=wor(p,32.,4.); float pn=clamp(pf(p,4.,1.)*1.25+.5,0.,1.);
    float lo=w1*.6+w2*.27+w3*.13, hi=w2*.55+w3*.3+w4*.15; float wf=w1*.55+w2*.3+w3*.15; float pw=clamp((pn-(wf-1.))/(1.-(wf-1.)),0.,1.);
    gl_FragColor=vec4(clamp((pw-.4)*1.7,0.,1.),clamp((lo-.25)*1.7,0.,1.),clamp((hi-.25)*1.7,0.,1.),pn);`);
  run(c, 64, `float e=.01; 
    #define F(q) vec3(pf(q,3.,1.),pf(q,3.,5.),pf(q,3.,9.))
    vec3 dx=F(p+vec3(e,0,0))-F(p-vec3(e,0,0)),dy=F(p+vec3(0,e,0))-F(p-vec3(0,e,0)),dz=F(p+vec3(0,0,e))-F(p-vec3(0,0,e));
    vec3 cu=vec3(dy.z-dz.y,dz.x-dx.z,dx.y-dy.x)/(2.*e); gl_FragColor=vec4(clamp(cu*.11+.5,0.,1.),clamp(pf(p,3.,3.)+.5,0.,1.));`);
  r.setRenderTarget(null); return { noise: a.texture, curl: c.texture };
}
