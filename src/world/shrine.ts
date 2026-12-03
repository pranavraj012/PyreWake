// Shrines: rest (heal, refill the flasks, save), the respawn point, the flask, and the fall. Progress (src/game/progress.ts) holds
// what persists; the hero's health in the world is `Vitals` (not saved: a fight keeps its own).
import { progress, rest, die, stats, flaskCapacity, type Progress } from '../game/progress.ts';
import { findShrine, type Region } from './reach.ts';

/** The world's life at the base stats (the progress life multiplier scales it). */
export const WORLD_LIFE = 100;
/** A flask heals this share of the full life, at strength 0. */
export const FLASK_SHARE = 0.35;

export interface Vitals { hp: number; max: number }

export function maxLife(p: Readonly<Progress>): number {
  return Math.round(WORLD_LIFE * stats(p as Progress).life);
}

/** Full health, for a fresh hero. */
export function freshVitals(p: Readonly<Progress>): Vitals {
  const max = maxLife(p);
  return { hp: max, max };
}

/** Rests at a shrine: it becomes the place you wake at (and is remembered lit), the flasks refill, the health is full, and the game is
 *  saved through `save` (the caller's Saves.write, if there is one). The world's foes would wake here too (none yet). */
export function restAt(region: Region, shrine: string, v: Vitals, save?: () => unknown): void {
  progress.change(p => {
    rest(p, region.id, shrine);
    p.flasks.capacity = flaskCapacity(p);
    p.flasks.count = p.flasks.capacity;
  });
  v.max = maxLife(progress.get());
  v.hp = v.max;
  save?.();
}

/** Drinks a flask if one is left and the hero is hurt. True if one was drunk. */
export function drink(v: Vitals): boolean {
  let drunk = false;
  progress.change(p => {
    if (p.flasks.count <= 0 || v.hp >= v.max) return;
    p.flasks.count--;
    v.hp = Math.min(v.max, v.hp + v.max * FLASK_SHARE * stats(p).flaskHeal);
    drunk = true;
  });
  return drunk;
}

/** Where the hero wakes: the shrine they last rested at (in this region), else the region's start. Full health. */
export function respawn(region: Region, v: Vitals): { reach: string; x: number; z: number; yaw: number } {
  v.max = maxLife(progress.get());
  v.hp = v.max;
  const at = progress.get().at;
  const s = at.region === region.id && at.shrine ? findShrine(region, at.shrine) : null;
  if (s) return { reach: s.reach, x: s.x, z: s.z, yaw: Math.PI };
  return { ...region.start };
}

/** The hero walked into a hole: what they carry lies where they fell (progress.die). Returns where they wake. */
export function fall(region: Region, x: number, z: number, v: Vitals): { reach: string; x: number; z: number; yaw: number } {
  progress.change(p => die(p, region.id, x, z));
  return respawn(region, v);
}
