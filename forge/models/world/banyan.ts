// The Great Banyan (the Ashfields' landmark) and the banyan arches over the sunken road.
// Wood is sculpted in distance fields (trunks, limbs, pillar roots: they need to fuse and flute); thin roots, twigs and leaves are explicit geometry (foliage.ts),
// because the voxel mesher turns them to clay. Materials: 17 living bark, 49 dead ash-grey wood, 50 dusty leaves, 19 charred wood (glows in its cracks), 22 living fire (the ember root tips).
import { Field, ball, cone, curve, ell, mix, noise, ridged, rng, type V3, add, sub, norm } from '../../sdf.ts';
import { bakeAO, decimate, merge, meshField, type Mesh } from '../../mesher.ts';
import { Canopy, emptyMesh, padMesh, tubeMesh, tuftMesh } from './foliage.ts';

const BARK = 17, DEAD = 49, LEAVES = 50, CHAR = 19, FIRE = 22;

function chain(f: Field, pts: V3[], rad: (t: number) => number, k = 0.04): Field {
  const n = pts.length - 1;
  for (let i = 1; i <= n; i++) f.put(cone(pts[i - 1], pts[i], rad((i - 1) / n), rad(i / n)), { k });
  return f;
}
const at = (pts: V3[], t: number): V3 => pts[Math.min(pts.length - 1, Math.max(0, Math.round(t * (pts.length - 1))))];
const tris = (m: Mesh) => m.idx.length / 3;
/** Bark grain: vertical ridges and knots. */
const grain = (a: number, b: number) => (x: number, y: number, z: number) =>
  -a * ridged(Math.atan2(z, x) * 7 + noise(x * 0.4, y * 0.25, z * 0.4) * 2, y * 0.22, (x + z) * 0.2, 2) + a * 0.55 + b * noise(x * 3.1, y * 1.3, z * 3.1);

/** SDF parts: [field, voxel, mat, tris, bounds?] -> baked meshes with AO between them (not merged), and their low LOD. */
async function bakeWood(parts: [Field, number, number, number, [V3, V3]?][], reach: number): Promise<[Mesh[], Mesh[]]> {
  const b = parts.map(([f, voxel, mat, , bounds]) => meshField(f, { voxel, mat, bounds })), s = b.map(q => q.sample);
  const hi: Mesh[] = [], lo: Mesh[] = [];
  for (let i = 0; i < b.length; i++) { bakeAO(b[i].mesh, s, reach); const m = await decimate(b[i].mesh, parts[i][3]); hi.push(m); lo.push(await decimate(m, Math.round(parts[i][3] * 0.4))); }
  return [hi, lo];
}

interface Pad { c: V3; R: number; thick: number; seed: number }
interface Tuft { c: V3; r: number; up: V3; from: V3; seed: number }
interface Leaves { pads: Pad[]; tufts: Tuft[] }
/** Leaves: flat lens-shaped masses (pads) and loose tufts hanging off their rims. */
function register(l: Leaves, sky: Canopy) { for (const p of l.pads) sky.add(p.c, p.R * 0.85); for (const t of l.tufts) sky.add(t.c, t.r * 0.6); }
function leaves(l: Leaves, sky: Canopy, lo: boolean, from?: V3, lean = 0): Mesh {
  const m = emptyMesh();
  for (const p of l.pads) padMesh(m, p.c, p.R, lo ? 6 : 12, p.thick, rng(p.seed), LEAVES, 0.2 + 0.8 * sky.sky(p.c[0], p.c[1] + p.thick, p.c[2]), from ?? p.c, lean);
  for (const t of l.tufts) tuftMesh(m, t.c, t.r, t.up, t.from, rng(t.seed), lo ? 5 : 7, LEAVES, 0.2 + 0.8 * sky.sky(t.c[0], t.c[1] + 0.2, t.c[2]));
  return m;
}

