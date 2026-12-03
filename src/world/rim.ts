// The edge of a reach (module F art): instead of slab walls, the walkable ground ends against banks of ash and cut earth that rise from its
// edge, broken ghat walls and their steps set into the banks, heaps of fallen stone, dead trees and bones at the foot, and beyond them the burnt
// plain rolling away to far ruined shrines and dead trees in layers. Collision is unchanged: the wall blockers still say what is solid; this is
// only what is drawn. Plain functions of the reach data (seeded), so a reach looks the same on every load.
import * as THREE from 'three';
import type { Prop, Reach } from './reach.ts';

/** The ground grid the rim is reckoned on (m). */
const CELL = 1;
/** How far beyond the walkable ground the drawn land goes (m). */
const PAD = 150;

function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x: number, z: number) {
  const i = Math.floor(x), k = Math.floor(z), f = x - i, g = z - k, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (hash(i, k) * (1 - u) + hash(i + 1, k) * u) * (1 - v) + (hash(i, k + 1) * (1 - u) + hash(i + 1, k + 1) * u) * v;
}
const fbm = (x: number, z: number, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * vnoise(x, z); x = x * 2.03 + 17.1; z = z * 2.03 + 3.7; a *= 0.5; } return s; };

/** The walkable cells of a reach and the distance (m) from every cell to the nearest of them. */
export interface RimField { x0: number; z0: number; nx: number; nz: number; d: Float32Array; open: Uint8Array;
  /** Ghats cut into the bank: the land is held down to the walk's level over their footprint (x, z, yaw, half length; local z from -back to +front). */
  carves: { x: number; z: number; c: number; s: number; hl: number; back: number; front: number }[] }

export function rimField(reach: Reach): RimField {
  const walls = reach.blockers.filter((b): b is Extract<typeof b, { kind: 'box' }> => b.kind === 'box' && (b.h === undefined || b.h > 0));
  const boxes = reach.ground.filter(s => s.kind !== 'void');
  const X0 = Math.min(...boxes.map(s => s.x0)), X1 = Math.max(...boxes.map(s => s.x1)), Z0 = Math.min(...boxes.map(s => s.z0)), Z1 = Math.max(...boxes.map(s => s.z1));
  const x0 = Math.floor(X0 - PAD), z0 = Math.floor(Z0 - PAD), nx = Math.ceil((X1 - X0 + PAD * 2) / CELL), nz = Math.ceil((Z1 - Z0 + PAD * 2) / CELL);
  const open = new Uint8Array(nx * nz), d = new Float32Array(nx * nz).fill(1e9);
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const x = x0 + (i + 0.5) * CELL, z = z0 + (k + 0.5) * CELL;
    if (!boxes.some(s => x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1)) continue;
    if (walls.some(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1)) continue;
    // the drawn ground extends 8 m past the walls: only what is inside the walls' outer box is the walk
    open[i + k * nx] = 1; d[i + k * nx] = 0;
  }
  // only open cells enclosed by walls count (the padding slab beyond the walls is not walkable)
  const wb = walls.length ? { x0: Math.min(...walls.map(b => b.x0)), x1: Math.max(...walls.map(b => b.x1)), z0: Math.min(...walls.map(b => b.z0)), z1: Math.max(...walls.map(b => b.z1)) } : null;
  if (wb) for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const x = x0 + (i + 0.5) * CELL, z = z0 + (k + 0.5) * CELL;
    if (x < wb.x0 || x > wb.x1 || z < wb.z0 || z > wb.z1) { open[i + k * nx] = 0; d[i + k * nx] = 1e9; }
  }
  // two-pass chamfer distance
  const a = CELL, b = CELL * Math.SQRT2;
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const j = i + k * nx; let v = d[j];
    if (i > 0) v = Math.min(v, d[j - 1] + a);
    if (k > 0) { v = Math.min(v, d[j - nx] + a); if (i > 0) v = Math.min(v, d[j - nx - 1] + b); if (i < nx - 1) v = Math.min(v, d[j - nx + 1] + b); }
    d[j] = v;
  }
  for (let k = nz - 1; k >= 0; k--) for (let i = nx - 1; i >= 0; i--) {
    const j = i + k * nx; let v = d[j];
    if (i < nx - 1) v = Math.min(v, d[j + 1] + a);
    if (k < nz - 1) { v = Math.min(v, d[j + nx] + a); if (i < nx - 1) v = Math.min(v, d[j + nx + 1] + b); if (i > 0) v = Math.min(v, d[j + nx - 1] + b); }
    d[j] = v;
  }
  return { x0, z0, nx, nz, d, open, carves: [] };
}

