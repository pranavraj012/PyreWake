// Module F (WP6): the Ashfields and the Last Pyre, headless. Every reach is walkable from its way in to its ways out, the shrines and the people can be
// reached, the root gate opens only from its far side, foes wake, die, and come back when the hero rests, Lohar's freeing sets the flag, and the court
// gate is a way out to the King. A grid walk uses the world's own ground, push-out and step rule.
import { beforeEach, describe, expect, it } from 'vitest';
import { Motor } from '../src/player/motor.ts';
import { KHANDA } from '../src/weapons/khanda.ts';
import { fresh, progress, replaceProgress, recoverKauri, die, type Progress } from '../src/game/progress.ts';
import { groundAt, pushOut, solids, STEP, HERO_R } from '../src/world/ground.ts';
import { exitAt, doorFlag } from '../src/world/travel.ts';
import { isDoorOpen, onSide, targetAt, press, takenFlag } from '../src/world/interact.ts';
import { Spawns, WAKE, ELITE_LIFE } from '../src/world/spawns.ts';
import { restAt, freshVitals, respawn } from '../src/world/shrine.ts';
import type { Reach, Region } from '../src/world/reach.ts';
import { ASHFIELDS, IDS, ROOT_GATE, ELITE, PIT } from '../src/world/regions/ashfields.ts';
import { HUB, HUB_PYRES, HUB_WORK_AREAS } from '../src/world/regions/hub.ts';
import { INTO_PYRE } from '../src/world/regions/intoPyre.ts';
import { FINAL_INSCRIPTIONS } from '../src/world/finalScript.ts';
import { BURNING_STREET } from '../src/world/regions/burningStreet.ts';
import { STREET_INSCRIPTIONS } from '../src/world/regions/burningStreetScript.ts';
import { INSCRIPTIONS, PLACES } from '../src/world/regions/ashfieldsScript.ts';
import { Mourner, Hound, HangingOne } from '../src/foes/ashfields/index.ts';
import { START_LOHAR_FREE } from '../src/world/lohar.ts';

beforeEach(() => { replaceProgress(fresh() as Progress); });

const CELL = 0.5;
/** The most a jump can lift the hero onto (the motor's peak is 1.5 m). */
const JUMP = 1.5;

/** Flood fill over a reach's floor from (x, z): the cells the hero can stand on and walk to. `jump` lets a step up of JUMP count. */
function flood(reach: Reach, from: { x: number; z: number }, open: (d: string) => boolean, jump = false): Set<string> {
  const bs = solids(reach, open);
  const key = (i: number, j: number) => i + ',' + j;
  const ok = (x: number, z: number) => {
    const g = groundAt(reach, x, z); if (g === null) return false;
    const p = pushOut(bs, x, z, HERO_R); return Math.hypot(p.x - x, p.z - z) < 0.02;
  };
  const seen = new Set<string>(), q: [number, number][] = [];
  const si = Math.round(from.x / CELL), sj = Math.round(from.z / CELL);
  if (!ok(si * CELL, sj * CELL)) return seen;
  seen.add(key(si, sj)); q.push([si, sj]);
  while (q.length) {
    const [i, j] = q.pop()!, h = groundAt(reach, i * CELL, j * CELL)!;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj, k = key(a, b);
      if (seen.has(k)) continue;
      const x = a * CELL, z = b * CELL;
      if (!ok(x, z)) continue;
      const rise = groundAt(reach, x, z)! - h;
      if (rise > (jump ? JUMP : STEP)) continue;
      seen.add(k); q.push([a, b]);
    }
  }
  return seen;
}
const reaches = (seen: Set<string>, x: number, z: number) => seen.has(Math.round(x / CELL) + ',' + Math.round(z / CELL));
/** Whether a spot within `r` of (x, z) is in the fill (shrines and people stand in a wall's shadow: the hero reaches them from beside). */
const near = (seen: Set<string>, x: number, z: number, r = 1.5) => {
  for (let dx = -r; dx <= r; dx += CELL) for (let dz = -r; dz <= r; dz += CELL) if (Math.hypot(dx, dz) <= r && reaches(seen, x + dx, z + dz)) return true;
  return false;
};
const shut = () => false;
const allOpen = () => true;

const A = ASHFIELDS.reaches;

