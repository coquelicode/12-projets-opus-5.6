// TÔLERIE : surfaces lisses paramétrées (z,t) → point, découpe exacte par des champs, bords repliés. Demi-surface x ≥ 0, posée des deux côtés.
export const cl=(x,a,b)=>x<a?a:x>b?b:x;export const sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)};
// spline cubique naturelle
export function spl(X,Y){const n=X.length,a=Array(n).fill(0),u=Array(n).fill(0);for(let i=1;i<n-1;i++){const s=(X[i]-X[i-1])/(X[i+1]-X[i-1]),p=s*a[i-1]+2;a[i]=(s-1)/p;u[i]=(6*((Y[i+1]-Y[i])/(X[i+1]-X[i])-(Y[i]-Y[i-1])/(X[i]-X[i-1]))/(X[i+1]-X[i-1])-s*u[i-1])/p}for(let i=n-2;i>=0;i--)a[i]=a[i]*a[i+1]+u[i];
 return x=>{let i=0;while(i<n-2&&x>X[i+1])i++;const h=X[i+1]-X[i],A=(X[i+1]-x)/h,B=(x-X[i])/h;return A*Y[i]+B*Y[i+1]+((A*A*A-A)*a[i]+(B*B*B-B)*a[i+1])*h*h/6}}
// interpolation monotone simple (sans dépassement)
export const itp=(K,z)=>{let i=0;while(i<K.length-2&&z>K[i+1][0])i++;const b=K[i],c=K[i+1],h=c[0]-b[0],t=cl((z-b[0])/h,0,1),s=(c[1]-b[1])/h,p=i?(b[1]-K[i-1][1])/(b[0]-K[i-1][0]):s,q=i<K.length-2?(K[i+2][1]-c[1])/(K[i+2][0]-c[0]):s,m0=(p*s<=0?0:2*p*s/(p+s))*h,m1=(q*s<=0?0:2*q*s/(q+s))*h,a=t*t,r=a*t;return(2*r-3*a+1)*b[1]+(r-2*a+t)*m0+(3*a-2*r)*c[1]+(r-a)*m1};
const bz=(a,b,c,d,u)=>{const q=1-u;return(q*q*q*a+(3*u*u*u-6*u*u+4)*b+(-3*u*u*u+3*u*u+3*u+1)*c+u*u*u*d)/6};
// section en B-spline : px,py donnent les points de contrôle ; symétrie à l'axe
export function section(TM,ctrl){const X=new Float64Array(TM+3),Y=new Float64Array(TM+3);let cz=NaN;return(z,t)=>{if(z!==cz){cz=z;const[px,py]=ctrl(z);for(let i=0;i<=TM;i++){X[i+1]=px[i];Y[i+1]=py[i]}X[0]=2*px[0]-px[1];Y[0]=2*py[0]-py[1];X[TM+2]=-px[TM-1];Y[TM+2]=py[TM-1]}
 const i=Math.min(TM-1,Math.max(0,Math.floor(t))),u=t-i;return[bz(X[i],X[i+1],X[i+2],X[i+3],u),bz(Y[i],Y[i+1],Y[i+2],Y[i+3],u)]}}
