import type { Entity, Reach, Region, Slab } from '../reach.ts';
import { bounds, post, wallsAround, type Rect } from './build.ts';

export const EMBER_GATE = 'first-ember-gate';
export const EMBER_SHORTCUT = 'kiln-return-grate';

const mouthPath: Rect[] = [
  { x0: -8, x1: 8, z0: -35, z1: 10 },
  { x0: -19, x1: -8, z0: 0, z1: 8 },
];
const vaultPath: Rect[] = [
  { x0: -10, x1: 10, z0: -32, z1: 8 },
  { x0: -20, x1: -10, z0: -14, z1: -6 },
];
const floor = (path: Rect[]): Slab[] => path.map(rect => ({ ...rect, kind: 'box', top: 0, unseen: true }));
const edge = (path: Rect[]) => wallsAround(path, bounds(path, 2), 0, 1);
const foe = (id: string, kind: string, x: number, z: number): Entity => ({ kind: 'foe', id, foe: kind, x, z });

const mouth: Reach = {
  id: 'kiln-mouth', name: 'The Kiln Mouth',
  ground: floor(mouthPath),
  blockers: [...edge(mouthPath), post(0, -15, 2.3), post(5.8, -6, 0.65), post(-6.2, -22, 0.65), post(-4.8, 5.54, 0.64)],
  entities: [
    { kind: 'speak', id: 'ins:kiln-mouth', x: -4.8, z: 5.8, name: 'The kiln stone' },
    { kind: 'door', id: EMBER_SHORTCUT, x0: -11.2, x1: -10.4, z0: 0, z1: 8, openFrom: 'x-', name: 'Open the return grate' },
    foe('ember-mourner', 'mourner', -2.6, -6),
    foe('ember-wisp', 'lamp-wisp', 4.4, -19),
  ],
  exits: [
    { id: 'kiln-mouth-home', x0: -3.5, x1: 3.5, z0: 8.5, z1: 10, to: { region: 'hub', reach: 'pyre', x: 0, z: 23, yaw: Math.PI } },
    { id: 'kiln-vault', x0: -3.8, x1: 3.8, z0: -35, z1: -33.2, to: { reach: 'heart-vault', x: 0, z: 5, yaw: Math.PI } },
    { id: 'kiln-grate-up', x0: -19, x1: -17.5, z0: 1, z1: 7, needs: EMBER_SHORTCUT, to: { reach: 'heart-vault', x: -15.5, z: -10, yaw: Math.PI / 2 } },
  ],
};

const vault: Reach = {
  id: 'heart-vault', name: 'The Heart Vault',
  ground: floor(vaultPath),
  blockers: [...edge(vaultPath), post(5, 1, 0.7), post(-8.3, -22, 0.65), post(8.3, -22, 0.65), post(-5.8, 2.34, 0.64), post(4.6, -26.26, 0.64)],
  entities: [
    { kind: 'shrine', id: 'ember-heart-shrine', x: 5, z: 1, name: 'Shrine of the Heart Vault' },
    { kind: 'speak', id: 'ins:heart-vault', x: -5.8, z: 2.6, name: 'The first keeper’s tablet' },
    { kind: 'speak', id: 'ins:ember-gate', x: 4.6, z: -26, name: 'The heart of the pyre' },
    foe('ember-sleeper', 'sleeper', 4, -4.7),
    foe('ember-torch', 'torch-bearer', -4.7, -10),
    foe('ember-shrouded', 'shrouded', 4.2, -12),
  ],
  exits: [
    { id: 'vault-kiln', x0: -3.8, x1: 3.8, z0: 6.7, z1: 8, to: { reach: 'kiln-mouth', x: 0, z: -30, yaw: 0 } },
    { id: 'vault-kiln-grate', x0: -20, x1: -18, z0: -13, z1: -7, to: { reach: 'kiln-mouth', x: -14.5, z: 4, yaw: Math.PI / 2 } },
    { id: EMBER_GATE, x0: -3.5, x1: 3.5, z0: -32, z1: -30, boss: 'ember', to: { reach: 'heart-vault', x: 0, z: -25, yaw: 0 } },
  ],
};

export const INTO_PYRE: Region = {
  id: 'into-pyre', name: 'Into the Pyre', mood: 'ember',
  start: { reach: 'kiln-mouth', x: 0, z: 7, yaw: Math.PI },
  reaches: { 'kiln-mouth': mouth, 'heart-vault': vault },
};
