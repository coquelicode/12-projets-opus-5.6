// Terrain patches, sky dome, water surface.
import * as THREE from 'three';
import { G, COMMON, ROCK, std, sunDir, useG } from './common.js';
import { X0, X1, Z0, Z1, CAVE, caveRadius, caveY, centerX, cosAt } from './path.js';
import { H, MW, MH, ground } from './bake.js';

const TILE = 128, LODS = [[32, 330], [16, 780], [8, 1900], [4, 1e9]];
// GLSL twin of caveSDF, used to open the land where the cave runs
export const CAVE_CLIP = /* glsl */`
float caveD(vec3 p){
  if(p.z>${(CAVE.z0 + 60).toFixed(1)}||p.z<${(CAVE.z1 - 60).toFixed(1)})return 1e3;
  float f=clamp((p.z-(${Z0.toFixed(1)}))/${(Z1 - Z0).toFixed(1)}*1080.-.5,0.,1078.99);int i=int(f);vec4 t=mix(texelFetch(uTab,ivec2(i,0),0),texelFetch(uTab,ivec2(i+1,0),0),f-float(i));
  float u=(${CAVE.z0.toFixed(1)}-p.z)/${(CAVE.z0 - CAVE.z1).toFixed(1)};float b=sin(clamp((u-.08)/.84,0.,1.)*3.14159265);float r=mix(${CAVE.r0.toFixed(1)},${CAVE.r1.toFixed(1)},b*b*(3.-2.*b));
  float uc=clamp(u,0.,1.);float cy=34.+22.*sin(uc*3.14159265)+10.*uc;return length(vec2((p.x-t.x)*t.z,p.y-cy))-r;}
`;
let landMat = null;
export class Terrain {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group); this.tiles = []; const mat = this.mat = Terrain.material();
    const nx = Math.floor((X1 - X0) / TILE), nz = Math.floor((Z1 - Z0) / TILE), ox = X0 + ((X1 - X0) - nx * TILE) / 2, oz = Z0 + ((Z1 - Z0) - nz * TILE) / 2;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = ox + i * TILE, z = oz + j * TILE; let lo = 1e9, hi = -1e9;
      for (let a = 0; a <= 32; a += 2) for (let b = 0; b <= 32; b += 2) { const h = ground(x + a * 4, z + b * 4); if (h < lo) lo = h; if (h > hi) hi = h; }
      if (hi < -20) continue; // nothing but deep sea
      this.tiles.push({ x, z, box: new THREE.Box3(new THREE.Vector3(x - 8, lo - 8, z - 8), new THREE.Vector3(x + TILE + 8, hi + 10, z + TILE + 8)) });
    }
    this.lods = LODS.map(([n, range]) => {
      const g = new THREE.InstancedBufferGeometry(), pos = [], idx = [];
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) pos.push(i, 0, j);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; (i + j) & 1 ? idx.push(a, c, b, b, c, d) : idx.push(a, c, d, a, d, b); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx);
      const off = new THREE.InstancedBufferAttribute(new Float32Array(this.tiles.length * 4), 4); off.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iOff', off);
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true;
      this.group.add(m); return { m, off, n, range, count: 0 };
    });
    this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4();
  }
  static material() {
    return landMat || (landMat = std({ roughness: .9, metalness: 0, envMapIntensity: 1 }, {
      vPars: `attribute vec4 iOff;`,
      vMain: `
        vec2 uLod=iOff.zw; vec2 gi=position.xz; float sp=128./uLod.x; vec2 xz=iOff.xy+gi*sp; float dd=distance(xz,cameraPosition.xz);
        float mo=smoothstep(uLod.y*.72,uLod.y*.97,dd); xz-=fract(gi*.5)*2.*sp*mo;
        vec2 muv=mapUV(xz); vec4 mm=textureLod(uMapA,muv,0.); vec4 nn=textureLod(uMapB,muv,0.);
        transformed=vec3(xz.x,mm.r,xz.y); float st=smoothstep(.35,.85,1.-nn.w)*smoothstep(-6.,8.,mm.r);
        vec3 q=transformed; float n1=textureLod(uN3,q*vec3(.009,.017,.009),0.).a-.5, n2=textureLod(uN3,q*vec3(.028,.05,.028)+.5,0.).a-.5;
        transformed.xz+=normalize(nn.xy+1e-4)*(n1*22.+n2*9.)*st;`,
      fPars: ROCK + CAVE_CLIP,
      fClip: `if(vWP.y<150.&&caveD(vWP)<-1.5-9.*smoothstep(.25,.75,textureLod(uN3,vWP*vec3(.0045,.0045,.002)+.21,0.).a)-1.2*textureLod(uN3,vWP*.03,0.).a)discard;`,
      fColor: `
        vec2 muv=mapUV(vWP.xz); vec4 mA=texture2D(uMapA,muv),mB=texture2D(uMapB,muv); vec3 gN=normalize(vec3(mB.x,mB.w,mB.y));
        vec3 rc,bump; float rr,cav; rockSurf(vWP,gN,rc,rr,bump,cav);
        float big=textureLod(uN3,vWP*.0036+.2,0.).a; vec4 fine=texture2D(uDet,vWP.xz*.075);
        float grow=smoothstep(.50,.72,gN.y+(cav-.5)*.24+(big-.5)*.46);
        vec3 fN=normalize(cross(dFdx(vWP),dFdy(vWP))); grow*=smoothstep(.22,.50,abs(fN.y)+(cav-.5)*.2);
        vec3 mc=mossCol(vWP,fine.b); vec3 col=mix(rc,mc,grow); float rough=mix(rr,.97,grow);
        // crevice and crest from land curvature
        col*=mix(1.12,.66,smoothstep(.42,.72,mB.z)); oAO=mix(1.,.72,smoothstep(.5,.8,mB.z))*(.62+.38*cav);
        // shoreline sand, then the wet band
        float beach=smoothstep(7.,1.5,vWP.y+(big-.5)*7.)*smoothstep(.55,.8,gN.y); col=mix(col,vec3(.80,.66,.47)*(.7+.4*fine.b),beach);
        float wet=smoothstep(4.5,.4,vWP.y+(cav-.5)*4.); col*=mix(1.,.5,wet*(1.-beach*.5)); rough=mix(rough,.34,wet*.8);
        // the Thousand Basins: white travertine and living pools
        float trv=smoothstep(.10,.42,mA.a); float pool=smoothstep(.72,.90,mA.a);
        if(trv>.001){
          float rib=textureLod(uN3,vec3(vWP.x*.03,vWP.y*.004,vWP.z*.03),0.).a; float rib2=texture2D(uDet,vec2((vWP.x+vWP.z)*.05,vWP.y*.012)).b;
          vec3 tr=mix(vec3(.95,.90,.81),vec3(.93,.70,.47),smoothstep(.5,.74,rib)*.8); tr=mix(tr,vec3(.55,.76,.68),smoothstep(.60,.8,big)*.45); tr*=.64+.42*rib2+.10*cav; tr*=mix(1.,.80,smoothstep(.9,.6,gN.y)); oTrans=.12;
          col=mix(col,tr,trv); rough=mix(rough,.42,trv);
          float dp=smoothstep(.86,1.,mA.a)*(.35+1.0*big); vec3 pc=mix(vec3(.52,.90,.80),vec3(.030,.52,.56),clamp(dp,0.,1.)); pc=mix(pc,vec3(.86,.52,.20),smoothstep(.60,.72,textureLod(uN3,vWP*.0095+.7,0.).a)*.24);
          col=mix(col,pc*.85,pool); rough=mix(rough,.045,pool); oAO=mix(oAO,1.,max(trv*.6,pool)); oWet=pool;
          bump=normalize(mix(bump,gN,trv*.55));
          vec2 rp=vec2(textureLod(uN3,vec3(vWP.xz*.09,uTime*.10),0.).a,textureLod(uN3,vec3(vWP.zx*.09+.5,uTime*.10),0.).a)-.5;
          bump=normalize(mix(bump,normalize(vec3(rp.x*.05,1.,rp.y*.05)),pool));
        }
        vec3 mossN=normalize(gN+vec3(fine.r-.5,0.,fine.g-.5)*.9); vec3 oN=mix(bump,mossN,grow*(1.-trv)); oTrans=grow*(1.-trv)*.35;
        diffuseColor.rgb=col; float oR=rough;`,
      fRough: `roughnessFactor=oR;`,
      fNormal: `normal=normalize((viewMatrix*vec4(normalize(oN),0.)).xyz);`
    }));
  }
  update(cam) {
    this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const l of this.lods) l.count = 0;
    const cx = cam.position.x, cz = cam.position.z;
    for (const t of this.tiles) {
      if (!this.fr.intersectsBox(t.box)) continue;
      const dx = Math.max(t.x - cx, 0, cx - t.x - TILE), dz = Math.max(t.z - cz, 0, cz - t.z - TILE), d = Math.hypot(dx, dz);
      const l = this.lods.find(l => d < l.range); const k = l.count++ * 4, a = l.off.array; a[k] = t.x; a[k + 1] = t.z; a[k + 2] = l.n; a[k + 3] = l.range;
    }
    for (const l of this.lods) { l.m.geometry.instanceCount = l.count; l.m.visible = l.count > 0; l.off.clearUpdateRanges(); l.off.addUpdateRange(0, l.count * 4); l.off.needsUpdate = true; }
  }
}

