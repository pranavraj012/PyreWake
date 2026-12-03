// Region 1 (the Ashfields) lesser kinds: their FoeSpec data and spawners. Simulation only; no rendering imports.
import type { FoeSpec } from '../foe.ts';
import { MOURNER, Mourner } from './mourner.ts';
import { HOUND, spawnPack } from './hound.ts';
import { HANGING, HangingOne } from './hanging.ts';

export { Mourner, MOURNER, GRAB_GAP } from './mourner.ts';
export { Hound, HOUND, LUNGE_LEAD } from './hound.ts';
export { HangingOne, HANGING, DROP_RANGE, DROP_CUE, LAND_LEAD } from './hanging.ts';
export { HoundPack, PACK_RING, PACK_GAP, PACK_REST, PACK_BREATH, LUNGE_STRIKE_END, PACK_SPIN } from './pack.ts';

/** Every kind of the region: its data, and how many hero blows (light, 13 damage each) it takes. */
export const ASHFIELD_KINDS: Record<'mourner' | 'hound' | 'hanging', { spec: FoeSpec; blows: number }> = {
  mourner: { spec: MOURNER, blows: 3 },
  hound: { spec: HOUND, blows: 2 },
  hanging: { spec: HANGING, blows: 2 },
};

export const spawnMourner = (x: number, z: number): Mourner => new Mourner(x, z);
export const spawnHanging = (x: number, z: number): HangingOne => new HangingOne(x, z);
export { spawnPack };

// The region elite: the Gravedigger (not in ASHFIELD_KINDS: that table is the lesser kinds, counted in light blows).
export { Gravedigger, spawnGravedigger, LINGER, BURY_AFTER, BURY_GAP } from "./gravedigger.ts";
export type { Grave, Note } from "./gravedigger.ts";
export { GRAVEDIGGER, BURY, RIDE, HOLE, STUCK, BLIND, EXPOSED_BONUS, CUT_AT, SHOVEL_MIN, heroSink } from "./gravediggerMoves.ts";
