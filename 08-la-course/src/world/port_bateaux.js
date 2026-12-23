// PORT : barques, pointus, voiliers. Chaque bateau roule doucement (attribut aA lu par la matière port_deco).
import {local,teinte} from './port_kit.js';import {lerp} from '../core/math.js';
const VIF=[0x2F6FAE,0xC8402F,0x2F8A68,0xE9B03A,0x5FB8B0,0xF6F0E2,0xE98A3A,0x3D86C6,0xD9566A];
export function coque(k,P,L,B,H,c,o={}){const N=o.n||8,p=o.pointu,S=[];for(let i=0;i<=N;i++){const t=i/N;const b=B/2*(p?Math.pow(Math.max(0,Math.sin(Math.PI*(.015+.97*t))),.62):t<.4?lerp(.74,1,Math.sin(t/.4*1.571)):Math.pow(Math.max(0,Math.cos((t-.4)/.6*1.571)),.75));const y=H*(1+(t>.5?.75:.35)*Math.pow(2*t-1,2)),r=(t-.5)*L,q=(t-.5)*L*(p?.9:.88);S.push([[r,y,b],[r,y-.16,b*1.01],[lerp(r,q,.45),y*.42,b*.92],[q,.04,b*.7],[q*.95,-.55,b*.18]])}
 const cs=[c.bande,c.haut,c.haut2||c.haut,c.bas],f=(a,s)=>P(a[0],a[1],a[2]*s);
 for(let i=0;i<N;i++)for(let j=0;j<4;j++){const a=S[i][j],b=S[i+1][j],d=S[i+1][j+1],e=S[i][j+1];k.q('deco',f(e,1),f(d,1),f(b,1),f(a,1),cs[j]);k.q('deco',f(d,-1),f(e,-1),f(a,-1),f(b,-1),cs[j])}
 if(!p){const s=S[0];for(let j=0;j<4;j++)k.q('deco',f(s[j+1],-1),f(s[j+1],1),f(s[j],1),f(s[j],-1),cs[j])}
 // liston et pont
 for(let i=0;i<N;i++){const a=S[i][0],b=S[i+1][0];if(o.ouvert){const h=.12;const A=[a[0]*.93,h,a[2]*.72],D=[b[0]*.93,h,b[2]*.72];k.q('deco',f(A,-1),f(A,1),f(D,1),f(D,-1),teinte(c.pont,.75));for(const s of[1,-1])k.q('deco',f(A,s),f(a,s),f(b,s),f(D,s),teinte(c.pont,.9))}
  else{const h=.13;k.q('deco',P(a[0],a[1]-h,-a[2]*.97),P(a[0],a[1]-h,a[2]*.97),P(b[0],b[1]-h,b[2]*.97),P(b[0],b[1]-h,-b[2]*.97),i%2?c.pont:teinte(c.pont,.93))}}
 return S}
