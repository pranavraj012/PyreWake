// Region 1, the Ashfields (module F, WP6): three reaches walked left to right (here, south to north), joined by paths, with the Great Banyan on the
// horizon over the King's court. One frame of coordinates (metres, x east, z south; the way on is -z) is shared by all three reaches, so a passage is
// continuous. Layout (docs/game/PHASE1.md):
//   hub gate -> (1) COLD PYRES -> (2) BANYAN ROAD -> (3) GRAVEDIGGER'S YARD -> court gate (boss)
//   Shrine A (reach 1, near the way in), Shrine B (reach 2, past the hounds' clearing), and the root-gate shortcut: from beyond Shrine B a path runs
//   back west and south to a gate in reach 1's north-west corner that opens only from its far side, and comes out near Shrine A.
// Props are set dressing (instanced models); `post` circles and wall boxes are what is solid. Foe markers start the foes of src/foes/ashfields.
import type { Blocker, Entity, Exit, Prop, Reach, Region, Slab } from '../reach.ts';
import { bounds, post, rng, row, wallsAround, type Rect } from './build.ts';

/** The Great Banyan stands here, on the axis of travel beyond the court (the King's court is under it), drawn in every reach. */
export const BANYAN = { x: 24, z: -300, s: 2.4 };
const banyan: Prop = { model: 'ashBanyan', x: BANYAN.x, z: BANYAN.z, s: BANYAN.s };

/** The door that is the root gate, by id. */
export const ROOT_GATE = 'rootgate';
/** The marker ids the page and the tests know. */
export const IDS = { shrineA: 'ash-a', shrineB: 'ash-b', lohar: 'lohar', kauriBowl: 'ash-kauri-bowl', nameBead: 'ash-name-bead', pyreIron: 'ash-pyre-iron' };

const slab = (r: Rect, top = 0, pad = 8): Slab => ({ kind: 'box', x0: r.x0 - pad, x1: r.x1 + pad, z0: r.z0 - pad, z1: r.z1 + pad, top });
const exit = (id: string, x0: number, x1: number, z0: number, z1: number, to: Exit['to'], more: Partial<Exit> = {}): Exit => ({ id, x0, x1, z0, z1, to, ...more });

// ------------------------------------------------------------------------------------------------ 1. the Cold Pyres
const PLAIN: Rect = { x0: -32, x1: 32, z0: -56, z1: 20 };
const P_WALK: Rect[] = [
  PLAIN,
  { x0: -6, x1: 6, z0: 20, z1: 24 },       // the way back to the hub
  { x0: 20, x1: 28, z0: -62, z1: -56 },    // the mouth of the Banyan Road
  { x0: -28, x1: -24, z0: -62, z1: -56 },  // the pocket of the root gate
];

