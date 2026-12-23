// Capture image par image. node tools/capture.mjs --src index.html --out tmp/video --cuts "0.4-6,12-17.5" --part 0/3 [--ss 1.5]
// Une seule vraie partie du pilote automatique ; on n'enregistre que les images des plages demandées.
import {open} from './browser.mjs';import fs from 'fs';
const a=process.argv.slice(2),o={src:'index.html',out:'tmp/video',part:'0/1',ss:1,cuts:'0-10',q:96};for(let i=0;i<a.length;i+=2)o[a[i].slice(2)]=a[i+1];
const[pi,pn]=o.part.split('/').map(Number),cuts=o.cuts.split(',').map(c=>c.split('-').map(x=>Math.round(+x*60)));const list=[];let n=0;for(const[x,y]of cuts)for(let f=x;f<y;f++)list.push([f,n++]);
const mine=list.slice(Math.floor(n*pi/pn),Math.floor(n*(pi+1)/pn)),want=new Map(mine),last=mine.at(-1)[0];fs.mkdirSync(o.out,{recursive:true});
const{b,p}=await open(o.src,{w:1920,h:1080,q:'test=1&auto=1&pr='+o.ss,log:false});const cdp=await p.createCDPSession();const t0=Date.now();
try{await p.evaluate(()=>{const g=window.__game;g.restart();g.G.runs=1;g.G.introLen=3.4;g.setPilot(true)});let f=0;while(f<=last){let skip=0;while(f+skip<=last&&!want.has(f+skip)&&skip<240)skip++;
  if(skip){await p.evaluate(k=>{const g=window.__game;if(!g.frame())g.draw(0);for(let i=0;i<k;i++)g.advance(1/60,i>k-6||g.G.car.air)},skip);f+=skip;continue}
  await p.evaluate(()=>window.__game.advance(1/60,true));const r=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:+o.q,optimizeForSpeed:true});fs.writeFileSync(`${o.out}/${String(want.get(f)).padStart(5,'0')}.jpg`,Buffer.from(r.data,'base64'));f++}
 console.log('partie',o.part,mine.length,'images',((Date.now()-t0)/1000).toFixed(0)+' s')}finally{await b.close();process.exit(0)}
