import { Foe, STAGGER_POWER, type Attack, type FoeCtx } from '../foe.ts';

const KNOCK: Attack = {
  name: 'toll-knock', dur: 1.58,
  strikes: [{ kind: 'white', cue: 0.29, t: [0.91, 1.07], box: [1.63, 0.52], mark: 'handL', dmg: 14 }],
};
const RAKE: Attack = {
  name: 'toll-rake', dur: 1.45,
  strikes: [{ kind: 'white', cue: 0.25, t: [0.85, 1.03], arc: [1.58, 55], mark: 'handL', dmg: 10 }],
};

export class TollTaker extends Foe {
  shield = 3;
  lastBlocked = false;
  recoil = 0;

  constructor(x: number, z: number) {
    super({ kind: 'toll-taker', life: 42, r: 0.47, speed: 1.16, reach: 0.59, kauri: 8, cooldown: 1.24, stagger: 0.98 }, x, z);
  }

  reset() { this.shield = 3; this.lastBlocked = false; this.recoil = 0; }

  override struck(dmg: number, power: number): boolean {
    this.lastBlocked = this.shield > 0 && !this.dead;
    if (!this.lastBlocked) return super.struck(dmg, power);
    this.recoil = 1;
    this.shield = power >= STAGGER_POWER ? 0 : this.shield - 1;
    if (this.shield === 0) super.parried();
    return false;
  }

  override parried() {
    this.shield = 0;
    this.recoil = 1;
    super.parried();
  }

  override step(dt: number, ctx: FoeCtx) {
    this.recoil = Math.max(0, this.recoil - dt * 4.5);
    super.step(dt, ctx);
  }

  protected override think(dt: number, ctx: FoeCtx) {
    this.face(ctx);
    if (this.gap(ctx) > this.spec.reach + 0.025) {
      this.mode = 'approach'; this.approach(dt, ctx); return;
    }
    this.mode = 'idle';
    if (this.cooldown === 0) this.begin(this.shield ? KNOCK : RAKE, ctx);
  }
}
