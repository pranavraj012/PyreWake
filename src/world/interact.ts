// The one interact button: which thing in the reach is in reach, what it says it does, and what pressing it does.
// Pure: the prompt on screen is src/world/panel.ts.
import type { Entity, Reach } from './reach.ts';
import { progress } from '../game/progress.ts';
import { doorFlag } from './travel.ts';

/** Metres from the hero to a thing, for the prompt to show. */
export const INTERACT_RANGE = 1.6;

export interface Target { e: Entity; verb: 'Rest' | 'Open' | 'Speak' | 'Take' }

/** The progress flag a pickup's taken state lives under. */
export const takenFlag = (id: string) => 'taken:' + id;

/** Whether (x, z) is on the side a door opens from (a door with no `openFrom` opens from anywhere). */
export function onSide(e: Extract<Entity, { kind: 'door' }>, x: number, z: number): boolean {
  if (!e.openFrom) return true;
  const cx = (e.x0 + e.x1) / 2, cz = (e.z0 + e.z1) / 2;
  return e.openFrom === 'x-' ? x < cx : e.openFrom === 'x+' ? x > cx : e.openFrom === 'z-' ? z < cz : z > cz;
}

/** Whether a person marked `when` is here now: the flag is set (or, with a leading !, clear). No mark: always. */
export function here(when?: string): boolean {
  if (!when) return true;
  const neg = when.startsWith('!'), set = !!progress.get().flags[neg ? when.slice(1) : when];
  return neg ? !set : set;
}

/** The nearest interactable within range, or null. A door that is open is nothing to press. */
export function targetAt(reach: Reach, x: number, z: number, isOpen: (door: string) => boolean, range = INTERACT_RANGE, h = 0): Target | null {
  let best: Target | null = null, bd = Infinity;
  for (const e of reach.entities) {
    let d: number, verb: Target['verb'];
    if (e.kind === 'shrine') { d = Math.hypot(e.x - x, e.z - z); verb = 'Rest'; }
    else if (e.kind === 'speak') { if (!here(e.when)) continue; d = Math.hypot(e.x - x, e.z - z); verb = 'Speak'; }
    else if (e.kind === 'pickup') {
      if (progress.get().flags[takenFlag(e.id)] || (e.minH !== undefined && h < e.minH)) continue;
      d = Math.hypot(e.x - x, e.z - z); verb = 'Take';
    } else if (e.kind === 'door') {
      if (isOpen(e.id)) continue;
      if (e.openFrom && !onSide(e, x, z)) continue;
      // distance to the leaf's near face
      const dx = Math.max(e.x0 - x, 0, x - e.x1), dz = Math.max(e.z0 - z, 0, z - e.z1);
      d = Math.hypot(dx, dz); verb = 'Open';
    } else continue;
    if (d <= range && d < bd) { best = { e, verb }; bd = d; }
  }
  return best;
}

/** What the press does. Rest is in shrine.ts (needs progress and the vitals); a door sets its flag; speech is the caller's. */
export type Done = { kind: 'rest'; id: string } | { kind: 'open'; id: string } | { kind: 'speak'; id: string } | { kind: 'take'; id: string } | null;

/** Opens a door: sets its flag in progress. Returns what happened. */
export function openDoor(id: string): Done {
  progress.change(p => { p.flags[doorFlag(id)] = true; });
  return { kind: 'open', id };
}

/** Whether a door's flag is set in progress. */
export function isDoorOpen(id: string): boolean {
  return progress.get().flags[doorFlag(id)] === true;
}

/** Takes a pickup: its flag is set (it stays gone) and what it gives goes into progress. */
export function takePickup(e: Extract<Entity, { kind: 'pickup' }>): Done {
  progress.change(p => {
    p.flags[takenFlag(e.id)] = true;
    p.kauri += e.give.kauri ?? 0; p.iron += e.give.iron ?? 0; p.beads += e.give.beads ?? 0;
  });
  return { kind: 'take', id: e.id };
}

/** Presses the target: a door opens, a shrine rests (through the caller's rest), speech is handed back. */
export function press(t: Target, onRest: (id: string) => void, onSpeak: (id: string) => void): Done {
  if (t.e.kind === 'door') return openDoor(t.e.id);
  if (t.e.kind === 'pickup') return takePickup(t.e);
  if (t.e.kind === 'shrine') { onRest(t.e.id); return { kind: 'rest', id: t.e.id }; }
  if (t.e.kind === 'speak') { onSpeak(t.e.id); return { kind: 'speak', id: t.e.id }; }
  return null;
}
