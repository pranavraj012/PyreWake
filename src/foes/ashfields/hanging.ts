// Hanging One: hangs from a banyan root (its anchor), out of sight of the hero's lock and blades. When the hero comes within DROP_RANGE of the anchor it cues for DROP_CUE seconds (its shadow grows on the ground), drops, and its landing is a ground strike round the anchor. After that it fights as a weak grappler: two blows of life.
import type { Strike } from '../../boss/strike.ts';
import { Foe, type Attack, type FoeCtx, type FoeSpec } from '../foe.ts';

export const HANGING: FoeSpec = { kind: 'hanging', life: 26, r: 0.45, speed: 2.6, reach: 0.5, kauri: 3, cooldown: 1.0, stagger: 0.5 };
/** The hero within this distance (m) of the anchor makes it drop. */
export const DROP_RANGE = 1.5;
/** The shadow's cue before the drop (s). */
export const DROP_CUE = 0.6;
/** Lead from the drop to the landing (s). */
export const LAND_LEAD = 0.53;
const LAND: Strike = { kind: 'ground', cue: 0.02, t: [0.55, 0.7], dmg: 14, mark: 'head', zones: [{ shape: 'circle', at: 'self', r: 1.4, delay: LAND_LEAD }] };
const LAND_ATTACK: Attack = { name: 'land', dur: 0.8, strikes: [LAND] };
const CLUTCH: Strike = { kind: 'white', cue: 0.3, t: [0.8, 0.95], dmg: 9, mark: 'handL', box: [1.4, 0.6] };
const RAKE: Strike = { kind: 'red', cue: 0.3, t: [0.8, 0.95], dmg: 12, mark: 'handL', box: [1.4, 0.6] };
const CLUTCH_ATTACK: Attack = { name: 'clutch', dur: 1.2, strikes: [CLUTCH] };
const RAKE_ATTACK: Attack = { name: 'rake', dur: 1.2, strikes: [RAKE] };

export type HangPhase = 'hang' | 'cue' | 'fall' | 'fight';

export class HangingOne extends Foe {
  /** hang: waiting; cue: the shadow grows; fall: the landing is on; fight: on the ground. */
  phase: HangPhase = 'hang';
  /** Seconds of the drop cue so far. */
  cueT = 0;

  constructor(x: number, z: number) { super(HANGING, x, z); this.mode = 'hang'; }

  /** Ground shadow under it, 0 to 1: grows through the cue, full at the landing, gone after. */
  get shadow(): number {
    if (this.dead) return 0;
    if (this.phase === 'cue') return Math.min(1, this.cueT / DROP_CUE);
    return this.phase === 'fall' ? 1 : 0;
  }
  /** Out of the hero's sight and reach until it has dropped. */
  get dropped(): boolean { return this.phase === 'fall' || this.phase === 'fight'; }
  get lockable(): boolean { return this.dropped; }
  get hittable(): boolean { return this.dropped; }
  get solid(): boolean { return this.dropped; }

  step(dt: number, ctx: FoeCtx): void {
    if (this.phase === 'hang' || this.phase === 'cue') {
      this.cues = []; this.live = [];
      if (this.dead) return;
      if (this.phase === 'hang') {
        if (Math.hypot(ctx.hx - this.x, ctx.hz - this.z) < DROP_RANGE) { this.phase = 'cue'; this.cueT = 0; this.mode = 'cue'; }
        return;
      }
      this.cueT += dt;
      if (this.cueT >= DROP_CUE && this.begin(LAND_ATTACK, ctx)) { this.phase = 'fall'; this.mode = 'land'; }
      return;
    }
    super.step(dt, ctx);
    if (this.phase === 'fall' && !this.attack) this.phase = 'fight';
  }

  protected pick(_ctx: FoeCtx): Attack | null { return this.serial % 2 === 0 ? CLUTCH_ATTACK : RAKE_ATTACK; }
}