function coldPyres(): Reach {
  const r = rng(101);
  // pyres: x, z, variant, scale. The largest (variant 1 at 1.8) has the Kauri bowl behind it; the collapsed one (variant 2) has the Name-bead on it.
  const pyres: [number, number, 0 | 1, number][] = [
    [-22, -4, 0, 1], [-10, -4, 1, 1], [10, -4, 0, 1], [22, -4, 1, 1],
    [-26, -18, 1, 1], [-14, -18, 0, 1], [0, -18, 1, 1], [14, -18, 1, 1], [26, -18, 0, 1],
    [-24, -31, 1, 1.8], [-8, -32, 0, 1], [6, -32, 1, 1], [20, -32, 0, 1],
    [-18, -46, 0, 1], [8, -46, 0, 1], [-6, -52, 1, 1],
  ];
  const props: Prop[] = [banyan];
  const blockers: Blocker[] = [];
  for (const [x, z, v, s] of pyres) {
    props.push({ model: `ashPyre${v}`, x, z, yaw: r() * 6.283, s });
    blockers.push(post(x, z, 1.9 * s));
    // an offering bowl at the foot of most pyres
    if (r() < 0.8) props.push({ model: 'ashBowl', x: x + (r() < 0.5 ? -1 : 1) * (2.5 * s + 0.4), z: z + (r() - 0.5) * 2, yaw: r() * 6.283 });
  }
  // the collapsed pyre the Name-bead lies on: ground to jump to, no wall
  props.push({ model: 'ashPyre2', x: -6, z: -40, yaw: 0.6 });
  props.push({ model: 'ashBowl', x: -24, z: -36.6 }); // the Kauri bowl, behind the largest pyre
  // cloth poles scattered between the rows (clear of the pyres)
  const clear = (x: number, z: number, d: number) => pyres.every(([px, pz, , s]) => Math.hypot(px - x, pz - z) > d + 1.9 * s) && Math.hypot(x + 6, z + 40) > 4;
  for (let i = 0, n = 0; i < 400 && n < 34; i++) {
    const x = -29 + r() * 58, z = -53 + r() * 68;
    if (!clear(x, z, 1.2) || Math.hypot(x, z - 16) < 4) continue;
    props.push({ model: 'ashPole', x, z, yaw: r() * 6.283 }); blockers.push(post(x, z, 0.22)); n++;
  }
  // a line of poles marking the lane mouth and the pocket of the gate
  props.push(...row(['ashPole'], 3, 18.6, -50, 18.6, -58, r, { jit: 0.2 }), ...row(['ashPole'], 3, 29.4, -50, 29.4, -58, r, { jit: 0.2 }));
  // the Banyan's own children: small heaps of bone-ash along the north wall
  props.push(...row(['ashEarth'], 5, -24, -55, 12, -55, r, { jit: 1.2, s: [0.6, 1] }));
  const entities: Entity[] = [
    { kind: 'shrine', id: IDS.shrineA, x: -9, z: 8, name: 'Shrine of the first fire' },
    { kind: 'speak', id: 'ins:pyres', x: 3.5, z: 12, name: 'An inscription' },
    { kind: 'speak', id: 'ins:cloth', x: -14, z: -10.5, name: 'A shroud on a pole' },
    { kind: 'speak', id: 'ins:bowl', x: 12.5, z: -6.5, name: 'An offering' },
    { kind: 'speak', id: 'ins:gate', x: -26, z: -55.4, name: 'The root-gate' },
    { kind: 'pickup', id: IDS.kauriBowl, x: -24, z: -36.6, name: 'The offering bowl', give: { kauri: 40 } },
    { kind: 'pickup', id: IDS.nameBead, x: -6, z: -40, name: 'A Name-bead', give: { beads: 1 }, minH: 0.9 },
    { kind: 'door', id: ROOT_GATE, x0: -27.6, x1: -24.4, z0: -59.4, z1: -58.6, name: 'The root-gate', openFrom: 'z-', model: ['ashGateClosed', 'ashGateOpen'] },
    // Mourners among the pyres, then a hound pair among the far ashes.
    { kind: 'foe', id: 'p-m1', x: 6, z: -12, foe: 'mourner' }, { kind: 'foe', id: 'p-m2', x: 9, z: -14, foe: 'mourner' },
    { kind: 'foe', id: 'p-m3', x: -18, z: -24, foe: 'mourner' }, { kind: 'foe', id: 'p-m4', x: -15, z: -26, foe: 'mourner' },
    { kind: 'foe', id: 'p-m5', x: 16, z: -26, foe: 'mourner' }, { kind: 'foe', id: 'p-m6', x: 19, z: -24, foe: 'mourner' },
    { kind: 'foe', id: 'p-m7', x: 0, z: -42, foe: 'mourner' }, { kind: 'foe', id: 'p-m9', x: -3, z: -39, foe: 'mourner' },
    { kind: 'foe', id: 'p-h1', x: 10, z: -42, foe: 'hound', pack: 'cold-pyres' },
    { kind: 'foe', id: 'p-h2', x: 13, z: -44, foe: 'hound', pack: 'cold-pyres' },
  ];
  for (const p of props) if (p.model === 'ashPole') blockers.push(post(p.x, p.z, 0.22));
  return {
    id: 'pyres', name: 'The Cold Pyres',
    ground: [
      slab(bounds(P_WALK), 0),
      // the Name-bead's pyre: a step up of a metre that wants a jump (walkable top, not drawn)
      { kind: 'box', x0: -7.6, x1: -4.4, z0: -41.6, z1: -38.4, top: 1.0, unseen: true },
    ],
    blockers: [...wallsAround(P_WALK, bounds(P_WALK, 4), 1.6), ...blockers, post(-9, 8, 1.1)],
    props, entities,
    exits: [
      exit('to-hub', -4, 4, 21.5, 23.5, { region: 'hub', reach: 'pyre', x: 0, z: -23.5, yaw: 0 }),
      exit('to-road', 20.5, 27.5, -61.6, -60.4, { reach: 'road', x: 24, z: -66, yaw: Math.PI }),
      exit('to-road-gate', -27.5, -24.5, -61.8, -61, { reach: 'road', x: -26, z: -66, yaw: Math.PI }, { needs: ROOT_GATE }),
    ],
  };
}

