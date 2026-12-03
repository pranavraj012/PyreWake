import { beforeEach, describe, expect, it } from 'vitest';
import { fresh, progress, replaceProgress } from '../src/game/progress.ts';
import { encodeFile, readFile } from '../src/game/save.ts';
import { emberPassageLock } from '../src/world/emberPassage.ts';
import { groundAt, pushOut, solids, walk } from '../src/world/ground.ts';
import { isDoorOpen, onSide, openDoor, targetAt } from '../src/world/interact.ts';
import { findShrine, type Reach } from '../src/world/reach.ts';
import { INTO_PYRE, EMBER_GATE, EMBER_SHORTCUT } from '../src/world/regions/intoPyre.ts';
import { HUB } from '../src/world/regions/hub.ts';
import { MAKERS } from '../src/world/spawns.ts';
import { exitAt } from '../src/world/travel.ts';

beforeEach(() => replaceProgress(fresh()));

function walkRoute(reach: Reach, points: ReadonlyArray<readonly [number, number]>) {
  const [x, z] = points[0];
  let pos = { x, z, h: groundAt(reach, x, z)! };
  const blockers = solids(reach, isDoorOpen);
  for (const [x, z] of points.slice(1)) {
    const from = pos;
    const steps = Math.ceil(Math.hypot(x - from.x, z - from.z) / 0.25);
    for (let i = 1; i <= steps; i++) {
      const next = { x: from.x + (x - from.x) * i / steps, z: from.z + (z - from.z) * i / steps };
      const result = walk(reach, pos, pushOut(blockers, next.x, next.z));
      expect(result.fell).toBe(false);
      expect(result.x).toBeCloseTo(next.x);
      expect(result.z).toBeCloseTo(next.z);
      pos = result;
    }
  }
  return exitAt(reach, pos.x, pos.z, isDoorOpen);
}

describe('Into the Pyre campaign route', () => {
  it('requires each of the first four releases at both entrances and still allows a completed save', () => {
    const bosses = ['king', 'river', 'hours', 'unburned'];
    const exits = [{ id: 'to-into-pyre' }, { id: 'first-ember-gate', boss: 'ember' }];
    for (const missing of bosses) {
      const progress = { burned: [...bosses.filter(boss => boss !== missing), 'ember'] };
      for (const exit of exits) expect(emberPassageLock(exit, progress)).toBe(true);
    }
    for (const exit of exits) {
      expect(emberPassageLock(exit, { burned: bosses })).toBe(false);
      expect(emberPassageLock(exit, { burned: [...bosses, 'ember'] })).toBe(false);
    }
    expect(emberPassageLock({ id: 'kiln-mouth-home' }, fresh())).toBe(false);
  });

  it('joins the hub to the shrine and boss and gives every arrival solid ground outside exit triggers', () => {
    const mouth = INTO_PYRE.reaches['kiln-mouth'], vault = INTO_PYRE.reaches['heart-vault'];
    const start = INTO_PYRE.start;
    expect(walkRoute(HUB.reaches.pyre, [[0, 20], [0, 27]])?.to).toEqual({ region: INTO_PYRE.id, ...start });
    expect(walkRoute(mouth, [[start.x, start.z], [0, -10], [4, -11], [4, -21], [0, -34]])?.to.reach).toBe(vault.id);
    expect(walkRoute(vault, [[0, 5], [0, -31]])?.id).toBe(EMBER_GATE);
    for (const reach of [mouth, vault]) for (const exit of reach.exits) {
      const { x, z } = exit.to;
      const arrival = exit.to.region === 'hub' ? HUB.reaches.pyre : INTO_PYRE.reaches[exit.to.reach];
      expect(groundAt(arrival, x, z)).not.toBeNull();
      expect(pushOut(arrival.blockers, x, z)).toEqual({ x, z });
      expect(exitAt(arrival, x, z, () => true)).toBeNull();
    }
    const gate = vault.exits.find(exit => exit.id === EMBER_GATE)!;
    const shrine = findShrine(INTO_PYRE, 'ember-heart-shrine')!;
    expect(shrine.reach).toBe(vault.id);
    expect(targetAt(vault, shrine.x, shrine.z + 1.2, isDoorOpen)?.e.id).toBe('ember-heart-shrine');
    expect(walkRoute(vault, [[gate.to.x, gate.to.z], [0, 2.2], [shrine.x, shrine.z + 1.2]])).toBeNull();
  });

  it('opens the shortcut from the vault side and keeps it open through a save round trip', () => {
    const mouth = INTO_PYRE.reaches['kiln-mouth'], vault = INTO_PYRE.reaches['heart-vault'];
    const door = mouth.entities.find(entity => entity.id === EMBER_SHORTCUT);
    if (door?.kind !== 'door') throw new Error('missing kiln shortcut');
    expect(onSide(door, -9, 4)).toBe(false);
    expect(exitAt(mouth, -18, 4, isDoorOpen)).toBeNull();
    const fromVault = walkRoute(vault, [[0, -10], [-18.5, -10]]);
    expect(fromVault?.to.reach).toBe(mouth.id);
    expect(targetAt(mouth, fromVault!.to.x + 2, fromVault!.to.z, isDoorOpen)?.e).toBe(door);
    openDoor(door.id);
    const { file } = readFile(null);
    file.slots[0] = structuredClone(progress.get());
    replaceProgress(readFile(encodeFile(file)).file.slots[0]!);
    expect(walkRoute(mouth, [[0, 4], [-18, 4]])?.to.reach).toBe(vault.id);
  });

  it('places only known foe types on walkable ground throughout the approach', () => {
    const kinds = new Set<string>();
    for (const reach of Object.values(INTO_PYRE.reaches)) for (const e of reach.entities) {
      if (e.kind !== 'foe') continue;
      kinds.add(e.foe);
      expect(MAKERS[e.foe]).toBeDefined();
      expect(groundAt(reach, e.x, e.z)).not.toBeNull();
      expect(pushOut(reach.blockers, e.x, e.z)).toEqual({ x: e.x, z: e.z });
    }
    expect(kinds.size).toBeGreaterThanOrEqual(4);
  });
});
