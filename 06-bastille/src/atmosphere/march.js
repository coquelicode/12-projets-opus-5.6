// Full-screen volumetric composite: smoke volumes (2 max, volume 1 = near box, composited first) + height haze + low mist/dust layer with sun & sky
// shadow maps, halos of up to 8 torches/flashes (equi-angular sampling), homogeneous dust "veil", aerial perspective.
import * as THREE from 'three'; import { Pass } from '../engine.js'; import { NL } from './volume.js';
export const COMMON = /* glsl */`
float hg(float c,float g){ float k=1.+g*g-2.*g*c; return (1.-g*g)/(12.566*k*sqrt(k)); }`;
export class March {
  constructor(ctx, noise) {
    const S = (v = 0) => ({ value: v }), V = () => S(new THREE.Vector3()); const e3 = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1); e3.needsUpdate = true; this.e3 = e3;
    this.U = { tCol: S(null), tDepth: S(null), tN: S(noise.noise), tC: S(noise.curl), tSun: S(null), tSky: S(null), mSun: S(new THREE.Matrix4()), mSky: S(new THREE.Matrix4()), ip: S(null), cw: S(null), cam: V(), sun: V(), sunC: V(), top: V(), hor: V(), gnd: V(),
      haze: S(.002), hazeH: S(45), dust: S(0), dustH: S(1.4), dustF: S(1), dustC: V(), tmax: S(120), g: S(.74), wind: V(), sub: S(0), hazeC: V(), hazeN: S(.35), hazeSun: S(.45), shadowW: S(1), smokeW: S(1),
      D0: S(e3), L0: S(e3), S0: S(e3), a0: V(), b0: V(), p0: S(new THREE.Vector4()), D1: S(e3), L1: S(e3), S1: S(e3), a1: V(), b1: V(), p1: S(new THREE.Vector4()), on: S(new THREE.Vector2()),
      fl: S(Array.from({ length: NL }, () => new THREE.Vector4())), flC: V(), adv0: V(), adv1: V(), fogSun: V(), fogAmb: V(), hazeR: S(new THREE.Vector2(0, 1)), veil: S(new THREE.Vector4()), veilK: S(new THREE.Vector4(.55, .55, 0, 1)), smC: V(), dustV: V(), inK: S(1), ambK: S(1), tear: S(0), gate: S(new THREE.Vector4()), veilS: V(), jit: S(new THREE.Vector2()), tV: S(null), lr: S(new THREE.Vector2()) };
    this.pass = new Pass(/* glsl */`precision highp sampler3D; precision highp sampler2DShadow;
      uniform sampler2D tCol,tDepth; uniform sampler3D tN,tC,D0,L0,S0,D1,L1,S1; uniform sampler2DShadow tSun,tSky; uniform mat4 mSun,mSky,ip,cw;
      uniform vec3 fogSun,fogAmb,smC,dustV; uniform float inK,ambK,tear; uniform vec4 gate; uniform vec3 veilS; uniform vec2 hazeR,on; uniform vec2 jit; uniform vec3 cam,sun,sunC,top,hor,gnd,dustC,wind,a0,b0,a1,b1,flC,hazeC,adv0,adv1; uniform vec4 p0,p1,fl[${NL}],veil,veilK; uniform float haze,hazeH,dust,dustH,dustF,tmax,g,sub,hazeN,hazeSun,shadowW,smokeW; varying vec2 vUv;
      ${COMMON}
      float sat(float x){return clamp(x,0.,1.);}
      float shd(sampler2DShadow t,mat4 m,vec3 p){ vec3 q=(m*vec4(p,1.)).xyz; if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))) return 1.; return texture(t,vec3(q.xy,q.z-.0008)); }
      vec2 box(vec3 o,vec3 d,vec3 a,vec3 b){ vec3 i=1./d,x=(a-o)*i,y=(b-o)*i,m=min(x,y),M=max(x,y); return vec2(max(max(m.x,m.y),max(m.z,0.)),min(min(M.x,M.y),M.z)); }
      vec3 fire(float h){ return h*h*mix(vec3(9.,2.9,.45),vec3(38.,20.,7.),smoothstep(.10,.8,h)); }
      float tauAt(sampler3D Lt,vec3 a,vec3 b,vec3 P){ vec2 h=box(P,sun,a,b); if(h.x>=h.y) return 0.; vec3 q=(P+sun*(h.x+.02)-a)/(b-a); return textureLod(Lt,q.xzy,0.).r; }
      vec3 Lacc; float Tacc,tsum,wsum;
      // prm: x fine step (m), y detail frequency (1/m), z sigma of the eroded shell, w detail strength
      void vol(sampler3D D,sampler3D Lt,sampler3D Sd,vec3 a,vec3 b,vec4 prm,vec3 adv,vec3 d,float tEnd,float j,float mu){
        vec2 h=box(cam,d,a,b); h.y=min(h.y,tEnd); if(h.x>=h.y) return; vec3 sz=b-a; float ext=max(sz.x,max(sz.y,sz.z))*.22; float t=h.x+j*prm.x; const int M=64;
        vec3 amb=mix(hor,top,.62); float p1_=hg(mu,.74),p2=hg(mu,.42),p3=hg(mu,.12);
        for(int i=0;i<M;i++){ if(t>=h.y||Tacc<.012) break; vec3 P=cam+d*t; vec3 q=(P-a)/sz; float e=(1.-textureLod(Sd,q.xzy,0.).r)*ext; 
          float fi=float(i)/float(M); float ds=max(prm.x*(min(1.,.5+.10*t)+min(t*.012,.5)),(h.y-t)/float(M-i)*.6*fi); if(e>ds*1.5){ t+=max(e*.92,ds); continue; }
          ds=min(ds,h.y-t+.001); P+=d*(j-.5)*ds; vec3 Q=(P-a)/sz; vec4 m=textureLod(D,Q.xzy,0.); float s=m.r+m.g+m.a;
          if(s>.0015||m.b>.002){ vec3 W=a+Q*sz; vec3 nq=(W-adv)*prm.y*vec3(1.+.5*tear,1.+.5*tear,1.-.68*tear); /* slam: dust drawn out along its travel */ 
            vec3 cu=textureLod(tC,nq*.31,0.).xyz-.5; nq+=cu*(.42+.75*tear); vec4 n1=textureLod(tN,nq,0.); float n2=textureLod(tN,nq*2.17+cu.zxy*.35,0.).g; float n3=textureLod(tN,nq*2.9+cu.yzx*.6,0.).b;
            float fade=1./(1.+t*prm.y*.022); float rel=s/(s+prm.z);
            float hf=exp(-t*prm.y*.09); float bil=n1.g*(.70-.05*hf)+n2*(.24-.01*hf)+n3*.06*hf+(1.-hf)*.03; float rid=1.-abs(2.*n1.a-1.)*1.25; float n=mix(mix(bil,rid,.16+.34*tear),bil,smoothstep(.15,.65,rel)*(1.-.55*tear)); // torn wisps outside, billows inside
            float k=(1.-n)*prm.w*fade; float r2=sat((rel-k)/max(1.-k,.05)); r2=mix(r2,r2*r2*(3.-2.*r2),.6*sat(1.-rel*1.6)); float mul=r2/max(rel,1e-4); m*=mul; s*=mul; float he=m.b;
            if(s>.0008||he>.001){ vec4 L=textureLod(Lt,Q.xzy,0.); float tau=L.r; if(prm.x<.3&&on.x>.5) tau+=tauAt(L0,a0,b0,W); float vis=shd(tSun,mSun,W); 
              float crease=mix(1.,smoothstep(.22,.74,bil),.85*prm.w*fade)*mix(.45,1.,exp(-L.a*.32)); 
              vec3 alb=(m.r*smC+m.g*dustV+m.a*vec3(.075,.064,.058))/max(s,1e-4);
              float sc=exp(-tau)*(min(p1_,.55)*.62+.085)+exp(-tau*.38)*(p2*.26+.034)+exp(-tau*.11)*(p3*.08+.004);
              vec3 fi_=flC*min(L.b,9.)*.10*(.4+.6*crease); { vec3 v=fl[0].xyz-W; float l2=dot(v,v); fi_=mix(fi_,max(fi_,flC*fl[0].w*.10/(l2+.25)*exp(-(s*.35+.05)*sqrt(l2))),step(l2,64.)); }
              vec3 S=alb*(sunC*sc*vis*1.45*crease+amb*(.10+.90*L.g*L.g)*crease*.74*ambK+gnd*sunC*.03+fi_*inK);
              S/=1.+dot(S,vec3(.3))*.22; float a_=s*smokeW; float tr=exp(-a_*ds); vec3 em=fire(he); vec3 add=S*(1.-tr)+em*ds*1.3; float w=Tacc*(1.-tr)+.0001; Lacc+=Tacc*add; tsum+=t*w; wsum+=w; Tacc*=tr; } }
          t+=ds; } }
      float denAt(sampler3D D,vec3 a,vec3 b,vec3 P){ vec3 q=(P-a)/(b-a); if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))) return 0.; vec4 m=textureLod(D,q.xzy,0.); return m.r+m.g+m.a*.2; }
      float tail(vec3 d,float a,float b){ float L=b-a; if(L<=0.) return 1.; float y0=cam.y+d.y*a,ky=d.y/hazeH; float od=haze*exp(-max(y0,-3.)/hazeH)*(abs(ky*L)<1e-3?L:(1.-exp(-clamp(ky*L,-30.,60.)))/ky); if(!(od<50.)) od=50.; return exp(-max(od,0.)); }
      float mist(vec3 p,out float n){ n=textureLod(tN,p*vec3(.021,.034,.021)+wind*.006,0.).a; float b=0.; vec3 w=wind*.03; 
        if(dustF>.01) b+=dustF*textureLod(tN,p*vec3(.085,.12,.085)+w,0.).g; if(dustF<.99) b+=(1.-dustF)*(textureLod(tN,p*vec3(.0105,.02,.0105)+wind*.002,0.).g*.65+textureLod(tN,p*vec3(.031,.05,.031)+wind*.005,0.).b*.35);
        float c=smoothstep(.34,.72,b*.6+n*.5); return dust*exp(-max(p.y,0.)/(dustH*(.45+1.3*n)))*(.12+1.6*c); }
      // airlight of a point light: S samples distributed by angle around the light
      vec3 halo(vec3 d,float te,vec4 l,float j,int S,float ts,float Ts){ vec3 f=l.xyz-cam; float b=dot(f,d); float h=sqrt(max(dot(f,f)-b*b,0.)+(S>1?.004:.09)+.030*min(veil.x,1.)); float A=atan(-b/h),B=atan((te-b)/h); float s=0.,k=(B-A)/float(S);
        for(int i=0;i<4;i++){ if(i>=S) break; float th=A+(float(i)+j)*k; float t=b+h*tan(th); vec3 p=cam+d*t; float n; float sg=haze*exp(-max(p.y,-3.)/hazeH)*1.4+(dust>0.?mist(p,n):0.); float sm=0.; if(on.x>.5) sm+=denAt(D0,a0,b0,p); if(on.y>.5) sm+=denAt(D1,a1,b1,p); 
          float r=length(p-l.xyz); float vd=min(veil.x,veilK.y); s+=(sg+min(sm,.35)*.5*inK+min(veil.x,veilK.x))*exp(-(sg+min(sm,1.)*.5)*(r+min(t,30.)*.5)-vd*(t+r*.7))*(t>ts?Ts:1.); }
        return flC*l.w*.0796*s*k/h; }
      void main(){
        vec2 vU=vUv+jit; float z=textureLod(tDepth,vU,0.).r; float shade=1.; vec4 v=ip*vec4(vU*2.-1.,z*2.-1.,1.); v.xyz/=v.w; vec3 P=(cw*vec4(v.xyz,1.)).xyz; vec3 d=P-cam; float te=length(d); d/=te; bool sky=z>=1.; 
        if(sky){ te=d.y<-.0005?min(-cam.y/d.y,9000.):9000.; }
        vec3 hq=fract(vec3(gl_FragCoord.xyx)*.1031+floor(sub/64.)*.137); hq+=dot(hq,hq.yzx+33.33); float ign=fract((hq.x+hq.y)*hq.z); int sk=int(sub)&15,sk0=sk&1,sk1=(sk>>1)&1,sk2=(sk>>2)&1,sk3=(sk>>3)&1; ivec2 bp=(ivec2(gl_FragCoord.xy)+ivec2(2*sk0+sk2,2*(sk0^sk1)+(sk2^sk3)))&3; int bx=bp.x^bp.y; float bay=float(((bx&1)<<3)|((bp.y&1)<<2)|(bx&2)|((bp.y&2)>>1))/16.; float j=fract(bay+ign*.0625+floor(sub/16.)*.0386); /* 4x4 stratified, cancelled by the 4x4 reconstruction filter */ float j2=fract(ign*7.13+sub*.75487767);
        float mu=dot(d,sun);
        Lacc=vec3(0.); Tacc=1.; tsum=0.; wsum=0.;
        if(!sky){ float ta=0.; if(on.x>.5) ta+=tauAt(L0,a0,b0,P); if(on.y>.5) ta+=tauAt(L1,a1,b1,P); shade=mix(.52,1.,exp(-ta*smokeW*.9)); }
        if(on.y>.5) vol(D1,L1,S1,a1,b1,p1,adv1,d,te,j,mu);
        if(on.x>.5) vol(D0,L0,S0,a0,b0,p0,adv0,d,te,j,mu);
        float ts=wsum>0.?tsum/wsum:1e9; float Ts=Tacc;
        // haze: quadratic steps with sun + sky shadow maps, then an analytic tail. From above, the samples are spent inside the mist layer
        const int N=16; float top_=max(dust>0.?dustH*3.2:0.,18.); float t0=(cam.y>top_&&d.y<-.001)?min((cam.y-top_)/-d.y,te):0.; float D=min(te,t0+tmax)-t0; vec3 Lh=vec3(0.); float T=1.,Tsm=1.;
        vec3 amb=fogAmb; float ph=.62*hg(mu,g)+.26*hg(mu,.35)+.12*.0796; vec3 sunS=fogSun*ph*hazeSun;
        if(t0>0.){ float a=tail(d,0.,t0); Lh+=(1.-a)*(sunS*.92+amb*.32)*hazeC; T*=a; if(ts>=t0) Tsm*=a; }
        for(int i=0;i<N;i++){ float x=(float(i)+j)/float(N); float t=t0+D*x*x,dt=2.*D*x/float(N); vec3 p=cam+d*t; 
          float n=.5; float du=0.; if(dust>0.) du=mist(p,n); else n=textureLod(tN,p*vec3(.021,.034,.021)+wind*.006,0.).a; float hz=haze*exp(-max(p.y,-3.)/hazeH)*(1.-hazeN+hazeN*2.*n)*mix(.12,1.,smoothstep(hazeR.x,hazeR.y,t));
          float s=hz+du; float vs=mix(1.,shd(tSun,mSun,p),shadowW),vk=shd(tSky,mSky,p); if(on.x>.5) vs*=exp(-tauAt(L0,a0,b0,p)*smokeW*.8);
          vec3 al=(hz*hazeC+du*dustC*1.15)/max(s,1e-6);
          vec3 S=sunS*vs+amb*(.04+.96*vk)*.32;
          float tr=exp(-s*dt); float w=t>ts?Ts:1.; if(t<ts) Tsm*=tr; Lh+=w*T*(1.-tr)*S*al; 
          if(gate.y>0.&&p.z>-3.&&p.z<34.&&p.y>-1.){ vec3 B=normalize(vec3(.17,-.16,1.)); vec3 q=p-B*((p.z+3.)/B.z); float ax_=abs(q.x); float top=ax_<4.2?6.3+sqrt(max(17.64-q.x*q.x,0.)):0.; float open=smoothstep(4.25,3.8,ax_)*smoothstep(top+.1,top-.5,q.y); float el=atan(p.y,p.z+2.6); open*=smoothstep(gate.x+.005,gate.x+.05,el); // sun through the gate, above the falling deck
            if(open>0.){ float sk=textureLod(tN,vec3(q.x*.055,q.y*.055,.37+wind.x*.003),0.).a; sk=smoothstep(.36,.66,sk)*.85+.15; float nz=textureLod(tN,p*.05+wind*.02,0.).g; Lh+=w*T*dt*fogSun*ph*gate.y*open*sk*(.4+1.1*nz)*exp(-p.z*.022); } }
          T*=tr; }
        float tm=t0+tmax; if(te>tm){ vec3 S=(sunS*.92+amb*.32)*hazeC; float mid=clamp(ts,tm,te); float q0=tail(d,tm,mid),q1=tail(d,mid,te); Lh+=T*(1.-q0)*S; if(mid>tm&&ts<te) Tsm*=q0; T*=q0; Lh+=(ts<te?Ts:1.)*T*(1.-q1)*S; T*=q1; }
        vec3 o=Lacc*min(Tsm,1.)+Lh; float al=T*Ts*shade; 
        // homogeneous dust swallowing everything
        if(veil.x>0.){ float tv=exp(-veil.x*te); vec3 q=d*.55+vec3(0.,-.05,.09)*veilK.z; float n=textureLod(tN,q*.55,0.).a*.6+textureLod(tN,q*1.7+textureLod(tC,q*.7,0.).xyz*.3,0.).g*.4; vec3 vc=veil.yzw*(1.+(n-.5)*.75*veilK.w)*(.86+.34*sat(d.y*1.2+.4))+veilS*(hg(mu,.45)*2.2)*(.7+.6*n); 
          float tf=exp(-veil.x*min(te,ts)),gv=1.-tf+(ts<te?Ts:1.)*(tf-tv); al*=tv; o=o*mix(exp(-veil.x*min(min(te,ts),7.)*.5),tf,.5)+vc*gv; }
        if(fl[0].w>0.) { float jh=fract(ign+sub*.61803399); o+=halo(d,te,fl[0],jh,4,ts,Ts); } for(int k=1;k<${NL};k++) if(fl[k].w>0.) o+=halo(d,te,fl[k],fract(ign+sub*.61803399+float(k)*.37),1,ts,Ts);
        if(!(o.r>=0.&&o.g>=0.&&o.b>=0.&&al>=0.)){ o=vec3(0.); al=1.; } gl_FragColor=vec4(min(o,vec3(200.)),al); }`, this.U);
    // depth-aware upsampling of the (half-res) volumetric layer: rgb = light added, a = transmittance
    this.up = new Pass(/* glsl */`uniform sampler2D tCol,tDepth,tV; uniform vec2 jit,lr; varying vec2 vUv; vec4 bs(float f){ float g=1.-f; return vec4(g*g*g,3.*f*f*f-6.*f*f+4.,3.*g*g*g-6.*g*g+4.,f*f*f)/6.; } float lin(float z){ return 1./max(1.-z,2e-5); }
      void main(){ float z0=lin(textureLod(tDepth,vUv,0.).r); vec2 g=(vUv-jit)*lr-.5; vec2 i=floor(g),f=g-i; vec4 A=vec4(0.); float W=0.;
        vec4 bx_=bs(f.x),by_=bs(f.y); for(int y=0;y<4;y++) for(int x=0;x<4;x++){ vec2 c=(i+vec2(x,y)-.5)/lr; float z=lin(textureLod(tDepth,c+jit,0.).r); float w=(bx_[x]*by_[y]+.0008)/(.02+abs(z-z0)/min(z,z0)); A+=w*textureLod(tV,c,0.); W+=w; } A/=W;
        vec3 sc=texture2D(tCol,vUv).rgb; if(!(sc.r>=0.&&sc.g>=0.&&sc.b>=0.)) sc=vec3(.02); /* NaN shading -> dark cloth, still fogged */ vec3 col=min(sc,vec3(300.))*A.a+A.rgb; if(!(col.r>=0.&&col.g>=0.&&col.b>=0.)) col=vec3(0.); gl_FragColor=vec4(col,1.); }`, this.U);
    this.rts = {};
  }
  res = .5;
  setVol(i, v, q) { const u = this.U; const s = String(i), k = v && !v.empty; u.on.value.setComponent(i, k ? 1 : 0); u['D' + s].value = k ? v.D.texture : this.e3; u['L' + s].value = k ? v.Lt.texture : this.e3; u['S' + s].value = k ? v.Sd.texture : this.e3; if (k) { u['a' + s].value.copy(v.min); u['b' + s].value.copy(v.max); u['p' + s].value.set(...q); u['adv' + s].value.copy(v.drift); } }
  render(time, ctx, src, dst) {
    const u = this.U, l = ctx.light, c = ctx.camera; u.tCol.value = src.texture; u.tDepth.value = src.depthTexture; u.ip.value = c.projectionMatrixInverse; u.cw.value = c.matrixWorld; u.cam.value.copy(c.position); u.sub.value = time.sub + (time.frame % 31) * 64;
    u.sun.value.copy(ctx.sun.position).sub(ctx.sun.target.position).normalize(); u.sunC.value.set(...l.sunColor).multiplyScalar(l.sunIntensity); u.top.value.set(...l.skyTop).multiplyScalar(l.skyIntensity); u.hor.value.set(...l.skyHorizon).multiplyScalar(l.skyIntensity); u.gnd.value.set(...l.ground);
    u.tSun.value = ctx.sun.shadow.map.depthTexture; u.tSky.value = ctx.sky.shadow.map.depthTexture; u.mSun.value.copy(ctx.sun.shadow.matrix); u.mSky.value.copy(ctx.sky.shadow.matrix);
    const k = this.res, w = Math.round(ctx.W * k), h = Math.round(ctx.H * k), rt = this.rts[k] ??= new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const H = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }; u.jit.value.set((H(time.sub + 1, 2) - .5) / w, (H(time.sub + 1, 5) - .5) / h); u.lr.value.set(w, h);
    this.pass.render(ctx.renderer, rt); u.tV.value = rt.texture; this.up.render(ctx.renderer, dst); u.tV.value = null;
  }
}