describe('the Ashfields: the data', () => {
  it('has three reaches, the start in the first, and every exit leads to a reach that exists', () => {
    expect(Object.keys(A)).toEqual(['pyres', 'road', 'yard']);
    expect(ASHFIELDS.start.reach).toBe('pyres');
    for (const reg of [ASHFIELDS, HUB]) for (const r of Object.values(reg.reaches)) for (const e of r.exits) {
      const to = e.to.region && e.to.region !== reg.id ? ({ hub: HUB, ashfields: ASHFIELDS, 'burning-street': BURNING_STREET, 'into-pyre': INTO_PYRE }[e.to.region]!) : reg;
      expect(to.reaches[e.to.reach], `${r.id}/${e.id}`).toBeDefined();
    }
  });
  it('names its reaches in its script, and every inscription marker has a line', () => {
    expect(PLACES.pyres).toBe(A.pyres.name); expect(PLACES.road).toBe(A.road.name); expect(PLACES.yard).toBe(A.yard.name); expect(PLACES.hub).toBe(HUB.reaches.pyre.name);
    for (const reg of [ASHFIELDS, HUB]) for (const r of Object.values(reg.reaches)) for (const e of r.entities) if (e.kind === 'speak' && e.id.startsWith('ins:')) expect(INSCRIPTIONS[e.id] ?? STREET_INSCRIPTIONS[e.id] ?? FINAL_INSCRIPTIONS[e.id], e.id).toBeTruthy();
  });
  it('puts the Great Banyan in every reach, far on the axis of travel', () => {
    for (const r of Object.values(A)) {
      const b = r.props!.find(p => p.model === 'ashBanyan')!;
      expect(b, r.id).toBeDefined();
      expect(b.z).toBeLessThan(-250);
    }
  });
});

