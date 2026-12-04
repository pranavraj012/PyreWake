import { describe, expect, it } from 'vitest';
import { BufferGeometry, MeshBasicMaterial, Scene } from 'three';
import { Encounter, type EncounterEvent } from '../src/combat/encounter.ts';
import type { Foe } from '../src/foes/foe.ts';
import { Motor, type Press } from '../src/player/motor.ts';
import { KHANDA } from '../src/weapons/khanda.ts';
import { D } from '../src/combat/difficulty.ts';
import type { Strike } from '../src/boss/strike.ts';
import { Mourner, GRAB_GAP } from '../src/foes/ashfields/mourner.ts';
import { spawnPack, type Hound } from '../src/foes/ashfields/hound.ts';
import { HangingOne, DROP_CUE, DROP_RANGE } from '../src/foes/ashfields/hanging.ts';
import { HangingView } from '../src/foes/ashfields/hangingView.ts';
import { PACK_GAP, PACK_REST, LUNGE_STRIKE_END } from '../src/foes/ashfields/pack.ts';

it('removes all hanging scenery when the encounter unloads', () => {
  const scene = new Scene(), geometry = new BufferGeometry(), material = new MeshBasicMaterial();
  const view = new HangingView(scene, geometry, geometry, () => material, material, new HangingOne(0, 0));
  view.group.removeFromParent();
  expect(scene.children.length).toBeGreaterThan(0);
  view.dispose();
  expect(scene.children).toHaveLength(0);
  material.dispose();
  geometry.dispose();
});

const DT = 1 / 60;
const tap = (a: string): Press[] => [{ a, up: false }, { a, up: true }];
const count = (ev: EncounterEvent[], k: string) => ev.filter(e => e.k === k).length;

/** The hero at the origin, facing +z, standing still. */
const mk = (...foes: Foe[]) => { const m = new Motor(KHANDA); m.x = 0; m.z = 0; m.yaw = 0; m.moveYaw = 0; return new Encounter(m, foes); };
/** Runs the encounter for `secs`, asking `decide` for the presses each frame. */
function play(e: Encounter, secs: number, decide: (i: number) => Press[] = () => []): EncounterEvent[] {
  const ev: EncounterEvent[] = [];
  for (let i = 0; i < secs * 60; i++) { e.step(DT, 0, 0, decide(i)); ev.push(...e.ev); }
  return ev;
}
/** Dodges the first attack of `f` at the start of its strike. */
function dodgeFirst(e: Encounter, f: Foe, secs = 6): EncounterEvent[] {
  let fired = false;
  return play(e, secs, () => {
    if (!fired && f.attack && f.mt >= f.strikes[0].t[0] - 0.12) { fired = true; return tap('dodge'); }
    return [];
  });
}
/** Holds guard through the first attack's strike, as a parry is timed. */
function parryFirst(e: Encounter, f: Foe, s: Strike, secs = 6): EncounterEvent[] {
  let down = false, up = false;
  return play(e, secs, () => {
    if (!down && f.attack && f.mt >= s.t[0] - 0.05) { down = true; return [{ a: 'guard', up: false }]; }
    if (down && !up && f.mt >= s.t[1] + 0.1) { up = true; return [{ a: 'guard', up: true }]; }
    return [];
  });
}

describe('ashfields: each kind on a still hero', () => {
  it('a mourner swipes and grabs the hero who stands still', () => {
    const f = new Mourner(0, 2.5), e = mk(f);
    const ev = play(e, 12);
    expect(f.serial).toBeGreaterThan(2);
    expect(count(ev, 'hurt')).toBeGreaterThan(0);
  });

  it('a pyre-hound pack lands on the hero who stands still', () => {
    const { hounds } = spawnPack(3);
    const e = mk(...hounds);
    const ev = play(e, 8);
    expect(count(ev, 'hurt')).toBeGreaterThan(0);
  });

  it('a hanging one drops on the hero who stands beneath it', () => {
    const f = new HangingOne(0, 0), e = mk(f);
    const ev = play(e, 5);
    expect(f.dropped).toBe(true);
    expect(count(ev, 'hurt')).toBeGreaterThan(0);
  });
});

