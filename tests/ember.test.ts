import { describe, expect, it } from 'vitest';
import { Fight, type FightEvent } from '../src/combat/fight.ts';
import { Motor } from '../src/player/motor.ts';
import { Ember, DRAW, QUENCH } from '../src/bosses/ember/ember.ts';
import { EmberBrain } from '../src/bosses/ember/brain.ts';
import { EMBER_MOVES, ECHO_CYCLE } from '../src/bosses/ember/moves.ts';

function make() {
  const boss = new Ember();
  const fight = new Fight(new Motor(), boss, new EmberBrain());
  fight.m.revive(0, -1.6, Math.PI);
  fight.invuln = 0;
  fight.passive = true;
  return { boss, fight };
}

function run(fight: Fight, seconds: number) {
  const events: FightEvent[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    fight.step(1 / 60, 0, 0, []);
    events.push(...fight.ev);
  }
  return events;
}

function expose(fight: Fight, boss: Ember) {
  fight.beginRound2();
  boss.set('vent');
  fight.damage(50, 1, false, 0, 'blade');
  fight.damage(50, 1, false, 0, 'blade');
}

describe('the First Ember', () => {
  it('cycles through one attack per echo without spawning combat bodies', () => {
    const { boss, fight } = make();
    fight.passive = false;
    fight.hp = 1e6;
    for (let i = 0; i < 1500; i++) {
      fight.m.x = boss.x;
      fight.m.z = boss.z + 2.65;
      fight.step(1 / 60, 0, 0, []);
    }
    expect([...fight.brain.seen].slice(0, 4)).toEqual(ECHO_CYCLE);
    for (const { strike, duration } of Object.values(EMBER_MOVES)) {
      expect(strike.t[0] - strike.cue).toBeGreaterThanOrEqual(.60);
      expect(duration - strike.t[1]).toBeGreaterThanOrEqual(.58);
    }
    expect(boss.hx).toBe(boss.x);
    expect(boss.hz).toBe(boss.z);
  });

  it('recovers from a real guarded parry and holds a defeated kneel', () => {
    const { boss, fight } = make();
    boss.set('crown');
    fight.brain.seen.add('crown');
    run(fight, .9);
    fight.step(1 / 60, 0, 0, [{ a: 'guard', up: false }]);
    expect(run(fight, .8).some(e => e.k === 'parry')).toBe(true);
    expect(boss.mode).toBe('kneel');
    run(fight, 3);
    expect(boss.mode).toBe('idle');
    fight.beginRound2();
    fight.bossHp = 1;
    fight.damage(20, 1, false, 0);
    run(fight, 5);
    expect(boss.mode).toBe('kneel');
    expect(fight.phase).toBe('finish');
  });

  it('raises pressure by shortening the rest without changing authored cues', () => {
    const startSecond = (temper: number) => {
      const { boss, fight } = make();
      fight.brain.temper = temper;
      fight.passive = false;
      fight.invuln = 100;
      let cueAt = -1;
      for (let frame = 0; frame < 600; frame++) {
        fight.step(1 / 60, 0, 0, []);
        if (boss.mode === 'crown' && fight.ev.some(e => e.k === 'cue')) cueAt = boss.mt;
        if (boss.mode === 'crossing') return { frame, cueAt };
      }
      throw new Error('Second echo never began');
    };
    const [measured, fierce, relentless] = [0, 1, 2].map(startSecond);
    expect(measured.frame).toBeGreaterThan(fierce.frame);
    expect(fierce.frame).toBeGreaterThan(relentless.frame);
    expect(measured.cueAt).toBe(fierce.cueAt);
    expect(fierce.cueAt).toBe(relentless.cueAt);
  });

  it('anchors a ground tell at the cue through the impact', () => {
    const { boss, fight } = make();
    boss.set('vigil');
    fight.brain.seen.add('vigil');
    const events = run(fight, .52);
    expect(events.filter(e => e.k === 'zone')).toHaveLength(1);
    const mark = { ...boss.mark };
    fight.m.x += 5;
    expect(run(fight, 2).some(e => e.k === 'hurt')).toBe(false);
    expect(boss.mark).toEqual(mark);
  });

  it('the eclipse leaves a safe space at the heart and recovery follows the mark', () => {
    const safe = make(), outside = make();
    [safe, outside].forEach(({ boss, fight }) => {
      fight.beginRound2();
      fight.invuln = 0;
      fight.brain.seen.add('eclipse');
      boss.set('eclipse');
    });
    outside.fight.m.revive(0, 1, Math.PI);
    const held = run(safe.fight, 2.75);
    const exposed = run(outside.fight, 2.75);
    expect(held.some(e => e.k === 'hurt')).toBe(false);
    expect(exposed.filter(e => e.k === 'hurt')).toHaveLength(1);
    expect(safe.boss.mode).toBe('vent');
    expect(safe.fight.hazards).toHaveLength(0);
    safe.fight.damage(55, 1, false, 0, 'fire');
    expect(safe.boss.reward).toBe('quench');
  });

  it('opens an earned, finite, once-per-attempt quench window', () => {
    const { boss, fight } = make();
    expose(fight, boss);
    expect(boss.reward).toBe('quench');
    const hp = fight.bossHp;
    expect(boss.acceptReward(fight)).toBe(true);
    expect(boss.acceptReward(fight)).toBe(false);
    const events = run(fight, QUENCH.duration + .5);
    expect(events.filter(e => e.k === 'b' && e.e === 'quenchHit')).toHaveLength(1);
    expect(fight.bossHp).toBe(hp - QUENCH.damage);
    boss.set('vent');
    fight.damage(50, 1, false, 0, 'fire');
    expect(boss.reward).toBeNull();
    fight.reset();
    fight.m.revive(0, -1.6, Math.PI);
    boss.set('vent');
    fight.damage(50, 1, false, 0, 'fire');
    run(fight, QUENCH.window + .2);
    expect(boss.reward).toBeNull();
    expect(boss.staging).toBeNull();
  });

  it('defers lethal reward completion until the player steps clear', () => {
    const { boss, fight } = make();
    expose(fight, boss);
    expect(boss.acceptReward(fight)).toBe(true);
    fight.bossHp = 1;
    expect(run(fight, QUENCH.contact + .1).some(e => e.k === 'finish')).toBe(false);
    expect(fight.phase).toBe('finish');
    expect(run(fight, QUENCH.duration).filter(e => e.k === 'finish')).toHaveLength(1);
    expect(boss.staging).toBeNull();
    expect(Math.hypot(fight.m.x - boss.x, fight.m.z - boss.z)).toBeGreaterThan(boss.r + .7);
  });

  it('never opens a quench offer on a lethal hit or preserves one through defeat', () => {
    const { boss, fight } = make();
    fight.beginRound2();
    boss.set('vent');
    fight.bossHp = 1;
    fight.damage(10, 1, false, 0, 'fire');
    expect(boss.reward).toBeNull();
    fight.reset();
    fight.m.revive(0, -1.6, Math.PI);
    boss.set('vent');
    fight.damage(50, 1, false, 0, 'fire');
    expect(boss.reward).toBe('quench');
    fight.bossHp = 1;
    fight.damage(10, 1, false, 0, 'fire');
    expect(boss.reward).toBeNull();
    expect(boss.acceptReward(fight)).toBe(false);
  });

  it('grabs through the real red strike and impacts exactly once', () => {
    const { boss, fight } = make();
    fight.beginRound2();
    fight.invuln = 0;
    boss.set('draw');
    fight.brain.seen.add('draw');
    const hp = fight.hp;
    const events = run(fight, EMBER_MOVES.draw.duration + DRAW.duration + .4);
    expect(events.filter(e => e.k === 'hurt')).toHaveLength(1);
    expect(fight.hp).toBe(hp - DRAW.damage);
    expect(boss.staging).toBeNull();
  });

  it('never forces the grab and clears an interrupted stage on retry', () => {
    const { boss, fight } = make();
    fight.beginRound2();
    fight.invuln = 0;
    fight.m.revive(9, 0, Math.PI);
    boss.set('draw');
    expect(run(fight, 3).some(e => e.k === 'hurt')).toBe(false);
    boss.seize('draw', fight);
    run(fight, 1);
    fight.reset();
    expect(boss.staging).toBeNull();
    expect(boss.stage).toBe(0);
    expect(run(fight, 4).some(e => e.k === 'hurt')).toBe(false);
  });

  it('a lethal grab cannot revive the player or replay after the checkpoint', () => {
    const { boss, fight } = make();
    fight.beginRound2();
    fight.hp = 1;
    fight.flame = false;
    boss.seize('draw', fight);
    const events = run(fight, DRAW.duration + 1);
    expect(events.filter(e => e.k === 'dead')).toHaveLength(1);
    expect(events.filter(e => e.k === 'b' && e.e === 'drawImpact')).toHaveLength(1);
    expect(fight.m.dead).toBe(true);
    expect(boss.staging).toBeNull();
    run(fight, 5);
    expect(fight.m.dead).toBe(false);
    expect(fight.phase).toBe('r2');
    expect(boss.stage).toBe(0);
  });
});
