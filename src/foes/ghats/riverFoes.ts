import { Foe, type Attack, type FoeCtx } from '../foe.ts';

export const BOATWRIGHT = 'ghats-boatwright';
export const WISP_CAST = 'wisp-cast';

const FIRE: Attack = {
  name: WISP_CAST, dur: 1.7,
  strikes: [{ kind: 'ground', mark: 'head', cue: 0.54, t: [1.3, 1.4], dmg: 10,
    zones: [{ shape: 'circle', at: 'player', r: 1.15, delay: 0.76 }] }],
};

/** A lamp uprooted from the shallows. It throws at the player's last marked position. */
export class LampWisp extends Foe {
  constructor(x: number, z: number) {
    super({ kind: 'lamp-wisp', life: 1, r: 0.30, speed: 0.85, reach: 10, kauri: 3, cooldown: 2.2, stagger: 0.5 }, x, z);
  }
  override get solid() { return false; }
  protected override think(dt: number, ctx: FoeCtx) {
    this.face(ctx);
    if (this.gap(ctx) > this.spec.reach + 0.04) {
      this.mode = 'approach';
      this.approach(dt, ctx);
    } else if (this.cooldown <= 0) this.begin(FIRE, ctx);
    else this.mode = 'idle';
  }
}

const SWEEP: Attack = {
  name: 'oar-sweep', dur: 1.46,
  strikes: [{ kind: 'white', mark: 'handL', cue: 0.39, t: [0.89, 1.05], dmg: 14, arc: [3.3, 68] }],
};
const THRUST: Attack = {
  name: 'oar-thrust', dur: 1.68,
  strikes: [{ kind: 'red', mark: 'cleaver', cue: 0.44, t: [1.03, 1.16], dmg: 19, down: true, box: [3.6, 0.52] }],
};

export class Boatwright extends Foe {
  constructor(x: number, z: number) {
    super({ kind: 'boatwright', life: 108, r: 0.51, speed: 1.85, reach: 2.1, kauri: 24, iron: 1, cooldown: 0.96, stagger: 0.58 }, x, z);
  }
  protected override think(dt: number, ctx: FoeCtx) {
    this.face(ctx);
    if (this.gap(ctx) > this.spec.reach + 0.04) {
      this.mode = 'approach';
      this.approach(dt, ctx);
      return;
    }
    const attack = this.serial % 3 === 2 ? THRUST : SWEEP;
    if (this.cooldown > 0 || !this.begin(attack, ctx)) {
      this.mode = 'circle';
      this.orbit(dt, ctx);
    }
  }
}
