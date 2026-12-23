// Géographie partagée. Mètres. x = est, y = haut, z = sud (on part au sud, on vole vers -z = nord).
export const MAP_HALF = 4096;            // la carte couvre [-4096, 4096]²
export const START = { x: 0, z: 2520 };  // falaise de départ, regard vers -z
export const VOLCANOES = [               // x,z centre ; R rayon de base ; H hauteur ; rc rayon du cratère (lèvre) ; depth profondeur
  { x: -260, z: 1350, R: 430, H: 170, rc: 105, depth: 62 },
  { x: 520, z: 480, R: 500, H: 210, rc: 120, depth: 70 },
  { x: -640, z: -650, R: 520, H: 240, rc: 130, depth: 76 },
  { x: 420, z: -1300, R: 460, H: 195, rc: 110, depth: 66 },
  { x: -120, z: -2300, R: 760, H: 420, rc: 160, depth: 95 },
];
export const LAKE = { x: -430, z: 330, r: 215, rim: 330 }; // lac de cratère (maar), eau à LAKE.y (renseigné par world)
