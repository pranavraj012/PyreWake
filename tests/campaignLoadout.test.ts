import { afterEach, describe, expect, it } from 'vitest';
import { Fight } from '../src/combat/fight.ts';
import { King } from '../src/bosses/king/king.ts';
import { Brain } from '../src/bosses/king/brain.ts';
import { Motor, type Press } from '../src/player/motor.ts';
import { KHANDA } from '../src/weapons/khanda.ts';
import { campaignLoadout, watchCampaignMotor } from '../src/game/campaignLoadout.ts';
import { fresh, progress, replaceProgress } from '../src/game/progress.ts';

const tap = (a: string): Press[] => [{ a, up: false }, { a, up: true }];
const run = (f: Fight, action?: string) => {
  for (let i = 0; i < 150; i++) f.step(1 / 60, 0, 0, i === 0 && action ? tap(action) : []);
};
const upgraded = () => {
  const f = new Fight(new Motor({ ...KHANDA, damage: KHANDA.damage * 1.3 }), new King(), new Brain(),
    { maxHp: 150, heals: 5, heal: 67.5, rekindle: 75 });
  f.passive = true;
  f.m.revive(0, -2, Math.PI);
  return f;
};

describe('campaign fight stats', () => {
  it('uses upgraded maximum health, charges and healing through the real heal action', () => {
    const f = upgraded();
    expect(f.hp).toBe(150);
    expect(f.heals).toBe(5);
    f.hp = 105;
    run(f, 'heal');
    expect(f.hp).toBe(150);
    expect(f.heals).toBe(4);
    f.hp = 10;
    run(f, 'heal');
    expect(f.hp).toBe(77.5);
    expect(f.heals).toBe(3);
  });

  it('preserves upgraded refills through retry, phase two, and a new fight', () => {
    const f = upgraded();
    for (const reset of [() => f.reset(), () => f.beginRound2(), () => f.reset(), () => f.reset(true)]) {
      f.hp = 1; f.heals = 0;
      reset();
      expect(f.hp).toBe(150);
      expect(f.heals).toBe(5);
    }
  });

  it('rekindles with upgraded life and preserves the baseline fight defaults', () => {
    const f = upgraded();
    f.hp = 1;
    f.strikePlayer(10, false, 0, 'test');
    expect(f.hp).toBe(75);
    expect(f.flame).toBe(false);
    const baseline = new Fight(new Motor(), new King(), new Brain());
    expect([baseline.hp, baseline.heals]).toEqual([100, 4]);
    baseline.hp = 1;
    baseline.strikePlayer(10, false, 0, 'test');
    expect(baseline.hp).toBe(50);
  });

  it('applies the copied weapon damage to an actual swing without changing the shared weapon', () => {
    const original = KHANDA.damage, f = upgraded(), before = f.bossHp;
    run(f, 'attack');
    expect(before - f.bossHp).toBeCloseTo(original * 1.3);
    expect(KHANDA.damage).toBe(original);
  });
});

describe('saved campaign equipment', () => {
  afterEach(() => replaceProgress(fresh()));

  it('uses the saved blade level, equipped arts and flask capacity, leaving practice/replay neutral', () => {
    const p = fresh();
    p.weapon.level = 5; p.flags.lifeTenths = 5;
    p.flasks = { count: 1, capacity: 5, strength: 2 };
    p.equipped = ['brand', 'ashstep'];
    const loadout = campaignLoadout(p);
    const f = new Fight(new Motor(loadout.weapon), new King(), new Brain(), loadout.vitals);
    expect([f.hp, f.heals, f.healAmount, f.rekindleHp]).toEqual([150, 5, 67.5, 75]);
    expect(loadout.spells).toEqual(['brand', 'ashstep']);
    expect(loadout.weapon.damage).toBeCloseTo(KHANDA.damage * 1.3);
    const practice = campaignLoadout(null);
    expect(practice.weapon).toBe(KHANDA);
    expect(practice.spells).toBeUndefined();
    const replay = new Fight(new Motor(practice.weapon), new King(), new Brain(), practice.vitals);
    expect([replay.hp, replay.heals, replay.healAmount]).toEqual([100, 4, 45]);
  });

  it('updates exploration after purchases and spell selection without compounding blade damage', () => {
    replaceProgress(fresh());
    const m = new Motor(), stop = watchCampaignMotor(m);
    try {
      progress.change(p => { p.weapon.level = 4; p.equipped = ['brand', 'sunder']; });
      expect(m.weapon.damage).toBeCloseTo(KHANDA.damage * 1.24);
      expect(m.spells).toEqual(['brand', 'sunder']);
      progress.change(p => { p.kauri++; });
      expect(m.weapon.damage).toBeCloseTo(KHANDA.damage * 1.24);
      progress.change(p => { p.weapon.level = 5; p.equipped = ['ashfall', 'wheel']; });
      expect(m.weapon.damage).toBeCloseTo(KHANDA.damage * 1.3);
      expect(m.spells).toEqual(['ashfall', 'wheel']);
    } finally { stop(); }
  });
});
