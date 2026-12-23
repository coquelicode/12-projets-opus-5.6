// MER (agent RENDU) : houle près de la caméra, normales multi-échelle, reflet du ciel et du relief, turquoise au bord, écume, scintillement.
import * as THREE from 'three';import {SKY_GLSL} from './sky.js';import {basin,channel,inlet} from '../core/track.js';import {GRID,terrainGrid} from '../core/terrain.js';import {rng,smooth,clamp} from '../core/math.js';
const Z={x0:-640,z0:-760,w:1100,h:1320},N=768;
function vagues(){const n=256,H=new Float32Array(n*n),r=rng(77),T=Math.PI*2/n,S=new Float32Array(n);for(let i=0;i<n;i++)S[i]=Math.sin(i*T);
 for(let k=0;k<44;k++){const a=(r()-.5)*2.3+.8,f=2+Math.pow(r(),1.6)*26,x=Math.round(Math.cos(a)*f),y=Math.round(Math.sin(a)*f),p=(r()*n)|0,m=.9/Math.pow(Math.hypot(x,y)+1,1.12);for(let j=0;j<n;j++){let q=y*j+p;const w=j*n;for(let i=0;i<n;i++){H[w+i]+=S[q&255]*m;q+=x}}}
 const D=new Uint8Array(n*n*4);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const h=H[j*n+i],dx=(H[j*n+((i+1)&255)]-H[j*n+((i-1)&255)])*3.4,dy=(H[((j+1)&255)*n+i]-H[((j-1)&255)*n+i])*3.4,l=1/Math.sqrt(1+dx*dx+dy*dy),q=(j*n+i)*4;D[q]=127.5-127*dx*l;D[q+1]=127.5-127*dy*l;D[q+2]=127.5+127*l;D[q+3]=clamp(128+h*70,0,255)}
 const t=new THREE.DataTexture(D,n,n,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t}
// transformée de distance exacte (Felzenszwalb), par lignes puis colonnes
function edt(f,n,px,py){const v=new Int32Array(n),z=new Float32Array(n+1),g=new Float32Array(n),run=(o,st,p2)=>{let any=false;for(let q=0;q<n;q++){g[q]=f[o+q*st];if(g[q]<1e8)any=true}if(!any)return;let k=0;v[0]=0;z[0]=-1e20;z[1]=1e20;for(let q=1;q<n;q++){let s;do{const r=v[k];s=((g[q]+p2*q*q)-(g[r]+p2*r*r))/(2*p2*(q-r))}while(s<=z[k]&&--k>=0);k++;v[k]=q;z[k]=s;z[k+1]=1e20}k=0;for(let q=0;q<n;q++){while(z[k+1]<q)k++;const d=q-v[k];f[o+q*st]=d*d*p2+g[v[k]]}};
 for(let j=0;j<n;j++)run(j*n,1,px*px);for(let i=0;i<n;i++)run(i,n,py*py)}
