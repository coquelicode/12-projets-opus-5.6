// Shared GLSL noise (prefix n_ to avoid clashes). Prepend to shaders (once).
export const NOISE_GLSL = /* glsl */`
#ifndef N_NOISE
#define N_NOISE
float n_hash11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float n_hash12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 n_hash22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float n_hash13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 n_hash33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float n_v2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(n_hash12(i),n_hash12(i+vec2(1,0)),f.x),mix(n_hash12(i+vec2(0,1)),n_hash12(i+vec2(1,1)),f.x),f.y);}
float n_v3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(n_hash13(i),n_hash13(i+vec3(1,0,0)),f.x),mix(n_hash13(i+vec3(0,1,0)),n_hash13(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(n_hash13(i+vec3(0,0,1)),n_hash13(i+vec3(1,0,1)),f.x),mix(n_hash13(i+vec3(0,1,1)),n_hash13(i+vec3(1,1,1)),f.x),f.y),f.z);}
float n_fbm2(vec2 p,int o){float a=.5,s=0.;for(int i=0;i<o;i++){s+=a*n_v2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.1;a*=.5;}return s;}
float n_fbm3(vec3 p,int o){float a=.5,s=0.;for(int i=0;i<o;i++){s+=a*n_v3(p);p=p*2.03+vec3(7.1,3.3,5.7);a*=.5;}return s;}
// x = F1, y = F2, z = cell id hash
vec3 n_voro(vec2 p){vec2 i=floor(p),f=fract(p);float a=8.,b=8.,h=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 o=n_hash22(i+g);float d=length(g+o-f);if(d<a){b=a;a=d;h=n_hash12(i+g+3.7);}else if(d<b)b=d;}return vec3(a,b,h);}
#endif
`;
// Deterministic JS rng. ALWAYS use this, never Math.random().
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smoother = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
