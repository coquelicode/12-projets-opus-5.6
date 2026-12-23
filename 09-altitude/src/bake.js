// Everything measured once, on the GPU, at load: noise, detail relief, land height, shadows, sky.
import * as THREE from 'three';
import { G, COMMON, Pass, SUN_EL, sunDir } from './common.js';
import { X0, X1, Z0, Z1, TN, table, HALO, CENOTE, TREE, caveSDF } from './path.js';

export const MW = 900, MH = 2700;
export let H; // Float32Array RGBA: height, sun-shadow height, sky visibility, mask
const NOISE = /* glsl */`
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vn3(vec3 p,float r){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 #define C(a,b,c) h31(mod(i+vec3(a,b,c),r)+.5)
 return mix(mix(mix(C(0,0,0),C(1,0,0),f.x),mix(C(0,1,0),C(1,1,0),f.x),f.y),mix(mix(C(0,0,1),C(1,0,1),f.x),mix(C(0,1,1),C(1,1,1),f.x),f.y),f.z);}
float wo3(vec3 p,float r){vec3 i=floor(p),f=fract(p);float d=1.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 o=vec3(x,y,z);vec3 q=o+h33(mod(i+o,r)+1.5)-f;d=min(d,dot(q,q));}return 1.-sqrt(d);}
float fb3(vec3 p,float r){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn3(p*r,r);r*=2.;a*=.5;}return s/.97;}
`;
const warm = (r, ...p) => Promise.all(p.map(q => r.compileAsync(q.scene, q.cam)));
export async function bakeNoise(r) {
  const n = 64, t = new THREE.WebGL3DRenderTarget(n, n, n, { depthBuffer: false });
  t.texture.wrapS = t.texture.wrapT = t.texture.wrapR = THREE.RepeatWrapping; t.texture.minFilter = t.texture.magFilter = THREE.LinearFilter;
  const p = new Pass(`varying vec2 vUv;uniform float z;${NOISE}void main(){vec3 p=vec3(vUv,z);
    float w=wo3(p*4.,4.)*.6+wo3(p*8.,8.)*.28+wo3(p*16.,16.)*.12; float v=fb3(p,4.);
    float pw=clamp((v-(1.-w)*.55)/(1.-(1.-w)*.55)*1.35,0.,1.);
    float hi=wo3(p*8.,8.)*.55+wo3(p*16.,16.)*.3+wo3(p*24.,24.)*.15;
    gl_FragColor=vec4(pw,hi,w,clamp((v-.5)*1.55+.5,0.,1.));}`, { z: { value: 0 } });
  const mk = (type) => new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8, type });
  const d = mk(THREE.UnsignedByteType), d0 = mk(THREE.HalfFloatType);
  const hp = new Pass(`varying vec2 vUv;${NOISE}
    void main(){vec2 u=vUv;vec3 q=vec3(u,.5);float f=fb3(q,4.);vec3 w=vec3(u+.03*vec2(vn3(q*8.,8.),vn3(q*8.+3.,8.)),.31);
      float c=wo3(w*vec3(6.,6.,1.),6.);float c2=wo3(w*vec3(17.,17.,1.),17.);float r=1.-abs(2.*fb3(q+.4,8.)-1.);
      gl_FragColor=vec4(clamp(f*.52+smoothstep(.12,.6,c)*.26+c2*.14+r*.2-.12,0.,1.),fb3(vec3(u,.13),3.),0.,1.);}`);
  const gp = new Pass(`varying vec2 vUv;uniform sampler2D t;float hgt(vec2 u){return textureLod(t,u,0.).r;}
    void main(){float e=1./512.;vec4 c=textureLod(t,vUv,0.);vec2 g=vec2(hgt(vUv+vec2(e,0))-hgt(vUv-vec2(e,0)),hgt(vUv+vec2(0,e))-hgt(vUv-vec2(0,e)));gl_FragColor=vec4(clamp(.5-g*4.5,0.,1.),c.r,c.g);}`, { t: { value: d0.texture } });
  await warm(r, p, hp, gp);
  for (let i = 0; i < n; i++) { p.u.z.value = (i + .5) / n; r.setRenderTarget(t, i); r.render(p.scene, p.cam); }
  G.uN3.value = t.texture;
  // stone relief: cracks and grain, tileable; rg = slope, b = height, a = low stain
  hp.render(r, d0); gp.render(r, d); r.setRenderTarget(null); d0.dispose();
  G.uDet.value = d.texture;
}
export function bakeSky(r) {
  const t = new THREE.WebGLRenderTarget(512, 256, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping });
  new Pass(`varying vec2 vUv;uniform vec3 sd;
    const float Re=6360e3,Ra=6440e3;const vec3 bR=vec3(5.8e-6,13.5e-6,33.1e-6);const float bM=11e-6;const vec3 bO=vec3(.65e-6,1.88e-6,.085e-6)*1.6;
    float sph(vec3 o,vec3 d,float R){float b=dot(o,d),c=dot(o,o)-R*R,h=b*b-c;return h<0.?-1.:-b+sqrt(h);}
    vec3 dens(float h){return vec3(exp(-h/8000.),exp(-h/1300.),max(0.,1.-abs(h-25e3)/15e3));}
    vec3 od(vec3 p,vec3 d){float t=sph(p,d,Ra)/16.;vec3 s=vec3(0);for(int i=0;i<16;i++)s+=dens(length(p+d*(float(i)+.5)*t)-Re)*t;return s;}
    vec3 trn(vec3 o){return exp(-(bR*o.x+bM*1.1*o.y+bO*o.z));}
    void main(){float a=(vUv.x-.5)*6.2831853;float v=vUv.y*2.-1.;float e=sign(v)*v*v*1.5707963;vec3 d=vec3(sin(a)*cos(e),sin(e),-cos(a)*cos(e));
      vec3 dd=normalize(vec3(d.x,max(d.y,.004),d.z));
      vec3 o=vec3(0,Re+200.,0);float t=sph(o,dd,Ra);const int N=40;vec3 acc=vec3(0),R=vec3(0),M=vec3(0),ms=vec3(0);
      float prev=0.;for(int i=0;i<N;i++){float f=pow((float(i)+1.)/float(N),1.9)*t;float dt=f-prev;vec3 p=o+dd*(prev+dt*.5);prev=f;float h=length(p)-Re;vec3 q=dens(h)*dt;acc+=q;
        vec3 T=trn(acc+od(p,sd));R+=T*q.x;M+=T*q.y;ms+=trn(acc)*(q.x*bR+q.y*bM);}
      float mu=dot(dd,sd);float pR=.0597*(1.+mu*mu);float g=.78;float pM=.1194*((1.-g*g)*(1.+mu*mu))/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));
      vec3 c=(R*bR*pR+M*bM*pM)*24.; c+=ms*vec3(.20,.24,.30)*.62;
      // gentle grade: hold teal overhead and apricot at the rim
      float up=smoothstep(.02,.7,d.y); c*=mix(vec3(1.08,1.,.92),vec3(.72,1.02,1.06),up);
      if(d.y<0.)c=mix(c,vec3(.42,.40,.30)*.5,smoothstep(0.,-.35,d.y));
      gl_FragColor=vec4(c,1);}`, { sd: { value: sunDir } }).render(r, t);
  G.uSky.value = t.texture;
}
export function landPasses(r) {
  const fl = r.extensions.has('OES_texture_float_linear');
  const tab = new THREE.DataTexture(table, TN, 3, THREE.RGBAFormat, THREE.FloatType); tab.needsUpdate = true; G.uTab.value = tab;
  const opt = { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
  const a = new THREE.WebGLRenderTarget(MW, MH, opt), b = new THREE.WebGLRenderTarget(MW, MH, opt);
  const strips = (p, t) => { const n = 9; t.scissorTest = true; for (let i = 0; i < n; i++) { t.scissor.set(0, i * MH / n, MW, MH / n); p.render(r, t); r.getContext().flush(); } t.scissorTest = false; };
  const U = { uTab: G.uTab, src: { value: null } };
  const hp = new Pass(`varying vec2 vUv;uniform sampler2D uTab;
    float h21(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
    vec2 h22(vec2 p){vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));p3+=dot(p3,p3.yzx+33.33);return fract((p3.xx+p3.yz)*p3.zy);}
    float gn(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*f*(f*(f*6.-15.)+10.);
      #define D(a,b) dot(h22(i+vec2(a,b))*2.-1.,f-vec2(a,b))
      return mix(mix(D(0,0),D(1,0),u.x),mix(D(0,1),D(1,1),u.x),u.y)*1.5;}
    const mat2 rot=mat2(.8,.6,-.6,.8);
    float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*gn(p);p=rot*p*2.03+7.1;a*=.5;}return s;}
    float ridge(vec2 p){float s=0.,a=.5,w=1.;for(int i=0;i<6;i++){float n=1.-abs(gn(p));n*=n;s+=a*n*w;w=clamp(n*1.6,0.,1.);p=rot*p*2.07+3.7;a*=.5;}return s;}
    vec4 T(float z,int row){float f=clamp((z-(${Z0}.))/${Z1 - Z0}.*${TN}.-.5,0.,${TN - 1.01});int i=int(f);return mix(texelFetch(uTab,ivec2(i,row),0),texelFetch(uTab,ivec2(min(i+1,${TN - 1}),row),0),f-float(i));}
    float terr(float h,float s,float k){float i=floor(h/s),f=h/s-i;return (i+smoothstep(1.-k,1.,f))*s;}
    void main(){
      vec2 p=vec2(${X0}.,${Z0}.)+vUv*vec2(${X1 - X0}.,${Z1 - Z0}.);
      vec4 A=T(p.y,0),B=T(p.y,1),C=T(p.y,2);
      float n1=fbm(p/420.),n2=fbm(p/130.+5.),n3=fbm(p/38.+11.);
      float side=p.x-A.x; float d=abs(side)*mix(A.z,1.,.25);
      float hw=B.y*(1.+.42*n1*smoothstep(60.,300.,B.y))+n2*min(B.y*.35,46.)+n3*7.;
      float t=d-hw; float wh=B.z*(1.+.55*n1+.22*n2);
      float fall=max(B.z/B.w,8.);
      // cliffs climb in ledges
      float w=clamp(t/fall,0.,1.6); float w1=smoothstep(0.,.42,w)*.52+smoothstep(.62,.95,w)*.34+smoothstep(1.15,1.6,w)*.14;
      float wall=mix(smoothstep(0.,1.6,w),w1,smoothstep(1.5,3.,B.w));
      float mt=smoothstep(20.,1000.,t); float mount=ridge(p/760.+2.3)*C.x*1.5*mt;
      float flo=B.x+n2*5.*smoothstep(-30.,10.,B.x)*(1.-C.z)+n3*2.2*(1.-C.z)+smoothstep(-200.,0.,t)*8.*(1.-C.z);
      // plateau over the cave is rolling forest, not a table
      float plat=smoothstep(-4900.,-4990.,p.y)*smoothstep(-6090.,-5990.,p.y); flo+=plat*(n1*70.+n2*26.);
      float h=flo+wall*wh+mount;
      h+=(n2*13.+n3*4.)*smoothstep(0.,.5,w);
      float mask=0.;
      // the Thousand Basins
      if(C.z>0.){
        // every cell of a warped Voronoi is one pool, standing at its own level behind a raised lip
        vec2 wp=p+vec2(gn(p/58.),gn(p/58.+7.))*17.+vec2(gn(p/21.),gn(p/21.+3.))*4.; vec2 g=wp/vec2(58.,43.); vec2 ig=floor(g); float d1=9.,d2=9.; vec2 c1=vec2(0.),c2=vec2(0.);
        for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec2 c=ig+vec2(x,y);vec2 cp=c+.2+.6*h22(c+31.);float e=length((g-cp));if(e<d1){d2=d1;c2=c1;d1=e;c1=cp;}else if(e<d2){d2=e;c2=cp;}}
        float lvs[2]; for(int i=0;i<2;i++){vec2 cw=(i==0?c1:c2)*vec2(58.,43.); float t1=abs(cw.x-T(cw.y,0).x)-hw; lvs[i]=floor((T(cw.y,1).x+max(t1,-60.)*.22+gn(cw/210.)*20.)/3.5)*3.5;}
        float e=(d2-d1); float lv=mix((lvs[0]+lvs[1])*.5,lvs[0],smoothstep(0.,.075,e)); float lip=(1.-smoothstep(.10,.24,e))*2.6+(1.-smoothstep(.0,.08,e))*-1.4; float bowl=-smoothstep(.2,.7,e)*.6; float k=C.z*smoothstep(420.,150.,t);
        mask=k*(.5+.5*smoothstep(.17,.25,e)); h=mix(h,max(lv,2.2)+lip+bowl,k);
      }
      // karst spires
      if(C.y>.02){vec2 g=p/235.;vec2 ig=floor(g);float best=0.;
        for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec2 c=ig+vec2(x,y);vec2 rnd=h22(c+17.);vec2 cp=(c+.2+.6*rnd)*235.;vec4 CA=T(cp.y,0);float dc=abs(cp.x-CA.x);
          float e=h21(c+4.7);if(e>C.y*.72||dc<150.||length(cp-vec2(${HALO.x}.,${HALO.z}.))<470.&&abs(dc-${HALO.R}.)<130.||length(cp-vec2(${TREE.x}.,${TREE.z}.))<330.)continue;
          float R=26.+38.*h21(c+9.1),Hh=(70.+210.*h21(c+2.2))*smoothstep(110.,330.,dc)+38.;float r=length(p-cp)+n3*13.+n2*12.;
          float v=1.-smoothstep(R*.42,R*1.2,r);v=smoothstep(0.,1.,v);best=max(best,v*Hh*(1.+n3*.3));}
        h=max(h,h*.2+best-14.);}
      // ledges give cliffs their steps
      float cl=smoothstep(10.,60.,h)*(1.-C.z); h=mix(h,terr(h+n3*3.,21.,.55),cl*.55);
      // islet and roots under the Mother Tree
      {float r=length(p-vec2(${TREE.x}.,${TREE.z}.))+n2*22.; h=max(h,mix(-20.,30.,smoothstep(105.,20.,r))+n3*2.*smoothstep(140.,60.,r));}
      // the sinkhole
      {float r=length(p-vec2(${CENOTE.x}.,${CENOTE.z}.))+n2*20.+n3*8.; float k=smoothstep(${CENOTE.R}.,${CENOTE.R + 34}.,r);float k2=smoothstep(${CENOTE.R - 26}.,${CENOTE.R}.,r)*.38+smoothstep(${CENOTE.R + 8}.,${CENOTE.R + 30}.,r)*.62;
       h=mix(-26.+n3*3.,h,k2);}
      // the island ends
      float ed=smoothstep(1330.,1760.,abs(p.x)+n1*160.); h=mix(h,-75.,ed);
      gl_FragColor=vec4(h,0,0,mask);}`, U);
  hp.u.src.value = a.texture;
  const sp = new Pass(`varying vec2 vUv;uniform sampler2D src;uniform vec3 sd;uniform float tanE;
    vec2 px=1./vec2(${MW}.,${MH}.);
    float hh(vec2 m){vec2 u=vUv+m/vec2(${X1 - X0}.,${Z1 - Z0}.);if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return -90.;return textureLod(src,u,0.).r;}
    void main(){vec4 s=textureLod(src,vUv,0.);float h=max(s.r,0.);vec2 d=normalize(sd.xz);
      float sh=-100.;float t=7.;for(int i=0;i<90;i++){sh=max(sh,hh(d*t)-t*tanE);t*=1.045;t+=3.;}
      float vis=0.;for(int a=0;a<12;a++){float an=(float(a)+.5)/12.*6.2832;vec2 q=vec2(cos(an),sin(an));float m=0.;float r=6.;for(int i=0;i<11;i++){m=max(m,(hh(q*r)-h)/r);r*=1.55;}vis+=1.-m/sqrt(1.+m*m);}
      vis/=12.;
      gl_FragColor=vec4(s.r,sh,vis*vis*.55+vis*.45,s.a);}`, { src: { value: a.texture }, sd: { value: sunDir }, tanE: { value: Math.tan(SUN_EL) } });
  const ready = warm(r, hp, sp).catch(() => { });
  return async () => { await ready; strips(hp, a); strips(sp, b);
  H = new Float32Array(MW * MH * 4); r.readRenderTargetPixels(b, 0, 0, MW, MH, H);
  const mapT = { depthBuffer: false, type: fl ? THREE.FloatType : THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const A = new THREE.WebGLRenderTarget(MW, MH, mapT), B = new THREE.WebGLRenderTarget(MW, MH, { ...mapT, type: THREE.HalfFloatType });
  new Pass(`varying vec2 vUv;uniform sampler2D src;void main(){gl_FragColor=texture2D(src,vUv);}`, { src: { value: b.texture } }).render(r, A);
  new Pass(`varying vec2 vUv;uniform sampler2D src;vec2 e=1./vec2(${MW}.,${MH}.);float h(float x,float y){return textureLod(src,vUv+vec2(x,y)*e,0.).r;}
    void main(){float c=h(0.,0.);vec3 n=normalize(vec3(h(-1.,0.)-h(1.,0.),8.,h(0.,-1.)-h(0.,1.)));
      float cv=(h(-3.,0.)+h(3.,0.)+h(0.,-3.)+h(0.,3.))*.25-c;gl_FragColor=vec4(n.x,n.z,clamp(cv*.05+.5,0.,1.),n.y);}`, { src: { value: b.texture } }).render(r, B);
  a.dispose(); b.dispose(); G.uMapA.value = A.texture; G.uMapB.value = B.texture; r.setRenderTarget(null); };
}
const sx = MW / (X1 - X0), sz = MH / (Z1 - Z0);
function samp(x, z, c) {
  let u = (x - X0) * sx - .5, v = (z - Z0) * sz - .5;
  u = u < 0 ? 0 : u > MW - 1.01 ? MW - 1.01 : u; v = v < 0 ? 0 : v > MH - 1.01 ? MH - 1.01 : v;
  const i = u | 0, j = v | 0, a = u - i, b = v - j, k = (j * MW + i) * 4 + c, w = MW * 4;
  return (H[k] * (1 - a) + H[k + 4] * a) * (1 - b) + (H[k + w] * (1 - a) + H[k + w + 4] * a) * b;
}
export const ground = (x, z) => samp(x, z, 0);
export const shadowH = (x, z) => samp(x, z, 1);
export const maskAt = (x, z) => samp(x, z, 3);
export function groundN(x, z, out) { return out.set(ground(x - 4, z) - ground(x + 4, z), 8, ground(x, z - 4) - ground(x, z + 4)).normalize(); }
// approximate clearance to land: positive outside, honours the cave
export function clearance(x, y, z) {
  const c = caveSDF(x, y, z), h = ground(x, z);
  if (c < 0 && h > y - 6) return -c;
  if (y < h) return Math.max(y - h, c < 1e3 && c > 0 ? -c : -1e3);
  let d = y - h;
  for (const r of [5, 10, 18, 30]) {
    if (r > d) break;
    for (let a = 0; a < 8; a++) { const q = a * .7854, g = ground(x + Math.cos(q) * r, z + Math.sin(q) * r); if (g > y - 1) { d = r; break; } else { const e = Math.hypot(r, y - g); if (e < d) d = e; } }
  }
  return d;
}
