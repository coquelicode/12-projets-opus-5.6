// SON DU JEU. Toutes les fonctions reçoivent l'heure t : le même code sert en direct et pour la vidéo (OfflineAudioContext).
import {banqueEffets} from './synth.js';import {createMusic} from './music.js';import {rng,clamp,lerp} from '../core/math.js';
export function createAudio(ctx,out){const B=banqueEffets(ctx),r=rng(77);
 const g=(v,to)=>{const n=ctx.createGain();n.gain.value=v;if(to)n.connect(to);return n},fl=(type,f,q,to)=>{const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;if(to)n.connect(to);return n};
 const lim=ctx.createDynamicsCompressor();lim.threshold.value=-5;lim.knee.value=3;lim.ratio.value=16;lim.attack.value=.002;lim.release.value=.12;const post=g(.8,out);lim.connect(post);
 const glue=ctx.createDynamicsCompressor();glue.threshold.value=-20;glue.knee.value=12;glue.ratio.value=2.4;glue.attack.value=.012;glue.release.value=.2;glue.connect(lim);
 const master=g(.74,glue),worldHP=fl('highpass',62,.6,master),world=g(.8,worldHP),musDuck=g(1,master),musEq=fl('peaking',1250,.6,musDuck),musBus=g(.62,musEq),sfx=g(1,world),voix=g(1,world);
 const cv=(b,v)=>{const c=ctx.createConvolver();c.normalize=false;c.buffer=b;const s=g(v,c);c.connect(master);return s};const rVille=cv(B.irVille,.16),rTun=cv(B.irTunnel,0);world.connect(rVille);world.connect(rTun);
 const loop=(b,to,rate=1,off=0)=>{const s=ctx.createBufferSource();s.buffer=b;s.loop=true;s.playbackRate.value=rate;s.connect(to);s.start(0,off);return s};
 const set=(p,v,t,k=.03)=>p.setTargetAtTime(v,t,k);
 // moteur
 const eLP=fl('lowpass',1200,.6,world),ePk=fl('peaking',330,.8,eLP);ePk.gain.value=5;const eng=g(0,ePk),E=B.engRef.map((ref,i)=>{const a=g(0,eng),b=g(0,eng);return{ref,on:loop(B.engOn[i],a),off:loop(B.engOff[i],b),a,b}});
 const intake=g(0,world),iBP=fl('bandpass',500,1.2,intake);loop(B.white,iBP);
 // roulement, vent, pneus, ambiances
 const lp1=g(0,world),wF=fl('bandpass',500,.5,lp1);loop(B.white,wF,1,.7);const roll=g(0,world),rH=fl('highpass',110,.5,roll),rF=fl('lowpass',520,.4,rH);loop(B.brown,rF);const pav=g(0,world),pav$=loop(B.pave,pav);
 const sq=g(0,world),sqF=fl('highpass',500,.4,sq),sq$=loop(B.squeal,sqF);
 const cig=g(0,world),cigF=fl('lowpass',9000,.3,cig);loop(B.cigales,cigF);const mer=g(0,world);loop(B.vagues,mer);
 let rpmS=.18,slipS=0,nextGull=0,nextClink=0,seenDrive=false,lastT=0;
 const shot=(b,t,v=1,rate=1,pan=0,to=sfx,o={})=>{const s=ctx.createBufferSource();s.buffer=b;s.playbackRate.value=rate;const a=ctx.createGain();a.gain.setValueAtTime(v,t);if(o.dec)a.gain.setTargetAtTime(0,t+(o.hold||0),o.dec);let n=a;if(o.lp)n=n.connect(fl('lowpass',o.lp,.5));if(o.hp)n=n.connect(fl('highpass',o.hp,.5));if(pan){const p=ctx.createStereoPanner();p.pan.value=clamp(pan,-1,1);n=n.connect(p)}s.connect(a);n.connect(to);s.start(t,o.off||0);if(o.stop)s.stop(t+o.stop);s.onended=()=>{try{n.disconnect()}catch(e){}};return s};
 const tone=(t,f,dur,v,{type='sine',f2,to=sfx,a=.005,rel=.05,lp}={})=>{const o=ctx.createOscillator();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+dur);const e=ctx.createGain();e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(v,t+a);e.gain.setValueAtTime(v,Math.max(t+a,t+dur-rel));e.gain.linearRampToValueAtTime(0,t+dur);let n=e;if(lp)n=n.connect(fl('lowpass',lp,.8));o.connect(e);n.connect(to);o.start(t);o.stop(t+dur+.02);return o};
 const whoosh=(t,dur,v,f0,f1,pan=0)=>{const s=ctx.createBufferSource();s.buffer=B.white;const f=ctx.createBiquadFilter();f.type='bandpass';f.Q.value=1.1;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+dur);const a=ctx.createGain();a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(v,t+dur*.35);a.gain.linearRampToValueAtTime(0,t+dur);const p=ctx.createStereoPanner();p.pan.value=pan;s.connect(f).connect(a).connect(p).connect(sfx);s.start(t,r()*2);s.stop(t+dur+.02)};
 const gull=(t,v,pan)=>{const n=2+Math.floor(r()*4),b=1150+r()*420;let q=t;const p=ctx.createStereoPanner();p.pan.value=pan;p.connect(sfx);for(let i=0;i<n;i++){const d=.16+r()*.14,o=ctx.createOscillator(),e=ctx.createGain(),f=fl('bandpass',2300,1.1,p);o.type='sawtooth';o.frequency.setValueAtTime(b*.82,q);o.frequency.linearRampToValueAtTime(b*1.3,q+d*.3);o.frequency.exponentialRampToValueAtTime(b*.74,q+d);const l=ctx.createOscillator(),lg=g(38);l.frequency.value=31+r()*9;l.connect(lg).connect(o.frequency);e.gain.setValueAtTime(0,q);e.gain.linearRampToValueAtTime(v,q+.03);e.gain.linearRampToValueAtTime(v*.7,q+d*.6);e.gain.linearRampToValueAtTime(0,q+d);o.connect(e).connect(f);o.start(q);l.start(q);o.stop(q+d+.02);l.stop(q+d+.02);q+=d+.05+r()*.09}};
 const horn=(t,k,v,pan=0)=>{const F=[[392,494],[330,415],[440,554]][k%3];const p=ctx.createStereoPanner();p.pan.value=pan;p.connect(sfx);for(const f of F)for(const[a,d]of k%2?[[0,.13],[.17,.3]]:[[0,.34]])tone(t+a,f,d,v,{type:'sawtooth',to:p,lp:1900,rel:.03})};
 // petite voix « pouet-pouet » du client : syllabes inventées
 const voice=(t,txt)=>{const n=clamp(Math.round(txt/5),2,6);let q=t+.03;for(let i=0;i<n;i++){const d=.075+r()*.05,b=205+r()*70+(i===n-1?50:0),o=ctx.createOscillator(),e=ctx.createGain(),F=[[730,1090],[570,840],[440,1020],[390,1990],[300,870]][Math.floor(r()*5)];o.type='sawtooth';o.frequency.setValueAtTime(b*1.08,q);o.frequency.linearRampToValueAtTime(b*.9,q+d);e.gain.setValueAtTime(0,q);e.gain.linearRampToValueAtTime(.5,q+.014);e.gain.linearRampToValueAtTime(0,q+d);o.connect(e);const o2=g(.46,voix);for(const f of F)e.connect(fl('bandpass',f,7,o2));o.start(q);o.stop(q+d+.02);q+=d+.025}};
 const sifflet=(t,v)=>{for(const[a,d]of[[0,.28],[.38,.95]])for(const f of[587,740,880]){const o=tone(t+a,f,d,v*.3,{type:'triangle',a:.05,rel:.18,lp:3400});o.detune.setValueAtTime(-60,t+a);o.detune.linearRampToValueAtTime(0,t+a+.09)}shot(B.white,t,v*.18,1,0,sfx,{hp:2500,dec:.4,hold:.9,stop:2})};
 const music=createMusic(ctx,B,musBus);let near=0;
 const api={bank:B,buses:{musique:musDuck,monde:world,moteur:eng,pneus:sq,ambiance:sfx,voix,...music.buses},dyn:[glue,lim],
  music(t){music.tick(t)},
  // état continu, à chaque image
  update(t,s){const run=s.phase!=='end',v=s.speed,k=clamp(v/40,0,1);let rp=950+5300*clamp((s.rpm-.16)/.84,0,1);if(s.phase==='intro')rp=900+22*Math.sin(t*9);rpmS=rp;const load=s.shift?.05:clamp(s.throttle*.9+(s.air?.35:0),0,1);
   const eg=(s.phase==='end'?.10:.17+.24*load+.12*clamp(rp/6200,0,1));set(eng.gain,s.shift?eg*.5:eg,t,.025);set(eLP.frequency,500+load*2600+rp*.42,t,.03);
   for(let i=0;i<E.length;i++){const e=E[i],L=i?E[i-1].ref:0,R=i<E.length-1?E[i+1].ref:1e9;let w=0;if(rp<=e.ref)w=i?clamp((rp-L)/(e.ref-L),0,1):1;else w=i<E.length-1?clamp((R-rp)/(R-e.ref),0,1):1;w=Math.sin(w*Math.PI/2);const x=rp/e.ref;set(e.on.playbackRate,x,t,.018);set(e.off.playbackRate,x,t,.018);set(e.a.gain,w*Math.sqrt(load)*.95,t,.03);set(e.b.gain,w*Math.sqrt(1-load)*.9,t,.03)}
   set(intake.gain,load*.045*(rp/6000),t,.04);set(iBP.frequency,300+rp*.17,t,.04);
   set(lp1.gain,k*k*.17*(s.air?1.7:1),t,.08);set(wF.frequency,320+k*1150,t,.08);const stone=s.zone==='port'||s.zone==='ruelles'||s.zone==='escaliers'||s.zone==='sardine'||s.zone==='gare';set(roll.gain,s.air?0:k*.2,t,.04);set(pav.gain,s.air||!stone?0:Math.min(1,k*2.2)*.3,t,.04);set(pav$.playbackRate,clamp(v/17,.25,2.4),t,.05);
   const sl=s.air?0:clamp((s.slip-.1)*2.6,0,1)*clamp(v/12,0,1)+(s.brake>.5&&v>9?.35:0);slipS=lerp(slipS,sl,.3);set(sq.gain,slipS*.50,t,.03);set(sq$.playbackRate,.84+.22*k+.12*slipS,t,.06);
   const z=s.zone,A=s.phase==='end'?1:.75;set(cig.gain,({calanques:.085,corniche:.045,remontee:.05,gare:.03,escaliers:.02}[z]||0)*A*(1-s.tunnel),t,.7);set(mer.gain,({port:.13,sardine:.24,corniche:.27,calanques:.15}[z]||.02)*A*(1-s.tunnel),t,.6);
   set(rTun.gain,s.tunnel*.62,t,.12);set(rVille.gain,z==='ruelles'?.34:.14,t,.3);
   if(run&&t>nextGull){if(nextGull&&(z==='port'||z==='sardine'||z==='corniche'||z==='calanques'))gull(t+.05,.05+r()*.05,r()*1.6-.8);nextGull=t+1.6+r()*3.2}
   if(run&&t>nextClink){if(nextClink&&z==='port')for(let i=0;i<3;i++)shot(B.boule,t+i*.13+r()*.05,.035,.5+r()*.12,r()*1.6-.8);nextClink=t+.9+r()*1.4}
   music.state(t,s);lastT=t},
  event(t,n,d={}){t+=.004;switch(n){
   case'reset':music.reset(t);set(musDuck.gain,1,t,.05);break;
   case'door':shot(B.door,t,1.05);shot(B.tole,t+.01,.12,1.4);break;
   case'start':shot(B.crash,t,.2);horn(t+.02,0,.09);music.go(t);break;
   case'bonus':{near=t;const N=d.kind==='jump'?[88,92,95,100]:d.kind==='drift'?[88,93,96,100]:[88,95,100],k=2**(music.tr()/12);N.forEach((m,i)=>{shot(B.bell(m),t+i*.055,.34+.05*i,k,(i%2?.25:-.25));const[b,x]=B.near(B.mand,m-12);shot(b,t+i*.055,.3,x*k)});shot(B.bell(100),t+.24,.3,k);shot(B.tamb,t+.02,.3);break}
   case'jump':if(d.big)music.saut(t);whoosh(t,d.big?1.1:.5,d.big?.34:.16,260,1700);if(d.big)tone(t,240,.5,.09,{f2:760,type:'triangle',a:.03,rel:.25});break;
   case'land':{music.atterri(t);const i=d.impact||0;shot(B.thump,t,.35+i*.9);if(i>.3){shot(B.tole,t+.015,.22*i+.08,.8);tone(t+.1,520,.16,.03*i,{f2:760,type:'sawtooth',lp:1500});tone(t+.27,640,.13,.02*i,{f2:500,type:'sawtooth',lp:1500})}if(i>.5)shot(B.squeal,t+.02,.3,1.05,0,sfx,{dec:.09,stop:.5});break}
   case'wall':shot(B.scrape,t,.25+.4*d.force,.9+r()*.25,(d.side||0)*.5);if(d.force>.3)shot(B.tole,t,.3*d.force,.9,(d.side||0)*.4);break;
   case'bump':shot(B.tole,t,.65,.75+r()*.2);shot(B.thump,t,.5,1.3);horn(t+.28,Math.floor(r()*3),.1,r()-.5);break;
   case'near':whoosh(t,.42,.42,1500,420,(d.side||1)*-.7);horn(t+.08,Math.floor(r()*3),.05,(d.side||1)*-.7);break;
   case'horn':horn(t,1+Math.floor(r()*2),.055,r()-.5);break;
   case'gear':if(d.up)shot(B.door,t,.12,1.9);break;
   case'oranges':shot(B.bois,t,.7,.9+r()*.2);shot(B.bois,t+.04,.45,1.3);for(let i=0;i<8;i++)shot(B.dum,t+.12+i*.06+r()*.05,.16,1.5+r()*.8,r()-.5);break;
   case'parasol':whoosh(t,.5,.3,300,1300,r()-.5);for(let i=0;i<4;i++)shot(B.snare,t+.06+i*.07,.09,.6);break;
   case'petanque':for(let i=0;i<5;i++)shot(B.boule,t+[0,.07,.21,.29,.47][i],.34-.04*i,.9+r()*.25,r()-.5);break;
   case'gulls':for(let i=0;i<3;i++)gull(t+i*.16,.1,r()*1.4-.7);for(let i=0;i<9;i++)shot(B.snare,t+i*.055,.05,.45,r()*1.2-.6);break;
   case'splash':shot(B.plouf,t,.7);break;
   case'say':{voice(t,d.len||20);const L=.2+.1*clamp(Math.round((d.len||20)/5),2,6);// la musique s'efface un peu sous la voix
    musDuck.gain.setTargetAtTime(.62,t,.03);musDuck.gain.setTargetAtTime(1,t+L,.12);musEq.gain.setTargetAtTime(-6,t,.03);musEq.gain.setTargetAtTime(0,t+L,.12);break}
   case'tick':shot(B.tic,t,.75,d.n%2?1:.84);break;
   case'finish':music.finish(t);break;case'arriveSlide':break;
   case'stopped':music.arret(t);sifflet(t+.7,.32);shot(B.door,t+.35,.55,1.15);break;
   case'lose':sifflet(t+.2,.3);music.lose(t);break}}};
 return api}