// surface S(z,t) sur [A,B]×[0,TM]
export function peau(S0,A,B,TM){const S=(z,t)=>S0(cl(z,A,B),cl(t,0,TM));
 const der=(z,t)=>{const e=.003,d=.02,a=S(Math.max(A,z-e),t),b=S(Math.min(B,z+e),t),c=S(z,Math.max(0,t-d)),g=S(z,Math.min(TM,t+d));return[[b[0]-a[0],b[1]-a[1],b[2]-a[2]],[g[0]-c[0],g[1]-c[1],g[2]-c[2]]]};
 const nS=(z,t)=>{const[u,v]=der(z,t);let x=v[1]*u[2]-v[2]*u[1],y=v[2]*u[0]-v[0]*u[2],q=v[0]*u[1]-v[1]*u[0];if(S(z,t)[0]<1e-5)x=0;const l=Math.hypot(x,y,q)||1;return[x/l,y/l,q/l]};
 const vt=(z,t)=>({z,t,p:S(z,t),n:nS(z,t)});
 const nappe=(Z,T)=>{const g=Z.map(z=>T.map(t=>vt(z,t))),o=[];for(let i=0;i<Z.length-1;i++)for(let j=0;j<T.length-1;j++){const a=g[i][j],b=g[i+1][j],c=g[i+1][j+1],d=g[i][j+1];(i+j)&1?o.push([a,b,c],[a,c,d]):o.push([a,b,d],[b,c,d])}return o};
 // sens d'un bord : la face regarde là où f augmente (k=1) ou diminue (-1)
 const sens=(f,k)=>(a,b,n)=>{const z=(a.z+b.z)/2,t=(a.t+b.t)/2,[u,v]=der(z,t),uu=u[0]*u[0]+u[1]*u[1]+u[2]*u[2],vv=v[0]*v[0]+v[1]*v[1]+v[2]*v[2],uv=u[0]*v[0]+u[1]*v[1]+u[2]*v[2],un=u[0]*n[0]+u[1]*n[1]+u[2]*n[2],vn=v[0]*n[0]+v[1]*n[1]+v[2]*n[2],D=uu*vv-uv*uv||1e-12,al=(un*vv-vn*uv)/D,be=(vn*uu-un*uv)/D,h=.004/(Math.hypot(al*u[0]+be*v[0],al*u[1]+be*v[1],al*u[2]+be*v[2])||1),dz=al*h*.006,dt=be*h*.04,q=(s)=>{const Z=cl(z+s*dz,A,B),T=cl(t+s*dt,0,TM);return f(S(Z,T),T,Z)};return(q(1)-q(-1))*k>0?1:-1};
 // f(p,t,z)>0 : dedans
 function coupe(tris,f){const I=[],O=[],E=[],F=[],memo=new Map(),val=v=>{let k=memo.get(v);if(k===undefined)memo.set(v,k=f(v.p,v.t,v.z));return k},ed=new Map();
  const cut=(a,b)=>{let m=ed.get(a);if(!m)ed.set(a,m=new Map());let r=m.get(b);if(r)return r;let lo=0,hi=1;const s=val(a)>0;for(let i=0;i<13;i++){const k=(lo+hi)/2,z=a.z+(b.z-a.z)*k,t=a.t+(b.t-a.t)*k;(f(S(z,t),t,z)>0)===s?lo=k:hi=k}const k=(lo+hi)/2;r=vt(a.z+(b.z-a.z)*k,a.t+(b.t-a.t)*k);memo.set(r,0);m.set(b,r);let m2=ed.get(b);if(!m2)ed.set(b,m2=new Map());m2.set(a,r);return r};
  for(const T of tris){const s=T.map(v=>val(v)>0),n=s[0]+s[1]+s[2];if(n===3)I.push(T);else if(!n)O.push(T);else{const k=n===1?s.indexOf(true):s.indexOf(false),a=T[k],b=T[(k+1)%3],c=T[(k+2)%3],ab=cut(a,b),ac=cut(a,c),U=n===1?I:O,V=n===1?O:I;U.push([a,ab,ac]);V.push([ab,b,c],[ab,c,ac]);E.push([ab,ac])}}
  E.sens=sens(f,1);F.push(...E);F.sens=sens(f,-1);return{I,O,E,F}}// E : bord vu du trou (la face regarde dedans), F : bord de la pièce découpée (la face regarde dehors)
 // affine les triangles proches du bord de f jusqu'à une arête h (m)
 // arête par arête (critère symétrique) : le maillage reste joint, aucune fissure entre voisins
 function affine(tris,f,h,garde=true){const ids=new Map(),M=new Map(),val=new Map(),id=v=>{let k=ids.get(v);if(k===undefined)ids.set(v,k=ids.size);return k},F=v=>{let k=val.get(v);if(k===undefined)val.set(v,k=f(v.p,v.t,v.z));return k},L=(a,b)=>Math.hypot(a.p[0]-b.p[0],a.p[1]-b.p[1],a.p[2]-b.p[2]);
  const mid=(a,b)=>{const x=id(a),y=id(b),k=x<y?x*4e6+y:y*4e6+x;let m=M.get(k);if(!m)M.set(k,m={v:vt((a.z+b.z)/2,(a.t+b.t)/2)});return m};
  const fend=(a,b)=>{const m=mid(a,b);if(m.f===undefined){const l=L(a,b);if(l<h)m.f=false;else{const w=[F(a),F(b),F(m.v)];m.f=Math.max(...w)>-l*.8-.004&&Math.min(...w)<l*.8}}return m.f?m.v:null};
  let act=garde?tris:tris.filter(T=>{const l=Math.max(L(T[0],T[1]),L(T[1],T[2]),L(T[2],T[0]));return Math.max(F(T[0]),F(T[1]),F(T[2]))>-l-.01}),fin=[];
  for(let n=0;n<12&&act.length;n++){const sv=[];for(const T of act){const[a,b,c]=T,x=fend(a,b),y=fend(b,c),z=fend(c,a),k=(x?1:0)+(y?1:0)+(z?1:0);if(!k){fin.push(T);continue}
    if(k===3)sv.push([a,x,z],[x,b,y],[z,y,c],[x,y,z]);else{const R=k===1?(x?[a,b,c,x]:y?[b,c,a,y]:[c,a,b,z]):(!z?[a,b,c,x,y]:!x?[b,c,a,y,z]:[c,a,b,z,x]);if(k===1)sv.push([R[0],R[3],R[2]],[R[3],R[1],R[2]]);else sv.push([R[0],R[3],R[4]],[R[3],R[1],R[4]],[R[0],R[4],R[2]])}}act=sv}
  return fin.concat(act)}
 function resout(z0,t0,g){let z=z0,t=t0;for(let i=0;i<30;i++){const a=g(S(z,t));if(Math.abs(a[0])+Math.abs(a[1])<1e-6)break;const sz=z>B-.01?-1e-3:1e-3,st=t>TM-.01?-.01:.01,b=g(S(z+sz,t)),c=g(S(z,t+st)),P=(b[0]-a[0])/sz,Q=(c[0]-a[0])/st,C=(b[1]-a[1])/sz,D=(c[1]-a[1])/st,k=P*D-Q*C;if(Math.abs(k)<1e-9)break;z=cl(z-cl((a[0]*D-a[1]*Q)/k,-.15,.15),A,B);t=cl(t-cl((a[1]*P-a[0]*C)/k,-.8,.8),0,TM)}return[z,t]}
 return{S,nS,vt,nappe,coupe,affine,resout,A,B,TM}}