// ------------------------------------------------------------------------------------------------ 2. the Banyan Road
const LANE: Rect = { x0: 20, x1: 28, z0: -148, z1: -62 };
const R_WALK: Rect[] = [
  LANE,
  { x0: 6, x1: 42, z0: -132, z1: -100 },     // the clearing
  { x0: -30, x1: 20, z0: -142, z1: -134 },   // the shortcut, west along the north end
  { x0: -30, x1: -22, z0: -142, z1: -70 },   // the shortcut, south
  { x0: -28, x1: -24, z0: -70, z1: -62 },    // its pocket, under the gate
  { x0: 28, x1: 40, z0: -90, z1: -84 },      // the side path up the roots
  { x0: 40, x1: 46, z0: -98, z1: -78 },      // the ledge
];

function bayanRoad(): Reach {
  const r = rng(202);
  const props: Prop[] = [banyan];
  const blockers: Blocker[] = [];
  // the root tunnel: arches every 3.6 m down the lane, trunks on the banks
  for (let i = 0; i < 10; i++) props.push({ model: `ashArch${i % 2}`, x: 24, z: -68 - 3.6 * i, yaw: i % 2 ? Math.PI : 0 });
  // the clearing: a collapsed pyre, heaps, poles and bones, the hounds' ground
  props.push({ model: 'ashPyre2', x: 10, z: -105, yaw: 1.1 }, { model: 'ashPyre2', x: 38, z: -127, yaw: 2.4 }, { model: 'ashPyre1', x: 36, z: -104, yaw: 0.3 });
  blockers.push(post(10, -105, 1.5), post(38, -127, 1.5), post(36, -104, 1.9));
  props.push(...row(['ashEarth'], 4, 8, -128, 16, -128, r, { jit: 1, s: [0.7, 1.1] }), ...row(['ashGrave0', 'ashGrave1'], 3, 34, -118, 40, -112, r, { jit: 0.6 }));
  blockers.push(post(8, -128, 1.3), post(16, -128, 1.3), post(12, -128, 1.3));
  for (let i = 0, n = 0; i < 200 && n < 14; i++) {
    const x = 8 + r() * 32, z = -130 + r() * 28;
    if (Math.hypot(x - 24, z + 116) < 6) continue;
    props.push({ model: i % 3 ? 'ashPole' : 'ashBowl', x, z, yaw: r() * 6.283 }); if (i % 3) blockers.push(post(x, z, 0.22)); n++;
  }
  // along the shortcut: poles, bowls and a heap or two
  props.push(...row(['ashPole', 'ashBowl'], 8, -26, -138, 14, -138, r, { jit: 1.2 }), ...row(['ashPole', 'ashBowl', 'ashEarth'], 9, -26, -130, -26, -76, r, { jit: 1.6 }));
  // the ledge: a bowl and the cloth of a keeper, a pole
  props.push({ model: 'ashPole', x: 43, z: -94 }, { model: 'ashBowl', x: 44.4, z: -86 }, { model: 'ashPole', x: 44.6, z: -81 });
  blockers.push(post(43, -94, 0.22), post(44.6, -81, 0.22));
  const entities: Entity[] = [
    { kind: 'shrine', id: IDS.shrineB, x: 24, z: -137, name: 'Shrine of the hanging roots' },
    { kind: 'speak', id: 'ins:road', x: 21.8, z: -66.6, name: 'An inscription' },
    { kind: 'speak', id: 'ins:hounds', x: 12, z: -110, name: 'Heaped bones' },
    { kind: 'pickup', id: IDS.pyreIron, x: 44, z: -88, name: 'Pyre-iron', give: { iron: 1 }, minH: 2 },
    // the Hanging Ones: each anchored under a root of the tunnel
    { kind: 'foe', id: 'r-h1', x: 23.2, z: -72.5, foe: 'hanging' }, { kind: 'foe', id: 'r-h2', x: 24.9, z: -79, foe: 'hanging' },
    { kind: 'foe', id: 'r-h3', x: 23.3, z: -86, foe: 'hanging' }, { kind: 'foe', id: 'r-h4', x: 24.7, z: -93.5, foe: 'hanging' },
    // the pack of hounds in the clearing
    { kind: 'foe', id: 'r-d1', x: 20, z: -110, foe: 'hound', pack: 'p1' }, { kind: 'foe', id: 'r-d2', x: 28, z: -110, foe: 'hound', pack: 'p1' },
    { kind: 'foe', id: 'r-d3', x: 20, z: -122, foe: 'hound', pack: 'p1' }, { kind: 'foe', id: 'r-d4', x: 28, z: -122, foe: 'hound', pack: 'p1' },
  ];
  for (const p of props) if (p.model === 'ashPole') blockers.push(post(p.x, p.z, 0.22));
  return {
    id: 'road', name: 'The Banyan Road',
    ground: [
      slab(bounds(R_WALK), 0),
      // the way up the roots: a ramp to the ledge at 2.2 m
      { kind: 'ramp', x0: 30, x1: 40, z0: -90, z1: -84, axis: 'x', from: 0, to: 2.2 },
      { kind: 'box', x0: 40, x1: 46, z0: -98, z1: -78, top: 2.2 },
    ],
    blockers: [...wallsAround(R_WALK, bounds(R_WALK, 4), 2.6), ...blockers, post(24, -137, 1.1)],
    props, entities,
    exits: [
      exit('to-pyres', 20.5, 27.5, -63.6, -62.4, { reach: 'pyres', x: 24, z: -58.5, yaw: 0 }),
      // the shortcut's end: through to reach 1's pocket, on the far side of the gate
      exit('to-pyres-gate', -27.5, -24.5, -63.6, -62.4, { reach: 'pyres', x: -26, z: -60.2, yaw: 0 }),
      exit('to-yard', 20.5, 27.5, -147.6, -146.4, { reach: 'yard', x: 24, z: -152, yaw: Math.PI }),
    ],
  };
}

