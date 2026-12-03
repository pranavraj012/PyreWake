// The Gravedigger in the region (module D wiring): the yard's elite marker makes the real sim, the Encounter runs him with his elite hooks (hold, hurt,
// trip, drops), the ride press and the prompts, and a rest or a death puts him back. Headless.
import { beforeEach, describe, expect, it } from 'vitest';
import { Motor } from '../src/player/motor.ts';
import { KHANDA } from '../src/weapons/khanda.ts';
import { D } from '../src/combat/difficulty.ts';
import { fresh, replaceProgress, type Progress } from '../src/game/progress.ts';
import { solids } from '../src/world/ground.ts';
import { isDoorOpen } from '../src/world/interact.ts';
import { Spawns, ELITE_LIFE, RIDE_RANGE, MAKERS, resetFoe } from '../src/world/spawns.ts';
import { ASHFIELDS, ELITE } from '../src/world/regions/ashfields.ts';
import { Gravedigger, GRAVEDIGGER, BURY, HOLE, RIDE, STUCK } from '../src/foes/ashfields/index.ts';
import { CUT } from '../src/foes/ashfields/gravediggerMoves.ts';

beforeEach(() => { replaceProgress(fresh() as Progress); });

const yard = ASHFIELDS.reaches.yard;
const DT = 1 / 60;
type P = { a: string; up: boolean };
const tap = (a: string): P[] => [{ a, up: false }, { a, up: true }];

/** The hero stands 3.2 m north of the elite's home, facing him (south of it a heap and the wall box him in: see the stuck test). */
function stage(killed = new Set<string>()) {
  const m = new Motor(KHANDA); m.arena = 400; m.revive(ELITE.x, ELITE.z + 3.2, Math.PI);
  const sp = new Spawns(m, yard, killed, () => solids(yard, isDoorOpen));
  const g = sp.list.find(s => s.kind === 'elite')!.foe as Gravedigger;
  return { m, sp, g, killed };
}
function run(sp: Spawns, secs: number, press: (i: number) => P[] = () => [], mx = 0, mz = 0) {
  const ev: string[] = [];
  for (let i = 0; i < Math.round(secs * 60); i++) { sp.step(DT, mx, mz, press(i)); for (const e of sp.enc.ev) ev.push(e.k); }
  return ev;
}
const keepAlive = (sp: Spawns) => { sp.enc.hp = D.hp; };

describe('the Gravedigger in the yard', () => {
  it('the yard marker makes the real Gravedigger, with his life, and he wakes in his ring', () => {
    const { sp, g } = stage();
    expect(MAKERS.elite(1, 2, null)).toBeInstanceOf(Gravedigger);
    expect(g).toBeInstanceOf(Gravedigger); expect(g.life).toBe(ELITE_LIFE); expect(ELITE_LIFE).toBe(GRAVEDIGGER.life);
    run(sp, 0.2);
    expect(sp.list.find(s => s.kind === 'elite')!.awake).toBe(true);
    expect(sp.digger).toBe(g);
  });

  it('he can kill the hero', () => {
    const { m, sp, g } = stage();
    g.passive = false;
    let dead = false;
    for (let i = 0; i < 240 * 60 && !dead; i++) { sp.step(DT, 0, 0, []); dead = m.dead; }
    expect(dead).toBe(true);
  });

  it('the hero can kill him: Kauri and Pyre-iron drop, and the kill is remembered', () => {
    const { m, sp, g, killed } = stage();
    let iron = 0, kauri = 0, deadEvents = 0;
    for (let i = 0; i < 300 * 60 && !g.dead; i++) {
      keepAlive(sp);
      const near = Math.hypot(g.x - m.x, g.z - m.z) - g.r < 2.0;
      const mv = !near && m.state === 'free' ? 1 : 0, dx = g.x - m.x, dz = g.z - m.z, d = Math.hypot(dx, dz) || 1;
      sp.step(DT, mv * dx / d, mv * dz / d, near && m.state === 'free' && i % 30 === 0 ? tap('attack') : []);
      for (const e of sp.enc.ev) if (e.k === 'foeDead') { deadEvents++; kauri += e.kauri; iron += e.iron; }
    }
    expect(g.dead).toBe(true); expect(deadEvents).toBe(1);
    expect(kauri).toBe(GRAVEDIGGER.kauri); expect(iron).toBe(2); expect(sp.enc.iron).toBe(2);
    expect(killed.has('y-elite')).toBe(true);
    expect(new Spawns(m, yard, killed).list.some(s => s.kind === 'elite')).toBe(false);
  });
});

