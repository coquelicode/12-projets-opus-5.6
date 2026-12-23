// Atlas générés au démarrage sur le GPU : flammes (nappes de combustion 3D marchées), fumées (densité + éclairage directionnel), croûte de lave.
import { THREE, U, makeRng } from '../core.js';
const DBG = 0;
const VS = `uniform vec2 uRow; varying vec2 vUv; void main(){ vUv=vec2(uv.x,mix(uRow.x,uRow.y,uv.y)); gl_Position=vec4(position.x,vUv.y*2.-1.,0.,1.); }`;
const N3 = /* glsl */`precision highp sampler3D; uniform sampler3D tN3; varying vec2 vUv;
vec4 N(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return textureLod(tN3,(i+f+.5)/32.,0.); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void tile(out vec2 q,out float age,out float seq){ vec2 g=vUv*8.; vec2 c=floor(g); q=fract(g)*2.-1.; float f=c.x+c.y*8.; seq=floor(f/32.); age=(f-seq*32.)/31.; }`;
// Flamme : on intègre la LUMIÈRE émise par la surface stœchiométrique d'un champ de mélange turbulent → nappes repliées, filaments, trous.
const FLAME = N3 + /* glsl */`
float Z(vec3 p,float a,float s){ float fil=mix(.62,.40,s); vec3 q=p*vec3(1.,fil,1.); vec3 o=vec3(3.1+s*11.,-a*1.9+s*5.,7.7+a*.35);
  vec3 w=N(q*1.55+o).xyz-N(o).xyz*.8-.1; w+=.62*(N(q*3.3+w*1.5+o*1.6+4.).yzx-.5); w+=.36*(N(q*6.9+w*2.1+o*2.5+9.).zxy-.5); w+=.23*(N(q*14.+w*3.1+o*3.6).xzy-.5); w+=.12*(N(q*27.+w*4.+o*4.4).yxz-.5);
  float amp=mix(.80,1.35,smoothstep(0.,.7,a)); vec3 P=p+w*vec3(.92,1.05,.92)*amp; P.y+=.10*a; float ta=s>.5?1.+.38*P.y:1.+.12*P.y; // variante 1 : langue effilée
  float r=length(P*vec3(1.28*ta,mix(.98,.86,s),1.28*ta)); float R=mix(.50,.72,smoothstep(0.,.45,a)); float z=1.-r/R+(N(q*vec3(4.6,2.0,4.6)+w*2.4+o*1.9+13.).w-.5)*mix(.55,.85,s)+(N(q*vec3(10.,4.2,10.)+w*3.5+o*2.9+17.).x-.5)*.38; z-=smoothstep(.30,1.,a)*(.16+.75*N(q*2.1+o+20.).w); float e=length(p+w*.32); return z-smoothstep(.66,1.02,e)*1.2-smoothstep(.86,1.,length(p))*1.; }
void main(){ vec2 q; float a,s; tile(q,a,s); float env=smoothstep(.99,.80,max(abs(q.x),abs(q.y))); if(env<=0.||dot(q,q)>1.7){ gl_FragColor=vec4(0.); return; }
  const int M=48; float ds=2./float(M),j=ign(gl_FragCoord.xy); float E=0.,TE=0.,A=1.,S=0.; float fade=1.-smoothstep(.72,1.,a)*.55;
  for(int i=0;i<M;i++){ float z=-1.+(float(i)+j)*ds; vec3 p=vec3(q,z); if(dot(p,p)>1.35) continue; float m=Z(p,a,s); if(m<-.3) continue;
    float sh=exp(-pow((m-.09)/.062,2.)), sh2=exp(-pow((m-.34)/.07,2.)), core=smoothstep(.16,.62,m); float e=sh*3.4+sh2*2.8*(1.-a*.5)+core*1.9*(1.-a*.7); float t=mix(.50,1.,smoothstep(.02,.42,m)); float soot=smoothstep(-.28,.0,m)*smoothstep(.12,.0,m)*(.35+a*1.3);
    e*=fade; E+=A*e*ds; TE+=A*e*t*ds; S+=A*soot*ds; A*=exp(-(e*.42+soot*1.4)*ds); }
  float T=TE/max(E,1e-4); float I=1.-exp(-E*.95); gl_FragColor=vec4(I*env,T,clamp(1.-exp(-S*2.6),0.,1.)*env,1.); }`;