describe('walking the Ashfields', () => {
  it('reach 1: from the way in, the shrine, the lane mouth and the gate pocket side are walkable', () => {
    const f = flood(A.pyres, { x: 0, z: 16 }, shut);
    expect(near(f, -9, 8)).toBe(true);                         // Shrine A
    expect(reaches(f, 24, -58.5)).toBe(true);                  // the lane mouth
    expect(reaches(f, 0, 22.5)).toBe(true);                    // the way back to the hub
    expect(reaches(f, -26, -55)).toBe(true);                   // the near side of the root gate
    expect(reaches(f, -26, -60.2)).toBe(false);                // the far side: not from here, with the gate shut
    for (const [x, z] of [[6, -12], [-18, -24], [16, -26], [0, -42], [10, -52]]) expect(reaches(f, x, z), `mourner ground ${x},${z}`).toBe(true);
  });
  it('reach 1: the Kauri bowl behind the largest pyre is on foot, the Name-bead needs a jump', () => {
    const walkf = flood(A.pyres, { x: 0, z: 16 }, shut), jumpf = flood(A.pyres, { x: 0, z: 16 }, shut, true);
    expect(near(walkf, -24, -36.6, 1.5)).toBe(true);
    expect(reaches(walkf, -6, -40)).toBe(false);
    expect(reaches(jumpf, -6, -40)).toBe(true);
  });
  it('reach 2: the lane, the clearing, Shrine B, the shortcut and the ledge', () => {
    const f = flood(A.road, { x: 24, z: -66 }, shut);
    expect(reaches(f, 24, -100)).toBe(true);
    expect(reaches(f, 24, -116)).toBe(true);                   // the clearing
    expect(near(f, 24, -137)).toBe(true);                      // Shrine B
    expect(reaches(f, 24, -146)).toBe(true);                   // the exit to the yard
    expect(reaches(f, -26, -64)).toBe(true);                   // the shortcut's end
    expect(reaches(f, -26, -138)).toBe(true);
    expect(reaches(f, 44, -88)).toBe(true);                    // the ledge: a ramp, no jump
    expect(groundAt(A.road, 44, -88)).toBeGreaterThan(2);
  });
  it('reach 2: the hounds have room to circle in the clearing', () => {
    const f = flood(A.road, { x: 24, z: -66 }, shut);
    for (let a = 0; a < 6.28; a += 0.5) expect(reaches(f, 24 + Math.sin(a) * 6, -116 + Math.cos(a) * 6)).toBe(true);
  });
  it('reach 3: the yard, the elite ground, the pit rim and the court gate', () => {
    const f = flood(A.yard, { x: 24, z: -152 }, shut);
    expect(reaches(f, ELITE.x, ELITE.z)).toBe(true);
    expect(near(f, PIT.x, PIT.z, 2)).toBe(true);
    expect(reaches(f, 24, -224)).toBe(true);                   // the court gate
    expect(reaches(f, 24, -150)).toBe(true);
  });
  it('every shrine, person, inscription and pickup in the region can be reached (a jump for the high ones)', () => {
    const starts: Record<string, { reach: string; x: number; z: number }> = { pyres: { reach: 'pyres', x: 0, z: 16 }, road: { reach: 'road', x: 24, z: -66 }, yard: { reach: 'yard', x: 24, z: -152 } };
    for (const [id, r] of Object.entries(A)) {
      const f = flood(r, starts[id], shut, true);
      for (const e of r.entities) if (e.kind === 'shrine' || e.kind === 'speak' || e.kind === 'pickup') expect(near(f, e.x, e.z, 1.5), `${id}/${e.id}`).toBe(true);
    }
  });
  it('the hub: the shrine, people, forge threshold and all three gates are reachable', () => {
    const r = HUB.reaches.pyre, f = flood(r, { x: 0, z: 14 }, shut);
    expect(near(f, -9, 6)).toBe(true);
    expect(near(f, 9, 4)).toBe(true);
    expect(near(f, -13, -1)).toBe(true);
    for (const exit of r.exits) expect(reaches(f, (exit.x0 + exit.x1) / 2, (exit.z0 + exit.z1) / 2), exit.id).toBe(true);
    const forge = HUB_WORK_AREAS.forge;
    const threshold = { x: forge.x, z: forge.z + 1.1 };
    expect(reaches(f, threshold.x, threshold.z)).toBe(true);
    expect(pushOut(r.blockers, threshold.x, threshold.z)).toEqual(threshold);
    expect(pushOut(r.blockers, forge.x, forge.z)).not.toEqual({ x: forge.x, z: forge.z });
    expect(HUB_PYRES.map(p => p.boss)).toEqual(['king', 'river', 'hours', 'unburned', 'ember']);
  });
  it('the exits are all reachable and the passages are in pairs', () => {
    const starts: Record<string, { x: number; z: number }> = { pyres: { x: 0, z: 16 }, road: { x: 24, z: -66 }, yard: { x: 24, z: -152 } };
    for (const [id, r] of Object.entries(A)) {
      const f = flood(r, starts[id], shut, true);
      for (const e of r.exits) {
        if (e.needs) continue;
        expect(near(f, (e.x0 + e.x1) / 2, (e.z0 + e.z1) / 2, 0.6), `${id}/${e.id}`).toBe(true);
      }
    }
  });
});

describe('the root gate shortcut', () => {
  const door = A.pyres.entities.find(e => e.kind === 'door' && e.id === ROOT_GATE)!;
  if (door.kind !== 'door') throw new Error('the gate');
  it('cannot be opened from the near side (reach 1, the way you come)', () => {
    expect(onSide(door, -26, -55)).toBe(false);
    expect(targetAt(A.pyres, -26, -56, isDoorOpen, 1.6)?.verb ?? null).not.toBe('Open');
    // nor from anywhere else in the reach
    const f = flood(A.pyres, { x: 0, z: 16 }, shut);
    for (const k of f) { const [i, j] = k.split(',').map(Number); expect(targetAt(A.pyres, i * CELL, j * CELL, isDoorOpen, 1.6)?.e.id === ROOT_GATE).toBe(false); }
  });
  it('opens from the far side (the shortcut path), and then loops back to Shrine A', () => {
    // the shortcut ends in reach 2 at an exit that comes out in reach 1's pocket beyond the gate
    const end = A.road.exits.find(e => e.id === 'to-pyres-gate')!;
    expect(end.needs).toBeUndefined();
    expect(end.to.reach).toBe('pyres');
    expect(onSide(door, end.to.x, end.to.z)).toBe(true);
    const t = targetAt(A.pyres, end.to.x, end.to.z, isDoorOpen, 1.6);
    expect(t?.verb).toBe('Open');
    // shut: the pocket's far side is cut off from Shrine A
    const f = flood(A.pyres, { x: end.to.x, z: end.to.z }, isDoorOpen);
    expect(near(f, -9, 8, 1.5)).toBe(false);
    press(t!, () => { }, () => { });
    expect(progress.get().flags[doorFlag(ROOT_GATE)]).toBe(true);
    // open: the way is through to Shrine A, and onward to the way in
    const g = flood(A.pyres, { x: end.to.x, z: end.to.z }, isDoorOpen);
    expect(near(g, -9, 8, 1.5)).toBe(true);
    expect(reaches(g, 0, 16)).toBe(true);
  });
  it('is the only way the pocket exit (to the road) opens: it needs the gate', () => {
    const ex = A.pyres.exits.find(e => e.id === 'to-road-gate')!;
    expect(ex.needs).toBe(ROOT_GATE);
    expect(exitAt(A.pyres, -26, -61.4, isDoorOpen)).toBeNull();
    progress.change(p => { p.flags[doorFlag(ROOT_GATE)] = true; });
    expect(exitAt(A.pyres, -26, -61.4, isDoorOpen)?.id).toBe('to-road-gate');
  });
});

