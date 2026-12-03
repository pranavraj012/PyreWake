// Module E: the world engine, headless. Ground heights, walls, interact range, shrines, travel between reaches.
import { describe, it, expect, beforeEach } from 'vitest';
import { Motor } from '../src/player/motor.ts';
import { groundAt, pushOut, solids, walk, STEP, HERO_R } from '../src/world/ground.ts';
import { targetAt, INTERACT_RANGE } from '../src/world/interact.ts';
import { Streamer, exitAt, doorFlag } from '../src/world/travel.ts';
import { stepHero } from '../src/world/walk.ts';
import { restAt, drink, freshVitals, fall, respawn, FLASK_SHARE } from '../src/world/shrine.ts';
import { progress, fresh, replaceProgress, purchase, type Progress } from '../src/game/progress.ts';
import { TEST_REGION } from '../src/world/regions/test.ts';
import type { Reach } from '../src/world/reach.ts';

const yard = TEST_REGION.reaches.a;
const hall = TEST_REGION.reaches.b;
const noDoors = () => false;
const openDoors = () => true;

/** A fresh progress for each test: nothing from another test leaks. */
beforeEach(() => { replaceProgress(fresh() as Progress); });

describe('ground', () => {
  it('is flat floor on the yard and nothing off the reach', () => {
    expect(groundAt(yard, 0, 8)).toBe(0);
    expect(groundAt(yard, 100, 100)).toBeNull();
  });

  it('climbs the stairs one step at a time and tops out on the plateau', () => {
    expect(groundAt(yard, -10, 1.2)).toBeCloseTo(0.6);   // second-from-bottom step's top is 0.6
    expect(groundAt(yard, -10, -4)).toBeCloseTo(1.8);    // the plateau
  });

  it('gives the ledge its height and the ramp a slope between the ledge and the floor', () => {
    expect(groundAt(yard, 7, -5)).toBeCloseTo(2.4);
    expect(groundAt(yard, 13, -5)).toBeCloseTo(2.4 * (16 - 13) / 6); // ramp, midway
    expect(groundAt(yard, 15.9, -5)).toBeGreaterThan(0);
  });

  it('is a hole over the pit west of the ledge', () => {
    expect(groundAt(yard, 0, -5)).toBeNull();
  });
});

describe('walking', () => {
  it('steps up a stair and refuses a rise above STEP', () => {
    const w = walk(yard, { x: -10, z: 2.5, h: 0 }, { x: -10, z: 1.9 }, false);
    expect(w.fell).toBe(false);
    expect(w.h).toBeCloseTo(0.3);
    // from the floor straight onto the ledge (2.4) is a wall, not a step
    const wall = walk(yard, { x: 3, z: -5, h: 0 }, { x: 5, z: -5 }, false);
    expect(wall.blocked).toBe(true);
    expect(wall.h).toBe(0);
    expect(STEP).toBeLessThan(2.4);
  });

  it('falls into a hole on foot and not in the air', () => {
    const fell = walk(yard, { x: 4.5, z: -5, h: 2.4 }, { x: 3.5, z: -5 }, false);
    expect(fell.fell).toBe(true);
    const flying = walk(yard, { x: 4.5, z: -5, h: 2.4 }, { x: 3.5, z: -5 }, true);
    expect(flying.fell).toBe(false);
  });

  it('pushes a body out of a pillar and a wall', () => {
    const bs = solids(yard, noDoors);
    const p = pushOut(bs, 6.4, 6, HERO_R);          // inside the pillar at (6, 6), r 0.7
    expect(Math.hypot(p.x - 6, p.z - 6)).toBeGreaterThanOrEqual(0.7 + HERO_R - 1e-6);
    const q = pushOut(bs, 0, -12.2, HERO_R);        // in the north wall's gap: the door is shut, so the leaf stops it
    expect(q.z).toBeGreaterThan(-12.5 - HERO_R - 1e-6);
  });

  it('keeps a shut door as a solid and lets an open one through', () => {
    expect(solids(yard, noDoors).some(b => b.kind === 'box' && b.x0 === -2 && b.z0 === -12.5)).toBe(true);
    expect(solids(yard, openDoors).some(b => b.kind === 'box' && b.x0 === -2 && b.z0 === -12.5)).toBe(false);
  });
});