/** Distance to the walk at a point (bilinear). */
export function distAt(f: RimField, x: number, z: number): number {
  const fx = (x - f.x0) / CELL - 0.5, fz = (z - f.z0) / CELL - 0.5, i = Math.max(0, Math.min(f.nx - 2, Math.floor(fx))), k = Math.max(0, Math.min(f.nz - 2, Math.floor(fz)));
  const u = Math.max(0, Math.min(1, fx - i)), v = Math.max(0, Math.min(1, fz - k)), D = f.d, n = f.nx;
  return (D[i + k * n] * (1 - u) + D[i + 1 + k * n] * u) * (1 - v) + (D[i + (k + 1) * n] * (1 - u) + D[i + 1 + (k + 1) * n] * u) * v;
}

/** The height of the land at a point: under the floor on the walk, a bank of ash and earth rising from its edge (with terraced cuts where it is
 *  steep), then the plain rolling away, low swells and mounds. */
export function landAt(f: RimField, x: number, z: number): number {
  const h = bankAt(f, x, z);
  let lim = h;
  for (const c of f.carves) {
    const dx = x - c.x, dz = z - c.z, lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
    const ox = Math.abs(lx) - c.hl, oz = Math.max(lz - c.front, -c.back - lz);
    const o = Math.max(ox, oz);
    if (o < 2.5) lim = Math.min(lim, -0.05 + Math.max(0, o) * 1.1);
  }
  return lim;
}
function bankAt(f: RimField, x: number, z: number): number {
  const d = distAt(f, x, z);
  if (d <= 0.05) return -0.4;
  const n1 = fbm(x * 0.07, z * 0.07), n2 = fbm(x * 0.21 + 5, z * 0.21 + 9, 3), foot = 0.4 + 1.3 * n2;
  const n3 = fbm(x * 0.33 + 11, z * 0.33 - 4, 2), crest = 1.6 + 3.6 * n1 * n1 + 1.0 * n2 + 1.4 * Math.max(0, n3 - 0.45) * 3;
  const t = Math.max(0, Math.min(1, (d - foot) / (2.2 + 2.5 * n2)));
  let bank = crest * t * t * (3 - 2 * t);
  // cut terraces: the bank steps where it is steep (strata of ash and earth)
  const step = 0.45 + 0.2 * n2;
  const cut = 0.15 + 0.45 * Math.max(0, fbm(x * 0.12 - 3, z * 0.12 + 8, 2) - 0.3) * 2;
  bank = bank - cut * (((bank + n2 * 0.7) / step) % 1) * step * Math.min(1, t * 2);
  // beyond the bank the land falls away to the plain, swelling now and then
  const away = Math.max(0, d - 9 - 4 * n1);
  const plain = 0.6 + 2.6 * fbm(x * 0.018 + 3, z * 0.018 + 1, 3) * Math.min(1, away / 40) + 1.6 * Math.pow(Math.max(0, fbm(x * 0.05, z * 0.05, 2) - 0.45), 1.5) * 6;
  const k = Math.min(1, away / 14);
  return bank * (1 - k) + Math.max(plain, bank * 0.35) * k + (d - foot < 0 ? -0.4 * (1 - d / foot) : 0) + 0.15 * (fbm(x * 0.9, z * 0.9, 2) - 0.5) * Math.min(1, d);
}

/** The land as meshes: a fine grid near the walk and a coarse one beyond, ash on the gentle slopes and earth on the cut faces. Indexed (a corner shared by
 *  triangles of the same material is one vertex; the shader takes the material from a triangle's last vertex) and cut into chunks (64 m fine, 192 m
 *  coarse) so the renderer culls what is out of view. */
