// Exits between reaches, and which reaches are in memory. Pure: the page does the meshes (see src/world/reachView.ts).
import type { Exit, Reach } from './reach.ts';

/** The progress flag a door's open state lives under. */
export const doorFlag = (id: string) => 'door:' + id;

/** The exit the hero stands in, if one is open to them. */
export function exitAt(reach: Reach, x: number, z: number, isOpen: (door: string) => boolean): Exit | null {
  for (const e of reach.exits) {
    if (x < e.x0 || x > e.x1 || z < e.z0 || z > e.z1) continue;
    if (e.needs && !isOpen(e.needs)) continue;
    return e;
  }
  return null;
}

/** Keeps at most `cap` reaches loaded (two by default: the one you are in and the one you came from). Loading and unloading are
 *  the caller's callbacks. The reach being entered and the one kept (the current one) are never unloaded. */
export class Streamer {
  private order: string[] = [];
  private cap: number;
  private load: (id: string) => void;
  private unload: (id: string) => void;
  constructor(cap: number, load: (id: string) => void, unload: (id: string) => void) {
    this.cap = cap; this.load = load; this.unload = unload;
  }
  /** The reaches in memory, least recently used first. */
  get loaded(): readonly string[] { return this.order; }
  has(id: string): boolean { return this.order.includes(id); }
  /** Makes `id` loaded and most recent. `keep` (default: `id`) is the reach the hero stands in, which is never dropped. */
  ensure(id: string, keep: string = id): void {
    if (this.order.includes(id)) this.order = this.order.filter(x => x !== id);
    else this.load(id);
    this.order.push(id);
    while (this.order.length > this.cap) {
      const victim = this.order.find(x => x !== id && x !== keep);
      if (victim === undefined) break;
      this.order = this.order.filter(x => x !== victim);
      this.unload(victim);
    }
  }
}
