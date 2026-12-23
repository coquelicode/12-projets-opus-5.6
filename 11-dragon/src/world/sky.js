// Ciel : lune, étoiles, voiles de nuages, orage à l'ouest, aube ; + pilotage des lumières partagées. Lac de cratère.
import { THREE, U, uni, GLSL_SKY, GLSL_LIGHT, makeRng, clamp, lerp, smooth } from '../core.js'; import { LAKE, MAP_HALF } from '../layout.js'; import { WATER } from './geo.js'; import { W, MOON_H, SUN_H } from './terrain.js';
const v3 = (x, y, z) => new THREE.Vector3(x, y, z), dirOf = (h, el) => v3(h[0] * Math.cos(el), Math.sin(el), h[1] * Math.cos(el)).normalize();
export const moonDisc = dirOf(MOON_H, .275), MOON_EL = .50;
const SK = { uMoonDisc: { value: moonDisc }, uStorm: { value: new THREE.Vector4(0, .12, 0, 0) }, uBolt: { value: new THREE.Vector2(0, 0) }, uGlow: { value: Array.from({ length: 5 }, () => v3(0, 1, 0)) } };
const CLOUDS = /* glsl */`
uniform vec3 uMoonDisc,uMoonCol,uSunCol; uniform sampler2D tNoise; uniform float uTime; uniform vec4 uStorm; uniform vec2 uBolt;
vec4 veil(vec3 d){ // cirrus peignés par le vent + bancs d'altocumulus : rgb éclairé, a densité
  float h=max(d.y,.012); vec2 p=d.xz/(h+.17); p=vec2(p.x*.86+p.y*.51,p.y*.86-p.x*.51)+vec2(uTime*.004,0.); float b1=texture2D(tNoise,p*.093+.17).r,b2=texture2D(tNoise,p*.247+vec2(.6,.1)).r; float cov=b1*.62+b2*.38;
  float bend=(b1-.5)*.10; float s1=texture2D(tNoise,vec2(p.x*.085,p.y*.62+bend+p.x*.05)).a,s2=texture2D(tNoise,vec2(p.x*.21+.4,p.y*1.73+bend*2.3+p.x*.11)).a,s3=texture2D(tNoise,p*vec2(.9,3.1)+.7).a; float st=s1*.48+s2*.33+s3*.19; float ci=smoothstep(-.06,.62,(cov-.50)*1.6+(st-.47)*1.05);
  float g1=1.-texture2D(tNoise,p*vec2(.40,.52)+vec2(b2,s1)*.05).g,g2=1.-texture2D(tNoise,p*vec2(.93,1.07)+.3).g; float pf=g1*.62+g2*.38; float ac=smoothstep(-.12,.62,(b2*.6+b1*.4-.60)*2.6+(pf-.52)*1.0+(s3-.5)*.45)*smoothstep(.02,.14,d.y);
  float de=(1.-(1.-ci*.66)*(1.-ac*.78))*smoothstep(0.,.09,d.y); float thin=de*(1.-de)*4.;
  float m=max(dot(d,uMoonDisc),0.),s=max(dot(d,uSunDir),0.),el=smoothstep(.55,.0,d.y); float bd=mix(1.,.45+.9*pf,smoothstep(-.2,.3,ac-ci*.6));
  vec3 c=uMoonCol*(.060+.20*pow(m,10.)+(.34+.62*thin)*pow(m,70.)+.10*thin*pow(m,4.))*bd+uSkyHor*.50; c+=uSunCol*(.10*el*bd+.30*pow(s,5.)+(.5+.7*thin)*pow(s,40.)); c+=vec3(1.,.20,.045)*uRage*(.035+.34*el*el)*(.5+.6*bd); return vec4(c,de*.86); }`;
