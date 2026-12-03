// Explicit geometry for the lesser foes, where the voxel mesher turns thin things to clay: tapered tubes (fingers, claws, teeth, rope strands, ribs),
// flat bands with real thickness (linen bindings), and skinning by distance to bone segments. Also the LOD split: each part decimated on its own budget,
// so a fine part (a finger, a tooth) is never eaten by a coarse one (the body).
import type { BoneDef } from '../../../src/anim/skeletons.ts';
import { bakeAO, decimate, merge, meshField, type Baked, type Mesh } from '../../mesher.ts';
import { type Field, type V3, add, clamp, cross, dot, len, mul, norm, sub } from '../../sdf.ts';

export const emptyMesh = (): Mesh => ({ pos: [], nrm: [], si: [], sw: [], col: [], idx: [] });
export type W = [number, number][];

function vert(m: Mesh, p: V3, n: V3, ao: number, cv: number, mk: number, mat: number): number {
  m.pos.push(p[0], p[1], p[2]); m.nrm.push(n[0], n[1], n[2]); m.si.push(0, 0, 0, 0); m.sw.push(1, 0, 0, 0); m.col.push(ao, cv, mk, mat);
  return m.pos.length / 3 - 1;
}
const perp = (d: V3): V3 => norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));

export interface TubeOpt {
  /** Material per ring (t 0 at the first point); a segment takes its upper ring's. */
  mat: number | ((t: number) => number);
  sides?: number;
  /** Cross-section squash: the second axis is this times the first. */
  flat?: number;
  /** Direction the first axis of the section leans toward (else any). */
  side?: V3;
  /** A pointed cap at the end (claws, teeth), and a flat one at the start. */
  point?: boolean; capStart?: boolean;
  ao?: (t: number) => number;
  /** Curvature channel per ring: under .5 reads as a crease, over .53 as a worn edge. */
  cv?: (t: number, a: number) => number;
  mk?: number;
  /** Twist of the section per ring (radians), for twisted strands. */
  twist?: number;
}
/** A tapered tube along a polyline. Frames are parallel-transported, so it does not flip. */
export function tubeMesh(m: Mesh, pts: V3[], rad: (t: number) => number, o: TubeOpt): void {
  const n = pts.length - 1, sides = o.sides ?? 6, base = m.pos.length / 3, mat = typeof o.mat === 'number' ? () => o.mat as number : o.mat;
  let a = o.side ? norm(o.side) : perp(norm(sub(pts[1], pts[0]))), d = norm(sub(pts[1], pts[0]));
  for (let j = 0; j <= n; j++) {
    const t = j / n; d = norm(sub(pts[Math.min(j + 1, n)], pts[Math.max(j - 1, 0)]));
    a = norm(sub(a, mul(d, dot(a, d)))); const b = cross(d, a), r = rad(t), f = o.flat ?? 1;
    for (let s = 0; s < sides; s++) {
      const an = s / sides * Math.PI * 2 + j * (o.twist ?? 0), ca = Math.cos(an), sa = Math.sin(an);
      const p = add(pts[j], add(mul(a, ca * r), mul(b, sa * r * f))), nr = norm(add(mul(a, ca * f), mul(b, sa)));
      vert(m, p, nr, o.ao ? o.ao(t) : 1, o.cv ? o.cv(t, an) : 0.5, o.mk ?? 0, mat(t));
    }
    if (j < n) for (let s = 0; s < sides; s++) {
      const p = base + j * sides + s, q = base + j * sides + (s + 1) % sides;
      m.idx.push(p + sides, p, q, q + sides, p + sides, q);
    }
  }
  if (o.point !== false) {
    const tip = vert(m, add(pts[n], mul(d, Math.max(rad(1), 0.0005) * 1.6)), d, o.ao ? o.ao(1) : 1, 0.62, o.mk ?? 0, mat(1)), last = base + n * sides;
    for (let s = 0; s < sides; s++) m.idx.push(last + s, last + (s + 1) % sides, tip);
  }
  if (o.capStart) {
    const d0 = norm(sub(pts[0], pts[1])), c = vert(m, pts[0], d0, o.ao ? o.ao(0) : 1, 0.5, o.mk ?? 0, mat(0));
    for (let s = 0; s < sides; s++) m.idx.push(base + (s + 1) % sides, base + s, c);
  }
}

