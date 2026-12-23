import * as THREE from 'three';
import { HAZE, rng, clamp } from './common.js';
import { SKY_LOOKUP } from './sky.js';
const N = 256, G = 9.81;
const LEVELS = [{ L: 317, k0: 0, k1: .28 }, { L: 61, k0: .28, k1: 1.7 }, { L: 11.3, k0: 1.7, k1: 1e9 }];
export const LAMBDA = 1.12;
// FFT 2D inverse radix-2
const bits = Math.log2(N), rev = new Uint16Array(N), cosT = new Float32Array(N / 2), sinT = new Float32Array(N / 2);
for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); rev[i] = r; }
for (let i = 0; i < N / 2; i++) { cosT[i] = Math.cos(2 * Math.PI * i / N); sinT[i] = Math.sin(2 * Math.PI * i / N); }
const tr = new Float32Array(N), ti = new Float32Array(N);
function fft1(re, im, o, s) {
  for (let i = 0; i < N; i++) { const j = o + rev[i] * s; tr[i] = re[j]; ti[i] = im[j]; }
  for (let len = 2; len <= N; len <<= 1) { const h = len >> 1, st = N / len; for (let i = 0; i < N; i += len) for (let j = 0, k = 0; j < h; j++, k += st) { const a = i + j, b = a + h, c = cosT[k], d = sinT[k], x = tr[b] * c - ti[b] * d, y = tr[b] * d + ti[b] * c; tr[b] = tr[a] - x; ti[b] = ti[a] - y; tr[a] += x; ti[a] += y; } }
  for (let i = 0; i < N; i++) { re[o + i * s] = tr[i]; im[o + i * s] = ti[i]; }
}
function fft2(re, im) { for (let y = 0; y < N; y++) fft1(re, im, y * N, 1); for (let x = 0; x < N; x++) fft1(re, im, x, N); }

