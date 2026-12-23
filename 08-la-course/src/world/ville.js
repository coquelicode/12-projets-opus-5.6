// VILLE — basilique dorée, ville de fond, remontée (chaussée), grand escalier, gare et train.
import * as THREE from 'three';import {rng,smooth,damp} from '../core/math.js';import {soir,loin,MV} from './ville_mat.js';
import {basilique,colline} from './ville_basilique.js';import {villeDeFond,lointains,planter,arbresColline,trier} from './ville_fond.js';
import {remontee} from './ville_remontee.js';import {creerGare} from './ville_gare.js';import {creerTrain} from './ville_train.js';import {Lot} from './ville_outils.js';
export function createVille(scene,G,env){const V=new THREE.Group();V.name='ville';scene.add(V);
 const T=[],top=(n,f)=>{const t=performance.now(),r=f();T.push(n+' '+Math.round(performance.now()-t));return r};
 const bas=top('basilique',()=>basilique(V));const lc=new Lot(V,{name:'colline',alias:{terre:'pierreBlanche',calcaire:'pierreBlanche'}});const bandes=top('colline',()=>colline(lc));lc.fin();
 const fond=top('fond',()=>villeDeFond(V));top('lointains',()=>lointains(V));top('arbres',()=>planter(V,fond.arbres.concat(arbresColline(rng(31),bandes))));
 top('remontee',()=>remontee(V));const gare=top('gare',()=>creerGare(V));const train=top('train',()=>creerTrain(gare.g));
 if(typeof location!=='undefined'&&location.search.includes('test'))console.log('ville :',T.join(', '),'| maisons',fond.T.nb,'triangles tissu',fond.T.tris);
 const o={trainPos:train.trainPos,
  update(dt,G,camera){soir.value=smooth(.80,.97,G.progress);const p=camera.position,d=Math.hypot(p.x,p.z);bas.pres(d<205);loin.value=smooth(160,460,d);MV.orLoin.emissiveIntensity=.22+.75*loin.value;
   const dg=Math.hypot(p.x-240,p.z+190);gare.g.visible=dg<560&&p.z<98;gare.f.visible=gare.g.visible&&dg<430;trier(G,camera);if(gare.g.visible)gare.heure(G);train.update(dt,G,env)},
  reset(){soir.value=0;train.reset()}};
 return o}
