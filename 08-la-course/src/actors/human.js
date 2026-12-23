// PERSONNAGES : 11 os (+ objet en main + chapeau). Corps stylisés construits dans le repère de chaque os, face vers -z, droite = +x.
import {mul,trs,mm} from './forge.js';
export const BN={bassin:0,torse:1,tete:2,brasG:3,avantG:4,brasD:5,avantD:6,cuisseG:7,tibiaG:8,cuisseD:9,tibiaD:10,objet:11,chapeau:12};export const NB=13;
// proportions pour 1,72 m
export const D={hanche:.88,torse:.10,cou:.47,epx:.185,epy:.40,bras:.27,avant:.25,hx:.085,cuisse:.43,tibia:.41};
const T=(F,b,m)=>F.use(F.base+BN[b],m);
// o : {peau,haut,bas,chaussures,cheveux,coupe,chapeau,teinteChapeau,corps:'robe|jupe|short|pantalon|maillot|maillotF',manches:'longues|courtes|nues',rayures,tablier,moustache,barbe,lunettes,gros,objet,noeud,veste,femme,detail}
export function buildHuman(F,base,o){F.base=base;F.off();const d=o.detail||1,S=d>1?12:8,s=d>1?9:7,pe=o.peau||0xe0a377,g=o.gros||1,haut=o.haut||0xffffff,bas=o.bas||0x36506e,nu=o.corps==='maillot'||o.corps==='maillotF',fe=o.femme?1:0;
 const peauF=pe,robe=o.corps==='robe'||o.corps==='jupe';
 // bassin
 T(F,'bassin','tissu');const cb=o.corps==='robe'||o.corps==='maillotF'?haut:bas;
 if(robe){const c2=o.volant||cb;F.lathe([[.40*g,-.42],[.385*g,-.40],[.33*g,-.25],[.25*g,-.08],[.17*g,.07],[.15*g,.12]],cb,S+4,{sz:.86});F.lathe([[.405*g,-.44],[.402*g,-.385]],c2,S+4,{sz:.86});if(o.pois)for(let i=0;i<14;i++){const a=i*2.4,h=-.36+((i*7)%10)*.032,r=(.34-(h+.3)*.42)*g+.012;F.disc([Math.cos(a)*r,h,Math.sin(a)*r*.86],[Math.cos(a),.35,Math.sin(a)],.026,o.pois,6)}}
 else F.ell(0,-.005,0,.165*g,.125,.125*g,cb,S,6);
 if(!robe&&!nu)F.use(null,'cuir').lathe([[.158*g,.075],[.160*g,.105]],0x4a3022,S,{sz:.80});
 // torse
 T(F,'torse','tissu');const tp=nu?pe:haut,m=1-.09*fe,ch=[[.150*g*m,-.05],[.150*g*(1-.1*fe),.04],[.166*g,.14],[.186*g*m,.27],[.190*m,.36],[.150*m,.43],[.065,.475],[.05,.49]];
 const seg=[];if(o.rayures){const P=[];const at=h=>{for(let i=1;i<ch.length;i++)if(h<=ch[i][1]){const a=ch[i-1],b=ch[i],t=(h-a[1])/(b[1]-a[1]);return a[0]+(b[0]-a[0])*t}return .05};for(let i=0;i<=16;i++){const h=-.05+.54*i/16;P.push([at(h),h]);if(i<16)seg.push(i%2?o.rayures:haut)}F.lathe(P,seg,S+2,{sz:.68})}
 else if(o.corps==='maillotF')F.lathe([[.137,-.05],[.123,.04],[.150,.14],[.169,.27],[.169,.275],[.173,.36],[.137,.43],[.065,.475],[.05,.49]],[haut,haut,haut,haut,pe,pe,pe,pe],S+2,{sz:.68});else F.lathe(ch,tp,S+2,{sz:.68});
 if(g>1.1&&!o.rayures)F.ell(0,.09,-.05*g,.150*g,.14,.12*g,tp,S,6);
 if(o.corps==='maillotF')F.ell(0,.265,-.070,.135,.070,.075,haut,10,6);else if(fe)F.ell(0,.27,-.075,.135,.075,.075,o.rayures?seg[9]:tp,10,6);
 if(o.veste){const v=o.veste;F.lathe([[.185*g,-.17],[.176*g,-.05],[.172*g,.06],[.182*g,.16],[.202*g,.28],[.203,.365],[.155,.44]],v,S+4,{sz:.72});
  // plastron, revers, boutons
  F.use(null,'tissu').grid(1,5,(u,v)=>{const h=.02+v*.42,w=.022+.062*v*(1-v*.35);return[(u*2-1)*w,h,-.137-.012*Math.sin(v*3)-(g-1)*.1]},haut,{flip:true});
  for(const k of[-1,1])F.grid(1,4,(u,v)=>{const h=.09+v*.33,w=.03+.06*v*(1-v*.35);return[k*(w+u*.05*(.5+Math.sin(v*3)*.6)),h,-.146-.006*Math.sin(v*3)-u*-.012-(g-1)*.1]},o.revers||0xd8c49a,{flip:k>0});F.use(null,'verni').ell(.018,.06,-.150-(g-1)*.1,.011,.011,.006,0x6b4a2c,6,4)}
 if(o.tablier){F.use(null,o.cire?'verni':'tissu');F.grid(6,5,(u,v)=>{const a=(u*2-1)*1.05,h=-.44+v*.70,r=v<.55?.285-.05*v:.19-.03*(v-.55);return[Math.sin(a)*r*g*(v>.75?.72:1)*(robe?.9:.8),h,-Math.cos(a)*r*.86*g-(robe&&v<.62?.15*(1-v/.62):0)-.006]},o.tablier,{flip:true})}
 if(o.noeud){F.use(null,'tissu');for(const k of[-1,1])F.at(k*.045,.445,-.125,0,0,k*.12).ell(0,0,0,.046,.03,.016,o.noeud,8,5).off();F.ell(0,.445,-.132,.014,.016,.014,o.noeud,6,4)}
 if(o.foulard){F.use(null,'tissu').lathe([[.075,.425],[.085,.45],[.066,.48]],o.foulard,S,{sz:.9});F.limb([.02,.42,-.075],[.05,.33,-.115],.02,.028,o.foulard,6,1)}
 if(o.bretelles)for(const k of[-1,1])F.use(null,'cuir').strip([.05,.15,.25,.35,.42].map(h=>[k*.075,h,-.118-.018*Math.sin(h*7)-(h<.2?(g-1)*.16:0)]),[1,1,1,1,1].map(()=>[k*.2,.1,-1]),.028,o.bretelles,.012);
 // tête
 T(F,'tete','peau');F.limb([0,-.03,.005],[0,.05,0],.052,.05,pe,s,1);F.ell(0,.145,0,.098,.122,.108,pe,S+2,9);F.ell(0,.085,-.022,.078,.062,.078,pe,S,7);
 F.ell(0,.128,-.112,.021+(o.nez||0),.026,.030+(o.nez||0),o.nezR||pe,8,5);for(const k of[-1,1]){F.ell(k*.099,.135,.006,.016,.030,.022,pe,6,5);
  F.use(null,'verni').ell(k*.037,.162,-.094,.0195,.024,.015,0xffffff,8,5).ell(k*.036,.160,-.1055,.0095,.0125,.007,0x1d1613,7,5);F.use(null,'mat').limb([k*.018,.198,-.104],[k*.062,.196+(o.sourcil||0),-.086],.0065,.005,o.cheveux||0x3a2417,5,1);F.use(null,'peau')}
 if(o.fardF||fe)F.use(null,'verni').ell(0,.082,-.094,.026,.011,.012,0xc0392f,8,4);else if(!o.moustache)F.use(null,'mat').ell(0,.080,-.0955,.026,.007,.006,0x7a3328,8,4);
 if(d>1&&o.bouche)F.use(null,'mat').ell(0,.071,-.092,.026,.018,.010,0x5a1a16,10,5);
 const hr=o.cheveux||0x3a2417;F.use(null,'mat');
 if(o.moustache)for(const k of[-1,1])F.tube([[0,.104,-.117],[k*.028,.100,-.115],[k*.055,.097,-.100],[k*.078,.110+(o.moustache>1?.012:0),-.086]],t=>.013*(1-t*.75)+.002,hr,6);
 if(o.barbe)F.ell(0,.072,-.03,.088,.068,.084,o.barbe,10,6);
 if(o.coupe!=='chauve'){F.ell(0,.170,.016,.108,.110,.112,hr,S,7,[.42,1]);F.ell(0,.13,.042,.103,.115,.085,hr,S,7);
  if(o.coupe==='chignon')F.ell(0,.235,.085,.055,.05,.055,hr,8,6);if(o.coupe==='longs')F.limb([0,.13,.06],[0,-.06,.085],.095,.06,hr,8,2);if(o.coupe==='boucles')for(let i=0;i<11;i++){const a=i*2.4,r=.075+.02*(i%3);F.ell(Math.cos(a)*r,.205+.05*Math.sin(i*1.7),.03+Math.sin(a)*r*.8,.045,.042,.045,hr,6,5)}
  if(o.coupe==='houppe')for(let i=0;i<7;i++){const a=i*.9;F.limb([Math.cos(a)*.035,.245,Math.sin(a)*.04],[Math.cos(a)*.072,.305+.014*(i%2),Math.sin(a)*.07+.012],.024,.004,hr,5,1)}}
 else for(const k of[-1,1])F.ell(k*.085,.125,.03,.028,.05,.06,hr,6,5);
 if(o.lunettes)for(const k of[-1,1]){F.use(null,o.lunettes===1?'chrome':'verni');F.disc([k*.038,.160,-.124],[k*.15,0,-1],.029,o.lunettes===1?0x222831:0x16181c,10)}
 // chapeau (os séparé, repère de la tête)
 const hc=o.teinteChapeau||0xe8c987;T(F,'chapeau','tissu');
 if(o.chapeau==='paille'){F.use(null,'mat');const R=d>1?22:12;F.lathe([[.122,.230],[.188,.221],[.200,.226],[.188,.234],[.120,.242]],hc,R,{sz:1.05});F.lathe([[.117,.222],[.114,.325],[.104,.343],[.04,.337],[0,.335]],hc,R,{sz:1.08});F.use(null,'tissu').lathe([[.1195,.236],[.1185,.272]],o.ruban||0x2c4f7c,R,{sz:1.08})}
 if(o.chapeau==='large'){F.lathe([[.10,.225],[.24,.185],[.262,.178],[.25,.195],[.108,.243]],hc,14);F.ell(0,.225,.005,.112,.085,.118,hc,12,6,[.45,1]);F.lathe([[.114,.232],[.113,.255]],o.ruban||0xd0553f,12,{sz:1.05})}
 if(o.chapeau==='beret'){F.at(.02,.245,.01,0,0,-.16).ell(0,0,0,.142,.045,.142,hc,12,6).limb([0,.04,0],[.004,.068,0],.008,.006,hc,5,1).off()}
 if(o.chapeau==='casquette'){F.at(0,.222,.006,.06).ell(0,-.02,.004,.121,.090,.130,hc,S,6,[.5,1]);if(o.officiel){F.lathe([[.117,-.012],[.119,.028]],o.ruban||0x1f3558,S+2,{sz:1.06}).ell(0,.045,.004,.139,.034,.145,hc,S+2,6);F.use(null,'verni')}
  F.grid(6,3,(u,v)=>{const a=(u*2-1)*1.15,r=.112+v*.085*Math.cos(a*.9);return[Math.sin(a)*r,-.008-v*.03,-Math.cos(a)*r*1.04]},o.visiere||hc,{flip:false}).grid(6,3,(u,v)=>{const a=(u*2-1)*1.15,r=.112+v*.085*Math.cos(a*.9);return[Math.sin(a)*r,-.012-v*.03,-Math.cos(a)*r*1.04]},o.visiere||hc,{flip:true}).off()}
 if(o.chapeau==='fichu'){F.ell(0,.165,.014,.114,.118,.118,hc,12,7,[.36,1]);F.limb([0,.07,.10],[0,-.02,.13],.05,.012,hc,6,1)}
 if(o.chapeau==='bonnet')F.use(null,'verni').ell(0,.160,.012,.119,.126,.126,hc,12,6,[.5,1]);
 // bras
 const ml=nu||o.manches==='nues'?0:o.manches==='courtes'?1:2,cv=o.veste||haut;
 for(const[k,a,b]of[[-1,'brasG','avantG'],[1,'brasD','avantD']]){T(F,a,ml?'tissu':'peau');const cU=ml?cv:pe,r=ml?.054:.043;
  F.limb([0,0,0],[0,-D.bras*(ml===1?.55:1),0],r+.008,ml===1?r+.006:r,cU,s,2);if(ml===1){F.use(null,'peau').limb([0,-.05,0],[0,-D.bras,0],.040,.036,pe,s,2)}
  T(F,b,ml===2?'tissu':'peau');if(ml===2){F.limb([0,0,0],[0,-D.avant+.03,0],r*.96,r*.88,cU,s,2);if(o.veste)F.lathe([[.050,-D.avant+.005],[.049,-D.avant+.035]],0xffffff,s+2)}else F.limb([0,0,0],[0,-D.avant+.02,0],.036,.029,pe,s,2);
  F.use(null,'peau');const y=-D.avant;F.ell(0,y-.035,0,.030,.050,.040,o.gants||pe,s,6);F.limb([-k*.012,y-.015,-.030],[-k*.020,y-.055,-.052],.013,.010,o.gants||pe,5,1);if(d>1)for(let i=0;i<4;i++)F.limb([0,y-.065,-.026+i*.0175],[0,y-.112+Math.abs(i-1.4)*.008,-.034+i*.0225],.0115,.009,pe,5,1);else F.limb([0,y-.06,0],[0,y-.095,0],.024,.017,o.gants||pe,6,1)}
 // jambes
 const court=o.corps==='short'||robe||nu,ck=o.chaussures||0x3b2a20;
 for(const[k,a,b]of[[-1,'cuisseG','tibiaG'],[1,'cuisseD','tibiaD']]){T(F,a,court?'peau':'tissu');if(!robe||1){F.limb([0,0,0],[0,-D.cuisse,0],court?.070:.082*Math.sqrt(g),court?.050:.066,court?pe:bas,s,2)}if(o.corps==='short'||o.corps==='maillot')F.use(null,'tissu').limb([0,.0,0],[0,o.corps==='short'?-.27:-.16,0],.092*Math.sqrt(g),.088,bas,s,1);
  T(F,b,court?'peau':'tissu');if(court)F.limb([0,0,0],[0,-D.tibia+.04,0],.049,.034,o.bottes?0x3f6b52:pe,s,2);else F.lathe([[.067,-D.tibia+.035],[.064,-.2],[.066,0],[.045,.05],[.001,.066]],bas,s+1);if(o.bottes)F.use(null,'verni').lathe([[.052,-D.tibia],[.056,-.2],[.066,-.10],[.060,-.098]],o.bottes,s+1);
  if(nu)F.ell(0,-D.tibia-.022,-.035,.036,.024,.092,pe,s,5);else{F.use(null,'cuir');F.ell(0,-D.tibia-.012,-.040,.045,.038,.110,o.bottes||ck,s+1,6);if(o.talons)F.limb([0,-D.tibia-.01,.045],[0,-D.tibia-.045,.05],.02,.012,ck,5,1);if(d>1)F.ell(0,-D.tibia-.040,-.040,.047,.013,.113,0xf1e8d5,s+1,5)}}
 // objet tenu : repère de la main droite, posé sous le poing
 T(F,'objet','cuir');const ob=o.objet;const y=-.02;
 if(ob==='valise'){const c=o.teinteObjet||0xa4592e,w=d>1?1:.9;F.box(0,-.27*w,0,.15,.36*w,.52*w,c,.035);F.use(null,'cuir');for(const z of[-.15,.15])F.box(0,-.27*w,z*w,.158,.366*w,.035,o.sangle||0x5a2f1a,.008);F.use(null,'chrome').box(.0,-.088*w,0,.10,.012,.06,0xdcd6c8).use(null,'cuir').tube([[0,-.085,-.07],[0,-.03,-.055],[0,-.025,.055],[0,-.085,.07]],.012,0x4a2817,6);if(d>1){F.use(null,'tissu');F.at(.0775,-.24,-.02,0,Math.PI/2,.12).grid(1,1,(u,v)=>[(u-.5)*.13,(v-.5)*.09,.002],0xf2d36b).off();F.at(.0775,-.33,.08,0,Math.PI/2,0).disc([0,0,.002],[0,0,1],.045,0x3f8fc0,14).off();F.at(-.0775,-.27,.02,0,-Math.PI/2,-.1).grid(1,1,(u,v)=>[(u-.5)*.14,(v-.5)*.1,.002],0xe0644a).off()}}
 if(ob==='panier'){F.use(null,'mat').lathe([[.11,-.32],[.16,-.12],[.165,-.115]],o.teinteObjet||0xc8975a,10,{crisp:true}).tube([[-.15,-.13,0],[-.09,0,0],[.09,0,0],[.15,-.13,0]],.011,0x8d5f33,5);F.use(null,'tissu');for(let i=0;i<5;i++)F.ell(Math.cos(i*1.26)*.075,-.11,Math.sin(i*1.26)*.075,.05,.045,.05,[0xf08a24,0x6fa54a,0xd8402f][i%3],7,5);F.limb([.02,-.12,.02],[.10,.12,.05],.026,.022,0xd9a35a,6,2)}
 if(ob==='pain')F.use(null,'mat').limb([0,-.03,.30],[0,-.03,-.36],.036,.033,0xd49a4e,8,2);
 if(ob==='poisson'){F.use(null,'acier').ell(0,-.20,0,.030,.21,.065,0x9db8c6,10,8).ell(0,-.20,-.022,.026,.19,.045,0xe9eef0,8,7);F.grid(1,2,(u,v)=>[0,-.40-u*.10,(v-.5)*.17*(.35+u)],0x7e9bab).grid(1,2,(u,v)=>[0.001,-.40-u*.10,(v-.5)*.17*(.35+u)],0x7e9bab,{flip:true});F.use(null,'verni').ell(.026,-.06,-.02,.009,.011,.011,0x101010,6,4).ell(-.026,-.06,-.02,.009,.011,.011,0x101010,6,4)}
 if(ob==='boule')F.use(null,'acier').ell(0,-.045,0,.042,.042,.042,0xd2d6da,10,7);
 if(ob==='sac'){F.use(null,'tissu').box(0,-.24,0,.12,.30,.30,o.teinteObjet||0xe8dcc0,.04).tube([[0,-.1,-.08],[0,0,-.03],[0,0,.03],[0,-.1,.08]],.009,o.teinteObjet||0xe8dcc0,5)}
 if(ob==='journal')F.use(null,'tissu').box(0,-.03,-.02,.045,.045,.34,0xeae6da,.018);
 if(ob==='bouee'){F.use(null,'verni').lathe(Array.from({length:9},(_,i)=>{const a=i/8*Math.PI*2;return[.20+.06*Math.cos(a),-.05+.06*Math.sin(a)]}),o.teinteObjet||0xe2543c,16)}
 if(ob==='ombrelle'){F.use(null,'tissu');for(let i=0;i<8;i++)F.grid(1,3,(u,v)=>{const a=(i+u)/8*Math.PI*2,r=v*.48;return[Math.cos(a)*r,.62-.20*v*v,Math.sin(a)*r]},i%2?o.teinteObjet||0xe2734f:0xfff6e4,{flip:false}).grid(1,3,(u,v)=>{const a=(i+u)/8*Math.PI*2,r=v*.48;return[Math.cos(a)*r,.61-.20*v*v,Math.sin(a)*r]},i%2?0xb5553a:0xd8cdb4,{flip:true});F.use(null,'bois').limb([0,-.08,0],[0,.66,0],.008,.007,0x7a5230,5,1)}
}
// pose : tableau de nombres nommés
export const PK=['x','y','z','yaw','pitch','roll','sq','tp','ty','tr','hp','hy','hr','aLp','aLs','aLb','aRp','aRs','aRb','lLp','lLs','lLb','lRp','lRs','lRb','scale','hx','hyy','hz','hrx','hry','hrz','ob'];
export const newPose=(o={})=>{const p={};for(const k of PK)p[k]=0;p.sq=1;p.scale=1;p.ob=1;p.aLs=p.aRs=.12;p.aLb=p.aRb=.15;return Object.assign(p,o)};
export const mixPose=(o,a,b,t)=>{for(const k of PK)o[k]=a[k]+(b[k]-a[k])*t;return o};
const A=mm(),Pm=mm(),To=mm(),He=mm(),Lo=mm(),W=mm(),W2=mm();
// écrit les 13 matrices dans rig à partir de l'os « base ». parent : matrice monde (ou null). Le repère racine est au SOL sous le personnage.
export function setPose(rig,base,p,parent){const B=rig.boneMatrices,put=(i,m)=>B.set(m,(base+i)*16),s=p.scale,q=p.sq,wx=1/Math.sqrt(q);rig.dirty=true;
 // jambes pliées : le bassin descend tout seul
 trs(A,p.x,p.y+D.hanche*s*q,p.z,p.yaw,p.pitch,p.roll,s*wx,s*q,s*wx);if(parent)mul(Pm,parent,A);else Pm.set(A);put(0,Pm);
 mul(To,Pm,trs(Lo,0,D.torse,0,p.ty,-p.tp,-p.tr));put(1,To);
 mul(He,To,trs(Lo,0,D.cou,0,p.hy,-p.hp,-p.hr));put(2,He);
 for(let k=0;k<2;k++){const R=k===1,sg=R?1:-1,ap=R?p.aRp:p.aLp,as=R?p.aRs:p.aLs,ab=R?p.aRb:p.aLb,lp=R?p.lRp:p.lLp,ls=R?p.lRs:p.lLs,lb=R?p.lRb:p.lLb;
  arm(W,To,sg*D.epx,D.epy,ap,sg*as);put(R?5:3,W);mul(W2,W,trs(Lo,0,-D.bras,0,0,ab));put(R?6:4,W2);if(R){mul(W,W2,trs(Lo,0,-D.avant-.045,0,0,-ab*0,0,p.ob||1e-4));put(11,W)}
  arm(W,Pm,sg*D.hx,0,lp,sg*ls);put(R?9:7,W);mul(W2,W,trs(Lo,0,-D.cuisse,0,0,-lb));put(R?10:8,W2)}
 mul(W,He,trs(Lo,p.hx,p.hyy,p.hz,p.hry,p.hrx,p.hrz));put(12,W)}
// Rz(ab)·Rx(av) : lever devant puis écarter
function arm(o,par,x,y,av,ab){const a=Math.cos(av),b=Math.sin(av),e=Math.cos(ab),f=Math.sin(ab);Lo[0]=e;Lo[1]=f;Lo[2]=0;Lo[3]=0;Lo[4]=-f*a;Lo[5]=e*a;Lo[6]=b;Lo[7]=0;Lo[8]=f*b;Lo[9]=-e*b;Lo[10]=a;Lo[11]=0;Lo[12]=x;Lo[13]=y;Lo[14]=0;Lo[15]=1;return mul(o,par,Lo)}
export const headTop=(rig,base,h=.42)=>{const B=rig.boneMatrices,o=(base+2)*16;return[B[o+4]*h+B[o+12],B[o+5]*h+B[o+13],B[o+6]*h+B[o+14]]};
