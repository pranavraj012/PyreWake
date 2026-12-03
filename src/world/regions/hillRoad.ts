import type { Blocker, Reach, Region, Slab } from '../reach.ts';
import { bounds, post, wallsAround, type Rect } from './build.ts';

type Floor = Extract<Slab, { kind: 'box' }>;
const floor = (x0: number, x1: number, z0: number, z1: number, top: number): Floor => ({
  kind: 'box', x0, x1, z0, z1, top, unseen: true,
});
function flight(halfWidth: number, foot: number, level: number, count: number): Floor[] {
  return Array.from({ length: count }, (_, i) => floor(
    -halfWidth, halfWidth, foot - (i + 1) * 1.5, foot - i * 1.5, level + (i + 1) * 0.32,
  ));
}

export const SICK_BEDS = [
  { x: -3.2, z: -5.5, sleeper: 'hill-sleeper-first' },
  { x: 3.2, z: -9.3, sleeper: 'hill-sleeper-middle' },
  { x: -3.2, z: -14.8, sleeper: 'hill-sleeper-last' },
  { x: 6.5, z: -5.6 }, { x: -6.5, z: -8 }, { x: 6.4, z: -13.8 }, { x: -6.8, z: -13.7 },
];
export const SICK_COT_HEIGHT = 0.46;

const shoreRoute = [
  floor(-7, 7, -4, 10, 0.32), ...flight(4, -4, 0.32, 8), floor(-7, 7, -28, -16, 2.88),
  floor(7, 12, -22, -17, 2.88),
];
const wardRoute = [
  floor(-6, 6, 1, 10, 0), floor(-10, 10, -18, 1, 0), ...flight(4, -18, 0, 6), floor(-7, 7, -42, -27, 1.92),
  floor(-12, -7, -36, -30, 1.92),
];
function rail(route: Rect[]): Blocker[] { return wallsAround(route, bounds(route, 2), 0, 1); }

const shore: Reach = {
  id: 'shore-steps', name: 'The Hill Road', ground: shoreRoute,
  blockers: [
    ...rail([shoreRoute[0], { x0: -4, x1: 4, z0: -16, z1: -4 }, ...shoreRoute.slice(-2)]),
    { kind: 'box', x0: 9.95, x1: 10.85, z0: -21.75, z1: -19.85, h: 0 },
  ],
  entities: [
    { kind: 'speak', id: 'ins:hill-ferry', x: -4.8, z: 2.8, name: 'Read the landing stone' },
    { kind: 'pickup', id: 'hill-overlook-kauri', x: 10.4, z: -19.5, name: 'A pilgrim’s Kauri', give: { kauri: 80 } },
  ],
  exits: [
    { id: 'back-to-ghats', x0: -3, x1: 3, z0: 8.2, z1: 10, to: { region: 'ghats', reach: 'toll-quay', x: 4, z: -37.5, yaw: 0 } },
    { id: 'to-sick-houses', x0: -3.5, x1: 3.5, z0: -27.9, z1: -26, to: { reach: 'sick-houses', x: 0, z: 6, yaw: Math.PI } },
  ],
};
const wards: Reach = {
  id: 'sick-houses', name: 'The Sick-houses', ground: wardRoute,
  blockers: [
    ...rail([wardRoute[0], wardRoute[1], { x0: -4, x1: 4, z0: -27, z1: -18 }, ...wardRoute.slice(-2)]),
    post(-7.5, -2.4, 0.6),
    ...SICK_BEDS.filter(b => !b.sleeper).map(b => ({ kind: 'box' as const, x0: b.x - 0.45, x1: b.x + 0.45, z0: b.z - 0.95, z1: b.z + 0.95, h: 0 })),
    post(-4.95, -34.8, 0.62), post(4.95, -34.8, 0.62),
    { kind: 'box', x0: -10.85, x1: -9.95, z0: -35.15, z1: -33.25, h: 0 },
  ],
  entities: [
    { kind: 'shrine', id: 'hill-sick-house-shrine', x: -7.5, z: -2.4, name: 'Shrine of the Quiet Ward' },
    { kind: 'speak', id: 'ins:hill-ward', x: 6.6, z: -2.5, name: 'Read the ward tablet' },
    { kind: 'speak', id: 'ins:hill-hours', x: 3.8, z: -36.5, name: 'Read the seven marks' },
    { kind: 'pickup', id: 'hill-ward-iron', x: 7.6, z: -10.9, name: 'A keeper’s iron', give: { iron: 2 } },
    { kind: 'pickup', id: 'hill-quiet-ward-bead', x: -10.4, z: -32.5, name: 'A name-bead in linen', give: { beads: 1 } },
    ...SICK_BEDS.flatMap(b => b.sleeper ? [{ kind: 'foe' as const, id: b.sleeper, foe: 'sleeper', x: b.x, z: b.z }] : []),
  ],
  exits: [
    { id: 'back-to-hill-road', x0: -4.5, x1: 4.5, z0: 8.2, z1: 10, to: { reach: 'shore-steps', x: 0, z: -22.3, yaw: 0 } },
    { id: 'waiting-house', x0: -2.9, x1: 2.9, z0: -42, z1: -39.4, boss: 'hours', to: { reach: 'sick-houses', x: 0, z: -31.7, yaw: 0 } },
  ],
};
export const HILL_ROAD: Region = {
  id: 'hill-road', name: 'The Hill Road', mood: 'hill',
  start: { reach: 'shore-steps', x: 0, z: 5.5, yaw: Math.PI },
  reaches: { 'shore-steps': shore, 'sick-houses': wards },
};
