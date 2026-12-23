// Cinematic negative fill: people near the lens are silhouettes. Every light is weighted by where it stands: behind the person (seen from the camera) it models him with a broad soft wrap,
// on the camera side it is almost switched off. cK: strength 0..1, cFloor: what is left of the front light, cAmb: what is left of the sky, cThin: light that crosses the cloth.
export const NEG_PARS = /* glsl */`
float cK=0., cFloor=.12, cAmb=.2, cThin=0.;
void RE_Direct_Crowd( const in IncidentLight L0, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 Nc, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ){
  IncidentLight L=L0; float lv=dot(L.direction,V), bk=1.-smoothstep(-.60,.06,lv), nl=dot(N,L.direction); L.color*=mix(1.,mix(cFloor,.85,bk),cK);
  RE_Direct_Physical(L,P,N,V,Nc,material,reflectedLight);
  float wrap=max((nl+.35)/1.35,0.); wrap=max(wrap*wrap-max(nl,0.),0.); reflectedLight.directDiffuse+=L.color*material.diffuseColor*RECIPROCAL_PI*(wrap*.45*bk*cK + max(-nl,0.)*cThin); }
#undef RE_Direct
#define RE_Direct RE_Direct_Crowd
`;
export const NEG_SET = (floor, amb, thin) => `cK=uNeg*(1.-smoothstep(16.,40.,length(vViewPosition))); cFloor=${floor}; cAmb=${amb}; cThin=${thin};\n`;
// what faces the lens falls into the dark, the sides that turn away keep the light (cFloor also says how much a surface seen frontally may keep)
export const NEG_END = `{ float fv=saturate(dot(normal,normalize(vViewPosition))); reflectedLight.directDiffuse*=mix(1.,mix(1.,min(1.,.16+cFloor*1.1),smoothstep(.12,.85,fv)),cK); }
reflectedLight.indirectDiffuse*=mix(1.,cAmb*mix(1.35,.8,saturate(dot(normal,normalize(vViewPosition)))),cK);\n`;
