// TEXTURES PROCÉDURALES CARRELABLES (agent RENDU). Tout est calculé ici, avec graine : aucune image.
// Chaque matière = 2 textures 512² : `map` (teinte proche du blanc + alpha) et `nr` (normale xy, rugosité, hauteur).
import * as THREE from 'three';
const N=512,MK=N-1;
const lat=(seed)=>{let a=seed|0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}};
// bruit fractal carrelable, normalisé 0..1
export function field(seed,fx,fy,oct,gain=.5,n=N){const out=new Float32Array(n*n),r=lat(seed);let amp=1;
 for(let o=0;o<oct&&fx<=n&&fy<=n;o++,fx*=2,fy*=2,amp*=gain){const L=new Float32Array(fx*fy);for(let i=0;i<L.length;i++)L[i]=r()-.5;
  const X0=new Int32Array(n),X1=new Int32Array(n),XT=new Float32Array(n);for(let i=0;i<n;i++){const x=i*fx/n,k=Math.floor(x),t=x-k;X0[i]=k;X1[i]=(k+1)%fx;XT[i]=t*t*(3-2*t)}
  for(let j=0;j<n;j++){const y=j*fy/n,k=Math.floor(y);let t=y-k;t=t*t*(3-2*t);const a=k*fx,b=((k+1)%fy)*fx,w=j*n;for(let i=0;i<n;i++){const p=X0[i],q=X1[i],s=XT[i];const u=L[a+p]+(L[a+q]-L[a+p])*s,v=L[b+p]+(L[b+q]-L[b+p])*s;out[w+i]+=(u+(v-u)*t)*amp}}}
 let m=1e9,M=-1e9;for(let i=0;i<out.length;i++){const v=out[i];if(v<m)m=v;if(v>M)M=v}const k=1/(M-m);for(let i=0;i<out.length;i++)out[i]=(out[i]-m)*k;return out}
let A,B,C,W;function base(){if(A)return;A=field(11,4,4,6,.55);B=field(23,8,8,6,.6);C=field(37,64,64,3,.7);W=field(51,256,256,2,.8)}
const at=(F,i,j)=>F[((j&MK)<<9)|(i&MK)];
const cl=x=>x<0?0:x>1?1:x,ss=(a,b,x)=>{x=(x-a)/(b-a);x=x<0?0:x>1?1:x;return x*x*(3-2*x)};
const h2=(x,y)=>{let h=Math.imul(x,374761393)^Math.imul(y,668265263);h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296};
// cellules (Worley) carrelables : renvoie d1, d2, id
const Wo={d:0,e:0,id:0};function worley(x,y,n,seed,jit=.9){const xi=Math.floor(x),yi=Math.floor(y);let d=9,e=9,id=0;for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){const cx=((xi+a)%n+n)%n,cy=((yi+b)%n+n)%n,q=h2(cx+seed,cy*7+seed),p=h2(cx*3+seed,cy+seed*5);const dx=xi+a+.5+(q-.5)*jit-x,dy=yi+b+.5+(p-.5)*jit-y,f=dx*dx+dy*dy;if(f<d){e=d;d=f;id=q}else if(f<e)e=f}Wo.d=Math.sqrt(d);Wo.e=Math.sqrt(e);Wo.id=id;return Wo}
// appareillage : rangées (hauteurs en m, somme = T) et blocs de largeur aléatoire
function courses(T,rows,wmin,wmax,seed){const r=lat(seed),R=[];let y=0;for(const h of rows){const cuts=[];let x=0;while(x<T-wmin*1.2){cuts.push(x);x+=wmin+(wmax-wmin)*r()}const k=T/x*1;const off=r()*T;R.push({y0:y,y1:y+h,c:cuts.map(c=>c*k),off,id:cuts.map(()=>r())});y+=h}
 return(u,v,o)=>{let row=R[0];for(const q of R)if(v>=q.y0&&v<q.y1){row=q;break}let x=(u+row.off)%T,i=row.c.length-1;while(i>0&&x<row.c[i])i--;const x0=row.c[i],x1=i+1<row.c.length?row.c[i+1]:T;o.d=Math.min(x-x0,x1-x,v-row.y0,row.y1-v);o.id=row.id[i];o.y=(v-row.y0)/(row.y1-row.y0);o.x=(x-x0)/(x1-x0)}}