// ------------------------------------------------------------------------------------------------ 3. the Gravedigger's Yard
/** Where the elite stands, and the ring of poles that marks its ground. */
export const ELITE = { x: 24, z: -186, ring: 11 };
/** Lohar's pit. */
export const PIT = { x: 2, z: -172 };
const Y_WALK: Rect[] = [
  { x0: 20, x1: 28, z0: -160, z1: -148 },    // the mouth, from the road
  { x0: -6, x1: 54, z0: -216, z1: -160 },    // the yard
  { x0: 22, x1: 26, z0: -226, z1: -216 },    // the court gate
];

function yard(): Reach {
  const r = rng(303);
  const props: Prop[] = [banyan];
  const blockers: Blocker[] = [];
  // graves and heaps in rows round the edge of the yard, clear of the elite's ring
  const spots: [number, number][] = [];
  for (let i = 0; i < 7; i++) spots.push([-2 + i * 7.5, -164], [-2 + i * 7.5, -212]);
  for (let i = 0; i < 4; i++) spots.push([-2, -176 - i * 10], [50, -176 - i * 10]);
  spots.push([14, -200], [36, -170], [38, -204]);
  for (const [x, z] of spots) {
    if (Math.hypot(x - PIT.x, z - PIT.z) < 4) continue;
    const g = r() < 0.6;
    props.push({ model: g ? `ashGrave${Math.floor(r() * 2)}` : 'ashEarth', x: x + (r() - 0.5) * 2, z: z + (r() - 0.5) * 2, yaw: r() * 6.283 });
    blockers.push(post(x, z, 1.5));
  }
  // Lohar's pit
  props.push({ model: 'ashGrave1', x: PIT.x, z: PIT.z, yaw: 0.3 }, { model: 'ashEarth', x: PIT.x + 3.2, z: PIT.z + 1, yaw: 1 });
  blockers.push(post(PIT.x, PIT.z, 1.1), post(PIT.x + 3.2, PIT.z + 1, 1.3));
  // the elite's ground: a ring of poles with their strips
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * 6.283 + 0.2, x = ELITE.x + Math.sin(a) * ELITE.ring, z = ELITE.z + Math.cos(a) * ELITE.ring;
    props.push({ model: 'ashPole', x, z, yaw: a }); blockers.push(post(x, z, 0.22));
  }
  props.push({ model: 'ashEarth', x: ELITE.x, z: ELITE.z - 4.5, s: 0.8 }, { model: 'ashGrave0', x: ELITE.x - 3.5, z: ELITE.z + 3.5, yaw: 2 });
  blockers.push(post(ELITE.x, ELITE.z - 4.5, 1.1), post(ELITE.x - 3.5, ELITE.z + 3.5, 1.4));
  // the lantern poles by the court gate, and the gate itself (an open root-gate: the way is through)
  props.push({ model: 'ashPole', x: 19, z: -212 }, { model: 'ashBowl', x: 19, z: -212, y: 2.55 }, { model: 'ashPole', x: 29, z: -212 }, { model: 'ashBowl', x: 29, z: -212, y: 2.55 });
  props.push({ model: 'ashGateOpen', x: 24, z: -221 });
  blockers.push(post(19, -212, 0.22), post(29, -212, 0.22), post(22.68, -221, 0.5), post(25.32, -221, 0.5));
  blockers.push({ kind: 'box', x0: 22, x1: 22.4, z0: -221.4, z1: -220.6, h: 0 }, { kind: 'box', x0: 25.6, x1: 26, z0: -221.4, z1: -220.6, h: 0 });
  const entities: Entity[] = [
    { kind: 'speak', id: 'ins:yard', x: 24, z: -164, name: 'An inscription' },
    { kind: 'speak', id: 'ins:lamp', x: 20.6, z: -210, name: 'A lantern on a pole' },
    { kind: 'speak', id: 'ins:court', x: 27.4, z: -209, name: 'The court gate' },
    // Lohar, trapped in the pit until he is spoken to
    { kind: 'speak', id: IDS.lohar, x: PIT.x, z: PIT.z, name: 'Lohar', when: '!lohar.hub' },
    // HOOK (module D): the elite. The Gravedigger replaces this stand-in: change MAKERS.elite in src/world/spawns.ts, nothing here.
    { kind: 'foe', id: 'y-elite', x: ELITE.x, z: ELITE.z, foe: 'elite' },
    { kind: 'foe', id: 'y-m1', x: 6, z: -196, foe: 'mourner' }, { kind: 'foe', id: 'y-m2', x: 42, z: -172, foe: 'mourner' },
  ];
  for (const p of props) if (p.model === 'ashPole') blockers.push(post(p.x, p.z, 0.22));
  return {
    id: 'yard', name: "The Gravedigger's Yard",
    ground: [slab(bounds(Y_WALK), 0)],
    blockers: [...wallsAround(Y_WALK, bounds(Y_WALK, 4), 1.8), ...blockers],
    props, entities,
    exits: [
      exit('to-road', 20.5, 27.5, -149.6, -148.4, { reach: 'road', x: 24, z: -143, yaw: 0 }),
      // the boss gate: the King's fight, and back here after it
      exit('court-gate', 22.4, 25.6, -225.6, -224.4, { reach: 'yard', x: 24, z: -212, yaw: 0 }, { boss: 'king' }),
    ],
  };
}

export const ASHFIELDS: Region = {
  id: 'ashfields', name: 'The Ashfields', mood: 'ash',
  start: { reach: 'pyres', x: 0, z: 16, yaw: Math.PI },
  reaches: { pyres: coldPyres(), road: bayanRoad(), yard: yard() },
};
