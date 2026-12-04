import { describe, expect, it } from 'vitest';
import { campaignWay, passageDenial } from '../src/world/campaignWay.ts';
import { fresh } from '../src/game/progress.ts';
import { groundAt, pushOut } from '../src/world/ground.ts';
import { CAMPAIGN_REGIONS } from '../src/world/regions/index.ts';
import { HUB } from '../src/world/regions/hub.ts';
import { GHATS, TOLL_TAKERS } from '../src/world/regions/ghats.ts';
import { BOATWRIGHT } from '../src/foes/ghats/riverFoes.ts';
import { BURNING_STREET, STREET_HERALD } from '../src/world/regions/burningStreet.ts';

describe('campaign wayfinding', () => {
  it('redirects the lamps at the Last Pyre as each new road opens', () => {
    const p = fresh();
    const route = () => campaignWay(HUB, HUB.reaches.pyre, p)?.exit.id;
    expect(route()).toBe('to-ashfields');
    p.burned.push('king', 'river', 'hours');
    expect(route()).toBe('to-burning-street');
    p.burned.push('unburned');
    expect(route()).toBe('to-into-pyre');
    p.burned.push('ember');
    expect(route()).toBeUndefined();
  });

  it('keeps guarded thresholds dark until the same flags permit passage', () => {
    const p = fresh();
    const walk = campaignWay(GHATS, GHATS.reaches['lamp-banks'], p)!;
    const ferry = campaignWay(GHATS, GHATS.reaches['toll-quay'], p)!;
    const street = campaignWay(BURNING_STREET, BURNING_STREET.reaches['procession-rise'], p)!;
    expect([walk.exit.id, ferry.exit.id, street.exit.id]).toEqual(['to-toll-quay', 'board-ferry', 'unburned-gate']);
    for (const way of [walk, ferry, street]) {
      expect(passageDenial(way.exit, p)).toBeTruthy();
      expect(way.lamps.some(lamp => lamp.threshold)).toBe(false);
    }
    p.flags[BOATWRIGHT] = p.flags[STREET_HERALD] = p.flags[TOLL_TAKERS[0]] = true;
    expect(passageDenial(ferry.exit, p)).toBeTruthy();
    p.flags[TOLL_TAKERS[1]] = true;
    for (const [region, reach] of [[GHATS, GHATS.reaches['lamp-banks']], [GHATS, GHATS.reaches['toll-quay']],
      [BURNING_STREET, BURNING_STREET.reaches['procession-rise']]] as const) {
      const way = campaignWay(region, reach, p)!;
      expect(passageDenial(way.exit, p)).toBeNull();
      expect(way.lamps.filter(lamp => lamp.threshold)).toHaveLength(2);
    }
  });

  it('places lamps on the route and leaves shortcuts unselected', () => {
    const p = fresh();
    p.burned.push('king', 'river', 'hours', 'unburned');
    for (const region of CAMPAIGN_REGIONS) for (const reach of Object.values(region.reaches)) {
      const way = campaignWay(region, reach, p)!;
      expect(reach.exits).toContain(way.exit);
      expect(way.exit.needs).toBeUndefined();
      expect(way.lamps.length).toBeGreaterThan(2);
      for (const { x, z } of way.lamps) {
        expect(groundAt(reach, x, z), `${region.id}/${reach.id} ${x},${z}`).not.toBeNull();
        expect(pushOut(reach.blockers, x, z, 0.08), `${region.id}/${reach.id} ${x},${z}`).toEqual({ x, z });
      }
    }
  });
});
