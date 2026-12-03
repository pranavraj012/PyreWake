import { describe, expect, it } from 'vitest';
import { Herald, HERALD_CALL, Shrouded, TorchBearer, Wailer, WAIL } from '../src/foes/street/streetFoes.ts';
import { Encounter } from '../src/combat/encounter.ts';
import { Motor } from '../src/player/motor.ts';
import { KHANDA } from '../src/weapons/khanda.ts';
import type { FoeCtx } from '../src/foes/foe.ts';
import { Spawns } from '../src/world/spawns.ts';
import { BURNING_STREET } from '../src/world/regions/burningStreet.ts';

const dt = 1 / 60;
const ctx = (x = 0, z = 4): FoeCtx => ({ hx: x, hz: z, token: () => true });
const run = (foe: Wailer | Herald | Shrouded, seconds: number, c = ctx()) => { for (let i = 0; i < seconds / dt; i++) foe.step(dt, c); };

describe('the Burning Street foes', () => {
  it.each([{ name: 'Torch-bearer', Kind: TorchBearer }, { name: 'Herald', Kind: Herald }])('$name stays within its authored speed while recovering at close range', ({ Kind }) => {
    for (const delta of [1 / 60, 0.05]) for (const distance of [1.2, 2.5, 4]) {
      const foe = new Kind(0, 0); foe.cooldown = 2;
      const c = ctx(0, distance);
      for (let i = 0; i < 10; i++) {
        const before = { x: foe.x, z: foe.z }; foe.step(delta, c);
        expect(Math.hypot(foe.x - before.x, foe.z - before.z)).toBeLessThanOrEqual(foe.spec.speed * delta + 1e-9);
      }
    }
  });

  it.each([{ name: 'Torch-bearer', Kind: TorchBearer }, { name: 'Herald', Kind: Herald }])('$name can be struck with an ordinary blade during cooldown recovery', ({ Kind }) => {
    const foe = new Kind(0, 0), m = new Motor(KHANDA); m.revive(0, 1.8, Math.PI);
    foe.cooldown = foe.spec.cooldown;
    const e = new Encounter(m, [foe]); let connected = false;
    for (let i = 0; i < 45; i++) {
      e.step(dt, 0, 0, i === 0 ? [{ a: 'attack', up: false }, { a: 'attack', up: true }] : []);
      connected ||= e.ev.some(event => event.k === 'foeHit');
    }
    expect(connected).toBe(true); expect(foe.life).toBeLessThan(foe.spec.life);
  });

  it('marks the Torch-bearer lane before it ignites and leaves room to sidestep', () => {
    const m = new Motor(KHANDA); m.revive(0, 4, Math.PI);
    const foe = new TorchBearer(0, 0), e = new Encounter(m, [foe]);
    let marked = false;
    for (let i = 0; i < 150; i++) {
      e.step(dt, 0, 0, []);
      const zone = e.ev.find(event => event.k === 'zone');
      if (zone?.k === 'zone') { marked = true; expect(zone.z.delay).toBeGreaterThanOrEqual(0.8); m.x = 3; }
    }
    expect(marked).toBe(true);
    expect(e.taken).toBe(0);
  });

  it('heals only nearby wounded lesser allies, never beyond their cap', () => {
    const w = new Wailer(0, 0), near = new TorchBearer(1, 0), far = new TorchBearer(14, 0), other = new Wailer(2, 0), herald = new Herald(3, 0), dead = new TorchBearer(1, 2);
    near.life -= 5; far.life -= 20; other.life -= 20; herald.life -= 20; dead.life = 0; dead.dead = true;
    w.allies = () => [w, near, far, other, herald, dead];
    run(w, 1.6);
    expect(near.life).toBe(near.spec.life);
    expect(far.life).toBe(far.spec.life - 20);
    expect(other.life).toBe(other.spec.life - 20);
    expect(herald.life).toBe(herald.spec.life - 20);
    expect(dead.life).toBe(0);
    expect(w.healed).toEqual([near]);
  });

  it('a heavy hit interrupts the Wailer before its heal and a rest clears its pulse', () => {
    const w = new Wailer(0, 0), ally = new TorchBearer(1, 0); ally.life = 10; w.allies = () => [ally];
    run(w, 0.7); expect(w.mode).toBe(WAIL);
    w.struck(1, 1.4); run(w, 0.8);
    expect(ally.life).toBe(10);
    w.reset(); expect(w.healed).toEqual([]); expect(w.healPulse).toBe(0);
  });

  it('keeps the Shrouded lockable while the rear is exposed, using the live hero position', () => {
    const s = new Shrouded(0, 0), hero = { x: 0, z: 2 }; s.hero = () => hero;
    s.step(dt, ctx(0, 2));
    expect(s.lockable).toBe(true); expect(s.hittable).toBe(false);
    run(s, 0.6, ctx(0, 2)); const yaw = s.yaw;
    hero.z = -2; // Damage is checked before the foe's next step.
    expect(s.hittable).toBe(true);
    run(s, 0.4, ctx(0, -2)); expect(s.yaw).toBe(yaw);
    const life = s.life; s.struck(10, 1); expect(s.life).toBe(life - 10);
  });

  it('interrupts the Herald call before any procession hazard is released', () => {
    const h = new Herald(0, 0); run(h, 0.8, ctx(0, 8));
    expect(h.mode).toBe(HERALD_CALL);
    h.struck(1, 1.5);
    let cues = 0;
    for (let i = 0; i < 60; i++) { h.step(dt, ctx(0, 8)); cues += h.cues.length; }
    expect(cues).toBe(0);
  });

  it('the Herald releases three separated lanes and drops one elite reward', () => {
    const h = new Herald(0, 0); let lanes = 0;
    for (let i = 0; i < 120; i++) { h.step(dt, ctx(0, 8)); for (const cue of h.cues) lanes += cue.zones?.length ?? 0; }
    expect(lanes).toBe(3); expect(h.kauri).toBe(45); expect(h.iron).toBe(1);
    expect(h.struck(999, 1)).toBe(true); expect(h.struck(999, 1)).toBe(false);
  });

  it.each([false, true])('reports a deflection in front and damage behind (rear=%s)', rear => {
    const m = new Motor(KHANDA), s = new Shrouded(0, 0);
    m.revive(0, rear ? -1.6 : 1.6, rear ? 0 : Math.PI);
    s.hero = () => m; s.stunT = 10;
    const e = new Encounter(m, [s]); let hits = 0, deflections = 0;
    for (let i = 0; i < 50; i++) {
      e.step(dt, 0, 0, i === 0 ? [{ a: 'attack', up: false }, { a: 'attack', up: true }] : []);
      hits += e.ev.filter(event => event.k === 'foeHit').length;
      deflections += e.ev.filter(event => event.k === 'foeGuard').length;
    }
    expect(hits > 0).toBe(rear); expect(s.life < s.spec.life).toBe(rear);
    expect(deflections).toBe(rear ? 0 : 1);
  });

  it('leashing restores a Wailer and its completed-heal state; respawning rewires live allies and hero', () => {
    const m = new Motor(KHANDA); m.revive(0, -38, 0);
    const sp = new Spawns(m, BURNING_STREET.reaches['cloth-market'], new Set()); sp.step(dt, 0, 0, []);
    const w = sp.list.find(s => s.foe instanceof Wailer)!.foe as Wailer;
    const shroud = sp.list.find(s => s.foe instanceof Shrouded)!.foe as Shrouded;
    expect(w.allies().length).toBeGreaterThan(0); expect(shroud.hero()).toBe(m);
    w.life = 9; w.healPulse = 0.6; w.healed = [shroud];
    m.revive(100, 100, 0); sp.step(dt, 0, 0, []);
    expect(w.life).toBe(w.spec.life); expect(w.healPulse).toBe(0); expect(w.healed).toEqual([]);
    expect(w.allies()).not.toContain(w);
  });
});
