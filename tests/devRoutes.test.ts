import { describe, expect, it } from 'vitest';
import { devHref, devScene, isDevMenu } from '../src/dev/routes.ts';
import { groundAt } from '../src/world/ground.ts';
import { CAMPAIGN_REGIONS, reachArrival } from '../src/world/regions/index.ts';

describe('dev URLs', () => {
  it('opens the index when the URL has no preview destination', () => {
    expect(isDevMenu(new URLSearchParams('dev&tier=phone'))).toBe(true);
    for (const route of ['boss=1', 'region=hub', 'scene=prologue', 'moment=rope', 'round2', 'bench=test']) {
      expect(isDevMenu(new URLSearchParams(`dev&${route}`))).toBe(false);
    }
    expect(isDevMenu(new URLSearchParams('tier=phone'))).toBe(false);
  });

  it('carries display settings without retaining a previous preview', () => {
    const previous = new URLSearchParams('dev&tier=phone&boss=5&scene=turn&touch&fps');
    expect(devHref(previous)).toBe('?dev&tier=phone&touch=&fps=');
    expect(devHref(previous, { region: 'burning-street', reach: 'cloth-market' }))
      .toBe('?dev&tier=phone&touch=&fps=&region=burning-street&reach=cloth-market');
  });

  it('only selects scenes in dev sessions and gives named moments priority', () => {
    expect(devScene(new URLSearchParams('scene=ending'))).toBeNull();
    expect(devScene(new URLSearchParams('dev&scene=ending'))).toBe('ending');
    expect(devScene(new URLSearchParams('dev&scene=ending&moment=draw'))).toBeNull();
    expect(devScene(new URLSearchParams('dev&scene=unknown'))).toBeNull();
  });
});

describe('campaign jump links', () => {
  it.each(CAMPAIGN_REGIONS.map(region => [region.id, region] as const))('spawns on stable ground in every %s reach', (_, region) => {
    for (const reach of Object.values(region.reaches)) {
      const { reach: id, x, z } = reachArrival(region, reach.id);
      expect(id).toBe(reach.id);
      expect(groundAt(reach, x, z)).not.toBeNull();
      expect(reach.exits.some(exit => x >= exit.x0 && x <= exit.x1 && z >= exit.z0 && z <= exit.z1)).toBe(false);
    }
    expect(reachArrival(region, 'unknown')).toBe(region.start);
  });
});
