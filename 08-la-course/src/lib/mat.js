// MATIÈRES PARTAGÉES (agent RENDU). M('nom') renvoie toujours la même matière. Couleurs de sommets actives : la teinte vient du Batch.
// UV en MÈTRES. Textures calculées par tex.js ; le shader commun (env/chunks.js) ajoute les variations à grande échelle.
import * as THREE from 'three';import '../env/chunks.js';import {makeTex,hasTex} from './tex.js';
//  nom : [teinte, rugosité, métal, {défs du shader}, force du relief]
const D={platre:[0xffffff,1,0,{MAT_PLATRE:1},1],pierre:[0xe8dcc4,1,0,{},1.1],pierreBlanche:[0xf6f0e2,1,0,{MAT_VAR:.7},1],calcaire:[0xf3efe4,1,0,{MAT_TRI:1,MAT_VAR:.8},1.25],pave:[0xb9ab95,1,0,{MAT_SOL:1},1.1],dalle:[0xd9cdb6,1,0,{MAT_SOL:1},1],asphalte:[0x6b6a6c,1,0,{MAT_SOL:1,MAT_VAR:.8},1],tuile:[0xc8744a,1,0,{MAT_TUILE:1,MAT_VAR:.9},1],bois:[0xa87b4f,1,0,{MAT_VAR:.7},1],boisPeint:[0xffffff,1,0,{MAT_VAR:.45},1],metal:[0xffffff,1,.6,{MAT_VAR:.35},1],dore:[0xffc84a,1,1,{MAT_VAR:.3},1],verre:[0x27384a,1,.3,{MAT_VAR:.6},1],tissu:[0xffffff,1,0,{MAT_VAR:.35,MAT_TRANS:'1.1',MAT_SWAY:'.018'},.6],feuillage:[0xffffff,1,0,{MAT_TRI:1,MAT_VAR:.7,MAT_TRANS:'1.6',MAT_SWAY:'.022'},.8],terre:[0xffffff,1,0,{MAT_TRI:1},1],lisse:[0xffffff,.6],vernis:[0xffffff,.16],lumiere:[0xffffff,1]};
export const NOMS=Object.keys(D);const C={};
const glsl=v=>typeof v==='number'?(Number.isInteger(v)?v+'.':String(v)):v;
export function M(n){if(C[n])return C[n];const d=D[n]||D.platre;if(!D[n])n='platre';if(C[n])return C[n];
 const m=n==='lumiere'?new THREE.MeshBasicMaterial({color:d[0],vertexColors:true}):new THREE.MeshStandardMaterial({color:d[0],roughness:d[1],metalness:d[2]||0,vertexColors:true});
 if(hasTex(n)){const t=makeTex(n);m.map=t.map;m.normalMap=t.nr;t.map.repeat.set(1/t.T,1/t.T);t.nr.repeat.copy(t.map.repeat);m.normalScale.setScalar(d[4]);const q=Math.max(...t.moy);m.color.multiplyScalar(1/((t.moy[0]+t.moy[1]+t.moy[2])/3*.6+q*.4));
  m.defines.MATP=1;m.defines.MATT=glsl(t.T);m.defines.MAT_VAR='1.';for(const k in d[3])m.defines[k]=k==='MAT_VAR'?glsl(d[3][k]):d[3][k]}
 if(n==='tissu'||n==='feuillage')m.side=THREE.DoubleSide;if(n==='feuillage')m.alphaTest=.42;m.name=n;return C[n]=m}
