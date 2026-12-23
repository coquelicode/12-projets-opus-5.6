// Volumetric cloudscape rendered once per frame into a camera-aligned tangent-plane map, then shown by a full-screen triangle
// drawn first in the scene (no depth write), so it is correct for every jittered / lens-offset sub-frame.
import * as THREE from 'three'; import { Pass } from '../engine.js';
const MARGIN = 1.16;
export class Sky {
  constructor(ctx, noise) {
    const w = Math.round(ctx.W * .7), h = Math.round(ctx.H * .7); this.r = ctx.renderer; this.t = new THREE.Vector2();
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    const V = () => ({ value: new THREE.Vector3() }), S = (v = 0) => ({ value: v });
    this.B = { X: V(), Y: V(), Z: V(), tanh: { value: new THREE.Vector2() } };
    this.p = new Pass(/* glsl */`precision highp sampler3D; uniform sampler3D tN; uniform vec3 X,Y,Z,sun,sunC,top,hor,cam; uniform vec2 tanh; uniform float cov,dark,time,dens,cirrus,glow,H0,H1,scale,frame,flam,flam2,deck,dawn,gain; varying vec2 vUv;
      float hg(float c,float g){ float k=1.+g*g-2.*g*c; return (1.-g*g)/(12.566*k*sqrt(k)); }
      float sat(float x){return clamp(x,0.,1.);}
      vec3 wind; float gcov;
      float cloud(vec3 p,float lod){ float h=(p.y-H0)/(H1-H0); if(h<=0.||h>=1.) return 0.; vec3 w=(p+wind)*scale; w.x+=h*300.;
        float c=textureLod(tN,vec3(w.xz*6.e-5,.31),0.).a*.6+textureLod(tN,vec3(w.zx*1.7e-4,.77),0.).a*.4; c=smoothstep(.63-cov*.28,.80-cov*.28,c); if(c<=.01) return 0.;
        float tp=.18+.82*c*c; float body=(1.-h/tp)*(.35+.9*c)-.30; if(body<-.75) return 0.; 
        float b=textureLod(tN,w*2.7e-4,0.).g*.62+textureLod(tN,w.zxy*vec3(6.1e-4),0.).g*.38; float d=body+(b-.50)*1.25*smoothstep(0.,.3,c)-.25*(1.-smoothstep(0.,.3,c)); 
        if(lod<.5){ float e=textureLod(tN,w*1.9e-3,0.).b*.65+textureLod(tN,w*5.3e-3,0.).b*.35; d+=(e-.55)*.42*(.4+.6*h); }
        return smoothstep(0.,.30,d)*smoothstep(0.,.06,h)*mix(.55,1.,h); }
      void main(){ vec2 s=(vUv*2.-1.)*tanh; vec3 d=normalize(X*s.x+Y*s.y-Z); wind=vec3(time*9.+3000.,0.,time*4.-9000.);
        float mu=dot(d,sun); float y=max(d.y,0.);
        float az=smoothstep(.15,.985,mu); vec3 hr=mix(hor,mix(vec3(.20,.22,.36),hor*vec3(1.15,.95,.62),az),flam2); vec3 col=mix(hr*.62,top*.78,1.-exp(-y*mix(4.2,6.5,flam2))); float sg=1.-smoothstep(0.,.5,abs(d.y)); 
        vec3 sc=sunC; vec3 sr=pow(sc/7.,vec3(1.35))*7.; col+=sr*(hg(mu,.60)*.16*sg+hg(mu,.86)*.055+hg(mu,.97)*.010)*glow;
        col=mix(col,col*vec3(1.05,.82,.72)+hor*vec3(.12,.03,.0),flam*exp(-y*5.)*(.4+.6*sat(mu)));
        // high cirrus, stretched by the wind
        if(d.y>.01){ vec2 q=d.xz/(d.y+.06)*7000.+wind.xz; float a=textureLod(tN,vec3(q.x*2.2e-5,q.y*7e-5,.2),0.).a,b=textureLod(tN,vec3(q.x*9e-5,q.y*2.6e-4,.6),0.).a; float c=smoothstep(.45,.85,a*.65+b*.45)*cirrus*smoothstep(.01,.12,d.y);
          col+=(sr*(hg(mu,.55)*.55+.03)+hor*.10)*c; }
        // cumulus slab
        float T=1.; vec3 L=vec3(0.); float tm=0.,wm=0.;
        if(d.y>.004&&dawn<.5&&cov>.001){ float a=(H0-cam.y)/d.y,b=(H1-cam.y)/d.y; a=max(a,0.); b=min(b,a+17000.); 
          if(a<60000.){ const int N=72; float ds=(b-a)/float(N); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+frame*.0)); float t=a+ds*j; float lod=a>38000.?1.:0.;
            float ph=.34*hg(mu,.8)+.4*hg(mu,.35)+.36*hg(mu,-.25); 
            for(int i=0;i<N;i++){ vec3 p=cam+d*t; float de=cloud(p,lod); if(de>.002){ float sg_=de*dens; 
                float tau=0.,ls=55.,lt=0.; for(int k=0;k<6;k++){ lt+=ls*.5; tau+=cloud(p+sun*lt,1.)*ls; lt+=ls*.5; ls*=1.75; } tau*=dens;
                float ms=exp(-tau)*1.+exp(-tau*.28)*.42+exp(-tau*.07)*.12; float powd=1.-.75*exp(-de*dens*170.-tau*.6);
                float hh=sat((p.y-H0)/(H1-H0)); vec3 amb=mix(hor*.34,top*.95+hor*.18,.25+.75*hh)*(1.-dark*.72)*mix(.42,1.,hh);
                vec3 Sx=(sr*mix(vec3(1.),vec3(1.3,.80,.62),flam)*ph*ms*powd*3.1+amb*.66)*mix(vec3(1.),vec3(.62,.55,.5),dark); float tr=exp(-sg_*ds); L+=T*(1.-tr)*Sx; wm+=T*(1.-tr); tm+=T*(1.-tr)*t; T*=tr; if(T<.01) break; }
              t+=ds; } } }
        float cd=wm>0.?tm/wm:0.; float at=exp(-cd/26000.); vec3 far=mix(hor*.62,col,.55); L=mix(far*(1.-T),L,at);
        float ang=acos(clamp(mu,-1.,1.)); float disc=smoothstep(.0135,.0115,ang); col+=sc*disc*22.*T*T*(1.-.95*deck)+sc*exp(-ang*22.)*.32*glow;
        col=col*T+L;
        if(deck>0.&&d.y>0.){ // long dark stratus deck lit from beneath: calm dark upper sky, molten rims
          vec2 q=d.xz/(d.y+.10); 
          #define DK(q,e) (textureLod(tN,vec3((q)*vec2(.045,.16)+vec2(time*4e-4,.3),.13),0.).a*.62+textureLod(tN,vec3((q)*vec2(.13,.52)+.4,.53),0.).a*.28+textureLod(tN,vec3((q)*vec2(.5,1.7)+.1,.23),0.).g*.12+smoothstep(.055,.135,e)*.50)
          float a=smoothstep(.56,.80,DK(q,d.y)); vec3 dl=normalize(d+(sun-d)*.10-vec3(0.,.012,0.)); vec2 q2=dl.xz/(dl.y+.10); float a2=smoothstep(.50,.86,DK(q2,dl.y)); float under=clamp(a-a2*.8,0.,1.);
          vec3 dc=mix(vec3(.085,.090,.155),vec3(.16,.10,.12),az)*.72; vec3 rim=sr*vec3(1.1,.95,.7); float warm=.25+.75*smoothstep(.45,.98,mu); dc+=rim*warm*(under*.62+a*(1.-a)*.60)*(1.-smoothstep(.11,.21,d.y)*.92);
          col=mix(col,dc,a*.94*deck); }
        if(dawn>0.&&d.y>0.){ // moody dawn: two layers of torn stratocumulus, silver-gold where the sun burns through the gaps, dark bellies, darker top; calm behind the fortress
          float calm=smoothstep(.10,.42,abs(d.x/min(d.z,-.05)))*.75+.25; if(d.z>-.05) calm=1.; calm=mix(calm,1.,smoothstep(.25,.6,d.y));
          vec2 sd=normalize(sun.xz/(max(sun.y,.05)+.16)-d.xz/(d.y+.16)+1e-4); vec3 back=mix(col,top*1.5+hor*.10,.45*smoothstep(.04,.3,d.y))*mix(1.05,.60,smoothstep(.05,.55,d.y)); vec3 rs=sr*(hg(mu,.72)*.52+hg(mu,.40)*.30+hg(mu,.93)*.05); 
          #define ST(q,o) (textureLod(tN,vec3((q)*vec2(.055,.120)+textureLod(tN,vec3((q)*.05,.9),0.).a*.10+vec2(time*6e-4+o,.3),.13+o),0.).a*.50+textureLod(tN,vec3((q)*vec2(.13,.27)+vec2(time*8e-4,.1),.53+o),0.).a*.27+textureLod(tN,vec3((q)*vec2(.21,.40)+vec2(time*1e-3,.7),.37+o),0.).g*.16+textureLod(tN,vec3((q)*vec2(.62,1.05)+vec2(time*1.4e-3,.2),.71+o),0.).g*.07)
          for(int k=0;k<2;k++){ float fk=float(k); vec2 q=d.xz/(d.y+mix(.16,.11,fk))*mix(1.,1.5,fk); float o=fk*.41; float n=ST(q,o),n1=ST(q+sd*.32,o),n2=ST(q+sd*1.0,o); 
            float lo=mix(.462,.488,fk)-.05*smoothstep(.2,.6,d.y); float a=smoothstep(lo,lo+.17,n); float th=smoothstep(lo,lo+.34,n); a*=mix(.55,1.,calm)*smoothstep(.0,.05,d.y);
            float lit=clamp(.5+(n-n1)*4.5+(n-n2)*2.2,0.,1.4); float thin=exp(-th*5.5); 
            vec3 belly=mix(hor*.30+top*.30,top*.42,smoothstep(.05,.6,d.y))*mix(1.0,.46,th); vec3 c=belly*(.70+.5*lit)+rs*(thin*1.75+lit*.24*(1.-th*.6))*vec3(1.,.93,.82); back=mix(back,mix(c,back,mix(.10,.42,1.-calm)),a*.96); }
          float an=acos(clamp(mu,-1.,1.)); back+=sc*(smoothstep(.0135,.0115,an)*14.+exp(-an*26.)*2.6+exp(-an*7.)*.30)*glow; col=mix(col,back,dawn); }
        if(d.y<0.) col=mix(col,hr*.3,sat(-d.y*30.)); 
        gl_FragColor=vec4(max(col,0.)*gain,1.); }`,
      { tN: S(noise.noise), ...this.B, sun: V(), sunC: V(), top: V(), hor: V(), cam: V(), cov: S(.5), dark: S(0), time: S(0), dens: S(.02), cirrus: S(.6), glow: S(1), H0: S(1000), H1: S(2600), scale: S(1), frame: S(0), flam: S(0), flam2: S(0), deck: S(0), dawn: S(0), gain: S(1) });
    const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: `varying vec2 vUv; void main(){ vUv=position.xy; gl_Position=vec4(position.xy,0.,1.); }`,
      fragmentShader: `uniform sampler2D t; uniform mat4 ip,cw; uniform vec3 X,Y,Z; uniform vec2 tanh; varying vec2 vUv; void main(){ vec4 v=ip*vec4(vUv,1.,1.); vec3 d=normalize(mat3(cw)*(v.xyz/v.w)); vec3 q=vec3(dot(d,X),dot(d,Y),-dot(d,Z)); vec2 s=q.xy/max(q.z,1e-3)/tanh; gl_FragColor=vec4(texture2D(t,s*.5+.5).rgb,1.); }`,
      uniforms: { t: S(this.rt.texture), ip: S(ctx.camera.projectionMatrixInverse), cw: S(ctx.camera.matrixWorld), ...this.B } });
    this.mesh = new THREE.Mesh(Pass.geo, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = -1000;
  }
  render(time, ctx, o) {
    const c = ctx.camera, l = ctx.light, u = this.p.u; c.matrixWorld.extractBasis(this.B.X.value, this.B.Y.value, this.B.Z.value);
    const th = Math.tan(c.fov * Math.PI / 360) * MARGIN; this.B.tanh.value.set(th * c.aspect, th);
    u.sun.value.set(...l.sunDir).normalize(); u.sunC.value.set(...l.sunColor).multiplyScalar(l.sunIntensity); u.top.value.set(...l.skyTop).multiplyScalar(l.skyIntensity); u.hor.value.set(...l.skyHorizon).multiplyScalar(l.skyIntensity);
    u.cam.value.copy(c.position); u.time.value = time.t * (o.speed ?? 1) + (o.seed ?? 0) * 1000;
    for (const k of ['cov', 'dark', 'dens', 'cirrus', 'glow', 'H0', 'H1', 'scale', 'flam', 'flam2', 'deck', 'dawn', 'gain']) u[k].value = o[k] ?? ({ scale: 1, flam2: 0, deck: 0, dawn: 0, gain: 1 }[k] ?? u[k].value);
    this.r.setRenderTarget(this.rt); this.r.render(this.p.scene, Pass.cam);
  }
}
