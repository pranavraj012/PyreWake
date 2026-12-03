// Ammaji, the Ash-Reader: met at the Last Pyre from the start. Lore, name-beads turned in for a little more life, and a line once the King is burned.
import type { Person } from '../dialogue.ts';
import { AMMAJI as W } from '../peopleScript.ts';
import { BOSS } from '../../game/progress.ts';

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
          { text: W.replies.road, when: { not: { burned: BOSS.king } }, next: 'roadKing' },
          { text: W.replies.road, when: { all: [{ burned: BOSS.king }, { not: { burned: BOSS.ferryman } }] }, next: 'roadRiver' },
          { text: W.replies.road, when: { all: [{ burned: BOSS.ferryman }, { not: { burned: BOSS.sister } }] }, next: 'roadHours' },
          { text: W.replies.road, when: { all: [{ burned: BOSS.sister }, { not: { burned: BOSS.unburned } }] }, next: 'roadUnburned' },
          { text: W.replies.road, when: { burned: BOSS.unburned }, next: 'roadRest' },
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
      roadRest: { lines: W.roads.rest, next: 'hub' },
      beadsThanks: { lines: W.beadsThanks, next: 'hub' },
      kingWord: { lines: W.kingWord, voice: 'ammajiBreath', effects: [{ set: 'ammaji.kingWord' }], next: 'hub' },
    },
  },
};
