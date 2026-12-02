// Lohar the Smith in the Gravedigger's pit: speaking to him frees him (a flag in progress), and when the talk is over he goes up to the Last Pyre.
// Headless: flags only. The talk itself is src/story/people/lohar.ts; the pit and the hub's anvil are markers in src/world/regions.
import { progress } from '../game/progress.ts';

export const START_LOHAR_FREE = 'lohar.freed';
export const LOHAR_HUB = 'lohar.hub';

/** Is he still in the pit (the yard's marker)? */
export const loharInYard = (): boolean => !progress.get().flags[LOHAR_HUB];
/** Is he at the hub (the hub's marker)? */
export const loharAtHub = (): boolean => !!progress.get().flags[LOHAR_HUB];
/** Has he been freed? */
export const loharFreed = (): boolean => !!progress.get().flags[START_LOHAR_FREE];

/** The earth gives: he is freed. (He stays by the pit until the talk is over.) Returns true the first time. */
export function freeLohar(): boolean {
  if (loharFreed()) return false;
  progress.change(p => { p.flags[START_LOHAR_FREE] = true; });
  return true;
}

/** The talk is over: he goes to the Last Pyre. */
export function sendLoharToHub(): void {
  if (!loharFreed() || loharAtHub()) return;
  progress.change(p => { p.flags[LOHAR_HUB] = true; });
}
