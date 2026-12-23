import * as THREE from 'three';
import { fsPass, rt, rng, U, LIGHT } from './common.js';
const N = 512, G = 9.81;
export const LS = [431, 67.3, 9.7]; const BAND = [[0, .33], [.33, 2.3], [2.3, 1e9]];
const LAMBDA = [1.38, 1.36, 1.0];
const L_ = LS.map(x => x.toFixed(3));
// ---------- forme de la coque, partagée entre la géométrie, la physique et le masque d'eau ----------
export const HULL = /* glsl */`
float hB(float u){return .88*(u>.42?1.-pow(abs((u-.42)/.58),2.4):1.-.40*pow((.42-u)/.42,2.));}
float hG(float u){return .44+.38*pow(max(0.,(u-.35)/.65),2.)+.11*pow(max(0.,(.35-u)/.35),2.);}
float hK(float u){return -.27+.42*pow(max(0.,(u-.72)/.28),2.2)+.07*pow(max(0.,(.25-u)/.25),2.);}
float hU(vec3 q){float u=clamp((q.x+2.8)/5.6,0.,1.);float t=clamp((q.y-hK(u))/(hG(u)-hK(u)),0.,1.);return clamp((q.x-.38*t*smoothstep(.62,1.,u)+2.8)/5.6,-.02,1.02);}
float hW(vec3 q){float u=clamp(hU(q),0.,1.);float t=clamp((q.y-hK(u))/(hG(u)-hK(u)),0.,1.);return hB(u)*pow(t,mix(.40,.85,smoothstep(.5,1.,u)));}
`;
const DISP = /* glsl */`
uniform sampler2D uD0,uD1,uD2;uniform vec4 uHA,uHB,uHC;
// vague scélérate : uHA = dir.xy, position, hauteur ; uHB = front, dos, déferlement, courbure ; uHC = centre, largeur, graine, creux
float heroS(vec2 p,out float A){vec2 d=uHA.xy;float c=dot(p,vec2(-d.y,d.x))-uHC.x,s=dot(p,d)-uHA.z+uHB.w*c*c+2.6*sin(c*.045+uHC.z)+1.1*sin(c*.13+uHC.z*2.);
  A=uHA.w*exp(-pow(abs(c)/uHC.y,3.))*(1.+.10*sin(c*.062+uHC.z*3.)+.06*sin(c*.17+uHC.z));return s;}
float heroP(float s){return exp(-pow(abs(s/(s>0.?uHB.x:uHB.y)),1.75));}
vec3 hero(vec2 p){if(uHA.w<.01)return vec3(0.);float A;float s=heroS(p,A);float f=heroP(s);float q=(s-2.3*uHB.x)/(1.35*uHB.x);
  float y=A*(f-uHC.w*exp(-q*q));float fw=uHB.z*A*pow(f,2.4);return vec3(uHA.x*fw,y,uHA.y*fw);}
`;
export const DISPLACE = DISP + /* glsl */`vec3 oceanD(vec2 p,float l0,float l1,float l2){return textureLod(uD0,p/${L_[0]},l0).xyz+textureLod(uD1,p/${L_[1]},l1).xyz+(l2<8.?textureLod(uD2,p/${L_[2]},l2).xyz:vec3(0.))+hero(p);}`;
const gaussR = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2831853 * r());
const lgC = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, .1208650973866179e-2, -.5395239384953e-5];
const lg = x => { let y = x, t = x + 5.5; t -= (x + .5) * Math.log(t); let s = 1.000000000190015; for (const c of lgC) s += c / ++y; return -t + Math.log(2.5066282746310005 * s / x); };