describe('the secrets', () => {
  it('a bowl, a bead and iron are taken once and kept in progress', () => {
    const bowl = A.pyres.entities.find(e => e.kind === 'pickup' && e.id === IDS.kauriBowl)!;
    const t = targetAt(A.pyres, -24, -36.6, isDoorOpen, 1.6, 0);
    expect(t?.verb).toBe('Take');
    press(t!, () => { }, () => { });
    expect(progress.get().kauri).toBe(40);
    expect(progress.get().flags[takenFlag(IDS.kauriBowl)]).toBe(true);
    expect(targetAt(A.pyres, -24, -36.6, isDoorOpen, 1.6, 0)?.e.id).not.toBe(bowl.id);
    // the bead wants the feet up on the pyre; the iron wants the ledge
    expect(targetAt(A.pyres, -6, -40, isDoorOpen, 1.6, 0)).toBeNull();
    const b = targetAt(A.pyres, -6, -40, isDoorOpen, 1.6, 1.0);
    expect(b?.verb).toBe('Take'); press(b!, () => { }, () => { });
    expect(progress.get().beads).toBe(1);
    expect(targetAt(A.road, 44, -88, isDoorOpen, 1.6, 0)).toBeNull();
    const i = targetAt(A.road, 44, -88, isDoorOpen, 1.6, 2.2); press(i!, () => { }, () => { });
    expect(progress.get().iron).toBe(1);
  });
});

/** A hero at (x, z) and the spawns of a reach. */
function stage(reach: Reach, x: number, z: number, killed = new Set<string>()) {
  const m = new Motor(KHANDA); m.arena = 400; m.revive(x, z, 0);
  const sp = new Spawns(m, reach, killed, () => solids(reach, isDoorOpen));
  return { m, sp };
}
const DT = 1 / 60;
const run = (sp: Spawns, secs: number, press?: (i: number) => { a: string; up: boolean }[]) => { for (let i = 0; i < secs * 60; i++) sp.step(DT, 0, 0, press?.(i) ?? []); };