const STORM = /* glsl */`
vec4 storm(vec3 d,float az){ // cumulonimbus : az relatif, colonne + enclume, lumière interne
  vec2 q=vec2(az,d.y); float y=q.y/.36; float ax=abs(q.x+.05*sin(y*5.)); vec2 wv=(texture2D(tNoise,q*vec2(.9,1.2)+uTime*.0006).ra-.5);
  float w1=1.-texture2D(tNoise,q*vec2(.55,.62)+wv*.05+vec2(uTime*.0006,-uTime*.0011)).g,w2=1.-texture2D(tNoise,q*vec2(1.5,1.7)+wv*.07).g,w3=1.-texture2D(tNoise,q*vec2(4.1,4.7)-wv*.1).g; float b=w1*.55+w2*.30+w3*.15;
  float wd=mix(.74,.40,smoothstep(.0,.58,y))+.40*smoothstep(.70,.92,y)*smoothstep(1.14,.95,y)*(1.+.15*q.x); float body=(wd-ax)/.24; body=min(body,(1.02-y+wv.x*.14)*6.); float de=smoothstep(.0,.30,body+(b-.60)*1.55);
  float b2=1.-texture2D(tNoise,(q+vec2(.030,.022))*vec2(.55,.62)+wv*.05+vec2(uTime*.0006,-uTime*.0011)).g,b3=1.-texture2D(tNoise,(q+vec2(.012,.010))*vec2(1.5,1.7)+wv*.07).g; float lit=clamp(.10+.42*y+(w1-b2)*1.0+(w2-b3)*.62+.30*smoothstep(-.3,.6,q.x)+(b-.55)*.7,0.,1.4);
  vec3 c=mix(uSkyHor*.40,uMoonCol*.175+uSkyHor*.45,lit*lit*.55+lit*.35); c+=uSunCol*lit*.16*smoothstep(.0,.9,y); c*=.55+.6*smoothstep(-.1,.6,y); c+=vec3(.9,.17,.04)*uRage*smoothstep(.75,.0,y)*(.05+.20*lit);
  vec2 f=(q-uStorm.xy)*vec2(1.,1.5); float fl=uFlash*exp(-dot(f,f)*26.)*(.25+1.3*w2*w1)*2.6; float f2=uFlash*exp(-dot(f-vec2(.2,.06),f-vec2(.2,.06))*60.)*w3*1.6; c+=vec3(.72,.78,1.25)*(fl+f2)*1.25;
  if(uBolt.x>.01){ float yy=d.y; float x=q.x-uBolt.y+(texture2D(tNoise,vec2(yy*1.7+uBolt.y*9.,uBolt.y*5.)).r-.5)*.13+(texture2D(tNoise,vec2(yy*9.,uBolt.y*3.)).a-.5)*.022; float k=.00065/(abs(x)+.00035); c+=vec3(1.4,1.6,2.6)*uBolt.x*k*k*smoothstep(.16,.10,yy); }
  return vec4(c,de*smoothstep(-.02,.03,d.y)*smoothstep(1.04,.74,abs(az))); }`;
