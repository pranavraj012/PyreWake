// The test region (?region=test): two blocked-out reaches of plain boxes and ramps. Not art: it exists to prove the engine.
//  Reach a (the yard): stairs up to a plateau, a ramp up to a ledge, a hole west of the ledge (a fall), a shrine, a shut door in the
//  north wall, and an exit through the door to reach b.
//  Reach b (the hall beyond): a shrine, a pillar, and an exit back through the south doorway to reach a.
import type { Region, Reach } from '../reach.ts';

const WALL_H = 2.6;

const yard: Reach = {
  id: 'a',
  name: 'The yard',
  ground: [
    { kind: 'box', x0: -16, x1: 18, z0: -14, z1: 12, top: 0 },
    // the hole west of the ledge: walking off the ledge's west edge is a fall
    { kind: 'void', x0: -2, x1: 4, z0: -8, z1: -2 },
    { kind: 'box', x0: 4, x1: 10, z0: -8, z1: -2, top: 2.4 },
    // the ramp climbs west from the floor at x 16 to the ledge at x 10
    { kind: 'ramp', x0: 10, x1: 16, z0: -8, z1: -2, axis: 'x', from: 2.4, to: 0 },
    // stairs north, 0.3 m a step, to a plateau at 1.8
    ...[0, 1, 2, 3, 4, 5].map(i => ({ kind: 'box' as const, x0: -12, x1: -8, z0: 2 - 0.7 * (i + 1), z1: 2 - 0.7 * i, top: 0.3 * (i + 1) })),
    { kind: 'box', x0: -12, x1: -8, z0: -6, z1: -2.2, top: 1.8 },
  ],
  blockers: [
    { kind: 'box', x0: -17, x1: -16, z0: -15, z1: 12, h: WALL_H },
    { kind: 'box', x0: 18, x1: 19, z0: -15, z1: 12, h: WALL_H },
    { kind: 'box', x0: -17, x1: 19, z0: 12, z1: 13, h: WALL_H },
    { kind: 'box', x0: -17, x1: 19, z0: -15, z1: -14, h: WALL_H },
    // the north wall, with the door's gap at x -2..2
    { kind: 'box', x0: -16, x1: -2, z0: -13, z1: -11, h: WALL_H },
    { kind: 'box', x0: 2, x1: 18, z0: -13, z1: -11, h: WALL_H },
    { kind: 'circle', x: 6, z: 6, r: 0.7, h: 3 },
    { kind: 'box', x0: 7, x1: 9, z0: 0, z1: 2, h: 1 },
  ],
  entities: [
    { kind: 'shrine', id: 'a', x: -5, z: 6, name: 'The yard shrine' },
    { kind: 'door', id: 'a1', x0: -2, x1: 2, z0: -12.5, z1: -11.5, name: 'The door' },
    { kind: 'foe', id: 'm1', x: -9, z: 9, foe: 'mourner' },
  ],
  exits: [
    { id: 'to-b', x0: -1.6, x1: 1.6, z0: -12.9, z1: -11.1, needs: 'a1', to: { reach: 'b', x: 0, z: 6, yaw: Math.PI } },
  ],
};

const hall: Reach = {
  id: 'b',
  name: 'The hall beyond',
  ground: [{ kind: 'box', x0: -8, x1: 8, z0: -8, z1: 8, top: 0 }],
  blockers: [
    { kind: 'box', x0: -9, x1: 9, z0: -9, z1: -7, h: WALL_H },
    { kind: 'box', x0: -9, x1: -7, z0: -7, z1: 9, h: WALL_H },
    { kind: 'box', x0: 7, x1: 9, z0: -7, z1: 9, h: WALL_H },
    // the south wall, with the doorway at x -2..2
    { kind: 'box', x0: -9, x1: -2, z0: 7, z1: 9, h: WALL_H },
    { kind: 'box', x0: 2, x1: 9, z0: 7, z1: 9, h: WALL_H },
    { kind: 'circle', x: 3, z: 0, r: 0.8, h: 3 },
  ],
  entities: [{ kind: 'shrine', id: 'b', x: -4, z: -3, name: 'The hall shrine' }],
  exits: [
    { id: 'to-a', x0: -1.6, x1: 1.6, z0: 7.2, z1: 8.8, to: { reach: 'a', x: 0, z: -9.5, yaw: Math.PI } },
  ],
};

export const TEST_REGION: Region = {
  id: 'test',
  name: 'The test yard',
  start: { reach: 'a', x: 0, z: 8, yaw: Math.PI },
  reaches: { a: yard, b: hall },
};
