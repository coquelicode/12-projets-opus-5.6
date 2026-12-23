// WORLD CONTRACT — metres, Y up, ground y=0. Every module imports these constants. Do not edit.
// The fortress' gate face looks toward +Z. The crowd comes from +Z and charges toward -Z.
export const L = {
  FPS: 24, FRAMES: 720, W: 1920, H: 804,
  // Bastille: 8 round towers, 2 columns x 4 rows, joined by curtain walls of the SAME height (continuous roof terrace)
  TOWER_R: 5.6,              // slight batter (wider base) allowed
  TOWER_X: 11.5,             // towers at x = +-11.5
  TOWER_Z: [-6, -27, -48, -69],
  TERRACE_Y: 26,             // walkable roof terrace
  PARAPET_Y: 28,             // top of merlons
  WALL_Z: -3,                // outer face of the front curtain wall (gate wall)
  WALL_X: 9.5,               // outer face of the side curtains at |x| = 9.5 .. (towers bulge past it)
  // Gate: arched passage through the front curtain, x in [-4.2, 4.2], y in [0, 10.5], from z=-3 to z=-13, opens on inner court
  GATE_W: 8.4, GATE_H: 10.5, PASSAGE_END_Z: -13,
  // Drawbridge: hinge at (0,0,-2.6). angle 0 = lowered (spans z -2.6 .. 11.4), PI/2 = raised, closing the gate
  BRIDGE_HINGE_Z: -2.6, BRIDGE_LEN: 14.0, BRIDGE_W: 8.4,
  // Fixed stone bridge (dormant) on arches from z=11.4 to z=16, x in [-5.2, 5.2]
  STONE_BRIDGE: { z0: 11.4, z1: 16, halfW: 5.2 },
  // Dry moat all around: between the walls and this outer rectangle. floor y = MOAT_Y
  MOAT_Y: -7, MOAT: { x: 33, zFront: 16, zBack: -92 },
  // Courtyard (Cour du Gouvernement): x in [-30,30], z in [16,76], cobbles, enclosed by low buildings / walls (<= 9 m)
  COURT: { x: 30, z0: 16, z1: 76 },
  // Avancee gate (timber/stone portal with its own small drawbridge chains), opening 5 m wide, 5.5 m high, at z=78
  AVANCEE_Z: 78,
  // Rue Saint-Antoine: axis x=0, z from 80 to 300, 16 m wide, 4-6 storey houses both sides
  STREET: { halfW: 8, z0: 80, z1: 300 },
  // Low dark door in the LEFT wall of the passage (x=-4.2), z in [-10.6,-8.2], 3 m high: leads to the spiral stair
  STAIR_DOOR: { x: -4.2, z0: -10.6, z1: -8.2, h: 3.0 },
  // Spiral stair = its own isolated set around the origin (module 'stairs', the rest of the world hidden). right-hand turning, climbs
  STAIR: { rNewel: .45, rPath: 1.95, rWall: 3.25, risePerRev: 4.5 },
  // Left front tower roof: stairhead opening (hero comes out walking to -Z) and a stone platform where the torch is raised
  STAIRHEAD: { x: -11.5, z: -3.0 }, PLATFORM: { x: -11.5, z: -8.6, y: 27.3 },
  // Paris rooftops fill everything else out to ~700 m
  CITY_R: 700,
};
