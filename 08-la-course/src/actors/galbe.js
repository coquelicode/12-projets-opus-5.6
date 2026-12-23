// LE GALBE : quatre surfaces — caisse, pavillon, bouclier avant, poupe. Avant -z, droite +x, haut +y, sol y=0.
import {spl,sm,cl,section,peau,itp} from './tole.js';
export const ZN=-2.22,ZT=2.14,W={zf:-1.36,zr:1.34,rf:.342,rr:.350,Rf:.374,Rr:.382,xf:.782,xr:.798,y:.35};
// ---------- caisse ----------
const Z0=[-2.22,-1.80,-1.36,-.80,-.10,.50,.95,1.34,1.76,2.14];
const fw=spl(Z0,[.800,.884,.926,.894,.880,.890,.918,.946,.928,.866]);          // demi-largeur
const fc=spl(Z0,[.600,.712,.786,.792,.800,.822,.862,.892,.890,.886]);          // crête d'aile
const fh=spl(Z0,[.606,.706,.778,.846,.872,.880,.888,.892,.894,.920]);          // axe : capot, malle, becquet
const fp=spl(Z0,[0,0,.006,.044,.066,.058,.024,0,0,0]);                         // creux de flanc
export const crete=fc,axe=fh,large=fw,pli=z=>fc(z)-.098;
const sec=section(12,z=>{const w=fw(z),c=fc(z),h=fh(z),p=fp(z),k=.10*sm(1.70,2.14,z)+.012*(1-sm(-2.22,-1.75,z)),n=1-sm(-2.20,-1.80,z),v=Math.min(c,h)-.014*(1-sm(-.9,-.4,z));
 return[[w-.24+.10*n,w-.095+.045*n,w-.024-.004*n,w-.034-p*.55,w-.020-p,w-.002-p*.25,w+.003,w-.003,w-.030,w-.112,.56,.28,0],[.150+k,.152+k,.205+k,.350+k*.6,.500+k*.2,c-.150,c-.106,c-.090,c-.028,c+.010,v+(h-v)*.30,h,h+.003]]});
const LN=.36,LT=.045,YN=.478;export const yNez=YN;
export const cintre=x=>{const r=(x/.9)**2;return .40*r*(.50+.50*r)};export const zPoupe=x=>-.19*(x/.9)**2*(.8+.2*(x/.9)**2);
const S0=(z,t)=>{let[x,y]=sec(z,t);
 // deux nervures tendues sur le capot
 if(t>7){const xr=.335+.17*cl((z+2.0)/1.4,0,1),k=sm(-2.02,-1.62,z)*(1-sm(-.80,-.55,z));if(k>0)y+=.011*k*Math.max(0,1-Math.abs(x-xr)/.085)}
 if(z<ZN+LN){const k=(ZN+LN-z)/LN,q=Math.sqrt(Math.max(0,1-Math.pow(k,2.5))),b=y<YN?.97+.03*q:.10+.90*q;y=YN+(y-YN)*b;x*=.965+.035*q}
 if(z>ZT-LT){const k=(z-ZT+LT)/LT;y=.56+(y-.56)*(1-.030*k*k);x*=1-.018*k*k}
 const F=1-sm(ZN,-.95,z),T=sm(1.30,ZT,z);return[x,y,z+cintre(x)*F*F+zPoupe(x)*T]};
