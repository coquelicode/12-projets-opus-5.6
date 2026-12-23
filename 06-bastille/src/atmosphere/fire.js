// Emissive FX + thin smoke, drawn after the volumetric composite with a manual depth test and per-vertex transmittance through the smoke:
// ray-marched 3D flames / muzzle tongues / bursts, glows (with a minimum screen size), incandescent sparks, dots (embers, motes) and smoke ribbons.
import * as THREE from 'three'; import { rng } from '../lib/noise.js';
const MAXF = 200, MAXD = 1800, MAXR = 1500;
export class FireFX {
  constructor(ctx, noise, U) { // U = March uniforms (shared: volumes, haze, depth)
    this.scene = new THREE.Scene(); const S = v => ({ value: v }); this.res = S(new THREE.Vector2(ctx.W, ctx.H)); this.st = S(0); this.sdt = S(.02); this.kSpark = S(1);
    const shared = { tDepth: U.tDepth, D0: U.D0, a0: U.a0, b0: U.b0, D1: U.D1, a1: U.a1, b1: U.b1, on: U.on, veil: U.veil, veilK: U.veilK, haze: U.haze, hazeH: U.hazeH, sun: U.sun, sunC: U.sunC, fogAmb: U.fogAmb, fogSun: U.fogSun, tN: S(noise.noise), tC: S(noise.curl), res: this.res, st: this.st, sdt: this.sdt, sub: U.sub, kS: this.kSpark, smokeW: U.smokeW, tCol: U.tCol };
    const HEAD = /* glsl */`precision highp sampler3D; uniform sampler3D D0,D1,tC; uniform vec3 a0,b0,a1,b1; uniform vec2 on; uniform vec4 veil,veilK; uniform float haze,hazeH,st,sdt,smokeW; uniform vec2 res;
      float dn(sampler3D D,vec3 a,vec3 b,vec3 p){ vec3 q=(p-a)/(b-a); if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))) return 0.; vec4 d=textureLod(D,q.xzy,0.); return d.r+d.g+d.a; }
      float trans(vec3 p){ vec3 v=p-cameraPosition; float l=length(v); float o=haze*exp(-max(p.y,0.)/hazeH)*l+min(veil.x,veilK.y*1.6)*l; float s=0.; if(on.x>.5) for(int i=0;i<14;i++) s+=dn(D0,a0,b0,cameraPosition+v*((float(i)+.4)/14.)); if(on.y>.5) for(int i=0;i<12;i++) s+=dn(D1,a1,b1,cameraPosition+v*((float(i)+.4)/12.))*1.17; return exp(-o-s*l/14.*smokeW); }`;
    const FD = /* glsl */`uniform sampler2D tDepth; uniform vec2 res; float dz(){ return texture2D(tDepth,gl_FragCoord.xy/res).r-gl_FragCoord.z; }`;
    const blend = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide };
    const inst = (names, max, quad) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(quad, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0; const A = names.map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); return { g, A, n: 0, max }; };
    const add = (o, m, order) => { const x = new THREE.Mesh(o.g, m); x.frustumCulled = false; x.renderOrder = order; this.scene.add(x); return x; };
    const Q2 = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], Q1 = [-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0];
    // --- flames: f0 base xyz + seed, f1 tip vector + width radius, f2 intensity, type (0 flame, 1 muzzle tongue, 2 burst, 3 glow), flow speed (m/s), phase, f3 upright height, depth leak, min px, steps
    this.F = inst(['f0', 'f1', 'f2', 'f3'], MAXF, Q2);
    add(this.F, new THREE.ShaderMaterial({ uniforms: shared, ...blend, vertexShader: HEAD + /* glsl */`attribute vec4 f0,f1,f2,f3; varying vec3 vW,vB; varying vec4 v1,v2,v3; varying float vs,vT,vR; varying vec2 vq;
      void main(){ vec3 C=f0.xyz+f1.xyz*.5; float R=length(f1.xyz)*.5+f1.w*2.1; if(f2.y>1.5){ C=f0.xyz; R=f1.w; } if(f2.y<.5) C.y+=f3.x*.12; vec3 V=cameraPosition-C; float D=length(V); V/=D; float px=R*projectionMatrix[1][1]*res.y*.5/D; if(f2.y>2.5&&px<f3.z){ R*=f3.z/px; }
        vec3 X=normalize(cross(vec3(0.,1.,0.),V)),Y=cross(V,X); R*=f2.y>2.5?1.:1./sqrt(max(1.-R*R/(D*D),.2)); vq=position.xy; vec3 p=C+(X*vq.x+Y*vq.y)*R; vR=R; vW=p; vB=f0.xyz; v1=f1; v2=f2; v3=f3; vs=f0.w; vT=trans(f0.xyz+f1.xyz*.35+V*.05); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); if(f2.x<=0.||D<R*.6) gl_Position=vec4(9.); }`,
      fragmentShader: /* glsl */`precision highp sampler3D; uniform sampler3D tN,tC; uniform float st,sub; uniform vec4 veil; ${FD} varying vec3 vW,vB; varying vec4 v1,v2,v3; varying float vs,vT,vR; varying vec2 vq;
      const vec3 K=vec3(1.,.355,.062);
      void main(){ float z=dz(); 
        if(v2.y>2.5){ float r=length(vq); if(r>=1.) discard; float g=exp(-r*r*26.)*.9+exp(-r*7.)*.22*(1.-r)+.012*(1.-r)*(1.-r); if(v3.w>0.){ vec2 q=abs(vq),q2=abs(vec2(vq.x+vq.y,vq.x-vq.y))*.7071; float fr=1.-r; fr*=fr; g+=v3.w*(exp(-q.y*70.)*exp(-q.x*3.2)+exp(-q.x*70.)*exp(-q.y*4.2)+.35*(exp(-q2.x*90.)*exp(-q2.y*7.)+exp(-q2.y*90.)*exp(-q2.x*7.)))*fr; } gl_FragColor=vec4(K*g*v2.x*vT*(z<0.?v3.y:1.),0.); return; }
        if(z<0.) discard; float t=v2.w; vec3 ro=cameraPosition-vB,rd=normalize(vW-cameraPosition); vec3 hq=fract(vec3(gl_FragCoord.xyx)*.1031); hq+=dot(hq,hq.yzx+33.33); float ig=fract((hq.x+hq.y)*hq.z+sub*.61803399); vec3 sd=vec3(vs*.37,vs*.11,vs*.73); float W=v1.w; vec3 L=vec3(0.);
        vec3 C=v2.y>1.5?vec3(0.):v1.xyz*.5+vec3(0.,v3.x*.12,0.); float R=v2.y>1.5?W:length(v1.xyz)*.5+W*2.1; vec3 oc=ro-C; float b=dot(oc,rd),h=b*b-dot(oc,oc)+R*R; if(h<=0.) discard; h=sqrt(h); int N=int(v3.w); float ds=2.*h/float(N); float od=0.;
        vec3 A=v1.xyz; float LA=max(length(A),1e-4); vec3 a=A/LA;
        for(int i=0;i<36;i++){ if(i>=N) break; vec3 p=ro+rd*(-b-h+(float(i)+ig)*ds); float d=0.,T=0.;
          if(v2.y>1.5){ float r=length(p)/W; vec3 u=p/max(length(p),1e-3); float n=textureLod(tN,u*.21+sd+vec3(0.,0.,r*.10-t*.4),0.).b, n2=textureLod(tN,p/W*.45+sd,0.).g; float Rr=.32+.75*n*n2*1.7; d=smoothstep(Rr,Rr*.35,r); T=d; }
          else { float y=dot(p,a)/LA; if(y<-.12||y>1.15) continue; float yy=clamp(y,0.,1.); vec3 c=2.*(1.-yy)*yy*(v2.y<.5?vec3(0.,.5*v3.x,0.):A*.5)+yy*yy*A; vec3 r=p-c; r-=a*dot(r,a)*.6; 
            float k=.13/W; float rise=t*v2.z; float along=dot(p,a)-rise; vec3 side=p-a*dot(p,a); vec3 q=side*k+a*along*k*.62+sd, q2=side*k+a*(along-rise*.35)*k*.62+sd.yzx; // structures stretched along the flow
            vec3 c1=textureLod(tC,q*.75,0.).xyz-.5,c2=textureLod(tC,q2*1.35,0.).xyz-.5; float am=v2.y>.5?.6:1.; r+=(c1*3.0*smoothstep(.05,.8,yy)+c2*1.0*smoothstep(0.,.45,yy))*W*am;
            float n1=textureLod(tN,q*1.15+c2*.10,0.).g,n2=textureLod(tN,q2*1.9+c2*.12,0.).g; float n=n1*.66+n2*.34; float rr=length(r)/W;
            float w=v2.y>.5?(.25+.95*pow(yy,.6))*(1.-smoothstep(.45,1.,yy)*.7):(smoothstep(-.10,.16,y)*(.98*pow(max(1.-yy,0.),.85)+.10));
            d=smoothstep(0.,.34,w-rr+(n-.58)*(.5+1.9*yy)); d*=1.-smoothstep(.9,1.13,y); T=d*mix(1.2,.62,smoothstep(.1,1.,yy))*mix(.5,1.2,smoothstep(.25,.75,n)); if(v2.y<.5) T*=mix(.35,1.,smoothstep(-.06,.14,y)); }
          float e=d*T*T; L+=(K*e+vec3(1.,.60,.24)*max(T-.72,0.)*d*.8)*ds/W; }
        float al=1.-exp(-dot(L,vec3(.4))); L*=v2.x*vT; gl_FragColor=vec4(L,al*vT*min(v2.x*.1,1.)*.55); }` }), 3);
    // --- torch flames: interlaced tongues on a billboard aligned with the flame axis. Every tongue is born on the head, climbs, narrows, detaches and vanishes. No sampling noise.
    this.T = inst(['f0', 'f1', 'f2', 'f3'], 64, [-3, -.42, 0, 3, -.42, 0, 3, 1.75, 0, -3, 1.75, 0]);
    add(this.T, new THREE.ShaderMaterial({ uniforms: shared, ...blend, vertexShader: HEAD + /* glsl */`attribute vec4 f0,f1,f2,f3; varying vec2 vp; varying vec4 v2; varying float vs,vT,vN,vA; varying vec2 vH;
      void main(){ vH=f3.xy; vec3 A=f1.xyz; float L=length(A); vec3 V=normalize(cameraPosition-f0.xyz-A*.4); vec3 X=cross(A/L,V); float sx=length(X); X=sx>.05?X/sx:normalize(cross(vec3(0.,1.,0.),V)); vec3 Y=cross(V,X); float Lp=max(dot(A,Y),L*.72); // never seen end-on
        vp=position.xy; vec3 p=f0.xyz+X*vp.x*f1.w+Y*vp.y*Lp+V*.03; vA=Lp/f1.w; v2=f2; vs=f0.w; vN=f3.w; vT=trans(f0.xyz+A*.35+V*.05); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); if(f2.x<=0.||distance(cameraPosition,f0.xyz)<.35) gl_Position=vec4(9.); }`,
      fragmentShader: /* glsl */`precision highp sampler3D; uniform sampler3D tN,tC; uniform sampler2D tCol; varying vec2 vH; ${FD} varying vec2 vp; varying vec4 v2; varying float vs,vT,vN,vA;
      float h1(float n){ return fract(sin(n*12.9898+4.1)*43758.547); }
      void main(){ if(dz()<0.) discard; float t=v2.w,x=vp.x,y=vp.y,up=t*v2.z; float yy=clamp(y,0.,1.6); vec2 q=vec2(x*.085,y*vA*.050); // both in half-widths: isotropic noise, stretched along the flow
        vec3 c1=textureLod(tC,vec3(q.x*1.2,q.y*1.5-up*.22,vs*.37+t*.05),0.).xyz-.5, c2=textureLod(tC,vec3(q.x*2.9,q.y*2.6-up*.42,vs*.73),0.).xyz-.5;
        float am=smoothstep(-.05,.9,yy); x+=(c1.x*2.7*am+c2.x*.75*smoothstep(-.1,.5,yy))*vH.x; y+=(c1.y*.24*am+c2.y*.07*am)*vH.x;
        float heat=0.,body=0.; int N=int(vN);
        for(int i=0;i<7;i++){ if(i>=N) break; float fi=float(i),h=h1(fi+vs*3.1); float cy=t*(1.15+.9*h)+h*7.; float id=floor(cy),ph=cy-id; float a=h1(id*1.7+fi*5.3+vs),b=h1(id*2.9+fi*3.1+vs+2.),c=h1(id*.7+fi*9.1+vs+5.); bool main_=i==0;
          float H=main_?1.02+.10*sin(t*7.+vs):mix(.55,1.18,a); float top=main_?H:H*(.25+.75*smoothstep(0.,.42,ph))+.30*max(ph-.42,0.), bot=-.34+smoothstep(.36,1.,ph)*(main_?0.:H*1.15); float fd=main_?1.:smoothstep(0.,.14,ph)*(1.-smoothstep(.62,1.,ph));
          float x0=main_?0.:(b-.5)*1.7; float cx=x0*(1.-.62*clamp(yy,0.,1.))+.30*sin(yy*5.2-up*2.6+c*6.28)*yy; float s=(y-bot)/max(top-bot,.05); if(s<=0.||s>=1.) continue;
          float w=(main_?.80:mix(.34,.56,c))*pow(s,.42)*pow(1.-s,main_?.55:.72)*1.9; float e=1.-abs(x-cx)/max(w,.02); if(e<=0.) continue; float soft=smoothstep(0.,mix(.62,1.,s),e); 
          float sheet=mix(1.,.62+.75*exp(-pow((e-.30)*4.5,2.)),.75*(1.-smoothstep(.25,.7,yy))); // thin burning sheet around a more transparent inside
          body+=soft*fd*sheet*(main_?.62:.80); heat+=soft*soft*fd*(1.-s)*(main_?.75:.5); }
        { float m=smoothstep(-.20,.10,vp.y+c2.y*.15); body*=m; heat*=m; }
        // the root wraps the head of the torch
        float rt=1.-length(vec2((vp.x+c2.x*.6)/1.12,(vp.y-.04)/.24)); float rb=smoothstep(0.,.55,rt+c2.y*.35); body+=rb*.70; heat+=rb*.30;
        float n=textureLod(tN,vec3(x*.075,y*vA*.026-up*.14,vs*.53+.2),0.).g, n2=textureLod(tN,vec3(x*.17+c1.x*.3,y*vA*.052-up*.24,vs*.91),0.).g; float st_=mix(1.,.30+1.35*smoothstep(.18,.80,n*.6+n2*.4),smoothstep(-.1,.35,yy)); body*=st_; heat*=mix(1.,st_,.7);
        body*=1.-smoothstep(.80,1.38,vp.y); float D=1.-exp(-body*1.15); D*=smoothstep(0.,.30,D); /* no contour-like filaments */ if(D<.003) discard;
        float T=clamp((heat*.66+body*.07)*vH.y-.10*yy,0.,1.2); { float lb=dot(texture2D(tCol,gl_FragCoord.xy/res).rgb,vec3(.33)); D*=mix(1.,smoothstep(.10,.42,T),smoothstep(.25,1.,lb)*.9); } /* cool tips vanish against a bright sky */ vec3 red=vec3(.62,.075,.008),org=vec3(1.70,.47,.045),gold=vec3(2.5,1.22,.22),core=vec3(4.2,2.9,1.35);
        vec3 col=mix(red,org,smoothstep(.02,.30,T)); col=mix(col,gold,smoothstep(.28,.66,T)); col=mix(col,core,smoothstep(.66,1.12,T)); 
        float bl=smoothstep(.10,-.12,vp.y)*smoothstep(.15,.5,rb)*(1.-smoothstep(.5,.95,rb)); vec3 L=col*D+vec3(.02,.06,.24)*bl*.45;
        gl_FragColor=vec4(L*v2.x*vT,min(D*1.05,.92)*vT); }` }), 3);
    // --- smoke ribbons: segments of a polyline. r0 A+wA, r1 B+wB, r2 prev+birthA, r3 next+birthB, r4 densA, densB, seed, kind (albedo 0 dark .. 1 white), r5 glow colour from the torch below
    this.R = inst(['r0', 'r1', 'r2', 'r3', 'r4'], MAXR, Q1);
    add(this.R, new THREE.ShaderMaterial({ uniforms: shared, ...blend, vertexShader: HEAD + /* glsl */`attribute vec4 r0,r1,r2,r3,r4; varying vec3 vW; varying vec4 vI; varying float vT,vu;
      void main(){ float y=position.y; vec3 P=mix(r0.xyz,r1.xyz,y); vec3 t=mix(r1.xyz-r2.xyz,r3.xyz-r0.xyz,y); vec3 V=P-cameraPosition; vec3 s=cross(normalize(t+1e-5),normalize(V)); float ls=length(s); s/=max(ls,.05); float w=mix(r0.w,r1.w,y); P+=s*position.x*w*1.7; vW=P; vu=mix(r2.w,r3.w,y); vI=vec4(position.x*1.7,mix(r4.x,r4.y,y),r4.z,r4.w); vT=trans(P); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`,
      fragmentShader: /* glsl */`precision highp sampler3D; uniform sampler3D tN,tC; uniform float st; uniform vec3 sun,sunC,fogAmb,fogSun; ${FD} varying vec3 vW; varying vec4 vI; varying float vT,vu;
      float hg(float c,float g){ float k=1.+g*g-2.*g*c; return (1.-g*g)/(12.566*k*sqrt(k)); }
      void main(){ float z=dz(); if(z<0.) discard; float sd=vI.z*.173; float x=vI.x; vec3 q=vec3(vu*.16,x*.10,sd+st*.012); vec3 c=textureLod(tC,q*1.1,0.).xyz-.5; x+=c.x*1.7+(textureLod(tC,vec3(vu*.45,x*.2,sd+3.),0.).y-.5)*.6;
        float f=textureLod(tN,vec3(vu*.21,x*.16,sd)+c*.10,0.).g*.55+textureLod(tN,vec3(vu*.55,x*.42,sd+.4)+c*.25,0.).b*.45; float rd=1.-abs(2.*textureLod(tN,vec3(vu*.13,x*.22,sd+.7)+c*.2,0.).a-1.)*1.6;
        float body=exp(-x*x*2.6)*smoothstep(1.7,1.1,abs(vI.x)); float d=body*smoothstep(.22,1.05,f*.95+rd*.22+body*.10); d*=vI.y; float al=(1.-exp(-d))*vT; vec3 v=normalize(vW-cameraPosition); float mu=dot(v,sun);
        float ph=hg(mu,.7)*.8+hg(mu,.2)*.55; float self=mix(1.,.45,smoothstep(.2,1.2,d)); vec3 alb=mix(vec3(.10,.09,.085),vec3(.86,.85,.84),vI.w); vec3 S=alb*(fogSun*ph*1.15*self+fogAmb*.42); gl_FragColor=vec4(S*al*smoothstep(0.,3e-5,z+3e-6),al); }` }), 1);
    // --- dots: d0 pos + size (m), d1 previous pos + brightness, d2 colour + mode
    this.D = inst(['d0', 'd1', 'd2'], MAXD, Q1);
    add(this.D, new THREE.ShaderMaterial({ uniforms: shared, ...blend, vertexShader: HEAD + /* glsl */`attribute vec4 d0,d1,d2; varying vec3 vC; varying vec2 vq; uniform float kS;
      void main(){ vq=position.xy; vC=vec3(0.); vec4 A=projectionMatrix*viewMatrix*vec4(d0.xyz,1.),B=projectionMatrix*viewMatrix*vec4(d1.xyz,1.); if(A.w<.25||B.w<.25){ gl_Position=vec4(9.); return; } vec2 a=A.xy/A.w*res*.5,b=B.xy/B.w*res*.5,dl=a-b; float L=length(dl); vec2 dr=L>.01?dl/L:vec2(1.,0.),nr=vec2(-dr.y,dr.x);
        float w=d0.w*projectionMatrix[1][1]*res.y*.5/A.w; float cv=min(w/.7,1.); w=max(w,.7); vec2 px=mix(b-dr*w,a+dr*w,position.y)+nr*position.x*w; gl_Position=vec4(px/(res*.5)*A.w,mix(B.z/B.w,A.z/A.w,position.y)*A.w,A.w); vC=d2.xyz*d1.w*cv*cv*clamp(w*3./(L+w*2.),.1,1.)*trans(d0.xyz)*kS; }`,
      fragmentShader: FD + `varying vec3 vC; varying vec2 vq; void main(){ if(dz()<0.) discard; float e=1.-vq.x*vq.x; float v=vq.y*2.-1.; gl_FragColor=vec4(vC*e*e*(1.-v*v*v*v),0.); }` }), 4);
    // --- sparks (ballistic bursts, analytic in the shader)
    this.sg = new THREE.InstancedBufferGeometry(); this.sg.setAttribute('position', new THREE.Float32BufferAttribute(Q1, 3)); this.sg.setIndex([0, 1, 2, 0, 2, 3]); this.sg.instanceCount = 0;
    const sm = new THREE.ShaderMaterial({ uniforms: shared, ...blend, vertexShader: HEAD + /* glsl */`attribute vec4 s0,s1,s2; varying vec3 vC; varying vec2 vq; uniform float kS; // s0 origin,t0  s1 vel,life  s2 ground y, size m, drag, bright
      vec3 pos(float t){ float k=s2.z; float e=(1.-exp(-k*t))/k; vec3 p=s0.xyz+s1.xyz*e+vec3(0.,-9.81,0.)*(t-e)/k; float h=p.y-s2.x; if(h<0.) p.y=s2.x+abs(sin(min(-h*1.6,3.14)))*.16*exp(h*.8); return p; }
      void main(){ float t=st-s0.w; vq=position.xy; vC=vec3(0.); if(t<=0.||t>s1.w){ gl_Position=vec4(9.); return; } float u=t/s1.w; vec3 p=pos(t),q=pos(max(t-sdt,0.)); 
        vec4 A=projectionMatrix*viewMatrix*vec4(p,1.),B=projectionMatrix*viewMatrix*vec4(q,1.); if(A.w<.05||B.w<.05){ gl_Position=vec4(9.); return; } vec2 a=A.xy/A.w*res*.5,b=B.xy/B.w*res*.5; vec2 dl=a-b; float L=length(dl); vec2 dr=L>.01?dl/L:vec2(1.,0.); vec2 nr=vec2(-dr.y,dr.x);
        float w=s2.y*mix(.22,1.,pow(1.-u,.8))*projectionMatrix[1][1]*res.y*.5/A.w; float cv=min(w/.75,1.); w=max(w,.75); vec2 px=mix(b-dr*w,a+dr*w,position.y)+nr*position.x*w; gl_Position=vec4(px/(res*.5)*A.w,mix(B.z/B.w,A.z/A.w,position.y)*A.w,A.w);
        float heat=1.-u; float fl=.6+.4*sin(t*190.+s2.x*40.+s1.x*50.); float en=clamp(w*3./(L+w*2.),.12,1.); vC=mix(vec3(1.,.16,.02),mix(vec3(1.,.46,.12),vec3(1.,.82,.52),smoothstep(.55,1.,heat)),smoothstep(0.,.5,heat))*pow(heat,.7)*s2.w*fl*cv*en*trans(p)*kS; }`,
      fragmentShader: FD + `varying vec3 vC; varying vec2 vq; void main(){ if(dz()<0.) discard; float e=1.-vq.x*vq.x; gl_FragColor=vec4(vC*e*smoothstep(0.,.35,vq.y),0.); }` });
    this.sparks = new THREE.Mesh(this.sg, sm); this.sparks.frustumCulled = false; this.sparks.renderOrder = 5; this.scene.add(this.sparks);
  }
  begin() { this.F.n = this.D.n = this.R.n = this.T.n = 0; }
  // type 0 = flame, 1 = muzzle tongue along axis, 2 = spherical burst (w = radius), 3 = glow (w = radius, opt.px = min radius in px at 1920)
  flame(p, axis, w, k, type, speed, t, seed, { up = 0, leak = 0, px = 0, steps = 14, flare = 0 } = {}) { const F = type === 0 ? this.T : this.F; if (F.n >= F.max || k <= 0) return; const i = F.n++, A = F.A; A[0].setXYZW(i, p[0], p[1], p[2], seed % 89); A[1].setXYZW(i, axis[0], axis[1], axis[2], w); A[2].setXYZW(i, k, type, speed, t % 400); A[3].setXYZW(i, up, leak, px * this.res.value.x / 1920, type === 3 ? flare : steps); }
  dot(p, q, size, k, c) { const D = this.D; if (D.n >= D.max || k <= 0) return; const i = D.n++, A = D.A; A[0].setXYZW(i, p[0], p[1], p[2], size); A[1].setXYZW(i, q[0], q[1], q[2], k); A[2].setXYZW(i, c[0], c[1], c[2], 0); }
  // pts: [[x,y,z, width, birth, density]...]
  ribbon(pts, seed, white = 1) { const R = this.R, A = R.A, n = pts.length; for (let j = 0; j < n - 1; j++) { if (R.n >= R.max) return; const i = R.n++, a = pts[j], b = pts[j + 1], p = pts[Math.max(j - 1, 0)], q = pts[Math.min(j + 2, n - 1)]; A[0].setXYZW(i, a[0], a[1], a[2], a[3]); A[1].setXYZW(i, b[0], b[1], b[2], b[3]); A[2].setXYZW(i, p[0], p[1], p[2], a[4]); A[3].setXYZW(i, q[0], q[1], q[2], b[4]); A[4].setXYZW(i, a[5], b[5], seed % 61, white); } }
  end() { for (const o of [this.F, this.D, this.R, this.T]) { o.g.instanceCount = o.n; for (const a of o.A) { a.clearUpdateRanges(); a.addUpdateRange(0, o.n * 4); a.needsUpdate = true; } } }
  // bursts: [{o:[x,y,z], t, n, dir:[..], v, spread, life, ground, size, bright, seed, up}]
  setSparks(bursts) {
    const N = bursts.reduce((a, b) => a + b.n, 0), A = [0, 1, 2].map(() => new Float32Array(Math.max(N, 1) * 4)); let i = 0;
    for (const b of bursts) { const r = rng(b.seed || 1); for (let k = 0; k < b.n; k++, i++) { const th = r() * 6.2832, y = r() * 2 - 1, h = Math.sqrt(1 - y * y), sp = b.spread ?? 1, v = b.v * (.25 + 1.1 * Math.pow(r(), 1.8)); const d = b.dir || [0, 0, 0];
      const x_ = [d[0] + Math.cos(th) * h * sp, d[1] + y * sp + (b.up || 0), d[2] + Math.sin(th) * h * sp], j = b.jit || .01; A[0].set([b.o[0] + (r() - .5) * j, b.o[1] + (r() - .5) * j, b.o[2] + (r() - .5) * j, b.t + r() * (b.dt || .012)], i * 4);
      A[1].set([x_[0] * v, x_[1] * v, x_[2] * v, (b.life || .7) * (.25 + r() * .9)], i * 4); A[2].set([b.ground ?? 0, (b.size || .0016) * (.6 + r() * 1.1), 1.2 + r() * 3, (b.bright || 40) * (.4 + r())], i * 4); } }
    A.forEach((a, k) => this.sg.setAttribute('s' + k, new THREE.InstancedBufferAttribute(a, 4))); this.sg.instanceCount = N; this.sparks.visible = N > 0; this.sg._maxInstanceCount = undefined;
  }
}
