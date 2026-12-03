import { describe, expect, it } from 'vitest';
import { Encounter, type EncounterEvent } from '../src/combat/encounter.ts';
import { Motor, type Press } from '../src/player/motor.ts';
import { KHANDA } from '../src/weapons/khanda.ts';
import { D } from '../src/combat/difficulty.ts';
import { Gravedigger } from '../src/foes/ashfields/gravedigger.ts';
import { BURY, CUT, EXPOSED_BONUS, GRAVEDIGGER, HOLE, RIDE, STUCK, SWEEP, heroSink } from '../src/foes/ashfields/gravediggerMoves.ts';

const DT = 1 / 60;
const tap = (a: string): Press[] => [{ a, up: false }, { a, up: true }];
const count = (ev: EncounterEvent[], k: string) => ev.filter(e => e.k === k).length;

/** The hero at the origin facing +z, standing still; the Gravedigger at (0, z). */
function mk(z = 3.2) {
  const m = new Motor(KHANDA); m.x = 0; m.z = 0; m.yaw = 0; m.moveYaw = 0;
  const d = new Gravedigger(0, z), e = new Encounter(m, [d]);
  return { m, d, e };
}
function play(e: Encounter, secs: number, decide: (i: number) => Press[] = () => []): EncounterEvent[] {
  const ev: EncounterEvent[] = [];
  for (let i = 0; i < Math.round(secs * 60); i++) { e.step(DT, 0, 0, decide(i)); ev.push(...e.ev); }
  return ev;
}
/** Dodges the first strike of the attack he is in, at its start. */
function dodger(d: Gravedigger) {
  let fired = false;
  return () => { if (!fired && d.attack && d.mt >= d.strikes[0].t[0] - 0.12) { fired = true; return tap('dodge'); } return []; };
}

describe('gravedigger: each move lands on a still hero', () => {
  for (const [name, z] of [['sweep', 3.2], ['cut', 3.2], ['shovel', 6], ['heave', 3.2]] as const) {
    it(name, () => {
      const { d, e } = mk(z); d.next = name;
      const ev = play(e, 8);
      expect(count(ev, 'hurt')).toBeGreaterThan(0);
    });
  }
});

describe('gravedigger: each move can be answered', () => {
  it('parry the white sweep', () => {
    const { d, e } = mk(); d.next = 'sweep';
    let down = false, up = false;
    const ev = play(e, 2, () => {
      if (!down && d.attack && d.mt >= SWEEP.t[0] - 0.05) { down = true; return [{ a: 'guard', up: false }]; }
      if (down && !up && d.mt >= SWEEP.t[1] + 0.1) { up = true; return [{ a: 'guard', up: true }]; }
      return [];
    });
    expect(count(ev, 'parry')).toBe(1);
    expect(e.hp).toBe(D.hp);
  });
  it('dodge the sweep, the shovelful and the red cut', () => {
    for (const [name, z] of [['sweep', 3.2], ['shovel', 6], ['cut', 3.2]] as const) {
      const { d, e } = mk(z); d.next = name;
      const ev = play(e, 2.5, dodger(d));
      expect(count(ev, 'hurt'), name).toBe(0);
      expect(e.hp).toBe(D.hp);
    }
  });
  it('the shovelful does not reach inside 3 m, and blinds when it hits', () => {
    const near = mk(2.0); near.d.next = 'shovel';
    expect(count(play(near.e, 3), 'hurt')).toBe(0);
    const far = mk(6); far.d.next = 'shovel';
    play(far.e, 1.1);
    expect(far.d.blind).toBeGreaterThan(0.5);
    play(far.e, 1.2); expect(far.d.blind).toBe(0);
  });
});