describe('the grab always lets the hero go', () => {
  const states: [string, (sp: Spawns, m: Motor, i: number) => P[]][] = [
    ['attacking', (_s, _m, i) => i % 20 === 0 ? tap('attack') : []],
    ['dodging', (_s, _m, i) => i % 25 === 0 ? tap('dodge') : []],
    ['jumping', (_s, _m, i) => i % 30 === 0 ? tap('jump') : []],
    ['guarding', (_s, _m, i) => i === 0 ? [{ a: 'guard', up: false }] : []],
    ['drinking the flask', (_s, _m, i) => i % 40 === 0 ? tap('heal') : []],
    ['casting', (_s, _m, i) => i % 40 === 0 ? tap('skill1') : []],
    ['staggered', (_s, m, i) => { if (i === 0) m.hurt(0, false); return []; }],
  ];
  for (const [name, press] of states) {
    it(`from ${name}: pinned in the pit, then free and able to walk`, () => {
      const { m, sp, g } = stage(); g.next = 'heave';
      let pinned = 0, grabs = 0; sp.onGrab = () => { grabs++; };
      for (let i = 0; i < 9 * 60; i++) {
        keepAlive(sp); sp.step(DT, 0, 0, press(sp, m, i));
        if (g.holding) pinned++;
        for (const v of [m.x, m.z, m.yaw]) expect(Number.isFinite(v)).toBe(true);
      }
      expect(grabs).toBe(1); expect(pinned).toBeGreaterThan(BURY.free * 60 * 0.9);
      expect(g.holding).toBe(false); expect(g.staging).toBeNull();
      // free: movement input moves the hero again
      for (let i = 0; i < 90; i++) { keepAlive(sp); g.passive = true; sp.step(DT, 1, 0, []); }
      const x0 = m.x; run(sp, 1, () => [], 1, 0);
      expect(m.x - x0).toBeGreaterThan(0.5);
      expect(m.dead).toBe(false);
    });
  }

  it('the pit shows a mash prompt, the mash halves the damage, and the grab hook fires once', () => {
    const { sp, g } = stage(); g.next = 'heave';
    let grabs = 0, prompt: ReturnType<Spawns['prompt']> = null, sent = 0;
    sp.onGrab = () => { grabs++; };
    const hp0 = sp.enc.hp;
    for (let i = 0; i < 8 * 60; i++) {
      const q = sp.prompt(); if (q && !prompt) prompt = q;
      const mash = g.staging === 'bury' && g.stage >= BURY.pit + 0.1 && g.stage < BURY.free - 0.1 && sent < 7 && i % 10 === 0;
      if (mash) sent++;
      sp.step(DT, 0, 0, mash ? tap('attack') : []);
    }
    expect(grabs).toBe(1); expect(prompt?.action).toBe('attack'); expect(prompt!.secs).toBeGreaterThan(1);
    expect(hp0 - sp.enc.hp).toBeCloseTo(BURY.halved, 3);
  });
});

describe('the reward press', () => {
  function stuck() {
    const s = stage(); s.g.next = 'cut';
    let offers = 0; s.sp.onRideOffer = () => { offers++; };
    // dodge the cut so it misses and sticks
    let fired = false;
    for (let i = 0; i < 6 * 60 && s.g.mode !== 'stuck'; i++) {
      const p = !fired && s.g.attack && s.g.mt >= CUT.t[0] - 0.12 ? (fired = true, tap('dodge')) : [];
      s.sp.step(DT, 0, 0, p);
    }
    return { ...s, offers: () => offers };
  }
  it('a missed cut offers the ride with a prompt; a jump press takes it; he is hurt and the hero is released', () => {
    const { m, sp, g, offers } = stuck();
    expect(g.mode).toBe('stuck'); expect(offers()).toBe(1);
    expect(Math.hypot(g.spadeAt().x - m.x, g.spadeAt().z - m.z)).toBeLessThan(RIDE_RANGE);
    expect(sp.prompt()).toMatchObject({ action: 'jump' });
    let rides = 0; sp.onRide = () => { rides++; };
    const life0 = g.life;
    sp.step(DT, 0, 0, tap('jump'));
    expect(rides).toBe(1); expect(g.staging).toBe('ride'); expect(sp.prompt()).toBeNull();
    let held = 0;
    for (let i = 0; i < (RIDE.len + 0.3) * 60; i++) { keepAlive(sp); sp.step(DT, 0, 0, []); if (g.holding) held++; }
    expect(held).toBeGreaterThan(RIDE.hit * 60);
    expect(life0 - g.life).toBeCloseTo(RIDE.dmg, 3);
    expect(g.holding).toBe(false); expect(m.dead).toBe(false);
  });
  it('no press, no ride: the spade pulls free after its window and the hero was never held', () => {
    const { sp, g } = stuck();
    run(sp, STUCK + 0.3);
    expect(g.mode).not.toBe('stuck'); expect(g.staging).toBeNull(); expect(g.holding).toBe(false);
  });
  it('a jump press far from the spade is only a jump', () => {
    const { m, sp, g } = stuck();
    m.x = g.spadeAt().x + RIDE_RANGE + 3;
    expect(sp.prompt()).toBeNull();
    sp.step(DT, 0, 0, tap('jump')); expect(g.staging).toBeNull();
  });
});

