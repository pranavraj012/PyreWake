// Explicit hard-edged stone for the Ashfields' ruins: chamfered blocks (each face its own vertices, the chamfers marked as worn edges for the
// surface shader), laid in courses, with AO baked against a box-distance sampler on a grid (the voxel mesher would round every arris to clay).
import type { Mesh } from '../../mesher.ts';
import { bakeAO } from '../../mesher.ts';
import { type V3, add, cross, dot, mul, norm, sub } from '../../sdf.ts';

export const emptyMesh = (): Mesh => ({ pos: [], nrm: [], si: [], sw: [], col: [], idx: [] });

/** A rotation matrix (rows) from yaw about y, then pitch about x, then roll about z (radians). */
export function rot(ry = 0, rx = 0, rz = 0): number[] {
  const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
  // R = Ry * Rx * Rz
  const Rz = [cz, -sz, 0, sz, cz, 0, 0, 0, 1], Rx = [1, 0, 0, 0, cx, -sx, 0, sx, cx], Ry = [cy, 0, sy, 0, 1, 0, -sy, 0, cy];
  const m3 = (a: number[], b: number[]) => { const o = new Array(9).fill(0); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) o[i * 3 + j] += a[i * 3 + k] * b[k * 3 + j]; return o; };
  return m3(Ry, m3(Rx, Rz));
}
const app = (R: number[], p: V3): V3 => [R[0] * p[0] + R[1] * p[1] + R[2] * p[2], R[3] * p[0] + R[4] * p[1] + R[5] * p[2], R[6] * p[0] + R[7] * p[1] + R[8] * p[2]];
const tapp = (R: number[], p: V3): V3 => [R[0] * p[0] + R[3] * p[1] + R[6] * p[2], R[1] * p[0] + R[4] * p[1] + R[7] * p[2], R[2] * p[0] + R[5] * p[1] + R[8] * p[2]];

/** One block, for the AO sampler: centre, half sizes, rotation. */
export interface Blk { c: V3; h: V3; R: number[]; mat?: number }

function vtx(m: Mesh, p: V3, n: V3, cv: number, mk: number, mat: number) {
  m.pos.push(p[0], p[1], p[2]); m.nrm.push(n[0], n[1], n[2]); m.si.push(0, 0, 0, 0); m.sw.push(1, 0, 0, 0); m.col.push(1, cv, mk, mat);
  return m.pos.length / 3 - 1;
}
/** A flat polygon (convex, in order) facing n: wound to face it. */
function poly(m: Mesh, ps: V3[], n: V3, cv: number, mk: number, mat: number) {
  const ix = ps.map(p => vtx(m, p, n, cv, mk, mat));
  const f = dot(cross(sub(ps[1], ps[0]), sub(ps[2], ps[0])), n) >= 0;
  for (let i = 1; i < ix.length - 1; i++) { if (f) m.idx.push(ix[0], ix[i], ix[i + 1]); else m.idx.push(ix[0], ix[i + 1], ix[i]); }
}

/** A chamfered box: centre c, half sizes h, rotation R, chamfer b. `jag` pulls each corner in a little (seeded), so no two stones are the same box.
 *  `top` sets the mask channel of the upward faces (dust). Returns the block for the AO sampler. */
export function block(m: Mesh, c: V3, h: V3, R: number[], b: number, mat: number, rnd: () => number, jag = 0.25, mk = 0): Blk {
  b = Math.min(b, h[0] * 0.45, h[1] * 0.45, h[2] * 0.45);
  // each of the 8 corners pulled in by up to jag * b on each axis
  const pull: Record<string, V3> = {};
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) pull[`${sx}${sy}${sz}`] = [1 - jag * b / h[0] * rnd(), 1 - jag * b / h[1] * rnd(), 1 - jag * b / h[2] * rnd()];
  const P = (sx: number, sy: number, sz: number, x: number, y: number, z: number): V3 => { const k = pull[`${sx}${sy}${sz}`]; return add(c, app(R, [x * k[0], y * k[1], z * k[2]])); };
  const N = (n: V3) => norm(app(R, n));
  const [hx, hy, hz] = h;
  // faces
  for (const ax of [0, 1, 2]) for (const s of [-1, 1]) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3, pts: V3[] = [];
    for (const [a, bb] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const q: V3 = [0, 0, 0], sg: V3 = [0, 0, 0];
      q[ax] = s * h[ax]; q[u] = a * (h[u] - b); q[v] = bb * (h[v] - b); sg[ax] = s; sg[u] = a; sg[v] = bb;
      pts.push(P(sg[0], sg[1], sg[2], q[0], q[1], q[2]));
    }
    const n: V3 = [0, 0, 0]; n[ax] = s;
    poly(m, pts, N(n), 0.5, ax === 1 && s > 0 ? mk : 0, mat);
  }
  // edge chamfers: between the faces of axes a and b, along the third
  for (const [a, bx2] of [[0, 1], [1, 2], [0, 2]]) {
    const w = 3 - a - bx2;
    for (const sa of [-1, 1]) for (const sb of [-1, 1]) {
      const pts: V3[] = [];
      for (const [k, sw] of [[0, -1], [0, 1], [1, 1], [1, -1]]) {
        const q: V3 = [0, 0, 0], sg: V3 = [0, 0, 0];
        q[a] = sa * (k ? h[a] - b : h[a]); q[bx2] = sb * (k ? h[bx2] : h[bx2] - b); q[w] = sw * (h[w] - b);
        sg[a] = sa; sg[bx2] = sb; sg[w] = sw;
        pts.push(P(sg[0], sg[1], sg[2], q[0], q[1], q[2]));
      }
      const n: V3 = [0, 0, 0]; n[a] = sa; n[bx2] = sb;
      poly(m, pts, N(norm(n)), 0.72, 0, mat);
    }
  }
  // corners
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const pts: V3[] = [P(sx, sy, sz, sx * hx, sy * (hy - b), sz * (hz - b)), P(sx, sy, sz, sx * (hx - b), sy * hy, sz * (hz - b)), P(sx, sy, sz, sx * (hx - b), sy * (hy - b), sz * hz)];
    poly(m, pts, N(norm([sx, sy, sz])), 0.75, 0, mat);
  }
  void hx; void hy; void hz;
  return { c, h, R, mat };
}