const inR=(r,x,z,m)=>{const dx=Math.max(r.x0-x,x-r.x1,0),dz=Math.max(r.z0-z,z-r.z1,0);return 1-smooth(0,m,Math.hypot(dx,dz))};
export function makeSea(renderer,scene,sky,U){
 const cote=new THREE.DataTexture(new Uint8Array([255,0,0,255]),1,1);cote.needsUpdate=true;
 const un={...sky.un,uCote:{value:cote},uTopC:{value:null},uV:{value:vagues()},uT:{value:0},uOmb:{value:null},uOmbM:{value:new THREE.Matrix4()},uSol:{value:new THREE.Color()},uAmb:{value:new THREE.Color()},uBru:{value:new THREE.Color()},uBruS:{value:new THREE.Color()},uDens:{value:.0004},uO:{value:new THREE.Vector2()}};
 const com=`#define ZO vec2(${Z.x0}.,${Z.z0}.)
#define ZS vec2(${Z.w}.,${Z.h}.)
uniform float uT;uniform sampler2D uCote;
const vec4 WX=vec4(.17,.33,.30,.86),WZ=vec4(-.17,-.17,-.48,-.12),WA=vec4(.24,.13,.10,.045),WS=vec4(1.55,1.95,2.4,2.95);`;
 const vs=com+`uniform vec2 uO;varying vec3 vW;void main(){vec3 p=position;p.xz+=uO;vec4 c=textureLod(uCote,(p.xz-ZO)/ZS,0.);float d=c.r*c.r*80.;float a=smoothstep(1.,20.,d)*mix(1.,.10,c.g)*smoothstep(148.,90.,max(abs(position.x),abs(position.z)));vec4 f=WX*p.x+WZ*p.z+WS*uT;p.y+=dot(sin(f),WA)*a;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
 const fs=com+SKY_GLSL+`
precision highp sampler2DShadow;uniform sampler2D uV,uTopC;uniform sampler2DShadow uOmb;uniform mat4 uOmbM;uniform vec3 uSol,uAmb,uBru,uBruS;uniform float uDens;varying vec3 vW;
void main(){vec3 E=cameraPosition-vW;float D=length(E);vec3 V=E/D;vec2 p=vW.xz;vec4 c=texture2D(uCote,(p-ZO)/ZS);float d=c.r*c.r*80.,calme=c.g;
 float at=mix(1.,.16,calme);vec4 f=WX*p.x+WZ*p.y+WS*uT,co=cos(f)*WA;float loin=1./(1.+D*D*.00002);vec2 g=vec2(dot(co,WX),dot(co,WZ))*smoothstep(1.,20.,d)*at*loin;
 vec4 a=texture2D(uV,p*.026+vec2(.011,.017)*uT),b=texture2D(uV,vec2(p.y,-p.x)*.083+vec2(-.031,.022)*uT),e=texture2D(uV,p*.31+vec2(.05,-.061)*uT);
 vec3 na=a.xyz*2.-1.,nb=b.xyz*2.-1.,ne=e.xyz*2.-1.;float pr=1./(1.+D*.012);
 vec2 s=(na.xy*.42+vec2(-nb.y,nb.x)*.34+ne.xy*.30*pr)*mix(1.,.42,calme);vec3 N=normalize(vec3(s.x-g.x,1.,s.y-g.y));
 float tl=min(1.,(length(na)*.4+length(nb)*.35+length(ne)*.25));
 float nv=max(dot(N,V),.0);float gr=max(V.y,.02);vec3 R=reflect(-V,N);R.y=abs(R.y)+mix(.10,.012,calme);R=normalize(R);
 float F=.02+.98*pow(1.-nv,5.);F*=mix(.5,1.,calme);F=min(F,.86);
 float om=1.;vec3 q=(uOmbM*vec4(vW,1.)).xyz;if(all(lessThan(abs(q.xy-.5),vec2(.499)))&&q.z<1.)om=texture(uOmb,vec3(q.xy+s*.0006,q.z-.001));
 // reflet du ciel, puis du relief (quelques pas dans la carte des hauteurs vue du dessus)
 vec3 ref=cielBase(R);
 if(D<420.&&d<70.){vec3 o=vec3(p.x,.1,p.y);vec3 rr=normalize(vec3(R.x,R.y,R.z));float t=1.5+d*.8;float hit=0.;vec2 u;for(int i=0;i<7;i++){vec3 k=o+rr*t;u=(k.xz-ZO)/ZS;float h=textureLod(uCote,u,0.).b*72.;if(h>k.y){hit=smoothstep(0.,2.5,h-k.y);break;}t=t*1.38+1.5;}
  if(hit>0.){vec3 m=textureLod(uTopC,u,2.).rgb;m=mix(m,vec3(dot(m,vec3(.33)))*vec3(1.05,.92,.74),.45)*.72;ref=mix(ref,m,hit*.9*smoothstep(420.,250.,D));}}
 // couleur du corps de l'eau : sable, turquoise, bleu profond
 float dn=d+(a.w-.5)*7.*(1.-calme);vec3 K=mix(vec3(.30,.50,.40),vec3(.035,.40,.42),smoothstep(.5,6.,dn));K=mix(K,vec3(.008,.19,.33),smoothstep(5.,26.,dn));K=mix(K,vec3(.004,.062,.165),smoothstep(20.,74.,dn));
 K=mix(K,vec3(.012,.115,.165),calme*.92);
 float cr=dot(sin(f),WA)*at;vec3 lum=(uSol*max(uSunD.y,.12)*mix(.25,1.,om)+uAmb)*.318;vec3 col=K*lum*(1.+cr*1.1)+vec3(.0,.05,.045)*lum*max(0.,s.x+.25)*(1.-calme);
 col=mix(col,ref,F);
 // soleil : tache large + paillettes
 vec3 H=normalize(V+uSunD);float nh=max(dot(N,H),0.),sp=700.,ft=tl/(tl+sp*(1.-tl)*.55);float gl=(1.+ft*sp)/(1.+sp)*pow(nh,ft*sp);float pa=smoothstep(.72,.97,e.w*.55+b.w*.6)*pow(nh,90.);
 col+=uSol*om*(gl*2.8+pa*1.6*pr)*(.25+.75*F+.12);
 // écume : liseré qui respire, vaguelettes qui avancent vers le bord, moutons au large
 float n1=texture2D(uMac,p*.11+vec2(.01,.006)*uT).a,n2=texture2D(uMac,p*.031-vec2(.004,.002)*uT).g,nn=n1*.6+n2*.6;float w=1.5+.8*sin(uT*.9+n2*9.);float ec=(1.-smoothstep(w*.35,w,d+(n1-.5)*1.6));
 float ph=fract(d/8.5+uT*.10+n2*.9);ec+=smoothstep(.80,.97,ph)*(1.-smoothstep(.97,1.,ph))*smoothstep(17.,5.,d)*smoothstep(.45,.75,nn)*1.1;ec*=mix(1.,.22,calme);
 ec+=smoothstep(.16,.34,cr)*smoothstep(.80,.98,nn+a.w*.22)*.55*smoothstep(500.,120.,D)*(1.-calme)*smoothstep(25.,60.,d);ec=clamp(ec*(.55+.75*n1),0.,1.);
 col=mix(col,(uSol*max(uSunD.y,.2)*mix(.35,1.,om)+uAmb)*.27,ec*.9);
 float ff=1.-exp(-D*uDens*(1.+.7*smoothstep(500.,2500.,D)));float z=max(dot(-V,uSunD),0.);z*=z;col=mix(col,mix(uBru,uBruS,z*z),ff);gl_FragColor=vec4(min(col,vec3(60.)),1.);}`;
 const mat=new THREE.ShaderMaterial({uniforms:un,vertexShader:vs,fragmentShader:fs,toneMapped:false,fog:false});
 const g=new THREE.PlaneGeometry(300,300,110,110).rotateX(-Math.PI/2);const pas=300/110;
 // grand plan autour : 4 bandes jusqu'à l'horizon
 const p=[...g.attributes.position.array],ix=[...g.index.array];const add=(x0,z0,x1,z1)=>{const o=p.length/3;p.push(x0,0,z0,x0,0,z1,x1,0,z1,x1,0,z0);ix.push(o,o+1,o+2,o,o+2,o+3)};const A=150,L=4600;add(-L,-L,L,-A);add(-L,A,L,L);add(-L,-A,-A,A);add(A,-A,L,A);
 const gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.Float32BufferAttribute(p,3));gg.setIndex(ix);
 const mesh=new THREE.Mesh(gg,mat);mesh.frustumCulled=false;mesh.renderOrder=800;mesh.name='mer';mesh.matrixAutoUpdate=false;scene.add(mesh);const v=new THREE.Vector3();
 // vue du dessus : hauteurs (distance au rivage + relief à refléter) et couleurs éclairées
 function cuire(cacher){mesh.visible=false;const vis=cacher.map(o=>o.visible);cacher.forEach(o=>o.visible=false);const cam=new THREE.OrthographicCamera(-Z.w/2,Z.w/2,Z.h/2,-Z.h/2,1,400);cam.position.set(Z.x0+Z.w/2,300,Z.z0+Z.h/2);cam.up.set(0,0,-1);cam.lookAt(cam.position.x,0,cam.position.z);cam.updateMatrixWorld();
  const hm=new THREE.ShaderMaterial({side:THREE.DoubleSide,vertexShader:`varying float vH;void main(){vec4 q=vec4(position,1.);
#ifdef USE_INSTANCING
q=instanceMatrix*q;
#endif
q=modelMatrix*q;vH=q.y;gl_Position=projectionMatrix*viewMatrix*q;}`,fragmentShader:`varying float vH;void main(){float h=clamp((vH+4.)/80.,0.,.9999)*255.;gl_FragColor=vec4(floor(h)/255.,fract(h),1.,1.);}`});
  const rt=new THREE.WebGLRenderTarget(N,N,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}),env=scene.environment,cc=renderer.getClearColor(new THREE.Color()),ca=renderer.getClearAlpha();renderer.setClearColor(0,0);
  scene.overrideMaterial=hm;renderer.setRenderTarget(rt);renderer.clear();renderer.render(scene,cam);scene.overrideMaterial=null;const px=new Uint8Array(N*N*4);renderer.readRenderTargetPixels(rt,0,0,N,N,px);rt.dispose();hm.dispose();
  const col=new THREE.WebGLRenderTarget(512,512,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});renderer.setRenderTarget(col);renderer.clear();renderer.render(scene,cam);un.uTopC.value=col.texture;renderer.setClearColor(cc,ca);
  const F=new Float32Array(N*N),HH=new Float32Array(N*N),D=new Uint8Array(N*N*4);
  for(let j=0;j<N;j++){const z=Z.z0+(j+.5)/N*Z.h,jj=N-1-j;for(let i=0;i<N;i++){const x=Z.x0+(i+.5)/N*Z.w,q=(jj*N+i)*4,k=j*N+i;let h=px[q+2]?(px[q]+px[q+1]/255)/255*80-4:-9;const gi=Math.round((x-GRID.x0)/4),gj=Math.round((z-GRID.z0)/4);if(gi>=0&&gj>=0&&gi<GRID.nx&&gj<GRID.nz)h=Math.max(h,terrainGrid[gj*GRID.nx+gi]);HH[k]=h;F[k]=h>.12?0:1e9}}
  edt(F,N,Z.w/N,Z.h/N);
  for(let j=0;j<N;j++){const z=Z.z0+(j+.5)/N*Z.h;for(let i=0;i<N;i++){const x=Z.x0+(i+.5)/N*Z.w,k=j*N+i,q=k*4;const d=Math.min(80,Math.max(0,Math.sqrt(F[k])-.6));D[q]=Math.sqrt(d/80)*255;let c=0;{c=Math.max(inR(basin,x,z,26),inR(channel,x,z,30));const u=(x-inlet.x)/inlet.rx,v=(z-inlet.z)/inlet.rz;c=Math.max(c,.55*(1-smooth(.8,1.5,Math.hypot(u,v))))}D[q+1]=c*255;D[q+2]=clamp(HH[k]/72,0,1)*255;D[q+3]=255}}
  const t=new THREE.DataTexture(D,N,N,THREE.RGBAFormat);t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;un.uCote.value=t;mesh.visible=true;cacher.forEach((o,i)=>o.visible=vis[i])}
 return{mesh,un,cuire,maj(cam,T,S,dens,fig){un.uT.value=T;un.uSol.value.copy(S.sol);un.uAmb.value.copy(S.amb);un.uBru.value.copy(S.bru);un.uBruS.value.copy(S.bruS);un.uDens.value=dens;un.uOmb.value=fig.s.map.depthTexture;un.uOmbM.value.copy(fig.s.matrix);cam.getWorldDirection(v);v.y=0;v.normalize();un.uO.value.set(Math.round((cam.position.x+v.x*95)/pas)*pas,Math.round((cam.position.z+v.z*95)/pas)*pas)}}}
