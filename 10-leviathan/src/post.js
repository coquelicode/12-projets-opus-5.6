import * as THREE from 'three';
import { fsPass, rt } from './common.js';
export class Post {
  constructor(W, H) {
    this.L = []; let w = W, h = H; for (let i = 0; i < 7; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.L.push([rt(w, h), rt(w, h)]); }
    this.dn = fsPass(`uniform sampler2D a;uniform vec2 px;uniform float first;void main(){vec3 c=vec3(0.);float W=0.;for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){vec2 o=(vec2(x,y)-.5);float w=exp(-dot(o,o)*.42);vec3 s=texture(a,vUv+o*px).rgb;if(first>.5){float l=max(s.r,max(s.g,s.b));w/=1.+l*.35;}c+=s*w;W+=w;}O=vec4(c/W,1.);}`, { a: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = fsPass(`uniform sampler2D a,b;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=texture(b,vUv+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.);O=vec4(texture(a,vUv).rgb+c/16.*k,1.);}`, { a: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } });
    this.fin = fsPass(`uniform sampler2D a,b,s;uniform vec2 res;uniform float ex,seed,fade,drops,tm,warm;
      float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      vec2 drop(vec2 uv,float sc,float sd,out float m){vec2 p=uv*vec2(res.x/res.y,1.)*sc;p.y+=tm*.10*sc*(.2+h1(vec2(floor(p.x),sd)));vec2 i=floor(p),f=fract(p)-.5;float r=h1(i+sd);vec2 o=(vec2(h1(i+sd+7.),h1(i+sd+13.))-.5)*.55;vec2 d=(f-o)*vec2(1.,.82);float R=.06+.20*r*r;m=0.;if(r<1.-drops)return vec2(0.);float l=length(d);m=smoothstep(R,R*.82,l);return d/R*m;}
      vec3 aces(vec3 c){c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
      void main(){vec2 uv=vUv;float sh=0.;if(drops>.001){float m1,m2,m3;vec2 o=drop(uv,7.,3.,m1)*.016+drop(uv,15.,9.,m2)*.010+drop(uv,31.,5.,m3)*.006;uv-=o;sh=max(m1,max(m2,m3));}
        vec2 c=uv-.5;float r2=dot(c,c);vec2 ca=c*r2*.0045;vec3 col=vec3(texture(a,uv-ca).r,texture(a,uv).g,texture(a,uv+ca).b);col=mix(col,texture(b,uv).rgb,.0);vec3 bl=texture(b,uv).rgb;col=col*.90+bl*.070;
        vec3 an=vec3(0.);for(int i=-12;i<=12;i++){float x=float(i)/12.;an+=max(texture(s,uv+vec2(x*.30,0.)).rgb-1.2,0.)*exp(-abs(x)*4.);}col+=an*.010*vec3(.9,.9,1.05);
        col*=ex*(1.-r2*.85)*(1.+sh*.03);col=aces(col);
        float l=dot(col,vec3(.2126,.7152,.0722));col=mix(vec3(l),col,1.10);col=mix(col*vec3(.90,1.01,1.07),col*vec3(1.05,1.0,.93),smoothstep(.12,.75,l));col=pow(col,vec3(1./2.2));col=mix(col,col*col*(3.-2.*col),.30);
        float g=h1(gl_FragCoord.xy+seed*17.31)+h1(gl_FragCoord.xy*1.3+seed*7.7)-1.;col+=g*.018*(1.-.6*l);O=vec4(clamp(col*fade,0.,1.),1.);}`, { a: { value: null }, b: { value: null }, s: { value: null }, res: { value: new THREE.Vector2(W, H) }, ex: { value: 1 }, seed: { value: 0 }, fade: { value: 1 }, drops: { value: 0 }, tm: { value: 0 }, warm: { value: 0 } });
  }
  draw(r, src, o) {
    let a = src; this.L.forEach(([d], i) => { this.dn.u.a.value = a.texture; this.dn.u.px.value.set(1 / a.width, 1 / a.height); this.dn.u.first.value = i ? 0 : 1; this.dn.draw(r, d); a = d; });
    let b = this.L[6][0]; for (let i = 5; i >= 0; i--) { const u = this.up.u; u.a.value = this.L[i][0].texture; u.b.value = b.texture; u.px.value.set(1 / b.width, 1 / b.height); u.k.value = .92; this.up.draw(r, this.L[i][1]); b = this.L[i][1]; }
    const f = this.fin.u; f.a.value = src.texture; f.b.value = b.texture; f.s.value = this.L[4][0].texture; for (const k in o) f[k].value = o[k]; this.fin.draw(r, null);
  }
}
