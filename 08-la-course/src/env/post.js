// POST-TRAITEMENT (agent RENDU) : HDR R11G11B10 + MSAA, halo en basse résolution, une passe finale.
import * as THREE from 'three';
const vs=`varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
const tri=new THREE.BufferGeometry();tri.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
export function makePost(renderer){
 const cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),sc=new THREE.Scene(),quad=new THREE.Mesh(tri,null);quad.frustumCulled=false;sc.add(quad);sc.matrixWorldAutoUpdate=false;
 const mk=(fs,u,o={})=>new THREE.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:'precision highp float;varying vec2 vUv;'+fs,depthTest:false,depthWrite:false,toneMapped:false,...o});
 const hdr=(w,h,samples=0,depth=false)=>{const t=new THREE.WebGLRenderTarget(w,h,{type:THREE.UnsignedInt101111Type,format:THREE.RGBFormat,samples,depthBuffer:depth,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,resolveDepthBuffer:false});t.texture.generateMipmaps=false;return t};
 const seuil=mk(`uniform sampler2D t;uniform vec2 px;uniform float ex;vec3 s(vec2 o){vec3 c=min(texture2D(t,vUv+o*px).rgb*ex,vec3(24.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(.85,2.2,l);return c/(1.+l*.12);}void main(){gl_FragColor=vec4((s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.25,1.);}`,{t:{value:null},px:{value:new THREE.Vector2()},ex:{value:1}});
 const bas=mk(`uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture2D(t,vUv).rgb*4.;c+=texture2D(t,vUv+px*vec2(-1.,-1.)).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb+texture2D(t,vUv+px).rgb;gl_FragColor=vec4(c/8.,1.);}`,{t:{value:null},px:{value:new THREE.Vector2()}});
 const haut=mk(`uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 c=texture2D(t,vUv+px*vec2(-1.,0.)).rgb+texture2D(t,vUv+px*vec2(1.,0.)).rgb+texture2D(t,vUv+px*vec2(0.,-1.)).rgb+texture2D(t,vUv+px*vec2(0.,1.)).rgb;c=c*2.+texture2D(t,vUv+px*vec2(-.7,-.7)).rgb+texture2D(t,vUv+px*vec2(.7,-.7)).rgb+texture2D(t,vUv+px*vec2(-.7,.7)).rgb+texture2D(t,vUv+px*.7).rgb;gl_FragColor=vec4(c/12.*k,1.);}`,{t:{value:null},px:{value:new THREE.Vector2()},k:{value:1}},{blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendEquation:THREE.AddEquation,transparent:true});
 const fu={t:{value:null},b:{value:null},px:{value:new THREE.Vector2()},ex:{value:1},vit:{value:0},foc:{value:new THREE.Vector2(.5,.5)},auto_:{value:new THREE.Vector4(.5,.3,.2,.2)},asp:{value:1.78},chaud:{value:new THREE.Vector3(1.04,1,.94)},ombre:{value:new THREE.Vector3(.93,.98,1.09)},eblouit:{value:0},sol:{value:new THREE.Vector4(0,0,0,0)},solC:{value:new THREE.Color(1,.7,.3)},gr:{value:0}};
 const FIN=`uniform sampler2D t,b;uniform vec2 px,foc;uniform vec4 auto_,sol;uniform vec3 chaud,ombre,solC;uniform float ex,vit,asp,eblouit,gr;
 float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
 // courbe filmique par canal, adoucie par une version qui garde la teinte : contraste sans délavage
 vec3 courbe(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
 vec3 ton(vec3 c){c*=.72;vec3 a=courbe(c);float m=max(c.r,max(c.g,c.b))+1e-5;vec3 h=c/m*courbe(vec3(m)).x;h=mix(h,vec3(courbe(vec3(m)).x),smoothstep(1.6,9.,m));return mix(a,h,.38);}
 vec3 grade(vec3 c){float l=lum(c);vec3 k=mix(ombre,chaud,smoothstep(.04,.75,l));c*=k;c=mix(vec3(l),c,1.2);return c;}
 vec3 srgb(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));}
 void main(){vec2 d=vUv-foc;float r=length(d*vec2(asp,1.));vec3 c=texture2D(t,vUv).rgb;
  vec2 q=(vUv-auto_.xy)/auto_.zw;float am=smoothstep(.75,1.35,dot(q,q));float fl=vit*smoothstep(.42,1.15,r)*am;
  if(fl>.0008){vec3 s=c;s+=texture2D(t,vUv-d*fl*.25).rgb+texture2D(t,vUv-d*fl*.5).rgb+texture2D(t,vUv-d*fl*.75).rgb+texture2D(t,vUv-d*fl).rgb+texture2D(t,vUv+d*fl*.25).rgb;c=s/6.;}
  else{vec3 n=texture2D(t,vUv+vec2(px.x,0.)).rgb+texture2D(t,vUv-vec2(px.x,0.)).rgb+texture2D(t,vUv+vec2(0.,px.y)).rgb+texture2D(t,vUv-vec2(0.,px.y)).rgb;vec3 e=c-n*.25;float g=1./(1.+4.*lum(abs(e))+lum(c));c=max(c+e*.42*g,0.);}
  c*=ex;c+=texture2D(b,vUv).rgb*.115;
  if(sol.z>0.){vec2 z=(vUv-sol.xy)*vec2(asp,1.);float f=length(z);c+=solC*sol.z*(.30*exp(-f*3.2)+.5*exp(-f*11.));}
  c=mix(c,vec3(1.5,1.15,.72)+c*2.2,eblouit);
  c=ton(c);c=grade(c);float v=dot(vUv-.5,vUv-.5);c*=1.-.42*v*(.4+1.4*v);
  c=srgb(clamp(c,0.,1.));c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy+gr,vec2(.06711056,.00583715))))-.5)/255.;gl_FragColor=vec4(c,1.);}`;
 const fin=mk(FIN,fu);let main=null,B=[],W=0,H=0,S=4;const pass=(m,rt)=>{quad.material=m;renderer.setRenderTarget(rt);renderer.render(sc,cam)};
 return{fu,get cible(){return main},fin,
  taille(w,h,s=S){w=Math.max(2,Math.floor(w));h=Math.max(2,Math.floor(h));if(w===W&&h===H&&s===S&&main)return;W=w;H=h;S=s;main?.dispose();B.forEach(x=>x.dispose());main=hdr(w,h,s,true);B=[];let a=w>>2,b=h>>2;for(let i=0;i<4;i++){B.push(hdr(Math.max(2,a),Math.max(2,b)));a>>=1;b>>=1}},
  halo(src=main){const ac=renderer.autoClear;renderer.autoClear=false;seuil.uniforms.t.value=src.texture;seuil.uniforms.px.value.set(1/src.width,1/src.height);seuil.uniforms.ex.value=fu.ex.value;pass(seuil,B[0]);
   for(let i=1;i<4;i++){bas.uniforms.t.value=B[i-1].texture;bas.uniforms.px.value.set(1/B[i-1].width,1/B[i-1].height);pass(bas,B[i])}
   for(let i=2;i>=0;i--){haut.uniforms.t.value=B[i+1].texture;haut.uniforms.px.value.set(1/B[i+1].width,1/B[i+1].height);haut.uniforms.k.value=i?1.1:1;pass(haut,B[i])}renderer.autoClear=ac},
  finir(src=main,dst=null){const ac=renderer.autoClear;renderer.autoClear=false;fu.t.value=src.texture;fu.b.value=B[0].texture;fu.px.value.set(1/src.width,1/src.height);pass(fin,dst);renderer.autoClear=ac},hdr,pass,mk}}