// Fumée : densité rongée par du bruit déformé + transmittance vers droite/gauche, haut, bas (éclairage directionnel précalculé).
const SMOKE = N3 + /* glsl */`
float D(vec3 p,float a,float s,bool fine){ vec3 o=vec3(1.7+s*13.,-a*1.1+s*3.,2.+a*.5); vec3 w=N(p*1.35+o).xyz-N(o).xyz*.8-.1; vec4 n=N(p*3.5+w*1.7+o*1.4+5.); w+=.6*(n.yzx-.5);
  vec3 P=p+w*mix(.85,1.45,s)*mix(.7,1.15,a); float r=length(P*vec3(1.,mix(1.05,.95,s),1.)); float R=mix(.60,.86,smoothstep(0.,.6,a));
  float b=1.-abs(n.w*2.-1.); float d=1.-r/R+(b-.55)*mix(.50,.22,s);
  if(fine){ vec4 f=N(p*6.3+w*2.4+o*2.2); d+=((1.-abs(f.x*2.-1.))-.5)*mix(.46,.42,s); f=N(p*12.7+w*4.+o*3.1); d+=(mix(1.-abs(f.y*2.-1.),f.y,s)-.5)*mix(.34,.40,s); f=N(p*29.+w*6.+o*4.); d+=(f.z-.5)*.17; }
  d-=smoothstep(.25,1.,a)*(.10+.62*N(p*2.2+w*2.+o+31.).x); d-=smoothstep(.66,1.02,length(p+w*.3))*1.1+smoothstep(.86,1.,length(p)); return clamp(d*mix(6.5,4.2,s),0.,1.); }
void main(){ vec2 q; float a,s; tile(q,a,s); float env=smoothstep(.99,.80,max(abs(q.x),abs(q.y))); if(env<=0.||dot(q,q)>1.6){ gl_FragColor=vec4(0.,.5,.5,.5); return; }
  const int M=38; float ds=2./float(M),j=ign(gl_FragCoord.xy); float T=1.; vec4 L=vec4(0.); float W=0.; float k=mix(8.5,5.,s)*mix(1.,.62,a);
  for(int i=0;i<M;i++){ float z=1.-(float(i)+j)*ds; vec3 p=vec3(q,z); if(dot(p,p)>1.3) continue; float d=D(p,a,s,true); if(d<.01) continue; float al=1.-exp(-d*k*ds); vec4 t=vec4(0.);
    for(int m=0;m<12;m++){ int c=m/3,e=m-c*3; float h=e==0?.055:e==1?.15:.36, wt=e==0?.11:e==1?.17:.20; vec4 ax=vec4(c==0,c==1,c==2,c==3); vec3 o=vec3(ax.x-ax.y,ax.z-ax.w,0.)*h; t+=ax*(wt*D(p+o,a,s,e<2)); }
    L+=T*al*exp(-t*5.2); W+=T*al; T*=1.-al; if(T<.02) break; }
  L/=max(W,1e-3); gl_FragColor=vec4((1.-T)*env,.5+.5*(L.x-L.y),L.z,L.w); }`;
// Croûte de lave répétable : R distance au bord de plaque, G teinte de plaque, B craquelures fines, A relief
const LAVA = /* glsl */`varying vec2 vUv; uniform sampler2D tNoise;
vec2 h2(vec2 p,float P){ p=mod(p,P); vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.xx+a.yz)*a.zy); }
vec2 vor(vec2 x,float P){ vec2 n=floor(x),f=fract(x),mg,mr; float md=9.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j),o=h2(n+g,P)*.9+.05,r=g+o-f; float d=dot(r,r); if(d<md){ md=d; mr=r; mg=g; } }
  float id=h2(n+mg,P).x; md=9.; for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec2 g=mg+vec2(i,j),o=h2(n+g,P)*.9+.05,r=g+o-f; if(dot(mr-r,mr-r)>1e-5) md=min(md,dot(.5*(mr+r),normalize(r-mr))); } return vec2(md,id); }
void main(){ vec2 u=vUv; vec4 n=texture2D(tNoise,u*2.),n2=texture2D(tNoise,u*5.+.3); vec2 w=(n.ra-.5)*.055+(n2.ar-.5)*.028; vec2 a=vor((u+w)*7.,7.),b=vor((u+w*1.4)*23.,23.); float rip=sin((u.y*2.+n.r*1.7+a.y*3.)*6.2832*9.)*.5+.5;
  gl_FragColor=vec4(clamp(a.x*2.,0.,1.),a.y,clamp(b.x*2.,0.,1.),clamp(n2.a*.6+rip*.25+n.a*.2,0.,1.)); }`;
export function createAtlases(renderer) {
  const r = makeRng(91), n = 32 ** 3 * 4, d = new Uint8Array(n); for (let i = 0; i < n; i++) d[i] = r() * 255;
  const t3 = new THREE.Data3DTexture(d, 32, 32, 32); t3.minFilter = t3.magFilter = THREE.LinearFilter; t3.wrapS = t3.wrapT = t3.wrapR = THREE.RepeatWrapping; t3.needsUpdate = true;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); q.frustumCulled = false; sc.add(q);
  // les trois programmes se compilent en parallèle (c'est la compilation qui coûte, pas le calcul)
  const mats = new Map(), pre = new THREE.Scene(); for (const fs of [FLAME, SMOKE, LAVA]) { const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: { uRow: { value: new THREE.Vector2() }, tN3: { value: t3 }, tNoise: U.tNoise }, depthTest: false, depthWrite: false, blending: THREE.NoBlending }); mats.set(fs, m); pre.add(new THREE.Mesh(q.geometry, m)); }
  const rt0 = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); renderer.setRenderTarget(rt0); renderer.compile(pre, cam); renderer.setRenderTarget(null); rt0.dispose();
  const px = new Uint8Array(4), bake = (fs, size, rows, wrap) => {
    const rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); rt.texture.anisotropy = wrap ? 8 : 2; if (wrap) rt.texture.wrapS = rt.texture.wrapT = THREE.RepeatWrapping;
    const m = mats.get(fs); q.material = m;
    for (let i = 0; i < rows; i++) { if (i === rows - 1) rt.texture.generateMipmaps = true; m.uniforms.uRow.value.set(i / rows, (i + 1) / rows); renderer.setRenderTarget(rt); renderer.render(sc, cam); if (DBG) { renderer.getContext().readPixels(0, 0, 1, 1, 6408, 5121, px); (bake.t ||= []).push(performance.now()); } } m.dispose(); return rt.texture;
  };
  const ac = renderer.autoClear; renderer.autoClear = false; const t = bake.t = [performance.now()], mark = v => { if (DBG) { renderer.getContext().readPixels(0, 0, 1, 1, 6408, 5121, px); t.push(performance.now()); } return v; }; const out = { flame: mark(bake(FLAME, 2048, 8)), smoke: mark(bake(SMOKE, 1536, 8)), lava: mark(bake(LAVA, 1024, 1, true)), t }; renderer.setRenderTarget(null); renderer.autoClear = ac; t3.dispose(); return out;
}