export const SKYFULL = /* glsl */`
const vec3 VD=normalize(vec3(-.60,.46,-.78));
vec3 skyFull(vec3 d){
  vec3 c=skyCol(d); float mu=dot(d,uSunDir);
  // high thin ice cloud, combed by the wind, and the faint halo it makes
  if(d.y>.01){vec2 q=d.xz/(d.y+.12); float n=textureLod(uN3,vec3(q.x*.09+uTime*.0004,q.y*.32,.2),0.).a; float n2=textureLod(uN3,vec3(q.x*.33,q.y*.9,.6),0.).a;
    float ci=smoothstep(.47,.86,n*.72+n2*.33)*smoothstep(.02,.22,d.y); c+=ci*(skyCol(normalize(vec3(uSunDir.x,.10,uSunDir.z)+d*.6))*.36+uSunCol*.010*pow(max(mu,0.),6.));
    float an=acos(clamp(mu,-1.,1.))*57.2958; c+=uSunCol*.010*exp(-pow((an-22.)/1.0,2.))*(.35+ci)+uSunCol*vec3(1.,.8,.5)*.006*exp(-pow((an-21.)/.6,2.));}
  // Vesper, the pale twin, with her broken ring
  vec3 vx=normalize(cross(VD,vec3(.25,1.,0.))),vy=cross(vx,VD); vec2 v=vec2(dot(d,vx),dot(d,vy))/.150; float r=length(v);
  if(dot(d,VD)>0.){ vec3 L=vec3(dot(uSunDir,vx),dot(uSunDir,vy),-dot(uSunDir,VD)*.25+.32); L=normalize(L); float hz=exp(-max(d.y,0.)*2.2)*.55;
    if(r<1.){vec3 n=vec3(v,sqrt(1.-r*r)); float li=smoothstep(-.12,.9,dot(n,L)); float bd=textureLod(uN3,vec3(v.x*.05+.3,v.y*.42+.03*sin(v.x*3.),.4),0.).a; vec3 pc=mix(vec3(1.,.80,.64),vec3(.80,.93,.92),smoothstep(.36,.66,bd));
      float e=smoothstep(1.,.985,r); c+=pc*li*1.15*(1.-hz)*e;}
    vec2 w=vec2(v.x*.94+v.y*.34,(-v.x*.34+v.y*.94)*4.6); float rr=length(w); float hid=step(r,1.)*step(0.,w.y);
    if(rr>1.35&&rr<2.35){float b=textureLod(uN3,vec3(rr*.9,.1,.1),0.).a; float a=smoothstep(1.35,1.42,rr)*smoothstep(2.35,2.2,rr)*(.25+1.1*smoothstep(.4,.62,b)); c+=vec3(1.,.86,.72)*a*.42*(1.-hid)*(1.-hz);}
  }
  return c;
}
`;
export function skyDome() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: useG({ uDisc: { value: 1 } }),
    vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
    fragmentShader: `varying vec3 vD;uniform float uDisc;${COMMON}${SKYFULL}
      void main(){vec3 d=normalize(vD);vec3 c=skyFull(d);float mu=dot(d,uSunDir);
        float disc=smoothstep(.99977,.99986,mu);c+=uSunCol*(disc*22.+pow(max(mu,0.),900.)*.8+pow(max(mu,0.),90.)*.05)*uDisc;gl_FragColor=vec4(c,1.);}` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), m); s.frustumCulled = false; s.renderOrder = 50; return s;
}
export class Water {
  constructor(scene) {
    this.wake = Array.from({ length: 20 }, () => new THREE.Vector4(0, 0, 0, 9)); this.wi = 0;
    this.u = useG({ tCol: { value: null }, tDep: { value: null }, tPrev: { value: null }, uProj: { value: new THREE.Matrix4() }, uPV: { value: new THREE.Matrix4() }, uIP: { value: new THREE.Matrix4() }, uWake: { value: this.wake }, uWakeOn: { value: 0 }, uSSR: { value: 1 } });
    const m = new THREE.ShaderMaterial({ uniforms: this.u,
      vertexShader: `varying vec3 vwp;varying vec4 cp;void main(){vwp=(modelMatrix*vec4(position,1.)).xyz;cp=projectionMatrix*viewMatrix*vec4(vwp,1.);gl_Position=cp;}`,
      fragmentShader: `varying vec3 vwp;varying vec4 cp;vec3 wp;uniform sampler2D tCol,tDep,tPrev;uniform mat4 uProj,uPV,uIP;uniform vec4 uWake[20];uniform float uWakeOn,uSSR;${COMMON}
        float nz(vec2 p,float t,float o){return textureLod(uN3,vec3(p,t),0.).a*o;}
        vec2 slope(vec2 p,float s,float t){vec2 q=p*s;const vec2 e=vec2(.034,0.);return vec2(textureLod(uN3,vec3(q+e.xy,t),0.).a-textureLod(uN3,vec3(q-e.xy,t),0.).a,textureLod(uN3,vec3(q+e.yx,t),0.).a-textureLod(uN3,vec3(q-e.yx,t),0.).a)/.068*s;}
        vec2 turn(vec2 v){return vec2(.8*v.x+.6*v.y,-.6*v.x+.8*v.y);}
        float linZ(vec2 uv){float d=textureLod(tDep,uv,0.).r*2.-1.;return uProj[3][2]/(d+uProj[2][2]);}
        void main(){ wp=vwp;
          vec2 suv=cp.xy/cp.w*.5+.5; vec3 V=cameraPosition-wp; float dist=length(V); V/=dist;
          vec4 mA=vec4(-90.,-100.,1.,0.); vec2 mu=mapUV(wp.xz); bool inMap=mu.x>.002&&mu.x<.998&&mu.y>.002&&mu.y<.998; if(inMap)mA=textureLod(uMapA,mu,0.);
          float cave=caveMask(wp); float depthW=cave>.01?mix(max(-mA.r,0.),14.,step(.0,mA.r)):-mA.r;
          float ocean=smoothstep(-8700.,-9500.,wp.z); float lag=smoothstep(-3850.,-4000.,wp.z)*smoothstep(-5700.,-5500.,wp.z);
          float amp=mix(mix(.75,.20,lag),1.7,ocean); float fade=1./(1.+dist*.0012);
          vec2 wq=wp.xz; wp.xz+=38.*(vec2(textureLod(uN3,vec3(wq*.00083,.2),0.).a,textureLod(uN3,vec3(wq.yx*.00083,.7),0.).a)-.5)*4.;
          vec2 s=slope(wp.xz+uTime*vec2(1.6,-2.3),.0045,uTime*.02)*2.3*fade+turn(slope(turn(wp.zx)-uTime*vec2(1.1,.7),.017,uTime*.05))*.95*fade*exp(-dist*.0011)+slope(turn(turn(wp.xz))+uTime*.6,.062,uTime*.12)*.34*exp(-dist*.005);
          s*=amp; wp.xz=wq; float foamW=0.;
          if(uWakeOn>.01&&distance(wp.xz,uPlayer.xz)<260.)for(int i=0;i<20;i++){vec4 w=uWake[i];if(w.z<=0.)continue;vec2 dq=wp.xz-w.xy;float r=length(dq);float R=w.w*7.5;float g=exp(-pow((r-R)/(1.+w.w*1.6),2.))*w.z*exp(-w.w*.75);s+=dq/max(r,.1)*g*cos((r-R)*1.3)*.75;foamW+=g*.42*exp(-w.w*1.1);}
          vec3 N=normalize(vec3(-s.x,1.,-s.y)); float nv=max(dot(N,V),.0); float F=.02+.98*pow(1.-nv,5.); F=mix(F,min(F,.75),.6);
          // what is under the surface
          float zS=linZ(suv),zW=cp.w; vec2 ruv=suv+N.xz*vec2(1.,-1.)*.05*clamp((zS-zW)*.12,0.,1.)*clamp(60./dist,.1,1.); float zR=linZ(ruv); if(zR<zW)ruv=suv,zR=zS;
          float thick=max(zR-zW,0.)*max(V.y,.12)*1.4; if(inMap&&cave<.01)thick=min(thick,max(depthW,0.)*1.6+1.);
          vec3 below=textureLod(tCol,ruv,0.).rgb; vec3 T=exp(-thick*vec3(.42,.075,.082)*mix(1.,.6,lag));
          float sv=sunVis(wp+vec3(0.,1.,0.)); float sk=skyVis(wp+vec3(0.,2.,0.));
          vec3 body=mix(vec3(.030,.255,.250),vec3(.008,.095,.130),smoothstep(3.,34.,depthW)); vec3 lightIn=uSunCol*sv*.10+skyCol(vec3(0.,1.,0.))*1.5*sk+caveGlow(wp)*cave*.8;
          float ca=pow(1.-abs(textureLod(uN3,vec3(wp.xz*.035,uTime*.06),0.).a*2.-1.),9.); below*=1.+ca*1.6*sv*smoothstep(12.,0.,depthW);
          vec3 refr=below*T+body*lightIn*(1.-T);
          // reflection: march the depth buffer, fall back to the sky table
          vec3 R=reflect(-V,N); R.y=abs(R.y)+.002; vec3 rs=skyCol(normalize(R))*mix(1.,sk,.9)+caveGlow(wp+R*40.)*cave*.14; vec3 refl=applyAir(rs,wp,wp+R*3000.); if(cave>.0)refl=mix(refl,rs,cave);
          if(uSSR>.5){
            vec3 vp=(viewMatrix*vec4(wp,1.)).xyz,vr=(viewMatrix*vec4(R,0.)).xyz; float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float t=1.5+dist*.012,pt=0.; bool hit=false; vec2 huv=vec2(0.); float dt=t;
            for(int i=0;i<22;i++){float tt=t*(1.+.18*jit);vec3 q=vp+vr*tt;if(q.z>-1.)break;vec4 c=uProj*vec4(q,1.);vec2 u=c.xy/c.w*.5+.5;if(u.x<0.||u.x>1.||u.y>1.||u.y<0.)break;float z=linZ(u);float df=-q.z-z;
              if(df>0.&&df<max(tt-pt,4.)*2.2+dist*.03){float a=pt,b=tt;for(int k=0;k<5;k++){float m=(a+b)*.5;q=vp+vr*m;c=uProj*vec4(q,1.);u=c.xy/c.w*.5+.5;if(-q.z>linZ(u))b=m;else a=m;}huv=u;hit=true;break;}pt=tt;t*=1.33;}
            vec4 fc=uProj*vec4(vp+vr*4000.,1.);vec2 fu=fc.xy/fc.w*.5+.5; bool sky=false; if(!hit&&fc.w>0.&&fu.x>0.&&fu.x<1.&&fu.y>0.&&fu.y<1.&&textureLod(tDep,fu,0.).r>.99999){huv=fu;hit=true;sky=true;}
            if(hit){vec2 e=smoothstep(vec2(0.),vec2(.09),huv)*smoothstep(vec2(1.),vec2(.91),huv);vec3 hc=min(textureLod(tPrev,huv,0.).rgb,vec3(sky?6.:9.));refl=mix(refl,hc,e.x*smoothstep(1.,.90,huv.y)*mix(1.,.98,cave));}
          }
          vec3 Hh=normalize(V+uSunDir); float gl=pow(max(dot(N,Hh),0.),mix(700.,180.,smoothstep(100.,2500.,dist))); vec3 col=mix(refr,refl,F)+uSunCol*gl*sv*1.7;
          // foam where land meets water
          float fn=textureLod(uN3,vec3(wp.xz*.045,uTime*.05),0.).a*.6+textureLod(uN3,vec3(wp.xz*.19,uTime*.08),0.).a*.4; float lap=sin(uTime*.7+depthW*1.5+fn*5.)*.4;
          float fo=smoothstep(2.1,.0,depthW+lap+(fn-.5)*3.2)*step(cave,.5)*.62; fo=max(fo,smoothstep(.50,.85,foamW+(fn-.5)*.5)); vec3 fc2=vec3(.92,.95,.92)*(uSunCol*sv*.26+skyCol(vec3(0.,1.,0.))*2.2*sk); col=mix(col,fc2,clamp(fo,0.,1.)*.8);
          gl_FragColor=vec4(applyAir(col,cameraPosition,wp),1.);
        }` });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(36000, 36000, 40, 40).rotateX(-Math.PI / 2), m); this.mesh.frustumCulled = false; this.mesh.renderOrder = -5; scene.add(this.mesh);
  }
  drop(x, z, s) { this.wake[this.wi].set(x, z, s, 0); this.wi = (this.wi + 1) % 20; this.u.uWakeOn.value = 1; }
  update(cam, dt) {
    this.mesh.position.set(cam.position.x, 0, cam.position.z);
    let on = 0; for (const w of this.wake) { w.w += dt; if (w.w > 6) w.z = 0; if (w.z > 0) on = 1; } this.u.uWakeOn.value = on;
    this.u.uProj.value.copy(cam.projectionMatrix);
  }
}
