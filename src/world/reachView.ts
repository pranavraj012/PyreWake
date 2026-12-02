// The picture of a reach: its ground, walls, shrines and doors as meshes. Built when the reach streams in, disposed when it goes out.
// Every material is surface() (src/render/surface.ts); shadows as the arenas do it (DEPTH.still for the shadow pass).
import * as THREE from 'three';
import type { Tier } from '../core/quality.ts';
import type { TexSet } from '../render/assets.ts';
import { DEPTH, surface } from '../render/surface.ts';
import type { Reach, Slab } from './reach.ts';

export interface ReachView {
  group: THREE.Group;
  /** Each door's leaf, by door id: the page slides it up as the flag turns on. */
  doors: Map<string, THREE.Object3D>;
  /** Shrine positions for the fog's glow slots, in the order they were given. */
  shrines: { x: number; y: number; z: number }[];
  dispose(): void;
}

/** The wall height when a blocker gives none. */
const WALL_H = 2.6;

type Vec3 = [number, number, number];

/** A closed convex solid from its triangles: normals point out, away from its centre. */
function convex(tris: Vec3[][], centre: Vec3): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [];
  for (const t of tris) {
    const [a, b, c] = t;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const mid = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
    const out = [mid[0] - centre[0], mid[1] - centre[1], mid[2] - centre[2]];
    const flip = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0;
    if (flip) n = n.map(x => -x);
    const l = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map(x => x / l);
    const order = flip ? [a, c, b] : [a, b, c];
    for (const p of order) { pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** Gives every vertex a material id (the surface shader reads it from aInfo.w, as the arena geometry does). */
function tag(g: THREE.BufferGeometry, id: number): THREE.BufferGeometry {
  const n = g.attributes.position.count, a = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) a.set([128, 128, 0, id], i * 4);
  g.setAttribute('aInfo', new THREE.BufferAttribute(a, 4, true));
  return g;
}

/** A box from x0..x1, z0..z1, from the floor `y0` up to `y1`. */
function boxGeo(x0: number, x1: number, z0: number, z1: number, y0: number, y1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** A sloped slab: the top rises from `from` to `to` across its length, and its sides go down to the floor at y = -1. */
function rampGeo(s: Extract<Slab, { kind: 'ramp' }>): THREE.BufferGeometry {
  const { x0, x1, z0, z1, axis, from, to } = s, lo = -1;
  // corner heights of the top, at the four corners
  const hAt = (x: number, z: number) => { const k = axis === 'x' ? (x - x0) / (x1 - x0) : (z - z0) / (z1 - z0); return from + (to - from) * k; };
  const A: Vec3 = [x0, hAt(x0, z0), z0], B: Vec3 = [x1, hAt(x1, z0), z0], C: Vec3 = [x1, hAt(x1, z1), z1], D: Vec3 = [x0, hAt(x0, z1), z1];
  const a: Vec3 = [x0, lo, z0], b: Vec3 = [x1, lo, z0], c: Vec3 = [x1, lo, z1], d: Vec3 = [x0, lo, z1];
  const quad = (p: Vec3, q: Vec3, r: Vec3, s2: Vec3): Vec3[][] => [[p, q, r], [p, r, s2]];
  const tris = [...quad(A, B, C, D), ...quad(a, b, B, A), ...quad(b, c, C, B), ...quad(c, d, D, C), ...quad(d, a, A, D), ...quad(a, b, c, d)];
  const centre: Vec3 = [(x0 + x1) / 2, (lo + Math.max(from, to)) / 2, (z0 + z1) / 2];
  return convex(tris, centre);
}

/** Builds a reach's meshes under a new group. `shrineGlow` gives the fog's glow slots their places. */
export function buildReach(reach: Reach, tex: TexSet, tier: Tier): ReachView {
  const group = new THREE.Group(), doors = new Map<string, THREE.Object3D>(), shrines: ReachView['shrines'] = [];
  const geos: THREE.BufferGeometry[] = [], mats: THREE.Material[] = [];
  const ground = surface(tex, tier, { ash: 0.35 }), wall = surface(tex, tier, { ash: 0.6 }), stone = surface(tex, tier, { ash: 0.2 }), wood = surface(tex, tier, { ash: 0.45 });
  mats.push(ground, wall, stone, wood);
  // material ids in src/render/mats.ts: 21 ash ground, 16 rock wall, 36 rock stone, 17 bark
  const ids = new Map<THREE.Material, number>([[ground, 21], [wall, 16], [stone, 36], [wood, 17]]);
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = group) => {
    geos.push(tag(g, ids.get(m) ?? 16));
    const o = new THREE.Mesh(g, m);
    o.castShadow = true; o.receiveShadow = true; o.customDepthMaterial = DEPTH.still;
    parent.add(o); return o;
  };
  for (const s of reach.ground) {
    if (s.kind === 'box') mesh(boxGeo(s.x0, s.x1, s.z0, s.z1, s.top - 1, s.top), ground);
    else if (s.kind === 'ramp') mesh(rampGeo(s), ground);
    // a void is a hole: nothing to draw
  }
  for (const b of reach.blockers) {
    if (b.kind === 'box') mesh(boxGeo(b.x0, b.x1, b.z0, b.z1, -0.2, b.h ?? WALL_H), wall);
    else mesh(new THREE.CylinderGeometry(b.r, b.r * 1.05, b.h ?? 2, 14).translate(b.x, (b.h ?? 2) / 2, b.z), stone);
  }
  for (const e of reach.entities) {
    if (e.kind === 'shrine') {
      // a stone pier and a bowl on it
      mesh(boxGeo(e.x - 0.35, e.x + 0.35, e.z - 0.35, e.z + 0.35, -0.2, 1.0), stone);
      mesh(new THREE.CylinderGeometry(0.5, 0.3, 0.3, 12).translate(e.x, 1.15, e.z), stone);
      shrines.push({ x: e.x, y: 1.35, z: e.z });
    } else if (e.kind === 'door') {
      const leaf = mesh(boxGeo(e.x0, e.x1, e.z0, e.z1, 0, 2.4), wood);
      leaf.name = 'door:' + e.id;
      doors.set(e.id, leaf);
    }
  }
  return {
    group, doors, shrines,
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      group.clear();
    },
  };
}

