// The foes standing in a reach: the sims made from its foe markers, asleep until the hero comes near, handed to the encounter (the
// referee for a crowd, src/combat/encounter.ts) while awake, and put back at their places when the hero goes far. Headless: no rendering.
// The views are the page's (src/explore.ts); they read these sims.
import type { Motor, Press } from '../player/motor.ts';
import { Encounter } from '../combat/encounter.ts';
import type { Foe } from '../foes/foe.ts';
import { HangingOne, Hound, HoundPack, Mourner, Gravedigger, GRAVEDIGGER } from '../foes/ashfields/index.ts';
import type { Blocker, Reach } from './reach.ts';
import { pushOut } from './ground.ts';
import { Boatwright, LampWisp } from '../foes/ghats/riverFoes.ts';
import { TollTaker } from '../foes/ghats/tollTaker.ts';
import { Sleeper } from '../foes/hill/sleeper.ts';
import { Drowned } from '../foes/ghats/drowned.ts';
import { Herald, Shrouded, TorchBearer, Wailer } from '../foes/street/streetFoes.ts';
import { BURY } from '../foes/ashfields/index.ts';

/** How near (m) the hero must come to wake a kind; a hanging one is always on its root and wakes itself. */
export const WAKE: Record<string, number> = { mourner: 12, hound: 15, elite: 16, drowned: 7.5, 'lamp-wisp': 13, boatwright: 12, 'toll-taker': 9.5, sleeper: 4.4, 'torch-bearer': 12, wailer: 15, shrouded: 11, herald: 17 };
/** How far (m) the hero goes before an awake foe gives up and goes home, whole again. */
export const LEASH = 40;
/** The elite's life, in the hero's blows' damage: the Gravedigger's. */
export const ELITE_LIFE = GRAVEDIGGER.life;
/** How near (m) the hero must stand to the stuck spade for the ride press to take. */
export const RIDE_RANGE = 4.5;
/** Seconds a walking foe is held by a solid before it sidesteps round it. */
const STALL = 0.25;

/** Kinds that are made by a function, so a later kind (the Gravedigger) is one entry. Each is given where it stands and the pack (for hounds). */
export type Maker = (x: number, z: number, pack: HoundPack | null) => Foe;
export const MAKERS: Record<string, Maker> = {
  'torch-bearer': (x, z) => new TorchBearer(x, z),
  wailer: (x, z) => new Wailer(x, z),
  shrouded: (x, z) => new Shrouded(x, z),
  herald: (x, z) => new Herald(x, z),
  'toll-taker': (x, z) => new TollTaker(x, z),
  sleeper: (x, z) => new Sleeper(x, z),
  'lamp-wisp': (x, z) => new LampWisp(x, z),
  boatwright: (x, z) => new Boatwright(x, z),
  drowned: (x, z) => new Drowned(x, z),
  mourner: (x, z) => new Mourner(x, z),
  hanging: (x, z) => new HangingOne(x, z),
  hound: (x, z, pack) => new Hound(pack ?? new HoundPack(), x, z),
  /** The region elite: the Gravedigger. */
  elite: (x, z) => new Gravedigger(x, z),
};

export interface Spawn {
  id: string;
  /** The marker's kind: mourner, hound, hanging, elite. */
  kind: string;
  home: { x: number; z: number };
  foe: Foe;
  awake: boolean;
}

/** Puts a foe back as it was made: whole, at home, calm. */
export function resetFoe(f: Foe, home: { x: number; z: number }): void {
  f.x = home.x; f.z = home.z; f.life = f.spec.life; f.dead = false; f.mode = 'idle'; f.attack = null; f.hasToken = false;
  f.stunT = 0; f.cooldown = 0; f.mt = 0; f.cues = []; f.live = [];
  if (f instanceof Drowned || f instanceof TollTaker || f instanceof Sleeper || f instanceof Wailer || f instanceof Shrouded) f.reset();
  if (f instanceof Gravedigger) f.restore(home.x, home.z);
  if (f instanceof HangingOne) { f.phase = 'hang'; f.cueT = 0; f.mode = 'hang'; }
}

export class Spawns {
  readonly enc: Encounter;
  readonly list: Spawn[] = [];
  /** Spawn ids killed since the last rest: they stay dead (the page keeps this set across reaches). */
  readonly killed: Set<string>;
  private solid: () => readonly Blocker[];
  /** HOOK (the Gravedigger's staged moments): called once when the hero is taken into the Bury (the pit), and once when the spade sticks and the ride is on offer. */
  onGrab: (g: Gravedigger) => void = () => { };
  onRideOffer: (g: Gravedigger) => void = () => { };
  /** The ride began (the press took). */
  onRide: (g: Gravedigger) => void = () => { };
  private seen = new Map<Gravedigger, { staging: string | null; open: boolean }>();
  private stall = new Map<Foe, { t: number }>();
  private bySim = new Map<Foe, Spawn>();

