// The Gravedigger: a region-1 elite on the Foe base. One bar, four moves, one staged grab (Bury) and one reward the hero earns (ride). He reshapes the ground: a Grave Cut that misses digs a grave and sticks the spade; holes trip the hero and fill back in. Simulation only; no rendering imports. See docs/game/GRAVEDIGGER.md.
//
// What a view reads: mode (idle approach circle reel sweep cut shovel heave stuck bury ridden dead), mt (seconds into the attack named by `mode`), x z yaw, blind, open, holes (+ holeDepth), sink, staging, stage, notes, bar.
// What a page calls: ride() on the press while `open > 0`; mash() on attack presses if it does not run through Encounter (Encounter forwards them while `holding`); interrupt() to end a staging early. Poll `staging` ('bury' | 'ride' | null) and the stage clock `stage`.
import type { Strike } from '../../boss/strike.ts';
import { Foe, type Attack, type FoeCtx, type HeroHold } from '../foe.ts';
import {
  BLIND, BURY, CUT, CUT_AT, CUT_ATTACK, EXPOSED_BONUS, GRAVEDIGGER, HEAVE_ATTACK, HOLE, NAME, RIDE, SHOVEL, SHOVEL_ATTACK, SHOVEL_MIN, STUCK, SWEEP_ATTACK, heroSink,
} from './gravediggerMoves.ts';

export interface Grave { id: number; x: number; z: number; r: number; age: number }
/** One thing that happened this step, for sound and effects: strike (name), slam, dig, pull, shovel, blind, seize, sink, pit, free, ride, rideHit, rideEnd, trip, interrupt, dead. */
export interface Note { e: string; x?: number; z?: number; name?: string }

const ease = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Seconds of the hero lingering in his reach before he buries; and the least fight time before the first Bury. */
export const LINGER = 6, BURY_AFTER = 6, BURY_GAP = 12, SHOVEL_GAP = 4, GRAVE_STAND = 0.7;
let hseq = 0, gseq = 0;

export class Gravedigger extends Foe {
  /** Graves in the floor. Hazards only: they never block. */
  holes: Grave[] = [];
  /** Seconds left in which the spade is stuck: he is exposed and takes extra damage. `ride()` works while this is above 0. */
  open = 0;
  /** Seconds left of the Shovelful's blindness (0 when clear). */
  blind = 0;
  /** The staged clock (s) while mode is bury or ridden. */
  stage = 0;
  /** Attack presses counted in the pit. */
  mashes = 0;
  /** Buries seized this fight (the first always lands). */
  buries = 0;
  /** Skips thinking and attacks (workbench, tests). */
  passive = false;
  /** Throws this attack as soon as he is free (theatre, tests); the brain's choice otherwise. */
  next: 'sweep' | 'cut' | 'shovel' | 'heave' | null = null;
  /** Events of the last step. */
  notes: Note[] = [];
  private tripCd = 0; private fightT = 0; private linger = 0; private graveT = 0; private buryCd = 0; private shovelCd = 2;
  private last = ''; private last2 = ''; private rng: number;
  private taken0 = 0; private px = 0; private pz = 0;
  private from = { x: 0, z: 0 }; private to = { x: 0, z: 0 };
  private freed = false;

  constructor(x = 0, z = 0) { super(GRAVEDIGGER, x, z); this.rng = (hseq++ * 2654435761 + 12345) >>> 0; }