export function skyMaterial() {
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: uni({ ...SK }), vertexShader: `varying vec3 w; void main(){ w=position; gl_Position=(projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.)).xyww; }`,
    fragmentShader: `varying vec3 w; ${GLSL_SKY}${CLOUDS}${STORM}
    float h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
    uniform vec3 uGlow[5]; vec3 stars(vec3 d,float px){ vec3 c=vec3(0.); for(int l=0;l<2;l++){ float S=l==0?90.:210.; vec3 q=d*S,i=floor(q); float r=h3(i+float(l)*71.); float th=l==0?.955:.93; if(r>th){ vec3 o=vec3(h3(i+3.1),h3(i+7.7),h3(i+5.3))*.6+.2; vec3 sd=normalize(i+o); float e=length(d-sd)/px; float m=(r-th)/(1.-th); float b=(l==0?2.6*m*m*m+.35:.34*m)*(.8+.2*sin(uTime*(2.+5.*m)+r*900.)); c+=mix(vec3(.75,.85,1.2),vec3(1.2,1.,.75),h3(i+1.7))*b*exp(-e*e*1.1); } } return c; }
    void main(){ vec3 d=normalize(w); vec3 c=skyColor(d); float up=smoothstep(-.02,.12,d.y); float px=length(fwidth(d))*.75; float night=1.-smoothstep(.15,.6,uDawn);
      float mw=exp(-pow(dot(d,normalize(vec3(.62,.38,.55))),2.)*22.); float mn=texture2D(tNoise,d.xy*.9+d.z*.4).r*.6+texture2D(tNoise,d.zy*2.3).a*.4; c+=vec3(.13,.15,.24)*mw*smoothstep(.35,.8,mn)*.55*night*smoothstep(.1,.5,d.y);
      vec3 st=stars(d,max(px,.0004))*night*smoothstep(.03,.35,d.y)*(1.-uRage*.4);
      float m=dot(d,uMoonDisc),an=acos(clamp(m,-1.,1.)); const float MR=.0225; float dm=smoothstep(MR+px,MR-px,an); st*=1.-smoothstep(.45,.05,an)*.85;
      float ml=mix(1.,.30,smoothstep(.3,1.,uDawn)); vec3 tx=normalize(cross(vec3(0.,1.,0.),uMoonDisc)),ty=cross(uMoonDisc,tx); vec2 mu=vec2(dot(d,tx),dot(d,ty))/MR; float cr=texture2D(tNoise,mu*.11+.23).r*.65+texture2D(tNoise,mu*.33+.6).a*.35; float g=texture2D(tNoise,mu*.21+.4).g; vec3 mo=vec3(1.9,1.95,2.05)*mix(.42,1.08,smoothstep(.34,.62,cr))*(.88+.2*g)*(1.-.35*dot(mu,mu));
      vec3 halo=uMoonCol*(.30*exp(-an*26.)+.115*exp(-an*7.)+.035*exp(-pow((an-.20)/.016,2.)))*ml; 
      float sa=acos(clamp(dot(d,uSunDir),-1.,1.)); vec3 sun=uSunCol*(smoothstep(.024,.019,sa)*7.*smoothstep(-.01,.01,d.y+.004)+.85*exp(-sa*11.)+.11*exp(-sa*3.2));
      { vec2 dh=normalize(d.xz); float gl=0.; for(int i=0;i<5;i++) gl+=uGlow[i].z*pow(max(dot(dh,uGlow[i].xy),0.),18.); c+=vec3(1.05,.20,.035)*gl*exp(-max(d.y,0.)*6.)*.30; } vec4 v=veil(d); c+=st*(1.-min(v.a*1.6,1.)); c=mix(c,v.rgb,v.a*up); c+=halo; c=mix(c,mo*ml*(1.-.45*v.a)+c*.3,dm); c+=sun*(1.-.5*v.a);
      float az=atan(-d.z,-d.x)-.16; if(abs(az)<1.05&&d.y>-.03&&d.y<.46){ vec4 s=storm(d,az); c=mix(c,s.rgb,s.a*.97); }
      gl_FragColor=vec4(c,1.); }` });
  return mat;
}
export function createSky(ctx, mat) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 32), mat); m.name = 'ciel'; m.frustumCulled = false; m.renderOrder = 20; ctx.scene.add(m); return m;
}
// ---------- lumières ----------
export function createLights(ctx) {
  let r, next, fl; const storm = { on: 0 }, reset = () => { r = makeRng(909); next = 2.2; fl = []; U.uFlash.value = 0; SK.uBolt.value.set(0, 0); }; reset(); ctx.bus.on('restart', reset); let t0 = 0;
  const mix3 = (u, a, b, k) => u.value.set(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)); const add = (u, a, k) => { u.value.x += a[0] * k; u.value.y += a[1] * k; u.value.z += a[2] * k; };
  U.uMoonDir.value.copy(dirOf(MOON_H, MOON_EL)); W.uMoonTan.value = Math.tan(MOON_EL);
  return { update(dt) {
    const S = ctx.state, D = clamp(S.dawn), R = S.rage, e1 = smooth(0, .55, D), e2 = smooth(.45, 1, D);
    const el = lerp(-.12, .135, smooth(.05, 1, D)); U.uSunDir.value.copy(dirOf(SUN_H, el)); W.uSunTan.value = Math.tan(el);
    mix3(U.uMoonCol, [.80, 1.07, 1.74], [.20, .24, .36], smooth(.2, .9, D)); const s = smooth(.50, .92, D); U.uSunCol.value.set(3.4 * s, 1.66 * s * (.55 + .45 * e2), 0.74 * s * (.35 + .65 * e2));
    mix3(U.uAmbSky, [.190, .262, .470], [.34, .36, .56], D * D * .55 + .45 * e1);  mix3(U.uAmbGnd, [.075, .090, .135], [.21, .15, .15], D); add(U.uAmbGnd, [.03, .006, -.005], R);
    mix3(U.uSkyZen, [.013, .026, .082], [.095, .17, .38], D * D * .7 + .3 * e1); mix3(U.uSkyHor, [.082, .130, .255], [.40, .245, .31], D * D * .6 + .4 * e1); add(U.uSkyHor, [-.022, -.012, -.010], R * (1 - D)); // render.js ajoute déjà du rouge à l'horizon : ombres et brume restent bleues
    mix3(U.uSkyGlow, [.03, .035, .06], [1.60, .56, .15], D * .35 + .65 * e1 * e1);
    // orage
    t0 += dt; next -= dt; if (next <= 0) { next = 3.2 + r() * 7.5; const az = (r() - .5) * .62, y = .06 + r() * .17, n = 2 + (r() * 4 | 0); let t = 0; fl = []; for (let i = 0; i < n; i++) { fl.push([t, .45 + r() * .75, .05 + r() * .12]); t += .05 + r() * .16; } SK.uStorm.value.set(az, y, 0, 0); SK.uBolt.value.set(0, r() < .55 ? az + (r() - .5) * .1 : 9); const a = az + .16, dist = 5200 + r() * 3600, d = v3(-Math.cos(a), .12, -Math.sin(a)).normalize(); U.uFlashDir.value.copy(d); ctx.bus.emit('thunder', { pos: v3(ctx.camera.position.x + d.x * dist, 900, ctx.camera.position.z + d.z * dist), dist }); }
    let f = 0; for (const p of fl) { p[0] -= dt; if (p[0] <= 0) f += p[1] * Math.exp(p[0] / p[2]) * Math.min(1, -p[0] / .016 + .4); } f = f < .004 ? 0 : f; U.uFlash.value = f * lerp(1, .45, D); SK.uBolt.value.x = f > .25 && SK.uBolt.value.y < 5 ? f : 0;
  } };
}
// ---------- lac ----------
export function lakeMaterial() {
  const wake = { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) }, uD = { value: v3(0, 0, 0) };
  const mat = new THREE.ShaderMaterial({ uniforms: uni({ ...SK, ...W, uWake: wake, uDP: uD }), vertexShader: `varying vec3 wp; void main(){ wp=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`,
    fragmentShader: `varying vec3 wp; ${GLSL_SKY}${GLSL_LIGHT}${CLOUDS.replace('uMoonDisc,uMoonCol,uSunCol;', 'uMoonDisc;')} uniform sampler2D tHeight,tB; uniform float uMapHalf,uPx,uMoonTan; uniform vec3 uCamPos,uDP; uniform vec4 uWake[6];
    float H(vec2 p){ vec2 u=p/(2.*uMapHalf)+.5; return textureLod(tHeight,u,0.).r+textureLod(tB,u,0.).r*13.; }
    uniform sampler2D tWav; vec2 WV(float an,float sc,vec2 v){ float c=cos(an),s=sin(an); vec2 q=mat2(c,s,-s,c)*wp.xz/sc+v*uTime; vec2 g=texture2D(tWav,q).xy-.5; return vec2(c*g.x+s*g.y,c*g.y-s*g.x); } // octave tournée, échelles non multiples
    void main(){ vec3 V=uCamPos-wp; float dist=length(V); V/=dist; vec2 p=wp.xz; float r=length(p-vec2(${LAKE.x}.,${LAKE.z}.)); float sh=${LAKE.r + 1}.-r;
      float f=exp(-dist/560.),f2=exp(-dist/130.),gust=.45+.95*texture2D(tNoise,p/373.+uTime*.004).r; vec2 a=WV(.31,47.,vec2(.021,.013)),b=WV(1.93,19.3,vec2(-.037,.029)),c0=WV(4.17,8.1,vec2(.061,-.047));
      vec2 n=(a*.17+b*.19*mix(.35,1.,f)+c0*.20*f+(f2>.03?WV(2.71,3.37,vec2(-.11,.093))*.22*f2:vec2(0.)))*gust; float foam=0.;
      for(int i=0;i<6;i++){ vec4 k=uWake[i]; float t=uTime-k.z; if(t<0.||t>7.||k.w<.01) continue; vec2 q=p-k.xy; float d=length(q)+.01; float R0=5.+t*8.5; float w=exp(-pow((d-R0)/(2.5+t*1.6),2.))*k.w*exp(-t*.55); n+=q/d*sin((d-R0)*1.5)*w*.34; foam+=w*.35; }
      vec3 N=normalize(vec3(n.x,1.,n.y)); vec3 R=reflect(-V,N); R.y=abs(R.y)+.004; R=normalize(R); float fr=.02+.98*pow(1.-max(dot(N,V),0.),5.); fr=mix(fr,.5,.10);
      vec3 sky=skyColor(R); vec4 ve=veil(R); sky=mix(sky,ve.rgb,ve.a*smoothstep(0.,.1,R.y)); float vis=1.; // silhouette du cratère boisé dans l'eau
      { float t=6.; for(int i=0;i<11;i++){ vec3 q=wp+R*t; float e=H(q.xz)-q.y; vis=min(vis,1.-smoothstep(-1.,5.+t*.02,e)); t*=1.42; } }
      vec3 bank=vec3(.030,.048,.042)*(uAmbSky*2.2+uSunCol*.10)+skyColor(vec3(R.x,.02,R.z))*.07; vec3 rf=mix(bank,sky,vis);
      vec3 Hm=normalize(V+uMoonDisc); vec2 dh=Hm.xz/Hm.y-n; float s2=.0008+.0080*(1.-exp(-dist/420.)); float gl=exp(-dot(dh,dh)/(2.*s2))*(.0050/s2)+exp(-dot(dh,dh)/.05)*.10; vec3 c=vec3(.004,.011,.017)*(1.+uAmbSky*3.);
      { vec3 q=uDP-wp; if(q.y>1.&&R.y>.02){ vec3 h=wp+R*(q.y/R.y); vec4 s=uShadowMat*vec4(h,1.); vec3 u=s.xyz/s.w*.5+.5; if(all(greaterThan(u.xy,vec2(.01)))&&all(lessThan(u.xy,vec2(.99)))){ float d=0.; for(int i=0;i<4;i++) d+=step(textureLod(uShadowMap,u.xy+vec2(i<2?-1.:1.,(i&1)==0?-1.:1.)*.0035,0.).r,.9999); rf=mix(rf,vec3(.012,.012,.016),d*.25*.92); } } }
      c+=rf*fr*1.0; float ds=dragonShadow(wp); c+=uMoonCol*gl*vis*ds*.9; vec3 Hs=normalize(V+uSunDir); c+=uSunCol*(pow(max(dot(N,Hs),0.),220.)*3.5+pow(max(dot(N,Hs),0.),30.)*.12)*smoothstep(-.02,.03,uSunDir.y)*vis;
      for(int i=0;i<NFIRE;i++){ vec3 q=uFirePos[i].xyz-wp; float Rr=uFirePos[i].w*2.2; float d=length(q); if(d>Rr) continue; vec3 L=q/d; L.y=max(L.y,.0); vec3 h=normalize(V+L); float at=1.-d/Rr; vec2 dv=h.xz/max(h.y,.05)-N.xz; vec2 al=normalize(V.xz+1e-4); float u=dot(dv,al),v=dot(dv,vec2(-al.y,al.x)); c+=uFireCol[i]*at*at*(exp(-u*u*14.-v*v*620.)*.9+exp(-u*u*5.-v*v*90.)*.07); }
      c+=foam*(uAmbSky+uMoonCol*.35); float edge=smoothstep(7.,0.,sh+a.x*7.); c=mix(c,vec3(.075,.085,.075)*(uAmbSky+uMoonCol*.3),edge*.3); c+=(uAmbSky*.5+uMoonCol*.3)*.35*smoothstep(1.1,.0,abs(sh-1.6-sin(uTime*.9+r+a.y*18.)*.9))*f;
      gl_FragColor=vec4(c,1.); }` });
  return mat;
}
export function createLake(ctx, mat) {
  const wake = mat.uniforms.uWake, uD = mat.uniforms.uDP; let wi = 0, last = 0;
  const m = new THREE.Mesh(new THREE.CircleGeometry(226, 96).rotateX(-Math.PI / 2), mat); m.position.set(LAKE.x, WATER, LAKE.z); m.name = 'lac'; m.renderOrder = 4; m.updateMatrixWorld(); ctx.scene.add(m); ctx.bus.on('restart', () => { for (const w of wake.value) w.z = -99; });
  return { update() { const S = ctx.state, d = S.dragon, p = d.pos; uD.value.copy(p); const l = Math.hypot(p.x - LAKE.x, p.z - LAKE.z); if (l < 222 && d.agl < 14 && S.t - last > .16 || S.t < last) { last = S.t; if (l < 222 && d.agl < 14) { wake.value[wi].set(p.x, p.z, S.t, clamp(1.15 - d.agl / 14)); wi = (wi + 1) % 6; } } } };
}
