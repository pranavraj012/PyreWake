import { place, type MomentPlan } from '../../dev/theatre.ts';
import type { Ember } from './ember.ts';
import { ECHO_CYCLE } from './moves.ts';

export const emberTheatre: MomentPlan = {
  what: { crown: 'echo of the Hanged King', crossing: 'echo of the Ferryman', vigil: 'echo of the Sister', procession: 'echo of the Unburned', eclipse: 'the exposed heart', quench: 'seal the heart', draw: 'drawn into the flame', turn: 'the names fall away', ending: 'the first dawn' },
  play(name, c) {
    const boss = c.sim as Ember, fight = c.fight;
    fight.passive = true;
    if (name === 'turn') { fight.bossHp = 1; fight.damage(2, 1, false, 0); fight.raise({ k: 'half' }); return; }
    if (!ECHO_CYCLE.some(echo => echo === name)) c.round2();
    place(c, 0, -4, 0, .25, -.8);
    if (name === 'ending') {
      fight.bossHp = 1;
      fight.damage(2, 1, false, 0);
      c.m.begin('finale');
    } else if (name === 'quench') {
      boss.set('vent');
      fight.damage(50, 1, false, 0, 'fire');
      boss.acceptReward(fight);
    } else if (name === 'draw') boss.seize('draw', fight);
    else boss.set(name);
  },
};