  /** The boss-style bar. */
  get bar() { return { name: NAME, life: this.life, max: this.spec.life }; }
  get staging(): 'bury' | 'ride' | null { return this.mode === 'bury' ? 'bury' : this.mode === 'ridden' ? 'ride' : null; }
  /** The hero is held: pinned in the pit before `free`, or on the spade through the ride. */
  get holding(): boolean { return (this.mode === 'bury' && this.stage < BURY.free) || this.mode === 'ridden'; }
  /** The hero's depth in the pit, 0 to 1 (heroSink at the stage clock). */
  get sink(): number { return this.mode === 'bury' ? heroSink(this.stage) : 0; }
  get exposed(): boolean { return this.open > 0; }
  get helpless(): boolean { return this.dead || this.stunT > 0 || this.mode === 'stuck' || this.mode === 'ridden'; }
  /** Where the spade stands stuck, or last struck. */
  spadeAt(): { x: number; z: number } { return { x: this.x + Math.sin(this.yaw) * CUT_AT, z: this.z + Math.cos(this.yaw) * CUT_AT }; }
  /** How full a grave still is, 1 fresh and open, 0 filled. */
  holeDepth(h: Grave): number { return Math.max(0, 1 - h.age / HOLE.life); }

  private rnd(): number { this.rng = (this.rng * 1664525 + 1013904223) >>> 0; return this.rng / 4294967296; }
  private note(e: string, x?: number, z?: number, name?: string) { this.notes.push({ e, x, z, name }); }

  /** Digs a grave at (x, z); the oldest is taken back if there are too many. */
  dig(x: number, z: number): Grave {
    const h = { id: ++gseq, x, z, r: HOLE.r, age: 0 };
    this.holes.push(h); if (this.holes.length > HOLE.cap) this.holes.shift();
    return h;
  }

  /** Puts him back as he was made: whole, at (x, z), calm, no graves, nothing staged, the first Bury owed again (a rest, a death, the hero going far). */
  restore(x: number, z: number): void {
    this.x = x; this.z = z; this.yaw = 0; this.life = this.spec.life; this.dead = false; this.mode = 'idle'; this.attack = null; this.hasToken = false;
    this.stunT = 0; this.cooldown = 0; this.mt = 0; this.cues = []; this.live = []; this.notes.length = 0;
    this.holes = []; this.open = 0; this.blind = 0; this.stage = 0; this.mashes = 0; this.buries = 0; this.next = null;
    this.tripCd = 0; this.fightT = 0; this.linger = 0; this.graveT = 0; this.buryCd = 0; this.shovelCd = 2; this.last = ''; this.last2 = ''; this.freed = false;
  }

  /** The first Bury of a fight always lands. */
  forcesGrab(): boolean { return this.buries === 0; }

  begin(a: Attack, ctx: FoeCtx): boolean {
    const ok = super.begin(a, ctx);
    if (ok) this.taken0 = ctx.hero?.taken ?? 0;
    return ok;
  }

  /** The strike connected (or was forced): the hero is taken into the staged Bury. */
  seize(kind: string, hero: HeroHold): void {
    if (kind !== 'bury' || this.staging) return;
    this.breakAttack(); this.mode = 'bury'; this.stage = 0; this.mashes = 0; this.freed = false; this.buries++; this.buryCd = BURY_GAP; this.linger = 0; this.graveT = 0;
    this.yaw = Math.atan2(this.px - this.x, this.pz - this.z);
    this.from = { x: this.px, z: this.pz };
    this.to = { x: this.x + Math.sin(this.yaw) * (this.r + BURY.reach), z: this.z + Math.cos(this.yaw) * (this.r + BURY.reach) };
    hero.pin(this.from.x, this.from.z, this.yaw + Math.PI);
    this.note('seize', this.to.x, this.to.z);
  }

  /** An attack press in the pit: six or more halve the damage. */
  mash(): void { if (this.mode === 'bury' && this.stage >= BURY.pit && this.stage < BURY.free) this.mashes++; }

  /** The hero's reward: only while the spade is stuck. The hero is held and he is helpless for RIDE.len; damage lands at RIDE.hit. */
  ride(): boolean {
    if (this.open <= 0 || this.mode !== 'stuck') return false;
    this.mode = 'ridden'; this.stage = 0; this.open = 0; this.freed = false;
    const s = this.spadeAt(), back = this.yaw + Math.PI;
    this.from = { x: this.px, z: this.pz };
    this.to = { x: s.x + Math.sin(back) * 0.9, z: s.z + Math.cos(back) * 0.9 };
    this.note('ride', s.x, s.z);
    return true;
  }

