// The things to take in the Ashfields, built to read as what they are (the page adds a beacon so they read at 15 m):
// - Kauri: a small heap of cowrie shells spilled from a cloth, glossy, each with its toothed slit.
// - Pyre-iron: a rough-forged bar broken in three, glowing in the cracks between the pieces, on a bed of char.
// - Name-bead: one bone bead on a knotted red thread, the thread's loose ends and a little tassel, lying on a scrap of shroud.
// Origins on the floor at the middle. Each has its own lo.
import { Field, ell, rng, type V3 } from '../../sdf.ts';
import { bakeAO, decimate, merge, meshField, type Mesh } from '../../mesher.ts';
import { sheet } from '../../sheet.ts';
import { tubeMesh } from './foliage.ts';
import { block, blockSampler, emptyMesh, rot, shade, type Blk } from './stone.ts';

const SHELL = 10, SHROUD = 18, CHAR = 19, ASH = 21, ROPE = 11, RED = 6, EMBER = 44, IRON = 45, BONE = 20;
const tris = (m: Mesh) => m.idx.length / 3;

/** One cowrie: an egg dome, flat beneath, the slit with teeth along it (made as a voxel field per shell, so the slit is cut into it). */
function cowrie(f: Field, c: V3, yaw: number, s: number, up: boolean) {
  const ca = Math.cos(yaw), sa = Math.sin(yaw), L = 0.026 * s, W = 0.018 * s, H = 0.013 * s;
  const at = (x: number, y: number, z: number): V3 => [c[0] + x * ca + z * sa, c[1] + (up ? y : -y + H * 0.6), c[2] - x * sa + z * ca];
  f.put(ell(at(0, H * 0.45, 0), [W, H, L]), { k: 0.003 });
  // the slit on the flat side, its teeth: little ridges across it
  const sy = up ? 0 : H * 0.6;
  void sy;
  f.put(ell(at(0, -H * 0.35, 0), [W * 0.18, H * 0.5, L * 0.85]), { op: 'sub', k: 0.002 });
  for (let i = -3; i <= 3; i++) f.put(ell(at(0, -H * 0.2, i * L * 0.2), [W * 0.32, H * 0.18, L * 0.04]), { k: 0.001 });
}

export async function kauri(): Promise<Mesh & { lo: Mesh }> {
  const r = rng(99), f = new Field(0.003);
  // the heap: thirty shells, most on their backs (domes up), a few turned to show the slit, spilling out of the cloth to one side
  for (let i = 0; i < 30; i++) {
    const a = r() * 6.283, d = Math.pow(r(), 0.7) * 0.11 + (i > 22 ? 0.08 : 0), h = Math.max(0, 0.04 - d * 0.3) * (i < 12 ? 1 : 0.4);
    const x = Math.cos(a) * d + (i > 22 ? 0.09 : 0), z = Math.sin(a) * d;
    cowrie(f, [x, 0.012 + h + r() * 0.01, z], r() * 6.28, 0.9 + r() * 0.35, r() < 0.7);
  }
  const b = meshField(f, { voxel: 0.0022, mat: SHELL });
  // the cloth they spill from: a little square of shroud, its corners up
  const cloth = sheet((u, v) => { const x = (u - 0.5) * 0.34, z = (v - 0.5) * 0.3, c = Math.hypot(x, z); return [x - 0.04, 0.004 + Math.max(0, c - 0.12) * 0.25 + 0.006 * Math.sin(u * 13 + v * 7), z]; }, { nu: 10, nv: 10, mat: SHROUD, tatter: 0.3, weights: () => [[0, 1]], seed: 3, inner: SHROUD });
  bakeAO(b.mesh, [b.sample, (_x, y) => y], 0.04);
  bakeAO(cloth, [b.sample], 0.05);
  // the gloss: mask the shell tops (the shader's edge channel reads curvature; the domes are smooth and the slits dark)
  const sh = await decimate(b.mesh, 2600);
  const hi = merge([sh, cloth]), lo = merge([await decimate(b.mesh, 700), await decimate(cloth, 60)]);
  console.log(`  ashKauri: ${tris(hi)}; lo ${tris(lo)}`);
  return Object.assign(hi, { lo });
}

