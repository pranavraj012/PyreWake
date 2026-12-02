// Ground and walls of a reach: the height under a point, the walkable clamp, the push out of blockers, and falls.
// Pure functions. No rendering, no three.js: the tests run them headless.
import type { Blocker, Reach, Slab } from './reach.ts';

/** The most the hero climbs in one step of walking (a stair is 0.3 m; a ledge is more than this and is a wall). */
export const STEP = 0.7;
/** The hero's half-width on the floor. */
export const HERO_R = 0.35;

const inRect = (s: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number) => x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1;

function slabTop(s: Slab, x: number, z: number): number {
  if (s.kind === 'box') return s.top;
  if (s.kind !== 'ramp') return 0;
  const k = s.axis === 'x' ? (x - s.x0) / (s.x1 - s.x0) : (z - s.z0) / (s.z1 - s.z0);
  return s.from + (s.to - s.from) * Math.min(1, Math.max(0, k));
}

/** The height of the ground under (x, z), or null over a hole (or with no ground at all). A hole wins over any slab above it. */
export function groundAt(reach: Reach, x: number, z: number): number | null {
  let top: number | null = null;
  for (const s of reach.ground) {
    if (!inRect(s, x, z)) continue;
    if (s.kind === 'void') return null;
    const h = slabTop(s, x, z);
    if (top === null || h > top) top = h;
  }
  return top;
}

/** Blockers as the walker sees them: the reach's own, plus every door that is still shut (`isOpen` says which are open). */
export function solids(reach: Reach, isOpen: (door: string) => boolean): Blocker[] {
  const out = [...reach.blockers];
  for (const e of reach.entities) if (e.kind === 'door' && !isOpen(e.id)) out.push({ kind: 'box', x0: e.x0, x1: e.x1, z0: e.z0, z1: e.z1, h: 2.4 });
  return out;
}

/** Pushes a body of radius r out of every blocker it overlaps (two passes, so a corner settles). */
export function pushOut(bs: readonly Blocker[], x: number, z: number, r = HERO_R): { x: number; z: number } {
  for (let pass = 0; pass < 2; pass++) {
    for (const b of bs) {
      if (b.kind === 'circle') {
        const ox = x - b.x, oz = z - b.z, d = Math.hypot(ox, oz), R = b.r + r;
        if (d < R && d > 1e-6) { x = b.x + (ox / d) * R; z = b.z + (oz / d) * R; }
      } else {
        const x0 = b.x0 - r, x1 = b.x1 + r, z0 = b.z0 - r, z1 = b.z1 + r;
        if (x > x0 && x < x1 && z > z0 && z < z1) {
          // out along the shortest way
          const m = Math.min(x - x0, x1 - x, z - z0, z1 - z);
          if (m === x - x0) x = x0; else if (m === x1 - x) x = x1; else if (m === z - z0) z = z0; else z = z1;
        }
      }
    }
  }
  return { x, z };
}

export interface Walk { x: number; z: number; /** The ground height under the hero now. */ h: number; /** Walked into a hole: a fall (it kills). */ fell: boolean; /** The wall or the step stopped the move (it slid along a wall if it could). */ blocked: boolean }

function landing(reach: Reach, x: number, z: number, from: number, airborne: boolean): { ok: boolean; h: number; fell: boolean } {
  const g = groundAt(reach, x, z);
  if (g === null) return airborne ? { ok: true, h: from, fell: false } : { ok: true, h: from, fell: true };
  if (airborne) return { ok: true, h: g, fell: false };
  if (g - from > STEP) return { ok: false, h: from, fell: false };
  return { ok: true, h: g, fell: false };
}

/** Walks from `from` to `to` on the reach's ground. A rise of more than STEP is a wall; a hole is a fall. Airborne, the hero passes over
 *  any height, and lands where the ground is (a hole under the landing is a fall, found by the next walk). */
export function walk(reach: Reach, from: { x: number; z: number; h: number }, to: { x: number; z: number }, airborne = false): Walk {
  const full = landing(reach, to.x, to.z, from.h, airborne);
  if (full.ok) return { x: to.x, z: to.z, h: full.h, fell: full.fell, blocked: false };
  const sx = landing(reach, to.x, from.z, from.h, airborne);
  if (sx.ok && !sx.fell) return { x: to.x, z: from.z, h: sx.h, fell: false, blocked: true };
  const sz = landing(reach, from.x, to.z, from.h, airborne);
  if (sz.ok && !sz.fell) return { x: from.x, z: to.z, h: sz.h, fell: false, blocked: true };
  return { x: from.x, z: from.z, h: from.h, fell: false, blocked: true };
}
