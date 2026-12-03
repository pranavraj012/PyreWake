import type { Boss } from '../../boss/boss.ts';
import type { Strike } from '../../boss/strike.ts';
import type { Fight, FightEvent } from '../../combat/fight.ts';
import { EMBER_MOVES, ECHO_CYCLE, ease, type Echo } from './moves.ts';

export const ARENA_RADIUS = 17.25;
export const DRAW = { impact: 2.92, duration: 3.98, damage: 34 } as const;
export const QUENCH = { contact: 1.85, duration: 3.35, damage: 640, window: 2.0 } as const;
const wrap = (angle: number) => angle - Math.round(angle / (2 * Math.PI)) * 2 * Math.PI;

/** The shell, the exposed heart and the four memories all have this same footprint. */
export class Ember implements Boss {
  x = 0; z = -4; y = 0; yaw = 0;
  vx = 0; vz = 0; speed = 0; r = 1.16;
  mode = 'idle'; form: 1 | 2 = 1; mt = 0; prev = 0; rate = 1; pace = 1; serial = 0;
  burst = 0; ht = 0; th = 0; dir = 0; armed = true; crawling = false;
  mark = { x: 0, z: 0 };
  cues: Strike[] = []; live: Strike[] = []; ended: string | null = null;
  echo: Echo = 'crown';
  reward: 'quench' | null = null;
  rewardLeft = 0;
  staging: 'draw' | 'quench' | null = null;
  stage = 0;
  stageFrom = { x: 0, z: 0 };
  readonly holdKneel = 1.44;
  readonly holdDie = 3.8;
  readonly kneelMode = 'kneel';
  readonly downMode = 'fall';
  readonly dieMode = 'die';
  readonly hp: [number, number] = [4920, 5300];
  private spentReward = false;
  private vents = 0;
  private travelled = 0;
  private writesDamage = false;
  private release = { x: 0, z: 0, yaw: 0 };
  private pending: FightEvent[] = [];

  get hx() { return this.x; }
  get hz() { return this.z; }
  get hr() { return this.r; }
  get hanging() { return false; }
  get airborne() { return false; }
  get strikes() { const s = EMBER_MOVES[this.mode]?.strike; return s && !this.staging && !this.reward ? [s] : []; }
  get attacking() { return this.strikes.length > 0; }
  get committed() { const s = this.strikes[0]; return !!s && this.mt < s.t[1]; }
  get helpless() { return this.reeling || this.mode === 'kneel' || this.mode === 'fall'; }
  get vulnerable() { return (!this.staging || this.writesDamage) && this.mode !== 'die' && this.mode !== 'rise'; }
  get dmgMul() { return this.mode === 'vent' ? 1.18 : 1; }
  get reelMode() { return this.form === 1 ? 'reel' : 'reel2'; }
  get reeling() { return this.mode === 'reel' || this.mode === 'reel2'; }

  set(mode: string, rate = 1) {
    this.mode = mode;
    this.mt = this.prev = 0;
    this.rate = rate;
    this.travelled = 0;
    this.serial++;
    if (ECHO_CYCLE.includes(mode as Echo)) this.echo = mode as Echo;
    if (mode === 'vent') this.vents = 0;
  }

  reset() {
    this.echo = 'crown';
    this.vents = 0;
    this.stage = 0;
    this.rewardLeft = 0;
    this.staging = this.reward = null;
    this.spentReward = this.writesDamage = false;
    this.pending = [];
    this.cues = [];
    this.live = [];
    this.ended = null;
    this.mark = { x: 0, z: 0 };
    this.stageFrom = { x: 0, z: 0 };
    this.y = this.speed = this.vx = this.vz = 0;
  }

  break() { if (!this.staging && !this.reward) this.set(this.reelMode); }

  turn(step: number, to: number) {
    const delta = wrap(to - this.yaw);
    this.yaw = wrap(this.yaw + Math.max(-step, Math.min(step, delta)));
    return delta;
  }

