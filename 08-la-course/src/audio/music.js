// MUSIQUE ORIGINALE : surf rock oriental à 160 à la noire, mi phrygien dominant (mi fa sol# la si do ré).
// Riff : quinte qui saute, tierce qui retombe (mi SI sol#), la même figure un cran plus haut (fa DO la), puis tenue en trémolo.
import {sonsMusique,enTampon} from './synth.js';
export const BPM=160;
// [pas (double croche), note midi, durée en pas]
export const RIFF=[[[0,64,3],[3,71,3],[6,68,2],[8,72,3],[11,71,3],[14,69,2]],[[0,65,3],[3,72,3],[6,69,2],[8,71,8]],[[0,64,3],[3,71,3],[6,68,2],[8,72,3],[11,71,3],[14,69,2]],[[0,74,3],[3,72,3],[6,68,2],[8,64,8]]];
export const REFRAIN=[[[0,69,3],[3,76,3],[6,72,4],[10,76,6]],[[0,77,3],[3,76,3],[6,72,10]],[[0,74,3],[3,81,3],[6,77,4],[10,81,6]],[[0,80,3],[3,83,3],[6,76,4],[10,71,6]],
 [[0,76,3],[3,84,3],[6,81,4],[10,84,6]],[[0,83,3],[3,81,3],[6,77,10]],[[0,81,3],[3,77,3],[6,74,2],[8,77,3],[11,81,3],[14,77,2]],[[0,80,3],[3,83,3],[6,86,2],[8,88,8]]];