interface Root { pts: V3[]; r0: number; r1: number; ember: boolean; mat: number }
/** A hanging root from a branch point: mostly plumb, swaying a little; `len` metres long, or to the ground when len >= the height. */
function hang(a: V3, length: number, r: () => number, r0: number, r1: number, ember: boolean, mat = BARK): Root {
  const ground = length >= a[1] - 0.05, L = ground ? a[1] + 0.15 : length;
  const n = Math.max(2, Math.min(5, Math.ceil(L / 2) + 1)), sx = (r() - 0.5) * 0.5, sz = (r() - 0.5) * 0.5, ph = r() * 6;
  const ctrl: V3[] = [];
  for (let j = 0; j <= n; j++) {
    const t = j / n, w = Math.sin(t * Math.PI) * (ground ? 0.3 : 1);
    ctrl.push([a[0] + sx * t + 0.12 * w * Math.sin(ph + t * 4), a[1] - L * t, a[2] + sz * t + 0.12 * w * Math.cos(ph + t * 3)]);
  }
  return { pts: curve(ctrl, ember ? 12 : n), r0, r1: ground ? r0 * 1.15 : r1, ember, mat }; // an ember root has rings enough to char and burn only near its tip
}
function roots(rs: Root[], sky: Canopy, sides: number): Mesh {
  const m = emptyMesh();
  for (const q of rs) {
    const top = q.pts[0][1];
    tubeMesh(m, q.pts, t => mix(q.r0, q.r1, t) * (q.ember && t > 0.8 ? 1.35 : 1), q.ember ? sides + 2 : sides,
      t => q.ember ? (t > 0.9 ? FIRE : t > 0.7 ? CHAR : q.mat) : q.mat,
      t => (0.55 + 0.45 * Math.min(1, t * 3)) * (0.25 + 0.75 * sky.sky(q.pts[0][0], mix(top, q.pts[q.pts.length - 1][1], t), q.pts[0][2])));
  }
  return m;
}

// ------------------------------------------------------------ the Great Banyan
/** The landmark: an ancient banyan, about 52 m across and 15 m high. A massive fluted bole of fused stems on flaring buttresses, a burnt hollow at its foot still glowing;
 * twelve long limbs running out nearly level, held up by pillar roots that have reached the ground (a hall of trunks); flat layered leaf masses with ragged edges and sky between;
 * curtains of thin aerial roots, short, long and taut to the ground, a few with ember tips; on the west side (-x) the limbs are dead, ash-grey, bare and snapped. Origin at the foot of the bole. */
