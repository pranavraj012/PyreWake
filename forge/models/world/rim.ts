// The edge of the Ashfields: what stands where the walkable plain ends. Broken ghat walls with their ruined steps, heaps of fallen blocks,
// dead trees, and the far ruined shrines that stand on the horizon in layers. Stone is explicit chamfered blocks (stone.ts), so every arris is hard;
// the ash drifts against them are voxel fields (soft by nature); the trees are tapered tubes (foliage.ts). Each piece builds its own `lo`.
// Origins on the floor. The ghat faces +z (its steps come down toward +z: the walkable side).
import { Field, ell, fbm, rng, type V3 } from '../../sdf.ts';
import { bakeAO, decimate, merge, meshField, type Mesh } from '../../mesher.ts';
import { tubeMesh } from './foliage.ts';
import { block, blockSampler, emptyMesh, plainBlocks, rot, shade, type Blk } from './stone.ts';

const STONE = 16, SAND = 36, ASH = 21, DEADWOOD = 49, CHAR = 19, BONE = 20, SHROUD = 18, ROPE = 11, MARIGOLD = 6, CLAY = 25;
const tris = (m: Mesh) => m.idx.length / 3;

/** Ash drifted against stone: soft mounds, meshed and AO'd against the stone. */
async function drifts(spots: [V3, V3][], stoneS: (x: number, y: number, z: number) => number, budget: number, seed: number): Promise<Mesh> {
  if (!spots.length) return emptyMesh();
  const f = new Field(0.25);
  for (const [c, r] of spots) f.put(ell(c, r), { k: 0.3 });
  f.displace((x, y, z) => 0.05 * fbm(x * 1.8 + seed, y * 1.8, z * 1.8, 3), 0.06);
  const b = meshField(f, { voxel: 0.07, mat: ASH });
  // cut what lies below the floor
  const m = b.mesh;
  bakeAO(m, [b.sample, stoneS], 0.6);
  return decimate(m, budget);
}

/** A strip of a ruined ghat: steps coming down to +z, a retaining wall of coursed blocks behind them broken along its top, a breach, fallen blocks.
 *  variant 0: 8 m, tall wall, a breach. 1: 7 m with a stub of a pillared pavilion (chhatri) on the wall's end. 2: low and mostly fallen. */