export interface BandOpt { mat: number; inner?: number; ao?: (t: number) => number; seed?: number; fray?: number }
/** A flat band with thickness along a path: `out` is the band's face normal at each point, width(t) across it, `thick` through it.
 * The two long edges are ragged (fray), and the edges carry a worn-edge curvature so the shader lights them. */
export function bandMesh(m: Mesh, pts: V3[], out: V3[], width: (t: number) => number, thick: number, o: BandOpt): void {
  const n = pts.length - 1, base = m.pos.length / 3, seed = o.seed ?? 1, fr = o.fray ?? 0;
  const h = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233 + seed * 37.719) * 43758.5453; return x - Math.floor(x); };
  for (let j = 0; j <= n; j++) {
    const t = j / n, d = norm(sub(pts[Math.min(j + 1, n)], pts[Math.max(j - 1, 0)])), u = norm(sub(out[j], mul(d, dot(out[j], d)))), s = cross(d, u);
    const w = width(t), wl = w * 0.5 * (1 - fr * h(j, 1)), wr = w * 0.5 * (1 - fr * h(j, 2)), th = thick * 0.5, ao = o.ao ? o.ao(t) : 1;
    // four corners: top-left, top-right, bottom-right, bottom-left; each corner twice (top/bottom face and edge face) for crisp edges
    const C: [V3, V3, number][] = [
      [add(add(pts[j], mul(s, wl)), mul(u, th)), u, 0.6], [add(add(pts[j], mul(s, -wr)), mul(u, th)), u, 0.6],
      [add(add(pts[j], mul(s, -wr)), mul(u, -th)), mul(u, -1), 0.45], [add(add(pts[j], mul(s, wl)), mul(u, -th)), mul(u, -1), 0.45],
    ];
    for (const [p, nn, cv] of C) vert(m, p, nn, ao * (cv < 0.5 ? 0.6 : 1), cv, 0, cv < 0.5 ? o.inner ?? o.mat : o.mat);
    // edge faces: the left edge (normal +s) and the right edge (normal -s)
    vert(m, C[0][0], norm(add(s, mul(u, 0.3))), ao, 0.66, 0, o.mat); vert(m, C[3][0], norm(add(s, mul(u, -0.3))), ao * 0.8, 0.66, 0, o.mat);
    vert(m, C[1][0], norm(add(mul(s, -1), mul(u, 0.3))), ao, 0.66, 0, o.mat); vert(m, C[2][0], norm(add(mul(s, -1), mul(u, -0.3))), ao * 0.8, 0.66, 0, o.mat);
    if (j < n) {
      const A = base + j * 8, B = A + 8, q = (a: number, b: number, c: number, e: number) => m.idx.push(a, b, c, a, c, e);
      q(A + 0, B + 0, B + 1, A + 1); // top (+u)
      q(A + 2, B + 2, B + 3, A + 3); // bottom (-u)
      q(A + 4, A + 5, B + 5, B + 4); // left edge (+s)
      q(A + 6, B + 6, B + 7, A + 7); // right edge (-s)
    }
  }
  const E = base + n * 8;
  m.idx.push(base, base + 1, base + 2, base, base + 2, base + 3); // the start's cut end (-d)
  m.idx.push(E, E + 3, E + 2, E, E + 2, E + 1); // the far end (+d)
}
/** Flips every triangle of a mesh range (when a band or tube was wound the wrong way). */
export function flip(m: Mesh, fromIdx: number) { for (let i = fromIdx; i < m.idx.length; i += 3) { const t = m.idx[i + 1]; m.idx[i + 1] = m.idx[i + 2]; m.idx[i + 2] = t; } }

