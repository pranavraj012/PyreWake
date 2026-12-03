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
];
const wardRoute = [
  floor(-6, 6, 1, 10, 0), floor(-10, 10, -18, 1, 0), ...flight(4, -18, 0, 6), floor(-7, 7, -42, -27, 1.92),
];
function rail(route: Rect[]): Blocker[] { return wallsAround(route, bounds(route, 2), 0, 1); }

const shore: Reach = {
  id: 'shore-steps', name: 'The Hill Road', ground: shoreRoute,
  blockers: rail([shoreRoute[0], { x0: -4, x1: 4, z0: -16, z1: -4 }, shoreRoute[shoreRoute.length - 1]]),
  entities: [],
  exits: [
    { id: 'back-to-ghats', x0: -3, x1: 3, z0: 8.2, z1: 10, to: { region: 'ghats', reach: 'toll-quay', x: 4, z: -37.5, yaw: 0 } },
    { id: 'to-sick-houses', x0: -3.5, x1: 3.5, z0: -27.9, z1: -26, to: { reach: 'sick-houses', x: 0, z: 6, yaw: Math.PI } },
  ],
};
const wards: Reach = {
  id: 'sick-houses', name: 'The Sick-houses', ground: wardRoute,
  blockers: [
    ...rail([wardRoute[0], wardRoute[1], { x0: -4, x1: 4, z0: -27, z1: -18 }, wardRoute[wardRoute.length - 1]]),
    post(-7.5, -2.4, 0.6),
    ...SICK_BEDS.filter(b => !b.sleeper).map(b => ({ kind: 'box' as const, x0: b.x - 0.45, x1: b.x + 0.45, z0: b.z - 0.95, z1: b.z + 0.95, h: 0 })),
    post(-4.95, -34.8, 0.62), post(4.95, -34.8, 0.62),
  ],
  entities: [
    { kind: 'shrine', id: 'hill-sick-house-shrine', x: -7.5, z: -2.4, name: 'Shrine of the Quiet Ward' },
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
