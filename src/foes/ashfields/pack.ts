// The pyre-hounds' pack: the shared timing and ring positions of one group of hounds. Headless; no rendering.
// The lead hound (lowest id still alive) advances the pack's clock once a step, so the clock is not run N times per frame.

/** What the pack needs of a member. */
export interface PackMember { id: number; dead: boolean; x: number; z: number }

/** Radius of the ring the hounds circle at, metres from the hero's centre. */
export const PACK_RING = 2.3;
/** Least gap between two lunges of one pack, seconds. */
export const PACK_SPACING = 0.25;
/** How fast the ring turns, radians per second. */
export const PACK_SPIN = 0.5;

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

  /** Whether a lunge may start now: the pack's spacing allows it. Check before spending a token; then call sent(). */
  ready(): boolean { return this.clock - this.last >= PACK_SPACING - 1e-9; }
  /** A lunge has started. */
  sent() { this.last = this.clock; }
}