describe('gravedigger: the grave and the stuck spade', () => {
  it('a missed Grave Cut digs a hole and exposes him for 1.2 s', () => {
    const { d, e } = mk(); d.next = 'cut';
    play(e, CUT.t[1] + 0.2, dodger(d));
    expect(d.holes.length).toBe(1);
    expect(d.mode).toBe('stuck');
    expect(d.open).toBeGreaterThan(STUCK - 0.2); expect(d.open).toBeLessThanOrEqual(STUCK);
    expect(d.helpless).toBe(true);
    const h = d.holes[0], s = d.spadeAt();
    expect(Math.hypot(h.x - s.x, h.z - s.z)).toBeLessThan(0.01);
    play(e, STUCK + 0.1);
    expect(d.open).toBe(0); expect(d.mode).not.toBe('stuck');
  });
  it('a Grave Cut that hits digs nothing', () => {
    const { d, e } = mk(); d.next = 'cut';
    const ev = play(e, 2.2);
    expect(count(ev, 'hurt')).toBe(1);
    expect(d.holes.length).toBe(0); expect(d.open).toBe(0);
  });
  it('a stuck spade takes bonus damage', () => {
    const { d, e } = mk(); d.next = 'cut';
    play(e, CUT.t[1] + 0.2, dodger(d));
    const before = d.life; d.struck(13, 1);
    expect(before - d.life).toBeCloseTo(13 * EXPOSED_BONUS, 5);
    d.open = 0; d.mode = 'idle';
    const b2 = d.life; d.struck(13, 3);
    expect(b2 - d.life).toBeCloseTo(13, 5);
    expect(d.stunT).toBe(0); // blows never stagger him
  });
  it('stepping in a hole trips once per cooldown, with no damage', () => {
    const { d, e } = mk(8); d.passive = true; d.dig(0, 0);
    const a = play(e, 1.5);
    expect(count(a, 'trip')).toBe(1); expect(count(a, 'hurt')).toBe(0); expect(e.hp).toBe(D.hp);
    const b = play(e, HOLE.tripCd + 0.5);
    expect(count(b, 'trip')).toBe(1);
  });
  it('a hero dodging over a hole is not tripped', () => {
    const { d, e } = mk(8); d.passive = true; d.dig(0, 0);
    const ev = play(e, 0.25, i => i === 0 ? tap('dodge') : []);
    expect(count(ev, 'trip')).toBe(0);
  });
  it('holes fill in and are capped', () => {
    const { d, e } = mk(8); d.passive = true;
    for (let i = 0; i < 12; i++) d.dig(5 + i, 5);
    expect(d.holes.length).toBe(HOLE.cap);
    play(e, HOLE.life + 1);
    expect(d.holes.length).toBe(0);
  });
  it('holes never block the hero', () => {
    const { d, e, m } = mk(8); d.passive = true; d.dig(0, 1.5);
    play(e, 1, i => i === 0 ? [] : []);
    e.step(DT, 0, 1, []);
    expect(e.m.blockers.every(b => !(Math.abs(b.x) < 0.01 && Math.abs(b.z - 1.5) < 0.01))).toBe(true);
    void m;
  });
});

describe('gravedigger: Bury', () => {
  it('the first Bury always lands, even through a dodge, and ends cleanly', () => {
    const { d, e, m } = mk(); d.next = 'heave';
    const ev = play(e, 6.6, dodger(d));
    expect(d.buries).toBe(1);
    expect(count(ev, 'hurt')).toBe(1);
    expect(e.hp).toBe(D.hp - BURY.dmg);
    expect(d.staging).toBeNull(); expect(d.holding).toBe(false); expect(d.mode).not.toBe('bury');
    expect(m.dead).toBe(false);
  });
  it('holds the hero at his feet and sinks him', () => {
    const { d, e, m } = mk(); d.next = 'heave';
    let held = false, deepest = 0;
    play(e, 4.4, () => { if (d.staging === 'bury' && d.stage > 0.5 && d.stage < BURY.free) { held = true; deepest = Math.max(deepest, d.sink); } return []; });
    expect(held).toBe(true); expect(deepest).toBeCloseTo(1, 1);
    expect(heroSink(0)).toBe(0); expect(heroSink(BURY.pit + 0.1)).toBeCloseTo(1, 2); expect(heroSink(BURY.len)).toBe(0);
    expect(Number.isFinite(m.x)).toBe(true);
  });
  it('the second Bury is dodgeable', () => {
    const { d, e } = mk(); d.buries = 1; d.next = 'heave';
    const ev = play(e, 3, dodger(d));
    expect(count(ev, 'hurt')).toBe(0); expect(d.staging).toBeNull(); expect(e.hp).toBe(D.hp);
  });
  it('mashing at least 6 times halves the damage; 5 does not', () => {
    for (const [n, hp] of [[6, D.hp - BURY.halved], [9, D.hp - BURY.halved], [5, D.hp - BURY.dmg]] as const) {
      const { d, e } = mk(); d.next = 'heave';
      let sent = 0, last = -1;
      play(e, 5, () => {
        if (d.staging === 'bury' && d.stage >= BURY.pit + 0.1 && d.stage < BURY.free - 0.1 && sent < n && d.stage - last > 0.15) { sent++; last = d.stage; return tap('attack'); }
        return [];
      });
      expect(sent).toBe(n);
      expect(e.hp, 'mashed ' + n).toBe(hp);
    }
  });
  it('presses before the pit do not count', () => {
    const { d, e } = mk(); d.next = 'heave';
    play(e, 5, () => d.staging === 'bury' && d.stage < BURY.pit - 0.1 ? tap('attack') : []);
    expect(d.mashes).toBe(0); expect(e.hp).toBe(D.hp - BURY.dmg);
  });
  it('ends if he is interrupted: no damage, the hero is free', () => {
    const { d, e, m } = mk(); d.next = 'heave';
    play(e, 2.8, () => d.staging === 'bury' && d.stage > 1.5 ? (d.interrupt(), []) : []);
    expect(d.staging).toBeNull(); expect(d.holding).toBe(false); d.passive = true;
    play(e, 3);
    expect(e.hp).toBe(D.hp);
    e.step(DT, 0, 1, []); expect(m.dead).toBe(false);
  });
  it('ends if the hero dies', () => {
    const { d, e, m } = mk(); d.next = 'heave'; e.hp = 10;
    play(e, 7);
    expect(m.dead).toBe(true); expect(d.staging).toBeNull(); expect(d.holding).toBe(false);
  });
});