/** The distance LOD of a set of blocks: plain boxes (12 triangles each), the smallest left out, AO by the same sampler. */
export function plainBlocks(bs: Blk[], minHalf: number, sample: (x: number, y: number, z: number) => number, reach: number): Mesh {
  const m = emptyMesh();
  for (const b of bs) {
    if (Math.max(...b.h) < minHalf) continue;
    for (const ax of [0, 1, 2]) for (const s of [-1, 1]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, pts: V3[] = [];
      for (const [a, bb] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q: V3 = [0, 0, 0]; q[ax] = s * b.h[ax]; q[u] = a * b.h[u]; q[v] = bb * b.h[v]; pts.push(add(b.c, app(b.R, q))); }
      const n: V3 = [0, 0, 0]; n[ax] = s;
      poly(m, pts, norm(app(b.R, n)), 0.6, 0, b.mat ?? 16);
    }
  }
  shade([m], [sample], reach);
  return m;
}

/** A sampler of signed distance to a set of blocks (and the floor at y = floor), on a grid so a few hundred blocks stay quick. */
export function blockSampler(bs: Blk[], floor = 0, cell = 1.2): (x: number, y: number, z: number) => number {
  const grid = new Map<string, Blk[]>();
  const key = (i: number, k: number) => i + ',' + k;
  for (const b of bs) {
    const r = Math.hypot(...b.h) + 0.8;
    for (let i = Math.floor((b.c[0] - r) / cell); i <= Math.floor((b.c[0] + r) / cell); i++) for (let k = Math.floor((b.c[2] - r) / cell); k <= Math.floor((b.c[2] + r) / cell); k++) {
      const l = grid.get(key(i, k)) ?? []; l.push(b); grid.set(key(i, k), l);
    }
  }
  return (x, y, z) => {
    let d = y - floor;
    for (const b of grid.get(key(Math.floor(x / cell), Math.floor(z / cell))) ?? []) {
      const p = tapp(b.R, [x - b.c[0], y - b.c[1], z - b.c[2]]);
      const qx = Math.abs(p[0]) - b.h[0], qy = Math.abs(p[1]) - b.h[1], qz = Math.abs(p[2]) - b.h[2];
      const e = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0);
      if (e < d) d = e;
    }
    return d;
  };
}

/** Bakes AO into explicit meshes from samplers (a reach in metres), then darkens toward the ground a little. */
export function shade(ms: Mesh[], samples: ((x: number, y: number, z: number) => number)[], reach: number, foot = 0.4) {
  for (const m of ms) {
    bakeAO(m, samples, reach);
    for (let v = 0; v < m.pos.length / 3; v++) m.col[v * 4] *= 0.62 + 0.38 * Math.min(1, Math.max(0, m.pos[v * 3 + 1] / foot));
  }
}

/** Offsets a mesh in place (for parts built at the origin). */
export function moveMesh(m: Mesh, from: number, R: number[], t: V3) {
  for (let v = from; v < m.pos.length / 3; v++) {
    const p = app(R, [m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]]), n = app(R, [m.nrm[v * 3], m.nrm[v * 3 + 1], m.nrm[v * 3 + 2]]);
    m.pos[v * 3] = p[0] + t[0]; m.pos[v * 3 + 1] = p[1] + t[1]; m.pos[v * 3 + 2] = p[2] + t[2];
    m.nrm[v * 3] = n[0]; m.nrm[v * 3 + 1] = n[1]; m.nrm[v * 3 + 2] = n[2];
  }
}
export { mul };
