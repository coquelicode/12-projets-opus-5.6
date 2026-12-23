// Interface : chrono (panneau de gare à palettes), vitesse, grande flèche. + bulles, « +2 s », écran de fin.
export const CSS=`
*{box-sizing:border-box;margin:0}html,body{height:100%;overflow:hidden;background:#4aa3e6;font-family:Bahnschrift,'DIN Alternate','Barlow Condensed','Roboto Condensed','Arial Narrow',Arial,sans-serif;user-select:none;-webkit-user-select:none}
#c{position:fixed;inset:0;width:100%;height:100%;display:block}
#hud{position:fixed;inset:0;pointer-events:none;--u:min(1vw,1.778vh)}

#chrono{position:absolute;left:calc(var(--u)*2.4);top:calc(var(--u)*2.2);display:flex;gap:calc(var(--u)*.36);transform-origin:0 0}
.pal{position:relative;width:calc(var(--u)*5.9);height:calc(var(--u)*8.6);border-radius:calc(var(--u)*.7);background:linear-gradient(#2b2f3a 0 49%,#0c0e13 49% 51%,#1d2029 51%);box-shadow:0 calc(var(--u)*.35) calc(var(--u)*1.1) #0a1a3059,inset 0 calc(var(--u)*.08) 0 #ffffff2e;color:#fff6df;font-weight:700;font-size:calc(var(--u)*8.4);line-height:calc(var(--u)*8.9);text-align:center;overflow:hidden}
.pal::after{content:'';position:absolute;left:0;right:0;top:49.2%;height:1.6%;background:#07080b}
.pal.d{width:calc(var(--u)*3.7);height:calc(var(--u)*5.4);font-size:calc(var(--u)*5);line-height:calc(var(--u)*5.6);align-self:flex-end;color:#ffcf4d}
#chrono.warn .pal{color:#fff;background:linear-gradient(#e0482f 0 49%,#5d120a 49% 51%,#c2331d 51%)}
#speed{position:absolute;right:calc(var(--u)*2.6);bottom:calc(var(--u)*1.6);color:#fffaf0;text-align:right;font-weight:700;font-size:calc(var(--u)*8);line-height:.86;font-style:italic;text-shadow:0 calc(var(--u)*.18) 0 #14365e,0 calc(var(--u)*.3) calc(var(--u)*1.2) #0a1a3090;font-variant-numeric:tabular-nums}
#speed small{font-size:calc(var(--u)*2);margin-left:calc(var(--u)*.5);font-weight:600}
#arrow{position:absolute;left:50%;top:calc(var(--u)*1.2);width:calc(var(--u)*13);height:calc(var(--u)*13);margin-left:calc(var(--u)*-6.5);perspective:calc(var(--u)*34)}
#arrow svg{width:100%;height:100%;overflow:visible;filter:drop-shadow(0 calc(var(--u)*.5) calc(var(--u)*.5) #0a1a3055);will-change:transform}
.bul{position:absolute;z-index:2;left:0;top:0;width:max-content;padding:calc(var(--u)*.75) calc(var(--u)*1.5) calc(var(--u)*.85);background:#fffaf0;color:#1b2a41;border-radius:calc(var(--u)*1.7);font-size:calc(var(--u)*2.35);line-height:1.15;font-weight:600;white-space:nowrap;box-shadow:0 calc(var(--u)*.3) 0 #1b2a4133;transform-origin:0 100%;will-change:transform}
.bul::after{content:'';position:absolute;left:calc(var(--u)*1.6);bottom:calc(var(--u)*-1.25);border:calc(var(--u)*.7) solid transparent;border-top-color:#fffaf0;border-left-color:#fffaf0}
.plus{position:absolute;left:50%;top:40%;font-weight:700;font-style:italic;font-size:calc(var(--u)*12);line-height:1;color:#ffd23c;-webkit-text-stroke:calc(var(--u)*1.1) #1b2a41;paint-order:stroke fill;white-space:nowrap;will-change:transform,opacity}
#fin{position:fixed;inset:0;display:none;--u:min(1vw,1.778vh);align-items:center;justify-content:center;gap:calc(var(--u)*5);background:linear-gradient(90deg,#1a1430e6,#1a1430b8 62%,#1a143040);color:#fff6e4;padding:0 calc(var(--u)*6);justify-content:flex-start}
#fin.on{display:flex}
#photo{background:#fffaf0;padding:calc(var(--u)*1.1) calc(var(--u)*1.1) calc(var(--u)*3.6);transform:rotate(-3deg);box-shadow:0 calc(var(--u)*1.2) calc(var(--u)*3) #0007}
#photo canvas{display:block;width:calc(var(--u)*38);height:calc(var(--u)*21.4);background:#9ad}
#res{display:flex;flex-direction:column;align-items:flex-start}
#res{text-shadow:0 .1em .35em #1a1430b0}#res button{text-shadow:none}#res h1{font-size:calc(var(--u)*3);font-weight:600;line-height:1.1}
#res b{white-space:nowrap;font-size:calc(var(--u)*11);line-height:1;font-weight:700;color:#ffd23c;font-variant-numeric:tabular-nums}
#res p{font-size:calc(var(--u)*2.3);margin:calc(var(--u)*.4) 0 calc(var(--u)*2.6)}
#res button{pointer-events:auto;font:inherit;font-weight:700;font-size:calc(var(--u)*3.2);color:#1b2a41;background:#ffd23c;border:0;border-radius:calc(var(--u)*1.2);padding:calc(var(--u)*1.1) calc(var(--u)*3.4);cursor:pointer;box-shadow:0 calc(var(--u)*.55) 0 #b8791a}
#res button:hover{background:#ffe07a}#res button:active{transform:translateY(calc(var(--u)*.35));box-shadow:0 calc(var(--u)*.2) 0 #b8791a}#res button:focus-visible{outline:calc(var(--u)*.4) solid #fff;outline-offset:calc(var(--u)*.4)}`;
export const HTML=`<canvas id="c"></canvas><div id="hud"><div id="chrono"><div class="pal"></div><div class="pal"></div><div class="pal d"></div></div><div id="arrow"><svg viewBox="-60 -60 120 120"><path d="M0-54 50 4H23V50H-23V4H-50Z" transform="translate(0 7)" fill="#14365e" stroke="#14365e" stroke-width="12" stroke-linejoin="round"/><path d="M0-54 50 4H23V50H-23V4H-50Z" fill="#ffd23c" stroke="#fffaf0" stroke-width="8" stroke-linejoin="round"/></svg></div><div id="speed"><span>0</span><small>km/h</small></div><div id="fx"></div></div><div id="fin"><div id="photo"><canvas width="960" height="540"></canvas></div><div id="res"><h1></h1><b></b><p></p><button>Rejouer</button></div></div>`;
const fr=v=>v.toFixed(1).replace('.',',');const clamp=(v,a,b)=>v<a?a:v>b?b:v;
// Toutes les animations suivent le temps du jeu (indispensable pour la capture image par image).
export function createHud(G,replay){const $=q=>document.querySelector(q),hud=$('#hud'),pals=[...document.querySelectorAll('.pal')],chr=$('#chrono'),spd=$('#speed span'),arr=$('#arrow svg'),fx=$('#fx'),fin=$('#fin');let last=['','',''],sp=-1,pops=[],bul=null,flash=0,warn=false,bx=0,by=0,hO=0,aO=1,fT=-1;const arrB=$('#arrow'),spdB=$('#speed'),pho=$('#photo');
 $('#res button').onclick=replay;
 G.on('bonus',d=>{const e=document.createElement('div');e.className='plus';e.textContent='+'+d.sec+' s';fx.append(e);for(const p of pops)p.t=Math.max(p.t,.75);pops.push({e,t:0})});
 G.on('say',d=>{if(bul)bul.e.remove();const e=document.createElement('div');e.className='bul';e.textContent=d.text;fx.append(e);bul={e,t:0,d:d.dur}});
 return{reset(){pops.forEach(p=>p.e.remove());pops=[];if(bul)bul.e.remove();bul=null;fin.classList.remove('on');flash=0;fT=-1;hO=0;aO=1},
  end(photo,won,left){fin.classList.add('on');fT=0;fin.style.opacity=0;const cv=$('#photo canvas'),pd=$('#photo');if(photo){cv.getContext('2d').drawImage(photo,0,0,960,540);pd.style.display=''}else pd.style.display='none';
   $('#res h1').textContent=won?(G.newRecord?'Train attrapé, nouveau record !':'Train attrapé !'):'Train raté…';$('#res b').textContent=won?fr(G.finalTime)+' s':left+' m';$('#res p').textContent=(won?'d\'avance.':'de la gare.')+(G.record!=null?' Record : '+fr(G.record)+' s':'');$('#res button').focus({preventScroll:true})},
  update(dt,head,W,H){const on=G.phase!=='end'&&(G.phase!=='intro'||G.phaseT>G.introLen-.9);hO=clamp(hO+(on?dt:-dt)*3.2,0,1);hud.style.opacity=hO;const ar=G.phase==='arrive'||G.phase==='lose'||G.phase==='end';aO=clamp(aO+(ar?-dt:dt)*3.5,0,1);arrB.style.opacity=spdB.style.opacity=aO;if(fT>=0){fT+=dt;const u=clamp(fT/.55,0,1),b=1+2.2*Math.pow(u-1,3)+1.2*Math.pow(u-1,2);fin.style.opacity=clamp(fT/.35,0,1);pho.style.transform=`rotate(${9-12*b}deg) scale(${.6+.4*b})`}
   const t=Math.max(0,G.phase==='arrive'?G.finalTime:G.time),c=Math.ceil(t*10-1e-6),v=[String(Math.floor(c/100)%10),String(Math.floor(c/10)%10),String(c%10)];if(c>=1000)v[0]=String(Math.floor(c/100));
   for(let i=0;i<3;i++)if(v[i]!==last[i]){pals[i].textContent=v[i];last[i]=v[i];pals[i].style.fontSize=v[i].length>1?'calc(var(--u)*5.6)':''}
   const w=t<=10&&G.phase==='drive';if(w!==warn){warn=w;chr.classList.toggle('warn',w)}flash=Math.max(0,flash-dt*3);const beat=w?.06*Math.max(0,1-(1-(t%1))*3):0;chr.style.transform=`scale(${1+flash*.16+beat})`;
   const k=Math.round(G.car.speed*4);if(k!==sp){sp=k;spd.textContent=k}
   const a=G.arrow*1.25;arr.style.transform=`rotateX(52deg) rotateZ(${(-a*57.3).toFixed(1)}deg) translateY(${(Math.sin(G.t*7)*2.5).toFixed(1)}%)`;
   for(const p of pops){p.t+=dt;const u=p.t,s=u<.12?.3+u/.12*.95:u<.22?1.25-(u-.12)*2.5:1,m=clamp((u-.72)/.33,0,1),q=m*m;p.e.style.transform=`translate(calc(-50% - ${q*W*.4}px),calc(-50% - ${q*H*.3}px)) rotate(-5deg) scale(${s*(1-q*.72)})`;p.e.style.opacity=m>.85?(1-m)/.15:1;if(m>=1&&!p.done){p.done=true;p.e.remove();flash=1}}pops=pops.filter(p=>!p.done);
   if(bul){bul.t+=dt;const u=bul.t,s=u<.14?u/.14*1.12:u<.22?1.12-(u-.14)*1.5:u>bul.d-.12?Math.max(0,(bul.d-u)/.12):1;if(head){const bw=bul.e.offsetWidth,bh=bul.e.offsetHeight;const tx=clamp(head.x,W*.05,W-bw-W*.03),ty=clamp(head.y,H*.3,H*.86);if(bul.t<=dt*1.5){bx=tx;by=ty}else{const f=1-Math.exp(-14*dt);bx+=(tx-bx)*f;by+=(ty-by)*f}bul.e.style.transform=`translate(${bx.toFixed(1)}px,${(by-bh).toFixed(1)}px) scale(${s.toFixed(3)})`}if(u>bul.d){bul.e.remove();bul=null}}}}}
