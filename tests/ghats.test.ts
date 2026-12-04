import { describe, expect, it } from 'vitest';
import { D } from '../src/combat/difficulty.ts';
import { Encounter } from '../src/combat/encounter.ts';
import { Drowned, RISE_TIME } from '../src/foes/ghats/drowned.ts';
import { Boatwright, LampWisp, WISP_CAST } from '../src/foes/ghats/riverFoes.ts';
import { TollTaker } from '../src/foes/ghats/tollTaker.ts';
import { ASH_WAKE, Sleeper } from '../src/foes/hill/sleeper.ts';
import { HILL_ROAD } from '../src/world/regions/hillRoad.ts';
import type { Reach } from '../src/world/reach.ts';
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
    expect(gateDestination('king', ['king', 'river'])).toBe('ghats');
    expect(gateDestination('river', ['king', 'river'])).toBe('hill-road');
    expect(gateDestination('river', ['king', 'river', 'hours'])).toBe('hill-road');
    expect(gateDestination('hours', ['king', 'river'])).toBe('hours');
    expect(gateDestination('hours', ['king', 'river', 'hours'])).toBe('hub');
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
    const passage = reach.exits.find(exit => exit.to.reach === 'lamp-banks')!;
    expect(passage.boss).toBeUndefined();
    // The western stone pier is the onward route. Its lamps and mooring posts leave the centre open.
    let west = { x: -7, z: -10, h: groundAt(reach, -7, -10)! };
    for (let z = -10.25; z >= -17; z -= .25) {
      west = walk(reach, west, pushOut(reach.blockers, -7, z));
      expect(west).toMatchObject({ x: -7, z, fell: false });
    }
    expect(exitAt(reach, west.x, west.z, () => false)).toBe(passage);
    const banks = GHATS.reaches[passage.to.reach];
    expect(groundAt(banks, passage.to.x, passage.to.z)).not.toBeNull();
    const quayPassage = banks.exits.find(exit => exit.to.reach === 'toll-quay')!;
    const quay = GHATS.reaches['toll-quay'];
    const ferry = quay.exits.find(exit => exit.boss === 'river')!;
    expect(groundAt(quay, (ferry.x0 + ferry.x1) / 2, (ferry.z0 + ferry.z1) / 2)).not.toBeNull();
    expect(exitAt(quay, ferry.to.x, ferry.to.z, () => false)).toBeNull();

    // The stairs, shallows, landing and ferry deck connect without a jump.
    let bankPoint = { x: 2, z: 4, h: groundAt(banks, 2, 4)! };
    for (let z = 3.75; z >= -47; z -= 0.25) {
      bankPoint = walk(banks, bankPoint, pushOut(banks.blockers, 2, z), false);
      expect(bankPoint.z).toBeCloseTo(z);
      expect(bankPoint.h).toBeCloseTo(groundAt(banks, 2, z)!);
    }
    expect(exitAt(banks, bankPoint.x, bankPoint.z, () => false)).toBe(quayPassage);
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

describe('the Lantern Walk encounters', () => {
  it('marks the original aim point, leaves time to move, and dies to the first hit', () => {
    const hero = new Motor(KHANDA);
    hero.revive(0, 0, 0);
    const wisp = new LampWisp(0, 8);
    const encounter = new Encounter(hero, [wisp]);
    let armed = false;
    for (let i = 0; i < 105; i++) {
      encounter.step(dt, 0, 0, []);
      const launch = encounter.ev.find(e => e.k === 'zone');
      if (launch?.k === 'zone') {
        expect(launch.foe).toBe(wisp);
        expect(launch.z.mode).toBe(WISP_CAST);
        expect(launch.z.x).toBeCloseTo(0);
        hero.x = 3;
        armed = true;
      }
    }
    expect(armed).toBe(true);
    expect(encounter.hp).toBe(D.hp);
    expect(wisp.struck(1, 1)).toBe(true);
  });

  it('offers a parryable oar sweep before the longer dodge-only thrust', () => {
    const hero = new Motor(KHANDA);
    hero.revive(0, 0, 0);
    const boatwright = new Boatwright(0, 4.8);
    const encounter = new Encounter(hero, [boatwright]);
    const cues = new Set<string>();
    for (let i = 0; i < 480; i++) {
      encounter.hp = D.hp;
      encounter.invuln = 1;
      encounter.step(dt, 0, 0, []);
      for (const e of encounter.ev) if (e.k === 'cue') cues.add(e.strike.kind);
    }
    expect(cues).toEqual(new Set(['white', 'red']));
  });
});

describe('the far-bank campaign', () => {
  it('has connected walking paths across the Toll Quay, landing steps and Sick-houses', () => {
    function downstream(reach: Reach, x: number, start: number, end: number) {
      let point = { x, z: start, h: groundAt(reach, x, start)! };
      for (let z = start - 0.25; z >= end; z -= 0.25) {
        const next = walk(reach, point, pushOut(reach.blockers, x, z), false);
        expect(next.fell).toBe(false);
        point = next;
        expect(point.z).toBeCloseTo(z);
      }
      return exitAt(reach, point.x, point.z, () => false);
    }
    expect(downstream(GHATS.reaches['toll-quay'], 2, 4, -41)?.boss).toBe('river');
    expect(downstream(HILL_ROAD.reaches['shore-steps'], 0, 5.5, -27)?.to.reach).toBe('sick-houses');
    expect(downstream(HILL_ROAD.reaches['sick-houses'], 0, 6, -40)?.boss).toBe('hours');
  });

  it('absorbs the breaking hit and only then exposes the Toll-taker', () => {
    const foe = new TollTaker(0, 0);
    const life = foe.life;
    for (const left of [2, 1, 0]) {
      expect(foe.struck(80, 1)).toBe(false);
      expect(foe.shield).toBe(left);
      expect(foe.life).toBe(life);
    }
    expect(foe.struck(80, 1)).toBe(true);
    const heavy = new TollTaker(0, 0);
    expect(heavy.struck(80, 2)).toBe(false);
    expect(heavy.shield).toBe(0);
    const parried = new TollTaker(0, 0);
    parried.parried();
    expect(parried.shield).toBe(0);
    expect(parried.life).toBe(life);
  });

  it('wakes the Sleeper from its cot and telegraphs its first ash burst', () => {
    const hero = new Motor(KHANDA);
    hero.revive(0, 0, 0);
    const sleeper = new Sleeper(0, 2);
    expect(sleeper.hittable).toBe(false);
    const enc = new Encounter(hero, [sleeper]);
    let cast = false;
    for (let i = 0; i < 130; i++) {
      enc.step(dt, 0, 0, []);
      if (enc.ev.some(e => e.k === 'zone' && e.z.mode === ASH_WAKE)) cast = true;
    }
    expect(sleeper.hittable).toBe(true);
    expect(cast).toBe(true);
    expect(enc.hp).toBeLessThan(D.hp);
  });
});
