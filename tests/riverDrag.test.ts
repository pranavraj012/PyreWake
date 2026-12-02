// The Ferryman's drag as the page stages it (src/bosses/river/dragShot.ts): the scene starts at the hook, goes first person, and never outlives its hold.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Fight } from '../src/combat/fight.ts';
import { DRAG, DRAG_BEATS, River } from '../src/bosses/river/river.ts';
import { RiverBrain } from '../src/bosses/river/brain.ts';
import { Motor } from '../src/player/motor.ts';
import { dragSpec, dragWater } from '../src/bosses/river/dragShot.ts';
import { Moment } from '../src/game/moment.ts';

const DT = 1 / 60;
const finite = (v: THREE.Vector3) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);

function setup(gap = 2.4) {
  const f = new Fight(new Motor(), new River(), new RiverBrain()), R = f.boss as River;
  f.passive = true; f.invuln = 0; R.x = 0; R.z = -4; R.yaw = 0; f.m.x = 0; f.m.z = -4 + gap; f.m.yaw = Math.PI; f.brain.seen.add('dragDeep');
  return { f, R };
}

describe('the drag', () => {
  it('starts where the hook lands, pulls the hero in, holds the pose to the heave, and ends clean', () => {
    const { f, R } = setup(5);
    R.seize('drag', f);
    expect(R.held).toBe('drag'); expect(R.mode).toBe('dragDeep'); expect(R.mt).toBeGreaterThanOrEqual(DRAG_BEATS.hook);
    const modes = new Set<string>(); let z0 = f.m.z;
    for (let i = 0; i < 7 * 60 && R.held; i++) { f.step(DT, 0, 0, []); if (R.held) modes.add(R.mode); }
    expect(R.held).toBeNull();
    expect([...modes].sort()).toEqual(['dragDeep', 'haul']); // never the idle pose in between
    expect(R.mode).toBe('idle'); expect(f.invuln).toBeGreaterThan(0.5);
    expect(Math.abs(f.m.z - (-4 + DRAG_BEATS.reach))).toBeLessThan(0.01); expect(f.m.z).toBeLessThan(z0);
  });
  it('takes any hero state: a jump in the air is cut short, the hero is staggered at the floor', () => {
    const { f, R } = setup(3);
    f.m.begin('jump'); for (let i = 0; i < 20; i++) f.step(DT, 0, 0, []);
    R.seize('drag', f); expect(f.m.clip?.name).toBe('hurt'); f.step(DT, 0, 0, []);
    expect(f.m.y).toBe(0);
  });
  it('is over the moment the boss is made to do something else, or the hero dies; a second connect is the same grab', () => {
    const a = setup(); a.R.seize('drag', a.f); for (let i = 0; i < 100; i++) a.f.step(DT, 0, 0, []);
    const s0 = a.R.stage; a.R.seize('drag', a.f); expect(a.R.stage).toBe(s0);
    a.R.set('reel'); a.f.step(DT, 0, 0, []); expect(a.R.held).toBeNull(); expect(a.R.staging).toBeNull();
    const b = setup(); b.R.seize('drag', b.f); for (let i = 0; i < 100; i++) b.f.step(DT, 0, 0, []);
    b.f.m.die(); b.f.step(DT, 0, 0, []); expect(b.R.held).toBeNull();
  });
  it('the shot is hard-cut letterboxed, goes first person for the grabbed part, and is finite throughout', () => {
    const { f, R } = setup(); R.seize('drag', f);
    const s = dragSpec(R, f.m), mo = new Moment(), c = new THREE.PerspectiveCamera(46, 16 / 9, 0.05, 200); mo.start(s);
    expect(mo.letterbox).toBe(true); let bad = 0, fpFrom = -1, fpTo = -1, minEye = 9, maxWater = 0;
    for (let i = 0; i < 7 * 60 && R.held; i++) {
      f.step(DT * mo.rate(R.stage), 0, 0, []); mo.camera(c, DT, R.stage, i * DT); if (!finite(c.position) || !Number.isFinite(c.fov)) bad++;
      if (mo.hideHero) { if (fpFrom < 0) fpFrom = R.stage; fpTo = R.stage; } minEye = Math.min(minEye, c.position.y); maxWater = Math.max(maxWater, dragWater(R.stage));
    }
    expect(bad).toBe(0); expect(fpFrom).toBeGreaterThanOrEqual(DRAG_BEATS.fp - 0.05); expect(fpFrom).toBeLessThan(DRAG_BEATS.fp + 0.1); expect(fpTo).toBeGreaterThan(DRAG.heave);
    expect(minEye).toBeGreaterThan(0.02); expect(minEye).toBeLessThan(0.3); expect(maxWater).toBe(1); // down on the bed, under the water
    expect(dragWater(0)).toBe(0); expect(dragWater(DRAG.end)).toBe(0);
  });
});