/** Pyre-iron: a forged bar broken in three, the breaks glowing, lying in char and ash. */
export async function pyreIron(): Promise<Mesh & { lo: Mesh }> {
  const r = rng(7), m = emptyMesh(), bs: Blk[] = [];
  // three pieces with gaps; each a block, hammered (jagged), slightly turned
  const pieces: [number, number, number][] = [[-0.11, 0.12, 0.08], [0.015, 0.0, 0.07], [0.13, -0.08, 0.075]];
  pieces.forEach(([x, yaw, len], i) => bs.push(block(m, [x, 0.035, i * 0.012], [len / 2, 0.026, 0.038], rot(yaw, (r() - 0.5) * 0.12, (r() - 0.5) * 0.15), 0.008, IRON, r, 0.9, 0)));
  // the glowing core in the breaks: a bar a little thinner than the iron, seen only through the gaps
  const em = emptyMesh();
  block(em, [0.0, 0.034, 0.01], [0.17, 0.02, 0.03], rot(0.0), 0.004, EMBER, r, 0.2, 1);
  // ember veins on the faces: thin glowing slivers set into the surface
  for (let i = 0; i < 6; i++) block(em, [(r() - 0.5) * 0.28, 0.061, (r() - 0.5) * 0.04], [0.012 + r() * 0.02, 0.0012, 0.0025], rot(r() * 3), 0.0005, EMBER, r, 0, 0.6 + r() * 0.4);
  const S = blockSampler(bs, 0, 0.2);
  shade([m, em], [S], 0.05, 0.03);
  for (let v = 0; v < em.pos.length / 3; v++) em.col[v * 4] = 1;
  // char and ash beneath: lumps of charcoal, a little drift
  const f = new Field(0.01);
  for (let i = 0; i < 16; i++) { const a = r() * 6.28, d = 0.1 + r() * 0.12; f.put(ell([Math.cos(a) * d * 1.4, 0.008, Math.sin(a) * d], [0.02 + r() * 0.02, 0.012 + r() * 0.01, 0.018 + r() * 0.015], [r(), r(), r()]), { k: 0.004 }); }
  const ch = meshField(f, { voxel: 0.005, mat: CHAR }); bakeAO(ch.mesh, [ch.sample, S], 0.05);
  const a = new Field(0.05); a.put(ell([0, -0.012, 0], [0.3, 0.035, 0.2]), { k: 0.05 });
  const as = meshField(a, { voxel: 0.012, mat: ASH }); bakeAO(as.mesh, [as.sample, S, ch.sample], 0.06);
  const chm = await decimate(ch.mesh, 700), asm = await decimate(as.mesh, 300);
  const hi = merge([m, em, chm, asm]), lo = merge([m, em, await decimate(ch.mesh, 150), await decimate(as.mesh, 80)]);
  console.log(`  ashIron: ${tris(hi)}; lo ${tris(lo)}`);
  return Object.assign(hi, { lo });
}

/** A Name-bead: a carved bone bead (a fat ring with grooves) on a knotted red thread, lying across a scrap of shroud. */
export async function nameBead(): Promise<Mesh & { lo: Mesh }> {
  const m = emptyMesh(), r = rng(31);
  // the bead: a lathe of rings, built as a tube round its own axis (lying on its side along x)
  const f = new Field(0.002);
  f.put(ell([0, 0.022, 0], [0.019, 0.022, 0.022]), { k: 0.002 });
  for (const x of [-0.012, 0, 0.012]) f.put(ell([x, 0.022, 0], [0.0025, 0.024, 0.024]), { op: 'sub', k: 0.002 });
  f.put(ell([0, 0.022, 0], [0.03, 0.006, 0.006]), { op: 'sub', k: 0.001 }); // the hole
  const bd = meshField(f, { voxel: 0.0012, mat: BONE }); bakeAO(bd.mesh, [bd.sample, (_x, y) => y], 0.02);
  // the thread: through the hole, a knot each side, then off in a loose loop and two ends with a tassel
  const pts: V3[] = [];
  for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * Math.PI * 1.7 + 0.4; pts.push([-0.03 - Math.sin(a) * 0.09 * t, 0.004 + (t < 0.05 ? 0.018 * (1 - t / 0.05) : 0), Math.cos(a) * 0.08 * t - 0.01]); }
  tubeMesh(m, [[0.05, 0.004, 0.0], [0.03, 0.012, 0.0], [0.0, 0.022, 0.0], [-0.03, 0.012, 0.0], ...pts.slice(1)], () => 0.0022, 5, () => RED);
  for (const x of [0.026, -0.026]) { const k = new Field(0.001); k.put(ell([x, 0.014, 0], [0.004, 0.005, 0.005])); const kb = meshField(k, { voxel: 0.0012, mat: RED }); m.idx.push(...kb.mesh.idx.map(i => i + m.pos.length / 3)); for (const key of ['pos', 'nrm', 'si', 'sw', 'col'] as const) m[key].push(...kb.mesh[key]); }
  // the tassel at the far end: a few short strands
  const end = pts[pts.length - 1];
  for (let i = 0; i < 7; i++) tubeMesh(m, [end, [end[0] - 0.02 - r() * 0.015, 0.002, end[2] + (r() - 0.5) * 0.02]], () => 0.0012, 3, () => RED);
  tubeMesh(m, [[0.05, 0.004, 0.0], [0.08, 0.003, 0.025], [0.1, 0.002, 0.02]], () => 0.0018, 4, () => RED);
  // the scrap of shroud it lies on
  const cloth = sheet((u, v) => [(u - 0.5) * 0.3, 0.002 + 0.004 * Math.sin(u * 9) * Math.sin(v * 7), (v - 0.5) * 0.2], { nu: 8, nv: 6, mat: SHROUD, tatter: 0.5, weights: () => [[0, 1]], seed: 9, inner: SHROUD });
  bakeAO(m, [bd.sample], 0.02);
  const bead = await decimate(bd.mesh, 900);
  void ROPE;
  const hi = merge([bead, m, cloth]), lo = merge([await decimate(bd.mesh, 200), m, cloth]);
  console.log(`  ashBead: ${tris(hi)}; lo ${tris(lo)}`);
  return Object.assign(hi, { lo });
}
