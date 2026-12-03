import type { Entity, Reach, Region, Slab } from '../reach.ts';
import { bounds, post, wallsAround, type Rect } from './build.ts';

export const STREET_HERALD = 'street-herald';
export const STREET_SHORTCUT = 'street-return-gate';
const floor = (x0: number, x1: number, z0: number, z1: number, top = 0): Slab => ({ kind: 'box', x0, x1, z0, z1, top, unseen: true });
const edge = (path: Rect[]) => wallsAround(path, bounds(path, 2), 0, 1);
const braziers = (x: number) => [-x, x].flatMap(side => [-4, -20, -43].map(z => post(side, z, 0.48)));
const foe = (id: string, kind: string, x: number, z: number): Entity => ({ kind: 'foe', id, foe: kind, x, z });
const cinderPath = [{ x0: -8, x1: 8, z0: -48, z1: 14 }, { x0: -21, x1: -8, z0: 0, z1: 8 }];
const marketPath = [{ x0: -12, x1: 12, z0: -52, z1: 10 }, { x0: 12, x1: 17, z0: -42, z1: -8 }];
const risePath = [{ x0: -13, x1: 13, z0: -56, z1: 10 }, { x0: -22, x1: -13, z0: -17, z1: -7 }];

const cinder: Reach = {
  id: 'cinder-gate', name: 'The Cinder Gate',
  ground: cinderPath.map(r => floor(r.x0, r.x1, r.z0, r.z1)),
  blockers: [...edge(cinderPath), ...braziers(6.8), post(5.6, 5, 0.85), { kind: 'box', x0: -7.4, x1: -5, z0: -24, z1: -21.7, h: 0 }],
  entities: [
    { kind: 'shrine', id: 'street-cinder-shrine', x: 5.6, z: 5, name: 'Shrine of the Cinder Gate' },
    { kind: 'speak', id: 'ins:street-gate', x: -5.5, z: 8, name: 'The names upon the gate' },
    { kind: 'door', id: STREET_SHORTCUT, x0: -11.4, x1: -10.6, z0: 0, z1: 8, openFrom: 'x-', name: 'Open the return gate' },
    { kind: 'pickup', id: 'street-cart-kauri', x: -6, z: -25.6, name: 'Kauri beneath the cart', give: { kauri: 90 } },
    foe('street-torch-first', 'torch-bearer', -3.5, -10), foe('street-torch-second', 'torch-bearer', 4, -25),
    foe('street-torch-west', 'torch-bearer', -3.8, -39), foe('street-torch-east', 'torch-bearer', 4, -40),
  ],
  exits: [
    { id: 'street-home', x0: -4, x1: 4, z0: 12, z1: 14, to: { region: 'hub', reach: 'pyre', x: 23.5, z: 0, yaw: -Math.PI / 2 } },
    { id: 'street-market', x0: -4, x1: 4, z0: -48, z1: -46.5, to: { reach: 'cloth-market', x: 0, z: 6, yaw: Math.PI } },
    { id: 'street-shortcut-up', x0: -21, x1: -18.5, z0: 1, z1: 7, needs: STREET_SHORTCUT, to: { reach: 'procession-rise', x: -17, z: -12, yaw: Math.PI / 2 } },
  ],
};
const arcade: Slab[] = [floor(12, 17, -34, -18, 1.2)];
for (let i = 0; i < 4; i++) {
  arcade.push(floor(12, 17, -12 - i * 2, -10 - i * 2, (i + 1) * 0.3));
  if (i < 3) arcade.push(floor(12, 17, -36 - i * 2, -34 - i * 2, (3 - i) * 0.3));
}
const market: Reach = {
  id: 'cloth-market', name: 'The Cloth Market',
  ground: [...marketPath.map(r => floor(r.x0, r.x1, r.z0, r.z1)), ...arcade],
  blockers: [...edge(marketPath), ...braziers(10.8), { kind: 'box', x0: -2.6, x1: 2.6, z0: -31, z1: -27, h: 0 }, post(-10, -19, 0.6), post(10, -19, 0.6)],
  entities: [
    { kind: 'speak', id: 'ins:street-market', x: -8.6, z: -5.5, name: 'A cloth merchant’s tablet' },
    { kind: 'pickup', id: 'street-arcade-bead', x: 14.7, z: -25, minH: 1, name: 'A name sewn into linen', give: { beads: 1 } },
    { kind: 'pickup', id: 'street-market-iron', x: -9.4, z: -35.5, name: 'Iron in the ruined stall', give: { iron: 2 } },
    { kind: 'pickup', id: 'street-market-kauri', x: -8.6, z: -44.8, name: 'A merchant’s Kauri', give: { kauri: 110 } },
    foe('street-shroud-first', 'shrouded', 0, -12), foe('street-shroud-market-west', 'shrouded', -4, -33),
    foe('street-shroud-market-east', 'shrouded', 4, -35), foe('street-wailer-market', 'wailer', 0, -40),
    foe('street-torch-market', 'torch-bearer', 8, -45),
  ],
  exits: [
    { id: 'street-back-to-cinder', x0: -4, x1: 4, z0: 8, z1: 10, to: { reach: 'cinder-gate', x: 0, z: -43, yaw: 0 } },
    { id: 'street-procession', x0: -4, x1: 4, z0: -52, z1: -50, to: { reach: 'procession-rise', x: 0, z: 6, yaw: Math.PI } },
  ],
};
const rise: Reach = {
  id: 'procession-rise', name: 'The Procession Rise',
  ground: risePath.map(r => floor(r.x0, r.x1, r.z0, r.z1)),
  blockers: [...edge(risePath), ...braziers(11.3), post(9, 0, 0.85), { kind: 'box', x0: 8.7, x1: 10.3, z0: -44, z1: -40, h: 0 }],
  entities: [
    { kind: 'shrine', id: 'street-procession-shrine', x: 9, z: 0, name: 'Shrine of the Last Procession' },
    { kind: 'speak', id: 'ins:street-procession', x: -8, z: -5, name: 'The procession roll' },
    { kind: 'pickup', id: 'street-return-iron', x: -18, z: -9.3, name: 'Iron beside the return gate', give: { iron: 2 } },
    { kind: 'pickup', id: 'street-bier-bead', x: 9.5, z: -45.5, name: 'A name beneath the bier', give: { beads: 1 } },
    foe('street-torch-rise', 'torch-bearer', -7, -19), foe('street-shroud-rise', 'shrouded', 7, -24),
    foe(STREET_HERALD, 'herald', 0, -36),
  ],
  exits: [
    { id: 'street-back-to-market', x0: -4, x1: 4, z0: 8, z1: 10, to: { reach: 'cloth-market', x: 0, z: -46, yaw: 0 } },
    { id: 'street-shortcut-home', x0: -22, x1: -19.5, z0: -15, z1: -9.5, to: { reach: 'cinder-gate', x: -16, z: 4, yaw: Math.PI / 2 } },
    { id: 'unburned-gate', x0: -3.5, x1: 3.5, z0: -56, z1: -53, boss: 'unburned', to: { reach: 'procession-rise', x: 0, z: -47, yaw: 0 } },
  ],
};

export const BURNING_STREET: Region = {
  id: 'burning-street', name: 'The Burning Street', mood: 'burning',
  start: { reach: 'cinder-gate', x: 0, z: 8, yaw: Math.PI },
  reaches: { 'cinder-gate': cinder, 'cloth-market': market, 'procession-rise': rise },
};