class Cascade {
  constructor({ L, k0, k1 }, seed, wind) {
    this.L = L; const n2 = N * N, r = rng(seed); const gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2831853 * r());
    this.kx = new Float32Array(n2); this.kz = new Float32Array(n2); this.w = new Float32Array(n2); this.ik = new Float32Array(n2);
    this.ar = new Float32Array(n2); this.ai = new Float32Array(n2); this.br = new Float32Array(n2); this.bi = new Float32Array(n2);
    const hr = new Float32Array(n2), hi = new Float32Array(n2), dk = 2 * Math.PI / L;
    const U = wind.speed, wp = 22 * Math.pow(G * G / (U * wind.fetch), 1 / 3), al = .076 * Math.pow(U * U / (wind.fetch * G), .22);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, kx = (x < N / 2 ? x : x - N) * dk, kz = (y < N / 2 ? y : y - N) * dk, k = Math.hypot(kx, kz);
      this.kx[i] = kx; this.kz[i] = kz; this.ik[i] = k > 0 ? 1 / k : 0; const w = Math.sqrt(G * k); this.w[i] = w;
      if (k < k0 || k >= k1 || k === 0 || x === N / 2 || y === N / 2) continue;
      const sg = w <= wp ? .07 : .09, g = Math.pow(3.3, Math.exp(-((w - wp) ** 2) / (2 * sg * sg * wp * wp)));
      const S = al * G * G / Math.pow(w, 5) * Math.exp(-1.25 * Math.pow(wp / w, 4)) * g;
      const th = Math.atan2(kz, kx) - wind.dir, s = w < wp ? 9 : Math.max(1.6, 9 * Math.pow(w / wp, -1.6));
      const nrm = Math.pow(2, 2 * s - 1) / Math.PI * Math.exp(2 * lg(s + 1) - lg(2 * s + 1));
      const D = nrm * Math.pow(Math.abs(Math.cos(th / 2)), 2 * s);
      const P = S * D * .5 * Math.sqrt(G / k) / k * dk * dk * wind.gain * Math.exp(-k * k * 2.2e-5);
      const A = Math.sqrt(P); hr[i] = gauss() * A * Math.SQRT1_2; hi[i] = gauss() * A * Math.SQRT1_2;
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, j = ((N - y) % N) * N + (N - x) % N; this.ar[i] = hr[i]; this.ai[i] = hi[i]; this.br[i] = hr[j]; this.bi[i] = -hi[j]; }
    this.f = [...Array(8)].map(() => new Float32Array(n2));
    const mk = () => { const t = new THREE.DataTexture(new Float32Array(n2 * 4), N, N, THREE.RGBAFormat, THREE.FloatType); t.internalFormat = 'RGBA16F'; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; return t; };
    this.states = [0, 1].map(() => ({ disp: mk(), der: mk() }));
  }
  update(t, st) {
    const [f0, f1, f2, f3, f4, f5, f6, f7] = this.f, { kx, kz, ik, w, ar, ai, br, bi } = this;
    for (let i = 0; i < N * N; i++) {
      const c = Math.cos(w[i] * t), s = Math.sin(w[i] * t);
      const hr = ar[i] * c - ai[i] * s + br[i] * c + bi[i] * s, hi = ar[i] * s + ai[i] * c - br[i] * s + bi[i] * c;
      const x = kx[i], z = kz[i], n = ik[i] * LAMBDA, xr = -hi, xi = hr; // i*h
      // paires (A + iB) : re = Ar - Bi, im = Ai + Br
      let Br = xr * x * n, Bi = xi * x * n; f0[i] = hr - Bi; f1[i] = hi + Br;                    // h , Dx
      let Ar = xr * z * n, Ai = xi * z * n; Br = xr * x; Bi = xi * x; f2[i] = Ar - Bi; f3[i] = Ai + Br; // Dz, hx
      Ar = xr * z; Ai = xi * z; Br = -hr * x * x * n; Bi = -hi * x * x * n; f4[i] = Ar - Bi; f5[i] = Ai + Br; // hz, Dxx
      Ar = -hr * z * z * n; Ai = -hi * z * z * n; Br = -hr * x * z * n; Bi = -hi * x * z * n; f6[i] = Ar - Bi; f7[i] = Ai + Br; // Dzz, Dxz
    }
    fft2(f0, f1); fft2(f2, f3); fft2(f4, f5); fft2(f6, f7);
    const S = this.states[st], a = S.disp.image.data, b = S.der.image.data;
    for (let i = 0, o = 0; i < N * N; i++, o += 4) { a[o] = f1[i]; a[o + 1] = f0[i]; a[o + 2] = f2[i]; a[o + 3] = f7[i]; b[o] = f3[i]; b[o + 1] = f4[i]; b[o + 2] = f5[i]; b[o + 3] = f6[i]; }
    S.disp.needsUpdate = S.der.needsUpdate = true;
  }
  sample(st, x, z, c) {
    const a = this.states[st].disp.image.data, u = (x / this.L * N - .5), v = (z / this.L * N - .5), i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
    const q = (p, r) => a[((((r % N) + N) % N) * N + ((p % N) + N) % N) * 4 + c];
    return (q(i, j) * (1 - fu) + q(i + 1, j) * fu) * (1 - fv) + (q(i, j + 1) * (1 - fu) + q(i + 1, j + 1) * fu) * fv;
  }
}
const lgC = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, .1208650973866179e-2, -.5395239384953e-5];
function lg(x) { let y = x, t = x + 5.5; t -= (x + .5) * Math.log(t); let s = 1.000000000190015; for (const c of lgC) s += c / ++y; return -t + Math.log(2.5066282746310005 * s / x); }