export async function ghat(variant: 0 | 1 | 2): Promise<Mesh & { lo: Mesh }> {
  const r = rng(4100 + variant * 31), m = emptyMesh(), bs: Blk[] = [];
  const L = variant === 1 ? 7 : 8, mat = () => (r() < 0.06 ? SAND : STONE);
  const ch = 0.035;
  const put = (c: V3, h: V3, R = rot(), mt = mat(), jag = 0.35) => bs.push(block(m, c, h, R, ch, mt, r, jag, 1));
  // the steps: five risers, each a row of slabs; the far end crumbles, some slabs missing or sunk and tilted
  const steps = variant === 2 ? 3 : 5, rise = 0.2, tread = 0.46;
  for (let s = 0; s < steps; s++) {
    const y = s * rise + rise / 2, z = 2.3 - s * tread, broken = (x: number) => x > L / 2 - 0.4 - (steps - s) * 0.5 * r() - (variant === 2 ? 2 : 0);
    for (let x = -L / 2; x < L / 2 - 0.2;) {
      const len = 0.7 + r() * 0.7;
      const cx = x + len / 2; x += len;
      if (broken(cx) || r() < 0.08) { if (r() < 0.4) put([cx + (r() - 0.5) * 0.4, 0.12 + r() * 0.05, z + 0.5 + r() * 0.6], [len * 0.4, 0.09, tread * 0.45], rot(r() * 0.6, (r() - 0.5) * 0.5, (r() - 0.5) * 0.6)); continue; }
      const sunk = r() < 0.15 ? -0.06 - r() * 0.06 : 0;
      put([cx, y + sunk, z - tread * 0.25], [len / 2 - 0.012, rise / 2 + 0.002, tread * 0.75], rot((r() - 0.5) * 0.03, (r() - 0.5) * 0.04, (r() - 0.5) * (sunk ? 0.12 : 0.03)));
    }
  }
  // the platform under the wall
  const base = steps * rise;
  // the wall: courses of blocks, a jagged broken top, a breach
  const H = variant === 0 ? 3.4 : variant === 1 ? 2.6 : 1.3, cH = 0.36, wz = 2.3 - steps * tread - 0.5;
  const breach = variant === 0 ? -0.8 + r() * 1.6 : 99, bw = 1.6;
  const top = (x: number) => {
    const n = fbm(x * 0.55 + variant * 7, 1.3, 2.1, 3);
    let h = H * (0.6 + 0.6 * n) - Math.max(0, (Math.abs(x) - L / 2 + 1.6)) * 0.9;
    if (Math.abs(x - breach) < bw) h = Math.min(h, 0.4 + Math.abs(x - breach) / bw * H * 0.4);
    return Math.max(0.3, h);
  };
  const courses = Math.ceil(H / cH);
  for (let k = 0; k < courses; k++) {
    const y = base + k * cH + cH / 2;
    for (let x = -L / 2 + (k % 2) * 0.35; x < L / 2;) {
      const len = 0.55 + r() * 0.5, cx = x + len / 2; x += len;
      if (base + k * cH > top(cx) + base - 0.05) continue;
      if (r() < 0.05 && k > 0) continue; // a stone gone
      const out = r() < 0.12 ? 0.05 + r() * 0.08 : (r() - 0.5) * 0.03;
      put([cx, y, wz + out], [len / 2 - 0.01, cH / 2 - 0.006, 0.36 + r() * 0.04], rot((r() - 0.5) * 0.04, (r() - 0.5) * 0.03, (r() - 0.5) * 0.03));
      // a second skin behind, so the wall has thickness at the broken top
      if (base + (k + 1) * cH > top(cx) + base - cH) put([cx + (r() - 0.5) * 0.2, y, wz - 0.7], [len / 2 - 0.02, cH / 2 - 0.006, 0.3], rot((r() - 0.5) * 0.06, 0, (r() - 0.5) * 0.05));
    }
  }
  // the core behind the face: rough fill so the wall reads thick from above
  for (let x = -L / 2 + 0.4; x < L / 2 - 0.4; x += 0.9) {
    const h = top(x) * 0.85;
    if (h > 0.4) put([x, base + h / 2, wz - 0.9], [0.5, h / 2, 0.5], rot(r() * 0.4, 0, 0), STONE, 0.9);
  }
  // a coping course of long slabs where the wall stands highest
  for (let x = -L / 2 + 0.6; x < L / 2 - 0.6; x += 1.3) if (top(x) > H * 0.88 && Math.abs(x - breach) > bw) put([x, base + top(x) + 0.08, wz + 0.05], [0.62, 0.08, 0.48], rot((r() - 0.5) * 0.08, (r() - 0.5) * 0.06, (r() - 0.5) * 0.08), SAND);
  // fallen blocks at the foot and in the breach
  const nf = variant === 2 ? 26 : 14;
  for (let i = 0; i < nf; i++) {
    const x = variant === 0 && i < 7 ? breach + (r() - 0.5) * bw * 1.6 : (r() - 0.5) * L, z = 2.6 + r() * 1.8 - (variant === 0 && i < 7 ? 2.2 : 0), s = 0.14 + r() * 0.16;
    put([x, s * 0.8 + (variant === 0 && i < 7 ? base * 0.6 : 0), z], [s * (1.4 + r()), s, s * (1 + r() * 0.6)], rot(r() * 6, (r() - 0.5) * 0.9, (r() - 0.5) * 0.9));
  }
  if (variant === 1) {
    // the chhatri's stub on the wall's east end: a plinth, two pillars of four still up (one broken), a lintel across them, a fallen dome segment
    const px = L / 2 - 1.1, py = base + top(px) * 0.4;
    put([px, py + 0.25, wz - 0.2], [1.0, 0.25, 1.0], rot(0.05), SAND);
    const pil = (x: number, z: number, h: number) => { for (let y = 0; y < h; y += 0.45) put([px + x, py + 0.5 + y + 0.22, wz - 0.2 + z], [0.13, 0.22, 0.13], rot((r() - 0.5) * 0.05), SAND, 0.2); put([px + x, py + 0.56, wz - 0.2 + z], [0.19, 0.06, 0.19], rot(), SAND, 0.1); };
    pil(-0.75, 0.75, 2.2); pil(0.75, 0.75, 2.2); pil(-0.75, -0.75, 1.0);
    put([px, py + 2.82, wz + 0.55], [0.98, 0.12, 0.2], rot(0, 0, 0.02), SAND, 0.15);
    put([px + 0.2, py + 2.98, wz + 0.4], [0.7, 0.06, 0.32], rot(0.1), SAND, 0.3);
    put([px - 1.6, 0.3, wz + 2.4], [0.5, 0.28, 0.4], rot(0.7, 0.4, 0.3), SAND);
  }
  // offerings on the steps: a little life in the ruin (a marigold garland tube, a lamp, a shroud rag)
  const extra = emptyMesh();
  if (variant !== 2) {
    const gx = -L / 4, gy = base + 0.02, gz = wz + 0.55, pts: V3[] = [];
    for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push([gx - 0.6 + t * 1.2, gy + 0.03 + Math.sin(t * Math.PI) * -0.0, gz + 0.12 * Math.sin(t * 9)]); }
    tubeMesh(extra, pts, () => 0.035, 6, () => MARIGOLD);
    tubeMesh(extra, [[gx + 0.9, base + 0.02, gz + 0.1], [gx + 0.9, base + 0.07, gz + 0.1], [gx + 0.92, base + 0.08, gz + 0.1]], t => 0.07 - 0.03 * t, 8, () => CLAY);
    // a strip of shroud caught on the wall's top, hanging down its face
    const sx = L / 4, st = base + top(L / 4) - 0.05, sp: V3[] = [];
    for (let i = 0; i <= 10; i++) sp.push([sx + 0.03 * Math.sin(i), st - i * 0.13, wz + 0.4 + 0.02 * i]);
    tubeMesh(extra, sp, t => 0.06 * (1 - 0.4 * t), 4, () => SHROUD);
  }
  const S = blockSampler(bs, 0);
  shade([m, extra], [S], 0.7);
  // ash drifts banked against the foot of the wall and on the treads
  const spots: [V3, V3][] = [];
  for (let i = 0; i < 7; i++) spots.push([[(r() - 0.5) * L, base - 0.25, wz + 0.4 + r() * 0.3], [0.7 + r() * 0.7, 0.4, 0.5]]);
  for (let i = 0; i < 5; i++) spots.push([[(r() - 0.5) * L, 0.0, 2.7 + r() * 0.8], [0.8 + r() * 0.8, 0.22, 0.6]]);
  const dr = await drifts(spots, S, 1400, variant);
  const hi = merge([m, extra, dr]);
  // lo: the stone as is minus the smallest fallen stones (explicit boxes do not decimate well), the drifts thinner
  const lo = merge([plainBlocks(bs, 0.16, S, 0.7), await decimate(dr, 500)]);
  console.log(`  ghat${variant}: ${bs.length} blocks, ${tris(m)} stone + ${tris(dr)} drift; lo ${tris(lo)}`);
  return Object.assign(hi, { lo });
}

