// Helpers for laying a region out as data: a seeded random, rectangles of walkable floor with walls made round them, and rows of props.
import type { Blocker, Prop } from '../reach.ts';

export interface Rect { x0: number; x1: number; z0: number; z1: number }

/** A small seeded random (0 to 1), so a region is laid out the same on every load. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** The box that holds every rect. */
export function bounds(rs: readonly Rect[], pad = 0): Rect {
  return {
    x0: Math.min(...rs.map(r => r.x0)) - pad, x1: Math.max(...rs.map(r => r.x1)) + pad,
    z0: Math.min(...rs.map(r => r.z0)) - pad, z1: Math.max(...rs.map(r => r.z1)) + pad,
  };
}

/** Walls round the walkable rects: the area of `box` that is in none of them, cut into cells (`cell` m, rects should lie on the grid)
 *  and merged into as few boxes as the rows and columns allow. `h` is the wall's visual height. */
export function wallsAround(walk: readonly Rect[], box: Rect, h: number, cell = 2): Blocker[] {
  const nx = Math.ceil((box.x1 - box.x0) / cell), nz = Math.ceil((box.z1 - box.z0) / cell);
  const open = (i: number, j: number) => {
    const cx = box.x0 + (i + 0.5) * cell, cz = box.z0 + (j + 0.5) * cell;
    return walk.some(r => cx > r.x0 && cx < r.x1 && cz > r.z0 && cz < r.z1);
  };
  // runs along x in each row, then rows with the same run merged downward
  const rows: { i0: number; i1: number; j0: number; j1: number }[] = [];
  const live = new Map<string, number>(); // "i0-i1" -> index in rows of the box still growing
  for (let j = 0; j < nz; j++) {
    const here = new Set<string>();
    for (let i = 0; i < nx;) {
      if (open(i, j)) { i++; continue; }
      let k = i; while (k < nx && !open(k, j)) k++;
      const key = `${i}-${k}`; here.add(key);
      const at = live.get(key);
      if (at !== undefined) rows[at].j1 = j + 1;
      else { live.set(key, rows.length); rows.push({ i0: i, i1: k, j0: j, j1: j + 1 }); }
      i = k;
    }
    for (const key of [...live.keys()]) if (!here.has(key)) live.delete(key);
  }
  return rows.map(r => ({ kind: 'box', x0: box.x0 + r.i0 * cell, x1: box.x0 + r.i1 * cell, z0: box.z0 + r.j0 * cell, z1: box.z0 + r.j1 * cell, h }));
}

/** A solid circle you cannot see (a prop stands there). */
export const post = (x: number, z: number, r: number): Blocker => ({ kind: 'circle', x, z, r, h: 0 });

/** Props along a line: `n` of them from (x0, z0) to (x1, z1), each picked from `models`, with a little jitter. */
export function row(models: string[], n: number, x0: number, z0: number, x1: number, z1: number, rnd: () => number, o: { jit?: number; s?: [number, number]; yaw?: number } = {}): Prop[] {
  const out: Prop[] = [], jit = o.jit ?? 0.6, [s0, s1] = o.s ?? [1, 1];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    out.push({ model: models[Math.floor(rnd() * models.length)], x: x0 + (x1 - x0) * t + (rnd() - 0.5) * 2 * jit, z: z0 + (z1 - z0) * t + (rnd() - 0.5) * 2 * jit, yaw: o.yaw ?? rnd() * 6.283, s: s0 + (s1 - s0) * rnd() });
  }
  return out;
}