export async function greatBanyan(): Promise<Mesh & { lo: Mesh }> {
  const r = rng(4242);
  const T = new Field(0.1), L = new Field(0.12), D = new Field(0.1), P = new Field(0.08), C = new Field(0.05);
  // the bole: a core and eleven stems twisting round it, grooves between them; nine buttresses flaring into the ash
  T.put(cone([0, -0.5, 0], [0, 8.4, 0], 1.45, 1.0), { k: 0.25 });
  for (let i = 0; i < 11; i++) {
    const a0 = i / 11 * Math.PI * 2 + (r() - 0.5) * 0.25, rs = 0.48 + r() * 0.3, tw = i % 3 ? 0.2 : 0.11, pts: V3[] = [];
    for (let k = 0; k <= 10; k++) {
      const y = -0.4 + k * 0.86, rho = 1.8 - 0.55 * (y / 8.6) + 0.15 * Math.sin(y * 0.8 + i), a = a0 + tw * y;
      pts.push([Math.cos(a) * rho, y, Math.sin(a) * rho]);
    }
    chain(T, curve(pts, 20), t => rs * (1 - 0.25 * t), 0.07);
  }
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + (r() - 0.5) * 0.4, R = 3.8 + r() * 2.2, s = 0.36 + r() * 0.16;
    const c = curve([[Math.cos(a) * R, -0.45, Math.sin(a) * R], [Math.cos(a) * R * 0.62, 0.55, Math.sin(a) * R * 0.62], [Math.cos(a) * 1.75, 2.6 + r() * 1.2, Math.sin(a) * 1.75]], 10);
    chain(T, c, t => s * (1.1 - 0.3 * t), 0.12);
    const b = a + 0.16; // a lesser twin beside it: the buttress reads as fluted, not as one rounded fin
    chain(T, curve([[Math.cos(b) * R * 0.8, -0.45, Math.sin(b) * R * 0.8], [Math.cos(b) * R * 0.5, 0.4, Math.sin(b) * R * 0.5], [Math.cos(b) * 1.8, 2.0, Math.sin(b) * 1.8]], 8), t => s * 0.7, 0.1);
  }
  for (let i = 0; i < 6; i++) { const a = r() * 6.28, y = 1.5 + r() * 5.5; T.put(ball([Math.cos(a) * 1.75, y, Math.sin(a) * 1.75], 0.45 + r() * 0.25), { k: 0.25 }); } // burls
  // the burnt hollow at the foot, facing +z: charred inside, the char glows in its cracks
  T.put(ell([0.3, 1.5, 2.0], [0.85, 1.55, 0.95]), { op: 'sub', k: 0.12 });
  C.put(ell([0.3, 1.4, 1.35], [0.95, 1.6, 0.55]), { k: 0.1 }).displace((x, y, z) => 0.07 * ridged(x * 3, y * 2, z * 3, 3) - 0.03, 0.1);
  T.displace(grain(0.09, 0.04), 0.12);

  // twelve limbs; on the west the limbs are dead
  interface Limb { pts: V3[]; dead: boolean; h: number }
  const limbs: Limb[] = [], sec: V3[][] = [], deadTw: V3[][] = [];
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2 + 0.13 + (r() - 0.5) * 0.25, dead = Math.cos(a - Math.PI) > 0.8;
    let p: V3 = [Math.cos(a) * 1.2, 6.6 + r() * 1.8, Math.sin(a) * 1.2], h = a;
    const Lt = dead ? 14 + r() * 5 : 19 + r() * 6, ctrl: V3[] = [p];
    for (let j = 1; j <= 5; j++) {
      h += (r() - 0.5) * 0.36;
      const dy = dead ? [1.4, 1.1, 1.0, 1.2, 1.5][j - 1] : [1.5, 0.9, 0.3, -0.2, -0.1][j - 1];
      p = add(p, [Math.cos(h) * Lt / 5, dy + (r() - 0.5) * 0.5, Math.sin(h) * Lt / 5]); ctrl.push(p);
    }
    const pts = curve(ctrl, 26);
    chain(dead ? D : L, pts, t => mix(0.95, dead ? 0.3 : 0.2, Math.pow(t, 0.8)), 0.14);
    limbs.push({ pts, dead, h });
    // forks
    for (const [t0, sg] of dead ? [[0.45, 1], [0.75, -1]] as const : [[0.32, 1], [0.52, -1], [0.72, 1], [0.86, -1]] as const) {
      const s = at(pts, t0), hh = h + sg * (0.55 + r() * 0.45), ln = dead ? 3 + r() * 2.5 : 5 + r() * 4.5;
      const sub2 = curve(dead
        ? [s, add(s, [Math.cos(hh) * ln * 0.4, ln * 0.45, Math.sin(hh) * ln * 0.4]), add(s, [Math.cos(hh) * ln * 0.7, ln * 0.85, Math.sin(hh) * ln * 0.7])]
        : [s, add(s, [Math.cos(hh) * ln * 0.5, 0.5, Math.sin(hh) * ln * 0.5]), add(s, [Math.cos(hh) * ln, 0.8 + r() * 0.8, Math.sin(hh) * ln])], 8);
      chain(dead ? D : L, sub2, t => mix(0.42 * (1.15 - t0), dead ? 0.1 : 0.11, t), 0.1);
      (dead ? deadTw : sec).push(sub2);
    }
    if (dead) deadTw.push(pts.slice(-6));
  }
  // the crown over the bole: four short leaders
  const leaders: V3[][] = [];
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2 + 0.6, s: V3 = [Math.cos(a) * 0.8, 7.8, Math.sin(a) * 0.8];
    const c = curve([s, [Math.cos(a) * 2.2, 10, Math.sin(a) * 2.2], [Math.cos(a) * 3.8, 11.6, Math.sin(a) * 3.8]], 8);
    chain(L, c, t => mix(0.6, 0.18, t), 0.15); leaders.push(c);
  }
  L.displace(grain(0.06, 0.03), 0.08); D.displace((x, y, z) => grain(0.07, 0.02)(x, y, z) - 0.04 * ridged(x * 2.5, y * 2.5, z * 2.5, 2), 0.1);

  // pillar roots: where a limb has sent a root to the ground and it has grown into a trunk
  for (const lb of limbs) {
    const ts = lb.dead ? [0.55] : [0.36 + r() * 0.12, ...(r() < 0.7 ? [0.68 + r() * 0.1] : []), ...(r() < 0.25 ? [0.9] : [])];
    for (const t of ts) {
      const q = at(lb.pts, t), th = (lb.dead ? 0.8 : 1.45 - 0.75 * t) * (0.6 + r() * 0.7), g: V3 = [q[0] + (r() - 0.5) * 1.8, -0.4, q[2] + (r() - 0.5) * 1.8];
      const top = lb.dead ? 2.5 + r() * 2 : q[1]; // the dead limb's pillar has snapped: a stump
      const field = lb.dead ? D : P, n = 2 + Math.floor(r() * 2), ph = r() * 6;
      for (let s = 0; s < n; s++) {
        const pts: V3[] = [];
        for (let k = 0; k <= 8; k++) {
          const u = k / 8, a = ph + s / n * 6.283 + u * 3.2, rho = 0.2 * th * (1.2 - 0.5 * u);
          pts.push([mix(g[0], q[0], u) + Math.cos(a) * rho, mix(g[1], top, u), mix(g[2], q[2], u) + Math.sin(a) * rho]);
        }
        chain(field, curve(pts, 14), u => th * (0.3 - 0.06 * u) * (s ? 0.85 : 1), 0.05);
      }
      for (let k = 0; k < 4; k++) { const b = k / 4 * 6.283 + ph; field.put(cone([g[0] + Math.cos(b) * th * 0.9, -0.3, g[2] + Math.sin(b) * th * 0.9], [g[0], 1.1 * th, g[2]], 0.17 * th, 0.12 * th), { k: 0.12 }); }
      if (!lb.dead) field.put(ball([q[0], q[1] - 0.15, q[2]], 0.38 * th + 0.12), { k: 0.25 });
    }
  }
  P.displace(grain(0.05, 0.02), 0.07);

  // leaves: clumps along the living limbs, their forks and the leaders
  // one broad canopy, not separate clumps: overlapping flat masses wherever a living branch runs, a low dome overall, torn by gaps; a sparser, smaller layer on top makes it lumpy
  const living: V3[] = [];
  for (const lb of limbs) if (!lb.dead) living.push(...lb.pts.filter((_, i) => i % 2 === 0 && i > 4));
  for (const s2 of sec) living.push(...s2.filter((_, i) => i % 2 === 0));
  for (const c of leaders) living.push(c[c.length - 1], c[c.length - 3]);
  const near = (x: number, z: number) => { let b = 1e9, y = 0; for (const p of living) { const d = Math.hypot(p[0] - x, p[2] - z); if (d < b) { b = d; y = p[1]; } } return [b, y]; };
  const leaf: Leaves = { pads: [], tufts: [] };
  const twigs: Root[] = [], G = 3.7;
  for (let gx = -30; gx <= 30; gx += G) for (let gz = -30; gz <= 30; gz += G) {
    const x = gx + (r() - 0.5) * G * 0.9, z = gz + (r() - 0.5) * G * 0.9, [d, by] = near(x, z), rad = Math.hypot(x, z);
    if (d > 3.2 || noise(x * 0.11 + 3, 0.5, z * 0.11) < -0.32) continue;
    const R = 2.6 + r() * 1.5, dome = 10.7 + 4.4 * Math.max(0, 1 - (rad / 26) ** 2) ** 1.3 + 1.1 * noise(x * 0.15, 2, z * 0.15);
    const c: V3 = [x, Math.max(dome, by + 0.8), z];
    leaf.pads.push({ c, R, thick: 0.9 + r() * 0.6, seed: Math.floor(r() * 1e9) });
    if (r() < 0.42) { const a = r() * 6.28; leaf.pads.push({ c: [x + Math.cos(a) * R * 0.3, c[1] + 1.0 + r() * 0.9, z + Math.sin(a) * R * 0.3], R: R * (0.5 + r() * 0.2), thick: 0.8 + r() * 0.4, seed: Math.floor(r() * 1e9) }); }
    if (r() < 0.45) { // a tuft hanging off the rim: the edge is ragged
      const a = r() * 6.28, q: V3 = [x + Math.cos(a) * R * 0.95, c[1] - 0.35 - r() * 0.5, z + Math.sin(a) * R * 0.95], dr = 0.7 + r() * 0.6;
      leaf.tufts.push({ c: q, r: 0.6 + r() * 0.5, up: norm([Math.cos(a) * dr, 1, Math.sin(a) * dr]), from: c, seed: Math.floor(r() * 1e9) });
    }
  }
  const sky = new Canopy(4);
  register(leaf, sky);
  // bare twigs on the dead limbs
  for (const tw of deadTw) {
    const e = tw[tw.length - 1], d = norm(sub(e, tw[tw.length - 3]));
    for (let k = 0; k < 3; k++) {
      const ln = 1.8 + r() * 2.6, dir = norm(add(d, [(r() - 0.5) * 1.4, 0.4 + r() * 0.6, (r() - 0.5) * 1.4]));
      const b = at(tw, 0.55 + k * 0.2);
      twigs.push({ pts: curve([b, add(b, add(dir.map(v => v * ln * 0.5) as V3, [0, 0.2, 0])), add(b, dir.map(v => v * ln) as V3)], 3), r0: 0.09, r1: 0.02, ember: false, mat: DEAD });
    }
  }

  // hanging roots: curtains from the living limbs and forks, then a few from the dead
  const hangs: Root[] = [];
  const along: [V3, boolean][] = [];
  for (const lb of limbs) for (let t = 0.2; t < 0.98; t += 0.055) { const p = at(lb.pts, t); if (Math.hypot(p[0], p[2]) > 4) along.push([p, lb.dead]); }
  for (const s2 of sec) for (let k = 2; k < s2.length; k += 2) along.push([s2[k], false]);
  let budget = 0, embers = 0;
  for (let i = 0; budget < 3650 && i < 600; i++) {
    const [p, dead] = along[Math.floor(r() * along.length)];
    if (dead && r() < 0.6) continue;
    const n = 1 + Math.floor(r() * 4); // a curtain: a few roots side by side
    for (let k = 0; k < n; k++) {
      const a: V3 = [p[0] + (r() - 0.5) * 1.1, p[1] - 0.25, p[2] + (r() - 0.5) * 1.1], u = r();
      const toGround = u < 0.13 && !dead, ember = !toGround && embers < 9 && u > 0.93;
      const length = toGround ? 99 : u < 0.45 ? 0.6 + r() * 2.2 : 2.5 + r() * Math.max(1, a[1] - 3.5);
      const rr = toGround ? 0.05 + r() * 0.035 : 0.04 + r() * 0.03;
      const q = hang(a, length, r, rr, ember ? rr * 1.3 : rr * 0.45, ember, dead ? DEAD : BARK);
      if (ember) embers++;
      hangs.push(q); budget += (q.pts.length - 1) * 8 + 4;
    }
  }

  const [hiW, loW] = await bakeWood([[T, 0.1, BARK, 4300], [L, 0.13, BARK, 2900], [D, 0.1, DEAD, 1300], [P, 0.1, BARK, 2400], [C, 0.06, CHAR, 250]], 1.2);
  for (const m of [...hiW, ...loW]) sky.shade(m, 0.3);
  const hi = merge([...hiW, leaves(leaf, sky, false, [0, 4, 0], 2), roots([...twigs, ...hangs], sky, 4)]);
  const lo = merge([...loW, leaves(leaf, sky, true, [0, 4, 0], 2), roots(twigs.concat(hangs.filter((_, i) => i % 2 === 0)), sky, 3)]);
  console.log(`  ashBanyan: wood ${hiW.map(tris).join('+')}, leaves ${leaf.pads.length} pads ${leaf.tufts.length} tufts, roots ${hangs.length} + twigs ${twigs.length}; lo ${tris(lo)}`);
  return Object.assign(hi, { lo });
}

