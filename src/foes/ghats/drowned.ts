import { Foe, type Attack, type FoeCtx, type HeroHold } from '../foe.ts';

export const RISE_TIME = 1.55;
const CLING: Attack = {
  name: 'cling', dur: 1.7,
  strikes: [{ kind: 'red', mark: 'handL', cue: 0.32, t: [0.94, 1.12], box: [1.65, 0.65], dmg: 8, seize: 'cling' }],
};

/** An offering lamp warns the player while the body is still under the surface. */
export class Drowned extends Foe {
  risen = 0;
  private grip = 0;
  constructor(x: number, z: number) {
    super({ kind: 'drowned', life: 34, r: 0.42, speed: 1.35, reach: 0.64, kauri: 4, cooldown: 1.5, stagger: 0.65 }, x, z);
  }
  override get lockable() { return this.risen >= RISE_TIME * 0.45; }
  override get hittable() { return this.lockable; }
  override get solid() { return this.lockable; }
  override get holding() { return this.grip > 0 && !this.dead; }
  reset() { this.risen = this.grip = 0; }
  override mash() { this.grip = Math.max(0, this.grip - 0.3); }
  override seize(_kind: string, hero: HeroHold) {
    this.breakAttack();
    this.grip = 0.85;
    this.mode = 'hold';
    this.cooldown = 2.1;
    hero.hurt(8, false, this.yaw + Math.PI);
  }
  override step(dt: number, ctx: FoeCtx) {
    if (this.dead) return;
    if (this.grip > 0) {
      this.grip = Math.max(0, this.grip - dt);
      if (!ctx.hero?.dead) ctx.hero?.pin(this.x + Math.sin(this.yaw) * 0.86, this.z + Math.cos(this.yaw) * 0.86, this.yaw + Math.PI);
      return;
    }
    if (this.risen < RISE_TIME) {
      this.risen = Math.min(RISE_TIME, this.risen + dt);
      this.face(ctx);
      this.mode = 'rise';
      return;
    }
    super.step(dt, ctx);
  }
  protected override think(dt: number, ctx: FoeCtx) {
    this.face(ctx);
    if (this.gap(ctx) > this.spec.reach + 0.03) {
      this.mode = 'approach';
      this.approach(dt, ctx);
    } else if (this.cooldown <= 0) {
      this.begin(CLING, ctx);
    } else this.mode = 'idle';
  }
}