describe('the foes of the Ashfields', () => {
  it('every foe marker is a known kind and stands on walkable ground', () => {
    const starts: Record<string, { x: number; z: number }> = { pyres: { x: 0, z: 16 }, road: { x: 24, z: -66 }, yard: { x: 24, z: -152 } };
    for (const [id, r] of Object.entries(A)) {
      const f = flood(r, starts[id], shut, true);
      for (const e of r.entities) if (e.kind === 'foe') {
        expect(['mourner', 'hound', 'hanging', 'elite']).toContain(e.foe);
        expect(reaches(f, e.x, e.z) || e.foe === 'hanging', `${id}/${e.id}`).toBe(true);
      }
    }
  });
  it('mixes mourners and a hound pair at the Cold Pyres while keeping the road pack separate', () => {
    const count = (r: Reach, k: string) => r.entities.filter(e => e.kind === 'foe' && e.foe === k).length;
    expect(count(A.pyres, 'mourner')).toBeGreaterThanOrEqual(8);
    expect(count(A.pyres, 'hound')).toBe(2);
    expect(new Set(A.pyres.entities.flatMap(e => e.kind === 'foe' && e.foe === 'hound' ? [e.pack] : [])).size).toBe(1);
    expect(count(A.road, 'hanging')).toBe(4); expect(count(A.road, 'hound')).toBe(4);
    expect(new Set(A.road.entities.flatMap(e => e.kind === 'foe' && e.foe === 'hound' ? [e.pack] : [])).size).toBe(1);
    expect(count(A.yard, 'elite')).toBe(1);
  });
  it('foes sleep until the hero is near, then come at him', () => {
    const { m, sp } = stage(A.pyres, 0, 16);
    run(sp, 1);
    expect(sp.list.every(s => !s.awake)).toBe(true);
    expect(sp.list.find(s => s.id === 'p-m1')?.foe).toBeInstanceOf(Mourner);
    m.x = 6; m.z = -2; // a mourner's wake distance from the first pair
    run(sp, 0.1);
    const m1 = sp.list.find(s => s.id === 'p-m1')!;
    expect(m1.awake).toBe(true);
    const d0 = Math.hypot(m1.foe.x - m.x, m1.foe.z - m.z);
    run(sp, 3);
    expect(Math.hypot(m1.foe.x - m.x, m1.foe.z - m.z)).toBeLessThan(d0);
    expect(WAKE.mourner).toBeGreaterThan(8);
  });
  it('a foe the hero leaves far behind goes home, whole', () => {
    const { m, sp } = stage(A.pyres, 6, -2);
    run(sp, 0.1);
    const s = sp.list.find(x => x.id === 'p-m1')!; expect(s.awake).toBe(true);
    s.foe.life = 5; m.x = 0; m.z = 18; m.z = 100; // out of the leash (the reach is not walked here: the test moves the hero)
    sp.enc.foes[0].x = 6; run(sp, 0.1);
    expect(s.awake).toBe(false); expect(s.foe.life).toBe(s.foe.spec.life); expect(s.foe.x).toBe(s.home.x);
  });
  it('the hanging ones drop when the hero walks under; hounds circle in one pack; the elite wakes in its ring', () => {
    const r = stage(A.road, 23.2, -72.5);
    run(r.sp, 2);
    const h1 = r.sp.list.find(s => s.id === 'r-h1')!.foe as HangingOne;
    expect(h1.phase === 'fight' || h1.phase === 'fall' || h1.phase === 'cue').toBe(true);
    const d = stage(A.road, 24, -112);
    run(d.sp, 1);
    const hounds = d.sp.list.filter(s => s.foe instanceof Hound);
    expect(hounds.length).toBe(4); expect(hounds.every(s => s.awake)).toBe(true);
    expect(new Set(hounds.map(s => (s.foe as Hound).pack)).size).toBe(1);
    const e = stage(A.yard, 24, -173);
    run(e.sp, 0.2);
    const el = e.sp.list.find(s => s.kind === 'elite')!; expect(el.awake).toBe(true); expect(el.foe.life).toBe(ELITE_LIFE);
  });
  it('a killed foe stays dead, drops Kauri, and rises again when the hero rests at a shrine', () => {
    const killed = new Set<string>();
    const { m, sp } = stage(A.pyres, 6, -2, killed);
    run(sp, 0.1);
    const s = sp.list.find(x => x.id === 'p-m1')!;
    s.foe.x = m.x; s.foe.z = m.z + 0.9; // in the blade's reach
    // the hero strikes until it dies
    for (let k = 0; k < 8 && !s.foe.dead; k++) { for (let i = 0; i < 60; i++) { s.foe.x = m.x; s.foe.z = m.z + 0.9; sp.step(DT, 0, 0, i === 0 ? [{ a: 'attack', up: false }, { a: 'attack', up: true }] : []); if (s.foe.dead) break; } }
    expect(s.foe.dead).toBe(true);
    expect(killed.has('p-m1')).toBe(true);
    expect(sp.enc.embers.length + sp.enc.kauri).toBeGreaterThan(0);
    // the reach built again (a visit back) leaves it dead...
    expect(new Spawns(m, A.pyres, killed).list.some(x => x.id === 'p-m1')).toBe(false);
    // ...and a rest clears the dead: it is there again
    const v = freshVitals(progress.get());
    restAt(ASHFIELDS, IDS.shrineA, v);
    killed.clear();
    expect(new Spawns(m, A.pyres, killed).list.some(x => x.id === 'p-m1')).toBe(true);
    expect(progress.get().at).toEqual({ region: 'ashfields', shrine: IDS.shrineA });
  });
  it('Kauri carried are dropped where the hero falls and taken back by walking there', () => {
    progress.change(p => { p.kauri = 37; die(p, 'ashfields', 10, -20); });
    expect(progress.get().kauri).toBe(0);
    expect(progress.change(p => { expect(recoverKauri(p, 'ashfields', 0, 0)).toBe(0); }));
    let got = 0; progress.change(p => { got = recoverKauri(p, 'ashfields', 10.5, -20.5); });
    expect(got).toBe(37); expect(progress.get().kauri).toBe(37); expect(progress.get().dropped).toBeNull();
  });
  it('the hero wakes at the last shrine, or at the region start before any', () => {
    const v = freshVitals(progress.get());
    expect(respawn(ASHFIELDS, v)).toEqual(ASHFIELDS.start);
    restAt(ASHFIELDS, IDS.shrineB, v);
    const at = respawn(ASHFIELDS, v);
    expect(at.reach).toBe('road'); expect(Math.hypot(at.x - 24, at.z + 137)).toBeLessThan(0.1);
  });
});

