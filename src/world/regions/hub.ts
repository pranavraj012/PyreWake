// The hub stub (module H): the Last Pyre, a small cremation ground. Five great pyres stand unlit in an arc (one is lit for each boss burned, read from
// progress), there is a shrine, Ammaji sits by it, Lohar stands at his anvil once freed, and the gate to the Ashfields lies north.
import type { Blocker, Entity, Prop, Reach, Region, Slab } from '../reach.ts';
import { bounds, post, rng, row, wallsAround, type Rect } from './build.ts';
import { BANYAN } from './ashfields.ts';

/** The five pyres, left to right, and the boss each one burns for (ids as progress.burned holds them). */
export const HUB_PYRES: { x: number; z: number; boss: string }[] = [
  { x: -17, z: -4, boss: 'king' }, { x: -10, z: -12, boss: 'river' }, { x: 0, z: -15, boss: 'hours' }, { x: 10, z: -12, boss: 'unburned' }, { x: 17, z: -4, boss: 'ember' },
];
export const HUB_IDS = { shrine: 'hub-pyre', ammaji: 'ammaji', lohar: 'lohar' };
export const HUB_WORK_AREAS = {
  forge: { x: -17.4, z: 2.2, width: 4.38, depth: 2.50 },
  anvil: { x: -14.9, z: -.05, width: 1.46, depth: .85 },
  ashTable: { x: 10.4, z: 2.56, width: 1.19, depth: .69 },
  restBench: { x: -5.19, z: 11.94, width: 3.32, depth: .86 },
};

const WALK: Rect[] = [
  { x0: -22, x1: 22, z0: -22, z1: 22 },
  { x0: -4, x1: 4, z0: -28, z1: -22 },   // the gate to the Ashfields
  { x0: -4, x1: 4, z0: 22, z1: 28 },   // south, into the first fire
  { x0: 22, x1: 28, z0: -4, z1: 4 },    // east, to the city procession
];

function lastPyre(): Reach {
  const r = rng(7);
  const S = 1.6;
  const props: Prop[] = [{ model: 'ashBanyan', x: 0, z: BANYAN.z, s: BANYAN.s }];
  const blockers: Blocker[] = [];
  const { forge, anvil, ashTable, restBench } = HUB_WORK_AREAS;
  const workSurfaces = [anvil, ashTable, restBench, { x: forge.x, z: forge.z - .16, width: 4.04, depth: 1.45 }];
  for (const { x, z, width, depth } of workSurfaces) {
    blockers.push({ kind: 'box', x0: x - width / 2, x1: x + width / 2, z0: z - depth / 2, z1: z + depth / 2, h: 0 });
  }
  // The open threshold remains walkable so the tools and the bellows can be inspected up close.
  for (const dx of [-2, 2]) for (const dz of [-.96, .96]) blockers.push(post(forge.x + dx, forge.z + dz, .21));
  blockers.push(post(forge.x + 1.60, forge.z + .50, .33));
  HUB_PYRES.forEach((p, i) => {
    props.push({ model: i % 2 ? 'ashPyre0' : 'ashPyre1', x: p.x, z: p.z, yaw: i * 1.3, s: S, lit: p.boss });
    blockers.push(post(p.x, p.z, 1.9 * S));
    props.push({ model: 'ashBowl', x: p.x + 1.2, z: p.z + 3.6 * S * 0.8, yaw: r() * 6.283 });
  });
  // a ring of poles and bowls about the ground, and a few graves of those who stayed
  props.push(...row(['ashPole'], 7, -19, 20.5, 19, 20.5, r, { jit: 0.5 }).filter(p => Math.abs(p.x) > 4), ...row(['ashPole'], 5, -19, 4, -19, 16, r, { jit: 0.6 }), ...row(['ashPole'], 5, 19, 4, 19, 16, r, { jit: 0.6 }));
  props.push(...row(['ashBowl'], 8, -16, 10, 16, 10, r, { jit: 1.2 }));
  props.push({ model: 'ashGrave0', x: -15, z: 12 }, { model: 'ashGrave1', x: 16, z: 14 }, { model: 'ashEarth', x: -17, z: 8 });
  blockers.push(post(-15, 12, 1.4), post(16, 14, 1.4), post(-17, 8, 1.3));
  for (const p of props) if (p.model === 'ashPole') blockers.push(post(p.x, p.z, 0.22));
  props.push({ model: 'ashGateOpen', x: 0, z: -25 });
  props.push({ model: 'ashGateOpen', x: 0, z: 25, yaw: Math.PI });
  blockers.push(post(-1.68, 25, 0.5), post(1.68, 25, 0.5));
  props.push({ model: 'ashGateOpen', x: 25, z: 0, yaw: Math.PI / 2 });
  props.push({ model: 'ashPole', x: 23, z: -3 }, { model: 'ashPole', x: 23, z: 3 });
  blockers.push(post(25, -1.68, 0.5), post(25, 1.68, 0.5));
  blockers.push(post(-1.68, -25, 0.5), post(1.68, -25, 0.5), { kind: 'box', x0: -4, x1: -2, z0: -25.4, z1: -24.6, h: 0 }, { kind: 'box', x0: 2, x1: 4, z0: -25.4, z1: -24.6, h: 0 });
  const entities: Entity[] = [
    { kind: 'shrine', id: HUB_IDS.shrine, x: -9, z: 6, name: 'The Last Pyre' },
    { kind: 'speak', id: HUB_IDS.ammaji, x: 9, z: 4, name: 'Ammaji' },
    { kind: 'speak', id: HUB_IDS.lohar, x: -13, z: -1, name: 'Lohar', when: 'lohar.hub' },
    { kind: 'speak', id: 'ins:pyresHub', x: 0, z: -6, name: 'The five pyres', when: '!campaign:complete' },
    { kind: 'speak', id: 'ins:ember-road', x: 3, z: 21, name: 'The first fire' },
    { kind: 'speak', id: 'ins:campaign-credits', x: 0, z: -6, name: 'The names remembered', when: 'campaign:complete' },
    { kind: 'speak', id: 'ins:street-road', x: 22, z: -2.8, name: 'The city road' },
  ];
  const ground: Slab[] = [{ kind: 'box', x0: -30, x1: 30, z0: -36, z1: 30, top: 0 }];
  return {
    id: 'pyre', name: 'The Last Pyre',
    ground,
    blockers: [...wallsAround(WALK, bounds(WALK, 4), 1.6), ...blockers, post(-9, 6, 1.1)],
    props, entities,
    exits: [
      { id: 'to-ashfields', x0: -3.5, x1: 3.5, z0: -27.5, z1: -26.5, to: { region: 'ashfields', reach: 'pyres', x: 0, z: 16, yaw: Math.PI } },
      { id: 'to-into-pyre', x0: -3.5, x1: 3.5, z0: 26.5, z1: 27.5, to: { region: 'into-pyre', reach: 'kiln-mouth', x: 0, z: 7, yaw: Math.PI } },
      { id: 'to-burning-street', x0: 26.5, x1: 27.5, z0: -3.5, z1: 3.5, to: { region: 'burning-street', reach: 'cinder-gate', x: 0, z: 8, yaw: Math.PI } },
    ],
  };
}

export const HUB: Region = {
  id: 'hub', name: 'The Last Pyre', mood: 'hub',
  start: { reach: 'pyre', x: 0, z: 14, yaw: Math.PI },
  reaches: { pyre: lastPyre() },
};
