import type { Reach, Region, Slab } from '../reach.ts';
import { bounds, post, wallsAround } from './build.ts';

export const DROWNED_MARK = { x: 0.9, z: -4 };
export const FERRY = { x: 4.6, z: -18 };
export const LANDING_BOLLARDS = [{ x: 1.20, z: -16.43, h: .88 }, { x: 5.17, z: -16.63, h: .75 }];
export const WEST_PIER_BOWLS = [-9.5, -4.5].flatMap(x => [{ x, z: -12.6, s: 1.35 }, { x, z: -16.3, s: 1.15 }]);
export const STAIR_COUNT = 24;
export const RISER = 0.28;
export const TREAD = 1.25;
export const upper = { x0: -8, x1: 8, z0: 30, z1: 40 };
export const lower = { x0: -10, x1: 10, z0: -12, z1: 0 };
export const jetty = { x0: 1, x1: 5, z0: -18, z1: -12 };
const stairs = { x0: -8, x1: 8, z0: 0, z1: 30 };
const sidePier = { x0: -10, x1: -4, z0: -18, z1: -12 };
const walk = [upper, stairs, lower, jetty, sidePier];

export const LAMP_GROUND = [
  { x0: -4, x1: 4, z0: -8, z1: 8, top: 0.32 },
  { x0: -8, x1: 5, z0: -21, z1: -8, top: 0.055 },
  { x0: -3, x1: 6, z0: -28, z1: -21, top: 0.25 },
  { x0: -8, x1: 10, z0: -41, z1: -28, top: 0.22 },
  { x0: 1, x1: 7, z0: -48, z1: -41, top: 0.34 },
];
export const SHALLOWS_DROWNED = { x: -3.7, z: -18.3 };

const lampBanks: Reach = {
  id: 'lamp-banks', name: 'The Lantern Walk',
  ground: LAMP_GROUND.map(floor => ({ ...floor, kind: 'box', unseen: true })),
  blockers: [
    ...wallsAround(LAMP_GROUND, bounds(LAMP_GROUND, 2), 0, 1),
    post(-4.18, -4.3, 0.73), post(4.18, -4.3, 0.73), post(-5.8, -33.5, 0.75),
    post(-6.8, -37.2, 0.63), post(8, -37.2, 0.63),
    post(7.88, -36.34, .18), post(7.88, -38.12, .18),
  ],
  entities: [
    { kind: 'foe', id: 'ghats-wisp-gate', foe: 'lamp-wisp', x: 2, z: -13 },
    { kind: 'foe', id: 'ghats-drowned-shallows', foe: 'drowned', ...SHALLOWS_DROWNED },
    { kind: 'shrine', id: 'ghats-lantern-shrine', x: -5.8, z: -33.5, name: 'Shrine of the Last Lamp' },
    { kind: 'foe', id: 'ghats-boatwright', foe: 'boatwright', x: 4, z: -39.2 },
  ],
  exits: [
    { id: 'back-to-steps', x0: -4, x1: 4, z0: 6.5, z1: 8, to: { reach: 'ferry-steps', x: -7, z: -14.2, yaw: 0 } },
    { id: 'to-toll-quay', x0: 1, x1: 7, z0: -48, z1: -46.6, to: { reach: 'toll-quay', x: 0, z: 4, yaw: Math.PI } },
  ],
};

export const TOLL_GROUND = [
  { x0: -4, x1: 4, z0: -4, z1: 8, top: 0.39 },
  { x0: -10, x1: 10, z0: -15, z1: -4, top: 0.39 },
  { x0: -9, x1: 10, z0: -31, z1: -15, top: 0.32 },
  { x0: 1, x1: 7, z0: -42, z1: -31, top: 0.29 },
];
export const TOLL_TAKERS = ['ghats-toll-east', 'ghats-toll-west'] as const;
export const TOLL_COUNTER = { x: -6.65, z: -13.27, width: 2.44, depth: .96 };

