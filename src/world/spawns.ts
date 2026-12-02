// The foes standing in a reach: the sims made from its foe markers, asleep until the hero comes near, handed to the encounter (the
// referee for a crowd, src/combat/encounter.ts) while awake, and put back at their places when the hero goes far. Headless: no rendering.
// The views are the page's (src/explore.ts); they read these sims.
import type { Motor, Press } from '../player/motor.ts';
import { Encounter } from '../combat/encounter.ts';
import type { Foe } from '../foes/foe.ts';
import { HangingOne, Hound, HoundPack, Mourner, ASHFIELD_KINDS } from '../foes/ashfields/index.ts';
import type { Blocker, Reach } from './reach.ts';
import { pushOut } from './ground.ts';

/** How near (m) the hero must come to wake a kind; a hanging one is always on its root and wakes itself. */
export const WAKE: Record<string, number> = { mourner: 12, hound: 15, elite: 16 };
/** How far (m) the hero goes before an awake foe gives up and goes home, whole again. */
export const LEASH = 40;
/** The elite's life, in the hero's blows' damage: three mourners (a stand-in; the Gravedigger replaces it). */
export const ELITE_LIFE = ASHFIELD_KINDS.mourner.spec.life * 3;

/** Kinds that are made by a function, so a later kind (the Gravedigger) is one entry. Each is given where it stands and the pack (for hounds). */
export type Maker = (x: number, z: number, pack: HoundPack | null) => Foe;
export const MAKERS: Record<string, Maker> = {
  mourner: (x, z) => new Mourner(x, z),
  hanging: (x, z) => new HangingOne(x, z),
  hound: (x, z, pack) => new Hound(pack ?? new HoundPack(), x, z),
  /** HOOK: the Gravedigger (module D, designed separately) replaces this stand-in: a big, slow Mourner. */
  elite: (x, z) => { const f = new Mourner(x, z); f.life = ELITE_LIFE; return f; },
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
  if (f instanceof HangingOne) { f.phase = 'hang'; f.cueT = 0; f.mode = 'hang'; }
}

export class Spawns {
  readonly enc: Encounter;
  readonly list: Spawn[] = [];
  /** Spawn ids killed since the last rest: they stay dead (the page keeps this set across reaches). */
  readonly killed: Set<string>;
  private solid: () => readonly Blocker[];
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
  }

  private wake(s: Spawn) { if (s.awake) return; s.awake = true; this.enc.add(s.foe); }
  private sleep(s: Spawn) {
    s.awake = false; this.enc.foes = this.enc.foes.filter(f => f !== s.foe);
    if (this.enc.target === s.foe) this.enc.target = null;
    resetFoe(s.foe, s.home);
  }

  /** Foes awake and alive now. */
  get fighting(): Foe[] { return this.enc.alive.filter(f => this.bySim.get(f)?.awake && f.lockable); }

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
    const t = this.enc.step(dt, mx, mz, presses);
    const bs = this.solid();
    for (const f of this.enc.alive) if (f.solid) { const p = pushOut(bs, f.x, f.z, f.r); f.x = p.x; f.z = p.z; }
    for (const e of this.enc.ev) if (e.k === 'foeDead') { const s = this.bySim.get(e.foe); if (s) this.killed.add(s.id); }
    return t;
  }
}