export function landMesh(f: RimField, fine = 1.25, coarse = 6): THREE.BufferGeometry[] {
  const H = (x: number, z: number) => landAt(f, x, z);
  const nrm = (x: number, z: number): [number, number, number] => { const e = 0.4, hx = H(x + e, z) - H(x - e, z), hz = H(x, z + e) - H(x, z - e), l = Math.hypot(hx, 2 * e, hz); return [-hx / l, 2 * e / l, -hz / l]; };
  const X0 = f.x0, Z0 = f.z0, X1 = f.x0 + f.nx * CELL, Z1 = f.z0 + f.nz * CELL;
  interface Chunk { pos: number[]; nor: number[]; info: number[]; idx: number[]; at: Map<string, number> }
  const chunks = new Map<string, Chunk>();
  const chunkOf = (x: number, z: number, size: number) => {
    const k = `${size}:${Math.floor(x / size)}:${Math.floor(z / size)}`; let c = chunks.get(k);
    if (!c) chunks.set(k, c = { pos: [], nor: [], info: [], idx: [], at: new Map() });
    return c;
  };
  const quad = (xa: number, za: number, s: number, sink: number, size: number) => {
    const P = [[xa, za], [xa + s, za], [xa + s, za + s], [xa, za + s]].map(([x, z]) => [x, H(x, z) - sink, z]);
    if (P.every(p => p[1] < -0.3)) return;
    const c = chunkOf(xa, za, size);
    for (const tri of [[0, 2, 1], [0, 3, 2]]) {
      const a = P[tri[0]], b = P[tri[1]], cc = P[tri[2]];
      const ny = (() => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [cc[0] - a[0], cc[1] - a[1], cc[2] - a[2]]; const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; return n[1] / (Math.hypot(n[0], n[1], n[2]) || 1); })();
      // steep faces are cut earth (59), the rest ash (21); a little AO in the cuts
      const mat = ny < 0.72 ? 59 : 21, ao = ny < 0.72 ? 0.75 : 1;
      for (const p of [a, b, cc]) {
        const key = `${p[0]}|${p[1].toFixed(4)}|${p[2]}|${mat}`;
        let i = c.at.get(key);
        if (i === undefined) {
          i = c.pos.length / 3; c.at.set(key, i);
          c.pos.push(p[0], p[1], p[2]); c.nor.push(...nrm(p[0], p[2]));
          c.info.push(Math.round(255 * ao * (0.8 + 0.2 * Math.min(1, Math.max(0, p[1] / 2)))), 128, 0, mat);
        }
        c.idx.push(i);
      }
    }
  };
  // the fine band: every fine cell whose centre lies within 24 m of the walk; the coarse land elsewhere (sunk a little under the fine)
  for (let z = Z0; z < Z1; z += fine) for (let x = X0; x < X1; x += fine) { const d = distAt(f, x + fine / 2, z + fine / 2); if (d > 0 && d < 24) quad(x, z, fine, 0, 64); }
  for (let z = Z0; z < Z1; z += coarse) for (let x = X0; x < X1; x += coarse) { const d = distAt(f, x + coarse / 2, z + coarse / 2); if (d > 20) quad(x, z, coarse, d < 28 ? 0.3 : 0, 192); }
  const out: THREE.BufferGeometry[] = [];
  for (const c of chunks.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(c.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(c.nor, 3));
    g.setAttribute('aInfo', new THREE.BufferAttribute(new Uint8Array(c.info), 4, true));
    g.setIndex(c.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(c.idx, 1) : new THREE.Uint16BufferAttribute(c.idx, 1));
    g.computeBoundingSphere();
    out.push(g);
  }
  return out;
}

/** The dressing of the rim, as props: along the foot of the bank (ghats facing the walk, rubble, bones, dead trees, earth heaps), on the crest,
 *  and the far layers (ruined shrines and dead trees on the plain, 50 to 150 m out). `seed` varies it per reach. */
