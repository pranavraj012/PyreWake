// One step of the hero through a reach: the motor (its own walk and combat, unchanged), then the world's push out of walls and
// doors, the walkable clamp on the ground, and the exit or fall under the feet. Headless: no rendering, no DOM.
import type { Motor, Press } from '../player/motor.ts';
import type { Blocker, Exit, Reach, Region } from './reach.ts';
import { groundAt, pushOut, solids, walk, HERO_R } from './ground.ts';
import { exitAt } from './travel.ts';

/** Where the hero is: the reach they stand in and the ground height under them. */
export interface Place { reach: string; h: number }

export interface Stepped {
  /** The ground height now (the view adds the motor's jump height). */
  h: number;
  /** Walked into a hole. */
  fell: boolean;
  /** An exit the hero is standing in and may take now. */
  exit: Exit | null;
}

/** Advances the hero by dt. mx, mz: the wanted walk (world space, 0-1). `isOpen` says which doors are open. */
export function stepHero(reach: Reach, place: Place, m: Motor, dt: number, mx: number, mz: number, presses: Press[], isOpen: (door: string) => boolean, drive?: (dt: number, mx: number, mz: number, presses: Press[]) => void): Stepped {
  const bs = solids(reach, isOpen);
  // the motor pushes against circles itself: give it the reach's circles (its arena clamp is set by the page)
  m.blockers = bs.filter((b): b is Extract<Blocker, { kind: 'circle' }> => b.kind === 'circle');
  const prev = { x: m.x, z: m.z };
  // `drive` runs the motor in the encounter's hands (foes, blows, hurt); with none, the motor alone
  if (drive) drive(dt, mx, mz, presses); else m.step(dt, mx, mz, presses);
  const p = pushOut(bs, m.x, m.z, HERO_R);
  const w = walk(reach, { x: prev.x, z: prev.z, h: place.h }, p, m.y > 0.05);
  m.x = w.x; m.z = w.z;
  place.h = w.h;
  const exit = w.fell ? null : exitAt(reach, w.x, w.z, isOpen);
  return { h: w.h, fell: w.fell, exit };
}

/** The ground height where the hero would stand at (x, z) in a reach, or null over a hole. For placing the hero on arrival. */
export function heightAt(region: Region, reachId: string, x: number, z: number): number | null {
  const r = region.reaches[reachId];
  return r ? groundAt(r, x, z) : null;
}