/** A heap of fallen ruin: tumbled cut blocks, a broken pillar drum or two, half buried in ash. About 3 m across. */
export async function rubble(): Promise<Mesh & { lo: Mesh }> {
  const r = rng(5501), m = emptyMesh(), bs: Blk[] = [];
  for (let i = 0; i < 30; i++) {
    const a = r() * 6.283, d = Math.pow(r(), 0.8) * 1.5, s = 0.12 + r() * 0.2, hgt = Math.max(0, 0.8 - d * 0.5) * r();
    bs.push(block(m, [Math.cos(a) * d, s * 0.7 + hgt, Math.sin(a) * d], [s * (1.2 + r()), s, s * (0.9 + r() * 0.5)], rot(r() * 6, (r() - 0.5) * 1.2, (r() - 0.5) * 1.2), 0.03, r() < 0.08 ? SAND : STONE, r, 0.5, 1));
  }
  // drums of a toppled pillar
  for (let k = 0; k < 3; k++) bs.push(block(m, [0.9 + k * 0.05, 0.22, -0.4 + k * 0.45], [0.22, 0.22, 0.21], rot(0.3 * k, 0, Math.PI / 2 + 0.1 * k), 0.06, SAND, r, 0.3, 1));
  const S = blockSampler(bs, 0, 1);
  shade([m], [S], 0.6);
  const spots: [V3, V3][] = [];
  for (let i = 0; i < 6; i++) { const a = r() * 6.283, d = r() * 1.3; spots.push([[Math.cos(a) * d, -0.05, Math.sin(a) * d], [0.9, 0.3, 0.7]]); }
  const dr = await drifts(spots, S, 700, 3);
  const hi = merge([m, dr]), lo = merge([plainBlocks(bs, 0.15, S, 0.6), await decimate(dr, 250)]);
  console.log(`  ashRubble: ${tris(hi)}; lo ${tris(lo)}`);
  return Object.assign(hi, { lo });
}

