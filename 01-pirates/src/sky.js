import * as THREE from 'three';
import { HAZE, fsPass } from './common.js';
const W = 8192, H = 1536;
export const SKY_LOOKUP = /* glsl */`
uniform sampler2D uSky;
vec2 skyUV(vec3 d){ return vec2(atan(d.z,d.x)*.15915494+.5, sqrt(clamp(asin(clamp(d.y,0.,1.))*.63661977,0.,1.))); }
vec4 skyLod(vec3 d,float l){ return textureLod(uSky,skyUV(d),l); }
`;
export function bakeSky(renderer, noise) {
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, generateMipmaps: true, depthBuffer: false, anisotropy: 8 });
  const pass = fsPass(/* glsl */`precision highp float;precision highp sampler3D;
varying vec2 vUv;uniform sampler3D uN;${HAZE}
float dens(vec3 p,bool hi){
  float h=(p.y-700.)/1700.; if(h<0.||h>1.)return 0.;
  vec4 a=textureLod(uN,p*vec3(1./9000.,1./7000.,1./9000.)+vec3(.13,.0,.42),0.);
  vec4 b=textureLod(uN,p/3100.+.3,0.);
  float cov=.585+.13*(textureLod(uN,vec3(p.x,0.,p.z)/26000.+vec3(.4,.2,.1),0.).r-.5)*2.;
  // trouée autour du soleil
  vec2 sd=normalize(SUN_DIR.xz); float al=dot(normalize(p.xz),sd); 
  cov-=.21*smoothstep(.90,1.,al)*smoothstep(3000.,9000.,length(p.xz));
  float s=a.r*.55+a.g*.45+(b.g-.5)*.30;
  float prof=smoothstep(0.,.14,h)*(1.-smoothstep(.35,1.,h));
  float d=s*mix(.75,1.,prof)-(1.-cov)*.98+ .0; d*=prof;
  if(hi&&d>-.1){vec4 c=textureLod(uN,p/980.,0.);vec4 e=textureLod(uN,p/310.,0.);vec4 f=textureLod(uN,p/118.,0.);d-=(1.-c.g)*.15+(1.-e.b)*.10+(1.-f.g)*.05-.085;}
  return clamp(d*5.5,0.,1.);
}
float hg(float c,float g){float k=1.+g*g-2.*g*c;return (1.-g*g)/(12.566*k*sqrt(k));}
void main(){
  float el=vUv.y*vUv.y*1.5707963, az=(vUv.x-.5)*6.2831853;
  vec3 d=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az));
  float mu=dot(d,SUN_DIR);
  float s=clamp(dot(normalize(d.xz),normalize(SUN_DIR.xz))*.5+.5,0.,1.);
  vec3 sky=mix(vec3(.10,.155,.23),vec3(.028,.056,.11),smoothstep(0.,.75,d.y));
  sky=mix(sky,vec3(.80,.36,.13),pow(s,6.)*exp(-d.y*6.)*.9);
  sky+=vec3(1.,.55,.22)*(pow(max(mu,0.),24.)*.4+pow(max(mu,0.),260.)*1.8);
  float T=1.;vec3 L=vec3(0.);
  float y=max(d.y,.012),t0=700./y,t1=min(2400./y,t0+16000.);
  float dt=(t1-t0)/120.; float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  float ph=hg(mu,.72)*.62+hg(mu,.25)*.38; float dm=0.,dw=0.;
  for(int i=0;i<120;i++){
    float t=t0+dt*(float(i)+j);vec3 p=d*t;float q=dens(p,true);
    if(q>.002){
      float od=0.;for(int k=0;k<6;k++){float st=60.*pow(1.75,float(k));od+=dens(p+SUN_DIR*st*1.6+vec3(0.,st*.12,0.),k<3)*st;}
      float bs=exp(-od*.0052)+.30*exp(-od*.0009);
      float h=(p.y-700.)/1700.;
      vec3 sun=SUN_COL*vec3(1.05,.84,.70)*bs*ph*8.5;
      vec3 amb=mix(vec3(.020,.029,.043),vec3(.060,.090,.135),h)+vec3(.30,.13,.055)*pow(s,4.)*(1.-h)*.55;
      float up=0.;for(int k=1;k<4;k++)up+=dens(p-vec3(0.,float(k)*130.,0.),false);amb*=mix(1.9,.38,clamp(q*.55+(3.-up)*.0+up*.22,0.,1.)); vec3 S=sun+amb; float a=1.-exp(-q*dt*.0065);
      L+=T*a*S; dm+=T*a*t; dw+=T*a; T*=1.-a; if(T<.01)break;
    }
  }
  float dist=dw>0.?dm/dw:0.;
  vec3 hz=hazeColor(d);
  float hf=1.-exp(-dist*.000058); L=mix(L,hz*(1.-T),hf*.85);
  vec3 c=sky*T+L; c=mix(c,hz,exp(-max(d.y,0.)*24.));
  gl_FragColor=vec4(min(c,vec3(40.)),T);
}`, { uN: { value: noise } });
  // rendu en tuiles pour ne pas bloquer le pilote
  const nx = 16, ny = 4, gl = renderer.getContext(); rt.scissorTest = true; const g = rt.texture.generateMipmaps; rt.texture.generateMipmaps = false;
  for (let i = 0; i < nx; i++) for (let k = 0; k < ny; k++) {
    if (i === nx - 1 && k === ny - 1) rt.texture.generateMipmaps = g;
    rt.scissor.set(i * W / nx, k * H / ny, W / nx, H / ny); renderer.autoClear = false; pass.draw(renderer, rt); gl.finish();
  }
  rt.scissorTest = false; rt.scissor.set(0, 0, W, H);
  return rt.texture;
}
export function makeSkyMesh(skyTex) {
  const m = new THREE.ShaderMaterial({ uniforms: { uSky: { value: skyTex }, uDisc: { value: 1 } }, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p;}`,
    fragmentShader: `precision highp float;varying vec3 vD;uniform float uDisc;${HAZE}${SKY_LOOKUP}
    void main(){vec3 d=normalize(vD);vec4 s=skyLod(d,0.);float mu=dot(d,SUN_DIR);
      float disc=smoothstep(.99985,.99993,mu);vec3 c=s.rgb;
      c+=SUN_COL*vec3(1.,1.05,1.1)*uDisc*(disc*40.*smoothstep(.05,.8,s.a)+pow(max(mu,0.),1800.)*3.*s.a);
      if(d.y<0.)c=hazeColor(d);
      gl_FragColor=vec4(c,1.);}` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), m); mesh.frustumCulled = false; mesh.renderOrder = -1000; return mesh;
}
