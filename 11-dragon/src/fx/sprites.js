// Grandes particules (feu + fumée, un seul appel de dessin trié arrière→avant). Simulation CPU en tableaux typés.
import { THREE, uni, GLSL_SKY, GLSL_FXDEPTH, NFIRE } from '../core.js';
export const MAX = 1000, ST = 16;
export const BB = /* glsl */`vec3 bb(float t){ t=clamp(t,0.,1.25); return vec3(1.,.035+.60*t*t,.003+.40*t*t*t*t*t)*(.012+1.7*t*t+10.6*t*t*t); }`; // corps noir de cinéma
const VS = /* glsl */`attribute vec4 i0,i1,i2,i3; ${GLSL_SKY}
#define NFIRE ${NFIRE}
uniform vec3 uMoonDir,uMoonCol,uSunCol,uAmbSky,uAmbGnd,uCamPos,uBoltCol,uDragV; uniform vec4 uFirePos[NFIRE],uBolt; uniform vec3 uFireCol[NFIRE];
varying vec4 vT; varying vec4 vA; varying vec4 vC; varying vec2 vZ; varying vec3 cR,cL,cU,cD,cF,cB,cH; varying float vHz;
void add(vec3 lv,vec3 rx,vec3 uy,vec3 c){ float x=dot(lv,rx),y=dot(lv,uy); cR+=c*max(x,0.); cL+=c*max(-x,0.); cU+=c*max(y,0.); cD+=c*max(-y,0.); cF+=c*max(lv.z,0.); cB+=c*max(-lv.z,0.); }
void main(){ vec3 vc=(viewMatrix*vec4(i0.xyz,1.)).xyz; float R=i0.w; gl_Position=vec4(2.,2.,2.,1.); float zf=-vc.z; if(zf<R*.15+1.) return;
  float st=length(i1.xyz); vec2 d; float hl=R;
  if(st>.01){ vec3 va=mat3(viewMatrix)*(i1.xyz/st); vec2 pr=va.xy-vc.xy/vc.z*va.z; float pl=length(pr); d=pl>1e-3?pr/pl:vec2(0.,1.); float k=smoothstep(0.,.35,pl); d=normalize(mix(vec2(sin(i1.w),cos(i1.w))*.4,d,k)+1e-4); hl=R*mix(1.,st,min(pl,1.)); } else d=vec2(sin(i1.w),cos(i1.w));
  float fl=fract(i2.y*.5)>.25?-1.:1.; vec3 rx=vec3(d.y,-d.x,0.),uy=vec3(d,0.); vec2 q=position.xy; vec3 p=vc+rx*q.x*R+uy*q.y*hl; gl_Position=projectionMatrix*vec4(p,1.);
  float kind=floor(i2.y*.25); float fr=clamp(i2.x,0.,30.999),f0=floor(fr); f0+=mod(kind,2.)*32.; vec2 uv=vec2(q.x*fl,q.y)*.49+.5; vec2 t0=vec2(mod(f0,8.),floor(f0/8.)); float f1=f0+1.; vec2 t1=vec2(mod(f1,8.),floor(f1/8.)); vT=vec4((t0+uv)/8.,(t1+uv)/8.); vA=vec4(fract(fr),i2.z,i2.w,kind<2.?0.:kind<4.?1.:2.); vC=i3; vZ=vec2(-p.z,R*.45);
  float dist=length(vc); vHz=exp(-dist*.00016*mix(1.6,.5,clamp(i0.y/700.,0.,1.)*.5+clamp(uCamPos.y/700.,0.,1.)*.5)); vec3 wd=normalize(i0.xyz-uCamPos); cH=skyColor(normalize(vec3(wd.x,max(wd.y,.015),wd.z)))*(1.-vHz)*.92;
  vA.y*=smoothstep(R*.25+1.5,R*.9+9.,zf);                                                     bool mk=fract(i2.y)>.25; if(vA.w>.5&&vA.w<1.5||mk) vA.y*=smoothstep(12.,42.+R*.35,length(vc)); // jamais collé à la caméra, ni noyé dans le nuage
  if((vA.w>.5||mk)&&zf-R*.7<uDragV.z){ vec2 o=p.xy/p.z-vc.xy/vc.z; vec2 e=vc.xy/vc.z-uDragV.xy/-uDragV.z; vA.y*=mix(.13,1.,max(smoothstep(.0,.6,length(e)-R/max(zf,4.)*.6),smoothstep(-R*.7,R*.5,zf-uDragV.z))); }  // ni devant le dragon
  cR=cL=cU=cD=cF=cB=vec3(0.); if(vA.w<.5) return; mat3 V=mat3(viewMatrix);
  add(V*uMoonDir,rx,uy,uMoonCol); add(V*uSunDir,rx,uy,uSunCol); add(V*uFlashDir,rx,uy,vec3(.6,.7,1.)*uFlash*.5);
  for(int i=0;i<NFIRE;i++){ vec3 l=uFirePos[i].xyz-i0.xyz; float W=uFirePos[i].w,d2=dot(l,l); if(d2>W*W) continue; float D=sqrt(d2),x=D/W; float at=(1.-x*x); at*=at/(1.+x*x*(i<5?48.:34.)); vec3 L=l/max(D,.1); add(V*L,rx,uy,uFireCol[i]*at*(i<5?1.9*exp(-D*.011)+.05:.95)); }
  { vec3 l=uBolt.xyz-i0.xyz; float D=length(l); add(V*(l/max(D,.1)),rx,uy,uBoltCol*uBolt.w/(1.+D*D*.0011)); }
  vec3 up=V*vec3(0.,1.,0.); cU+=uAmbSky*(.6+.5*up.y); cR+=uAmbSky*.5; cL+=uAmbSky*.5; cD+=uAmbGnd; cF+=(uAmbSky+uAmbGnd)*.45; }`;