describe('ashfields: each kind can be dodged, or parried where white', () => {
  it('the mourner swipe can be dodged and parried', () => {
    const dodged = new Mourner(0, 2.5), ed = mk(dodged);
    const evd = dodgeFirst(ed, dodged, 2);
    expect(dodged.serial).toBe(1);
    expect(count(evd, 'hurt')).toBe(0);
    expect(ed.hp).toBe(D.hp);

    const parried = new Mourner(0, 2.5), ep = mk(parried);
    const evp = parryFirst(ep, parried, { kind: 'white', cue: 0.3, t: [0.8, 1.0], dmg: 8, mark: 'handL', box: [1.5, 0.7] }, 4);
    expect(count(evp, 'parry')).toBe(1);
    // the parry comes before any blow lands on the hero
    const p = evp.findIndex(x => x.k === 'parry'), hit = evp.findIndex(x => x.k === 'hurt' || x.k === 'block');
    expect(hit === -1 || p < hit).toBe(true);
  });

  it('a hound lunge is red: it can be dodged, and hurts when not', () => {
    const { hounds } = spawnPack(1);
    const h = hounds[0];
    const eh0 = mk(h);
    const evd = dodgeFirst(eh0, h, 1.5);
    expect(h.serial).toBe(1);
    expect(count(evd, 'hurt')).toBe(0);
    expect(eh0.hp).toBe(D.hp);
    const { hounds: [h2] } = spawnPack(1);
    const eh = mk(h2);
    const hits = count(play(eh, 4), 'hurt');
    expect(hits).toBeGreaterThanOrEqual(1);
    expect(eh.hp).toBe(D.hp - 9 * hits);
  });

  it('the hanging landing is a ground strike: it can be dodged by moving out of the circle', () => {
    const f = new HangingOne(0, 0), e = mk(f);
    let fired = false;
    const ev = play(e, 4, () => {
      if (!fired && f.attack && f.mt >= f.strikes[0].t[0] - 0.12) { fired = true; e.m.x = 6; }
      return [];
    });
    expect(count(ev, 'hurt')).toBe(0);
  });
});

describe('ashfields: the mourner grab', () => {
  it('the grab is its third attack, exposed while thrown', () => {
    const f = new Mourner(0, 2.5);
    expect(f.grabNext).toBe(false);
    f.serial = 2;
    expect(f.grabNext).toBe(true);
    const e = mk(f);
    let seen = false;
    play(e, 6, () => { if (f.grabbing) seen = true; return []; });
    expect(seen).toBe(true);
  });

  it('a grab can be broken by a parry: it stops, the mourner reels, the hero is not hurt', () => {
    const f = new Mourner(0, 0.3); f.serial = 2; // at arm's length, next attack the grab
    const e = mk(f);
    const grab = { kind: 'white', cue: 0.4, t: [0.9, 1.05], dmg: 16, down: true, mark: 'handL', box: [1.0, 0.6] } as Strike;
    const ev = parryFirst(e, f, grab, 1.6);
    expect(count(ev, 'parry')).toBe(1);
    expect(count(ev, 'hurt')).toBe(0);
    expect(f.stunT).toBeGreaterThan(0);
    expect(e.hp).toBe(D.hp);
  });

  it('a grab that lands pulls the hero down', () => {
    const f = new Mourner(0, GRAB_GAP + 0.85); f.serial = 2;
    const e = mk(f);
    const ev = play(e, 4);
    const hit = ev.find(x => x.k === 'hurt');
    expect(hit && hit.k === 'hurt' && hit.down).toBe(true);
    expect(e.hp).toBe(D.hp - 16);
  });
});

