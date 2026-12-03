import { describe, expect, it } from 'vitest';
import { fresh } from '../src/game/progress.ts';
import { HUB } from '../src/world/regions/hub.ts';
import { streetPassageLock } from '../src/world/streetPassage.ts';
import { groundAt, pushOut, walk } from '../src/world/ground.ts';
import { exitAt } from '../src/world/travel.ts';
import { encodeFile, readFile } from '../src/game/save.ts';

describe('Burning Street campaign passage', () => {
  it('opens the east road after the Sister and the boss passage after the Herald', () => {
    const p = fresh(), road = HUB.reaches.pyre.exits.find(e => e.id === 'to-burning-street')!;
    expect(streetPassageLock(road, p)).toBe('hours');
    p.burned.push('king', 'river', 'hours');
    expect(streetPassageLock(road, p)).toBeNull();
    const gate = { id: 'procession-court', boss: 'unburned' };
    expect(streetPassageLock(gate, p)).toBe('herald');
    p.flags['street-herald'] = true;
    const { file } = readFile(null); file.slots[0] = p;
    expect(streetPassageLock(gate, readFile(encodeFile(file)).file.slots[0]!)).toBeNull();
    delete p.flags['street-herald']; p.burned.push('unburned');
    expect(streetPassageLock(gate, p)).toBeNull();
  });
  it('can walk the hub east corridor without a hidden wall or immediate return loop', () => {
    const r = HUB.reaches.pyre;
    let p = { x: 20, z: 0, h: groundAt(r, 20, 0)! };
    for (let x = 20.25; x <= 27; x += 0.25) {
      p = walk(r, p, pushOut(r.blockers, x, 0), false);
      expect(p.x).toBeCloseTo(x);
    }
    expect(exitAt(r, p.x, p.z, () => false)?.to.region).toBe('burning-street');
    expect(exitAt(r, 23.5, 0, () => false)).toBeNull();
  });
});
