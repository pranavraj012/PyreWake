import { Foe, type Attack, type FoeCtx } from '../foe.ts';

export const STREET_FIRE = 'street-fire';
export const WAIL = 'street-wail';
export const HERALD_CALL = 'herald-call';
export const SHROUD_THRUST = 'shroud-thrust';

const TORCH_FIRE: Attack = { name: STREET_FIRE, dur: 2.35, strikes: [
  { kind: 'ground', mark: 'handL', cue: 0.35, t: [1.25, 1.4], dmg: 12,
    zones: [{ shape: 'line', at: 'self', len: 8.5, half: 0.68, delay: 0.9 }] },
] };
const TORCH_SWEEP: Attack = { name: 'torch-sweep', dur: 1.8, strikes: [
  { kind: 'white', mark: 'handL', cue: 0.30, t: [0.95, 1.1], dmg: 11, arc: [2.7, 80] },
] };
const CRY: Attack = { name: WAIL, dur: 1.8, strikes: [] };
const SHOVE: Attack = { name: 'wailer-shove', dur: 1.65, strikes: [
  { kind: 'white', mark: 'handL', cue: 0.32, t: [0.98, 1.12], dmg: 8, arc: [2.1, 65] },
] };
const THRUST: Attack = { name: SHROUD_THRUST, dur: 2.9, strikes: [
  { kind: 'red', mark: 'handL', cue: 0.40, t: [1.1, 1.28], dmg: 15, box: [3.0, 0.52] },
] };
const CALL: Attack = { name: HERALD_CALL, dur: 3.3, strikes: [
  { kind: 'ground', mark: 'head', cue: 1.4, t: [2.3, 2.45], dmg: 16, down: true,
    zones: [-0.52, 0, 0.52].map(yaw => ({ shape: 'line' as const, at: 'self' as const, len: 16, half: 0.72, yaw, delay: 0.9 })) },
] };
const STANDARD: Attack = { name: 'herald-sweep', dur: 2.2, strikes: [
  { kind: 'white', mark: 'handL', cue: 0.45, t: [1.12, 1.28], dmg: 18, arc: [3.8, 100] },
] };

/** A long casting reach must not become an instant retreat when the hero closes in. */
abstract class StreetCaster extends Foe {
  protected override orbit(dt: number, ctx: FoeCtx) {
    const x = this.x, z = this.z;
    super.orbit(dt, ctx);
    const dx = this.x - x, dz = this.z - z, distance = Math.hypot(dx, dz), limit = this.spec.speed * dt;
    if (distance > limit) { this.x = x + dx / distance * limit; this.z = z + dz / distance * limit; }
  }
}

export class TorchBearer extends StreetCaster {
  constructor(x: number, z: number) { super({ kind: 'torch-bearer', life: 54, r: 0.48, speed: 1.28, reach: 6.1, kauri: 9, cooldown: 1.6, stagger: 1.0 }, x, z); }
  protected override pick(ctx: FoeCtx) { return this.gap(ctx) < 1.9 && this.serial % 2 ? TORCH_SWEEP : TORCH_FIRE; }
  protected override face(ctx: FoeCtx) { if (!this.attack || this.mt < 0.35) super.face(ctx); }
}

export class Wailer extends Foe {
  allies: () => readonly Foe[] = () => [];
  healed: Foe[] = [];
  healPulse = 0;
  private didHeal = false;
  constructor(x: number, z: number) { super({ kind: 'wailer', life: 42, r: 0.44, speed: 1.05, reach: 7, kauri: 12, cooldown: 6, stagger: 1.2 }, x, z); }
  reset() { this.healed = []; this.healPulse = 0; this.didHeal = false; }
  private recipients() { return this.allies().filter(f => f !== this && !f.dead && !(f instanceof Wailer) && !(f instanceof Herald) && f.life < f.spec.life && Math.hypot(f.x - this.x, f.z - this.z) <= 8); }
  protected override think(dt: number, ctx: FoeCtx) {
    if (this.cooldown <= 0 && this.recipients().length) {
      if (this.begin(CRY, ctx)) { this.didHeal = false; this.healed = []; return; }
    }
    if (this.gap(ctx) < 1.4 && this.cooldown <= 0) { this.begin(SHOVE, ctx); return; }
    if (this.gap(ctx) > 7) { this.mode = 'approach'; this.approach(dt, ctx); }
    else { this.face(ctx); this.mode = 'idle'; }
  }
  override step(dt: number, ctx: FoeCtx) {
    this.healPulse = Math.max(0, this.healPulse - dt);
    super.step(dt, ctx);
    if (this.dead || this.stunT > 0 || this.mode !== WAIL || this.mt < 1.4 || this.didHeal) return;
    this.didHeal = true; this.healed = this.recipients(); this.healPulse = 0.8;
    for (const f of this.healed) f.life = Math.min(f.spec.life, f.life + 14);
  }
}

export class Shrouded extends Foe {
  private lastHero = { x: 0, z: 0 };
  /** Read at damage time, before Encounter advances foes: never a one-frame-old defense. */
  hero: () => { x: number; z: number } = () => this.lastHero;
  constructor(x: number, z: number) { super({ kind: 'shrouded', life: 72, r: 0.52, speed: 1.1, reach: 1.8, kauri: 14, cooldown: 1.4, stagger: 1.2 }, x, z); }
  override get hittable() { const p = this.hero(); return (p.x - this.x) * Math.sin(this.yaw) + (p.z - this.z) * Math.cos(this.yaw) < -0.05; }
  override get guardsBlade() { return true; }
  reset() { this.lastHero = { x: this.x, z: this.z }; }
  protected override pick() { return THRUST; }
  protected override face(ctx: FoeCtx) { if (!this.attack || this.mt < 0.4) super.face(ctx); }
  protected override think(dt: number, ctx: FoeCtx) {
    // A slow turn between attacks leaves a flank; it never snaps its back away from a dodge.
    const wanted = Math.atan2(ctx.hx - this.x, ctx.hz - this.z);
    let turn = wanted - this.yaw; turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
    this.yaw += Math.max(-dt * 1.1, Math.min(dt * 1.1, turn));
    if (this.gap(ctx) > this.spec.reach) { this.mode = 'approach'; this.x += Math.sin(this.yaw) * this.spec.speed * dt; this.z += Math.cos(this.yaw) * this.spec.speed * dt; }
    else if (this.cooldown <= 0 && Math.abs(turn) < 0.4) this.begin(THRUST, ctx);
    else this.mode = 'idle';
  }
  override step(dt: number, ctx: FoeCtx) { this.lastHero.x = ctx.hx; this.lastHero.z = ctx.hz; super.step(dt, ctx); }
}

export class Herald extends StreetCaster {
  constructor(x: number, z: number) { super({ kind: 'herald', life: 160, r: 0.72, speed: 1.4, reach: 10, kauri: 45, iron: 1, cooldown: 1.8, stagger: 1.4 }, x, z); }
  protected override pick(ctx: FoeCtx) { return this.gap(ctx) < 2.8 && this.serial % 2 ? STANDARD : CALL; }
  protected override face(ctx: FoeCtx) { if (!this.attack || this.mt < 0.45) super.face(ctx); }
}

export type StreetFoe = TorchBearer | Wailer | Shrouded | Herald;
export const isStreetFoe = (f: Foe): f is StreetFoe => f instanceof TorchBearer || f instanceof Wailer || f instanceof Shrouded || f instanceof Herald;