const FS = /* glsl */`uniform sampler2D tFire,tSmoke; ${GLSL_FXDEPTH} ${BB}
varying vec4 vT; varying vec4 vA; varying vec4 vC; varying vec2 vZ; varying vec3 cR,cL,cU,cD,cF,cB,cH; varying float vHz;
void main(){ float sf=softFade(vZ.x,vZ.y); if(sf<=0.) discard;
  if(vA.w<.5){ vec4 m=mix(texture2D(tFire,vT.xy),texture2D(tFire,vT.zw),vA.x); float e=clamp((m.r-vA.z)/max(1.-vA.z,.05),0.,1.); e*=e*e*(1.9-.9*e)+.12; float T=m.g*vC.x; vec3 c=mix(bb(T),vec3(.25,.65,1.)*(.3+4.*T*T*T),vC.w)*e*vC.y; float so=m.b*vC.z*(1.-vA.z); float a=clamp(e*.62+so,0.,1.)*vA.y*sf; gl_FragColor=vec4(c*vA.y*sf*vHz,a); return; }
  if(vA.w>1.5){ float m=mix(texture2D(tFire,vT.xy).r,texture2D(tFire,vT.zw).r,vA.x); float d=clamp((m-vA.z)/max(1.-vA.z,.05),0.,1.); d*=d*(1.7-.7*d); float a=d*vA.y*sf; if(a<.004) discard; vec3 c=vC.rgb*(cF*.55+cU*.6+(cR+cL)*.42+cD*.5+cB*.8)*(.45+.75*d)+bb(.34+.42*d)*vC.w; gl_FragColor=vec4((c*vHz+cH)*a,a); return; } // lambeaux : embruns, givre, brume, fumerolles
  vec4 m=mix(texture2D(tSmoke,vT.xy),texture2D(tSmoke,vT.zw),vA.x); float d=clamp((m.r-vA.z)/.45,0.,1.); float a=d*vA.y*sf; if(a<.004) discard; float mean=(m.b+m.a)*.5,df=(m.g-.5); float r=clamp(mean+df,0.,1.),l=clamp(mean-df,0.,1.);
  vec3 c=vC.rgb*(cR*r+cL*l+cU*m.b+cD*m.a+cF*(.12+.88*mean*mean)*.6+cB*exp(-d*2.6)*.8); c+=bb(.30+.45*m.a)*vC.w*m.a*m.a; gl_FragColor=vec4((c*vHz+cH)*a,a); }`;
