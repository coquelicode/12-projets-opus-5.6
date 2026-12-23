import * as THREE from 'three';
import { fsPass, rt, U, LIGHT, KEY } from './common.js';
// Plafond d'orage volumétrique précalculé. r = part éclairée par la trouée, g = ambiante, b = finesse du nuage (réponse aux éclairs)
export function bakeSky(r, noise, seed = 0) {
  const W = 2048, H = 1024, t = rt(W, H, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); t.texture.wrapS = THREE.RepeatWrapping;
  const p = fsPass(/* glsl */`uniform sampler3D N;uniform float seed,jj;const vec3 KEY=vec3(${KEY.toArray().map(x => x.toFixed(5))});
  float dens(vec3 p){ p+=vec3(seed*3.1,0.,seed*1.7); float h=(p.y-.75)/2.6;
    vec3 w=(texture(N,p*.052).rgb-.5); p+=vec3(w.x,0.,w.z)*2.6;
    float b=texture(N,p*vec3(.038,.06,.038)).r, g=texture(N,p*vec3(.10,.16,.10)+w*.1).g, f=texture(N,p*vec3(.33,.42,.33)).b, ff=texture(N,p*1.05).b;
    float d=b*1.15+g*.70-.56; d-=(1.-f)*.24+(1.-ff)*.09; d*=smoothstep(0.,.10,h)*smoothstep(1.,.45,h); return clamp(d*3.6,0.,1.6); }
  void main(){
    float az=(vUv.x-.5)*6.2831853, el=(vUv.y-.5)*3.14159265; float below=step(el,0.); el=abs(el)*(below>.5?.5:1.); el=max(el,.012);
    vec3 d=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az));
    float ka=max(0.,dot(normalize(d.xz),normalize(KEY.xz)));
    // trouée lumineuse au ras de l'horizon
    float band=exp(-pow((d.y-.055)/.085,2.)); float gap=band*(pow(ka,5.)*.85+pow(ka,40.)*1.5)+exp(-pow(d.y/.12,2.))*.05;
    vec3 col=vec3(gap,.45,1.);
    float t0=.75/d.y,t1=min(3.35/d.y,t0+15.); float T=1.; vec3 acc=vec3(0.); const int S=56; float dt=(t1-t0)/float(S); float jit=fract(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)+jj);
    vec3 L=normalize(vec3(KEY.x,.10,KEY.z)); float far=smoothstep(10.,30.,t0);
    for(int i=0;i<S;i++){ vec3 q=d*(t0+(float(i)+jit)*dt); float de=dens(q)*(1.-.75*far*pow(ka,3.)); if(de<.004)continue;
      float tl=0.; for(int k=1;k<5;k++) tl+=dens(q+L*float(k*k)*.16)*float(k)*.32; float tu=dens(q+vec3(0.,.35,0.))+dens(q+vec3(0.,.8,0.));
      float td=dens(q-vec3(0.,.22,0.)); float h=(q.y-.75)/2.6;
      float key=(exp(-tl*1.5)+.22*exp(-tl*.35))*(.16+1.1*pow(ka,3.)); float amb=exp(-tu*.9)*.55+.10+.32*exp(-td*2.4)*(1.-h);
      float a=1.-exp(-de*dt*2.6); acc+=T*a*vec3(key*.42,amb*.9,exp(-tl*.25)*(.35+.9*exp(-td*1.8))); T*=1.-a; if(T<.01)break; }
    col=acc+T*col; 
    // rideaux de pluie sous la couche
    float rain=texture(N,vec3(az*1.3+d.y*.7,.3,seed*.1)).g*texture(N,vec3(az*4.1+d.y*1.2,.7,.2)).g; float rk=smoothstep(.22,.5,rain)*smoothstep(.34,.03,d.y); col=mix(col,vec3(gap*.30,.24,.5),rk*.62);
    col=mix(col,vec3(gap*.95+.012,.36,.6),exp(-d.y*17.)*.75);
    if(below>.5) col*=.22; O=vec4(col,1.)*.125; }`, { N: { value: noise }, seed: { value: seed }, jj: { value: 0 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
  r.setScissorTest(false); t.scissorTest = true; const B = 8; r.setRenderTarget(t); r.setClearColor(0, 0); t.scissor.set(0, 0, W, H); r.clear(); for (let k = 0; k < 8; k++) for (let i = 0; i < B; i++) { p.u.jj.value = (k * .625) % 1; t.scissor.set(0, i * H / B, W, H / B); p.draw(r, t); r.getContext().flush(); } t.scissorTest = false; U.uSky.value = t.texture; return t.texture;
}
// Résout le ciel dans une équirect pour l'éclairage des matériaux
let envP, envT, pm;
export function envMap(r) {
  envP ??= fsPass(`${LIGHT}void main(){float az=(vUv.x-.5)*6.2831853,el=(vUv.y-.5)*3.14159265;vec3 d=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az));vec3 c=skyCol(d,2.);if(d.y<0.)c=c*.5+vec3(.004,.012,.013);O=vec4(c,1.);}`, U);
  envT ??= rt(512, 256); envT.texture.mapping = THREE.EquirectangularReflectionMapping; envP.draw(r, envT); pm ??= new THREE.PMREMGenerator(r); return pm.fromEquirectangular(envT.texture);
}
export function skyMesh() {
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: `out vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`, fragmentShader: `precision highp float;in vec3 vD;layout(location=0) out vec4 O;${LIGHT}void main(){vec3 d=normalize(vD);O=vec4(skyCol(d,0.),1.);}` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}