function foamTexture() { // dentelle d'écume : bords de cellules multi-échelles
  const S = 512, r = rng(33), D = new Uint8Array(S * S * 4), sets = [10, 22, 46].map(P => ({ P, q: Float32Array.from({ length: P * P * 2 }, r) }));
  const cell = (u, v, { P, q }) => { const x = u * P, y = v * P, X = Math.floor(x), Y = Math.floor(y); let a = 9, b = 9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const o = (((X + i + P) % P) + ((Y + j + P) % P) * P) * 2, d = Math.hypot(X + i + q[o] - x, Y + j + q[o + 1] - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let u = x / S, v = y / S; const wu = u + .012 * Math.sin(6.2832 * (v * 3 + .3 * Math.sin(6.2832 * u * 2))), wv = v + .012 * Math.sin(6.2832 * (u * 4 + .2 * Math.sin(6.2832 * v * 3)));
    const a = 1 - clamp(cell(wu, wv, sets[0]) * 2.6), b = 1 - clamp(cell(wu, wv, sets[1]) * 2.2), c = 1 - clamp(cell(u, v, sets[2]) * 1.7), o = (y * S + x) * 4;
    D[o] = clamp(a * .42 + b * .36 + c * .22) * 255; D[o + 1] = clamp(b * .5 + c * .5) * 255; D[o + 2] = c * 255; D[o + 3] = 255;
  }
  const t = new THREE.DataTexture(D, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
export const MAXRING = 14;
export class Ocean {
  constructor(skyTex, noise) {
    const wind = { speed: 13.5, fetch: 160000, dir: .55 + Math.PI, gain: 1.0 };
    this.c = LEVELS.map((l, i) => new Cascade(l, 101 + i * 7, wind));
    const NA = 640, NR = 900, pos = new Float32Array((NA + 1) * (NR + 1) * 3), idx = new Uint32Array(NA * NR * 6); let o = 0;
    for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) { pos[o++] = i / NA * 2 - 1; pos[o++] = j / NR; pos[o++] = 0; }
    o = 0; for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1; idx[o++] = a; idx[o++] = b; idx[o++] = c; idx[o++] = b; idx[o++] = d; idx[o++] = c; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const Ls = this.c.map(c => c.L.toFixed(3));
    this.u = { uSky: { value: skyTex }, uD0: {}, uD1: {}, uD2: {}, uG0: {}, uG1: {}, uG2: {}, uFoam: { value: foamTexture() }, uNoise: { value: noise }, uCam: { value: new THREE.Vector2() }, uYaw: { value: 0 }, uHalf: { value: 1 },
      uRefl: { value: null }, uReflM: { value: new THREE.Matrix4() }, uShip: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uShipK: { value: new THREE.Vector2(1, 1) },
      uRing: { value: [...Array(MAXRING)].map(() => new THREE.Vector4(0, 0, 1, 0)) }, uFL: { value: [...Array(4)].map(() => new THREE.Vector3()) }, uFC: { value: [...Array(4)].map(() => new THREE.Vector3()) }, uTime: { value: 0 }, uShock: { value: new THREE.Vector4(0, 0, 0, 0) } };
    const SHIPF = /* glsl */`
    uniform vec4 uShip[2]; uniform vec2 uShipK; // x,z,cos,sin
    float hullW(float x){ float u=(x+18.)/36.; if(u<0.||u>1.)return 0.; return 4.9*(u<.45?mix(.62,1.,sin(1.5708*u/.45)):pow(max(0.,1.-pow((u-.45)/.55,2.1)),.72)); }
    vec2 toShip(vec2 p,vec4 s){ p-=s.xy; return vec2(p.x*s.z+p.y*s.w,-p.x*s.w+p.y*s.z); }`;
    const m = new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.DoubleSide,
      vertexShader: /* glsl */`precision highp float;
      uniform sampler2D uD0,uD1,uD2;uniform vec2 uCam;uniform float uYaw,uHalf;uniform vec4 uShock;varying vec2 vXZ;varying vec3 vW;varying float vR;${SHIPF}
      void main(){
        float r=.35*pow(9000.,position.y); float a=uYaw+position.x*uHalf; vec2 p=uCam+vec2(cos(a),sin(a))*r;
        float sp=max(r*uHalf/320.,r*.0101);
        vec3 D=textureLod(uD0,p/${Ls[0]},max(0.,log2(sp*256./${Ls[0]}))).xyz+textureLod(uD1,p/${Ls[1]},max(0.,log2(sp*256./${Ls[1]}))).xyz+textureLod(uD2,p/${Ls[2]},max(0.,log2(sp*256./${Ls[2]}))).xyz;
        float bow=0.;
        for(int i=0;i<2;i++){vec2 q=toShip(p,uShip[i]);float s=17.5-q.x;if(s>-3.&&s<60.){float c=hullW(q.x)+max(s,0.)*.12+.3;float w=.9+max(s,0.)*.07;float g=(abs(q.y)-c)/w;bow+=uShipK[i]*1.15*exp(-g*g)*exp(-max(s,0.)/16.)*smoothstep(-3.,1.5,s);}}
        float sr=length(p-uShock.xy)-uShock.z; bow+=uShock.w*exp(-sr*sr/14.);
        vec3 w=vec3(p.x+D.x,D.y+bow,p.y+D.z); vXZ=p;vW=w;vR=r; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
      fragmentShader: /* glsl */`precision highp float;precision highp sampler3D;
      uniform sampler2D uD0,uD1,uD2,uG0,uG1,uG2,uFoam,uRefl;uniform sampler3D uNoise;uniform mat4 uReflM;uniform vec4 uRing[${MAXRING}];uniform vec3 uFL[4],uFC[4];uniform float uTime;uniform vec4 uShock;
      varying vec2 vXZ;varying vec3 vW;varying float vR;
      ${HAZE}${SKY_LOOKUP}${SHIPF}
      void main(){
        vec4 g0=texture2D(uG0,vXZ/${Ls[0]}),g1=texture2D(uG1,vXZ/${Ls[1]}),g2=texture2D(uG2,vXZ/${Ls[2]});
        vec4 d0=texture2D(uD0,vXZ/${Ls[0]}),d1=texture2D(uD1,vXZ/${Ls[1]}),d2=texture2D(uD2,vXZ/${Ls[2]});
        // rafales : modulation basse fréquence des micro-vagues
        float gust=texture(uNoise,vec3(vXZ/210.,uTime*.01)).r; float micro=mix(.55,1.25,smoothstep(.35,.65,gust));
        vec4 g=g0+g1+g2*micro; float dxz=d0.a+d1.a+d2.a*micro;
        vec3 V=cameraPosition-vW; float dist=length(V); V/=dist;
        vec3 N=normalize(vec3(-g.x/(max(.25,1.+g.z)),1.,-g.y/(max(.25,1.+g.w))));
        N=normalize(mix(N,vec3(0.,1.,0.),smoothstep(250.,2600.,dist)*.55));
        float nv=dot(N,V); if(nv<.02){N=normalize(N+V*(.02-nv)*1.05);nv=.02;}
        float J=(1.+g0.z+g1.z)*(1.+g0.w+g1.w)-(d0.a+d1.a)*(d0.a+d1.a); float J2=J+g2.z+g2.w;
        float a=mix(.045,.21,smoothstep(8.,700.,dist)); 
        float F=.02+.98*pow(1.-nv,5.*exp(-2.69*a))/(1.+22.7*pow(a,1.5));
        vec3 R=reflect(-V,N); R.y=abs(R.y)+.015; R=normalize(R);
        vec3 sky=skyLod(R,mix(1.5,5.,smoothstep(5.,500.,dist))).rgb;
        vec4 rp=uReflM*vec4(vW.x,vW.y*.35,vW.z,1.); vec2 ruv=rp.xy/rp.w; 
        vec2 dn=vec2(dot(N.xz,vec2(-V.z,V.x)),dot(N.xz,-V.xz)); ruv+=dn*vec2(.10,.20)*min(1.,18./(dist*.4+8.)+.18);
        vec4 pr=vec4(0.); float bl=.0016+.0025*a*8.;
        pr=(texture2D(uRefl,ruv)*2.+texture2D(uRefl,ruv+vec2(0.,bl*2.))+texture2D(uRefl,ruv-vec2(0.,bl*2.))+texture2D(uRefl,ruv+vec2(bl,0.))+texture2D(uRefl,ruv-vec2(bl,0.)))/6.;
        pr*=smoothstep(0.,.02,ruv.x)*smoothstep(1.,.98,ruv.x)*smoothstep(1.,.98,ruv.y);
        vec3 refl=sky*(1.-clamp(pr.a,0.,1.))+pr.rgb;
        // miroitement solaire GGX
        vec3 Hv=normalize(SUN_DIR+V); float nh=max(dot(N,Hv),0.),al=a*a*1.3+.0012,dd=nh*nh*(al-1.)+1.;
        float spec=al/(3.1416*dd*dd)*.25/max(.12,nv); vec3 glit=SUN_COL*min(spec*F*4.2,60.)*(1.-clamp(pr.a*1.3,0.,1.));
        // corps d'eau + translucidité des crêtes
        float h=vW.y; float crest=smoothstep(-.4,2.6,h);
        vec3 body=vec3(.0035,.0155,.0215)+vec3(.004,.030,.033)*crest;
        float back=pow(max(dot(normalize(-V.xz),normalize(SUN_DIR.xz)),0.),3.);
        float sss=back*smoothstep(.0,2.8,h+.7)*pow(clamp(1.-N.y+.12,0.,1.),.8)*pow(1.-nv*.6,2.);
        body+=vec3(.05,.42,.33)*sss*1.7;
        vec3 col=body*(1.-F)+refl*F+glit;
        // écume
        float ft=texture2D(uFoam,vXZ*.115+.02*N.xz).r, ft2=texture2D(uFoam,vXZ*.037+vec2(.3,.1)).g, ff=texture2D(uFoam,vXZ*.43).b;
        float cap=smoothstep(.60,.06,J)*1.0+smoothstep(.95,.35,J2)*.25*smoothstep(.75,.45,J); 
        float streak=smoothstep(.50,.72,texture(uNoise,vec3(vXZ/38.,.2)).g)*.20*smoothstep(.95,.70,J);
        float fo=cap+streak; float n3=texture(uNoise,vec3(vXZ/9.,uTime*.06)).r;
        for(int i=0;i<2;i++){vec2 q=toShip(vW.xz,uShip[i]);float K=uShipK[i];
          float w=hullW(q.x),dh=abs(q.y)-w; float in01=step(-18.5,q.x)*step(q.x,18.5);
          fo+=K*in01*exp(-max(dh,0.)/(.55+n3*1.5))*(.62+.5*n3);
          float s=17.5-q.x; if(s>-2.){float c=w+max(s,0.)*.17+.35,wd=.7+max(s,0.)*.075;float gg=(abs(q.y)-c)/wd;fo+=K*1.05*exp(-gg*gg)*exp(-max(s,0.)/30.)*smoothstep(-2.,.5,s)*(.55+.9*n3);
            fo+=K*.35*smoothstep(c+wd,c-2.,abs(q.y))*exp(-max(s,0.)/38.)*step(0.,dh)*n3*1.6;}
          float st=-17.5-q.x; if(st>0.){float wd=3.6+st*.085;fo+=K*smoothstep(wd,wd*.35,abs(q.y)+(n3-.5)*3.)*exp(-st/42.)*(.45+.75*n3);}
        }
        for(int i=0;i<${MAXRING};i++){vec4 k=uRing[i];if(k.w>.001){float d=length(vW.xz-k.xy);fo+=k.w*(smoothstep(k.z,k.z*.45,d+(n3-.5)*k.z*.8)*.85+exp(-pow((d-k.z)/(.35+k.z*.12),2.))*.6);}}
        {float d=length(vW.xz-uShock.xy)-uShock.z;fo+=min(uShock.w,1.)*1.2*exp(-d*d/20.)*(.4+n3);}
        fo=clamp(fo,0.,1.35); float tex=mix(ft,ft*.55+ft2*.45,.5)*.8+ff*.2; 
        float foam=smoothstep(1.02-fo,1.34-fo*.80,tex+.12); foam=mix(foam,fo*.55,smoothstep(120.,600.,dist));
        vec3 fN=normalize(N+vec3(ff-.5,0.,ft-.5)*.7); 
        vec3 fc=vec3(.80,.84,.86)*(.42+.62*tex)*(SUN_COL*1.5*(max(dot(fN,SUN_DIR),0.)*1.2+.16+back*.32)+vec3(.075,.10,.14)*(.6+.4*N.y));
        // lueurs dynamiques (tirs, explosions, incendie)
        vec3 dl=vec3(0.),ds=vec3(0.);
        for(int i=0;i<4;i++){vec3 l=uFL[i]-vW;float d2=dot(l,l)+4.;l/=sqrt(d2);vec3 E=uFC[i]/d2;dl+=E*max(dot(fN,l)*.8+.2,0.);vec3 hh=normalize(l+V);float x=max(dot(N,hh),0.);float al2=.012;float q=x*x*(al2-1.)+1.;ds+=E*al2/(3.1416*q*q)*F*1.6;}
        col+=ds+dl*(vec3(.010,.040,.040)); fc+=dl*.30*vec3(.9);
        col=mix(col,fc,foam*.93);
        col=mix(col,hazeColor(-V),hazeAmt(dist,vW.y));
        col=mix(col,hazeColor(-V),smoothstep(1400.,3000.,dist));
        gl_FragColor=vec4(col,1.);
      }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10;
  }
  update(t, st) { for (const c of this.c) c.update(t, st); }
  bind(st) { this.c.forEach((c, i) => { this.u['uD' + i].value = c.states[st].disp; this.u['uG' + i].value = c.states[st].der; }); }
  height(st, x, z, lv = 2) { // hauteur en coordonnées monde : inversion du déplacement horizontal
    let px = x, pz = z; for (let k = 0; k < 3; k++) { let dx = 0, dz = 0; for (let i = 0; i < lv; i++) { dx += this.c[i].sample(st, px, pz, 0); dz += this.c[i].sample(st, px, pz, 2); } px = x - dx; pz = z - dz; }
    let h = 0; for (let i = 0; i < lv; i++) h += this.c[i].sample(st, px, pz, 1); return h;
  }
}
// Houle basse fréquence évaluable à n'importe quel instant (flottaison des navires)
export class Swell {
  constructor(c, M = 160) { const id = [...c.w.keys()].map(i => [i, c.ar[i] ** 2 + c.ai[i] ** 2]).sort((a, b) => b[1] - a[1]).slice(0, M).map(a => a[0]); this.m = id.map(i => [c.kx[i], c.kz[i], c.w[i], 2 * Math.hypot(c.ar[i], c.ai[i]), Math.atan2(c.ai[i], c.ar[i])]); }
  h(x, z, t) { let s = 0; for (const [a, b, w, A, p] of this.m) s += A * Math.cos(a * x + b * z + w * t + p); return s; }
}