  /** `solid` gives the walls and doors foes may not pass now. */
  constructor(m: Motor, reach: Reach, killed: Set<string>, solid: () => readonly Blocker[] = () => []) {
    this.enc = new Encounter(m);
    this.killed = killed; this.solid = solid;
    const packs = new Map<string, HoundPack>();
    for (const e of reach.entities) {
      if (e.kind !== 'foe' || killed.has(e.id)) continue;
      const make = MAKERS[e.foe];
      if (!make) continue;
      let pack: HoundPack | null = null;
      if (e.pack) { pack = packs.get(e.pack) ?? new HoundPack(); packs.set(e.pack, pack); }
      const foe = make(e.x, e.z, pack), s: Spawn = { id: e.id, kind: e.foe, home: { x: e.x, z: e.z }, foe, awake: false };
      this.list.push(s); this.bySim.set(foe, s);
      if (e.foe === 'hanging') this.wake(s);
    }
    for (const s of this.list) {
      if (s.foe instanceof Wailer) s.foe.allies = () => this.enc.alive;
      if (s.foe instanceof Shrouded) s.foe.hero = () => m;
    }
  }

  private wake(s: Spawn) { if (s.awake) return; s.awake = true; this.enc.add(s.foe); }
  private sleep(s: Spawn) {
    s.awake = false; this.enc.foes = this.enc.foes.filter(f => f !== s.foe);
    if (this.enc.target === s.foe) this.enc.target = null;
    resetFoe(s.foe, s.home);
  }

  /** Foes awake and alive now. */
  get fighting(): Foe[] { return this.enc.alive.filter(f => this.bySim.get(f)?.awake && f.lockable); }

  /** The awake Gravedigger, if any (alive or not). */
  get digger(): Gravedigger | null { const s = this.list.find(x => x.foe instanceof Gravedigger && x.awake); return s ? s.foe as Gravedigger : null; }

  /** The quick-time prompt now due, for the page's Prompt: the mash in the pit, the ride while the spade is stuck. */
  prompt(): { action: 'attack' | 'jump'; text: string; secs: number } | null {
    const g = this.digger; if (!g || g.dead) return null;
    if (g.mode === 'bury' && g.stage >= BURY.pit && g.stage < BURY.free) return { action: 'attack', text: 'Mash to break free', secs: BURY.free - g.stage };
    if (g.mode === 'stuck' && g.open > 0 && this.rideNear(g)) return { action: 'jump', text: 'Into his own grave', secs: g.open };
    return null;
  }
  private rideNear(g: Gravedigger): boolean { const s = g.spadeAt(), m = this.enc.m; return Math.hypot(s.x - m.x, s.z - m.z) < RIDE_RANGE; }

  /** One step: foes wake and sleep with the hero's distance, the encounter runs the fight, foes are kept out of walls. Returns the simulated time. */
  step(dt: number, mx: number, mz: number, presses: Press[]): number {
    const m = this.enc.m;
    for (const s of this.list) {
      if (s.foe.dead) continue;
      const d = Math.hypot(s.foe.x - m.x, s.foe.z - m.z), hd = Math.hypot(s.home.x - m.x, s.home.z - m.z);
      if (s.kind === 'hanging') continue;
      if (!s.awake) { if (hd < (WAKE[s.kind] ?? 12)) this.wake(s); }
      else if (d > LEASH && hd > LEASH) this.sleep(s);
    }
    // the reward: a jump press while the spade is stuck and the hero is near takes the ride (and is not a jump)
    const g = this.digger;
    if (g && g.mode === 'stuck' && g.open > 0 && !m.dead && this.rideNear(g)) {
      const i = presses.findIndex(p => p.a === 'jump' && !p.up);
      if (i >= 0 && g.ride()) { presses = presses.filter(p => p.a !== 'jump'); this.onRide(g); }
    }
    const t = this.enc.step(dt, mx, mz, presses);
    if (g) {
      const o = this.seen.get(g) ?? { staging: null, open: false };
      if (g.staging === 'bury' && o.staging !== 'bury') this.onGrab(g);
      if (g.mode === 'stuck' && g.open > 0 && !o.open) this.onRideOffer(g);
      this.seen.set(g, { staging: g.staging, open: g.mode === 'stuck' && g.open > 0 });
    }
    const bs = this.solid();
    for (const f of this.enc.alive) if (f.solid) {
      const p = pushOut(bs, f.x, f.z, f.r);
      // a foe walking straight at the hero with a heap or a pillar dead between them is pushed back each step and never gets round: once it has been
      // held for a moment, it sidesteps (the side is fixed by its id) so the push-out slides it round
      const w = this.stall.get(f) ?? { t: 0 }, blocked = f.mode === 'approach' && Math.hypot(p.x - f.x, p.z - f.z) > 1e-4;
      w.t = blocked ? w.t + dt : Math.max(0, w.t - dt * 0.5); this.stall.set(f, w);
      if (w.t > STALL && f.mode === 'approach') {
        const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz) || 1, side = f.id % 2 ? 1 : -1, v = f.spec.speed * dt * 1.2;
        const q = pushOut(bs, p.x - dz / d * side * v, p.z + dx / d * side * v, f.r); f.x = q.x; f.z = q.z;
      } else { f.x = p.x; f.z = p.z; }
    }
    for (const e of this.enc.ev) if (e.k === 'foeDead') { const s = this.bySim.get(e.foe); if (s) this.killed.add(s.id); }
    return t;
  }
}