export function createSprites(ctx, atlas) {
  const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(MAX * ST), ST).setUsage(THREE.DynamicDrawUsage), g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (let i = 0; i < 4; i++) g.setAttribute('i' + i, new THREE.InterleavedBufferAttribute(buf, 4, i * 4));
  const u = uni({ tFire: { value: atlas.flame }, tSmoke: { value: atlas.smoke }, uBolt: { value: new THREE.Vector4() }, uBoltCol: { value: new THREE.Vector3(5, 6, 11) }, uDragV: { value: new THREE.Vector3(0, 0, 0) } });
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.name = 'fx-sprites'; ctx.fxScene.add(mesh);
  // --- pile de particules : F champs par particule ---
  const F = 20, P = new Float32Array(MAX * F); let n = 0; const key = new Float32Array(MAX), cnt = new Uint16Array(513), ord = new Uint16Array(MAX), tmp = new Float32Array(MAX * ST), O = new Float32Array(ST);
  // 0-2 pos 3-5 vel 6 âge 7 vie 8 taille0 9 taille1 10 type 11 graine 12 rot 13 vrille 14 a 15 b 16 c 17 d 18 variante 19 libre
  const spawn = (type, x, y, z, vx, vy, vz, life, s0, s1, rnd, a = 0, b = 0, c = 0, d = 0) => { if (n >= (type === 0 || type === 1 || type === 5 ? 900 : 760)) return -1; const o = n++ * F; P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = vx; P[o + 4] = vy; P[o + 5] = vz; P[o + 6] = 0; P[o + 7] = life; P[o + 8] = s0; P[o + 9] = s1; P[o + 10] = type; const r = rnd(); P[o + 11] = r; P[o + 12] = r * 6.283; P[o + 13] = (rnd() - .5) * .5; P[o + 14] = a; P[o + 15] = b; P[o + 16] = c; P[o + 17] = d; P[o + 18] = Math.floor(rnd() * 4); P[o + 19] = 0; return o; };
  const cv = new THREE.Vector3();
  function commit(count) { // tri par seaux sur la profondeur, écriture triée
    const e = ctx.camera.matrixWorldInverse.elements, A = buf.array; let mx = 1; for (let i = 0; i < count; i++) { const o = i * ST, z = -(e[2] * tmp[o] + e[6] * tmp[o + 1] + e[10] * tmp[o + 2] + e[14]); key[i] = z; if (z > mx) mx = z; }
    cnt.fill(0); const L = 511 / Math.log(1 + mx); for (let i = 0; i < count; i++) { const k = key[i] > 0 ? 511 - Math.log(1 + key[i]) * L | 0 : 511; key[i] = k; cnt[k + 1]++; } for (let i = 1; i < 513; i++) cnt[i] += cnt[i - 1]; for (let i = 0; i < count; i++) ord[cnt[key[i]]++] = i;
    for (let i = 0; i < count; i++) { const s = ord[i] * ST, t = i * ST; for (let k = 0; k < ST; k++) A[t + k] = tmp[s + k]; }
    g.instanceCount = count; mesh.visible = count > 0; buf.clearUpdateRanges(); buf.addUpdateRange(0, count * ST); buf.needsUpdate = true;
    cv.copy(ctx.state.dragon.pos).applyMatrix4(ctx.camera.matrixWorldInverse); u.uDragV.value.set(cv.x, cv.y, -cv.z);
  }
  return { P, F, tmp, spawn, commit, u, mesh, get n() { return n; }, set n(v) { n = v; }, kill(i) { n--; if (i !== n) P.copyWithin(i * F, n * F, n * F + F); } };
}