// ------------------------------------------------------------ banyan arch
/** Two banyan trunks on the banks of the sunken road (the road runs along z, its floor at y = 0, the trunks at x = +-4.4), leaning in; their limbs cross and twist into a lumpy canopy
 * about 4 m deep along the road, so arches set 3.5 m apart read as one tunnel. Leaf tufts on top, curtains of roots below, two hanging to a walker's head.
 * variant 0: two trunks of a size, a high crossing. variant 1: one thick trunk leaning hard over the road, a thinner upright one, a lower crossing, a dead grey limb thrown up and out, a root that has reached the road. */
export async function banyanArch(variant: 0 | 1): Promise<Mesh & { lo: Mesh }> {
  const r = rng(515 + variant * 77), A = new Field(0.06), D = new Field(0.05);
  const v1 = variant === 1;
  // trunk s = -1 (left), +1 (right): base x, lean (top x), height of the fork, thickness
  const spec = v1 ? [[-4.6, -2.0, 5.0, 0.78], [4.3, 3.0, 4.6, 0.5]] : [[-4.4, -2.7, 5.3, 0.62], [4.5, 2.6, 5.5, 0.6]];
  const tops: V3[] = [], limbsOut: V3[][] = [];
  for (const [bx, tx, fy, th] of spec) {
    const s = Math.sign(bx);
    // up nearly plumb from the bank, then over: rounded shoulders, not an A-frame
    const axis = curve([[bx, -0.6, 0], [bx - s * 0.12, 1.7, 0.2 * s], [bx - s * 0.75, 3.5, -0.15], [mix(bx, tx, 0.8), fy - 0.3, 0], [tx, fy, 0.1]], 14);
    chain(A, axis, t => th * (1 - 0.35 * t), 0.15);
    for (let j = 0; j < 5; j++) { // strands twisting round the core: the fluting
      const ph = j / 5 * 6.283 + (v1 ? 0.5 : 0), pts = axis.map((p, k): V3 => { const t = k / (axis.length - 1), a = ph + 2.4 * t, rho = th * (1 - 0.35 * t) * 0.92; return [p[0] + Math.cos(a) * rho * 0.9, p[1], p[2] + Math.sin(a) * rho]; });
      chain(A, pts, t => th * 0.36 * (1 - 0.3 * t), 0.05);
    }
    // buttresses into the bank, away from the road and along it
    for (let i = 0; i < 4; i++) {
      const a = (s > 0 ? 0 : Math.PI) + (i - 1.5) * 0.8 + (r() - 0.5) * 0.3, R = 1.3 + r() * 0.9;
      chain(A, curve([[bx + Math.cos(a) * 0.3, 1.6, Math.sin(a) * 0.3], [bx + Math.cos(a) * R * 0.6, 0.35, Math.sin(a) * R * 0.6], [bx + Math.cos(a) * R, -0.5, Math.sin(a) * R]], 6), t => mix(th * 0.62, 0.16, t), 0.2);
    }
    tops.push([tx, fy, 0.1]);
  }
  // limbs from each top across the road at different depths and heights, twisting round each other and running on past the far side
  const crossY = v1 ? 5.2 : 6.0;
  for (const [si, top] of tops.entries()) {
    const s = si === 0 ? -1 : 1, n = v1 && si === 1 ? 3 : 4;
    for (let j = 0; j < n; j++) {
      const z = (j - (n - 1) / 2) * (v1 ? 1.25 : 1.15) + (r() - 0.5) * 0.4, far = -s * (1.4 + r() * 1.8), ph = r() * 6;
      const ctrl: V3[] = [top, [top[0] - s * 0.8, crossY - 0.4 + r() * 0.5, z * 0.5], [0, crossY + 0.4 + (r() - 0.5) * 0.9, z], [far, crossY - 0.1 + (r() - 0.5) * 0.8, z * 1.1 + (r() - 0.5) * 0.6], [far - s * 0.9, crossY - 0.5 - r() * 0.6, z * 1.15 + (r() - 0.5) * 0.8]];
      const pts = curve(ctrl, 22).map((p, k): V3 => [p[0], p[1] + 0.12 * Math.sin(k * 0.7 + ph), p[2] + 0.18 * Math.sin(k * 0.5 + ph)]);
      chain(A, pts, t => mix(0.38, 0.13, Math.pow(t, 0.8)) * (j === 0 ? 1.15 : 1), 0.08);
      limbsOut.push(pts);
      if (r() < 0.6) A.put(ball(at(pts, 0.4 + r() * 0.2), 0.3 + r() * 0.15), { k: 0.15 }); // a knot where it winds round its neighbour
    }
  }
  A.displace(grain(0.045, 0.02), 0.06);
  const deadTw: V3[][] = [];
  if (v1) { // a dead limb thrown up and out over the right bank, and a root that has reached the road beside the left trunk
    const s = tops[1], c = curve([s, [s[0] + 1.4, s[1] + 1.6, -0.4], [s[0] + 2.4, s[1] + 3.2, -0.7], [s[0] + 2.9, s[1] + 4.2, -0.6]], 10);
    chain(D, c, t => mix(0.32, 0.12, t), 0.1); deadTw.push(c);
    D.displace(grain(0.05, 0.02), 0.06);
    const q = at(limbsOut[1], 0.3), g: V3 = [q[0] + 0.3, -0.2, q[2] + 0.4];
    for (let k = 0; k < 2; k++) { const pts: V3[] = []; for (let i = 0; i <= 6; i++) { const u = i / 6, a = k * 3.1 + u * 3; pts.push([mix(g[0], q[0], u) + Math.cos(a) * 0.08, mix(g[1], q[1], u), mix(g[2], q[2], u) + Math.sin(a) * 0.08]); } chain(A, curve(pts, 10), u => 0.15 - 0.03 * u, 0.04); }
  } else { // a broken grey stub on the left trunk
    const s = tops[0], c = curve([[s[0] - 0.2, s[1] - 0.6, -0.3], [s[0] - 1.3, s[1] + 0.6, -0.9], [s[0] - 2.0, s[1] + 1.8, -1.1]], 8);
    chain(D, c, t => mix(0.26, 0.15, t), 0.1); deadTw.push(c);
    D.displace(grain(0.05, 0.02), 0.06);
  }

  // leaves on top: flat masses along the limbs over the crossing, more on one side, loose tufts hanging off them
  const leaf: Leaves = { pads: [], tufts: [] };
  const nC = v1 ? 16 : 20;
  for (let i = 0; i < nC; i++) {
    const l = limbsOut[i < limbsOut.length ? i : Math.floor(r() * limbsOut.length)], p = at(l, i < limbsOut.length ? 0.97 : 0.2 + r() * 0.75), R = 1.2 + r() * 0.9;
    if (v1 && p[0] > 1.5 && r() < 0.7) continue;
    leaf.pads.push({ c: [p[0], p[1] + 0.15 + r() * 0.45, p[2] + (r() - 0.5) * 0.6], R, thick: 0.45 + r() * 0.35, seed: Math.floor(r() * 1e9) });
    if (r() < 0.6) { const a = r() * 6.28; leaf.tufts.push({ c: [p[0] + Math.cos(a) * R * 0.9, p[1] - 0.05, p[2] + Math.sin(a) * R * 0.9], r: 0.45 + r() * 0.3, up: norm([Math.cos(a), 1, Math.sin(a)]), from: p, seed: Math.floor(r() * 1e9) }); }
  }
  const sky = new Canopy(2);
  register(leaf, sky);
  const twigs: Root[] = [];
  for (const tw of deadTw) for (let k = 0; k < 3; k++) {
    const b = at(tw, 0.5 + k * 0.25), dir = norm([(r() - 0.5) * 1.6, 0.6 + r(), (r() - 0.5) * 1.6]), ln = 0.7 + r() * 1.2;
    twigs.push({ pts: curve([b, add(b, dir.map(v => v * ln * 0.5) as V3), add(b, add(dir.map(v => v * ln) as V3, [0, -0.1, 0]))], 3), r0: 0.06, r1: 0.015, ember: false, mat: DEAD });
  }
  // hanging roots in curtains: a few places along the limbs each let down a run of roots, one long and the rest shorter; two reach a walker's head over the road
  const hangs: Root[] = [];
  const lowAt = (x: number, z: number) => { let b: V3 = [x, 9, z], d = 1e9; for (const l of limbsOut) for (const q of l) { const e = Math.hypot(q[0] - x, q[2] - z); if (e < d) { d = e; b = q; } } return b; };
  for (const [hx, hz] of [[v1 ? 0.4 : 0.7, -0.5], [v1 ? -1.1 : -0.9, 0.7]]) {
    const q = lowAt(hx, hz), s: V3 = [q[0], q[1] - 0.2, q[2]];
    hangs.push(hang(s, s[1] - (v1 ? 1.85 : 2.0), r, 0.05, 0.022, false));
    hangs.push(hang([s[0] + 0.25, s[1], s[2] - 0.2], 0.8 + r() * 1.2, r, 0.035, 0.015, false));
  }
  let budget = 0;
  for (let i = 0; budget < 1900 && i < 60; i++) {
    const l = limbsOut[Math.floor(r() * limbsOut.length)], p = at(l, 0.12 + r() * 0.8);
    if (Math.abs(p[0]) > 3.8) continue;
    const n = 2 + Math.floor(r() * 5), long = 1.5 + r() * (p[1] - 2.5), dx = (r() - 0.5) * 1.4, dz = (r() - 0.5) * 1.4;
    for (let k = 0; k < n; k++) {
      const u = n > 1 ? k / (n - 1) : 0, s: V3 = [p[0] + dx * u + (r() - 0.5) * 0.15, p[1] - 0.2, p[2] + dz * u + (r() - 0.5) * 0.15];
      const toGround = Math.abs(s[0]) > 2.4 && k === 0 && r() < 0.4, L = toGround ? 99 : Math.max(0.4, long * (k === 0 ? 1 : 0.25 + 0.6 * r()));
      if (!toGround && s[1] - L < 2.1 && Math.abs(s[0]) < 2) continue; // the road stays clear below a walker's head, save the two
      const rr = (toGround ? 0.06 : 0.028) + r() * 0.03, q = hang(s, L, r, rr, rr * 0.4, false);
      hangs.push(q); budget += (q.pts.length - 1) * 10 + 5;
    }
  }
  const bb: [V3, V3] = [[-8.2, -1.0, -3.0], [8.2, 10.5, 3.0]];
  const [hiW, loW] = await bakeWood([[A, 0.05, BARK, 4600, bb], [D, 0.04, DEAD, 500, bb]], 0.6);
  for (const m of [...hiW, ...loW]) sky.shade(m, 0.45);
  const hi = merge([...hiW, leaves(leaf, sky, false, [0, 3, 0], 1.2), roots([...twigs, ...hangs], sky, 5)]);
  const lo = merge([...loW, leaves(leaf, sky, true, [0, 3, 0], 1.2), roots([...twigs, ...hangs], sky, 3)]);
  console.log(`  ashArch${variant}: wood ${hiW.map(tris).join('+')}, ${leaf.pads.length} pads, ${hangs.length} roots; lo ${tris(lo)}`);
  return Object.assign(hi, { lo });
}
