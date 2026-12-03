import { beforeEach, describe, expect, it } from 'vitest';
import { BURNING_STREET, STREET_HERALD } from '../src/world/regions/burningStreet.ts';
import { groundAt, pushOut, solids, walk } from '../src/world/ground.ts';
import { onSide, openDoor, isDoorOpen, takePickup, targetAt } from '../src/world/interact.ts';
import { exitAt } from '../src/world/travel.ts';
import { fresh, progress, replaceProgress } from '../src/game/progress.ts';
import { encodeFile, readFile } from '../src/game/save.ts';
import { findShrine, type Reach } from '../src/world/reach.ts';
import { Spawns } from '../src/world/spawns.ts';
import { Motor } from '../src/player/motor.ts';
import { KHANDA } from '../src/weapons/khanda.ts';

beforeEach(() => replaceProgress(fresh()));
function walkRoute(reach: Reach, points: [number, number][], open: (id: string) => boolean = () => false) {
  let p = { x: points[0][0], z: points[0][1], h: groundAt(reach, ...points[0])! };
  for (const [x, z] of points.slice(1)) {
    const from = { ...p }, n = Math.ceil(Math.hypot(x - p.x, z - p.z) / 0.16);
    for (let i = 1; i <= n; i++) {
      const want = { x: from.x + (x - from.x) * i / n, z: from.z + (z - from.z) * i / n };
      const result = walk(reach, p, pushOut(solids(reach, open), want.x, want.z));
      expect(result.fell).toBe(false); expect(result.x).toBeCloseTo(want.x); expect(result.z).toBeCloseTo(want.z); p = result;
    }
  }
  return p;
}

describe('the Burning Street route', () => {
  it('walks each complete reach, including the market flank and both arcade stairs', () => {
    walkRoute(BURNING_STREET.reaches['cinder-gate'], [[0, 8], [0, -47]]);
    walkRoute(BURNING_STREET.reaches['cloth-market'], [[0, 6], [7, -20], [7, -39], [0, -50]]);
    walkRoute(BURNING_STREET.reaches['cloth-market'], [[7, -9], [14.5, -9], [14.5, -41], [7, -41]]);
    walkRoute(BURNING_STREET.reaches['procession-rise'], [[0, 6], [0, -54]]);
  });
  it('only opens the return gate from the final reach side and retains the shortcut in a save', () => {
    const first = BURNING_STREET.reaches['cinder-gate'];
    const door = first.entities.find(e => e.kind === 'door')!;
    if (door.kind !== 'door') throw Error('missing gate');
    expect(onSide(door, -8, 4)).toBe(false); expect(onSide(door, -14, 4)).toBe(true);
    const blocked = pushOut(solids(first, () => false), -11, 4);
    expect(blocked.x).not.toBe(-11);
    openDoor(door.id);
    const { file } = readFile(null); file.slots[0] = structuredClone(progress.get());
    replaceProgress(readFile(encodeFile(file)).file.slots[0]!);
    walkRoute(first, [[0, 4], [-19, 4]], isDoorOpen);
    expect(exitAt(first, -19, 4, isDoorOpen)?.to.reach).toBe('procession-rise');
    walkRoute(BURNING_STREET.reaches['procession-rise'], [[0, -12], [-16, -12], [-20, -12]]);
  });
  it('has two discoverable shrines and safe arrivals for every reach and the boss retreat', () => {
    const shrines = Object.values(BURNING_STREET.reaches).flatMap(r => r.entities.filter(e => e.kind === 'shrine'));
    expect(shrines).toHaveLength(2);
    for (const shrine of shrines) expect(findShrine(BURNING_STREET, shrine.id)).not.toBeNull();
    for (const r of Object.values(BURNING_STREET.reaches)) for (const e of r.exits) {
      if (e.to.region) continue;
      const target = BURNING_STREET.reaches[e.to.reach];
      expect(groundAt(target, e.to.x, e.to.z)).not.toBeNull();
      expect(exitAt(target, e.to.x, e.to.z, () => true)).toBeNull();
    }
  });
  it('keeps pickups reachable, collectable once, and the Herald distinct from ordinary respawns', () => {
    let beads = 0;
    for (const r of Object.values(BURNING_STREET.reaches)) for (const e of r.entities) if (e.kind === 'pickup') {
      expect(groundAt(r, e.x, e.z)).not.toBeNull();
      expect(pushOut(r.blockers, e.x, e.z)).toEqual({ x: e.x, z: e.z });
      expect(targetAt(r, e.x, e.z, () => false, undefined, groundAt(r, e.x, e.z)!)?.e).toBe(e);
      takePickup(e); expect(targetAt(r, e.x, e.z, () => false, undefined, groundAt(r, e.x, e.z)!)?.e).not.toBe(e);
      beads += e.give.beads ?? 0;
    }
    expect(beads).toBe(2);
    const m = new Motor(KHANDA), rise = BURNING_STREET.reaches['procession-rise'];
    const cleared = new Spawns(m, rise, new Set([STREET_HERALD]));
    expect(cleared.list.some(s => s.kind === 'herald')).toBe(false);
    expect(cleared.list.some(s => s.kind === 'torch-bearer')).toBe(true);
  });
});
