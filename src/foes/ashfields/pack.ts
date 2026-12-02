// The pyre-hounds' pack: the shared timing and ring positions of one group of hounds. Headless; no rendering.
// One lunge is in flight at a time. The lead hound (lowest id still alive) advances the pack's clock once a step, so the clock is not run N times per frame.

/** What the pack needs of a member. */
export interface PackMember { id: number; dead: boolean; x: number; z: number }

/** Radius of the ring the hounds circle at, metres from the hero's centre. */
export const PACK_RING = 2.3;
/** How fast the ring turns, radians per second. */
export const PACK_SPIN = 0.5;
/** A lunge's strike window ends this long after it starts (s); must match the lunge in hound.ts. */
export const LUNGE_STRIKE_END = 0.85;
/** Rest after that window before another hound may wind up (s): the floor the pack keeps. */
export const PACK_REST = 0.4;
/** Extra breath between two lunge starts (s), on top of the floor: the pack reads as a threat, not a barrage. */
export const PACK_BREATH = 1.95;
/** Least gap between two lunge starts of one pack, seconds. */
export const PACK_GAP = LUNGE_STRIKE_END + PACK_REST + PACK_BREATH;

export class HoundPack {
  readonly members: PackMember[] = [];
  /** Pack time, seconds. */
  clock = 0;
  /** Ring angle, radians. */
  phase = 0;
  private last = -100;

  join(m: PackMember) { this.members.push(m); }
  get alive(): PackMember[] { return this.members.filter(m => !m.dead); }

  /** Advances the clock once per frame: only the lead hound does it. */
  tick(dt: number, who: PackMember) {
    let lead: PackMember | null = null;
    for (const m of this.alive) if (!lead || m.id < lead.id) lead = m;
    if (lead !== who) return;
    this.clock += dt; this.phase += PACK_SPIN * dt;
  }

  /** A member's place on the ring, evenly spaced among the living members, measured round from the hero. */
  slot(m: PackMember, hx: number, hz: number): { x: number; z: number } {
    const living = this.alive.slice().sort((a, b) => a.id - b.id);
    const i = Math.max(0, living.indexOf(m)), n = Math.max(1, living.length);
    const a = this.phase + i * (2 * Math.PI / n);
    return { x: hx + Math.sin(a) * PACK_RING, z: hz + Math.cos(a) * PACK_RING };
  }

  /** Whether member m may wind up a lunge now: the pack's gap since the last start has passed, and m has waited longest of the living members (so every hound gets its turn). Check before spending a token; then call sent(m). */
  ready(m: PackMember): boolean {
    if (this.clock - this.last < PACK_GAP - 1e-9) return false;
    let turn: PackMember | null = null;
    for (const o of this.alive) if (!turn || this.lastOf(o) < this.lastOf(turn) || (this.lastOf(o) === this.lastOf(turn) && o.id < turn.id)) turn = o;
    return turn === m;
  }
  /** A lunge has started from m. */
  sent(m: PackMember) { this.last = this.clock; this.lunged.set(m, this.clock); }

  private lunged = new Map<PackMember, number>();
  private lastOf(m: PackMember): number { return this.lunged.get(m) ?? -100; }
}
