// Frame pipeline: opaque -> copy -> water and glow -> volumetrics -> bloom -> ACES -> FXAA.
import * as THREE from 'three';
import { G, COMMON, Pass, useG, sunDir } from './common.js';
import { HALO, CENOTE } from './path.js';

const HF = THREE.HalfFloatType;
const COPY = `varying vec2 vUv;uniform sampler2D a,b;void main(){gl_FragColor=texture2D(a,vUv);gl_FragDepth=texture2D(b,vUv).r;}`;
export class Post {
  constructor(r, quality) {
    this.r = r; this.q = quality; this.frame = 0; this.pv = new THREE.Matrix4(); this.ppv = new THREE.Matrix4(); this.sunS = new THREE.Vector3(); this.first = true;
    const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    const dt = () => { const d = new THREE.DepthTexture(4, 4, THREE.FloatType); d.minFilter = d.magFilter = THREE.NearestFilter; return d; };
    this.A = rt({ depthBuffer: true, depthTexture: dt() }); this.B = rt({ depthBuffer: true, depthTexture: dt() });
    this.prev = rt(); this.hdr = rt(); this.ldr = rt({ type: THREE.UnsignedByteType }); this.vol = [0, 1].map(() => rt({ count: 2, minFilter: THREE.NearestFilter, magFilter: THREE.LinearFilter })); this.ray = rt();
    this.mips = Array.from({ length: 6 }, () => rt()); this.ups = Array.from({ length: 5 }, () => rt());
    this.copy = new Pass(COPY, { a: { value: null }, b: { value: null } }, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth });
    this.volP = new Pass(`in vec2 vUv;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
      uniform sampler2D tDep,tH0,tH1;uniform mat4 iPV,pPV;uniform vec3 cam,pcam;uniform vec2 pr;uniform float fr,blend,uSteps;${COMMON}
      float hg(float m,float g){return .0796*(1.-g*g)/pow(1.+g*g-2.*g*m,1.5);}
      float cd(vec3 p,bool hq){float h=(p.y-CLOUD_LO)/(CLOUD_HI-CLOUD_LO);if(h<=0.||h>=1.)return 0.;float cv=cloudCover(p.xz);if(cv<.03)return 0.;
        float pf=smoothstep(0.,.10,h)*smoothstep(1.,mix(.25,.62,cv),h);vec3 w=p+vec3(uTime*3.,0.,-uTime*2.);
        float b=textureLod(uN3,w*vec3(.00125,.0017,.00125),0.).r;float d=b*pf-(1.-cv*1.05)*.78;if(d<=0.)return 0.;
        if(hq){float e=textureLod(uN3,w*.0068+vec3(0.,-uTime*.01,0.),0.).g;float e2=textureLod(uN3,w*.021,0.).g;d-=((1.-e)*.30+(1.-e2)*.13)*(1.-smoothstep(.1,.6,d))*1.;}
        return clamp(d*3.1,0.,1.)*.052;}
      float mist(vec3 p){float m=.00016*exp(-max(p.y,0.)/90.);
        vec2 q=p.xz-vec2(${HALO.x.toFixed(1)},${HALO.z.toFixed(1)});float n=textureLod(uN3,p*vec3(.004,.006,.004)+vec3(uTime*.006,-uTime*.012,0.),0.).a;n=smoothstep(.28,.78,n);
        m+=.0024*exp(-dot(q,q)/(380.*380.))*exp(-max(p.y,0.)/54.)*n;
        q=p.xz-vec2(${CENOTE.x.toFixed(1)},${CENOTE.z.toFixed(1)});m+=.0034*exp(-dot(q,q)/(230.*230.))*exp(-max(p.y,0.)/210.)*n;
        if(p.z<-2350.&&p.z>-3900.)m+=.0015*exp(-max(p.y,0.)/62.)*n; if(p.z<-7000.)m+=.0003*exp(-max(p.y,0.)/75.)*n; return m;}
      void main(){
        float z=textureLod(tDep,vUv,0.).r;vec4 h=iPV*vec4(vUv*2.-1.,min(z,.999999)*2.-1.,1.);vec3 wp=h.xyz/h.w;vec3 rd=wp-cam;float tm=length(rd);rd/=tm;bool sky=z>.99999;if(sky)tm=16000.;
        float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+fr*5.588238,vec2(.06711056,.00583715))));float mu=dot(rd,uSunDir);
        // light in the low air, shadowed by the land: shafts
        vec3 L=vec3(0.);float T=1.;float R=min(tm,1700.);float pt=0.;float ph=hg(mu,.72)*1.0+hg(mu,.1)*.55;vec3 amb=skyCol(vec3(0.,.5,0.))*.6+skyCol(normalize(vec3(rd.x,.12,rd.z)))*.5;
        float cm=caveMask(cam);
        const int NF=14;for(int i=0;i<NF;i++){float f=(float(i)+j)/float(NF);float t=f*f*R;float dt=(2.*f/float(NF))*R;vec3 p=cam+rd*t;float d=mist(p);float sv=sunVis(p);float cv=cm>0.||rd.z<0.?caveMask(p):0.;
          d+=cv*.0006; float a=1.-exp(-d*dt);vec3 li=uSunCol*sv*ph*1.25+amb*skyVis(p)+caveGlow(p)*cv*.42;L+=T*a*li;T*=1.-a;}
        // clouds
        float t0=(CLOUD_LO-cam.y)/rd.y,t1=(CLOUD_HI-cam.y)/rd.y;if(t0>t1){float s=t0;t0=t1;t1=s;}t0=max(t0,0.);t1=min(t1,min(tm,9000.));float mt=sky?6000.:tm;vec3 CL=vec3(0.);float CT=1.;
        if(t1>t0&&cm<.5){float len=min(t1-t0,3400.);float N=uSteps;float dt=len/N;float t=t0+dt*j;float wsum=0.,tsum=0.;float p1=hg(mu,.80)*.9+hg(mu,.18)*.9+hg(mu,-.2)*.25;
          vec3 skA=skyCol(vec3(0.,1.,0.))*1.5+skyCol(normalize(vec3(-uSunDir.x,.2,-uSunDir.z)))*.45,skB=vec3(.62,.57,.53)*.72;
          for(int i=0;i<44;i++){if(float(i)>=N||CT<.02)break;vec3 p=cam+rd*t;float d=cd(p,true);if(d>0.){float od=0.;float ls=16.;vec3 lp=p;for(int k=0;k<4;k++){lp+=uSunDir*ls;od+=cd(lp,k<1)*ls;ls*=1.9;}
              float hh=(p.y-CLOUD_LO)/(CLOUD_HI-CLOUD_LO);float be=exp(-od*.85)+.38*exp(-od*.20)+.10*exp(-od*.05);float pw=1.-.72*exp(-d*70.);vec3 li=uSunCol*be*p1*pw*2.5+mix(skB,skA,smoothstep(0.,.85,hh))*.72;
              float a=1.-exp(-d*dt);float w=CT*a;CL+=w*li;wsum+=w;tsum+=w*t;CT*=1.-a;}t+=dt;}
          if(wsum>.001){mt=tsum/wsum;vec3 cp=cam+rd*mt;vec4 a=air(cam,cp);vec3 AT=exp(-a.w*vec3(.78,1.,1.32));float f=smoothstep(8200.,5200.,mt);vec3 ac=skyCol(normalize(vec3(rd.x,max(rd.y,0.)*.6+.035,rd.z)));CL=CL*AT+ac*(1.-AT)*(1.-CT);CL*=f;CT=mix(1.,CT,f);}}
        vec4 cur=vec4(L+T*CL,T*CT);
        // temporal reprojection
        float rt=min(mt,tm);vec3 rp=cam+rd*rt;vec4 pc=pPV*vec4(rp,1.);vec2 pu=pc.xy/pc.w*.5+.5;
        if(blend>0.&&pc.w>0.&&pu.x>0.&&pu.x<1.&&pu.y>0.&&pu.y<1.){float od=textureLod(tH1,pu,0.).r;float nd=min(tm,16000.);float exp0=sky?nd:length(wp-pcam);float ok=1.-smoothstep(.06,.22,abs(od-exp0)/max(min(od,exp0),1.));vec4 hc=textureLod(tH0,pu,0.);cur=mix(cur,hc,blend*ok);}
        o0=cur;o1=vec4(min(tm,16000.),0.,0.,1.);}`, useG({ tDep: { value: null }, tH0: { value: null }, tH1: { value: null }, iPV: { value: new THREE.Matrix4() }, pPV: { value: new THREE.Matrix4() }, cam: { value: new THREE.Vector3() }, pcam: { value: new THREE.Vector3() }, pr: { value: new THREE.Vector2(1, 5000) }, fr: { value: 0 }, blend: { value: 0 }, uSteps: { value: 30 } }), { glslVersion: THREE.GLSL3, vertexShader: `out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}` });
    const LIN = `uniform vec2 pr;float lin(float d){return 2.*pr.x*pr.y/(pr.y+pr.x-(d*2.-1.)*(pr.y-pr.x));}`;
    this.comp = new Pass(`varying vec2 vUv;uniform sampler2D tC,tD,tV,tV1;uniform vec2 vr;uniform mat4 iPV;uniform vec3 cam;
      void main(){float z=texture2D(tD,vUv).r;vec4 h=iPV*vec4(vUv*2.-1.,min(z,.999999)*2.-1.,1.);float d=z>.99999?16000.:min(distance(h.xyz/h.w,cam),16000.);
        vec2 f=vUv*vr-.5;vec2 b=floor(f),w=f-b;vec4 s=vec4(0.);float ws=0.;for(int i=0;i<16;i++){vec2 o=vec2(i&3,i>>2)-1.;ivec2 c=ivec2(clamp(b+o,vec2(0.),vr-1.));float q=texelFetch(tV1,c,0).r;vec2 e=o-w;float bw=exp(-dot(e,e)*.75);float dw=1./(.02+abs(q-d)/max(min(q,d),1.));float k=bw*dw;s+=texelFetch(tV,c,0)*k;ws+=k;}s/=ws;
        vec3 c=texture2D(tC,vUv).rgb*s.a+s.rgb;gl_FragColor=vec4(min(max(c,0.),vec3(60.)),s.a);}`, { tC: { value: null }, tD: { value: null }, tV: { value: null }, tV1: { value: null }, vr: { value: new THREE.Vector2() }, iPV: { value: new THREE.Matrix4() }, cam: { value: new THREE.Vector3() } });
    this.rayP = new Pass(`varying vec2 vUv;uniform sampler2D tC,tD;uniform vec3 sun;uniform float asp,fr;
      void main(){vec2 dl=(sun.xy-vUv)*vec2(1.);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+fr*5.588238,vec2(.06711056,.00583715))));vec3 s=vec3(0.);float w=1.,ws=0.;
        for(int i=0;i<26;i++){vec2 u=vUv+dl*(float(i)+j)/26.*.92;float sk=step(.99999,textureLod(tD,u,0.).r);vec2 q=(u-sun.xy)*vec2(asp,1.);float foc=exp(-dot(q,q)*7.);s+=min(textureLod(tC,u,0.).rgb,vec3(5.))*sk*foc*w;ws+=w;w*=.965;}
        gl_FragColor=vec4(s/ws*sun.z,1.);}`, { tC: { value: null }, tD: { value: null }, sun: { value: new THREE.Vector3() }, asp: { value: 1.6 }, fr: { value: 0 } });
    this.down = new Pass(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float th;vec3 S(float x,float y){vec3 c=min(textureLod(t,vUv+vec2(x,y)*px,0.).rgb,vec3(24.));if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th*.55,th*2.2,l);c/=1.+dot(c,vec3(.02));}return c;}
      void main(){vec3 a=S(-1.,-1.)+S(1.,-1.)+S(-1.,1.)+S(1.,1.);vec3 b=S(-2.,-2.)+S(2.,-2.)+S(-2.,2.)+S(2.,2.);vec3 c=S(-2.,0.)+S(2.,0.)+S(0.,-2.)+S(0.,2.);gl_FragColor=vec4(a*.125+b*.03125+c*.0625+S(0.,0.)*.125,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
    this.up = new Pass(`varying vec2 vUv;uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 s=vec3(0.);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){float w=float((2-abs(x))*(2-abs(y)))/16.;s+=textureLod(t,vUv+vec2(x,y)*px,0.).rgb*w;}gl_FragColor=vec4(textureLod(b,vUv,0.).rgb+s*k,1.);}`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: .8 } });
    this.fin = new Pass(`varying vec2 vUv;uniform sampler2D tC,tB,tR,tD;uniform vec3 sun;uniform float time,speed,fade,expo,sat,asp,flash,vig;uniform vec3 fadeCol;uniform vec2 focus;
      vec3 RRT(vec3 v){vec3 a=v*(v+.0245786)-.000090537;vec3 b=v*(.983729*v+.4329510)+.238081;return a/b;}
      vec3 aces(vec3 c){const mat3 I=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777);const mat3 O=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);return clamp(O*RRT(I*(c/.6)),0.,1.);}
      float h(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
      void main(){vec2 d=vUv-focus;float r=length(d*vec2(asp,1.));float bl=speed*smoothstep(.30,1.15,r)*.040;float j=h(gl_FragCoord.xy+fract(time)*61.);vec3 c=vec3(0.);
        if(bl>.0008){for(int i=0;i<7;i++){float t=(float(i)+j)/7.;c+=texture2D(tC,vUv-d*bl*t).rgb;}c/=7.;}else c=texture2D(tC,vUv).rgb;
        float ca=.0009+speed*.0016;c.r=mix(c.r,texture2D(tC,vUv-d*(bl*.5+ca*r*2.)).r,.6);c.b=mix(c.b,texture2D(tC,vUv-d*(bl*.5-ca*r*2.)).b,.6);
        vec3 b=texture2D(tB,vUv).rgb;c+=b*.045+texture2D(tR,vUv).rgb*.11;
        // soft ghost of the sun on the visor
        if(sun.z>0.){vec2 g=(1.-sun.xy)*.0+vec2(.5)+(vec2(.5)-sun.xy)*.62;float gr=length((vUv-g)*vec2(asp,1.));c+=vec3(.05,.12,.10)*sun.z*smoothstep(.085,.075,gr)*smoothstep(.0,.08,gr)*.2;g=vec2(.5)+(vec2(.5)-sun.xy)*1.25;gr=length((vUv-g)*vec2(asp,1.));c+=vec3(.16,.08,.03)*sun.z*exp(-pow((gr-.15)/.012,2.))*.14;}
        c*=expo;c=aces(c);
        float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c=mix(c,c*c*(3.-2.*c),.18);c+=vec3(-.006,.006,.012)*(1.-smoothstep(0.,.35,l));
        c*=1.-vig*smoothstep(.45,1.25,r);c=pow(max(c,0.),vec3(1./2.2));c=mix(c,fadeCol,fade);c+=flash*vec3(1.,.93,.8);c+=(j-.5)*.014;gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));}`,
      { tC: { value: null }, tB: { value: null }, tR: { value: null }, tD: { value: null }, sun: { value: new THREE.Vector3() }, time: G.uTime, speed: { value: 0 }, fade: { value: 0 }, fadeCol: { value: new THREE.Color(1, .97, .92) }, expo: { value: .62 }, sat: { value: 1.12 }, asp: { value: 1.6 }, flash: { value: 0 }, vig: { value: .34 }, focus: { value: new THREE.Vector2(.5, .5) } });
    this.fxaa = new Pass(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;
      void main(){vec4 m=textureLod(t,vUv,0.);float n=textureLod(t,vUv+vec2(0,px.y),0.).a,s=textureLod(t,vUv-vec2(0,px.y),0.).a,e=textureLod(t,vUv+vec2(px.x,0),0.).a,w=textureLod(t,vUv-vec2(px.x,0),0.).a;float lo=min(m.a,min(min(n,s),min(e,w))),hi=max(m.a,max(max(n,s),max(e,w)));float rg=hi-lo;vec3 c=m.rgb;
        if(rg>max(.035,hi*.1)){float nw=textureLod(t,vUv+vec2(-px.x,px.y),0.).a,ne=textureLod(t,vUv+px,0.).a,sw=textureLod(t,vUv-px,0.).a,se=textureLod(t,vUv+vec2(px.x,-px.y),0.).a;vec2 d=vec2(-((nw+ne)-(sw+se)),((nw+sw)-(ne+se)));float rd=max((nw+ne+sw+se)*.03125,.0078);d=clamp(d/(min(abs(d.x),abs(d.y))+rd),-8.,8.)*px;d.y=-d.y*-1.;
          vec3 a=.5*(textureLod(t,vUv+d*(1./3.-.5),0.).rgb+textureLod(t,vUv+d*(2./3.-.5),0.).rgb);vec4 q=.25*(textureLod(t,vUv-d*.5,0.)+textureLod(t,vUv+d*.5,0.));vec3 b=a*.5+q.rgb;float lb=dot(b,vec3(.299,.587,.114));c=(lb<lo||lb>hi)?a:b;}
        else{vec3 bl=(textureLod(t,vUv+vec2(px.x,0),0.).rgb+textureLod(t,vUv-vec2(px.x,0),0.).rgb+textureLod(t,vUv+vec2(0,px.y),0.).rgb+textureLod(t,vUv-vec2(0,px.y),0.).rgb)*.25;c=clamp(c+(c-bl)*.35,0.,1.);}
        gl_FragColor=vec4(c,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() } });
  }
  passes() { return [this.copy, this.volP, this.comp, this.rayP, this.down, this.up, this.fin, this.fxaa]; }
  size(w, h) {
    this.w = w; this.h = h; this.first = true;
    for (const t of [this.A, this.B, this.prev, this.hdr, this.ldr]) t.setSize(w, h);
    const vd = this.q.vol; this.vw = Math.ceil(w / vd); this.vh = Math.ceil(h / vd); this.vol.forEach(v => v.setSize(this.vw, this.vh)); this.ray.setSize(w >> 2, h >> 2);
    let a = w, b = h; this.mips.forEach((m, i) => { a = Math.max(a >> 1, 2); b = Math.max(b >> 1, 2); m.setSize(a, b); if (i < 5) this.ups[i].setSize(a, b); });
  }
  render(sc, cam, target = null) {
    const r = this.r, f = this.frame++, { A, B } = this;
    this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const ipv = this.pv.clone().invert();
    r.setRenderTarget(A); r.clear(); r.render(sc.opaque, cam);
    this.copy.u.a.value = A.texture; this.copy.u.b.value = A.depthTexture; this.copy.render(r, B);
    const wu = sc.water.u; wu.tCol.value = A.texture; wu.tDep.value = A.depthTexture; wu.tPrev.value = this.first ? A.texture : this.prev.texture;
    r.autoClear = false; r.setRenderTarget(B); r.render(sc.glass, cam);
    // volumetrics
    const a = this.vol[f & 1], b = this.vol[1 - (f & 1)], v = this.volP.u; v.tDep.value = B.depthTexture; v.tH0.value = b.textures[0]; v.tH1.value = b.textures[1]; v.iPV.value.copy(ipv); v.pPV.value.copy(this.ppv);
    v.cam.value.copy(cam.position); v.fr.value = f % 64; v.blend.value = this.first ? 0 : this.q.blend ?? .86; v.uSteps.value = this.q.steps; this.volP.render(r, a); v.pcam.value.copy(cam.position);
    const c = this.comp.u; c.tC.value = B.texture; c.tD.value = B.depthTexture; c.tV.value = a.textures[0]; c.tV1.value = a.textures[1]; c.vr.value.set(this.vw, this.vh); c.iPV.value.copy(ipv); c.cam.value.copy(cam.position); this.comp.render(r, this.hdr);
    this.ppv.copy(this.pv);
    // sun on screen
    const s = this.sunS.copy(cam.position).addScaledVector(sunDir, 5000).project(cam); const front = sunDir.dot(cam.getWorldDirection(new THREE.Vector3())) > .05; const edge = Math.max(Math.abs(s.x), Math.abs(s.y)); const k = front ? Math.max(0, 1 - Math.max(0, edge - .8) / .9) : 0;
    const ru = this.rayP.u; ru.tC.value = this.hdr.texture; ru.tD.value = B.depthTexture; ru.sun.value.set(s.x * .5 + .5, s.y * .5 + .5, k * sc.sunK); ru.asp.value = this.w / this.h; ru.fr.value = f % 64; this.rayP.render(r, this.ray);
    let src = this.hdr; this.mips.forEach((m, i) => { const d = this.down.u; d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.th.value = i ? 0 : 1.5; this.down.render(r, m); src = m; });
    let up = this.mips[5]; for (let i = 4; i >= 0; i--) { const u = this.up.u; u.t.value = up.texture; u.px.value.set(1 / up.width, 1 / up.height); u.b.value = this.mips[i].texture; this.up.render(r, this.ups[i]); up = this.ups[i]; }
    const F = this.fin.u; F.tC.value = this.hdr.texture; F.tB.value = up.texture; F.tR.value = this.ray.texture; F.asp.value = this.w / this.h; F.sun.value.set(s.x * .5 + .5, s.y * .5 + .5, k * sc.sunK); this.fin.render(r, this.ldr);
    this.fxaa.u.t.value = this.ldr.texture; this.fxaa.u.px.value.set(1 / this.w, 1 / this.h); this.fxaa.render(r, target);
    [this.prev, this.hdr] = [this.hdr, this.prev]; r.autoClear = true; this.first = false;
  }
}
