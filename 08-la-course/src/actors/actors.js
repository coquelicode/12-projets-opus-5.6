// PERSONNAGES, TAXI, CIRCULATION, OBJETS QUI RÉAGISSENT (agent ACTEURS).
import * as THREE from 'three';import {createTaxi} from './coupe.js';import {createClient} from './client.js';import {createCars} from './cars.js';import {createCrowd} from './crowd.js';import {createProps} from './props.js';import {createGulls} from './gulls.js';import {actorMat} from './forge.js';
export function createActors(scene,G,env){const T=createTaxi(scene),C=createClient(T,G,env,scene),K=createCars(scene,G),mat=actorMat({envMapIntensity:.9}),P=createCrowd(scene,G,env,mat),O=createProps(scene,G,env,mat),M=createGulls(scene,G,env,mat);let porte=0;
 const api={taxi:T.group,clientHead:new THREE.Vector3(),parts:{T,C,K,P,O,M},
  update(dt,G,camera){T.update(dt,G,porte);porte=C.update(dt,G);api.clientHead.set(C.head[0],C.head[1],C.head[2]);K.update(dt,G);P.update(dt,G);O.update(dt,G);M.update(dt,G)},
  reset(){porte=0;T.reset();C.reset();K.reset();P.reset();O.reset();M.reset()}};
 api.reset();return api}