  /** Ends a staging early (he is interrupted): the hero is free, he stands and gathers himself. */
  interrupt(): void {
    if (!this.staging) return;
    this.note('interrupt');
    this.endStage();
  }
  private endStage() { this.mode = 'idle'; this.stage = 0; this.cooldown = this.spec.cooldown + 0.6; this.hasToken = false; this.attack = null; }

  /** The blow's damage: a stuck spade takes extra; staged moments take none. Blows never stagger him (only a parry does). */
  struck(dmg: number, _power: number): boolean {
    if (this.staging) return false;
    return super.struck(dmg * (this.open > 0 ? EXPOSED_BONUS : 1), 0);
  }

  covers(s: Strike,px: number, pz: number, r = 0.3): boolean {
    if (s === SHOVEL && Math.hypot(px - this.x, pz - this.z) < SHOVEL_MIN) return false;
    return super.covers(s, px, pz, r);
  }

  step(dt: number, ctx: FoeCtx): void {
    this.notes.length = 0; this.px = ctx.hx; this.pz = ctx.hz;
    this.blind = Math.max(0, this.blind - dt); this.tripCd -= dt;
    for (const h of this.holes) h.age += dt;
    this.holes = this.holes.filter(h => h.age < HOLE.life);
    if (this.dead) { this.cues = []; this.live = []; return; }
    this.fightT += dt; this.buryCd -= dt; this.shovelCd -= dt;
    const hero = ctx.hero;
    if (hero && !hero.dead && this.tripCd <= 0) {
      for (const h of this.holes) {
        if (Math.hypot(ctx.hx - h.x, ctx.hz - h.z) >= h.r) continue;
        if (hero.trip(Math.atan2(h.x - ctx.hx, h.z - ctx.hz) || 0)) { this.tripCd = HOLE.tripCd; this.note('trip', h.x, h.z); break; }
      }
    }
    if (this.staging) { this.cues = []; this.live = []; this.staged(dt, ctx); return; }
    if (this.mode === 'stuck') {
      this.cues = []; this.live = [];
      this.open -= dt;
      if (this.open <= 0) { this.open = 0; this.mode = 'idle'; this.cooldown = this.spec.cooldown; this.note('pull', this.spadeAt().x, this.spadeAt().z); }
      return;
    }
    if (this.passive) { this.cues = []; this.live = []; return; }
    const a = this.attack, p = this.mt;
    super.step(dt, ctx);
    if (a && this.stunT === 0 && !this.dead) this.cross(a, p, p + dt, ctx);
  }

  /** Things that happen at moments inside an attack. */
  private cross(a: Attack, p: number, n: number, ctx: FoeCtx) {
    const s = a.strikes[0], at = (t: number) => p < t && n >= t, took = (ctx.hero?.taken ?? 0) > this.taken0;
    if (at(s.t[0])) { const q = this.spadeAt(); this.note('strike', q.x, q.z, a.name); if (a === CUT_ATTACK) this.note('slam', q.x, q.z); if (a === SHOVEL_ATTACK) this.note('shovel'); }
    if (a === CUT_ATTACK && at(CUT.t[1] + 0.04) && !took) {
      // a miss digs a grave where the blade went in, and the spade stays there
      const q = this.spadeAt(); this.dig(q.x, q.z); this.breakAttack(); this.mode = 'stuck'; this.open = STUCK; this.note('dig', q.x, q.z);
    }
    if (a === SHOVEL_ATTACK && at(SHOVEL.t[1] + 0.04) && took) { this.blind = BLIND; this.note('blind'); }
  }

