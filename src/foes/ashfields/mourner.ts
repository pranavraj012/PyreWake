// Mourner: a shroud that shambles in slowly, three blows of life. A slow white swipe; and every third attack it closes to arm's length and grabs. A grab is white too: a guard parries it, a dodge clears it, and if it lands the hero is pulled down.
import type { Strike } from '../../boss/strike.ts';
import { Foe, type Attack, type FoeCtx, type FoeSpec } from '../foe.ts';

export const MOURNER: FoeSpec = { kind: 'mourner', life: 37, r: 0.4, speed: 0.8, reach: 0.6, kauri: 2, cooldown: 1.4, stagger: 0.6 };
/** Gap at which the grab starts (m). */
export const GRAB_GAP = 0.25;
const SWIPE: Strike = { kind: 'white', cue: 0.3, t: [0.8, 1.0], dmg: 8, mark: 'handL', box: [1.5, 0.7] };
const GRAB: Strike = { kind: 'white', cue: 0.4, t: [0.9, 1.05], dmg: 16, down: true, mark: 'handL', box: [1.0, 0.6] };
const SWIPE_ATTACK: Attack = { name: 'swipe', dur: 1.3, strikes: [SWIPE] };
const GRAB_ATTACK: Attack = { name: 'grab', dur: 1.6, strikes: [GRAB] };

export class Mourner extends Foe {
  constructor(x: number, z: number) { super(MOURNER, x, z); }

  /** True while the grab is being thrown: the view and the page stage the hold from this. */
  get grabbing(): boolean { return this.attack?.name === 'grab'; }
  /** True when the next attack is the grab. */
  get grabNext(): boolean { return (this.serial + 1) % 3 === 0; }

  /** Shambles in until the next attack's distance, then waits for its cooldown. */
  protected think(dt: number, ctx: FoeCtx): void {
    this.face(ctx);
    const want = this.grabNext ? GRAB_GAP : this.spec.reach, gap = this.gap(ctx);
    if (gap > want + 0.02) { // a little slack: without it a gap a hair above the want never closes and never attacks
      this.mode = 'approach';
      const dx = ctx.hx - this.x, dz = ctx.hz - this.z, d = Math.hypot(dx, dz) || 1, s = Math.min(this.spec.speed * dt, gap - want);
      this.x += dx / d * s; this.z += dz / d * s;
      return;
    }
    // Already at or inside the wanted gap: it stays put and the separation keeps the bodies apart.
    this.mode = 'idle';
    if (this.cooldown <= 0) { const a = this.pick(ctx); if (a && this.begin(a, ctx)) return; }
  }

  protected pick(_ctx: FoeCtx): Attack | null { return this.grabNext ? GRAB_ATTACK : SWIPE_ATTACK; }
}