describe('gravedigger: the ride (Into His Own Grave)', () => {
  it('only works while the spade is stuck', () => {
    const { d, e } = mk(); expect(d.ride()).toBe(false);
    d.next = 'cut'; play(e, 0.5);
    expect(d.ride()).toBe(false);
  });
  it('deals its damage at the hit, holds the hero and leaves him helpless', () => {
    const { d, e, m } = mk(); d.next = 'cut';
    play(e, CUT.t[1] + 0.2, dodger(d));
    expect(d.open).toBeGreaterThan(0); expect(d.ride()).toBe(true);
    expect(d.staging).toBe('ride'); expect(d.open).toBe(0); expect(d.helpless).toBe(true); expect(d.ride()).toBe(false);
    const life0 = d.life;
    play(e, RIDE.hit - 0.1); expect(d.life).toBe(life0); expect(d.holding).toBe(true);
    play(e, 0.2); expect(d.life).toBe(life0 - RIDE.dmg);
    play(e, RIDE.len - RIDE.hit + 0.1);
    expect(d.staging).toBeNull(); expect(d.holding).toBe(false); expect(e.hp).toBe(D.hp); expect(m.dead).toBe(false);
  });
  it('a killing ride drops Kauri and Pyre-iron once', () => {
    const { d, e } = mk(); d.next = 'cut';
    play(e, CUT.t[1] + 0.2, dodger(d));
    d.life = 20; d.ride();
    const ev = play(e, RIDE.hit + 0.2);
    expect(d.dead).toBe(true);
    expect(count(ev, 'foeDead')).toBe(1);
    const dead = ev.find(x => x.k === 'foeDead') as Extract<EncounterEvent, { k: 'foeDead' }>;
    expect(dead.kauri).toBe(GRAVEDIGGER.kauri); expect(dead.iron).toBe(2); expect(e.iron).toBe(2);
    expect(count(play(e, 2), 'foeDead')).toBe(0);
  });
  it('a killing blow drops iron too, and he shows a bar', () => {
    const { d, e } = mk(); d.life = 5;
    d.struck(13, 1); e.step(DT, 0, 0, []);
    expect(e.iron).toBe(2); // a kill outside the blow path is caught by the encounter's post-step sweep
    expect(d.bar).toEqual({ name: 'The Gravedigger', life: 0, max: GRAVEDIGGER.life });
  });
});

describe('gravedigger: tuning', () => {
  it('his life is about fourteen light blows, so a rusher needs 12 to 20 s (tools/analyseFoes.mjs)', () => {
    expect(GRAVEDIGGER.life).toBe(180);
    expect(Math.round(GRAVEDIGGER.life / 13)).toBe(14);
  });
});

describe('gravedigger: a long fight', () => {
  it('120 s against a bot runs without NaN or a stuck state', () => {
    const { d, e, m } = mk(); let s = 7; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    let dodgeAt = -1, modeSince = 0, prev = d.mode, worst = 0; const seen = new Set<string>();
    for (let i = 0; i < 120 * 60; i++) {
      const p: Press[] = [];
      for (const ev of e.ev) if (ev.k === 'cue' && rnd() < 0.7) dodgeAt = i + Math.round(Math.max(0.1, ev.lead - 0.12) * 60);
      if (dodgeAt === i) p.push(...tap('dodge'));
      if (m.state === 'free' && i % 40 === 0 && Math.hypot(d.x - m.x, d.z - m.z) < 3.3) p.push(...tap('attack'));
      e.hp = D.hp; d.life = Math.max(d.life, 30); // keep both of them up for the whole run
      e.step(DT, 0, 0, p);
      seen.add(d.mode);
      if (d.mode !== prev) { prev = d.mode; modeSince = i; }
      worst = Math.max(worst, (i - modeSince) * DT);
      for (const v of [d.x, d.z, d.yaw, d.life, m.x, m.z, d.open, d.blind, d.stage]) expect(Number.isFinite(v)).toBe(true);
      expect(d.holes.length).toBeLessThanOrEqual(HOLE.cap);
    }
    expect(worst).toBeLessThan(25); // passive-hero idling stays short; no mode sticks
    for (const k of ['sweep', 'cut', 'bury']) expect(seen.has(k), k).toBe(true);
  });
});