const Q={};
// o : h hauteur (0..1) · r,g,b teinte · k rugosité · a alpha
const DEF={
 platre:{T:4,depth:.022,f(u,v,i,j,o){const a=at(A,i,j),b=at(B,i+91,j+40),c=at(C,i,j),w=at(W,i,j);const pat=ss(.56,.64,at(A,i*2+130,j*2+71))*ss(.45,.6,b);
  o.h=.45+.28*c+.2*b+.12*w-.16*pat;const s=.93+.09*(a-.5)+.07*(b-.5)+.05*(c-.5)-.1*pat;o.r=s;o.g=s-.012*pat-.01*(1-a);o.b=s-.03*(1-a)-.02*pat;o.k=.97-.08*pat}},
 pierre:{T:3,depth:.05,init(){this.c=courses(3,[.34,.42,.3,.38,.46,.32,.4,.38],.42,.95,5)},f(u,v,i,j,o){const b=at(B,i,j),wob=(b-.5)*.02;this.c(u,v,Q);const d=Q.d+wob,e=ss(.004,.032,d),c=at(C,i,j),a=at(A,i*2,j*2+50),id=Q.id;
  o.h=e*(.62+.2*id+.14*b+.16*c)-.22*ss(.62,.8,at(B,i*3+5,j*3))*e;const s=(.8+.17*id+.12*(a-.5)+.1*(c-.5))*(.72+.28*e);o.r=s;o.g=s*(.985-.02*(1-id));o.b=s*(.95-.05*(1-id)-.03*a);o.k=.93-.06*id*e}},
 pierreBlanche:{T:4,depth:.018,init(){this.c=courses(4,[.5,.5,.5,.5,.5,.5,.5,.5],.7,1.3,9)},f(u,v,i,j,o){this.c(u,v,Q);const b=at(B,i,j),c=at(C,i+9,j),a=at(A,i,j+99),e=ss(.002,.014,Q.d+(b-.5)*.004),por=ss(.7,.86,at(B,i*4+3,j*4));
  o.h=e*(.7+.1*Q.id+.14*c+.1*b)-.25*por*e;const s=(.9+.06*Q.id+.09*(a-.5)+.05*(c-.5)-.06*por)*(.84+.16*e);o.r=s;o.g=s*.995;o.b=s*(.975-.03*(1-a));o.k=.88-.1*a}},
 calcaire:{T:9,depth:.62,init(){this.s=field(71,2,32,5,.6);this.t=field(77,8,8,6,.55)},f(u,v,i,j,o){const w=at(A,i,j),s=at(this.s,i,j+((w-.5)*46|0)),t=at(this.t,i,j),r=1-Math.abs(at(B,i+31,j+7)*2-1),cr=ss(.93,.995,r),c=at(C,i,j);
  const led=ss(.42,.6,s);o.h=.3*led+.34*t+.2*s+.08*c-.24*cr;const g=.82+.14*led+.14*(t-.5)-.2*cr+.07*(c-.5);const rouil=ss(.6,.85,at(A,i*2+77,j*2+10))*.09;o.r=g;o.g=g*(.985-rouil*.5);o.b=g*(.955-rouil*1.6);o.k=.95-.05*led}},
 pave:{T:2,depth:.013,f(u,v,i,j,o){const ar=2*(u-Math.floor(u))-1,yy=v+.2*(1-ar*ar),row=Math.floor(yy*8),fy=yy*8-row,rw=((row%16)+16)%16,sh=h2(rw,3)*.8+(rw&1)*.5,x=u*7.5+sh,col=((Math.floor(x)%15)+15)%15,fx=x-Math.floor(x),id=h2(col*13+7,rw*5+1),id2=h2(col+77,rw+31);
  const b=at(B,i,j),a=at(A,i,j),dx=Math.abs(fx-.5)/.475,dy=Math.abs(fy-.5)/.475,d=Math.pow(Math.pow(dx,5)+Math.pow(dy,5),.2)+(b-.5)*.12;const e=1-ss(.84,1.02,d),dome=1-.3*Math.min(1,d*d),c=at(C,i,j);
  o.h=e*(.6*dome+.16*id+.1*c)+.05*b;const s=(.82+.12*id+.08*(c-.5)+.2*(a-.5))*(.77+.23*e);o.r=s*(1+.02*(id2-.5));o.g=s*(.985+.01*id2);o.b=s*(.955+.055*id2);o.k=.66+.22*(1-e*dome)+.16*(a-.5)}},
 dalle:{T:4,depth:.016,init(){this.c=courses(4,[.62,.8,.5,.7,.6,.78],.6,1.35,21)},f(u,v,i,j,o){this.c(u,v,Q);const b=at(B,i,j),c=at(C,i,j),a=at(A,i+40,j),e=ss(.003,.02,Q.d+(b-.5)*.008),us=ss(.05,.3,Q.d);
  o.h=e*(.6+.22*Q.id+.12*c+.1*b)-.12*ss(.6,.8,at(B,i*3,j*3+90));const s=(.8+.15*Q.id+.1*(a-.5)+.07*(c-.5)+.03*us)*(.62+.38*e);o.r=s;o.g=s*(.99-.015*Q.id);o.b=s*(.965-.04*a);o.k=.82-.22*us*e*a+.06*(c-.5)}},
 asphalte:{T:4,depth:.012,f(u,v,i,j,o){const c=at(C,i,j),w=at(W,i,j),a=at(A,i,j),b=at(B,i,j),r=1-Math.abs(at(A,i+200,j+60)*2-1),r2=1-Math.abs(at(B,i+61,j+160)*2-1);const cr=Math.max(ss(.984,.999,r)*ss(.6,.72,b)*.8,0);const gr=ss(.62,.8,w);
  o.h=.5+.3*c+.28*(w-.5)-.8*cr;const s=.8+.12*(a-.5)+.14*(b-.5)+.16*(c-.5)+.2*gr*(.5+.5*c)-.36*cr;o.r=s*1.005;o.g=s;o.b=s*(.985+.02*a);o.k=.9-.14*a+.1*(c-.5)}},
 tuile:{T:2,depth:.075,f(u,v,i,j,o){const n=9,x=u*n/2,col=Math.floor(x),fx=x-col,m=5,row0=v*m/2+h2(col,2)*.35,row=Math.floor(row0),fy=row0-row,rw=((row%m)+m)%m,id=h2(col*5+3,rw*11+2),id2=h2(col+31,rw+71);const cp=Math.sqrt(Math.max(0,1-Math.pow((fx-.5)/.36,2))),cv=ss(.36,.5,Math.abs(fx-.5));const c=at(C,i,j),b=at(B,i,j),lip=1-ss(.0,.09,fy);
  o.h=.72*cp+.12*(1-fy)*cp-.1*cv+.06*c-lip*.18;const s=(.66+.3*id+.12*(c-.5)+.14*(b-.5))*(.48+.52*Math.min(1,cp*1.5))*(1-.35*lip);const li=ss(.62,.85,at(A,i+60,j+300))*.16;o.r=s*(1+.04*(id2-.5));o.g=s*(.9+.16*id2+li*.5);o.b=s*(.84+.2*id2+li*.7);o.k=.9}},
 bois:{T:2,depth:.012,init(){this.g=field(91,64,4,4,.6);this.n=field(97,16,2,3,.5)},f(u,v,i,j,o){const n=13,x=u*n/2,col=Math.floor(x),fx=x-col,id=h2(col,9),of=(id*400)|0,g=at(this.g,i+of,j+of*2),n2=at(this.n,i+of,j+of),d=Math.min(fx,1-fx)*2/n,vv=(v+id*2)%2,cut=Math.min(vv,2-vv),e=ss(.002,.009,d)*ss(.001,.006,cut);const nail=1-ss(.004,.008,Math.hypot((Math.abs(fx-.5)-.28)*2/n,Math.abs(cut-.05)));
  const ring=.5+.5*Math.sin((n2*9+fx*1.5)*6.28);o.h=e*(.7+.15*id+.2*g+.06*ring)-.3*nail;const s=(.72+.2*id+.22*(g-.5)+.08*(ring-.5))*(.45+.55*e)*(1-.4*nail);o.r=s;o.g=s*(.97-.05*ring*.6);o.b=s*(.93-.1*ring*.6);o.k=.82-.12*g}},
 boisPeint:{T:1.5,depth:.004,init(){this.g=field(101,96,4,3,.6)},f(u,v,i,j,o){const g=at(this.g,i,j),b=at(B,i,j),c=at(C,i,j),ch=ss(.73,.79,at(B,i*2+77,j*2+11)+.12*(g-.5));o.h=.6+.3*g-.5*ch+.05*c;const s=.94+.08*(g-.5)+.07*(b-.5)-.2*ch;o.r=s;o.g=s*(1-.04*ch);o.b=s*(1-.1*ch);o.k=.55+.12*(b-.5)+.35*ch}},
 metal:{T:2,depth:.002,f(u,v,i,j,o){const a=at(A,i,j),b=at(B,i,j),c=at(C,i,j);o.h=.5+.3*c+.4*b;const s=.95+.06*(a-.5)+.05*(c-.5);o.r=o.g=o.b=s;o.k=.4+.22*(b-.5)+.1*(c-.5)}},
 dore:{T:1.6,depth:.007,f(u,v,i,j,o){const a=at(A,i,j),b=at(B,i,j);worley(u/1.6*22,v/1.6*22,22,3);o.h=.5*Math.min(1,Wo.d*1.2)+.25*b;const s=.93+.1*(a-.5)+.05*(b-.5);o.r=s;o.g=s*(.99);o.b=s*.96;o.k=.27+.16*(b-.5)+.05*Wo.d}},
 verre:{T:3,depth:.004,f(u,v,i,j,o){const a=at(A,i,j),b=at(B,i,j);o.h=.6*a+.06*b;const s=.82+.3*(a-.5);o.r=o.g=o.b=s;o.k=.08+.05*b}},
 tissu:{T:.5,depth:.0012,f(u,v,i,j,o){const X=i*.7853981,Y=j*.7853981,t=.5+.25*Math.sin(X)*((j>>3)&1?1:-1)+.25*Math.sin(Y)*((i>>3)&1?1:-1),b=at(B,i,j);o.h=t;const s=.93+.06*(t-.5)+.08*(b-.5);o.r=o.g=o.b=s;o.k=.95}},
 feuillage:{T:1.6,depth:.1,f(u,v,i,j,o){const n=20,b=at(B,i,j);worley(u/1.6*n+(b-.5)*1.4,v/1.6*n+(at(B,i+200,j+90)-.5)*1.4,n,13,1);const d=Wo.d,id=Wo.id,leaf=1-ss(.1,.62,d),vein=ss(.0,.06,Math.abs(Wo.e-Wo.d));o.h=leaf*(.4+.6*id);const cl2=at(A,i*2,j*2);const s=(.34+.66*leaf)*(.62+.42*id)*(.8+.4*cl2);o.r=s*(.96+.1*id);o.g=s;o.b=s*(.86-.1*id);o.k=.8+.15*(1-leaf);o.a=cl(leaf*1.6+.42*vein+(cl2-.5)*.7+(id-.5)*.5)}},
 terre:{T:5,depth:.05,f(u,v,i,j,o){const a=at(A,i,j),b=at(B,i,j),c=at(C,i,j);worley(u/5*34,v/5*34,34,5,1);const cail=(1-ss(.18,.34,Wo.d))*(Wo.id>.62?1:0);const herb=ss(.5,.68,a+.22*(b-.5));o.h=.3*b+.2*c+.4*cail+.18*herb*at(W,i,j);const s=.8+.18*(b-.5)+.14*(c-.5)+.16*cail;o.r=s*(1-.17*herb);o.g=s*(.97-.03*herb);o.b=s*(.92-.22*herb+.1*cail);o.k=.97}}
};
const O={h:0,r:1,g:1,b:1,k:1,a:1};let aniso=8;export const setAniso=v=>{aniso=v};
const lin=c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);
function tex(d,srgb){const t=new THREE.DataTexture(d,N,N,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=aniso;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t}
export const hasTex=n=>!!DEF[n];
// renvoie {map,nr,T,moy} ; moy = teinte linéaire moyenne (sert à garder la valeur voulue de la matière)
export function makeTex(name){base();const D=DEF[name];if(D.init)D.init();const col=new Uint8Array(N*N*4),nr=new Uint8Array(N*N*4),H=new Float32Array(N*N),T=D.T;let R=0,G=0,L=0,n=0;
 for(let j=0,p=0;j<N;j++)for(let i=0;i<N;i++,p++){O.a=1;D.f(i*T/N,j*T/N,i,j,O);H[p]=O.h;const q=p*4;col[q]=cl(O.r)*255;col[q+1]=cl(O.g)*255;col[q+2]=cl(O.b)*255;col[q+3]=O.a*255;nr[q+2]=cl(O.k)*255;nr[q+3]=cl(O.h)*255;if((p&63)===0){R+=lin(cl(O.r));G+=lin(cl(O.g));L+=lin(cl(O.b));n++}}
 const s=D.depth*N/T/2;for(let j=0,p=0;j<N;j++){const u=((j+1)&MK)*N,d=((j-1)&MK)*N;for(let i=0;i<N;i++,p++){const dx=(H[j*N+((i+1)&MK)]-H[j*N+((i-1)&MK)])*s,dy=(H[u+i]-H[d+i])*s,l=1/Math.sqrt(dx*dx+dy*dy+1),q=p*4;nr[q]=(.5-.5*dx*l)*255+.5;nr[q+1]=(.5-.5*dy*l)*255+.5}}
 return{map:tex(col,true),nr:tex(nr,false),T,moy:[R/n,G/n,L/n]}}
// bruit partagé (variation à grande échelle des murs et des sols, nuages, eau)
export function macroTex(){const n=256,a=field(201,4,4,6,.55,n),b=field(202,8,8,5,.6,n),c=field(203,3,3,7,.6,n),d=field(204,32,32,3,.6,n),D=new Uint8Array(n*n*4);for(let i=0;i<n*n;i++){D[i*4]=a[i]*255;D[i*4+1]=b[i]*255;D[i*4+2]=c[i]*255;D[i*4+3]=d[i]*255}const t=new THREE.DataTexture(D,n,n,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t}