export class Ocean {
  constructor(r, foamTex, wind = { speed: 21, fetch: 420000, dir: Math.PI / 2 + .18, gain: [1.12, 1.32, 1.15] }) {
    this.r = r; this.wind = wind; const fl = { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
    this.h0 = LS.map((L, c) => this.spectrum(L, BAND[c], 900 + c * 13, wind, wind.gain[c]));
    this.ping = [0, 1].map(() => rt(N, N, { ...fl, count: 2 }));
    this.out = LS.map(() => { const t = rt(N, N, { count: 2, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); t.textures.forEach(x => { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; }); return t; });
    this.foam = [0, 1].map(() => [0, 1].map(() => { const t = rt(N, N, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); t.texture.wrapS = t.texture.wrapT = THREE.RepeatWrapping; t.texture.anisotropy = 8; return t; })); this.fi = 0;
    const MRT = `layout(location=0) out vec4 A;layout(location=1) out vec4 B;`;
    this.evo = fsPass(`${MRT}uniform sampler2D H;uniform float t,dk,lam;vec2 cm(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}
      void main(){ivec2 i=ivec2(gl_FragCoord.xy);vec2 n=vec2(i);n-=step(256.,n)*512.;vec2 k=n*dk;float kl=length(k);vec4 h0=texelFetch(H,i,0);float w=sqrt(9.81*kl);w=mod(w*t,6.28318530718);vec2 e=vec2(cos(w),sin(w));
      vec2 h=cm(h0.xy,e)+cm(h0.zw,vec2(e.x,-e.y));float ik=kl>0.?lam/kl:0.;vec2 ih=vec2(-h.y,h.x);
      #define PK(a,b) vec2(a.x-b.y,a.y+b.x)
      vec2 Dx=ih*k.x*ik,Dz=ih*k.y*ik,hx=ih*k.x,hz=ih*k.y,xx=-h*k.x*k.x*ik,zz=-h*k.y*k.y*ik,xz=-h*k.x*k.y*ik;
      A=vec4(PK(h,Dx),PK(Dz,hx));B=vec4(PK(hz,xx),PK(zz,xz));}`, { H: { value: null }, t: { value: 0 }, dk: { value: 0 }, lam: { value: 1 } });
    this.fft = fsPass(`${MRT}uniform sampler2D a,b;uniform int S,V;vec4 cm(vec4 p,vec2 w){return vec4(p.x*w.x-p.y*w.y,p.x*w.y+p.y*w.x,p.z*w.x-p.w*w.y,p.z*w.y+p.w*w.x);}
      void main(){ivec2 i=ivec2(gl_FragCoord.xy);int x=V==0?i.x:i.y;int h=S/2;int e=(x/S)*h+x%h,o=e+256;ivec2 E=V==0?ivec2(e,i.y):ivec2(i.x,e),D=V==0?ivec2(o,i.y):ivec2(i.x,o);float an=6.28318530718*float(x%S)/float(S);vec2 w=vec2(cos(an),sin(an));
      A=texelFetch(a,E,0)+cm(texelFetch(a,D,0),w);B=texelFetch(b,E,0)+cm(texelFetch(b,D,0),w);}`, { a: { value: null }, b: { value: null }, S: { value: 2 }, V: { value: 0 } });
    this.pack = fsPass(`${MRT}uniform sampler2D a,b;uniform float am;void main(){ivec2 i=ivec2(gl_FragCoord.xy);vec4 p=texelFetch(a,i,0)*am,q=texelFetch(b,i,0)*am;A=vec4(p.y,p.x,p.z,q.w);B=vec4(p.w,q.x,q.y,q.z);}`, { am: { value: 1 }, a: { value: null }, b: { value: null } });
    // écume : r = fraîche (déferlement), g = résiduelle (dentelle), accumulée dans l'espace des vagues
    this.fo = fsPass(`uniform sampler2D P,D,E;uniform float dt,th,sc;uniform vec2 dec;void main(){vec2 px=vec2(1./512.);vec4 o=texture(P,vUv);vec4 bl=(texture(P,vUv+vec2(px.x,0.))+texture(P,vUv-vec2(px.x,0.))+texture(P,vUv+vec2(0.,px.y))+texture(P,vUv-vec2(0.,px.y)))*.25;
      o=mix(o,bl,min(.5,dt*3.));float xz=texture(D,vUv).a;vec4 e=texture(E,vUv);float J=(1.+e.z)*(1.+e.w)-xz*xz;float in0=clamp((th-J)*sc,0.,1.);
      float r=max(o.r*exp(-dt/dec.x),in0);float g=clamp(max(o.g*exp(-dt/dec.y),r*.92),0.,1.);O=vec4(r,g,0.,1.);}`, { P: { value: null }, D: { value: null }, E: { value: null }, dt: { value: 0 }, th: { value: .6 }, sc: { value: 2 }, dec: { value: new THREE.Vector2(.9, 7) } });
    const u = this.u = { ...U, uD0: { value: this.out[0].textures[0] }, uD1: { value: this.out[1].textures[0] }, uD2: { value: this.out[2].textures[0] }, uG0: { value: this.out[0].textures[1] }, uG1: { value: this.out[1].textures[1] }, uG2: { value: this.out[2].textures[1] },
      uF0: { value: null }, uF1: { value: null }, uLace: { value: foamTex }, uHA: { value: new THREE.Vector4(0, 1, 0, 0) }, uHB: { value: new THREE.Vector4(14, 30, .5, .001) }, uHC: { value: new THREE.Vector4(0, 120, 0, .2) },
      uFan: { value: new THREE.Vector4() }, uBInv: { value: new THREE.Matrix4() }, uBoatOn: { value: 1 }, uScene: { value: null }, uDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2(.08, 6000) }, uVP: { value: new THREE.Matrix4() },
      uClar: { value: 1 }, uFoamK: { value: 1 }, uRing: { value: [...Array(10)].map(() => new THREE.Vector4(0, 0, 1, 0)) }, uGlow: { value: new THREE.Vector4() }, uSea: { value: new THREE.Vector4(1, 1, 1, 0) } };
    this.probeN = 32; this.pt = new THREE.DataTexture(new Float32Array(this.probeN * 4), this.probeN, 1, THREE.RGBAFormat, THREE.FloatType); this.prt = rt(this.probeN, 1, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.pbuf = new Float32Array(this.probeN * 4);
    this.probe = fsPass(`uniform sampler2D Q;${DISPLACE}void main(){vec4 q=texelFetch(Q,ivec2(gl_FragCoord.x,0),0);vec2 p=q.xy;if(q.z<.5)for(int k=0;k<6;k++)p=mix(p,q.xy-oceanD(p,0.,0.,9.).xz,.8);vec3 d=oceanD(p,0.,0.,9.);O=vec4(d.y,d.x,d.z,1.);}`, { ...u, Q: { value: this.pt } });
    this.mesh = this.build(u);
  }
  spectrum(L, [k0, k1], seed, wind, gain) {
    const r = rng(seed), n2 = N * N, hr = new Float32Array(n2), hi = new Float32Array(n2), D = new Float32Array(n2 * 4), dk = 2 * Math.PI / L, u = wind.speed, wp = 22 * Math.pow(G * G / (u * wind.fetch), 1 / 3), al = .076 * Math.pow(u * u / (wind.fetch * G), .22);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, kx = (x < N / 2 ? x : x - N) * dk, kz = (y < N / 2 ? y : y - N) * dk, k = Math.hypot(kx, kz), g1 = gaussR(r), g2 = gaussR(r); if (k < k0 || k >= k1 || k === 0 || x === N / 2 || y === N / 2) continue;
      const w = Math.sqrt(G * k), sg = w <= wp ? .07 : .09, gm = Math.pow(3.3, Math.exp(-((w - wp) ** 2) / (2 * sg * sg * wp * wp))), S = al * G * G / Math.pow(w, 5) * Math.exp(-1.25 * Math.pow(wp / w, 4)) * gm;
      const th = Math.atan2(kz, kx) - wind.dir - Math.PI, s = w < wp ? 10 : Math.max(1.3, 10 * Math.pow(w / wp, -1.7)), nr = Math.pow(2, 2 * s - 1) / Math.PI * Math.exp(2 * lg(s + 1) - lg(2 * s + 1));
      const A = Math.sqrt(S * nr * Math.pow(Math.abs(Math.cos(th / 2)), 2 * s) * .5 * Math.sqrt(G / k) / k * dk * dk * Math.exp(-k * k * 9e-5)) * gain; hr[i] = g1 * A * Math.SQRT1_2; hi[i] = g2 * A * Math.SQRT1_2;
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, j = ((N - y) % N) * N + (N - x) % N; D[i * 4] = hr[i]; D[i * 4 + 1] = hi[i]; D[i * 4 + 2] = hr[j]; D[i * 4 + 3] = -hi[j]; }
    const t = new THREE.DataTexture(D, N, N, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
  }
  update(t, cs = 3) {
    for (let c = 0; c < cs; c++) {
      let a = 0; const P = this.ping, f = this.fft.u; this.evo.u.H.value = this.h0[c]; this.evo.u.t.value = t; this.evo.u.dk.value = 2 * Math.PI / LS[c]; this.evo.u.lam.value = LAMBDA[c]; this.evo.draw(this.r, P[0]);
      for (let v = 0; v < 2; v++) for (let S = 2; S <= N; S <<= 1) { f.a.value = P[a].textures[0]; f.b.value = P[a].textures[1]; f.S.value = S; f.V.value = v; this.fft.draw(this.r, P[a ^ 1]); a ^= 1; }
      this.pack.u.a.value = P[a].textures[0]; this.pack.u.b.value = P[a].textures[1]; this.pack.draw(this.r, this.out[c]);
    }
  }
  stepFoam(dt, reset) {
    const n = this.fi ^ 1, u = this.fo.u; for (let c = 0; c < 2; c++) { u.P.value = this.foam[c][this.fi].texture; u.D.value = this.out[c].textures[0]; u.E.value = this.out[c].textures[1]; u.dt.value = reset ? 1e4 : dt; u.th.value = [.62, .56][c]; u.sc.value = [2.8, 1.9][c]; u.dec.value.set(...[[1.1, 8], [.6, 4.2]][c]); this.fo.draw(this.r, this.foam[c][n]); }
    this.fi = n; this.u.uF0.value = this.foam[0][n].texture; this.u.uF1.value = this.foam[1][n].texture;
  }
  heights(pts) { // [x,z,mode] -> [h,dx,dz] ; mode 1 = coordonnée étiquette
    const d = this.pt.image.data; pts.forEach((p, i) => { d[i * 4] = p[0]; d[i * 4 + 1] = p[1]; d[i * 4 + 2] = p[2] || 0; }); this.pt.needsUpdate = true; this.probe.draw(this.r, this.prt); this.r.readRenderTargetPixels(this.prt, 0, 0, this.probeN, 1, this.pbuf); return pts.map((_, i) => [this.pbuf[i * 4], this.pbuf[i * 4 + 1], this.pbuf[i * 4 + 2]]);
  }
  build(u) {
    const NA = 860, NR = 1250, pos = new Float32Array((NA + 1) * (NR + 1) * 3), idx = new Uint32Array(NA * NR * 6); let o = 0;
    for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) { pos[o++] = i / NA * 2 - 1; pos[o++] = j / NR; pos[o++] = 0; } o = 0;
    for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1; idx[o++] = a; idx[o++] = b; idx[o++] = c; idx[o++] = b; idx[o++] = d; idx[o++] = c; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side: THREE.DoubleSide, vertexShader: /* glsl */`precision highp float;precision highp sampler2D;
      uniform vec4 uFan;uniform mat4 uBInv;uniform float uBoatOn;out vec2 vXZ;out vec3 vW;${HULL}${DISPLACE}
      void main(){ float r=2.*pow(2600.,position.y);float a=uFan.z+position.x*uFan.w;vec2 p=uFan.xy+vec2(cos(a),sin(a))*r;float sp=max(r*uFan.w/430.,r*.0063);
        vec3 D=oceanD(p,max(0.,log2(sp*512./${L_[0]})),max(0.,log2(sp*512./${L_[1]})),max(0.,log2(sp*512./${L_[2]})));vec3 w=vec3(p.x+D.x,D.y,p.y+D.z);
        // l'eau est déplacée par la coque : elle ne dépasse jamais le plat-bord
        vec3 q=(uBInv*vec4(w,1.)).xyz;float e=length(vec2(max(abs(q.x)-2.9,0.),max(abs(q.z)-.85,0.)));if(uBoatOn>.5&&e<4.){float uu=clamp((q.x+2.8)/5.6,0.,1.);float lim=hG(uu)-.17+e*.5+e*e*.75;float k=.22;float hh=max(k-abs(q.y-lim),0.)/k;float ny=min(q.y,lim)-hh*hh*k*.25;w.y-=q.y-ny;}
        vXZ=p;vW=w;{vec4 far=vec4(vW,1.);far.y+=max(cameraPosition.y,0.)*smoothstep(1800.,5000.,r);gl_Position=projectionMatrix*viewMatrix*far;} }`,
      fragmentShader: /* glsl */`precision highp float;precision highp sampler2D;precision highp sampler3D;in vec2 vXZ;in vec3 vW;layout(location=0) out vec4 O;
      uniform sampler2D uG0,uG1,uG2,uF0,uF1,uLace,uScene,uDepth;uniform sampler3D uNoise;uniform mat4 uBInv,uVP;uniform vec2 uRes,uNF;uniform float uTime,uClar,uFoamK,uBoatOn;uniform vec3 uLan,uLanC;uniform vec4 uRing[10],uGlow,uSea;
      ${LIGHT}${HULL}${DISP}
      float lin(float z){return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-(z*2.-1.)*(uNF.y-uNF.x));}
      float ggx(float nh,float a){float a2=a*a;float d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d);}
      vec4 fn(vec3 p){const float e=.0062;return .25*(texture(uNoise,p+vec3(e,e,e))+texture(uNoise,p+vec3(-e,-e,e))+texture(uNoise,p+vec3(e,-e,-e))+texture(uNoise,p+vec3(-e,e,-e)));}
      void main(){
        vec3 q=(uBInv*vec4(vW,1.)).xyz; float inB=uBoatOn*step(abs(q.x),3.4); float hd=9.;
        if(inB>.5){float uu=hU(q),w=hW(q);hd=max(abs(q.z)-w,(abs(q.x)-3.1)*1.);if(uu>.0&&uu<1.&&abs(q.z)<w-.012&&q.y<hG(uu)+.3)discard;}
        vec4 g0=texture(uG0,vXZ/${L_[0]}),g1=texture(uG1,vXZ/${L_[1]}),g2=texture(uG2,vXZ/${L_[2]});float x0=texture(uD0,vXZ/${L_[0]}).a,x1=texture(uD1,vXZ/${L_[1]}).a,x2=texture(uD2,vXZ/${L_[2]}).a;
        vec3 V=cameraPosition-vW;float dist=length(V);V/=dist;
        float gust=texture(uNoise,vec3(vXZ/170.,uTime*.012)).r;float mi=mix(.55,1.3,smoothstep(.36,.62,gust))*uSea.x;g2*=mi;x2*=mi;
        // la même houle, tirée le long de la face de la grande vague
        vec4 g=g0+g1+g2;float xz=x0+x1+x2;vec3 Tx=vec3(1.+g.z,g.x,xz),Tz=vec3(xz,g.y,1.+g.w);float hA=0.,hs=0.,hp=0.;
        if(uHA.w>.01){float e=.3;vec3 a=hero(vXZ-vec2(e,0.)),b=hero(vXZ+vec2(e,0.)),c=hero(vXZ-vec2(0.,e)),d=hero(vXZ+vec2(0.,e));Tx+=(b-a)/(2.*e);Tz+=(d-c)/(2.*e);hs=heroS(vXZ,hA);hp=heroP(hs);}
        vec3 N=normalize(cross(Tz,Tx));
        // impacts de pluie
        if(dist<26.){vec2 c=vW.xz*3.2;vec2 ci=floor(c);vec2 f=fract(c)-.5;float s=fract(sin(dot(ci,vec2(127.1,311.7)))*43758.5453);float ph=fract(uTime*1.9+s);vec2 off=vec2(fract(s*57.3),fract(s*91.7))-.5;f-=off*.5;float l=length(f);float w=sin((l-ph*.45)*46.)*exp(-pow((l-ph*.45)/.05,2.))*(1.-ph);N.xz+=normalize(f+1e-4)*w*.35*smoothstep(26.,6.,dist)*uSea.y;N=normalize(N);}
        float nv=dot(N,V);if(nv<.03){N=normalize(N+V*(.03-nv)*1.05);nv=max(dot(N,V),.03);}
        float ro=mix(.06,.27,smoothstep(5.,300.,dist));
        float F=.02+.98*pow(1.-nv,5.*exp(-2.69*ro))/(1.+22.7*pow(ro,1.5));
        vec3 R=reflect(-V,N);float ry=R.y;
        // horizon local : au fond des creux on reflète les vagues voisines, pas le ciel
        float h=vW.y;float occ=smoothstep(-.22,.42,ry+.012*h);
        if(uHA.w>.01){float sd=max(hs,1.);float to=-dot(normalize(R.xz+1e-5),uHA.xy);float el=(hA*1.0-h)/(sd+4.);occ*=mix(1.,smoothstep(el*.75,el*1.15+.05,ry/max(length(R.xz),.05)),smoothstep(.0,.5,to)*step(0.,hs)*smoothstep(.0,3.,hA));}
        R.y=abs(R.y)+.02;R=normalize(R);vec3 sky=skyCol(R,mix(1.2,4.6,smoothstep(4.,380.,dist)));
        // lumière à travers la crête
        vec3 kd=normalize(vec3(KEY.x,0.,KEY.z));vec2 vd=normalize(-V.xz);float back=pow(max(dot(vd,kd.xz),0.),2.);
        float thin=exp(-max(0.,5.2-h)*.34)*clamp(1.15-N.y,0.,1.)*1.1;
        if(hA>.5){float hh=clamp(vW.y/hA,.02,1.);float th=(uHB.x*.55+uHB.y*.42)*pow(max(0.,-log(hh)),.62)*(.72+.56*texture(uNoise,vec3(vXZ/31.,.7)).r);thin=max(thin*.4,exp(-th*.105)*smoothstep(-uHB.x*.2,uHB.x*.35,hs+2.)*smoothstep(5.,10.,hA));}
        float slope=pow(1.-nv*.55,1.4);
        vec3 deep=vec3(.0040,.0175,.0225)*(1.+uAmb.g*4.)+uKey*vec3(.0035,.0105,.0100)*smoothstep(-6.,7.,h);
        vec3 tint=mix(vec3(.006,.085,.095),vec3(.20,.46,.24),smoothstep(0.,1.,thin));
        vec3 S=deep+vec3(.010,.060,.056)*uSea.w+tint*thin*slope*(uKey*back*.80+uAmb*.35);
        for(int i=0;i<2;i++){float b=pow(max(dot(vd,normalize(uFlash[i].xz)),0.),2.);S+=FCOL*uFlash[i].w*(tint*thin*(b*.62+.05)+vec3(.0012,.006,.007));}
        // lueur sous-marine (oeil / corps)
        {vec3 l=uGlow.xyz-vW;float d2=dot(l,l);S+=vec3(.16,.75,.60)*uGlow.w*exp(-sqrt(d2)*.16)/(1.+d2*.02);}
        vec3 ll=uLan-vW;float ld2=dot(ll,ll);ll/=sqrt(ld2);S+=uLanC*vec3(.004,.016,.010)/(ld2+1.5)*max(N.y*.4+.5,0.);
        // réfraction de ce qui est immergé
        vec2 uv=gl_FragCoord.xy/uRes;float zc=lin(gl_FragCoord.z);vec2 ruv=uv+N.xz*vec2(1.,-.6)*.55/(zc+2.);float zs=lin(texture(uDepth,ruv).r);if(zs<zc){ruv=uv;zs=lin(texture(uDepth,uv).r);}
        float dep=max(0.,(zs-zc))*dist/zc;vec3 sig=vec3(.36,.135,.12)/uClar;vec3 tr=exp(-sig*dep);vec3 refr=texture(uScene,ruv).rgb*tr*vec3(.75,.92,.9)+S*(1.-tr);
        float contact=lin(texture(uDepth,uv).r)-zc;
        // reflet écran (barque, bête) : marche courte
        vec4 ss=vec4(0.);{vec3 rr=reflect(-V,normalize(mix(vec3(0.,1.,0.),N,.45)));rr.y=max(rr.y,.03);float st=max(.12,dist*.016);vec3 p=vW+vec3(0.,.02,0.);for(int i=0;i<18;i++){p+=rr*st;st*=1.27;vec4 c=uVP*vec4(p,1.);if(c.w<=0.)break;vec2 s=c.xy/c.w*.5+.5;if(s.x<0.||s.x>1.||s.y>1.||s.y<0.)break;float zd=lin(texture(uDepth,s).r);float df=c.w-zd;if(df>0.&&df<st*1.6+.3){ss=vec4(texture(uScene,s).rgb,smoothstep(0.,.06,s.x)*smoothstep(1.,.94,s.x)*smoothstep(1.,.9,s.y));break;}}}
        vec3 refl=mix(deep*1.4+S*.35,sky,occ);refl=mix(refl,min(ss.rgb,vec3(6.)),ss.a*.9);
        vec3 col=refr*(1.-F)+refl*F;
        // spéculaires directs
        vec3 spec=vec3(0.);for(int i=0;i<2;i++){vec3 H=normalize(uFlash[i].xyz+V);spec+=FCOL*uFlash[i].w*min(ggx(max(dot(N,H),0.),ro*1.5+.05)*.25/max(nv,.15),9.)*(F+.02)*1.5*occ;}
        {vec3 H=normalize(ll+V);spec+=uLanC/(ld2+.5)*min(ggx(max(dot(N,H),0.),.13)*.25/max(nv,.12),14.)*(F*1.2+.02)*max(dot(N,ll),0.)*3.;}
        // ---------- écume ----------
        vec4 f0=texture(uF0,vXZ/${L_[0]}),f1=texture(uF1,vXZ/${L_[1]});float n1=texture(uNoise,vec3(vXZ/23.,uTime*.02)).r,n2=texture(uNoise,vec3(vXZ/7.,uTime*.05)).r;
        float J2=(1.+g2.z)*(1.+g2.w)-x2*x2;
        float hi=smoothstep(-3.5,4.5,h);
        float fresh=f0.r*1.0+f1.r*mix(.38,1.,hi)*.95; float res=f0.g*.85+f1.g*mix(.36,.80,hi);
        vec2 wd=vec2(-.18,.98);vec2 sq=vec2(dot(vXZ,vec2(wd.y,-wd.x)),dot(vXZ,wd));float str=smoothstep(.50,.74,texture(uNoise,vec3(sq.x/13.,sq.y/115.,.4)).g+(n1-.5)*.35);
        res+=str*.20;
        float hv=0.;if(hA>.5){float lip=smoothstep(.74,1.,hp)*smoothstep(-uHB.y*.30,0.,hs);fresh+=lip*(.35+1.35*smoothstep(.40,.62,n1))*uSea.z*(1.-step(0.,hs));res+=.75*smoothstep(-uHB.y*1.5,0.,hs)*step(hs,0.)*smoothstep(.2,.9,hp)*smoothstep(.40,.66,texture(uNoise,vec3(dot(vXZ,vec2(-uHA.y,uHA.x))/15.,hs/60.,.33)).g);
          float face=smoothstep(uHB.x*1.7,0.,hs)*step(0.,hs);float c=dot(vXZ,vec2(-uHA.y,uHA.x));float stk=texture(uNoise,vec3(c/17.+n1*.25,hs/70.,.13)).g*.55+texture(uNoise,vec3(c/6.,hs/31.,.53)).g*.45;
          float hw=smoothstep(1.,5.,hA);res*=1.-.92*face*hw;fresh*=1.-.75*face*hw;
          float u=max(hs,0.);vec2 wq=vec2(c,hs)+vec2(fn(vec3(c/37.,hs/60.,.21)).r-.5,0.)*26.+vec2(fn(vec3(c/11.,hs/21.,.61)).r-.5,0.)*7.;
          float r1=abs(fn(vec3(wq.x/41.,wq.y/190.,.37)).r-.5),r2=abs(fn(vec3(wq.x/17.,wq.y/74.,.77)).r-.5),r3=abs(fn(vec3(wq.x/6.3+.3,wq.y/23.,.15)).r-.5);
          float pat=fn(vec3(c/58.,hs/85.,.9)).g;float ht=pow(clamp(hp,0.,1.),1.5);
          hv=(smoothstep(.060,.0,r1)*.95+smoothstep(.050,0.,r2)*.62*smoothstep(.10,.5,ht)+smoothstep(.055,0.,r3)*.42*smoothstep(.25,.8,ht))*(.25+.95*ht)*smoothstep(.36,.62,pat+.22*ht);
          float rag=fn(vec3(wq.x/13.,.3,.45)).r*.6+fn(vec3(wq.x/4.7,.7,.15)).r*.4;float lipd=uHB.x*(.10+1.15*pow(max(rag-.30,0.),1.25));
          hv=max(hv,smoothstep(lipd,lipd*.25,u)*1.15);float gr=texture(uLace,vec2(wq.x/6.5,wq.y/16.)).a*.6+texture(uLace,vec2(wq.x/2.1,wq.y/4.6)).a*.4;
          hv=clamp(hv*(.42+1.05*gr),0.,1.)*face*uSea.z*hw;}
        // sillage et mousse contre la coque
        if(uBoatOn>.5&&length(q)<16.){float hdd=max(hd,0.);if(inB>.5){fresh+=exp(-hdd*3.4)*(.62+.95*n2)*smoothstep(-.2,.25,.55-abs(q.y-.1));res+=exp(-hdd*1.5)*.62*(.5+n1);}
          float bk=-2.6-q.x;float wk=.75+max(bk,0.)*.17;res+=smoothstep(wk*1.25,wk*.3,abs(q.z)+(n2-.5)*.9)*exp(-max(bk,0.)/6.5)*step(-.3,bk)*.75;}
        for(int i=0;i<10;i++){vec4 k=uRing[i];if(k.w>.001){float d=length(vW.xz-k.xy);float r=k.z;float w=d+(n1-.5)*r*.7+(n2-.5)*r*.3;fresh+=k.w*(smoothstep(r,r*.55,w)*.55+exp(-pow((w-r)/(.3+r*.11),2.))*.9);res+=k.w*smoothstep(r*1.5,r*.6,w)*.75;}}
        if(contact>0.)fresh+=exp(-contact*2.4)*.75*uGlow.w*0.;
        fresh*=uFoamK;res*=uFoamK;fresh=clamp(fresh,0.,1.3);res=clamp(max(res,fresh*.9),0.,1.);
        vec4 la=texture(uLace,vXZ/7.3+N.xz*.015),lb=texture(uLace,vXZ/2.35+vec2(.37,.11)),lc=texture(uLace,vXZ/27.+vec2(.1,.6));
        float lace=la.r*.62+lb.g*.30+lc.r*.22;float near=smoothstep(34.,4.,dist);lace+=(texture(uLace,vXZ/.83).b-.35)*.16*near;
        float thr=1.-res*.92;float a1=smoothstep(thr,thr+.20+.10*res,lace)*smoothstep(.02,.22,res);
        float dn=la.a*.5+lb.a*.35+lc.a*.25;float a2=smoothstep(1.06-fresh,1.42-fresh*.92,dn+.12);
        float cov=res*.42+fresh*.35;a1=mix(a1,cov*cov*1.15,smoothstep(130.,700.,dist));float foam=clamp(a1*.80+a2,0.,1.);foam=max(foam,smoothstep(.10,.78,hv));res=max(res,hv*.8);
        // tourbillon d'air juste sous l'écume : l'eau devient laiteuse et turquoise
        float milk=clamp(res*.55+fresh*.6,0.,1.)*(1.-foam);vec3 fN=normalize(N+vec3(lb.a-.5,0.,la.a-.5)*(.9*smoothstep(90.,5.,dist)+.15));
        vec3 irr=skyCol(vec3(0.,1.,0.),7.5)*(.55+.45*fN.y)+skyCol(normalize(vec3(fN.x,.22,fN.z)),6.2)*.75+uKey*(max(dot(fN,normalize(vec3(KEY.x,.30,KEY.z))),0.)*.55+back*thin*1.15);
        for(int i=0;i<2;i++)irr+=FCOL*uFlash[i].w*(max(dot(fN,normalize(uFlash[i].xyz+vec3(0.,.25,0.))),0.)*.34+.03+back*thin*.30);
        irr+=uLanC*max(dot(fN,ll)*.7+.3,0.)/(ld2+1.6)*.13;
        vec3 fc=irr*vec3(.80,.86,.87)*(.50+.62*clamp(dn,0.,1.)*mix(1.,.8,foam))*mix(1.,.38+.95*smoothstep(.15,.75,lb.a*.55+texture(uLace,vXZ/.9).a*.45),smoothstep(30.,3.,dist));
        col=mix(col+spec,col*.72+(irr-uLanC*max(dot(fN,ll)*.7+.3,0.)/(ld2+1.6)*.11)*vec3(.10,.26,.25),milk*.62);col=mix(col,fc,foam*.95);
        // brume et embruns en suspension
        float hz=hazeAmt(dist,h);col=mix(col,hazeCol(-V),hz);col=mix(col,hazeCol(-V),smoothstep(1500.,4200.,dist));
        O=vec4(col,1.); }` });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
  }
}
