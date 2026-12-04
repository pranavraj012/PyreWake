import { ASHFIELDS } from './ashfields.ts';
import { BURNING_STREET } from './burningStreet.ts';
import { GHATS } from './ghats.ts';
import { HILL_ROAD } from './hillRoad.ts';
import { HUB } from './hub.ts';
import { INTO_PYRE } from './intoPyre.ts';
import type { Region } from '../reach.ts';

export const CAMPAIGN_REGIONS = [ASHFIELDS, GHATS, HILL_ROAD, HUB, BURNING_STREET, INTO_PYRE] as const;

/** Spawn on the normal arrival side of the reach, using the same destinations as world travel. */
export function reachArrival(region: Region, reach: string): Region['start'] {
  if (reach === region.start.reach || !Object.hasOwn(region.reaches, reach)) return region.start;
  const exit = Object.values(region.reaches).flatMap(r => r.exits).find(e =>
    !e.boss && !e.needs && (!e.to.region || e.to.region === region.id) && e.to.reach === reach);
  return exit?.to ?? region.start;
}