describe('ashfields: the pack lunges one at a time', () => {
  it('one lunge in flight at a time; the next winds up only after the last strike window plus the rest', () => {
    const { hounds } = spawnPack(4);
    const e = mk(...hounds);
    const starts: number[] = [];
    const last = new Map<Hound, number>(hounds.map(h => [h, h.serial]));
    let worst = 0;
    for (let i = 0; i < 20 * 60; i++) {
      e.step(DT, 0, 0, []);
      // in flight: a lunge still inside its wind-up or strike window
      const inFlight = hounds.filter(h => h.attack?.name === 'lunge' && h.mt <= LUNGE_STRIKE_END).length;
      worst = Math.max(worst, inFlight);
      for (const h of hounds) if (h.serial !== last.get(h)) { last.set(h, h.serial); starts.push(i); }
    }
    expect(worst).toBe(1);
    expect(starts.length).toBeGreaterThanOrEqual(5);
    for (let i = 1; i < starts.length; i++) {
      expect(starts[i] - starts[i - 1]).toBeGreaterThan(0);
      expect((starts[i] - starts[i - 1]) * DT).toBeGreaterThanOrEqual(LUNGE_STRIKE_END + PACK_REST - 0.01);
      expect((starts[i] - starts[i - 1]) * DT).toBeGreaterThanOrEqual(PACK_GAP - 0.02);
    }
  });

  it('the rest of the pack feints: a hop in with no strike', () => {
    const { hounds } = spawnPack(4);
    const e = mk(...hounds);
    let feints = 0, strikes = 0;
    for (let i = 0; i < 12 * 60; i++) {
      e.step(DT, 0, 0, []);
      for (const h of hounds) { if (h.mode === 'feint') feints++; if (h.attack && h.attack.name !== 'lunge') strikes++; }
    }
    expect(feints).toBeGreaterThan(0);
    expect(strikes).toBe(0);
  });
});

describe('ashfields: the hanging one', () => {
  it('does not drop, and cannot be locked, while the hero is not beneath it', () => {
    const f = new HangingOne(0, 0);
    const e = mk(f);
    e.m.x = 2; e.m.z = 0; // two metres off: in lock range, outside the drop
    const ev = play(e, 5);
    expect(f.phase).toBe('hang');
    expect(f.shadow).toBe(0);
    expect(e.target).toBeNull();
    expect(count(ev, 'hurt')).toBe(0);
  });

  it('when the hero passes beneath, the shadow ramps before the landing', () => {
    const f = new HangingOne(0, 0);
    const e = mk(f);
    e.m.x = 0; e.m.z = 3;
    play(e, 1);
    expect(f.phase).toBe('hang');
    e.m.z = 0.5; // beneath: within DROP_RANGE
    expect(Math.hypot(e.m.x - f.x, e.m.z - f.z)).toBeLessThan(DROP_RANGE);
    const shadows: number[] = [];
    let cueFrames = 0, landed = false;
    for (let i = 0; i < 3 * 60 && !landed; i++) {
      e.step(DT, 0, 0, []);
      if (f.phase === 'cue') { cueFrames++; shadows.push(f.shadow); }
      if (f.phase === 'fall' || f.phase === 'fight') landed = true;
    }
    expect(landed).toBe(true);
    expect(cueFrames * DT).toBeGreaterThanOrEqual(DROP_CUE - 2 * DT);
    expect(shadows.length).toBeGreaterThan(5);
    for (let i = 1; i < shadows.length; i++) expect(shadows[i]).toBeGreaterThanOrEqual(shadows[i - 1]);
    expect(shadows[0]).toBeLessThan(shadows[shadows.length - 1]);
    expect(shadows[shadows.length - 1]).toBeLessThanOrEqual(1);
  });
});

describe('ashfields: a crowd for a minute', () => {
  it('four hounds and two mourners for 60 s: no NaN, no stuck state, every foe attacks', () => {
    const { hounds } = spawnPack(4, 0, 0);
    const mourners = [new Mourner(-4, 3), new Mourner(4, -3)];
    const foes: Foe[] = [...hounds, ...mourners];
    const e = mk(...foes);
    const longest = new Map<Foe, number>(foes.map(f => [f, 0]));
    let stuck = 0;
    for (let i = 0; i < 60 * 60; i++) {
      e.hp = D.hp; // keep the hero standing for the whole minute
      e.step(DT, 0, 0, []);
      for (const f of foes) {
        expect(Number.isFinite(f.x) && Number.isFinite(f.z) && Number.isFinite(f.life)).toBe(true);
        if (f.attack) { longest.set(f, (longest.get(f) ?? 0) + DT); if ((longest.get(f) ?? 0) > 4) stuck++; }
        else longest.set(f, 0);
      }
      expect(Number.isFinite(e.hp)).toBe(true);
    }
    expect(stuck).toBe(0);
    for (const f of foes) expect(f.serial).toBeGreaterThan(0);
  });
});
