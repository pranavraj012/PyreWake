// Explicit geometry for trees, where the voxel mesher turns things to clay: thin hanging roots and twigs as tapered tubes, foliage as ragged two-sided leaf tufts,
// and a canopy occluder that darkens whatever sits under the leaves (the tufts have no distance field, so bakeAO cannot see them).
import type { Mesh } from '../../mesher.ts';
import { type V3, add, cross, mul, norm, sub } from '../../sdf.ts';

export const emptyMesh = (): Mesh => ({ pos: [], nrm: [], si: [], sw: [], col: [], idx: [] });
const vert = (m: Mesh, p: V3, n: V3, ao: number, cv: number, mk: number, mat: number) => {
  m.pos.push(p[0], p[1], p[2]); m.nrm.push(n[0], n[1], n[2]); m.si.push(0, 0, 0, 0); m.sw.push(1, 0, 0, 0); m.col.push(ao, cv, mk, mat);
  return m.pos.length / 3 - 1;
};

/** A tapered tube along a polyline, `sides` around, a pointed cap at the end. mat(t) per ring (t = 0 at the first point), so a root can char and glow at its tip. */
export function tubeMesh(m: Mesh, pts: V3[], rad: (t: number) => number, sides: number, mat: (t: number) => number, ao: (t: number) => number = () => 1): void {
  const n = pts.length - 1, base = m.pos.length / 3;
  let d0 = norm(sub(pts[1], pts[0]));
  let a = norm(cross(d0, Math.abs(d0[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  for (let j = 0; j <= n; j++) {
    const t = j / n, d = norm(sub(pts[Math.min(j + 1, n)], pts[Math.max(j - 1, 0)]));
    // parallel transport of the frame
    a = norm(sub(a, mul(d, a[0] * d[0] + a[1] * d[1] + a[2] * d[2]))); const b = cross(d, a); d0 = d;
    const r = rad(t), mt = mat(t), o = ao(t);
    for (let s = 0; s < sides; s++) {
      const an = s / sides * Math.PI * 2 + j * 0.4, nr = norm(add(mul(a, Math.cos(an)), mul(b, Math.sin(an))));
      vert(m, add(pts[j], mul(nr, r)), nr, o, 0.5 + 0.08 * Math.sin(an * 3 + j), 0, mt);
    }
    if (j < n) for (let s = 0; s < sides; s++) {
      const p = base + j * sides + s, q = base + j * sides + (s + 1) % sides;
      // the material id is a flat varying: the last vertex of each triangle gives it, so end both on ring j (a segment takes its upper ring's material)
      m.idx.push(p + sides, p, q, q + sides, p + sides, q);
    }
  }
  const tip = vert(m, add(pts[n], mul(d0, rad(1) * 1.5)), d0, ao(1), 0.62, 0, mat(1)), last = base + n * sides;
  for (let s = 0; s < sides; s++) m.idx.push(last + s, last + (s + 1) % sides, tip);
}

/** One leaf tuft: a ragged star of leaf points, domed, two-sided. c centre, r radius, up its plane normal, from the clump centre it belongs to (the normals lean away from it, so a clump shades as one mass). */
export function tuftMesh(m: Mesh, c: V3, r: number, up: V3, from: V3, rnd: () => number, n: number, mat: number, ao: number): void {
  up = norm(up);
  const a = norm(cross(up, Math.abs(up[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), b = cross(up, a), out = norm(sub(c, from));
  const rim: V3[] = [], off = rnd() * 6.28;
  for (let i = 0; i < n; i++) {
    const an = off + (i + (rnd() - 0.5) * 0.5) / n * Math.PI * 2, rr = r * (i % 2 ? 0.42 + 0.22 * rnd() : 0.8 + 0.35 * rnd());
    rim.push(add(add(c, add(mul(a, Math.cos(an) * rr), mul(b, Math.sin(an) * rr))), mul(up, -r * (0.08 + 0.22 * rnd()) * (i % 2 ? 0.4 : 1))));
  }
  const top = add(c, mul(up, r * 0.2)), th = Math.min(0.12, r * 0.07);
  for (const side of [1, -1]) {
    const nC = norm(add(mul(up, side), mul(out, 0.7))), cI = vert(m, side > 0 ? top : add(top, mul(up, -th * 2)), nC, side > 0 ? ao : ao * 0.55, 0.42, 0, mat);
    const ri = rim.map((p, i) => {
      const radial = norm(sub(p, c)), nn = norm(add(add(mul(up, side * 0.8), mul(radial, 0.55)), mul(out, 0.6)));
      return vert(m, side > 0 ? p : add(p, mul(up, -th)), nn, (side > 0 ? ao : ao * 0.6) * (i % 2 ? 0.8 : 1), i % 2 ? 0.45 : 0.72, 0, mat);
    });
    for (let i = 0; i < n; i++) { const p = ri[i], q = ri[(i + 1) % n]; if (side > 0) m.idx.push(cI, p, q); else m.idx.push(cI, q, p); }
  }
}

/** A leaf mass: a lens, domed on top and flatter beneath, thin at a ragged, lobed rim (alternate rim points cut in and set high or low). Closed, so it has body edge-on.
 * c centre, R radius, nRim rim points (even), thick its height above the rim at the centre; ao for the upper face, the lower face is darker.
 * from: the normals lean away from this point (the canopy's heart), so overlapping masses shade as one crown, not as separate umbrellas. */
export function padMesh(m: Mesh, c: V3, R: number, nRim: number, thick: number, rnd: () => number, mat: number, ao: number, from: V3 = c, lean = 0): void {
  const ph = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28], nIn = nRim / 2;
  const lobe = (a: number) => 0.78 + 0.16 * Math.sin(a * 2 + ph[0]) + 0.12 * Math.sin(a * 3 + ph[1]) + 0.07 * Math.sin(a * 5 + ph[2]);
  const rim: V3[] = [], inner: V3[] = [];
  for (let i = 0; i < nRim; i++) {
    const a = (i + (rnd() - 0.5) * 0.45) / nRim * Math.PI * 2, rr = R * lobe(a) * (i % 2 ? 0.7 + 0.2 * rnd() : 0.92 + 0.2 * rnd());
    rim.push([c[0] + Math.cos(a) * rr, c[1] + (i % 2 ? 0.15 : -0.2) * thick + (rnd() - 0.5) * 0.5 * thick, c[2] + Math.sin(a) * rr]);
  }
  for (let i = 0; i < nIn; i++) { const a = (i * 2 + 0.5) / nRim * Math.PI * 2, rr = R * 0.55 * lobe(a); inner.push([c[0] + Math.cos(a) * rr, c[1] + (rnd() - 0.5) * 0.2 * thick, c[2] + Math.sin(a) * rr]); }
  const away = (p: V3): V3 => norm([p[0] - from[0], (p[1] - from[1]) * 0.6, p[2] - from[2]]);
  for (const side of [1, -1]) {
    const lift = (p: V3, k: number): V3 => [p[0], p[1] + (side > 0 ? 1 : -0.45) * thick * k, p[2]];
    const nrm = (p: V3, k: number): V3 => { const w = away(p), o = norm([(p[0] - c[0]) / R * (1.1 - k * 0.5), side * (0.55 + k), (p[2] - c[2]) / R * (1.1 - k * 0.5)]); return norm(add(o, mul(w, lean * (side > 0 ? 1 : 0.5)))); };
    const A = side > 0 ? ao : ao * 0.5;
    const cI = vert(m, lift(c, 1), nrm(c, 1), A * (side > 0 ? 1 : 0.7), 0.45, 0, mat);
    const iI = inner.map(p => vert(m, lift(p, 0.72), nrm(p, 0.6), A * 0.9, 0.48, 0, mat));
    const rI = rim.map((p, i) => vert(m, p, nrm(p, 0.05), A * (i % 2 ? 0.7 : 1), i % 2 ? 0.42 : 0.6, 0, mat));
    const tri = (a: number, b: number, d: number) => { if (side > 0) m.idx.push(a, d, b); else m.idx.push(a, b, d); };
    for (let i = 0; i < nIn; i++) {
      const a = iI[i], b = iI[(i + 1) % nIn], r0 = rI[2 * i], r1 = rI[(2 * i + 1) % nRim], r2 = rI[(2 * i + 2) % nRim];
      tri(cI, a, b); tri(a, r0, r1); tri(a, r1, b); tri(b, r1, r2);
    }
  }
}

/** How much leaf there is above a point: tufts registered as discs, looked up through a grid on xz. */
export class Canopy {
  private cells = new Map<string, [number, number, number, number][]>();
  private cell: number;
  constructor(cell = 4) { this.cell = cell; }
  private key(i: number, k: number) { return i + ',' + k; }
  add(c: V3, r: number) {
    const i0 = Math.floor((c[0] - r) / this.cell), i1 = Math.floor((c[0] + r) / this.cell), k0 = Math.floor((c[2] - r) / this.cell), k1 = Math.floor((c[2] + r) / this.cell);
    for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) { const q = this.key(i, k); if (!this.cells.has(q)) this.cells.set(q, []); this.cells.get(q)!.push([c[0], c[1], c[2], r]); }
  }
  /** 1 under open sky, toward 0 deep under the leaves. */
  sky(x: number, y: number, z: number): number {
    const l = this.cells.get(this.key(Math.floor(x / this.cell), Math.floor(z / this.cell))); if (!l) return 1;
    let s = 0;
    for (const [cx, cy, cz, r] of l) {
      const dy = cy - y; if (dy < 0.15) continue;
      const R = r + dy * 0.3, d = Math.hypot(cx - x, cz - z); if (d > R) continue;
      s += (1 - d / R) * Math.min(1, r * r / (R * R) * 1.6);
    }
    return Math.exp(-0.55 * s);
  }
  /** Darken a mesh's baked AO by the leaves above it. floor keeps some light in the deepest shade. */
  shade(m: Mesh, floor = 0.22) {
    for (let v = 0; v < m.pos.length / 3; v++) m.col[v * 4] *= floor + (1 - floor) * this.sky(m.pos[v * 3], m.pos[v * 3 + 1] + 0.05, m.pos[v * 3 + 2]);
  }
}