/** A bone's segment for skinning: from its own rest position to its child's (or to `to`). */
export interface Seg { bone: number; a: V3; b: V3 }
export function segs(defs: BoneDef[], names: string[], tips: Record<string, V3> = {}): Seg[] {
  const ix: Record<string, number> = {}; defs.forEach((d, i) => { ix[d.name] = i; });
  return names.map(nm => {
    const i = ix[nm], a = defs[i].pos as V3, child = defs.find(d => d.parent === nm), b = tips[nm] ?? (child ? child.pos as V3 : add(a, [0, 0.001, 0]));
    return { bone: i, a, b };
  });
}
const segDist = (p: V3, s: Seg) => { const ab = sub(s.b, s.a), t = clamp(dot(sub(p, s.a), ab) / (dot(ab, ab) || 1e-9)); return len(sub(p, add(s.a, mul(ab, t)))); };
/** Weights by distance to bone segments (soft-min), for the vertices from `from` on. */
export function skinBySegs(m: Mesh, from: number, sg: Seg[], soft: number): void {
  for (let v = from; v < m.pos.length / 3; v++) {
    const p: V3 = [m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]];
    setW(m, v, weigh(p, sg, soft));
  }
}
export function weigh(p: V3, sg: Seg[], soft: number): W {
  const d = sg.map(s => segDist(p, s)), mn = Math.min(...d), acc = new Map<number, number>();
  sg.forEach((s, i) => acc.set(s.bone, (acc.get(s.bone) ?? 0) + Math.exp(-(d[i] - mn) / soft)));
  return [...acc.entries()];
}
export function setW(m: Mesh, v: number, w: W) {
  const top = w.filter(x => x[1] > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4), s = top.reduce((a, b) => a + b[1], 0) || 1;
  for (let c = 0; c < 4; c++) { m.si[v * 4 + c] = top[c]?.[0] ?? 0; m.sw[v * 4 + c] = top[c] ? top[c][1] / s : 0; }
}
/** Weights from a function of the rest position, for the vertices from `from` on. */
export function skinBy(m: Mesh, from: number, f: (p: V3) => W): void {
  for (let v = from; v < m.pos.length / 3; v++) setW(m, v, f([m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]]));
}
export const vcount = (m: Mesh) => m.pos.length / 3;
/** Pulls p onto a field's surface; returns the point and the outward normal there. */
export function onSurface(f: Field, p: V3): [V3, V3] {
  const e = 0.0015, g = (q: V3): V3 => norm([f.eval(q[0] + e, q[1], q[2]) - f.eval(q[0] - e, q[1], q[2]), f.eval(q[0], q[1] + e, q[2]) - f.eval(q[0], q[1] - e, q[2]), f.eval(q[0], q[1], q[2] + e) - f.eval(q[0], q[1], q[2] - e)]);
  for (let i = 0; i < 8; i++) { const d = f.eval(p[0], p[1], p[2]); p = sub(p, mul(g(p), d)); }
  return [p, g(p)];
}

/** Voxel parts: [field, voxel, material, soft]. Meshed, AO-baked against each other (and `extra` samplers), returned undecimated with their samplers. */
export function voxels(parts: [Field, number, number, number?][]): Baked[] {
  return parts.map(([f, voxel, mat, soft]) => meshField(f, { voxel, mat, soft: soft ?? 0.02, smoothSkin: 3 }));
}
export function ao(ms: Mesh[], samples: Baked['sample'][], reach: number) { for (const m of ms) bakeAO(m, samples, reach); }

/** One part of a model and its triangle budget in each LOD: [full, lo (phone, drawn), xs (shadow)]; 0 leaves it out of that LOD. */
export type Part = { m: Mesh; t: [number, number, number] };
export async function lods(parts: Part[]): Promise<[Mesh, Mesh, Mesh]> {
  const out: Mesh[][] = [[], [], []];
  for (const p of parts) for (let i = 0; i < 3; i++) { const t = p.t[i]; if (t > 0) out[i].push(await decimate(p.m, t)); }
  return [merge(out[0]), merge(out[1]), merge(out[2])];
}
export const tris = (m: Mesh) => m.idx.length / 3;

/** Rotates p about the X axis through c (radians): positive tips +Y toward +Z. */
export function rotX(p: V3, c: V3, a: number): V3 { const y = p[1] - c[1], z = p[2] - c[2], ca = Math.cos(a), sa = Math.sin(a); return [p[0], c[1] + y * ca - z * sa, c[2] + y * sa + z * ca]; }
export function rotY(p: V3, c: V3, a: number): V3 { const x = p[0] - c[0], z = p[2] - c[2], ca = Math.cos(a), sa = Math.sin(a); return [c[0] + x * ca + z * sa, p[1], c[2] - x * sa + z * ca]; }
export function rotZ(p: V3, c: V3, a: number): V3 { const x = p[0] - c[0], y = p[1] - c[1], ca = Math.cos(a), sa = Math.sin(a); return [c[0] + x * ca - y * sa, c[1] + x * sa + y * ca, p[2]]; }
export const mirX = (p: V3, s: number): V3 => [p[0] * s, p[1], p[2]];
export const hash = (i: number, k = 0) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