// pose des triangles dans une forge : côté sg, décalage le long de la normale, origine de l'os
export function pose(F,tris,sg,col,{lift=0,org=[0,0,0],dos=false}={}){const m=new Map(),q=dos?-1:1,id=v=>{let k=m.get(v);if(k===undefined){const c=typeof col==='function'?col(v.p,v.n):col;k=F.v((v.p[0]+v.n[0]*lift)*sg-org[0],v.p[1]+v.n[1]*lift-org[1],v.p[2]+v.n[2]*lift-org[2],v.n[0]*sg*q,v.n[1]*q,v.n[2]*q,c);m.set(v,k)}return k};
 for(const[a,b,c]of tris){const A=id(a),B=id(b),C=id(c),u=[0,1,2].map(i=>b.p[i]-a.p[i]),w=[0,1,2].map(i=>c.p[i]-a.p[i]),x=u[1]*w[2]-u[2]*w[1],y=u[2]*w[0]-u[0]*w[2],z=u[0]*w[1]-u[1]*w[0],d=x*a.n[0]+y*a.n[1]+z*a.n[2];(d>0)===(sg>0)!==dos?F.I.push(A,B,C):F.I.push(A,C,B)}}
// retour d'épaisseur le long d'un bord
export function retour(F,E,sg,prof,col,{org=[0,0,0],lift=0}={}){for(const[a,b]of E){const e=[0,1,2].map(i=>b.p[i]-a.p[i]);if(Math.hypot(...e)<1e-6)continue;const Q=[a,b].map(v=>{const n=v.n,x=e[1]*n[2]-e[2]*n[1],y=e[2]*n[0]-e[0]*n[2],z=e[0]*n[1]-e[1]*n[0],l=Math.hypot(x,y,z)||1;return[x/l,y/l,z/l]});
  const s=E.sens(a,b,Q[0]),o=F.n;[[a,0],[a,1],[b,0],[b,1]].forEach(([v,k],i)=>{const n=Q[i>>1],p=v.p,d=k?-prof:lift;F.v((p[0]+v.n[0]*d)*sg-org[0],p[1]+v.n[1]*d-org[1],p[2]+v.n[2]*d-org[2],n[0]*s*sg,n[1]*s,n[2]*s,col)});
  const P=k=>[F.P[(o+k)*3],F.P[(o+k)*3+1],F.P[(o+k)*3+2]],p0=P(0),p1=P(1),p2=P(2),u=[0,1,2].map(i=>p1[i]-p0[i]),w=[0,1,2].map(i=>p2[i]-p0[i]),c=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],N=[F.N[o*3],F.N[o*3+1],F.N[o*3+2]];c[0]*N[0]+c[1]*N[1]+c[2]*N[2]>0?F.I.push(o,o+1,o+2,o+1,o+3,o+2):F.I.push(o,o+2,o+1,o+1,o+2,o+3)}}
// combinaisons douces de champs
export const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25};