export function rimProps(f: RimField, seed: number): Prop[] {
  const r = rng(seed), out: Prop[] = [];
  const placed: [number, number, number][] = [];
  const free = (x: number, z: number, rad: number) => placed.every(([px, pz, pr]) => Math.hypot(px - x, pz - z) > pr + rad);
  const grad = (x: number, z: number) => { const e = 1, gx = distAt(f, x + e, z) - distAt(f, x - e, z), gz = distAt(f, x, z + e) - distAt(f, x, z - e), l = Math.hypot(gx, gz) || 1; return [gx / l, gz / l]; };
  const put = (model: string, x: number, z: number, yaw: number, s: number, rad: number, sink = 0.15) => {
    // the lowest land under its footprint, so nothing floats on a slope
    let y = landAt(f, x, z);
    for (let a = 0; a < 6; a++) y = Math.min(y, landAt(f, x + Math.cos(a) * rad * 0.45, z + Math.sin(a) * rad * 0.45));
    out.push({ model, x, z, yaw, s, y: Math.max(-0.3, y) - sink * s }); placed.push([x, z, rad]);
  };
  // edge points: open cells next to closed ones, in a shuffled order
  const edge: [number, number][] = [];
  for (let k = 1; k < f.nz - 1; k++) for (let i = 1; i < f.nx - 1; i++) {
    const j = i + k * f.nx; if (!f.open[j]) continue;
    if (!f.open[j - 1] || !f.open[j + 1] || !f.open[j - f.nx] || !f.open[j + f.nx]) edge.push([f.x0 + (i + 0.5) * CELL, f.z0 + (k + 0.5) * CELL]);
  }
  for (let i = edge.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [edge[i], edge[j]] = [edge[j], edge[i]]; }
  // the foot of the bank: a ghat every so often, its steps coming down toward the walk; between them rubble, trees, heaps, bones
  for (const [ex, ez] of edge) {
    const [gx, gz] = grad(ex, ez); // pointing out of the walk
    const roll = r();
    if (roll < 0.34) {
      // ghat: its front (+z) faces back into the walk; the steps' front edge 0.6 m outside the edge
      const x = ex + gx * 4.6, z = ez + gz * 4.6, yaw = Math.atan2(-gx, -gz);
      if (!free(x, z, 5.2)) continue;
      const v = r() < 0.45 ? 0 : r() < 0.6 ? 1 : 2, s = 0.95 + r() * 0.15;
      out.push({ model: `ashGhat${v}`, x, z, yaw, s, y: -0.02 }); placed.push([x, z, 4.6]);
      // the bank is cut back to the walk's level under the steps; the wall holds the bank behind it
      f.carves.push({ x, z, c: Math.cos(yaw), s: Math.sin(yaw), hl: (v === 1 ? 3.5 : 4) * s, back: 0.6 * s, front: 2.9 * s });
    } else if (roll < 0.5) {
      const x = ex + gx * (2 + r() * 2), z = ez + gz * (2 + r() * 2);
      if (!free(x, z, 2.2)) continue;
      put('ashRubble', x, z, r() * 6.28, 0.8 + r() * 0.6, 2);
    } else if (roll < 0.62) {
      const x = ex + gx * (2.5 + r() * 4), z = ez + gz * (2.5 + r() * 4);
      if (!free(x, z, 3)) continue;
      put(`ashTree${r() < 0.5 ? 0 : 1}`, x, z, r() * 6.28, 0.85 + r() * 0.5, 3, 0.25);
    } else if (roll < 0.78) {
      const x = ex + gx * (1.4 + r()), z = ez + gz * (1.4 + r());
      if (!free(x, z, 1.6)) continue;
      put('ashEarth', x, z, r() * 6.28, 1.1 + r() * 0.9, 1.6, 0.2);
    } else if (roll < 0.86) {
      const x = ex + gx * 0.9, z = ez + gz * 0.9;
      if (!free(x, z, 1.4)) continue;
      put('ashBones', x, z, r() * 6.28, 1, 1.2, 0);
    }
  }
  // the crest and the slope behind: dead trees and broken stone up on the banks
  for (let n = 0, tries = 0; n < 40 && tries < 4000; tries++) {
    const i = Math.floor(r() * f.nx), k = Math.floor(r() * f.nz), x = f.x0 + i * CELL, z = f.z0 + k * CELL, d = distAt(f, x, z);
    if (d < 7 || d > 26 || !free(x, z, 3.5)) continue;
    const m = r();
    put(m < 0.45 ? `ashTree${r() < 0.5 ? 0 : 1}${d > 14 ? 'Far' : ''}` : m < 0.75 ? 'ashRubble' : `ashGhat2`, x, z, r() * 6.28, 1 + r() * 0.6, 3.5, 0.3); n++;
  }
  // the far layers: ruined shrines and groves of dead trees on the plain
  for (let n = 0, tries = 0; n < 22 && tries < 6000; tries++) {
    const i = Math.floor(r() * f.nx), k = Math.floor(r() * f.nz), x = f.x0 + i * CELL, z = f.z0 + k * CELL, d = distAt(f, x, z);
    if (d < 40 || d > 140) continue;
    const shrine = r() < 0.3;
    if (!free(x, z, shrine ? 18 : 10)) continue;
    if (shrine) put('ashFarShrineFar', x, z, r() * 6.28, 0.8 + r() * 0.7, 18, 0.5);
    else for (let t = 0; t < 2 + r() * 3; t++) put(`ashTree${r() < 0.5 ? 0 : 1}Far`, x + (r() - 0.5) * 14, z + (r() - 0.5) * 14, r() * 6.28, 1.4 + r() * 1.2, 6, 0.3);
    n++;
  }
  return out;
}

/** Points on the far plain where smoke stands up from distant pyres (for the smoke columns). */
export function farSmoke(f: RimField, seed: number, n = 5): THREE.Vector3[] {
  const r = rng(seed + 9), out: THREE.Vector3[] = [];
  for (let tries = 0; out.length < n && tries < 2000; tries++) {
    const x = f.x0 + r() * f.nx * CELL, z = f.z0 + r() * f.nz * CELL, d = distAt(f, x, z);
    if (d < 35 || d > 120 || out.some(p => Math.hypot(p.x - x, p.z - z) < 30)) continue;
    out.push(new THREE.Vector3(x, landAt(f, x, z), z));
  }
  return out;
}