describe('the holes', () => {
  it('trip the hero (no damage), once per cooldown, and fill back in', () => {
    const { m, sp, g } = stage(); g.passive = true;
    g.dig(m.x, m.z);
    const a = run(sp, 1.2);
    expect(a.filter(k => k === 'trip').length).toBe(1); expect(a).not.toContain('hurt'); expect(sp.enc.hp).toBe(D.hp);
    run(sp, HOLE.life + 1);
    expect(g.holes.length).toBe(0);
    const b = run(sp, 1);
    expect(b).not.toContain('trip');
  });
});

describe('a rest or a death puts him back', () => {
  it('a new Spawns (a rest, a death, a reach re-entered) has him whole with no graves', () => {
    const { m, sp, g, killed } = stage();
    g.dig(1, 1); g.life = 10; g.buries = 2; g.open = 1;
    killed.clear();
    const again = new Spawns(m, yard, killed);
    const g2 = again.digger ?? again.list.find(s => s.kind === 'elite')!.foe as Gravedigger;
    expect(g2).not.toBe(g); expect(g2.life).toBe(GRAVEDIGGER.life); expect(g2.holes.length).toBe(0); expect(g2.buries).toBe(0);
    void sp;
  });
  it('the leash sends him home whole, graves gone, the first Bury owed again', () => {
    const { m, sp, g } = stage();
    run(sp, 0.2);
    g.dig(30, -180); g.life = 40; g.buries = 3; g.open = 1; g.mode = 'stuck'; g.x += 5;
    m.x = ELITE.x; m.z = ELITE.z + 100; // far off
    sp.step(DT, 0, 0, []);
    const s = sp.list.find(x => x.kind === 'elite')!;
    expect(s.awake).toBe(false);
    expect(g.life).toBe(GRAVEDIGGER.life); expect(g.holes.length).toBe(0); expect(g.buries).toBe(0); expect(g.open).toBe(0);
    expect(g.x).toBe(s.home.x); expect(g.z).toBe(s.home.z); expect(g.forcesGrab()).toBe(true); expect(g.mode).toBe('idle');
  });
  it('resetFoe clears a mid-Bury elite', () => {
    const { sp, g } = stage(); g.next = 'heave';
    run(sp, 3);
    expect(g.staging).toBe('bury');
    resetFoe(g, { x: ELITE.x, z: ELITE.z });
    expect(g.staging).toBeNull(); expect(g.holding).toBe(false); expect(g.life).toBe(GRAVEDIGGER.life);
  });
  it('a heap dead between him and a hero knocked back behind it: he walks round and closes to striking range', () => {
    const { m, sp, g } = stage();
    run(sp, 0.2);
    g.x = ELITE.x; g.z = ELITE.z - 2.6; // against the heap at (24, -190.5), r 1.1
    m.x = ELITE.x; m.z = ELITE.z - 11; // the hero, south of it, in line
    let close = -1;
    for (let i = 0; i < 10 * 60 && close < 0; i++) {
      keepAlive(sp); sp.step(DT, 0, 0, []);
      if (Math.hypot(g.x - m.x, g.z - m.z) - g.r < 3.2) close = i / 60;
    }
    expect(close).toBeGreaterThan(0); expect(close).toBeLessThan(10);
  });
  it('the hero dying mid-pit frees the sim; he is not left holding', () => {
    const { m, sp, g } = stage(); g.next = 'heave'; sp.enc.hp = 5;
    run(sp, 7);
    expect(m.dead).toBe(true); expect(g.holding).toBe(false); expect(g.staging).toBeNull();
  });
});