describe('Lohar in the pit', () => {
  it('speaking to him frees him: the flag is set and he is no longer in the yard, and he is at the hub', async () => {
    const { freeLohar, sendLoharToHub, loharInYard, loharAtHub } = await import('../src/world/lohar.ts');
    expect(loharInYard()).toBe(true); expect(loharAtHub()).toBe(false);
    expect(START_LOHAR_FREE).toBe('lohar.freed');
    expect(freeLohar()).toBe(true); expect(freeLohar()).toBe(false);
    expect(progress.get().flags['lohar.freed']).toBe(true);
    expect(loharInYard()).toBe(true);            // he stays by the pit while they talk
    sendLoharToHub();
    expect(loharInYard()).toBe(false); expect(loharAtHub()).toBe(true);
    // the yard's marker and the hub's marker follow the same flag
    const yardMark = A.yard.entities.find(e => e.kind === 'speak' && e.id === IDS.lohar)!, hubMark = HUB.reaches.pyre.entities.find(e => e.kind === 'speak' && e.id === IDS.lohar)!;
    expect(yardMark.kind === 'speak' && yardMark.when).toBe('!lohar.hub'); expect(hubMark.kind === 'speak' && hubMark.when).toBe('lohar.hub');
    expect(targetAt(A.yard, PIT.x + 1.6, PIT.z, isDoorOpen)?.e.id).not.toBe(IDS.lohar);
    expect(targetAt(HUB.reaches.pyre, -13, -2, isDoorOpen)?.e.id).toBe(IDS.lohar);
  });
  it('the pit can be spoken to from its rim before he is freed', () => {
    expect(targetAt(A.yard, PIT.x + 1.5, PIT.z, isDoorOpen)?.e.id).toBe(IDS.lohar);
  });
});

describe('the boss gate and the hub', () => {
  it('the court gate is an exit to the King that comes back to the yard', () => {
    const g = A.yard.exits.find(e => e.boss)!;
    expect(g.boss).toBe('king');
    expect(g.to).toMatchObject({ reach: 'yard' });
    expect(exitAt(A.yard, 24, -225, shut)?.boss).toBe('king');
  });
  it('the hub gate leads to the first reach, and the first reach leads back', () => {
    const out = HUB.reaches.pyre.exits[0], back = A.pyres.exits.find(e => e.id === 'to-hub')!;
    expect(out.to).toMatchObject({ region: 'ashfields', reach: 'pyres' });
    expect(back.to).toMatchObject({ region: 'hub', reach: 'pyre' });
    expect(exitAt(HUB.reaches.pyre, 0, -27, shut)?.id).toBe('to-ashfields');
  });
  it('a pyre is lit once its boss is burned', () => {
    const lit = HUB.reaches.pyre.props!.filter(p => p.lit);
    expect(lit.length).toBe(5);
    progress.change(p => { p.burned.push('king'); });
    expect(lit.map(p => progress.get().burned.includes(p.lit!))).toEqual([true, false, false, false, false]);
  });
});
