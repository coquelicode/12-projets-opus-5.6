// Réécriture des morceaux de shader communs à TOUTES les matières (agent RENDU) :
// soleil à deux cartes d'ombre (proche dynamique + monde entier figé), ambiance, reflets, tunnel, brume, matières de mat.js.
import * as THREE from 'three';import {macroTex} from '../lib/tex.js';
const K=THREE.ShaderChunk;const partage=o=>{o.clone=function(){return this};return o};
const V4=(x=0,y=0,z=0,w=0)=>partage(new THREE.Vector4(x,y,z,w)),V3=(x=0,y=0,z=0)=>partage(new THREE.Vector3(x,y,z));
// uniformes partagés par référence entre toutes les matières
export const U={uEnv:{value:V4(0,.00042,0,0)},   // temps, densité de brume, lampes du tunnel, éclat du feuillage
 uSunW:{value:V3(0,1,0)},uFogSun:{value:V3(1,1,1)},uMacro:{value:partage(macroTex())},uCave:{value:partage(new THREE.DataTexture(new Uint8Array(4),1,1))}};
export const CAVE={x0:30,z0:130,w:240,h:240};
for(const n of['basic','lambert','phong','standard','physical','toon','points','sprite'])if(THREE.ShaderLib[n])Object.assign(THREE.ShaderLib[n].uniforms,U);