describe('the motor on the ground (headless)', () => {
  it('climbs the stairs to the plateau', () => {
    const m = new Motor(); m.arena = 400;
    m.x = -10; m.z = 4; m.yaw = Math.PI;
    const place = { reach: 'a', h: 0 };
    let fell = false, top = 0;
    for (let i = 0; i < 120; i++) {
      const s = stepHero(yard, place, m, 1 / 60, 0, -1, [], noDoors);
      fell ||= s.fell;
      top = Math.max(top, place.h);
    }
    expect(fell).toBe(false);
    expect(top).toBeCloseTo(1.8, 1);
  });

  it('walks off the ledge into the hole and reports a fall', () => {
    const m = new Motor(); m.arena = 400;
    m.x = 5; m.z = -5; m.yaw = -Math.PI / 2;
    const place = { reach: 'a', h: 2.4 };
    let fell = false;
    for (let i = 0; i < 240 && !fell; i++) fell = stepHero(yard, place, m, 1 / 60, -1, 0, [], noDoors).fell;
    expect(fell).toBe(true);
  });

  it('stops at a shut door and goes through an open one to the exit', () => {
    const m = new Motor(); m.arena = 400;
    m.x = 0; m.z = -9.5; m.yaw = Math.PI;
    const place = { reach: 'a', h: 0 };
    for (let i = 0; i < 240; i++) stepHero(yard, place, m, 1 / 60, 0, -1, [], noDoors);
    expect(m.z).toBeGreaterThan(-11.3);
    let exit = null;
    for (let i = 0; i < 240 && !exit; i++) exit = stepHero(yard, place, m, 1 / 60, 0, -1, [], openDoors).exit;
    expect(exit?.to.reach).toBe('b');
  });
});

describe('interact range', () => {
  it('finds the shrine within the range and nothing beyond it', () => {
    const shrine = yard.entities.find(e => e.kind === 'shrine')!;
    expect(INTERACT_RANGE).toBeCloseTo(1.6);
    expect(targetAt(yard, shrine.x + 1.2, shrine.z, noDoors)?.verb).toBe('Rest');
    expect(targetAt(yard, shrine.x + 2.5, shrine.z, noDoors)).toBeNull();
  });

  it('offers to open a shut door and not an open one', () => {
    expect(targetAt(yard, 0, -10.8, noDoors)?.verb).toBe('Open');
    expect(targetAt(yard, 0, -10.8, openDoors)).toBeNull();
  });
});

describe('shrines', () => {
  it('rest restores health and refills the flasks, and the place is remembered', () => {
    const v = freshVitals(progress.get());
    v.hp = 10;
    progress.change(p => { p.flasks.count = 0; });
    restAt(TEST_REGION, 'a', v);
    expect(v.hp).toBe(v.max);
    expect(progress.get().flasks.count).toBe(3);
    expect(progress.get().at).toEqual({ region: 'test', shrine: 'a' });
    expect(progress.get().shrines).toContain('a');
  });

  it('refills only the upgraded capacity after a flask is used', () => {
    progress.change(p => { p.kauri = 1000; });
    expect(purchase('flask').ok).toBe(true);
    const v = freshVitals(progress.get());
    v.hp = 1;
    expect(drink(v)).toBe(true);
    expect(progress.get().flasks.count).toBe(3);
    restAt(TEST_REGION, 'a', v);
    expect(progress.get().flasks.count).toBe(4);
  });

  it('a flask heals part of the life and uses one', () => {
    const v = freshVitals(progress.get());
    v.hp = 1;
    const before = progress.get().flasks.count;
    expect(drink(v)).toBe(true);
    expect(progress.get().flasks.count).toBe(before - 1);
    expect(v.hp).toBeCloseTo(1 + v.max * FLASK_SHARE, 3);
    v.hp = v.max;
    expect(drink(v)).toBe(false);
  });

  it('a fall leaves the kauri where you fell and wakes you at the last shrine', () => {
    progress.change(p => { p.kauri = 40; });
    const v = freshVitals(progress.get());
    restAt(TEST_REGION, 'b', v);
    const at = fall(TEST_REGION, 2, -2, v);
    expect(progress.get().kauri).toBe(0);
    expect(progress.get().dropped).toEqual({ region: 'test', x: 2, z: -2, kauri: 40 });
    expect(at).toEqual({ reach: 'b', x: -4, z: -3, yaw: Math.PI });
    expect(respawn(TEST_REGION, v).reach).toBe('b');
  });

  it('wakes at the region start when no shrine was rested at', () => {
    const v = freshVitals(progress.get());
    expect(respawn(TEST_REGION, v)).toEqual(TEST_REGION.start);
  });
});

describe('travel between reaches', () => {
  it('keeps at most two reaches loaded, never dropping the one the hero is in', () => {
    const loaded: string[] = [], gone: string[] = [];
    const s = new Streamer(2, id => loaded.push(id), id => gone.push(id));
    s.ensure('a', 'a');
    s.ensure('b', 'b');
    expect([...s.loaded]).toEqual(['a', 'b']);
    s.ensure('c', 'c');
    expect(s.loaded.length).toBe(2);
    expect(s.has('c')).toBe(true);
    expect(gone).toEqual(['a']);
  });

  it('an exit needs its door open, and a closed door is no exit', () => {
    expect(exitAt(yard, 0, -12, noDoors)).toBeNull();
    expect(exitAt(yard, 0, -12, openDoors)?.to.reach).toBe('b');
    expect(doorFlag('a1')).toBe('door:a1');
  });

  it('goes a -> b -> a through the region', () => {
    const r = TEST_REGION.reaches;
    expect(exitAt(r.a as Reach, 0, -12, id => id === 'a1')?.to.reach).toBe('b');
    expect(exitAt(r.b as Reach, 0, 8, noDoors)?.to.reach).toBe('a');
  });
});
