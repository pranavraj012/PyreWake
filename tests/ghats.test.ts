import { describe, expect, it } from 'vitest';
import { D } from '../src/combat/difficulty.ts';
import { Encounter } from '../src/combat/encounter.ts';
import { Drowned, RISE_TIME } from '../src/foes/ghats/drowned.ts';
import { Motor } from '../src/player/motor.ts';
import { KHANDA } from '../src/weapons/khanda.ts';
import { gateDestination } from '../src/world/ferryPassage.ts';
import { groundAt, pushOut, walk } from '../src/world/ground.ts';
import { GHATS } from '../src/world/regions/ghats.ts';
import { Spawns } from '../src/world/spawns.ts';
import { exitAt } from '../src/world/travel.ts';

const reach = GHATS.reaches[GHATS.start.reach];
const dt = 1 / 60;

describe('the river road', () => {
  it('opens after the King and keeps the onward route for existing saves', () => {
    expect(gateDestination('king', [])).toBe('king');
    expect(gateDestination('king', ['king'])).toBe('ghats');
    expect(gateDestination('river', ['king'])).toBe('river');
    expect(gateDestination('king', ['king', 'river'])).toBe('hours');
  });

  it('can walk from the upper steps to the ferry and back up every riser', () => {
    const visit = (z: number) => ({ x: 3, z });
    let point = { ...visit(38), h: groundAt(reach, 3, 38)! };
    const step = (z: number) => {
      const destination = pushOut(reach.blockers, 3, z);
      point = walk(reach, point, destination, false);
      expect(point.z).toBeCloseTo(z);
      expect(point.h).toBeCloseTo(groundAt(reach, 3, z)!);
    };
    for (let z = 38; z >= -17; z -= 0.25) step(z);
    const boarding = exitAt(reach, point.x, point.z, () => false)!;
    expect(boarding.boss).toBe('river');
    expect(exitAt(reach, boarding.to.x, boarding.to.z, () => false)).toBeNull();
    for (let z = -17; z <= 39; z += 0.25) step(z);
    expect(exitAt(reach, point.x, point.z, () => false)?.to.region).toBe('ashfields');
  });
});

describe('the first Drowned', () => {
  it('waits under the water, rises in range and resets on a leash or a rest', () => {
    const hero = new Motor(KHANDA);
    hero.x = GHATS.start.x; hero.z = GHATS.start.z;
    const sp = new Spawns(hero, reach, new Set());
    const d = sp.list[0].foe as Drowned;
    sp.step(dt, 0, 0, []);
    expect(d.risen).toBe(0);
    expect(d.hittable).toBe(false);
    hero.x = d.x; hero.z = d.z + 6;
    for (let i = 0; i < 100; i++) sp.step(dt, 0, 0, []);
    expect(d.risen).toBe(RISE_TIME);
    expect(d.lockable).toBe(true);
    hero.z = 70; sp.step(dt, 0, 0, []);
    expect(d.risen).toBe(0);
    const killed = new Set(['ghats-first-drowned']);
    expect(new Spawns(hero, reach, killed).list).toHaveLength(0);
    killed.clear();
    expect(new Spawns(hero, reach, killed).list).toHaveLength(1);
  });

  it.each([false, true])('telegraphs the clutch and respects a timed dodge (dodge=%s)', dodge => {
    const hero = new Motor(KHANDA);
    hero.x = hero.z = 0;
    const foe = new Drowned(0, 1.3);
    const encounter = new Encounter(hero, [foe]);
    let heardCue = false, wasHeld = false, didDodge = false;
    for (let i = 0; i < 225; i++) {
      const attempt = dodge && !didDodge && foe.attacking && foe.mt > 0.83;
      encounter.step(dt, 0, 0, attempt ? [{ a: 'dodge', up: false }, { a: 'dodge', up: true }] : []);
      if (attempt) didDodge = true;
      if (encounter.ev.some(e => e.k === 'cue')) heardCue = true;
      if (foe.holding) wasHeld = true;
    }
    expect(heardCue).toBe(true);
    expect(wasHeld).toBe(!dodge);
    expect(encounter.hp).toBe(dodge ? D.hp : D.hp - 8);
    expect(foe.holding).toBe(false);
  });
});