/** A dead tree, burnt at the foot: a twisted trunk on flared roots, a few heavy limbs that fork into bare, crooked branches and twigs.
 *  variant 0: tall, leaning, one limb snapped; 1: low and wide, split. Bleached grey wood, charred black to a metre. About 6-8 m. */
export async function deadTree(variant: 0 | 1): Promise<Mesh & { lo: Mesh }> {
  const r = rng(6100 + variant * 17), m = emptyMesh(), lo = emptyMesh();
  const wood = (y0: number) => (t: number) => (y0 + t * 0.5 < 1.0 ? CHAR : DEADWOOD);
  const segs: { p: V3[]; r0: number; r1: number; y0: number }[] = [];
  const grow = (from: V3, dir: V3, len: number, rad: number, depth: number) => {
    const pts: V3[] = [from]; let p = from, d = dir;
    const n = Math.max(3, Math.round(len / 0.35));
    for (let i = 1; i <= n; i++) {
      d = [d[0] + (r() - 0.5) * 0.35, d[1] + (r() - 0.5) * 0.2 + (depth > 1 ? -0.02 : 0.03), d[2] + (r() - 0.5) * 0.35];
      const l = Math.hypot(...d); d = [d[0] / l, d[1] / l, d[2] / l];
      p = [p[0] + d[0] * len / n, p[1] + d[1] * len / n, p[2] + d[2] * len / n]; pts.push(p);
    }
    const tip = rad * (depth >= 3 ? 0.15 : 0.45);
    segs.push({ p: pts, r0: rad, r1: tip, y0: from[1] });
    if (depth >= 3) return;
    const kids = depth === 0 ? 0 : 2 + Math.floor(r() * 2);
    for (let k = 0; k < kids; k++) {
      const at = pts[Math.min(pts.length - 1, Math.floor((0.45 + r() * 0.5) * pts.length))];
      const a = r() * 6.283, nd: V3 = [d[0] * 0.5 + Math.cos(a) * 0.8, 0.35 + r() * 0.6, d[2] * 0.5 + Math.sin(a) * 0.8];
      grow(at, nd, len * (0.45 + r() * 0.25), rad * 0.45, depth + 1);
    }
  };
  const lean: V3 = variant === 0 ? [0.18, 1, 0.05] : [0.05, 1, -0.08];
  const H = variant === 0 ? 4.2 : 2.4;
  grow([0, -0.2, 0], lean, H, variant === 0 ? 0.32 : 0.42, 0);
  const trunkTop = segs[0].p[segs[0].p.length - 1];
  const limbs = variant === 0 ? 4 : 5;
  for (let k = 0; k < limbs; k++) {
    const a = k / limbs * 6.283 + r() * 0.8, up = variant === 0 ? 0.9 : 0.45;
    const from = segs[0].p[Math.floor(segs[0].p.length * (0.55 + 0.4 * k / limbs))];
    grow(from, [Math.cos(a), up + r() * 0.4, Math.sin(a)], (variant === 0 ? 2.4 : 2.8) * (0.7 + r() * 0.5) * (k === 1 && variant === 0 ? 0.35 : 1), (variant === 0 ? 0.17 : 0.2) * (0.8 + r() * 0.3), 1);
  }
  void trunkTop;
  // roots: flared and gripping the ash
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * 6.283 + r() * 0.5, R0 = variant === 0 ? 0.2 : 0.24;
    const pts: V3[] = [[Math.cos(a) * 0.12, 0.6, Math.sin(a) * 0.12], [Math.cos(a) * 0.45, 0.15, Math.sin(a) * 0.45], [Math.cos(a) * 0.95, -0.02, Math.sin(a) * 0.95], [Math.cos(a + 0.2) * 1.45, -0.15, Math.sin(a + 0.2) * 1.45]];
    segs.push({ p: pts, r0: R0, r1: 0.04, y0: 0 });
  }
  for (const s of segs) {
    const big = s.r0 > 0.12, sides = s.r0 > 0.25 ? 11 : s.r0 > 0.1 ? 7 : 5;
    // a gnarled section: the radius ripples along the length
    const rad = (t: number) => (s.r0 + (s.r1 - s.r0) * t) * (1 + 0.12 * Math.sin(t * 17 + s.r0 * 40));
    tubeMesh(m, s.p, rad, sides, wood(s.y0), t => 0.55 + 0.45 * Math.min(1, (s.y0 + t) / 2));
    if (s.r0 > 0.06) tubeMesh(lo, s.p.filter((_, i) => i % 2 === 0 || i === s.p.length - 1), rad, big ? 6 : 4, wood(s.y0));
  }
  // a burnt hollow at the foot: a black ash collar
  const f = new Field(0.2); f.put(ell([0, 0.0, 0], [1.1, 0.28, 1.1]), { k: 0.2 });
  f.displace((x, y, z) => 0.06 * fbm(x * 2, y * 2, z * 2, 3), 0.07);
  const col = meshField(f, { voxel: 0.08, mat: ASH }); bakeAO(col.mesh, [col.sample], 0.5);
  const cm = await decimate(col.mesh, 500);
  const hi = merge([m, cm]), l = merge([lo, await decimate(cm, 150)]);
  console.log(`  ashTree${variant}: ${tris(hi)}; lo ${tris(l)}`);
  return Object.assign(hi, { lo: l });
}