  /** Bury and the ride, on the stage clock. */
  private staged(dt: number, ctx: FoeCtx) {
    const hero = ctx.hero, p = this.stage, t = this.stage += dt, at = (x: number) => p < x && t >= x;
    if (hero?.dead) { this.endStage(); return; }
    if (this.mode === 'bury') {
      if (hero && t < BURY.free) { const e = ease(0, 0.35, t); hero.pin(this.from.x + (this.to.x - this.from.x) * e, this.from.z + (this.to.z - this.from.z) * e, this.yaw + Math.PI); }
      if (at(BURY.sink)) this.note('sink');
      if (at(BURY.pit)) this.note('pit');
      if (at(BURY.free)) {
        const dmg = this.mashes >= BURY.mash ? BURY.halved : BURY.dmg;
        this.note('free', this.to.x, this.to.z); hero?.hurt(dmg, true, Math.atan2(this.x - this.px, this.z - this.pz));
        if (hero?.dead) { this.endStage(); return; }
      }
      if (t > BURY.free && t < BURY.free + 0.5) { this.x -= Math.sin(this.yaw) * 2.4 * dt; this.z -= Math.cos(this.yaw) * 2.4 * dt; } // he staggers back from the fire
      if (t >= BURY.len) this.endStage();
      return;
    }
    // ridden
    if (hero) { const e = ease(0, RIDE.leap, t); hero.pin(this.from.x + (this.to.x - this.from.x) * e, this.from.z + (this.to.z - this.from.z) * e, this.yaw); }
    if (at(RIDE.hit)) {
      this.note('rideHit', this.x, this.z); this.life -= RIDE.dmg;
      if (this.life <= 0) { this.life = 0; this.dead = true; this.mode = 'dead'; this.breakAttack(); this.note('dead', this.x, this.z); return; }
    }
    if (t >= RIDE.len) { this.endStage(); this.note('rideEnd'); }
  }

  /** What to throw next. Sweep and Cut up close (never two Cuts in a row, never three of anything), Shovelful from 3 to 8 m, Bury when the hero lingers or stands in a grave. */
  protected pick(ctx: FoeCtx): Attack | null {
    if (this.next) { const a = { sweep: SWEEP_ATTACK, cut: CUT_ATTACK, shovel: SHOVEL_ATTACK, heave: HEAVE_ATTACK }[this.next]; this.next = null; return a; }
    const d = Math.hypot(ctx.hx - this.x, ctx.hz - this.z), g = this.gap(ctx);
    if (g > this.spec.reach + 0.3) {
      if (d >= SHOVEL_MIN + 0.4 && d <= 8 && this.shovelCd <= 0) { this.shovelCd = SHOVEL_GAP; return this.chose('shovel', SHOVEL_ATTACK); }
      return null;
    }
    const inGrave = this.graveT >= GRAVE_STAND;
    if ((this.linger >= LINGER || inGrave) && this.fightT >= BURY_AFTER && this.buryCd <= 0) return this.chose('heave', HEAVE_ATTACK);
    let cut = this.last !== 'cut' && this.rnd() < 0.5;
    if (this.last === 'sweep' && this.last2 === 'sweep') cut = true;
    return cut ? this.chose('cut', CUT_ATTACK) : this.chose('sweep', SWEEP_ATTACK);
  }
  private chose(name: string, a: Attack): Attack { this.last2 = this.last; this.last = name; return a; }

  protected think(dt: number, ctx: FoeCtx): void {
    const g = this.gap(ctx);
    if (g < this.spec.reach + 0.9) this.linger += dt; else this.linger = Math.max(0, this.linger - dt * 0.5);
    this.graveT = this.holes.some(h => Math.hypot(ctx.hx - h.x, ctx.hz - h.z) < h.r) ? this.graveT + dt : 0;
    if (this.cooldown <= 0) { const a = this.pick(ctx); if (a && this.begin(a, ctx)) return; }
    if (g > this.spec.reach) { this.mode = 'approach'; this.approach(dt, ctx); return; }
    this.mode = 'circle'; this.orbit(dt, ctx);
  }
}

export const spawnGravedigger = (x = 0, z = 0): Gravedigger => new Gravedigger(x, z);
