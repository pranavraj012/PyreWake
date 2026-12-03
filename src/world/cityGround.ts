import type { Reach } from './reach.ts';
import { BASALT, CINDER, PAVER, SANDSTONE, SLATE, Masonry, type Point } from './masonry.ts';

const cobble = (b: Masonry) => b.random() < 0.24 ? SLATE : b.random() < 0.52 ? BASALT : PAVER;

// Broken processional paving, sunk into compact ash. A staggered joint never runs the length of the road.
export function roadPaving(b: Masonry, reach: Reach) {
  const market = reach.id === 'cloth-market', rise = reach.id === 'procession-rise';
  for (const slab of reach.ground) {
    if (slab.kind !== 'box') continue;
    const { x0, x1, z0, z1, top } = slab;
    b.block((x0 + x1) / 2, top - 0.73, (z0 + z1) / 2, x1 - x0, 0.73, z1 - z0, CINDER);
    const gutter = 0.58;
    for (let z = z0; z < z1 - 0.02;) {
      const step = Math.min(z1 - z, (b.simple ? 1.03 : 0.72) + b.random() * 0.61), midZ = z + step / 2;
      for (let x = x0 + gutter; x < x1 - gutter - 0.02;) {
        const width = Math.min(x1 - gutter - x, (b.simple ? 1.34 : 1.02) + b.random() * 1.78), midX = x + width / 2;
        const joint = Math.abs(midX - 7.3 * Math.sin(midZ * .064));
        const wear = market ? midX > 5.7 : rise ? Math.abs(midX) > 8.4 : joint < 2.5;
        const material = wear && b.random() < .7 ? (market ? SANDSTONE : rise ? PAVER : BASALT) : cobble(b);
        if (b.random() > 0.032) b.slab(midX, top + 0.013 + b.random() * 0.011, midZ, width - 0.018, step - 0.019, material);
        x += width;
      }
      for (const sign of [-1, 1]) {
        const x = sign < 0 ? x0 + gutter / 2 : x1 - gutter / 2;
        b.slab(x, top + 0.019, midZ, gutter - 0.03, step - 0.023, SLATE);
      }
      z += step;
    }
  }
}

// Old paths gradually disappear beneath the ash. The central lane has the heaviest wear.
export function pilgrimRoad(b: Masonry, z0: number, z1: number, centre: (z: number) => number, width = 3.8) {
  for (let z = z0; z < z1;) {
    const step = Math.min(z1 - z, 0.8 + b.random() * 0.68);
    const c = centre(z + step / 2);
    for (let x = -width / 2; x < width / 2;) {
      const w = Math.min(width / 2 - x, 0.74 + b.random() * 1.22), dist = Math.abs(x + w / 2) / (width / 2);
      if (b.random() > 0.06 + dist * dist * 0.48)
        b.slab(c + x + w / 2, 0.015 + b.random() * 0.023, z + step / 2, w - 0.035, step - 0.055, b.random() < 0.4 ? BASALT : PAVER, 0.035);
      x += w;
    }
    z += step;
  }
}

// Radial courses mark a cremation platform; its top remains at the real walkable floor.
export function ringCourse(b: Masonry, x: number, z: number, inner: number, outer: number, pieces: number, damaged = false) {
  for (let i = 0; i < pieces; i++) {
    if (damaged && b.random() < 0.13) continue;
    const a = (i + 0.019) * 2 * Math.PI / pieces, e = (i + 0.983) * Math.PI * 2 / pieces;
    const arc = (r: number, t: number): Point => [x + r * Math.cos(t), 0.038, z + r * Math.sin(t)];
    const middle = (a + e) / 2, material = b.random() < 0.22 ? SLATE : PAVER;
    b.face([arc(inner, a), arc(inner, middle), arc(outer, middle), arc(outer, a)], material);
    b.face([arc(inner, middle), arc(inner, e), arc(outer, e), arc(outer, middle)], material);
  }
}

// Talus and bedrock share a continuous cross-section. Offset strata crop out at the faces and
// taper into the neighbouring hill; the full retaining slope lies beyond the playable boundary.
export function ridge(b: Masonry, side: number, edge: number, z0: number, z1: number, lift: number, baseY = 0) {
  const count = b.simple ? 14 : 24, cross = 6;
  const samples: Point[][] = [];
  let phase = b.random() * 5;
  for (let i = 0; i <= count; i++) {
    const t = i / count, z = z0 + (z1 - z0) * t;
    const bank = 0.76 + 0.24 * Math.sin(t * 8.7 + phase) + 0.19 * Math.sin(t * 21.7) + 0.14 * b.random();
    const offsets = [0, 2, 3.2, 5.6, 8.2, 14.3, 23.4], heights = [-0.7, 0.12, 0.25, 0.58, 0.62, 1.1, 0.59];
    samples.push(Array.from({ length: cross + 1 }, (_, k): Point => [
      side * (edge + offsets[k] + Math.sin(t * 10 + phase) * 1.2 + b.random() * 0.7),
      baseY + bank * lift * heights[k] + (k > 1 ? (b.random() - 0.5) * lift * 0.12 : 0), z]));
  }
  for (let i = 0; i < count; i++) for (let k = 0; k < cross; k++) {
    const a = samples[i][k], c = samples[i + 1][k + 1], pts = [a, samples[i + 1][k], c, samples[i][k + 1]];
    if (side < 0) pts.reverse();
    const mat = k === 1 || k === 3 ? (b.random() < 0.35 ? SLATE : BASALT) : (b.random() < 0.18 ? SANDSTONE : CINDER);
    b.face([pts[0], pts[1], pts[2]], mat, 0.82);
    b.face([pts[0], pts[2], pts[3]], mat, 0.86);
  }
}

// Rushes and dry stalks gather on drowned stone rather than in the player lane.
export function reeds(b: Masonry, x: number, y: number, z: number, n: number) {
  for (let i = 0; i < n; i++) {
    const dx = (b.random() - .5) * 2.9, dz = (b.random() - .5) * 1.9, h = .44 + b.random() * 1.02, tilt = .12 + b.random() * .31;
    const a: Point = [x + dx, y, z + dz], c: Point = [x + dx + tilt, y + h, z + dz + .13], half = 0.026;
    const pts: Point[] = [[a[0] - half, a[1], a[2]], [a[0] + half, a[1], a[2]], c];
    b.face(pts, 69); b.face([...pts].reverse(), 69);
    if (i % 5 === 0) b.beam([c[0] - .03, c[1] - .13, c[2]], c, .038, 68, 4);
  }
}
