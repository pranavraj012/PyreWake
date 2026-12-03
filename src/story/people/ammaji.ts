// Ammaji, the Ash-Reader: met at the Last Pyre from the start. Lore, name-beads turned in for a little more life, and a line once the King is burned.
import type { Cond, Person } from '../dialogue.ts';
import { AMMAJI as W } from '../peopleScript.ts';
import { EMBER_PREREQUISITES } from '../../world/emberPassage.ts';
import { BOSS } from '../../game/progress.ts';

const roadNodes = ['roadKing', 'roadRiver', 'roadHours', 'roadUnburned', 'roadEmber'] as const;
const priorRoads: Cond[] = [...EMBER_PREREQUISITES, BOSS.ember].map(burned => ({ burned }));

export const AMMAJI: Person = {
  id: 'ammaji',
  name: W.name,
  sub: W.sub,
  place: () => 'hub',
  entries: [
    { when: { all: [{ notFlag: 'ammaji.met' }, { burned: BOSS.king }] }, start: 'meetReturned' },
    { when: { notFlag: 'ammaji.met' }, start: 'meet' },
    { when: { all: [{ burned: BOSS.king }, { not: { burned: BOSS.ferryman } }, { notFlag: 'ammaji.kingWord' }] }, start: 'kingWord' },
    { when: { always: true }, start: 'hub' },
  ],
  conv: {
    nodes: {
      meet: { lines: W.meet, voice: 'ammajiBreath', effects: [{ set: 'ammaji.met' }, { beads: 1 }], next: 'hub' },
      meetReturned: { lines: W.meetReturned, voice: 'ammajiBreath', effects: [{ set: 'ammaji.met' }, { beads: 1 }], next: 'hub' },
      hub: {
        lines: W.hub, voice: 'ammajiBreath',
        choices: [
          ...roadNodes.map((next, i) => ({ text: W.replies.road, when: { all: [...priorRoads.slice(0, i), { not: priorRoads[i] }] }, next })),
          { text: W.replies.road, when: { all: priorRoads }, next: 'roadRest' },
          { text: W.replies.lore, next: 'lore' },
          { text: W.replies.beads, when: { count: 'beads', atLeast: 3 }, effects: [{ turnInBeads: true }], next: 'beadsThanks' },
          { text: W.replies.shop, effects: [{ shop: 'ammaji' }], next: null },
          { text: W.replies.leave, next: null },
        ],
      },
      lore: { lines: W.lore, next: 'hub' },
      roadKing: { lines: W.roads.king, next: 'hub' },
      roadRiver: { lines: W.roads.river, next: 'hub' },
      roadHours: { lines: W.roads.hours, next: 'hub' },
      roadUnburned: { lines: W.roads.unburned, next: 'hub' },
      roadEmber: { lines: W.roads.ember, next: 'hub' },
      roadRest: { lines: W.roads.rest, next: 'hub' },
      beadsThanks: { lines: W.beadsThanks, next: 'hub' },
      kingWord: { lines: W.kingWord, voice: 'ammajiBreath', effects: [{ set: 'ammaji.kingWord' }], next: 'hub' },
    },
  },
};