  covers(strike: Strike, px: number, pz: number, r = .3) {
    const dx = px - this.x, dz = pz - this.z;
    const forward = dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw);
    const side = dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw);
    if (strike.box) return forward >= -.28 && forward < strike.box[0] + r && Math.abs(side) < strike.box[1] + r;
    return !!strike.arc && Math.hypot(dx, dz) < strike.arc[0] + r && Math.abs(Math.atan2(side, forward)) < strike.arc[1] * Math.PI / 180;
  }

  step(dt: number, px: number, pz: number) {
    this.ended = null;
    this.cues = [];
    this.live = [];
    this.speed = this.vx = this.vz = 0;
    // The referee uses these same authored times for cue lead and ground marks.
    this.pace = 1;
    if (this.staging || this.reward) return;
    const move = EMBER_MOVES[this.mode], strike = move?.strike;
    const dx = px - this.x, dz = pz - this.z, distance = Math.hypot(dx, dz);
    const facing = Math.atan2(dx, dz);
    this.prev = this.mt;
    this.mt += dt * this.rate;
    if (this.mode === 'idle' || this.mode === 'advance' || (strike && this.mt <= strike.cue)) this.turn(dt * 3, facing);
    if (this.mode === 'advance' && distance > 2.65) this.move(dt * (this.form === 1 ? 3.25 : 4.25), dt);
    if (this.mode === 'procession') {
      const travel = 1.28 * ease(.85, 1.19, this.mt);
      this.move(travel - this.travelled, dt);
      this.travelled = travel;
    }
    if (strike) {
      if (strike.cue > this.prev && strike.cue <= this.mt) {
        this.cues.push(strike);
        if (this.mode === 'vigil') this.mark = { x: px, z: pz };
      }
      if (this.mt >= strike.t[0] && this.prev <= strike.t[1]) this.live.push(strike);
    }
    // Active parry kneels can recover. The referee holds a defeated kneel below this duration.
    const duration = move?.duration ?? (this.reeling ? 1.13 : this.mode === 'kneel' ? 2.12 : this.mode === 'vent' ? 3.18 : Infinity);
    if (this.mt >= duration) {
      this.ended = this.mode;
      this.set(this.mode === 'eclipse' ? 'vent' : 'idle');
    }
  }

  private move(metres: number, dt: number) {
    const x = this.x, z = this.z;
    this.x += Math.sin(this.yaw) * metres;
    this.z += Math.cos(this.yaw) * metres;
    const limit = ARENA_RADIUS - 3.4, radius = Math.hypot(this.x, this.z);
    if (radius > limit) { this.x *= limit / radius; this.z *= limit / radius; }
    this.vx = (this.x - x) / dt;
    this.vz = (this.z - z) / dt;
    this.speed = Math.hypot(this.vx, this.vz);
  }

  struck(fight: Fight, kind: 'blade' | 'fire') {
    if (fight.bossHp <= 0) { this.reward = null; this.rewardLeft = 0; return; }
    if (fight.phase !== 'r2' || this.mode !== 'vent' || this.spentReward || this.staging || this.reward || fight.m.dead) return;
    if (Math.hypot(fight.m.x - this.x, fight.m.z - this.z) > 4.8) return;
    this.vents += kind === 'fire' ? 2 : 1;
    if (this.vents < 2) return;
    this.reward = 'quench';
    this.rewardLeft = QUENCH.window;
    fight.hazards.length = 0;
    fight.brain.broken();
    fight.raise({ k: 'b', e: 'quenchOpen', x: this.x, z: this.z });
  }

  acceptReward(fight: Fight) {
    if (!this.reward || this.rewardLeft <= 0 || this.staging || fight.m.dead || fight.bossHp <= 0 || fight.phase !== 'r2') return false;
    this.spentReward = true;
    this.startStage('quench', fight);
    return true;
  }

  seize(kind: string, fight: Fight) {
    if (kind !== 'draw' || this.staging || this.reward || fight.m.dead || fight.phase !== 'r2') return;
    this.startStage('draw', fight);
  }

  private startStage(kind: 'draw' | 'quench', fight: Fight) {
    const m = fight.m;
    this.reward = null;
    this.rewardLeft = 0;
    this.staging = kind;
    this.stage = 0;
    this.stageFrom = { x: m.x, z: m.z };
    this.set(kind === 'draw' ? 'held' : 'seal');
    this.pending = [];
    fight.hazards.length = 0;
    fight.shots.length = 0;
    m.interrupt();
    if (kind === 'quench') this.yaw = Math.atan2(m.x - this.x, m.z - this.z);
    const d = kind === 'draw' ? 3.45 : 2.85;
    this.release = { x: this.x + Math.sin(this.yaw) * d, z: this.z + Math.cos(this.yaw) * d, yaw: wrap(this.yaw + Math.PI) };
    const limit = ARENA_RADIUS - .35, radius = Math.hypot(this.release.x, this.release.z);
    if (radius > limit) { this.release.x *= limit / radius; this.release.z *= limit / radius; }
    if (kind === 'draw') fight.brain.seen.add('draw');
    fight.raise({ k: 'b', e: kind === 'draw' ? 'drawCatch' : 'quenchStart', x: this.x, z: this.z });
  }

  tick(fight: Fight, dt: number) {
    if (this.reward) {
      if (fight.bossHp <= 0 || fight.phase !== 'r2' || fight.m.dead) { this.reward = null; this.rewardLeft = 0; return; }
      this.rewardLeft -= dt;
      if (this.rewardLeft <= 0) { this.rewardLeft = 0; this.reward = null; this.set('idle'); }
    }
    const kind = this.staging;
    if (!kind) return;
    const prev = this.stage;
    this.stage += dt;
    const m = fight.m;
    m.x = this.release.x; m.z = this.release.z; m.y = 0;
    m.vx = m.vz = m.speed = 0;
    if (kind === 'quench' || prev < DRAW.impact) m.yaw = this.release.yaw;
    fight.invuln = Math.max(.2, fight.invuln);
    if (kind === 'draw' && prev < DRAW.impact && this.stage >= DRAW.impact) {
      fight.strikePlayer(DRAW.damage, true, this.release.yaw, 'draw');
      fight.raise({ k: 'b', e: 'drawImpact', x: m.x, z: m.z });
    }
    if (kind === 'quench' && prev < QUENCH.contact && this.stage >= QUENCH.contact) {
      this.writesDamage = true;
      fight.damage(QUENCH.damage, 2, false, 0, 'fire');
      this.writesDamage = false;
      this.pending = fight.ev.filter(e => e.k === 'finish');
      fight.ev = fight.ev.filter(e => e.k !== 'finish');
      fight.raise({ k: 'b', e: 'quenchHit', x: this.x, z: this.z });
    }
    if (this.stage < (kind === 'draw' ? DRAW.duration : QUENCH.duration)) return;
    this.staging = null;
    if (fight.phase === 'r2' && !this.reeling) this.set('idle');
    if (!m.dead && m.clip?.name !== 'rekindle') m.revive(this.release.x, this.release.z, this.release.yaw);
    fight.invuln = Math.max(fight.invuln, .95);
    for (const event of this.pending) fight.raise(event);
    this.pending = [];
  }
}
