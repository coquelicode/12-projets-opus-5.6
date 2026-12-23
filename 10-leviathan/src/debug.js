// planche de contrôle des modèles : node render.mjs avec ?models
import * as THREE from 'three';
import { U, V } from './common.js'; import { envMap } from './sky.js';
export function models(r, boat, beast, W, H) {
  const s = new THREE.Scene(), k = new THREE.DirectionalLight(0xfff0dd, 2.2), cam = new THREE.PerspectiveCamera(32, W / H, .05, 500); k.position.set(-3, 6, 5); s.add(k); U.uKey.value.setRGB(1, 1, .9); U.uAmb.value.setRGB(.5, .55, .6); U.uHaze.value = 0; s.environment = envMap(r).texture; s.background = new THREE.Color(.18, .2, .22); s.add(boat.root, beast.mesh);
  return f => { boat.root.visible = f < 6; beast.mesh.visible = f >= 6; boat.pose({ pos: V(), quat: new THREE.Quaternion(), lx: 0, lz: 0 }, { row: f * 1.6, lan: .6 }, f); beast.pose([V(0, 0, 0), V(-20, -2, 0), V(-40, 0, 5), V(-60, 2, -5), V(-90, 0, 0)], { jaw: f > 9 ? 1.0 : f % 2 ? .5 : .05, eye: 1, lid: 1 });
    const C = [[5, 2, 5, .3, .3, 0], [-3, 1.9, 1.1, 1.2, .5, 0], [.9, 1.3, 1.2, -.55, .75, 0], [2, .8, -2.2, -.4, .6, 0], [-.55, 1.1, 1.3, -.55, .95, 0], [-1.6, 1.3, .3, -.5, 1.0, 0], [14, 3, 17, 3, 0, 0], [24, 2, 8, 3, 0, 0], [6, 3, 8, 4, 1, 0], [30, 25, 60, -30, 0, 0], [15.5, -.6, .3, 4, -1.4, 0], [10.5, -1.5, 1.2, 2, -1.2, 0], [8.2, -1.3, 0, 0, -.9, 0], [13, 1.2, 7, 5, -1, 0]][f]; cam.position.set(C[0], C[1], C[2]); cam.lookAt(C[3], C[4], C[5]); s.updateMatrixWorld(true); r.setRenderTarget(null); r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace; r.clear(); r.render(s, cam); };
}
