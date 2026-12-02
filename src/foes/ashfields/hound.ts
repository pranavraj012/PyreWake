// Pyre-hound: two blows of life, fast, in packs of three or four. The pack circles the hero at a radius and lunges in turn (pack.ts). The lunge is red: dodge only.
import type { Strike } from '../../boss/strike.ts';
import { Foe, type Attack, type FoeCtx, type FoeSpec } from '../foe.ts';
import { HoundPack, PACK_RING, type PackMember } from './pack.ts';

export const HOUND: FoeSpec = { kind: 'hound', life: 25, r: 0.3, speed: 4.2, reach: 1.6, kauri: 1, cooldown: 0.8, stagger: 0.45 };
/** Cue lead of the lunge (s): the crouch shows for this long before it comes. */
export const LUNGE_LEAD = 0.5;
const LUNGE: Strike = { kind: 'red', cue: 0.2, t: [0.7, 0.85], dmg: 9, mark: 'head', box: [2.2, 0.6] };
const LUNGE_ATTACK: Attack = { name: 'lunge', dur: 1.0, strikes: [LUNGE] };

export class Hound extends Foe implements PackMember {
  readonly pack: HoundPack;

  constructor(pack: HoundPack, x: number, z: number) {
    super(HOUND, x, z);
    this.pack = pack;
    pack.join(this);
  }

  step(dt: number, ctx: FoeCtx): void {
    this.pack.tick(dt, this);
    super.step(dt, ctx);
  }

  /** Keeps to its place on the ring, facing the hero; lunges from the ring when the pack allows. */
  protected think(dt: number, ctx: FoeCtx): void {
    this.face(ctx);
    const s = this.pack.slot(this, ctx.hx, ctx.hz), dx = s.x - this.x, dz = s.z - this.z, d = Math.hypot(dx, dz);
    if (d > 0.05) { const v = Math.min(d, this.spec.speed * dt); this.x += dx / d * v; this.z += dz / d * v; }
    const placed = d < 0.4;
    this.mode = placed ? 'circle' : 'approach';
    if (placed && this.cooldown <= 0) { const a = this.pick(ctx); if (a) this.begin(a, ctx); }
  }

  protected pick(ctx: FoeCtx): Attack | null {
    if (!this.pack.ready()) return null;
    if (!ctx.token(this)) return null;
    this.pack.sent();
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