K.fog_pars_vertex=`#ifdef USE_FOG
varying vec3 vFogV;
#endif
uniform vec4 uEnv;`;
K.fog_vertex=`#ifdef USE_FOG
vFogV=mvPosition.xyz;
#endif`;
K.fog_pars_fragment=`uniform vec4 uEnv;uniform vec3 uSunW;uniform vec3 uFogSun;uniform sampler2D uMacro;uniform sampler2D uCave;
#ifdef USE_FOG
uniform vec3 fogColor;uniform float fogDensity;varying vec3 vFogV;
#endif
#ifdef MATP
vec2 gUv;vec3 gWP;vec3 gWN;vec4 gNR;
#ifdef MAT_TRI
vec4 gNR2;float gTop;bool gSx;
#endif
#define vMapUv gUv
#define vNormalMapUv gUv
#endif`;
K.fog_fragment=`#ifdef USE_FOG
{float fd=length(vFogV);vec3 fv=(vFogV*mat3(viewMatrix))/fd;float ff=1.-exp(-fd*uEnv.y*(1.+.7*smoothstep(500.,2500.,fd)));float fs=max(dot(fv,uSunW),0.);fs*=fs;
gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fogColor,uFogSun,fs*fs),ff);}
#endif`;
K.begin_vertex=`vec3 transformed=vec3(position);
#ifdef MAT_SWAY
{float sw=uEnv.x*1.9+position.x*.7+position.z*.53;transformed.xz+=vec2(sin(sw)+.5*sin(sw*2.3+position.y),cos(sw*.83)+.5*sin(sw*1.9))*MAT_SWAY;}
#endif
#ifdef USE_ALPHAHASH
vPosition=vec3(position);
#endif`;
K.map_fragment=`#ifdef MATP
gWP=((vec4(-vViewPosition,1.)-viewMatrix[3])*viewMatrix).xyz;gWN=normalize(vNormal*mat3(viewMatrix));
#ifdef DOUBLE_SIDED
gWN*=gl_FrontFacing?1.:-1.;
#endif
{bool sol=abs(gWN.y)>.65;
#if defined(MAT_TUILE)
{vec2 dh=gWN.xz;float lh=length(dh);dh=lh>.08?dh/lh:vec2(0.,1.);gUv=vec2(dot(gWP.xz,vec2(dh.y,-dh.x)),abs(gWN.y)>.3?-dot(gWP.xz,dh)/gWN.y:gWP.y)/MATT;}
gNR=texture2D(normalMap,gUv);vec4 tx=texture2D(map,gUv);
#elif defined(MAT_TRI)
gSx=abs(gWN.x)>abs(gWN.z);gTop=smoothstep(.45,.75,abs(gWN.y));vec2 ut=gWP.xz/MATT,us=vec2(gSx?gWP.z:gWP.x,gWP.y)/MATT;gUv=ut;gNR=texture2D(normalMap,us);gNR2=texture2D(normalMap,ut);vec4 tx=mix(texture2D(map,us),texture2D(map,ut),gTop);gNR.b=mix(gNR.b,gNR2.b,gTop);
#else
gUv=(vMapUvBrut);gNR=texture2D(normalMap,gUv);vec4 tx=texture2D(map,gUv);
#endif
diffuseColor*=tx;
vec2 mu=sol?gWP.xz:vec2(gWP.x*.83+gWP.z*.71,gWP.y);vec4 m1=texture2D(uMacro,mu/47.),m2=texture2D(uMacro,mu/9.7);
float mv=(m1.r-.5)*.42+(m2.g-.5)*.30;
#ifdef MAT_PLATRE
if(!sol){vec4 m3=texture2D(uMacro,vec2(mu.x*.21,mu.y*.017+.3));mv-=smoothstep(.56,.8,m3.g)*.17;mv-=smoothstep(.6,.75,m2.b)*.07;}
#endif
diffuseColor.rgb*=(1.+mv*MAT_VAR)*mix(vec3(1.035,1.,.95),vec3(.965,1.,1.04),m1.b*MAT_VAR+(1.-MAT_VAR)*.5);
#ifdef MAT_SOL
gNR.b*=mix(1.,.72,smoothstep(.5,.75,m1.g));
#endif
}
#elif defined(USE_MAP)
vec4 sampledDiffuseColor=texture2D(map,vMapUv);diffuseColor*=sampledDiffuseColor;
#endif`;
// vMapUv est redéfini plus bas dans le texte : on garde un accès à la variable d'origine
K.uv_pars_fragment=K.uv_pars_fragment.replace(/$/,'\n#ifdef MATP\n#define vMapUvBrut vMapUv0\n#endif\n').replace('varying vec2 vMapUv;','varying vec2 vMapUv;\n#ifdef MATP\n#define vMapUv0 (vMapUvV())\nvec2 vMapUvV(){return vMapUv;}\n#endif');
K.roughnessmap_fragment=`float roughnessFactor=roughness;
#if defined(MATP)
roughnessFactor*=gNR.b;
#elif defined(USE_ROUGHNESSMAP)
roughnessFactor*=texture2D(roughnessMap,vRoughnessMapUv).g;
#endif`;
K.normal_fragment_maps=K.normal_fragment_maps.replace('#elif defined( USE_NORMALMAP_TANGENTSPACE )',`#elif defined(MAT_TRI)
{vec3 w=gWN;vec2 a=(gNR.rg*2.-1.)*normalScale,b=(gNR2.rg*2.-1.)*normalScale;vec3 ns=w+vec3(gSx?0.:a.x,a.y,gSx?a.x:0.),nt=w+vec3(b.x,0.,b.y);normal=normalize((viewMatrix*vec4(normalize(mix(ns,nt,gTop)),0.)).xyz);}
#elif defined(MATP)
{vec3 mapN;mapN.xy=gNR.rg*2.-1.;mapN.z=sqrt(max(0.,1.-dot(mapN.xy,mapN.xy)));mapN.xy*=normalScale;normal=normalize(tbn*mapN);}
#elif defined( USE_NORMALMAP_TANGENTSPACE )`);
// --- ombres du soleil : carte 0 = proche, mobile ; carte 1 = monde entier, figée
K.shadowmap_pars_fragment+=`
#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>1&&defined(SHADOWMAP_TYPE_PCF)
float pcf4(sampler2DShadow m,vec2 sz,vec3 c){vec2 p=c.xy*sz+.5,b=floor(p),f=p-b;vec2 w0=1.5-f,w1=.5+f;w0=(3.-2.*f);w1=(1.+2.*f);vec2 u0=(2.-f)/w0-1.,u1=f/w1+1.;b=(b-.5);
return(w0.x*w0.y*texture(m,vec3((b+vec2(u0.x,u0.y))/sz,c.z))+w1.x*w0.y*texture(m,vec3((b+vec2(u1.x,u0.y))/sz,c.z))+w0.x*w1.y*texture(m,vec3((b+vec2(u0.x,u1.y))/sz,c.z))+w1.x*w1.y*texture(m,vec3((b+vec2(u1.x,u1.y))/sz,c.z)))/16.;}
float ombreSoleil(){vec3 a=vDirectionalShadowCoord[0].xyz;vec2 e=abs(a.xy-.5);float m=max(e.x,e.y),k=smoothstep(.44,.49,m);float n=1.,l=1.;
if(k<1.&&a.z<1.)n=pcf4(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,vec3(a.xy,a.z+directionalLightShadows[0].shadowBias));
if(k>0.){vec3 b=vDirectionalShadowCoord[1].xyz;vec2 g=abs(b.xy-.5);if(max(g.x,g.y)<.499&&b.z<1.)l=pcf4(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,vec3(b.xy,b.z+directionalLightShadows[1].shadowBias));}
return mix(n,l,k);}
#define OMBRE_SOLEIL
#endif`;
const deb=K.lights_fragment_begin.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'),fin=K.lights_fragment_begin.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
K.lights_fragment_begin=K.lights_fragment_begin.slice(0,deb)+`
float gCave=0.,gLamp=0.;
{vec3 wq=((vec4(-vViewPosition,1.)-viewMatrix[3])*viewMatrix).xyz;vec2 cq=(wq.xz-vec2(${CAVE.x0}.,${CAVE.z0}.))/vec2(${CAVE.w}.,${CAVE.h}.);if(wq.y<25.5&&cq.x>0.&&cq.y>0.&&cq.x<1.&&cq.y<1.){vec4 cv=textureLod(uCave,cq,0.);gCave=cv.r;gLamp=cv.g*uEnv.z;}}
#if(NUM_DIR_LIGHTS>0)&&defined(RE_Direct)
{DirectionalLight directionalLight=directionalLights[0];getDirectionalLightInfo(directionalLight,directLight);directLight.color*=1.-gCave;vec3 cBrut=directLight.color;
#ifdef OMBRE_SOLEIL
if(receiveShadow)directLight.color*=ombreSoleil();
#endif
RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
#ifdef MAT_TRANS
reflectedLight.directDiffuse+=cBrut*MAT_TRANS*saturate(.15-dot(geometryNormal,directLight.direction))*diffuseColor.rgb*diffuseColor.rgb*RECIPROCAL_PI;
#endif
}
#endif
`+K.lights_fragment_begin.slice(fin).replace('#if NUM_LIGHT_PROBE_GRIDS > 0',`irradiance=mix(irradiance,vec3(.07,.08,.11)+vec3(3.1,2.05,1.05)*gLamp,gCave);
	#ifdef USE_CLEARCOAT
	irradiance*=1.28;
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0`).replace('vec3 radiance = getIndirectLightRadiance( reflect( - geometryViewDir, radianceNormal ), radianceNormal, material.roughness );',`
#ifdef USE_ENVMAP
vec3 radiance=vec3(0.);
#else
vec3 radiance=irradiance*RECIPROCAL_PI;
#endif`);
K.lights_fragment_begin=K.lights_fragment_begin.replace(/#ifdef USE_CLEARCOAT\s+clearcoatRadiance \+= getIndirectLightRadiance[^;]*;\s+#endif/,'#if defined(USE_CLEARCOAT)&&!defined(USE_ENVMAP)\nclearcoatRadiance+=irradiance*RECIPROCAL_PI;\n#endif');
if(deb<0||fin<0)console.error('three a changé : lumières');
// ambiance diffuse = lumière hémisphérique ; l'environnement ne sert qu'aux reflets, et seulement aux surfaces assez lisses
K.lights_fragment_maps=`#if defined(RE_IndirectDiffuse)&&defined(USE_LIGHTMAP)
irradiance+=texture2D(lightMap,vLightMapUv).rgb*lightMapIntensity;
#endif
#if defined(USE_ENVMAP)&&defined(RE_IndirectSpecular)
{float rk=smoothstep(.7,.8,material.roughness);vec3 mat0=irradiance*RECIPROCAL_PI;if(rk<1.)radiance=mix(getIBLRadiance(geometryViewDir,geometryNormal,material.roughness)*mix(1.,.12,gCave)+gCave*gLamp*vec3(.5,.3,.12),mat0,rk);else radiance=mat0;}
#ifdef USE_CLEARCOAT
clearcoatRadiance+=getIBLRadiance(geometryViewDir,geometryClearcoatNormal,material.clearcoatRoughness)*mix(2.1,.3,gCave)+gCave*gLamp*vec3(.9,.5,.2);
#endif
#endif`;
