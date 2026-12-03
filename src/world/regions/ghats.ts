import type { Region, Slab } from '../reach.ts';
import { bounds, post, wallsAround } from './build.ts';

export const DROWNED_MARK = { x: 0.9, z: -4 };
export const FERRY = { x: 4.6, z: -18 };
export const STAIR_COUNT = 24;
export const RISER = 0.28;
export const TREAD = 1.25;
export const upper = { x0: -8, x1: 8, z0: 30, z1: 40 };
export const lower = { x0: -10, x1: 10, z0: -12, z1: 0 };
export const jetty = { x0: 1, x1: 5, z0: -18, z1: -12 };
const stairs = { x0: -8, x1: 8, z0: 0, z1: 30 };
const walk = [upper, stairs, lower, jetty];

const ground: Slab[] = [
  { ...upper, kind: 'box', top: STAIR_COUNT * RISER, unseen: true },
  { ...lower, kind: 'box', top: 0, unseen: true },
  { ...jetty, kind: 'box', top: 0.34, unseen: true },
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
      blockers: [...wallsAround(walk, bounds(walk, 2), 0, 1), post(-6.8, -5, 0.8)],
      entities: [
        { kind: 'shrine', id: 'ghats-waterline', x: -6.8, z: -5, name: 'Shrine of the Waterline' },
        { kind: 'foe', id: 'ghats-first-drowned', foe: 'drowned', ...DROWNED_MARK },
      ],
      exits: [
        { id: 'upper-road', x0: -8, x1: 8, z0: 38, z1: 40, to: { region: 'ashfields', reach: 'yard', x: 24, z: -212, yaw: 0 } },
        { id: 'board-ferry', x0: 1, x1: 5, z0: -18, z1: -16.5, boss: 'river', to: { reach: 'ferry-steps', x: 3, z: -14.2, yaw: 0 } },
      ],
    },
  },
};