/** A far ruined shrine for the horizon: a curved shikhara tower of stepped courses on a plinth, its amalaka cap tilted and half fallen, a broken
 *  porch roof in front. Seen at 60-200 m, so it is built for its silhouette (few, large blocks). About 13 m tall. */
export async function farShrine(): Promise<Mesh & { lo: Mesh }> {
  const r = rng(7301), m = emptyMesh(), bs: Blk[] = [];
  const put = (c: V3, h: V3, R = rot(), mt = STONE) => bs.push(block(m, c, h, R, 0.08, mt, r, 0.4, 1));
  put([0, 0.5, 0], [4.2, 0.5, 4.2]); put([0, 1.3, 0], [3.6, 0.3, 3.6], rot(), SAND);
  // the tower: 16 courses, curving in; the north-east corner collapsed from course 9
  for (let k = 0; k < 16; k++) {
    const t = k / 15, w = 2.9 * Math.pow(1 - t, 0.7) * (1 - 0.15 * t) + 0.5, y = 1.6 + k * 0.62 + 0.31;
    if (k > 9 && r() < 0.5) { put([-w * 0.3, y, -w * 0.2], [w * 0.65, 0.3, w * 0.75], rot(0.1 * (r() - 0.5))); continue; }
    put([0, y, 0], [w, 0.3, w], rot((r() - 0.5) * 0.04), k % 3 === 2 ? SAND : STONE);
    // the ribs (urushringa) on its faces
    if (k < 11) for (const [x, z] of [[w + 0.12, 0], [-w - 0.12, 0], [0, w + 0.12], [0, -w - 0.12]] as [number, number][]) put([x * 0.98, y, z * 0.98], [Math.abs(z) > 0 ? w * 0.35 : 0.2, 0.28, Math.abs(x) > 0 ? w * 0.35 : 0.2]);
  }
  // the amalaka, tilted, slipped off the top
  const R = rot(0.3, 0.5, 0.35);
  for (let k = 0; k < 6; k++) put([0.9, 11.4, 0.2], [1.1, 0.28, 0.4], rot(k / 6 * Math.PI, 0.5, 0.35));
  void R;
  // the porch: four pillars toward +z, one fallen, a roof slab broken in two
  for (const [x, z, h] of [[-2, 5.2, 3.2], [2, 5.2, 2.2], [-2, 7.8, 3.2]] as [number, number, number][]) put([x, 1 + h / 2, z], [0.32, h / 2, 0.32], rot(), SAND);
  put([3.2, 1.3, 7.8], [1.6, 0.3, 0.3], rot(0.4, 0, Math.PI / 2 - 0.1), SAND);
  put([-1.2, 4.3, 6.5], [1.4, 0.22, 1.8], rot(0.05, 0.05, -0.12));
  put([1.6, 2.6, 6.8], [1.1, 0.2, 1.5], rot(-0.2, 0.3, 0.6));
  put([0, 0.4, 6.5], [3.2, 0.4, 2.5]);
  const S = blockSampler(bs, 0, 3);
  shade([m], [S], 2.5, 2);
  const lo = plainBlocks(bs, 0.3, S, 2.5);
  console.log(`  ashFarShrine: ${tris(m)}; lo ${tris(lo)}`);
  return Object.assign(m, { lo });
}