const cube=(k,P,l0,l1,y0,y1,r0,r1,c,ck,o={})=>{const q=(a,b,d,e,x)=>k.q('deco',a,b,d,e,x);const A=P(l0,y0,r0),B=P(l0,y0,r1),C=P(l1,y0,r1),D=P(l1,y0,r0),e=o.r||0,A2=P(l0+e,y1,r0+e),B2=P(l0+e,y1,r1-e),C2=P(l1-e*2,y1,r1-e),D2=P(l1-e*2,y1,r0+e);q(A,B,B2,A2,c);q(B,C,C2,B2,teinte(c,.95));q(C,D,D2,C2,c);q(D,A,A2,D2,teinte(c,.9));q(A2,B2,C2,D2,ck||c)};
export {cube};
export function bateau(k,x,z,yaw,type,R,o={}){const y=o.y||0,P=local(x,y,z,yaw);const sec=o.sec;k.an=sec?null:[x,z,o.amp||(type==='barque'?.028:type==='pointu'?.02:.016),1];const v=R.pick(VIF),v2=R.pick(VIF);const c={haut:v,bande:v2===v?0xF6F0E2:v2,haut2:R()<.45?0xF6F0E2:v,bas:R()<.5?0xB5432E:0x35506B,pont:0xC79A62};
 if(type==='barque'){const L=3.8+R()*.8,B=1.55;coque(k,P,L,B,.52,c,{n:6,ouvert:1,pointu:R()<.5});for(const l of[-.9,.25])k.q('deco',P(l-.16,.42,-B*.44),P(l-.16,.42,B*.44),P(l+.16,.42,B*.44),P(l+.16,.42,-B*.44),0xD9B27C);
  for(const s of[1,-1]){k.tige('deco',P(-.6,.62,.2*s),P(1.5,.78,1.0*s),.04,.03,0xE8CFA0);k.q('deco',P(1.3,.74,.88*s),P(1.7,.76,1.02*s),P(2.0,.82,1.28*s),P(1.6,.8,1.14*s),0xF3E6C8)}}
 else if(type==='pointu'){const L=o.L||6.4+R()*1.6,B=L*.36,H=.82;c.haut2=0xF6F0E2;coque(k,P,L,B,H,c,{n:9,pointu:1});// étrave et étambot
  k.tige('deco',P(L*.49,H*1.3,0),P(L*.51,H*2.35,0),.09,.11,c.bande);k.tige('deco',P(-L*.49,H*.9,0),P(-L*.5,H*1.75,0),.08,.09,c.bande);
  cube(k,P,-L*.28,-L*.02,H-.1,H+.55,-B*.24,B*.24,0xF6F0E2,v);if(R()<.55){cube(k,P,-L*.3,-L*.12,H+.5,H+1.55,-B*.22,B*.22,v,0xF6F0E2,{r:.05});for(const s of[-1,1])k.q('deco',P(-L*.28,H+.85,s*(B*.22-.0)),P(-L*.14,H+.85,s*(B*.22)),P(-L*.14,H+1.35,s*(B*.205)),P(-L*.28,H+1.35,s*(B*.205)),0x2a3c4e)}
  const mh=L*.72;k.tige('deco',P(L*.12,H-.1,0),P(L*.14,H+mh,0),.075,.05,0xC99B60);// antenne et voile latine
  const a=P(L*.52,H+.75,.12),b=P(-L*.42,H+mh*1.35,.12);k.tige('deco',a,b,.05,.03,0xB98850);
  if(o.voile||R()<.16){const col=o.voile||R.pick([0xF7EBD0,0xD8743F,0xF3D79A]);const m=P(-L*.36,H+.45,.5);k.an=null;const w=o.sec?.02:.12;k.tri('deco',a,m,b,col,{w:[0,.25*w*8,0,0],n:[-.35,.8,.3]});k.an=sec?null:[x,z,.02,1]}
  else{// voile serrée le long de l'antenne
   const u=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-.12,a[2]+(b[2]-a[2])*t];k.tige('deco',u(.15),u(.88),.13,.09,R.pick([0xF7EBD0,0xE8DFC8,0xC9683A]))}
  if(R()<.5)for(let i=0;i<3;i++){const q=P(L*.22+i*.1,H,-B*.2+i*.35);k.sph('deco',q[0],q[1]+.05,q[2],.22,.2,.22,6,[0xE98A3A,0xF6F0E2,0xC8402F][i])}}
 else if(type==='chalut'){const L=11.5,B=4,H=1.35;c.haut=o.c||v;c.haut2=c.haut;c.bande=0xF6F0E2;coque(k,P,L,B,H,c,{n:9});cube(k,P,-L*.06,L*.18,H,H+2.3,-B*.3,B*.3,0xF6F0E2,c.haut,{r:.06});for(const s of[-1,1])k.q('deco',P(-L*.03,H+1.2,s*B*.292),P(L*.14,H+1.2,s*B*.292),P(L*.13,H+1.9,s*B*.285),P(-L*.02,H+1.9,s*B*.285),0x24384a);k.q('deco',P(-L*.062,H+1.2,-B*.22),P(-L*.062,H+1.2,B*.22),P(-L*.055,H+1.9,B*.22),P(-L*.055,H+1.9,-B*.22),0x24384a);
  k.tige('deco',P(L*.02,H+2.2,0),P(L*.02,H+7,0),.1,.06,0xE9B03A);for(const s of[-1,1]){k.tige('deco',P(-L*.42,H,s*B*.36),P(-L*.42,H+3.3,s*B*.3),.09,.08,0xE9B03A);k.fil(P(L*.02,H+6.6,0),P(-L*.42,H+3.3,s*B*.3),0,.025)}k.tige('deco',P(-L*.42,H+3.3,-B*.3),P(-L*.42,H+3.3,B*.3),.09,.09,0xE9B03A);
  k.q('deco',P(-L*.42,H+.3,-B*.3),P(-L*.42,H+.3,B*.3),P(-L*.42,H+3.1,B*.28),P(-L*.42,H+3.1,-B*.28),0x3f9a86,{cell:'FILET'})}
 else{// voilier
  const L=o.L||8+R()*4.5,B=L*.3,H=.95+L*.03;const blanc=R()<.68;c.haut=blanc?0xF6F2E8:v;c.haut2=c.haut;c.bande=blanc?R.pick(VIF):0xF6F0E2;c.pont=R()<.6?0xD8B07A:0xEFE8D8;coque(k,P,L,B,H,c,{n:8});cube(k,P,-L*.12,L*.17,H,H+.55,-B*.26,B*.26,0xF3EEE2,0xE3D9C4,{r:.12});for(const s of[-1,1])k.q('deco',P(-L*.08,H+.18,s*B*.24),P(L*.1,H+.18,s*B*.24),P(L*.08,H+.42,s*B*.215),P(-L*.07,H+.42,s*B*.215),0x24384a);
  const mh=L*1.28,ml=L*.09;const bois=R()<.4,mc=bois?0xC08F55:0xE9E6DF;k.tige('deco',P(ml,H,0),P(ml-.1,H+mh,0),.085,.05,mc);
  const bh=H+1.25;k.tige('deco',P(ml,bh,0),P(-L*.4,bh+.05,0),.06,.05,mc);const sc=R.pick([0x2F6FAE,0xF7EBD0,0xC8402F,0x2D4B6E,0xE9E1CE,0x2F8A68]);k.tige('deco',P(ml-.1,bh+.2,0),P(-L*.38,bh+.16,0),.17,.1,sc);
  for(const h of[.45,.72])k.tige('deco',P(ml-.03,H+mh*h,-B*.24),P(ml-.03,H+mh*h,B*.24),.03,.03,mc);
  const g=0x6f7880;k.fil(P(L*.49,H*1.6,0),P(ml-.08,H+mh*.97,0),0,.022,g);k.fil(P(-L*.49,H*1.2,0),P(ml-.1,H+mh,0),0,.022,g);for(const s of[-1,1])k.fil(P(ml-.1,H,s*B*.46),P(ml-.05,H+mh*.72,s*B*.24),0,.018,g);
  if(R()<.55)k.tige('deco',P(L*.47,H*1.65,0),P(ml+.35,H+mh*.86,0),.1,.05,sc);if(R()<.35){const f=P(ml-.1,H+mh-.1,0),d=P(ml-1.1,H+mh-.35,0),e=P(ml-.1,H+mh-.6,0);const an=k.an;k.an=null;k.tri('deco',f,e,d,R.pick(VIF),{w:[0,0,.1,.1]});k.an=an}
  if(o.voile){const n=P(0,0,1),z0=P(0,0,0),N=[-.35,.8,.3];k.tri('deco',P(ml-.15,bh+.3,.1),P(-L*.38,bh+.3,.55),P(ml-.18,H+mh*.95,.1),0xFBF4E4,{n:N});k.tri('deco',P(L*.45,H*1.8,.1),P(ml+.2,bh,.7),P(ml-.05,H+mh*.86,.1),o.voile,{n:N})}}
 k.an=null}
