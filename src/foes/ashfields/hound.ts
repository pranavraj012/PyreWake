// Pyre-hound: two blows of life, fast, in packs of three or four. The pack circles the hero on a ring; one hound lunges at a time (pack.ts), and the rest circle and feint: a short hop in with no strike. The lunge is red: dodge only.
import type { Strike } from '../../boss/strike.ts';
import { Foe, type Attack, type FoeCtx, type FoeSpec } from '../foe.ts';
import { HoundPack, PACK_RING, type PackMember } from './pack.ts';

export const HOUND: FoeSpec = { kind: 'hound', life: 25, r: 0.3, speed: 4.2, reach: 1.6, kauri: 1, cooldown: 2.2, stagger: 0.45 };
/** Cue lead of the lunge (s): the crouch shows for this long before it comes. */
export const LUNGE_LEAD = 0.5;
/** A feint hop lasts this long (s); it goes in for the first half. */
export const FEINT_T = 0.6;
const LUNGE: Strike = { kind: 'red', cue: 0.2, t: [0.7, 0.85], dmg: 9, mark: 'head', box: [2.2, 0.6] };
const LUNGE_ATTACK: Attack = { name: 'lunge', dur: 1.0, strikes: [LUNGE] };

export class Hound extends Foe implements PackMember {
  readonly pack: HoundPack;
  /** Seconds left in a feint hop (0 when not feinting). */
  feintT = 0;
  /** Seconds until the next feint may start. */
  feintCd: number;

  constructor(pack: HoundPack, x: number, z: number) {
    super(HOUND, x, z);
    this.pack = pack;
    this.feintCd = 1.5 + (this.id % 3) * 0.5; // staggered, so the pack's feints do not share a frame
    pack.join(this);
  }

  step(dt: number, ctx: FoeCtx): void {
    this.pack.tick(dt, this);
    super.step(dt, ctx);
  }

  /** Keeps to its place on the ring, facing the hero; lunges from the ring when the pack allows, otherwise feints now and then. */
  protected think(dt: number, ctx: FoeCtx): void {
    this.face(ctx);
    const s = this.pack.slot(this, ctx.hx, ctx.hz), dx = s.x - this.x, dz = s.z - this.z, d = Math.hypot(dx, dz);
    if (d > 0.05) { const v = Math.min(d, this.spec.speed * dt); this.x += dx / d * v; this.z += dz / d * v; }
    const placed = d < 0.4;
    this.mode = placed ? 'circle' : 'approach';
    if (placed && this.cooldown <= 0) { const a = this.pick(ctx); if (a) { this.begin(a, ctx); return; } }
    if (placed && this.feintT <= 0) { this.feintCd -= dt; if (this.feintCd <= 0) { this.feintT = FEINT_T; this.feintCd = 2.2 + (this.id % 3) * 0.5; } }
    if (this.feintT > 0) {
      // a hop in and back: no strike, no token, only the look of one
      this.mode = 'feint';
      const hx = ctx.hx - this.x, hz = ctx.hz - this.z, hd = Math.hypot(hx, hz) || 1, k = this.feintT > FEINT_T / 2 ? 1 : -1;
      this.x += hx / hd * k * 1.6 * dt; this.z += hz / hd * k * 1.6 * dt;
      this.feintT -= dt;
    }
  }

  protected pick(ctx: FoeCtx): Attack | null {
    if (!this.pack.ready(this)) return null;
    if (!ctx.token(this)) return null;
    this.pack.sent(this);
    return LUNGE_ATTACK;
  }
}

/** A pack of `n` hounds on one ring; the ring starts round (x, z). */
export function spawnPack(n: number, x = 0, z = 0): { pack: HoundPack; hounds: Hound[] } {
  const pack = new HoundPack(), hounds: Hound[] = [];
  for (let i = 0; i < n; i++) {
    const a = i * (2 * Math.PI / Math.max(1, n));
    hounds.push(new Hound(pack, x + Math.sin(a) * PACK_RING, z + Math.cos(a) * PACK_RING));
  }
  return { pack, hounds };
}