const tollQuay: Reach = {
  id: 'toll-quay', name: 'The Toll Quay',
  ground: TOLL_GROUND.map(floor => ({ ...floor, kind: 'box', unseen: true })),
  blockers: [
    ...wallsAround(TOLL_GROUND, bounds(TOLL_GROUND, 2), 0, 1),
    post(-6.4, -8.4, 0.75), post(-4.5, -13.5, 0.56), post(4.5, -13.5, 0.56),
    { kind: 'box', x0: -9, x1: -2.35, z0: -16, z1: -14.2, h: 0 },
    { kind: 'box', x0: 2.35, x1: 10, z0: -16, z1: -14.2, h: 0 },
    { kind: 'box', x0: TOLL_COUNTER.x - TOLL_COUNTER.width / 2, x1: TOLL_COUNTER.x + TOLL_COUNTER.width / 2,
      z0: TOLL_COUNTER.z - .18 - TOLL_COUNTER.depth / 2, z1: TOLL_COUNTER.z - .18 + TOLL_COUNTER.depth / 2, h: 0 },
    post(-6.8, -26.5, 0.8), post(7.6, -24.5, 0.8),
  ],
  entities: [
    { kind: 'shrine', id: 'ghats-toll-shrine', x: -6.4, z: -8.4, name: 'Shrine of the Toll Quay' },
    { kind: 'foe', id: TOLL_TAKERS[0], foe: 'toll-taker', x: 3, z: -20 },
    { kind: 'foe', id: TOLL_TAKERS[1], foe: 'toll-taker', x: -4.8, z: -25.5 },
  ],
  exits: [
    { id: 'back-to-lanterns', x0: -4, x1: 4, z0: 6.5, z1: 8, to: { reach: 'lamp-banks', x: 4, z: -44.6, yaw: 0 } },
    { id: 'board-ferry', x0: 1, x1: 7, z0: -42, z1: -40.6, boss: 'river', to: { reach: 'toll-quay', x: 4, z: -37.5, yaw: 0 } },
  ],
};

const ground: Slab[] = [
  { ...upper, kind: 'box', top: STAIR_COUNT * RISER, unseen: true },
  { ...lower, kind: 'box', top: 0, unseen: true },
  { ...jetty, kind: 'box', top: 0.34, unseen: true },
  { ...sidePier, kind: 'box', top: 0.25 },
];
for (let i = 0; i < STAIR_COUNT; i++) {
  ground.push({ kind: 'box', x0: -8, x1: 8, z0: i * TREAD, z1: (i + 1) * TREAD, top: (i + 1) * RISER, unseen: true });
}

export const GHATS: Region = {
  id: 'ghats', name: 'The Ghats', mood: 'river',
  start: { reach: 'ferry-steps', x: -1.9, z: 28.2, yaw: Math.PI },
  reaches: {
    'ferry-steps': {
      id: 'ferry-steps', name: 'The Ferry Steps', ground,
      blockers: [...wallsAround(walk, bounds(walk, 2), 0, 1), post(-6.8, -5, 0.8),
        ...LANDING_BOLLARDS.map(({ x, z }) => post(x, z, .17)),
        ...WEST_PIER_BOWLS.map(({ x, z }) => post(x, z, .42))],
      entities: [
        { kind: 'shrine', id: 'ghats-waterline', x: -6.8, z: -5, name: 'Shrine of the Waterline' },
        { kind: 'foe', id: 'ghats-first-drowned', foe: 'drowned', ...DROWNED_MARK },
      ],
      props: WEST_PIER_BOWLS.map(bowl => ({ ...bowl, model: 'ashBowl', y: .391 })),
      exits: [
        { id: 'upper-road', x0: -8, x1: 8, z0: 38, z1: 40, to: { region: 'ashfields', reach: 'yard', x: 24, z: -212, yaw: 0 } },
        { id: 'to-lamp-banks', x0: -10, x1: -4, z0: -18, z1: -16.5, to: { reach: 'lamp-banks', x: 0, z: 4, yaw: Math.PI } },
      ],
    },
    'lamp-banks': lampBanks,
    'toll-quay': tollQuay,
  },
};