/** Bones and a skull scattered in the ash, for the foot of the rim (small, many). */
export async function boneScatter(): Promise<Mesh & { lo: Mesh }> {
  const r = rng(812), m = emptyMesh();
  for (let i = 0; i < 9; i++) {
    const a = r() * 6.283, d = r() * 1.2, p: V3 = [Math.cos(a) * d, 0.03, Math.sin(a) * d], b = r() * 6.283, L = 0.2 + r() * 0.25;
    tubeMesh(m, [p, [p[0] + Math.cos(b) * L, 0.035, p[2] + Math.sin(b) * L]], t => 0.022 * (1 + 0.6 * Math.abs(t - 0.5) * 2), 5, () => BONE);
  }
  const f = new Field(0.01); f.put(ell([0.2, 0.08, 0.1], [0.09, 0.08, 0.11]), {}); f.put(ell([0.2, 0.06, 0.2], [0.06, 0.04, 0.05]), {});
  const sk = meshField(f, { voxel: 0.012, mat: BONE }); bakeAO(sk.mesh, [sk.sample], 0.1);
  const hi = merge([m, await decimate(sk.mesh, 160)]);
  void ROPE;
  return Object.assign(hi, { lo: await decimate(hi, Math.round(tris(hi) * 0.5)) });
}