export const C=peau(S0,ZN,ZT,12);
export const dessus=(x,zz)=>{x=Math.abs(x);return C.resout(zz,x>.8?9:12-x*4.4,p=>[p[2]-zz,p[0]-x])};
export const flanc=(zz,y)=>C.resout(zz,y<.45?3.2:5.2,p=>[p[2]-zz,p[1]-y]);
export const sol=(x,z)=>{const r=dessus(x,z),p=C.S(...r);return Math.abs(p[0]-Math.abs(x))+Math.abs(p[2]-z)<.012?p[1]:-1};
// ---------- pavillon : pare-brise, toit et lunette d'un seul trait ----------
const ZK=[-.86,-.62,-.36,-.10,.10,.28,.50,.80,1.10,1.42,1.74,2.06];
const kr=spl(ZK,[.800,.930,1.058,1.166,1.223,1.249,1.250,1.216,1.150,1.058,.956,.852]);
const kb=spl([-.86,-.30,.10,.50,.90,1.30,1.70,2.06],[.715,.752,.770,.768,.735,.668,.580,.500]);
const kt=spl([-.86,-.30,.10,.50,.90,1.30,1.70,2.06],[.600,.592,.580,.570,.545,.495,.430,.370]);
export const toit=kr,base=kb,gout=kt;
const YB=.770,secK=section(8,z=>{const r=kr(z),b=kb(z),t=kt(z),f=r-YB,m=k=>b+(t-b)*k;return[[b+.012,b+.006,m(.10),m(.45),m(.84),t-.030,t-.155,.20,0],[.60,YB-.03,YB+.20*f,YB+.52*f,YB+.83*f,YB+.965*f,r-.004,r+.002,r+.003]]});
export const K=peau((z,t)=>{const[x,y]=secK(z,t);return[x,y,z+.52*x*x*(1-sm(-.22,.50,z))]},-.86,2.06,8);
// ---------- bouclier avant (x, hauteur) ----------
const AV=[[.150,.030],[.176,-.026],[.200,-.034],[.235,-.022],[.300,-.014],[.385,-.016],[.430,-.013],[.462,-.007],[.490,0]];
// contour fermé d'une extrémité de la caisse, en colonnes : largeur, haut, bas, profondeur
const colonnes=(Z)=>{const N=80,o=[],p0=C.S(Z,0);for(let i=0;i<=N;i++){const t=6.2+5.8*Math.pow(i/N,1.7),p=C.S(Z,t);let a=0,c=5;for(let k=0;k<24;k++){const m=(a+c)/2;C.S(Z,m)[0]<p[0]?a=m:c=m}o.push([p[0],p[1],p[0]>p0[0]?C.S(Z,a)[1]:p0[1],p[2]])}
 const at=u=>{const k=Math.pow(cl(u,0,1),1/1.7)*0+cl(u,0,1)*N,i=Math.min(N-1,Math.floor(k)),f=k-i,a=o[i],b=o[i+1];return[0,1,2,3].map(j=>a[j]+(b[j]-a[j])*f)};
 return{at,x0:p0[0]}};
const bout=(Z,P,sens)=>{const c=colonnes(Z);return(u,t)=>{const m=c.at(sens>0?u:1-u),y=m[2]+(m[1]-m[2])*t/10,o=sm(0,.30,sens>0?u:1-u)*(1-(1-sm(0,.09,y-m[2]))*sm(-.05,.04,m[0]-c.x0));return[m[0],y,m[3]+itp(P,y)*o]}};
const prof=(F,sens)=>(x,y)=>{x=Math.abs(x);let a=0,b=1;for(let k=0;k<22;k++){const m=(a+b)/2;(F.S(m,5)[0]>x)===(sens>0)?a=m:b=m}let c=0,d=10;for(let k=0;k<22;k++){const m=(c+d)/2;F.S(a,m)[1]<y?c=m:d=m}return F.S(a,c)[2]};
export const zAv=x=>ZN+cintre(x);// le bouclier suit exactement le contour de la caisse
export const V=peau(bout(ZN,AV,-1),0,1,10);export const zV=prof(V,-1),largeurAv=C.S(ZN,0)[0];
// bride intérieure : ferme le joint entre la caisse et ses deux extrémités
export const bride=(Z,s)=>(u,v)=>{const p=C.S(Z,u*12),x=Math.max(0,p[0]-.045*v),y=p[1]+(.42-p[1])*.12*v;return[x,y,p[2]-s*.065*v]};
// ---------- poupe : colonnes suivies sur le contour arrière ----------
const AR=[[.24,-.130],[.33,-.075],[.41,-.008],[.47,.016],[.55,.010],[.66,-.010],[.74,-.036],[.80,-.044],[.862,-.026],[.900,.004],[.95,0]];
export const Q=peau(bout(ZT,AR,1),0,1,10);export const zQ=prof(Q,1);
// ligne où le pare-brise sort de la caisse (ajustée sur l'intersection des deux surfaces)
export const ligneBrise=x=>-.774+.42*x*x-.28*x*x*x*x;
