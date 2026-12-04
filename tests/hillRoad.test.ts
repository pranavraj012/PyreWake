import { describe, expect, it } from 'vitest';
import { groundAt, pushOut, walk } from '../src/world/ground.ts';
import { HILL_ROAD } from '../src/world/regions/hillRoad.ts';
import { exitAt } from '../src/world/travel.ts';
import type { Reach } from '../src/world/reach.ts';

function walkTo(reach: Reach, from: { x: number; z: number }, to: { x: number; z: number }) {
  let point = { ...from, h: groundAt(reach, from.x, from.z)! };
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.2);
  for (let i = 1; i <= steps; i++) {
    const x = from.x + (to.x - from.x) * i / steps, z = from.z + (to.z - from.z) * i / steps;
    point = walk(reach, point, pushOut(reach.blockers, x, z));
    expect(point.x).toBeCloseTo(x);
    expect(point.z).toBeCloseTo(z);
    expect(groundAt(reach, point.x, point.z)).not.toBeNull();
  }
  return point;
}

describe('the Hill Road discoveries', () => {
  it('keeps the ferry litter and wash bench solid without generating banks of earth over the hospice floor', () => {
    for (const [reach, x, z] of [
      [HILL_ROAD.reaches['shore-steps'], 5.18, -.48],
      [HILL_ROAD.reaches['sick-houses'], -6.45, -11.01],
    ] as const) {
      expect(pushOut(reach.blockers, x, z)).not.toEqual({ x, z });
      // A visible box wall opts the reach into procedural Ashfields terrain.
      expect(reach.blockers.some(b => b.kind === 'box' && b.h !== 0)).toBe(false);
    }
    walkTo(HILL_ROAD.reaches['shore-steps'], { x: 3.2, z: 3 }, { x: 3.2, z: -3.3 });
    walkTo(HILL_ROAD.reaches['sick-houses'], { x: -5.1, z: -9.6 }, { x: -5.1, z: -12.4 });
  });
  it('rewards a visit to the overlook and the upper ward without a jump or an exit trap', () => {
    const shore = HILL_ROAD.reaches['shore-steps'], ward = HILL_ROAD.reaches['sick-houses'];
    for (const [reach, id, approach] of [
      [shore, 'hill-overlook-kauri', { x: 0, z: -19.5 }],
      [ward, 'hill-quiet-ward-bead', { x: 0, z: -32.5 }],
    ] as const) {
      const item = reach.entities.find(e => e.id === id);
      expect(item?.kind).toBe('pickup');
      if (!item || item.kind !== 'pickup') continue;
      const point = walkTo(reach, approach, item);
      expect(exitAt(reach, point.x, point.z, () => false)).toBeNull();
      walkTo(reach, point, approach);
    }
  });

  it('provides supplies in both reaches with unique persistent pickup IDs', () => {
    const pickups = Object.values(HILL_ROAD.reaches).flatMap(r => r.entities.filter(e => e.kind === 'pickup'));
    expect(pickups.length).toBeGreaterThanOrEqual(3);
    expect(new Set(pickups.map(e => e.id)).size).toBe(pickups.length);
    expect(pickups.some(e => e.give.beads)).toBe(true);
    expect(pickups.some(e => e.give.iron)).toBe(true);
    expect(pickups.some(e => e.give.kauri)).toBe(true);
    for (const reach of Object.values(HILL_ROAD.reaches)) {
      expect(reach.entities.some(e => e.kind === 'pickup')).toBe(true);
      for (const e of reach.entities) if (e.kind === 'pickup') {
        expect(groundAt(reach, e.x, e.z)).not.toBeNull();
        expect(pushOut(reach.blockers, e.x, e.z)).toEqual({ x: e.x, z: e.z });
      }
    }
  });

  it('keeps the shrine, original sleepers, and boss return outside the entrance trigger', () => {
    const ward = HILL_ROAD.reaches['sick-houses'];
    expect(ward.entities.find(e => e.id === 'hill-sick-house-shrine')?.kind).toBe('shrine');
    expect(ward.entities.filter(e => e.kind === 'foe').map(e => e.id)).toContain('hill-sleeper-first');
    const gate = ward.exits.find(e => e.boss === 'hours')!;
    expect(exitAt(ward, gate.to.x, gate.to.z, () => false)).toBeNull();
    walkTo(ward, { x: 0, z: 6 }, { x: 0, z: -40 });
    walkTo(ward, { x: 0, z: -39 }, { x: 0, z: 7 });
  });
});
