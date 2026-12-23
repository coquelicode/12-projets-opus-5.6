// FORTRESS (owner: fortress agent). Bastille, giant gate & drawbridge, chains, moat, tower tops. Public anchors: src/fortress/anchors.js
import * as THREE from 'three'; import { L } from './layout.js';
import { buildPorch } from './fortress/porch.js'; import { buildTorn } from './fortress/torn.js'; import { iron, stone, shared } from './fortress/stone.js'; import { buildWalls } from './fortress/walls.js'; import { buildGate } from './fortress/gate.js'; import { buildBridge } from './fortress/bridge.js'; import { buildChains } from './fortress/chains.js'; import { buildMoat } from './fortress/moat.js'; import { PLAN } from './fortress/plan.js'; import * as A from './fortress/anchors.js';
export * from './fortress/anchors.js'; export { PLAN };

export async function create(ctx) {
  const group = new THREE.Group(), W = buildWalls(group); W.iron = iron(); const IB = new THREE.Mesh(W.irons.build(), W.iron); IB.name = 'bars'; group.add(IB);
  buildGate(group, W); const bridge = buildBridge(group, W), chains = buildChains(group); buildMoat(group, W); buildPorch(group); const torn = buildTorn(group, stone('fresh', { tint: [.8, .76, .7] }));
  group.updateMatrixWorld(true); if (globalThis.FORT_STATS) { const T = {}; group.traverse(o => { if (o.isMesh) { const n = Math.round((o.geometry.index?.count ?? 0) / 3 * (o.isInstancedMesh ? o.count : 1)); T[o.name || '-'] = (T[o.name || '-'] || 0) + n; } }); console.log(JSON.stringify(T)); }
  // per-segment visibility. Light-tight cores stay (except the rear ones in T5: the low sun has to reach the gate through the inner court)
  const by = re => group.children.filter(o => re.test(o.name)); const all = by(/./);
  const REAR = by(/^(tower[123]|towerBlocks[123]|towerCrown[123]|towerRoof[123]|curtain|curtainBlocks|innerParapet|turrets|turretRoofs|bars|terraceRear)$/), IN = by(/^(vault|ribs|cobbles|passageDirt|gateWood|gateIron)$/), COURT = by(/^(courtFace|courtFloor)$/);
  for (const o of by(/^(deckIron|gateIron|gateBars|towerRoof\d|terrace|terraceRear|courtFloor|passageDirt|stoneBridgeDeck|turretRoofs|bars|vault|moatBlocks|moatFloor|stoneBridgeBlocks|gateBars)$/)) o.castShadow = false;
  const CAST = all.map(o => [o, o.castShadow]), NOCAST = { T1: /^(towerBlocks\d|curtainBlocks|gateBlocks|arms|innerParapet|turrets|stoneBridge)$/, T4: /^(cobbles|ribs|gateWood|arms|porch|porchIron|courtFace)$/, T5: /^(cobbles|ribs|arms)$/, T7: /^(towerBlocks\d|curtainBlocks|gateBlocks|arms|deckWood|chains|stoneBridge|courtFace)$/ };
  const off = l => { for (const o of l) o.visible = false; };
  const enter = shot => { for (const o of all) o.visible = true; W.coreRear.visible = true; W.lowCourt.visible = false; const s = shot.id?.slice(0, 2); if (s !== 'T5' && s !== 'T4') off(by(/^porch/));
    for (const [o, c] of CAST) o.castShadow = c && !(NOCAST[s]?.test(o.name));
    if (s === 'T1') off([...IN, ...COURT, ...by(/^(bars|gateBars|tufts|topBlocks|moatBlocks|arms|chains|torn|stoneBridgeBlocks)$/)]);
    else if (s === 'T2' || s === 'T3') off([...REAR, ...IN, ...COURT, ...by(/^tufts$/)]);
    else if (s === 'T4') { off([...REAR, ...COURT, ...by(/^(tufts|sentry|sentryRoof|topBlocks|terrace|towerRoof0)$/)]); W.coreRear.visible = false; W.lowCourt.visible = true; } // daylight bursts through the gate as the deck falls
    else if (s === 'T5') { off([...REAR, ...by(/^(courtFace|towerCrown0|gateCrown|arms|sentry|sentryRoof|topBlocks|terrace|towerRoof0|tufts|moatBlocks)$/)]); W.coreRear.visible = false; W.lowCourt.visible = true; }
    else if (s === 'T7') off(by(/^(gateBars|bars|cobbles|ribs|gateIron|gateWood|tufts|moatBlocks|torn)$/)); };
  const v = new THREE.Vector3();
  return { group, enter, plan: PLAN, anchors: A,
    update(time, c) {
      const s = time.shot, o = s.fortress?.bridge, t = s.seg || s.simTime ? time.st : s.f0 >= 480 ? 30 : 0; const a = o != null ? (typeof o === 'function' ? o(time) : o) : A.bridgeAngle(t); bridge.set(a, o != null ? 0 : A.bridgeTwist(t)); chains.update(o != null ? (a > 1 ? 0 : 30) : t); torn.update(t);
      { const f = s.id?.startsWith('T4') ? (.21 + .035 * Math.sin(t * 23) + .025 * Math.sin(t * 37.3)) : 0; shared.uFire.value.setRGB(f * 1.0, f * .47, f * .15); }
      // warm bounce of the sunlit cobbles inside the passage (sun low, along the axis)
      const l = c.light; v.set(...l.sunDir).normalize(); const open = v.z < 0 ? (W.lowCourt.visible ? 1 : 0) : Math.max(0, 1 - Math.sin(Math.max(0, a))); const e = l.sunIntensity * v.y * .16 * open, sk = .16 * l.skyIntensity;
      shared.uBounce.value.setRGB(l.sunColor[0] * e + l.skyHorizon[0] * sk, l.sunColor[1] * e * .88 + l.skyHorizon[1] * sk, l.sunColor[2] * e * .72 + l.skyHorizon[2] * sk);
    } };
}