export function createMusic(ctx,B,out){
 const g=(v,to)=>{const n=ctx.createGain();n.gain.value=v;if(to)n.connect(to);return n},fl=(type,f,q,gain,to)=>{const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;if(gain)n.gain.value=gain;if(to)n.connect(to);return n};
 const comp=(th,ra,at,re,kn)=>{const c=ctx.createDynamicsCompressor();c.threshold.value=th;c.ratio.value=ra;c.attack.value=at;c.release.value=re;c.knee.value=kn;return c};
 const forme=(f,os)=>{const n=ctx.createWaveShaper(),N=4097,c=new Float32Array(N);for(let i=0;i<N;i++)c[i]=f(i/(N-1)*2-1);n.curve=c;n.oversample=os;return n};
 let K=null;const conv=()=>{const c=ctx.createConvolver();c.normalize=false;return c};
 // ---- CONSOLE ----
 const sortie=g(.34,out),larg=g(1,sortie),satur=forme(x=>Math.tanh(x*1.5)/Math.tanh(1.5)*.98,'2x');satur.connect(larg);
 const colle=comp(-16,3,.012,.14,8);colle.connect(satur);const passe=fl('lowpass',19000,.6,0,colle),creux=fl('peaking',330,.9,1.5,passe),air=fl('highshelf',4800,.7,5,creux),mix=g(.60,fl('peaking',105,.8,3.5,air));
 // ressorts : retour séparé, il survit quand la musique se coupe
 const res=conv(),resOut=g(.42,out);res.connect(fl('highpass',170,.7,0,resOut));const versRes=g(1,res);
 const pie=conv(),pieOut=g(.30,mix);pie.connect(pieOut);
 // guitare solo : lampe, baffle, ressorts
 const gEnt=fl('highpass',130,.6),gPk=fl('peaking',800,.7,6);gEnt.connect(gPk);const gGain=g(1.15);gPk.connect(gGain);const lampe=forme(x=>{const y=x*3.2+.16;return(y>0?1-Math.exp(-y):-(1-Math.exp(y*1.3))/1.15)-.148},'4x');gGain.connect(lampe);const baf=conv();lampe.connect(baf);const gOut=g(.094,mix);baf.connect(gOut);const gRes=g(.13,versRes);baf.connect(gRes);
 const chOut=g(.50,mix),chRes=g(.12,versRes);
 const cEnt=g(1),cSat=forme(x=>Math.tanh(x*1.7)/1.7*1.35,'2x');cEnt.connect(cSat);const cOut=g(.42,mix),cPie=g(.40,pie),cRes=g(.10,versRes);cSat.connect(cOut);cSat.connect(cPie);cSat.connect(cRes);
 const bOut=g(.62,mix),pomp=g(1,bOut);
 // batterie : son direct + compression parallèle écrasée
 const dEnt=g(1),dSec=g(.74,mix);dEnt.connect(dSec);const dCo=comp(-32,10,.004,.09,4),dSat=forme(x=>Math.tanh(x*2.2)/1.1,'none'),dPar=g(.26,mix);dEnt.connect(dCo).connect(dSat).connect(dPar);const dPie=g(.13,pie);dEnt.connect(dPie);
 const pOut=g(.8,mix),pPie=g(.22,pie);
 const cible={g:[gEnt],a:[chOut,chRes],c:[cEnt],b:[pomp],d:[dEnt],p:[pOut,pPie]};
 // une « génération » = un jeu de gains : la couper fait taire aussi ce qui est déjà programmé
 const gen=()=>{const o={};for(const k in cible){o[k]=g(1);for(const c of cible[k])o[k].connect(c)}return o};let V=gen();
 const coupe=(t,d)=>{const v=V;for(const k in v){const p=v[k].gain;p.cancelScheduledValues(t);p.setValueAtTime(1,t);p.linearRampToValueAtTime(0,t+(d[k]??d.x))}const m=ctx.createConstantSource();m.start(t);m.stop(t+2.5);m.onended=()=>{for(const k in v)v[k].disconnect()};V=gen()};
 // les notes passent en mémoire audio quand on les demande : rien ne se copie d'un bloc
 const prete=()=>{if(K)return true;const r=sonsMusique();if(!r)return false;const c={};K=new Proxy(c,{get:(o,k)=>o[k]||(r[k]?o[k]=enTampon(ctx,r[k]):undefined)});res.buffer=K.ressort;baf.buffer=K.baffle;pie.buffer=K.piece;return true};
 // ---- JEU ----
 let tr=0;const son=(b,t,v,to,{cents=0,pan=0,stop=0,rel=.008,glisse}={})=>{if(!b)return;const s=ctx.createBufferSource();s.buffer=b;if(cents)s.detune.value=cents;const a=ctx.createGain();a.gain.setValueAtTime(v,t);if(stop){a.gain.setValueAtTime(v,t+stop);a.gain.linearRampToValueAtTime(0,t+stop+rel)}if(glisse){s.detune.setValueAtTime(cents,t+glisse[0]);s.detune.linearRampToValueAtTime(cents+glisse[2],t+glisse[0]+glisse[1])}s.connect(a);let n=a;if(pan){const p=ctx.createStereoPanner();p.pan.value=pan;a.connect(p);n=p}n.connect(to);s.start(t);if(stop)s.stop(t+stop+rel+.01);s.onended=()=>{try{n.disconnect()}catch(e){}};return s};
 const pres=(pre,m,lo,hi)=>{let q=m;while(q<lo)q+=12;while(q>hi)q-=12;const b=q-(q&1);return[K[pre+b],(q-b)*100]};
 let nc=0;const r01=()=>{nc=(nc*1103515245+12345)&0x7fffffff;return nc/0x7fffffff};let ST=60/BPM/4;
 // trémolo : un coup de médiator par double croche (ou plus serré), aller puis retour, joué par deux guitares
 const gtr=(t,m,len,v,{serre=1,vib=0,mono=0,gr=0}={})=>{const n=Math.round(len*serre),d=ST/serre;for(let i=0;i<n;i++){const q=t+i*d,re=i&1,b=(m+tr)&~1,c0=((m+tr)&1)*100,w=v*(i===0?1.12:re?.80:.90)*(.95+.1*r01()),cv=vib?Math.sin(i*d*TAU55)*vib*Math.min(1,i/3):0,st=i===n-1?d+.012:d*.85,rl=i===n-1?.012:d*.12;son(K['g'+b+'_'+re],q,w,V.g,{cents:c0+cv-4,pan:-.7,stop:st,rel:rl});if(!mono)son(K['g'+b+'_'+(re+2)],q+.003+.004*r01(),w*.96,V.g,{cents:c0+cv+5,pan:.7,stop:st,rel:rl})}
  if(gr)gtr(t,m-12,len,v*gr,{serre,vib})};const TAU55=Math.PI*2*5.2;
 const acc=(t,k,len,v)=>son(K[(len>2?'A':'a')+k],t,v,V.a,{cents:tr*100,stop:Math.min(len*ST*.96,1.8),rel:.03});
 const cui=(t,ns,len,v,o={})=>{const lg=len>3;for(const m of ns){const tb=m<62,[b,c]=pres(tb?(lg?'B':'b'):(lg?'T':'t'),m+tr,tb?38:62,tb?67:89);son(b,t+r01()*.006,v*(tb?1.05:1),V.c,{cents:c,stop:o.stop||(lg?Math.min(1.3,len*ST*.95):0),rel:.05,glisse:o.chute?[len*ST*.55,.22,-420]:null})}};
 const bas=(t,m,len,v,gl)=>{const q=m+tr,b=q-(q&1);son(K['s'+b],t,v,V.b,{cents:(q-b)*100,stop:len*ST*.94,rel:.02,glisse:gl})};
 const bat=(k,t,v,o={})=>son(K[k],t,v,V.d,o),per=(k,t,v,o={})=>son(K[k],t,v,V.p,o);
 const pied=(t,v)=>{bat('kick',t,v);pomp.gain.setValueAtTime(.45,t);pomp.gain.linearRampToValueAtTime(1,t+.10)};
 const VX={E:[56,64,68,71],F:[57,65,69,72],Am:[57,64,69,72],Dm:[57,65,69,74]},RA={E:28,F:29,Am:33,Dm:38},HA={E:[71,76,80],F:[72,77,81],Am:[72,76,81],Dm:[74,77,81]};
 let step=0,next=-1,mode='intro',hot=0,lvl=0,mort=false,muet=null,tFin=0,barHot=0;const NIV={i:.34,R:.42,P:.46,C:.52,X:.44,f:.50,s:.40},niveau=(t,k,d=.03)=>{sortie.gain.cancelScheduledValues(t);sortie.gain.setTargetAtTime(NIV[k]*(hot&&mode==='drive'?1.22:1),t,d)};
 // R riff, P riff plein avec cuivres, C refrain, X cassure
 const FORME=['R','C','P','X','C','P','C','X','C','P'],CR=['Am','F','Dm','E','Am','F','Dm','E'];
 const dar=(t,s,b,v)=>{const x='D.tkT.k.D.tkT.kt'[s],y='D.k.Tk.tD.T.Tktk'[s],c=b%2?y:x;if(c==='D')per('dum',t,v*1.0,{pan:-.12});else if(c==='T')per('tek',t,v*.8,{pan:.32});else if(c==='t')per('tek',t,v*.42,{pan:.32});else if(c==='k')per('ka',t,v*.42,{pan:.42})};
 function batterie(t,s,b,sec){const fort=lvl||hot;const k=sec==='C'?[0,6,8,14]:b%2?[0,3,6,10,11]:[0,6,10];if(k.includes(s))pied(t,s===0?.72:.62);else if(hot&&s%4===0)pied(t,.7);
  if(s===4||s===12){bat('snare',t,1.0);per('clap',t,.80,{pan:.05})}if((s===7||s===9)&&b%2)bat('snare',t,.16);if(s===15&&b%4===1)bat('snare',t,.24);
  if(sec==='C'&&!hot?s%4===2:0)bat('ouvert',t,.26,{pan:.3});if(s%2===0)bat('hat',t,s%4===2?.30:.19,{pan:.3});else if(fort||sec==='P')bat('hat',t+ST*.10,.10,{pan:.3});if(hot&&s%4===2)bat('ouvert',t,.30,{pan:-.3});if(hot&&s%2)per('tek',t,.20,{pan:-.5,cents:300});
  if(b%8===7&&s>=8){const F=[['snare',.4],['snare',.5],['tom1',.6],['tom1',.55],['tom2',.7],['snare',.55],['tom3',.8],['tom3',.8]][s-8];bat(F[0],t,F[1],{pan:(s-11)*.09})}}
 function riff(t,s,b,plein){const q=b%4;for(const[a,m,l]of RIFF[q])if(a===s){gtr(t,m,l,plein||lvl?.94:.98,{vib:l>5?16:0,gr:.75});if(hot||plein&&b>3)gtr(t,m+12,l,hot?.62:.45);if(hot&&a===0)cui(t,q===1?[53,65]:q===3?[62,74]:[52,64],2,.5)}
  // basse : elle suit les accents du riff, mi à vide, puis fa
  const Rb=q===1?[[0,29,3],[3,29,3],[6,33,2],[8,28,4],[12,28,2],[14,35,2]]:q===3?[[0,38,3],[3,36,3],[6,32,2],[8,28,3],[11,40,3],[14,28,2]]:[[0,28,3],[3,28,3],[6,35,2],[8,28,3],[11,28,3],[14,32,2]];for(const[a,m,l]of Rb)if(a===s)bas(t,m,l,.80);
  if(s%2===0&&!(q%2&&s>=8))son(K.chuc,t,s%4===0?.30:.20,V.a);if(plein&&s===0)acc(t,q===1?'F':q===3?'Dm':'E',3,.55);
  // les cuivres répondent pendant les tenues de la guitare
  if(b>=1||plein){if(q===1){if(s===10||s===12)cui(t,HA.E.concat(52,59),1,.52);if(s===14)cui(t,HA.F.concat(53,60),1,.60)}if(q===3){if(s===10)cui(t,HA.F.concat(53,60),1,.56);if(s===12)cui(t,HA.E.concat(52,59),4,.64,{chute:1})}if(plein&&q%2===0&&s===0)cui(t,[40,52,64],1,.45)}}
 function refrain(t,s,b){const c=CR[b];for(const[a,m,l]of REFRAIN[b])if(a===s){gtr(t,m,l,.90,{vib:l>5?18:0,gr:.55});cui(t,[m-12<62?m:m-12],l,.40)}
  if(s===0){acc(t,c,6,.80);cui(t,VX[c].slice(0,3),6,.34)}if(s===6)acc(t,c,8,.72);if(s===14)acc(t,c,1,.6);
  if(s===10&&b%2)cui(t,HA[c],1,.42);if(s===13&&b%2)cui(t,HA[c],1,.46);
  const r=RA[c]+tr*0;if(s%2===0)bas(t,s===6||s===14?r+12:s===12?r+7:r,2,s%4?.70:.80)}
 function cassure(t,s,b){const mont=b>=6;
  if(!mont){if([0,7,10].includes(s))pied(t,.95);if(s===4||s===12)per('clap',t,.72);if(s===12)bat('snare',t,.62);if(s%4===2)bat('hat',t,.2,{pan:.3});
   const L=b%2?[[0,28,5],[6,29,2],[10,28,2],[12,26+6,4]]:[[0,28,5],[6,28,2],[10,35,2],[14,29,2]];for(const[a,m,l]of L)if(a===s)bas(t,m,l,.92,l===5?[.18,.12,-120]:null);
   if(b%2===0&&s===2)gtr(t,52,3,1);if(b%2===0&&s===7)gtr(t,59,2,.95);if(b%2===0&&s===9)gtr(t,56,5,.95,{vib:22});if(b%2&&s===2){cui(t,[40,47,52],8,.62);cui(t,[64],8,.3)}if(b%2&&s===11)cui(t,HA.F.concat(53),1,.6);if(b%2&&s===13)cui(t,HA.E.concat(52),1,.62);
   dar(t,s,b,.72);if(s%2)per('ka',t,.16,{pan:-.4})}
  else{const u=((b-6)*16+s)/32;if(u<.9){if(s%2===0||u>.5)bat('snare',t,.16+.5*u);if(s%4===0){pied(t,.8);bas(t,28,3,.8);per('clap',t,.45)}if(s%4===0)gtr(t,b===6?(s<8?64:71):(s<8?72:76),4,.55+.4*u,{serre:2,gr:.4});if(b===7&&s===0)cui(t,HA.E.concat(52,59),12,.5)}else if(s===13)son(K.choc,t,1.0,versRes)}}
 // ouverture : un coup dans les ressorts, le mi grave qui monte, la darbouka, les mains
 function ouverture(t,i){const u=Math.min(1,i/36),s=i%16;if(i===0){son(K.choc,t,.9,versRes);acc(t,'E',14,.5);bas(t,28,12,.6)}if(i>=4)gtr(t,i%32<24?52:53,1,.22+.55*u);
  if(i>=8){dar(t,s,i>>4,.4+.35*u);if(s===4||s===12)per('clap',t,.3+.3*u)}if(i>=16&&s%4===0){pied(t,.55+.3*u);bas(t,28,3,.5+.25*u)}if(i>=28)bat('snare',t,.10+.045*(i-28));if(i===24)cui(t,[52,59,64,71],12,.40)}
 // derrière l'écran de fin : le même riff, à la cool
 function salon(t,i){const s=i%16,b=(i>>4)%8;if(i===0)niveau(t,'s');dar(t,s,b,.42);if(s===4||s===12)per('clap',t,.26);if(s===0||s===10)bas(t,b%4===1?29:28,4,.42);if(s===0&&b%2===0)acc(t,b%4===2?'Dm':'E',8,.22);if(b%4<2)for(const[a,m,l]of RIFF[b%4])if(a===s)gtr(t,m-12,Math.min(l,1),.34)}
 function sched(t,i){if(mode==='intro')return ouverture(t,i);if(mode==='fin')return salon(t,i);
  const s=i%16,b=(i>>4)%8,sec=FORME[(i>>7)%FORME.length];if(s===0&&b%4===0&&barHot!==hot){barHot=hot;tr=hot?2:0;ST=60/BPM/4*(hot?.965:1);son(K.choc,t,.8,versRes)}
  if(s===0&&b%4===0)niveau(t,sec);if(s===0&&(b===0&&sec!=='X'||hot&&b===4))bat('crash',t,.42);if(s===0&&b===0&&sec==='X'){bat('crash',t,.34);acc(t,'E',12,.8);son(K.choc,t,.8,versRes)}
  if(sec==='X')return cassure(t,s,b);batterie(t,s,b,sec);dar(t,s,b,sec==='C'?.34:.44);if(sec==='C')refrain(t,s,b);else riff(t,s,b,sec==='P')}
 const plan=lim=>{while(next<lim){if(mort)return;sched(next,step);next+=ST;step++}};
 // reprise pile sur l'atterrissage : premier temps, grosse caisse, cymbale, accord ; on repart sur le morceau qui frappe le plus fort
 const reprise=t=>{const d=t-muet.t;muet=null;passe.frequency.cancelScheduledValues(t);passe.frequency.setValueAtTime(19000,t);resOut.gain.cancelScheduledValues(t);resOut.gain.setTargetAtTime(.42,t,.02);coupe(t,{x:.004});const k=(step>>7)%FORME.length;let n=k;do{n=(n+1)%FORME.length}while(FORME[n]!==(FORME[k]==='C'&&d<9?'P':'C'));step=n*128;next=t;niveau(t,FORME[n],.002);pied(t,1);bat('snare',t,.55);bat('crash',t,.5,{pan:-.2});cui(t,HA.E.concat(52,59),1,.5);plan(t+.22)};
 const api={buses:{guitare:gOut,guitareRes:gRes,accords:chOut,cuivres:cSat,basse:bOut,batterie:dEnt,percus:pOut,ressort:resOut},tr:()=>tr,
  tick(t){if(mort||muet||!prete())return;if(t<tFin){next=-1;return}if(next<0||next<t-.4)next=t+.05;plan(t+.22)},
  state(t,s){if(!prete())return;if(mode==='intro'&&s.phase==='drive')api.go(t);if(muet&&!s.air&&t>muet.t+.05)reprise(t);lvl=s.zone==='remontee'||s.zone==='gare'?1:0;if(s.phase==='drive')hot=s.time<(hot?18:15)?1:0},
  // grand saut : dernier coup, puis il ne reste que les ressorts et un filet de guitare
  saut(t){if(mode!=='drive'||muet||!prete())return;coupe(t,{x:.05,g:.16,a:.10,c:.10,d:.03});muet={t};passe.frequency.setValueAtTime(19000,t);passe.frequency.exponentialRampToValueAtTime(420,t+.30);resOut.gain.setValueAtTime(.42,t);resOut.gain.linearRampToValueAtTime(.26,t+.35);son(K.AE,t,.42,V.a,{cents:tr*100,stop:.10,rel:.06});son(K.choc,t,.5,versRes);
   for(let i=0;i<26;i++)son(K['g88_'+(i&1)],t+.45+i*ST,.020+.0012*i,V.g,{cents:tr*100-300,stop:ST,rel:.01})},
  atterri(t){if(muet&&t>muet.t+.02)reprise(t)},
  go(t){if(mode==='drive'||!prete())return;coupe(t,{x:.01});mode='drive';mort=false;muet=null;step=0;next=t+.006;barHot=0;tr=0;ST=60/BPM/4;son(K.choc,t,.7,versRes);niveau(t,'R',.002);cui(t+.006,HA.E.concat(52,59),1,.6);acc(t+.006,'E',5,.8);plan(t+.22)},
  reset(t){coupe(t,{x:.08});passe.frequency.cancelScheduledValues(t);passe.frequency.setValueAtTime(19000,t);resOut.gain.cancelScheduledValues(t);resOut.gain.setValueAtTime(.42,t);mode='intro';mort=false;muet=null;tFin=0;hot=barHot=tr=0;niveau(t,'i');ST=60/BPM/4;step=0;next=t+.05},
  // vraie fin : la figure du riff grimpe d'une octave en se resserrant, trois coups, l'accord sonne pendant la glissade…
  finish(t){if(mode==='fin'||!prete())return;if(muet){muet=null;passe.frequency.cancelScheduledValues(t);passe.frequency.setValueAtTime(19000,t);resOut.gain.setTargetAtTime(.42,t,.05)}const q=t+.01;coupe(t,{x:.02,g:.03});mode='fin';niveau(t,'f',.002);ST=60/BPM/4;const T=s=>q+s*ST;
   bat('crash',q,.45);[[0,64,1],[1,71,1],[2,68,1],[3,72,1],[4,76,1],[5,83,1],[6,80,1],[7,84,1]].forEach(([s,m,l])=>gtr(T(s),m,l,1,{gr:.6}));for(let s=0;s<8;s+=2)bas(T(s),s<4?28:s<6?29:32,2,.8);for(const s of[0,3,6])pied(T(s),.8);bat('snare',T(4),1);per('clap',T(4),.8);for(let s=5;s<8;s++)bat('snare',T(s),.35+.12*(s-5));
   for(const[s,h,x]of[[8,'E',.62],[11,'F',.66],[14,'F',.66]]){cui(T(s),HA[h].concat(h==='E'?[52,59]:[53,60]),1,x);acc(T(s),h,2,1);pied(T(s),.8);bat('snare',T(s),.6);bas(T(s),h==='E'?28:29,2,.9)}
   const z=T(16);cui(z,[52,59,64,68,71,76,80],10,.36,{stop:1.28});acc(z,'E',16,1);son(K.AE,z+.01,.6,V.a,{cents:7,stop:1.86,rel:.04});gtr(z,76,12,.85,{vib:20,gr:.6});gtr(z+12*ST,64,16,.6,{vib:26});bas(z,28,12,.95);pied(z,.85);bat('snare',z,.6);bat('crash',z,.6,{pan:-.25});bat('crash',z+.02,.4,{pan:.35,cents:-250});for(let i=0;i<14;i++)bat(i%3?'tom2':'tom3',z+.18+i*ST,.16+.02*i,{pan:(i%2-.5)*.5});step=0;tFin=t+9;next=-1},
  // … et le dernier coup tombe pile quand les roues s'arrêtent
  arret(t){if(mode!=='fin'||!prete()||tFin<t)return;coupe(t,{x:.03,a:.06,c:.06});gtr(t,65,1,.9,{gr:.7});gtr(t+ST*1.5,64,1,.95,{gr:.7});const q=t+ST*3;son(K.AE,q,1,V.a,{stop:.16,rel:.06});cui(q,HA.E.concat(52,59),1,.62);pied(q,.85);bat('snare',q,.8);bat('crash',q,.35);per('dum',q,.8);bas(q,28,2,.95);son(K.choc,q,.8,versRes);tFin=q+3.4},
  // perdu : le riff se dégonfle, la bande ralentit, un ressort et deux coups de darbouka
  lose(t){if(!prete())return;coupe(t,{x:.05});muet=null;passe.frequency.cancelScheduledValues(t);passe.frequency.setValueAtTime(19000,t);mode='fin';niveau(t,'f',.01);tr=0;ST=60/BPM/4;let q=t+.12;[[64,.17],[71,.21],[68,.27],[72,.36]].forEach(([m,d],i)=>{const b=K['T'+((m-0)&~1)]||K.T64;son(b,q,.5,V.c,{cents:-i*22+((m&1)*100),stop:d*.9,rel:.05,glisse:[d*.35,d*.6,-60-55*i]});son(K['g'+((m-12)&~1)+'_0'],q,.7,V.g,{cents:-i*30+((m&1)*100),stop:d*.8});q+=d});son(K.B52,q,.62,V.c,{cents:0,stop:1.15,rel:.1,glisse:[.1,1.0,-900]});son(K.B46,q,.45,V.c,{cents:100,stop:1.15,rel:.1,glisse:[.1,1.0,-900]});q+=1.25;son(K.choc,q,1.1,versRes);per('dum',q+.30,.9);per('tek',q+.48,.7);step=0;tFin=q+1.3;next=-1}};
 return api}
