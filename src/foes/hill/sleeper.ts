import { Foe, type Attack, type FoeCtx } from '../foe.ts';

export const SLEEPER_RISE = 0.88;
export const ASH_WAKE = 'sleeper-ash';

const BURST: Attack = {
  name: ASH_WAKE, dur: 1.46,
  strikes: [{ kind: 'ground', mark: 'head', cue: 0.34, t: [0.94, 1.04], dmg: 13,
    zones: [{ shape: 'circle', at: 'self', r: 2.4, delay: 0.60 }] }],
};
const SWIPE: Attack = {
  name: 'sleeper-swipe', dur: 1.17,
  strikes: [{ kind: 'white', mark: 'handL', cue: 0.30, t: [0.74, 0.86], dmg: 9, arc: [1.75, 63] }],
};

export class Sleeper extends Foe {
  risen = 0;
  private burst = false;

  constructor(x: number, z: number) {
    super({ kind: 'sleeper', life: 34, r: 0.37, speed: 1.6, reach: 0.7, kauri: 4, cooldown: 1.1, stagger: 0.65 }, x, z);
  }

  reset() { this.risen = 0; this.burst = false; this.yaw = 0; }
  override get lockable() { return this.risen >= SLEEPER_RISE * 0.64; }
  override get hittable() { return this.lockable; }
  override get solid() { return this.risen >= SLEEPER_RISE; }

  protected override think(dt: number, ctx: FoeCtx) {
    if (this.risen < SLEEPER_RISE) {
      this.mode = 'rise';
      this.risen = Math.min(SLEEPER_RISE, this.risen + dt);
      if (this.risen > SLEEPER_RISE * 0.62) this.face(ctx);
      return;
    }
    this.face(ctx);
    if (!this.burst && this.begin(BURST, ctx)) {
      this.burst = true;
    } else if (this.gap(ctx) > this.spec.reach + 0.04) {
      this.mode = 'approach';
      this.approach(dt, ctx);
    } else if (this.cooldown > 0 || !this.begin(SWIPE, ctx)) this.mode = 'idle';
  }
}
