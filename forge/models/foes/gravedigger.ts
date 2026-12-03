// The Gravedigger (region-1 elite), his spade and his lantern. Built on his own frame (src/foes/gravedigger/frame.ts: the human bones re-proportioned
// for a stooped man of about three metres, in metres). Skin, cloth and the heavy masses are distance fields (the voxel mesher); everything thin that the
// mesher would turn to clay (rope, threads, iron rings, keys, the lantern's wires, the spade's blade and haft) is explicit geometry with hard edges.
import { DIGGER, DIGGER_GRIP, SPADE, diggerHand } from '../../../src/foes/gravedigger/frame.ts';
import { boneIndex } from '../../../src/anim/skeletons.ts';
import { Field, add, any, ball, belly, clamp, cone, cross, curve, dot, ell, fbm, lerp3, mix, mul, noise, norm, ridged, sstep, sub, type Shape, type V3 } from '../../sdf.ts';
import { bakeAO, decimate, merge, meshField, type Baked, type Mesh } from '../../mesher.ts';

const B = boneIndex(DIGGER), at = (n: string) => DIGGER[B[n]].pos as V3;
const SIDES = [['L', 1], ['R', -1]] as const;
const mir = (p: V3, s: number): V3 => [p[0] * s, p[1], p[2]];
type W = [number, number][];
const bw = (n: string, w = 1): W => [[B[n], w]];
/** The head is sculpted at an ordinary man's size round (0, 2.5, 0.45) and carried onto his: HS larger, centred on his head bone. */
const HS = 1.12, HC: V3 = [0, 2.575, 0.49];
const HP = (p: V3): V3 => [p[0] * HS, HC[1] + (p[1] - 2.5) * HS, HC[2] + (p[2] - 0.45) * HS], unHP = (p: V3): V3 => [p[0] / HS, (p[1] - HC[1]) / HS + 2.5, (p[2] - HC[2]) / HS + 0.45];
const hEll = (c: V3, r: V3) => ell(HP(c), [r[0] * HS, r[1] * HS, r[2] * HS]), hCone = (a: V3, c: V3, ra: number, rb: number) => cone(HP(a), HP(c), ra * HS, rb * HS);

// materials (src/render/mats.ts)
const SKIN = 56, DHOTI = 57, WOOL = 58, EARTH = 59, SAFFRON = 60, BAMBOO = 61, PAGDI = 62, GAMCHA = 6, EYE = 8, ROPE = 11, RUST = 12, IRON = 4, STEEL = 14, FLAME = 44, COPPER = 38;

// ---------------------------------------------------------------- explicit geometry
const empty = (): Mesh => ({ pos: [], nrm: [], si: [], sw: [], col: [], idx: [] });
function vert(m: Mesh, p: V3, n: V3, w: W, ao: number, cv: number, mk: number, mat: number) {
  m.pos.push(p[0], p[1], p[2]); m.nrm.push(n[0], n[1], n[2]);
  const s = w.slice().sort((a, b) => b[1] - a[1]).slice(0, 4), t = s.reduce((a, b) => a + b[1], 0) || 1;
  for (let c = 0; c < 4; c++) { m.si.push(s[c]?.[0] ?? 0); m.sw.push(s[c] ? s[c][1] / t : 0); }
  m.col.push(ao, cv, mk, mat);
  return m.pos.length / 3 - 1;
}
interface PipeOpt { sides?: number; closed?: boolean; caps?: boolean; /** ply: a twisted rope profile with this many strands. */ ply?: number; twist?: number; /** flatten: the cross-section's height over its width (a strap or a flat thread). */ flat?: number; up?: V3; mat?: (t: number) => number; ao?: number }
/** A tube along a polyline with a parallel-transported frame; a rope's plies are cut into its profile, a strap's section is flattened. */
function pipe(m: Mesh, pts: V3[], rad: number | ((t: number) => number), mat: number, w: (t: number) => W, o: PipeOpt = {}) {
  const N = o.sides ?? 6, closed = o.closed ?? false, n = pts.length - 1, base = m.pos.length / 3, R = typeof rad === 'number' ? () => rad : rad;
  // a closed loop repeats its first point at the end
  const tan = (j: number) => closed ? norm(sub(pts[j === n ? 1 : j + 1], pts[j === 0 ? n - 1 : j - 1])) : norm(sub(pts[Math.min(j + 1, n)], pts[Math.max(j - 1, 0)]));
  let d = tan(0), a = o.up ? norm(sub(o.up, mul(d, dot(o.up, d)))) : norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  let len = 0;
  for (let j = 0; j <= n; j++) {
    if (j) len += Math.hypot(...sub(pts[j], pts[j - 1]));
    d = tan(j); a = norm(sub(a, mul(d, dot(a, d)))); const b = cross(d, a), t = j / n, r = R(t), mt = o.mat ? o.mat(t) : mat, ww = w(t);
    for (let s = 0; s < N; s++) {
      const an = s / N * Math.PI * 2;
      let rr = r, cv = 0.5;
      if (o.ply) { const ph = an * o.ply - len / r * (o.twist ?? 0.55); const f = Math.abs(Math.cos(ph / 2)); rr = r * (0.8 + 0.2 * f); cv = 0.38 + 0.3 * f; }
      const fl = o.flat ?? 1, cx = Math.cos(an), sy = Math.sin(an) * fl, nr = norm(add(mul(a, Math.cos(an) * fl), mul(b, Math.sin(an))));
      if (o.flat) cv = 0.5 + 0.25 * Math.abs(Math.cos(an)) ** 6;
      vert(m, add(pts[j], add(mul(a, cx * rr), mul(b, sy * rr))), nr, ww, o.ao ?? 1, cv, 0, mt);
    }
  }
  const rings = n + 1;
  for (let j = 0; j < (closed ? rings - 1 : n); j++) for (let s = 0; s < N; s++) {
    const p = base + j * N + s, q = base + j * N + (s + 1) % N;
    m.idx.push(p + N, p, q, q + N, p + N, q);
  }
  if (o.caps && !closed) for (const [j, sg] of [[0, -1], [n, 1]] as const) {
    const dd = mul(tan(j), sg), c = vert(m, pts[j], dd, w(j / n), o.ao ?? 1, 0.5, 0, o.mat ? o.mat(j / n) : mat), r0 = base + j * N, cb = m.pos.length / 3;
    for (let s = 0; s < N; s++) { const i = r0 + s; vert(m, [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], dd, w(j / n), o.ao ?? 1, 0.62, 0, o.mat ? o.mat(j / n) : mat); }
    for (let s = 0; s < N; s++) { const p = cb + s, q = cb + (s + 1) % N; if (sg > 0) m.idx.push(c, p, q); else m.idx.push(c, q, p); }
  }
}
/** A closed ring of n points round `c` in the plane with normal `nrm`, radii rx (along `ax`) and ry. */
function ring(c: V3, nrm: V3, ax: V3, rx: number, ry: number, n: number, wob = (_a: number) => 0): V3[] {
  const u = norm(sub(ax, mul(nrm, dot(ax, nrm)))), v = cross(norm(nrm), u), out: V3[] = [];
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, k = 1 + wob(a); out.push(add(c, add(mul(u, Math.cos(a) * rx * k), mul(v, Math.sin(a) * ry * k)))); }
  return out;
}
/** A solid of revolution about +Y: profile [radius, y] from bottom to top; cv marks the profile's corners so their edges catch the light. */
function lathe(m: Mesh, c: V3, prof: [number, number][], N: number, mat: number | ((i: number) => number), w: W, mk: (i: number) => number = () => 0) {
  const base = m.pos.length / 3, P = prof.length;
  for (let i = 0; i < P; i++) {
    const [r, y] = prof[i], [r0, y0] = prof[Math.max(0, i - 1)], [r1, y1] = prof[Math.min(P - 1, i + 1)];
    const ty = y1 - y0, tr = r1 - r0, L = Math.hypot(ty, tr) || 1, nr = ty / L, ny = -tr / L;
    const t0 = norm([r - r0, y - y0, 0]), t1 = norm([r1 - r, y1 - y, 0]), corner = i > 0 && i < P - 1 ? 1 - dot(t0, t1) : 0;
    for (let s = 0; s < N; s++) {
      const a = s / N * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      vert(m, [c[0] + ca * r, c[1] + y, c[2] + sa * r], [ca * nr, ny, sa * nr], w, 1, 0.5 + Math.min(0.4, corner * 1.5), mk(i), typeof mat === 'number' ? mat : mat(i));
    }
  }
  for (let i = 0; i < P - 1; i++) for (let s = 0; s < N; s++) {
    const p = base + i * N + s, q = base + i * N + (s + 1) % N;
    m.idx.push(p, p + N, q, q, p + N, q + N);
  }
}
/** A box with hard edges (each face its own vertices), axes ex, ey, ez, half sizes h. */
function hardBox(m: Mesh, c: V3, ex: V3, ey: V3, ez: V3, h: V3, mat: number, w: W) {
  const ax = [ex, ey, ez];
  for (let f = 0; f < 6; f++) {
    const k = f >> 1, sg = f & 1 ? -1 : 1, nrm = mul(ax[k], sg), u = ax[(k + 1) % 3], v = ax[(k + 2) % 3], hu = h[(k + 1) % 3], hv = h[(k + 2) % 3], base = m.pos.length / 3;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) vert(m, add(c, add(mul(nrm, h[k]), add(mul(u, a * hu), mul(v, b * hv)))), nrm, w, 1, 0.66, 0, mat);
    if (sg > 0) m.idx.push(base, base + 1, base + 2, base, base + 2, base + 3); else m.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
}

type Part = [Field, number, number, number, number?, number?]; // field, voxel, material, target triangles, soft, skin smoothing
async function bakeParts(parts: Part[], reach: number, extra: Baked['sample'][] = []): Promise<{ meshes: Mesh[]; samples: Baked['sample'][] }> {
  const baked = parts.map(([f, voxel, mat, , soft, sm]) => meshField(f, { voxel, mat, soft: soft ?? 0.03, smoothSkin: sm ?? 5 })), samples = [...baked.map(q => q.sample), ...extra], meshes: Mesh[] = [];
  for (let i = 0; i < baked.length; i++) { bakeAO(baked[i].mesh, samples, reach); meshes.push(await decimate(baked[i].mesh, parts[i][3])); }
  return { meshes, samples };
}
/** A shell of thickness th inside the surface d. */
const shell = (d: number, th: number) => Math.max(d, -(d + th));
/** Rounded-box distance from three signed slab distances. */
const rbox = (a: number, c: number, e: number, r: number) => Math.hypot(Math.max(a + r, 0), Math.max(c + r, 0), Math.max(e + r, 0)) + Math.min(Math.max(a, c, e) + r, 0) - r;

// ---------------------------------------------------------------- the man
/** The Gravedigger: huge, stooped and broad-backed, a gut and a hump of muscle; dark skin under grey dust; a dhoti tied high and stained with earth;
 *  a coarse black-grey kambal over the left shoulder; an ochre head cloth wound over a shaved, scarred skull, its end down the nape;
 *  a red gamcha over his mouth and nose, knotted behind; deep-set eyes under a heavy brow;
 *  an iron kada on each wrist, red and saffron threads on the right arm and a copper amulet on the left; a hemp rope girdle with a coil of rope
 *  and a ring of iron keys; bare feet in rough wraps, caked to the shin in earth. The lantern hangs from an iron hook on the left of the girdle
 *  (the lantern itself is `gdLantern`). */
export async function gravedigger(): Promise<[Mesh, Mesh, Mesh]> {
  const parts: Part[] = [], F = (k: number, voxel: number, mat: number, tris: number, soft?: number, sm?: number) => { const f = new Field(k); parts.push([f, voxel, mat, tris, soft, sm]); return f; };

  // ---- the torso: a barrel of a chest bent forward over a hard gut, the upper back humped with muscle, the shoulders very broad
  const tor = F(0.05, 0.0065, SKIN, 4000, 0.035, 6);
  //      Built lean: each muscle its own mass with a small blend, so the seams between them stay (no pillows)
  tor.put(ell([0, 1.5, -0.04], [0.26, 0.18, 0.21]), { bone: B.hips });
  tor.put(ell([0, 1.69, 0.06], [0.25, 0.22, 0.22]), { bone: B.spine1 });
  tor.put(belly([0, 1.6, -0.02], [0, 2.28, 0.15], 0.2, 0.245, 0.19, 0.55), { bone: B.spine2 });
  tor.put(ell([0, 1.635, 0.19], [0.2, 0.095, 0.11]), { bone: B.spine1, k: 0.05 });                               // the belly sagging over the roll
  for (const [S, s] of SIDES) {
    tor.put(ell(mir([0.15, 1.97, 0.02], s), [0.165, 0.25, 0.195]), { bone: B.spine2 });                         // ribcage
    tor.put(ell(mir([0.16, 2.15, 0.05], s), [0.175, 0.17, 0.2]), { bone: B.chest });
    tor.put(ell(mir([0.13, 2.13, 0.235], s), [0.145, 0.095, 0.075], [0, 0, -0.25 * s]), { bone: B.chest, k: 0.018 });      // pectoral, its lower edge hard
    tor.put(ell(mir([0.16, 2.16, -0.15], s), [0.12, 0.14, 0.065]), { bone: B.chest, k: 0.022 });               // shoulder blade
    tor.put(ell(mir([0.2, 1.93, -0.06], s), [0.07, 0.2, 0.09], [0, 0, 0.3 * s]), { bone: B.spine2, k: 0.025 }); // the lat, a ridge down the side of the back
    tor.put(cone(mir([0.3, 2.29, 0.12], s), mir([0.08, 2.38, 0.2], s), 0.06, 0.08), { bone: B['clav.' + S], k: 0.03 });
    tor.put(cone(mir([0.06, 2.44, 0.24], s), mir([0.29, 2.32, 0.1], s), 0.075, 0.04), { bone: B.chest, k: 0.035 }); // trapezius: the slope from the neck to the point of the shoulder
    const u = mir(at('upperArm.L'), s), e = mir(at('foreArm.L'), s);
    // the deltoid in three heads, each its own mass, over a lean upper arm with the biceps in front and the triceps behind
    tor.put(ell(add(u, [0.035 * s, -0.05, 0.055]), [0.062, 0.11, 0.058]), { bone: B['upperArm.' + S], k: 0.014 });
    tor.put(ell(add(u, [0.056 * s, -0.075, 0.0]), [0.058, 0.115, 0.068]), { bone: B['upperArm.' + S], k: 0.014 });
    tor.put(ell(add(u, [0.035 * s, -0.05, -0.058]), [0.058, 0.105, 0.058]), { bone: B['upperArm.' + S], k: 0.014 });
    tor.put(belly(u, add(e, mul(norm(sub(e, u)), 0.05)), 0.085, 0.095, 0.08, 0.4), { bone: B['upperArm.' + S], k: 0.03 });
    tor.put(belly(add(lerp3(u, e, 0.3), [0, 0, 0.045]), add(lerp3(u, e, 0.88), [0, 0, 0.04]), 0.04, 0.07, 0.038), { bone: B['upperArm.' + S], k: 0.014 });
    tor.put(belly(add(lerp3(u, e, 0.18), [0.012 * s, 0, -0.045]), add(lerp3(u, e, 0.78), [0, 0, -0.045]), 0.05, 0.072, 0.04), { bone: B['upperArm.' + S], k: 0.014 });
    tor.put(cone(mir([0.09, 2.53, 0.45], s), mir([0.03, 2.3, 0.33], s), 0.045, 0.04), { bone: B.neck, k: 0.035 });
  }
  tor.put(ell([0, 2.23, -0.05], [0.27, 0.19, 0.19]), { bone: B.chest });
  tor.put(ell([0, 2.33, 0.1], [0.22, 0.095, 0.17]), { bone: B.chest });
  tor.put(cone([0, 2.28, 0.22], [0, 2.44, 0.4], 0.17, 0.125), { bone: B.neck });
  tor.displace((x, y, z) => {
    const ax = Math.abs(x);
    const spine = -0.014 * sstep(0.035, 0, ax) * sstep(0.0, -0.1, z) * sstep(1.5, 1.7, y);                       // the groove of the spine down the hump
    const crease = -0.008 * (Math.exp(-(((y - 1.585) / 0.012) ** 2)) + 0.8 * Math.exp(-(((y - 1.69 + 0.04 * ax) / 0.01) ** 2))) * sstep(0.1, 0.3, z) * sstep(0.3, 0.1, ax); // folds of the gut
    const pec = -0.008 * Math.exp(-(((y - 2.03 + 0.25 * (ax - 0.13) ** 2 * 4) / 0.018) ** 2)) * sstep(0.2, 0.3, z) * sstep(0.3, 0.2, ax);
    // the ribs at the side under the stoop, a groove between each
    const rib = -0.0055 * (1 - Math.abs(Math.sin(Math.PI * (y + 0.35 * z - 0.4 * ax) / 0.058))) ** 4 * sstep(0.15, 0.23, ax) * sstep(0.34, 0.28, ax) * sstep(1.76, 1.84, y) * sstep(2.08, 1.98, y) * sstep(-0.12, -0.02, z) * sstep(0.26, 0.16, z);
    const mus = -0.004 * ridged(x * 7, y * 5, z * 7, 2) * sstep(1.7, 2.0, y) * sstep(2.42, 2.32, y);
    return spine + crease + pec + rib + mus + 0.0016 * fbm(x * 18, y * 18, z * 18, 2) - 0.0012 * sstep(0.55, 0.8, ridged(x * 12, y * 12, z * 12, 2));
  }, 0.016);

  // ---- the head: a heavy brow over deep sockets, broad cheekbones, a big jaw, close-cropped skull; small dark eyes far back in the shadow.
  //      Sculpted round a head of ordinary proportions and carried onto his by HP (larger, set forward of the hump).
  const head = F(0.02, 0.0036, SKIN, 1700, 0.02, 4); head.bone = B.head;
  const hd = new Field(0.02); hd.bone = B.head;
  hd.put(hEll([0, 2.535, 0.455], [0.11, 0.128, 0.132])).put(hEll([0, 2.55, 0.4], [0.106, 0.108, 0.108]));
  hd.put(hEll([0, 2.445, 0.52], [0.094, 0.072, 0.082]), { k: 0.035 }).put(hEll([0, 2.41, 0.572], [0.046, 0.034, 0.036]), { k: 0.025 });
  for (const [, s] of SIDES) hd.put(hEll(mir([0.07, 2.505, 0.562], s), [0.038, 0.024, 0.03]), { k: 0.02 });
  hd.put(hCone([0, 2.552, 0.6], [0, 2.5, 0.636], 0.012, 0.021), { k: 0.018 });
  head.prims.push(...hd.prims);
  // the brow: a heavy shelf over the eyes, knotted in the middle, the temples hollowed under it; broad cheekbones standing above the gamcha
  head.put(hCone([-0.076, 2.567, 0.574], [0.076, 2.567, 0.574], 0.02, 0.02), { k: 0.028 }).put(hEll([0, 2.576, 0.592], [0.04, 0.018, 0.018]), { k: 0.022 });
  for (const [, s] of SIDES) {
    head.put(hEll(mir([0.045, 2.574, 0.594], s), [0.03, 0.013, 0.015]), { k: 0.012 });                     // each brow a knot of its own
    head.put(hEll(mir([0.074, 2.52, 0.55], s), [0.03, 0.017, 0.024]), { k: 0.02 });                       // cheekbone
    head.put(hEll(mir([0.043, 2.537, 0.604], s), [0.031, 0.022, 0.032]), { op: 'sub', k: 0.01 });          // deep socket
    head.put(hEll(mir([0.1, 2.558, 0.53], s), [0.018, 0.03, 0.03]), { op: 'sub', k: 0.025 });              // temple
    // the ear: a thick plate set back on the skull, the bowl of the concha cut out of its outer face so the rim (the helix) stands round it;
    // a tragus over the hole, a heavy lobe
    const ec = mir([0.113, 2.522, 0.452], s);
    head.put(hEll(ec, [0.017, 0.042, 0.028]), { k: 0.008 });
    head.put(hEll(add(ec, [0.015 * s, 0.006, 0.002]), [0.008, 0.026, 0.016]), { op: 'sub', k: 0.003 });
    head.put(hEll(add(ec, [0.011 * s, -0.012, 0.004]), [0.008, 0.01, 0.009]), { op: 'sub', k: 0.004 });
    head.put(hEll(add(ec, [0.004 * s, -0.038, 0.006]), [0.01, 0.014, 0.011]), { k: 0.006 });
    head.put(hEll(add(ec, [0.006 * s, -0.012, 0.024]), [0.006, 0.008, 0.006]), { k: 0.004 });
  }
  head.put(cone(HP([0, 2.43, 0.4]), [0, 2.36, 0.3], 0.1, 0.12), { bone: B.neck, k: 0.04 });
  // old scars across the shaved skull where the head cloth leaves it bare: above the left ear, behind the right, one across the nape
  const SCARS: [V3, V3][] = [[[0.1, 2.592, 0.5], [0.124, 2.55, 0.415]], [[-0.118, 2.575, 0.42], [-0.098, 2.52, 0.36]], [[-0.05, 2.505, 0.335], [0.04, 2.49, 0.33]]];
  const segD = (p: V3, a: V3, b: V3) => { const ab = sub(b, a), t = clamp(dot(sub(p, a), ab) / dot(ab, ab)); return Math.hypot(...sub(p, add(a, mul(ab, t)))); };
  head.displace((x, y, z) => {
    const q = unHP([x, y, z]), ax = Math.abs(q[0]);
    const fore = sstep(0.56, 0.59, q[2]) * sstep(0.07, 0.03, ax);
    const furrow = -0.0024 * (Math.exp(-(((q[1] - 2.584 - 0.08 * ax * ax) / 0.0028) ** 2)) + 0.8 * Math.exp(-(((q[1] - 2.593 - 0.08 * ax * ax) / 0.0028) ** 2))) * fore;
    const glab = -0.002 * Math.exp(-(((ax - 0.009) / 0.0025) ** 2)) * sstep(2.555, 2.57, q[1]) * sstep(2.6, 2.585, q[1]) * sstep(0.58, 0.6, q[2]);
    let scar = 0; for (const [a, b] of SCARS) { const d = segD(q, a, b); scar += 0.0016 * Math.exp(-((d / 0.003) ** 2)) - 0.0012 * Math.exp(-((d / 0.0012) ** 2)); }
    const skull = sstep(2.5, 2.56, q[1] + 0.3 * Math.max(0, 0.45 - q[2])) * 0.0008 * noise(x * 35, y * 35, z * 35);
    return furrow + glab + scar + skull + 0.0005 * fbm(x * 40, y * 40, z * 40, 2);
  }, 0.004);

  // ---- the head cloth: a long strip of coarse cotton, dirt-stained, wound round and round the shaved skull, each turn a band lying over the last
  //      (thicker as it climbs), two turns crossing over the brow, the top closed by a cap of the same cloth; the end hangs down the nape (explicit, below)
  const pag = F(0.006, 0.004, PAGDI, 1400, 0.02, 3); pag.bone = B.head;
  {
    const BANDS: [number, number, number, number, number][] = [ // h (at the head's centre), tilt in x, tilt in z, half width, offset from the skull (m)
      [2.572, 0.0, -0.3, 0.019, 0.02], [2.6, 0.32, -0.2, 0.021, 0.032], [2.605, -0.32, -0.2, 0.021, 0.04],
      [2.632, 0.22, -0.06, 0.022, 0.05], [2.642, -0.24, 0.0, 0.022, 0.058], [2.668, 0.1, 0.12, 0.022, 0.064],
    ];
    const skull = (x: number, y: number, z: number) => hd.raw(x, y, z, hd.prims);
    for (const [h, sx, sz, w, off] of BANDS) {
      const nl = Math.hypot(1, sx, sz);
      pag.put(any((x, y, z) => {
        const q = unHP([x, y, z]), s = ((q[1] - h) + sx * q[0] + sz * (q[2] - 0.455)) / nl * HS, r = skull(x, y, z);
        return rbox(Math.abs(r - (off - 0.005)) - 0.019, Math.abs(s) - w * HS + 0.002 * noise(x * 30, y * 30, z * 30), -1, 0.005);
      }, HP([0, 2.6, 0.45]), 0.3), { k: 0.004 });
    }
    // the cap: the top of the skull under the highest turns
    pag.put(any((x, y, z) => {
      const q = unHP([x, y, z]), r = skull(x, y, z), off = 0.042 + 0.03 * sstep(2.62, 2.72, q[1]);
      return Math.max(r - off, -r - 0.03, (2.592 + 0.3 * (q[2] - 0.455) - q[1]) * HS);
    }, HP([0, 2.63, 0.45]), 0.3), { k: 0.004 });
    pag.displace((x, y, z) => -0.0028 * ridged(x * 22, y * 34, z * 22, 2) + 0.0012 * noise(x * 70, y * 70, z * 70), 0.004);
  }
  const eyes = F(0, 0.0016, EYE, 120, 0.01, 0); eyes.bone = B.head;
  for (const [, s] of SIDES) eyes.put(ball(HP(mir([0.043, 2.535, 0.586], s)), 0.0145 * HS));

  // ---- the gamcha over his mouth and nose: a red cotton cloth drawn tight over the bridge of the nose and the cheekbones, falling flat from the nose
  //      to a point below the chin, knotted behind the head
  const gam = F(0.01, 0.0034, GAMCHA, 700, 0.02, 3); gam.bone = B.head;
  {
    const form = new Field(0.03); form.prims.push(...hd.prims);
    form.put(hCone([0, 2.5, 0.63], [0, 2.375, 0.6], 0.02, 0.03), { k: 0.07 }).put(hEll([0, 2.5, 0.42], [0.118, 0.066, 0.1]), { k: 0.03 });
    for (const [, s] of SIDES) form.put(hCone(mir([0.072, 2.505, 0.565], s), mir([0.05, 2.4, 0.55], s), 0.03, 0.02), { k: 0.06 });
    gam.put(any((x, y, z) => {
      const q = unHP([x, y, z]), a = Math.atan2(q[0], q[2] - 0.45), aa = Math.abs(a), d = form.raw(x, y, z, form.prims) - 0.007;
      const top = 2.526 - 0.032 * sstep(0.5, 1.6, aa) + 0.0015 * noise(x * 40, 1, z * 40), bot = 2.35 + 0.09 * sstep(0.0, 1.1, aa) ** 0.7 + 0.005 * noise(x * 30, 2, z * 30);
      return Math.max(shell(d, 0.0075), q[1] - top, bot - q[1]);
    }, HP([0, 2.46, 0.45]), 0.28));
    gam.put(hEll([0.012, 2.497, 0.3], [0.03, 0.025, 0.022]), { k: 0.008 }).put(hEll([-0.022, 2.49, 0.298], [0.024, 0.02, 0.02]), { k: 0.008 });
    gam.displace((x, y, z) => {
      const q = unHP([x, y, z]), a = Math.atan2(q[0], q[2] - 0.45), w = (q[1] + 0.06 * Math.cos(a * 2)) * 60 + 0.8 * noise(x * 12, y * 12, z * 12);
      return -0.003 * (1 - Math.abs(Math.sin(w))) ** 3 * sstep(2.53, 2.43, q[1]) + 0.0007 * noise(x * 120, y * 120, z * 120);
    }, 0.004);
  }

  // ---- forearms and hands: forearms like a mason's, veined; huge hands closed on the haft
  const arm = F(0.018, 0.0045, SKIN, 2500, 0.022, 4);
  const hs = 1.85;
  for (const [S, s] of SIDES) {
    const e = mir(at('foreArm.L'), s), w = mir(at('hand.L'), s), { d, n, z } = diggerHand(S);
    const P = (al: number, nn: number, zz: number, o: V3 = w): V3 => add(o, add(mul(d, al * hs), add(mul(n, nn * hs), mul(z, zz * hs))));
    arm.bone = B['foreArm.' + S];
    arm.put(ball(add(e, [0, 0, -0.02]), 0.088)).put(belly(e, w, 0.088, 0.1, 0.064, 0.3), { k: 0.03 });
    arm.put(belly(add(e, mul(n, -0.05)), add(lerp3(e, w, 0.6), mul(n, -0.03)), 0.05, 0.075, 0.032, 0.25), { k: 0.014 });   // the flexors, inside
    arm.put(belly(add(e, add(mul(z, 0.05), mul(n, 0.03))), add(lerp3(e, w, 0.7), mul(z, 0.03)), 0.05, 0.072, 0.03, 0.22), { k: 0.014 });   // brachioradialis, a hard swell on the thumb side below the elbow
    arm.put(ball(add(e, add(mul(z, -0.08), [0, 0.02, 0])), 0.05), { k: 0.025 });
    arm.bone = B['hand.' + S];
    arm.put(ell(P(0.012, 0, 0), [0.027 * hs, 0.022 * hs, 0.03 * hs]), { k: 0.025 }).put(ell(P(0.05, -0.002, 0.004), [0.034 * hs, 0.021 * hs, 0.04 * hs]), { k: 0.025 });
    arm.put(cone(P(0.02, 0, 0.016), P(0.085, -0.004, 0.026), 0.019 * hs, 0.017 * hs)).put(cone(P(0.02, 0, -0.012), P(0.082, -0.004, -0.028), 0.019 * hs, 0.016 * hs)).put(cone(P(0.03, 0, 0), P(0.085, -0.004, 0), 0.02 * hs, 0.017 * hs));
    for (let i = 0; i < 4; i++) {
      const zz = 0.032 - i * 0.0215, r = [0.0102, 0.0106, 0.0102, 0.0088][i] * hs, L = [0.94, 1, 0.95, 0.82][i];
      const k0 = P(0.088 - (i === 3 ? 0.006 : 0), -0.006, zz), k1 = P(0.118 * L + 0.003, 0.008, zz * 1.04), k2 = P(0.108 * L, 0.045, zz * 1.04), k3 = P(0.078, 0.053, zz);
      // knuckles stand out of the back of the fist, the joints thick, the creases between the fingers cut deep
      arm.put(cone(k0, k1, r * 1.08, r), { k: 0.004 }).put(ball(add(k0, mul(d, -0.004)), r * 1.25), { k: 0.008 }).put(cone(k1, k2, r * 1.02, r * 0.95), { k: 0.003 }).put(ball(k1, r * 1.1), { k: 0.003 }).put(cone(k2, k3, r * 0.95, r * 0.85), { k: 0.003 }).put(ball(k2, r * 1.02), { k: 0.003 });
      // the nail: a flat plate on the last joint
      const nl = lerp3(k2, k3, 0.55), nd = norm(sub(k3, k2)), out = norm(sub(nl, P(0.085, 0.027, zz)));
      arm.put(any((x, y, zq) => { const q = sub([x, y, zq], add(nl, mul(out, r * 0.78))); return rbox(Math.abs(dot(q, out)) - 0.002, Math.abs(dot(q, nd)) - r * 0.55, Math.abs(dot(q, z)) - r * 0.6, 0.0015); }, nl, 0.04), { k: 0.002 });
    }
    const t0 = P(0.03, 0.014, 0.03), t1 = P(0.062, 0.032, 0.05), t2 = P(0.092, 0.052, 0.034);
    arm.put(cone(t0, t1, 0.018 * hs, 0.0135 * hs), { k: 0.014 }).put(cone(t1, t2, 0.013 * hs, 0.01 * hs), { k: 0.006 });
  }
  // the tendons: cords standing down the last third of the forearm into the wrist, round the arm's axis
  const fax = SIDES.map(([S, s]) => { const e = mir(at('foreArm.L'), s), w = mir(at('hand.L'), s), h = diggerHand(S); return { e, w, d: norm(sub(w, e)), L: Math.hypot(...sub(w, e)), n: h.n, z: h.z }; });
  arm.displace((x, y, z) => {
    const v = ridged(x * 9 + y * 2, y * 4, z * 9, 2);                                                          // raised veins down the forearm
    const f = fax[x > 0 ? 0 : 1], p = sub([x, y, z], f.e), t = dot(p, f.d) / f.L, rad = sub(p, mul(f.d, dot(p, f.d))), a = Math.atan2(dot(rad, f.z), dot(rad, f.n));
    const tendon = 0.0055 * (1 - Math.abs(Math.sin(a * 3.5 + 0.4))) ** 5 * sstep(0.45, 0.75, t) * sstep(1.02, 0.92, t);
    return tendon + 0.006 * sstep(0.78, 0.94, v) * sstep(1.75, 1.6, y) * sstep(1.25, 1.4, y) + 0.0012 * fbm(x * 22, y * 22, z * 22, 2) - 0.0012 * sstep(0.6, 0.8, ridged(x * 16, y * 16, z * 16, 2));
  }, 0.006);

  // ---- legs: big knees, hard calves, flat broad feet with splayed toes
  const leg = F(0.04, 0.0058, SKIN, 1500, 0.03, 5);
  for (const [S, s] of SIDES) {
    const h = mir(at('thigh.L'), s), k = mir(at('shin.L'), s), f = mir(at('foot.L'), s), t = mir(at('toe.L'), s);
    leg.bone = B['thigh.' + S];
    leg.put(cone(add(h, [0, -0.02, 0]), k, 0.19, 0.13)).put(belly(add(h, [0.02 * s, -0.1, 0.06]), add(k, [0, 0.12, 0.04]), 0.08, 0.13, 0.07, 0.4), { k: 0.05 });
    leg.bone = B['shin.' + S];
    leg.put(ell(add(k, [0, 0, 0.02]), [0.115, 0.12, 0.115])).put(ell(add(k, [0, -0.02, 0.1]), [0.06, 0.06, 0.04]), { k: 0.03 });
    leg.put(belly(k, add(f, [0, 0.02, 0]), 0.1, 0.11, 0.06, 0.3), { k: 0.04 }).put(belly(add(k, [0.01 * s, -0.06, -0.05]), add(f, [0, 0.2, -0.04]), 0.06, 0.1, 0.035, 0.3), { k: 0.04 });
    leg.put(ball(add(f, [0.04 * s, 0.0, 0.0]), 0.04), { k: 0.03 }).put(ball(add(f, [-0.035 * s, 0.01, 0.0]), 0.037), { k: 0.03 });
    leg.bone = B['foot.' + S];
    leg.put(ell(add(f, [0, -0.07, -0.05]), [0.06, 0.06, 0.075]), { k: 0.04 }).put(ell(add(f, [0.008 * s, -0.08, 0.12]), [0.085, 0.045, 0.15]), { k: 0.05 });
    leg.bone = B['toe.' + S];
    for (let i = 0; i < 5; i++) {
      const xx = t[0] + s * (0.05 - i * 0.026) * (i ? 1 : 1.05), zz = t[2] + 0.06 - i * 0.012 - (i ? 0 : -0.01), r = [0.024, 0.017, 0.016, 0.015, 0.014][i];
      leg.put(cone([xx - s * 0.006, 0.04, zz - 0.06], [xx + s * (0.006 - 0.004 * i), 0.022, zz], r * 1.1, r), { k: 0.012 });
    }
  }
  leg.displace((x, y, z) => 0.002 * fbm(x * 18, y * 18, z * 18, 2) - 0.0015 * sstep(0.6, 0.8, ridged(x * 14, y * 14, z * 14, 2)), 0.004);

  // ---- earth caked on the feet and up the shins, cracked into plates; rough wraps round the arch and ankle
  const dirt = F(0.01, 0.0058, EARTH, 600, 0.03, 4);
  const wrap = F(0.008, 0.005, DHOTI, 450, 0.025, 4);
  for (const [S, s] of SIDES) {
    const k = mir(at('shin.L'), s), f = mir(at('foot.L'), s);
    const form = new Field(0.04); form.prims.push(...leg.prims.filter(p => p.bone === B['shin.' + S] || p.bone === B['foot.' + S] || p.bone === B['toe.' + S]));
    const crust = (x: number, y: number, z: number) => {
      const top = 0.2 + 0.1 * noise(x * 9, 3, z * 9) + 0.05 * noise(x * 30, 5, z * 30) + 0.06 * Math.max(0, -(z - f[2]) * 2);
      const crack = Math.abs(noise(x * 26, y * 26, z * 26)) < 0.07 ? 0.006 : 0;
      return Math.max(form.raw(x, y, z, form.prims) - 0.005 - 0.004 * fbm(x * 30, y * 30, z * 30, 2) + crack, y - top, (-0.12 - noise(x * 7, y * 6, z * 7) - 0.4 * sstep(0.12, 0.0, y)) * 0.08);
    };
    // the crust on the foot moves with the foot, the crust up the shin with the shin
    dirt.put(any((x, y, z) => Math.max(crust(x, y, z), y - 0.17), add(f, [0, 0.05, 0.05]), 0.35), { bone: B['foot.' + S] });
    dirt.put(any((x, y, z) => Math.max(crust(x, y, z), 0.17 - y), add(f, [0, 0.2, 0]), 0.3), { bone: B['shin.' + S] });
    // wraps: rough cloth bands round the arch and the instep (loops standing across the foot) and round the ankle (lying flat)
    // each band only near its own centre, so a slab standing across the foot does not run up the shin
    for (const [cy, cz, nrm, wd, reach] of [[0.06, 0.1, [0.0, 0.5, 1], 0.022, 0.11], [0.05, 0.17, [0.15 * s, 0.6, 1], 0.017, 0.1], [0.17, -0.02, [0, 1, -0.15], 0.017, 0.14]] as const) {
      const c: V3 = [f[0], cy, f[2] + cz], nn = norm(nrm as unknown as V3);
      wrap.put(any((x, y, z) => {
        const r = form.raw(x, y, z, form.prims);
        return Math.max(rbox(Math.abs(r - 0.012) - 0.006, Math.abs((x - c[0]) * nn[0] + (y - c[1]) * nn[1] + (z - c[2]) * nn[2]) - wd, -1, 0.003), Math.hypot(x - c[0], y - c[1], z - c[2]) - reach);
      }, c, 0.2), { bone: B['foot.' + S] });
    }
    void k;
  }
  wrap.displace((x, y, z) => -0.003 * ridged(x * 40, y * 60, z * 40, 2) + 0.0015 * noise(x * 90, y * 90, z * 90), 0.004);
  dirt.displace((x, y, z) => 0.005 * ridged(x * 18, y * 18, z * 18, 2) + 0.004 * fbm(x * 40, y * 40, z * 40, 2), 0.009);

  // ---- the dhoti: unbleached cotton gone brown, tied high on the thigh, baggy, the hem uneven; a thick roll at the waist under the gut;
  //      the pleats falling in front from the tuck to between the knees; the tail gathered and tucked at the back
  const dho = F(0.03, 0.0065, DHOTI, 2000, 0.035, 6);
  {
    const form = new Field(0.09);
    form.put(ell([0, 1.47, -0.03], [0.32, 0.2, 0.275]), { bone: B.hips }).put(ell([0, 1.56, 0.02], [0.31, 0.08, 0.28]), { bone: B.hips });
    for (const [S, s] of SIDES) form.put(cone(mir([0.18, 1.42, -0.02], s), mir([0.215, 0.98, 0.05], s), 0.225, 0.185), { bone: B['thigh.' + S] });
    const hem = (x: number, z: number) => 1.0 + 0.16 * sstep(0.12, 0.36, Math.abs(x)) * sstep(-0.2, 0.15, z) + 0.035 * noise(x * 7, 4, z * 7) + 0.012 * noise(x * 25, 6, z * 25) - 0.05 * sstep(0.1, -0.2, z) + 0.15 * sstep(0.2, 0.05, Math.abs(x)) * sstep(0.0, -0.16, z);   // behind, the kachha draws the hem up toward the crotch
    // the shell, cut into a waist part (hips) and a leg part for each thigh, so each moves with its own bone
    for (const [name, bone, sel] of [['hips', B.hips, 0], ['thigh.L', B['thigh.L'], 1], ['thigh.R', B['thigh.R'], -1]] as const) {
      void name;
      dho.put(any((x, y, z) => {
        const d = shell(form.raw(x, y, z, form.prims) + 0.01 * noise(x * 6, y * 6, z * 6), 0.024);
        const cut = sel === 0 ? 1.3 - y : Math.max(y - 1.32, -x * sel - 0.02);
        return Math.max(d, hem(x, z) - y, y - 1.6, cut);
      }, [0, 1.3, 0], 0.6), { bone, k: 0.02 });
    }
    // the waist roll, twisted, with the tuck knotted at the front
    dho.put(any((x, y, z) => {
      const k = Math.hypot(x / 0.305, (z - 0.03) / 0.275), rad = (k - 1) * 0.29, a = Math.atan2(x, z - 0.03), yy = y - 1.575 - 0.015 * Math.cos(a) - 0.012 * Math.sin(a * 2);
      return Math.hypot(rad, yy) - 0.036 - 0.006 * Math.sin(a * 9 + yy * 60);
    }, [0, 1.575, 0.03], 0.4), { bone: B.hips, k: 0.02 });
    dho.put(ell([0.04, 1.555, 0.3], [0.07, 0.05, 0.05]), { bone: B.hips, k: 0.03 }).put(ell([-0.03, 1.53, 0.31], [0.05, 0.045, 0.04]), { bone: B.hips, k: 0.03 });
    // the pleats: a fall of folded cloth from the tuck down between the thighs, fanning wider at the bottom
    // an accordion of soft folds: each pleat a ridge with a deep crease behind it, gathered tight at the tuck and opening toward the hem, the hem ragged and sagging in the middle
    dho.put(any((x, y, z) => {
      const v = clamp((1.55 - y) / 0.6), hw = 0.06 + 0.075 * v, zc = 0.29 - 0.13 * v ** 0.8 + 0.01 * noise(x * 8, y * 4, 1);
      const pl = x / (hw * 2) * (5 + 2 * v) + 0.5 + 0.25 * noise(y * 5, x * 3, 2), f = pl - Math.floor(pl), tri = Math.abs(f - 0.5) * 2;
      const zz = z - zc - (0.012 + 0.014 * v) * (tri * tri) + 0.004;
      const hemY = 0.95 + 0.04 * (Math.abs(x) / Math.max(hw, 0.01)) + 0.025 * noise(x * 25, 3, 1) + 0.015 * tri;
      return rbox(Math.abs(x) - hw, Math.abs(zz) - 0.011, Math.max(y - 1.56, hemY - y), 0.003);
    }, [0, 1.25, 0.22], 0.45), { bone: B.hips, k: 0.012 });
    // the tail at the back, gathered and tucked into the roll, a bunch of folds hanging out of it
    // (the kachha: the cloth drawn up between the legs and tucked at the small of the back, so it wraps each buttock and pulls into folds fanning from the tuck)
    dho.put(ell([0, 1.54, -0.29], [0.085, 0.06, 0.055]), { bone: B.hips, k: 0.03 }).put(ell([0.015, 1.5, -0.305], [0.055, 0.05, 0.045]), { bone: B.hips, k: 0.02 });
    // the tucked end hanging out of the roll over the buttocks: a short flap of the cloth, folded, its edge ragged
    dho.put(any((x, y, z) => {
      const v = clamp((1.56 - y) / 0.26), cz = -0.31 - 0.03 * v - 0.012 * Math.sin(x * 50 + 1) * v, hw = 0.05 + 0.04 * v;
      return rbox(Math.abs(z - cz) - 0.008, Math.abs(x - 0.02 - 0.03 * v) - hw, Math.max(y - 1.57, 1.3 + 0.025 * noise(x * 30, 7, 1) - y), 0.003);
    }, [0.03, 1.44, -0.32], 0.22), { bone: B.hips, k: 0.008 });
    const TUCK: V3 = [0, 1.53, -0.3];
    dho.displace((x, y, z) => {
      const a = Math.atan2(x, z), u = a * 5 + noise(x * 5, y * 5, z * 5) * 1.2 + (1.55 - y) * 4 * Math.sign(x), fold = (1 - Math.abs(Math.sin(u))) ** 2;
      const drape = (1 - Math.abs(Math.sin((y + Math.abs(x) * 0.9) * 22 + noise(x * 8, y * 8, z * 8) * 1.5))) ** 3;
      // behind: folds fanning down and out from the tuck over each buttock, the cloth gathered into the cleft between the legs
      const back = sstep(-0.02, -0.14, z), fan = Math.atan2(x - TUCK[0], TUCK[1] - y), dt = Math.hypot(x - TUCK[0], y - TUCK[1]);
      const pull = (1 - Math.abs(Math.sin(fan * 6 + noise(x * 7, y * 7, z * 7) * 0.8))) ** 3 * sstep(0.04, 0.12, dt) * sstep(0.5, 0.25, dt);
      const cleft = Math.exp(-((x / 0.03) ** 2)) * sstep(1.48, 1.3, y) * sstep(1.0, 1.15, y);
      return -0.012 * fold * sstep(1.55, 1.2, y) * (1 - back * 0.6) - 0.006 * drape * sstep(1.5, 1.1, y) - back * (0.014 * pull + 0.028 * cleft) + 0.002 * fbm(x * 40, y * 40, z * 40, 2) + 0.003;
    }, 0.03);
  }

  // ---- the kambal: a coarse black-grey wool blanket over the left shoulder, crossing the chest and the back to under the right arm; its end hangs down the back
  const kam = F(0.02, 0.0068, WOOL, 1200, 0.035, 6);
  {
    const form = new Field(0.06); form.prims.push(...tor.prims.filter(p => p.bone === B.chest || p.bone === B.spine2 || p.bone === B['clav.L'] || p.bone === B['upperArm.L'] || p.bone === B['clav.R']));
    const nb = norm([0.74, -0.67, 0]), c0: V3 = [0.02, 2.0, 0];
    const band = (x: number, y: number, z: number) => {
      const s = (x - c0[0]) * nb[0] + (y - c0[1]) * nb[1], half = 0.25 + 0.02 * noise(x * 6, y * 6, z * 6) + 0.012 * noise(x * 20, y * 20, z * 20);
      return Math.abs(s - 0.06) - half;
    };
    const body = (x: number, y: number, z: number) => shell(form.raw(x, y, z, form.prims) - 0.045 - 0.008 * noise(x * 5, y * 5, z * 5), 0.03);
    // cut into three pieces so each moves with its own bone: the shoulder cap (upper arm), the chest, and the lower part round the ribs
    const sel: [number, (x: number, y: number) => number][] = [[B['upperArm.L'], x => 0.3 - x], [B.chest, (x, y) => Math.max(x - 0.3, 1.95 - y)], [B.spine2, (x, y) => Math.max(x - 0.3, y - 1.95)]];
    for (const [bone, cut] of sel) kam.put(any((x, y, z) => Math.max(body(x, y, z), band(x, y, z), cut(x, y), 1.52 - y), [0, 2.0, 0], 0.75), { bone, k: 0.015 });
    // the end over the left shoulder, falling down the back
    kam.put(any((x, y, z) => {
      const v = clamp((2.28 - y) / 0.85), cz = -0.24 - 0.16 * v + 0.05 * Math.sin(v * 3), cx = 0.18 - 0.1 * v, hw = 0.15 + 0.05 * v;
      const pl = (x - cx) / hw * 2.5, ripple = 0.025 * Math.sin(pl * Math.PI) * v;
      return rbox(Math.abs(z - cz - ripple) - 0.022, Math.abs(x - cx) - hw, Math.max(y - 2.3, 1.42 + 0.04 * noise(x * 15, 2, z * 15) - y), 0.006);
    }, [0.12, 1.85, -0.35], 0.6), { bone: B.shawl1, k: 0.04 });
    kam.displace((x, y, z) => {
      const s = x * nb[0] + y * nb[1], fold = (1 - Math.abs(Math.sin(s * 26 + noise(x * 4, y * 4, z * 4) * 1.4))) ** 2;
      const back = z < -0.25 && x > 0 ? (1 - Math.abs(Math.sin((x - 0.15) * 30 + noise(x * 6, y * 3, z * 6)))) ** 2 : 0;
      return -0.01 * fold - 0.012 * back + 0.0035 * fbm(x * 20, y * 20, z * 20, 3);
    }, 0.014);
  }

  const { meshes, samples } = await bakeParts(parts, 0.24);
  // the shawl's hanging end follows its chain: re-weight its lower part to shawl2
  const out: Mesh[] = [...meshes];

  // ---------------- explicit pieces: everything thin
  const ex = empty();
  // the girdle: a twisted hemp rope twice round the waist over the roll, knotted at the right hip
  for (const [dy, r0] of [[0.0, 0.0], [0.045, 0.012]] as const) {
    const pts = ring([0, 1.6 + dy, 0.03], [0, 1, 0], [1, 0, 0], 0.33 + r0, 0.3 + r0, 32, a => 0.015 * Math.sin(a * 3 + dy * 40));
    for (const p of pts) p[1] += 0.02 * Math.cos(Math.atan2(p[0], p[2] - 0.03));
    pipe(ex, pts, 0.017, ROPE, () => bw('hips'), { sides: 6, closed: true, ply: 3, twist: 0.6 });
  }
  // the gamcha's two ends, hanging from its knot down the nape
  for (const [x0, x1, len, wd] of [[0.012, 0.055, 1, 0.026], [-0.022, -0.05, 0.75, 0.022]] as const) {
    const pts = curve(([[x0, 2.495, 0.29], [mix(x0, x1, 0.4), 2.44, 0.27], [mix(x0, x1, 0.8), 2.38 - 0.03 * len, 0.24 - 0.02 * len], [x1, 2.32 - 0.06 * len, 0.2 - 0.05 * len]] as V3[]).map(HP), 12);
    pipe(ex, pts, t => wd * (1 - 0.25 * t), GAMCHA, t => [[B.head, 1 - sstep(0.2, 0.7, t)], [B.neck, sstep(0.2, 0.7, t)]], { sides: 6, flat: 0.25, up: [1, 0, 0], caps: true });
  }
  // the head cloth's end: tucked under the last turn behind, it hangs down the nape and over the right shoulder blade, kept off the body
  {
    const solid = [tor, kam, head];
    const away = (p: V3, gap: number): V3 => {
      for (let it = 0; it < 12; it++) {
        const d = Math.min(...solid.map(f => f.raw(p[0], p[1], p[2], f.prims)));
        if (d >= gap) break;
        const g = norm([0, 1, 2].map(i => { const a = [...p] as V3, b = [...p] as V3; a[i] += 0.002; b[i] -= 0.002; return Math.min(...solid.map(f => f.raw(a[0], a[1], a[2], f.prims))) - Math.min(...solid.map(f => f.raw(b[0], b[1], b[2], f.prims))); }) as V3);
        p = add(p, mul(g, gap - d + 0.002));
      }
      return p;
    };
    const pts = curve([HP([-0.03, 2.555, 0.315]), [-0.06, 2.54, 0.31], [-0.1, 2.44, 0.24], [-0.14, 2.36, 0.12], [-0.165, 2.27, -0.01], [-0.175, 2.16, -0.1]], 16).map((p, i) => i < 3 ? p : away(p, 0.016));
    pipe(ex, pts, t => 0.055 + 0.012 * Math.sin(t * 3), PAGDI, t => [[B.head, 1 - sstep(0.05, 0.3, t)], [B.neck, sstep(0.05, 0.3, t) * (1 - sstep(0.35, 0.7, t))], [B.chest, sstep(0.35, 0.7, t)]], { sides: 6, flat: 0.16, up: [1, 0, 0.3], caps: true });
  }
  // the knot and its two short ends
  pipe(ex, curve([[-0.31, 1.62, 0.12], [-0.34, 1.56, 0.16], [-0.33, 1.45, 0.18], [-0.31, 1.38, 0.2]], 10), 0.016, ROPE, () => bw("hips"), { sides: 6, ply: 3, caps: true });
  pipe(ex, curve([[-0.29, 1.63, 0.15], [-0.28, 1.55, 0.2], [-0.25, 1.47, 0.22]], 8), 0.016, ROPE, () => bw("hips"), { sides: 6, ply: 3, caps: true });
  // a coil of rope hung at the right hip: four loose loops, bound at the top
  {
    const c: V3 = [-0.38, 1.38, -0.06], nrm = norm([-1, 0, 0.35]);
    for (let i = 0; i < 3; i++) {
      const pts = ring(add(c, [0.014 * i, -0.012 * i, 0.012 * (i % 2)]), nrm, [0, 1, 0], 0.13 + 0.01 * i, 0.19 + 0.015 * i, 22, a => 0.03 * Math.sin(a * 2 + i) + 0.015 * Math.sin(a * 5 + i * 2));
      for (const p of pts) { const k = add(p, mul(nrm, 0.014 * Math.sin(Math.atan2(p[1] - c[1], p[2] - c[2]) * 3 + i))); p[0] = k[0]; p[1] = k[1]; p[2] = k[2]; }
      pipe(ex, pts, 0.0165, ROPE, () => bw('hips'), { sides: 5, closed: true, ply: 3 });
    }
    const top = add(c, [0, 0.17, 0]);
    pipe(ex, ring(top, [0, 1, 0], [1, 0, 0], 0.035, 0.03, 16), 0.009, ROPE, () => bw('hips'), { sides: 5, closed: true });
    pipe(ex, ring(add(top, [0, -0.025, 0]), [0, 1, 0], [1, 0, 0], 0.036, 0.031, 16), 0.009, ROPE, () => bw('hips'), { sides: 5, closed: true });
    pipe(ex, curve([add(top, [0, 0.01, 0]), add(top, [0.03, 0.06, 0.02]), [-0.33, 1.6, -0.02]], 6), 0.01, ROPE, () => bw('hips'), { sides: 5 });
  }
  // the ring of keys at the front right, hung from the girdle on a cord
  {
    const rc: V3 = [-0.15, 1.44, 0.355], rn = norm([0.15, 0, 1]);
    pipe(ex, curve([[-0.14, 1.6, 0.33], [-0.15, 1.53, 0.35], add(rc, [0, 0.055, 0])], 6), 0.006, ROPE, () => bw('hips'), { sides: 5 });
    pipe(ex, ring(rc, rn, [1, 0, 0], 0.055, 0.055, 20), 0.0065, IRON, () => bw('hips'), { sides: 6, closed: true });
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.34, top = add(rc, add(mul([1, 0, -0.15], Math.cos(a) * 0.055), [0, Math.sin(a) * 0.055, 0])), dir = norm([Math.cos(a) * 0.5 + (i - 2) * 0.05, -1, 0.15 + 0.04 * i]);
      const len = 0.15 + 0.025 * ((i * 7) % 3), bowC = add(top, mul(dir, 0.028)), side = norm(cross(dir, rn));
      pipe(ex, ring(bowC, norm(cross(dir, side)), side, 0.026, 0.022, 10), 0.0065, RUST, () => bw("hips"), { sides: 4, closed: true });
      const s0 = add(bowC, mul(dir, 0.026)), s1 = add(bowC, mul(dir, len));
      pipe(ex, [s0, lerp3(s0, s1, 0.5), s1], 0.0068, RUST, () => bw('hips'), { sides: 6, caps: true });
      hardBox(ex, add(s1, add(mul(dir, -0.024), mul(side, 0.02))), side, dir, norm(cross(side, dir)), [0.018, 0.018, 0.0045], RUST, bw('hips'));
      hardBox(ex, add(s1, add(mul(dir, -0.02), mul(side, 0.034))), side, dir, norm(cross(side, dir)), [0.006, 0.008, 0.0045], RUST, bw('hips'));
    }
  }
  // the lantern's hook: an iron S-hook from the girdle on the left; the lantern hangs on the `lantern` bone below it
  {
    const L = at('lantern');
    pipe(ex, curve([add(L, [0.0, 0.135, -0.02]), add(L, [0.0, 0.1, 0.03]), add(L, [0, 0.06, 0.015]), add(L, [0, 0.035, -0.01]), add(L, [0, 0.0, -0.012]), add(L, [0, -0.012, 0.01]), add(L, [0, 0.004, 0.02])], 18), 0.0075, IRON, t => t < 0.45 ? bw('hips') : bw('lantern'), { sides: 6, caps: true });
  }
  // iron kada on both wrists; red thread under the right one; red and saffron threads round the right upper arm; a copper amulet on a black cord round the left
  for (const [S, s] of SIDES) {
    const e = mir(at('foreArm.L'), s), w = mir(at('hand.L'), s), d = norm(sub(w, e));
    const kc = add(w, mul(d, -0.055)), ax0 = norm(cross(d, [0, 0, 1]));
    pipe(ex, ring(kc, d, ax0, 0.08, 0.08, 18), 0.014, IRON, () => bw("foreArm." + S), { sides: 5, closed: true, flat: 0.7, up: d });
    if (S === 'R') for (let i = 0; i < 3; i++) pipe(ex, ring(add(w, mul(d, -0.1 - i * 0.012)), d, ax0, 0.083 - i * 0.002, 0.083 - i * 0.002, 18, a => 0.02 * Math.sin(a * 3 + i)), 0.0042, i === 1 ? SAFFRON : GAMCHA, () => bw('foreArm.' + S), { sides: 3, closed: true });
    const u = mir(at('upperArm.L'), s), el = e, du = norm(sub(el, u)), ax1 = norm(cross(du, [0, 0, 1]));
    if (S === 'R') for (let i = 0; i < 4; i++) {
      const c = add(lerp3(u, el, 0.42 + i * 0.022), [0, 0, 0.004]);
      pipe(ex, ring(c, du, ax1, 0.133 + 0.004 * Math.sin(i), 0.135, 16, a => 0.015 * Math.sin(a * 2 + i)), 0.0045, i % 2 ? SAFFRON : GAMCHA, () => bw('upperArm.' + S), { sides: 3, closed: true });
    } else {
      const c = lerp3(u, el, 0.4);
      pipe(ex, ring(c, du, ax1, 0.137, 0.139, 22), 0.0045, ROPE, () => bw('upperArm.' + S), { sides: 3, closed: true, mat: () => 40 });
      const tc = add(c, [0, -0.02, 0.15]);
      lathe(ex, [0, 0, 0], [[0.0, -0.028], [0.011, -0.026], [0.014, -0.02], [0.014, 0.02], [0.011, 0.026], [0.0, 0.028]].map(([r, y]) => [r, y] as [number, number]), 8, COPPER, bw('upperArm.' + S));
      // the lathe built at the origin along Y; lay it across the arm in front
      const n0 = ex.pos.length / 3 - 6 * 8, axis = norm(cross(du, [0, 0, 1]));
      for (let v = n0; v < ex.pos.length / 3; v++) {
        const p: V3 = [ex.pos[v * 3], ex.pos[v * 3 + 1], ex.pos[v * 3 + 2]], nn: V3 = [ex.nrm[v * 3], ex.nrm[v * 3 + 1], ex.nrm[v * 3 + 2]];
        const map = (q: V3): V3 => add(mul(axis, q[1]), add(mul(du, q[0]), mul([0, 0, 1], q[2])));
        const P2 = add(tc, map(p)), N2 = map(nn);
        ex.pos.splice(v * 3, 3, ...P2); ex.nrm.splice(v * 3, 3, ...N2);
      }
    }
  }
  bakeAO(ex, samples, 0.18);
  out.push(ex);

  // the shawl's end: weight it to its chain by height (shawl1 at the shoulder, shawl2 below)
  for (const m of out) for (let v = 0; v < m.pos.length / 3; v++) for (let c = 0; c < 4; c++) if (m.si[v * 4 + c] === B.shawl1) {
    const y = m.pos[v * 3 + 1], k = sstep(2.05, 1.7, y), w0 = m.sw[v * 4 + c];
    let slot = -1; for (let q = 0; q < 4; q++) if (m.sw[v * 4 + q] === 0 && q !== c) { slot = q; break; }
    if (slot >= 0) { m.sw[v * 4 + c] = w0 * (1 - k); m.si[v * 4 + slot] = B.shawl2; m.sw[v * 4 + slot] = w0 * k; }
  }

  // the value of the skin and the cloth (the mask channel; the surface shader reads it for these materials: over .5 grey ash dust, under .5 sweat and grime):
  // ash settled on what faces up and what stands out (the shoulders, the tops of the forearms, the knuckles, the shins), dark in the creases,
  // sweat running in streaks down the chest and back; on the cloth, the earth darkening it toward the hem
  for (const m of out) for (let v = 0; v < m.pos.length / 3; v++) {
    const id = m.col[v * 4 + 3]; if (id !== SKIN && id !== DHOTI && id !== PAGDI) continue;
    const x = m.pos[v * 3], y = m.pos[v * 3 + 1], z = m.pos[v * 3 + 2], ny = m.nrm[v * 3 + 1], nz = m.nrm[v * 3 + 2], cv = m.col[v * 4 + 1];
    const patch = 0.55 + 0.45 * noise(x * 6, y * 6, z * 6) + 0.25 * noise(x * 19, y * 19, z * 19);
    let k: number;
    if (id === SKIN) {
      const dust = (0.5 * sstep(0.15, 0.8, ny) + 0.7 * sstep(0.53, 0.66, cv) + 0.5 * sstep(0.95, 0.6, y) * sstep(0.1, 0.6, nz) + 0.35 * sstep(1.2, 1.75, y) * sstep(2.0, 1.85, y) * sstep(0.2, 0.7, nz)) * sstep(0.3, 0.75, patch) * (0.7 + 0.3 * sstep(0.3, 0.6, noise(x * 3, y * 26, z * 3) * 0.5 + 0.5));
      const streak = sstep(0.35, 0.65, noise(x * 34, y * 2.2, z * 34) * 0.5 + 0.5) * sstep(1.65, 1.8, y) * sstep(2.35, 2.2, y);
      const crease = sstep(0.47, 0.38, cv);
      k = 0.5 + 0.5 * clamp(dust) - 0.32 * streak - 0.3 * crease;
    } else {
      const hem = id === DHOTI ? sstep(1.3, 1.02, y) : 0, crease = sstep(0.47, 0.38, cv);
      k = 0.5 + 0.35 * sstep(0.3, 0.8, ny) * patch - 0.4 * hem * (0.6 + 0.4 * patch) - 0.25 * crease - 0.15 * sstep(0.3, 0.7, noise(x * 9, y * 9, z * 9));
    }
    m.col[v * 4 + 2] = clamp(k);
  }

  const full = merge(out);
  return [full, await decimate(full, 8000), await decimate(full, 2500)];
}

// ---------------------------------------------------------------- the spade
/** The spade: 2.2 m. A bamboo haft, its nodes standing out, blackened and polished where the hands go, bound with iron at the nodes; an iron cap at the butt;
 *  a broad dished blade of black iron on a long socket, its edge worn bright from forty years in the ground. Origin: the rear hand's grip; the haft runs up +Y. */
export async function spade(): Promise<Mesh> {
  const m = empty(), w: W = [[0, 1]], { butt, bladeBase, tip } = SPADE;
  const R = 0.029, nodes = [0.08, 0.46, 0.9, 1.3];
  // the haft: a polygonal bamboo pole, swelling at each node
  const hp: V3[] = []; for (let i = 0; i <= 40; i++) hp.push([0.004 * Math.sin(i * 0.22), butt + (bladeBase - 0.12 - butt) * i / 40, 0.003 * Math.cos(i * 0.1)]);
  pipe(m, hp, t => { const y = mix(butt, bladeBase - 0.12, t); let r = R - 0.002 * t; for (const n of nodes) r += 0.0045 * Math.exp(-(((y - n) / 0.012) ** 2)); return r; }, BAMBOO, () => w, { sides: 8, caps: true });
  // iron bands at the nodes, and binding wire either side of the hands
  for (const [y, h] of [[nodes[1], 0.03], [nodes[3], 0.035], [bladeBase - 0.2, 0.05]] as const) lathe(m, [0, y - h / 2, 0], [[R + 0.001, 0], [R + 0.0055, 0.003], [R + 0.0055, h - 0.003], [R + 0.001, h]], 10, IRON, w);
  for (const y0 of [0.18, 0.62]) { const pts: V3[] = []; for (let i = 0; i <= 30; i++) { const a = i / 30 * Math.PI * 2 * 5; pts.push([Math.cos(a) * (R + 0.002), y0 + i / 30 * 0.045, Math.sin(a) * (R + 0.002)]); } pipe(m, pts, 0.0022, IRON, () => w, { sides: 3 }); }
  // the butt cap
  lathe(m, [0, butt - 0.012, 0], [[0, 0], [0.022, 0.002], [0.031, 0.012], [0.032, 0.05], [R + 0.001, 0.056]], 10, RUST, w);
  // the socket: a long iron cone gripping the haft, split down the front and riveted
  lathe(m, [0, bladeBase - 0.22, 0], [[R + 0.001, 0], [R + 0.004, 0.004], [R + 0.0055, 0.06], [0.036, 0.16], [0.04, 0.2], [0.03, 0.235]], 12, RUST, w);
  for (const y of [bladeBase - 0.15, bladeBase - 0.06]) for (const s of [1, -1]) lathe(m, [s * 0.034, y, 0.0], [[0, -0.007], [0.006, -0.006], [0.007, 0], [0.006, 0.006], [0, 0.007]], 6, IRON, w);
  // the blade: a broad, slightly dished plate, thickest at the socket, thinning to a worn edge; the last band and the lower sides worn bright
  {
    const NU = 16, NV = 12, L = tip - bladeBase;
    const half = (v: number) => 0.13 + 0.055 * Math.sin(Math.min(1, v * 1.4) * Math.PI / 2) - 0.035 * sstep(0.75, 1, v) ** 2;   // the plate's half-width down its length
    const S = (u: number, v: number, side: number): V3 => {
      const x = (u * 2 - 1) * half(v), round = sstep(0.82, 1, v) * (1 - Math.cos((u * 2 - 1) * Math.PI / 2)) * 0.06;   // the end rounded by wear
      const y = bladeBase + v * L - round, dish = 0.018 * (1 - (u * 2 - 1) ** 2) * sstep(0, 0.3, v);
      const th = mix(0.0085, 0.0028, sstep(0.0, 1, v)) * (1 - 0.55 * Math.abs(u * 2 - 1) ** 3) + 0.0045 * Math.exp(-(((u - 0.5) / 0.05) ** 2)) * (1 - v); // a raised spine down the middle
      return [x, y, -dish + side * th];
    };
    const edgeMat = (u: number, v: number) => (v > 0.86 || (Math.abs(u * 2 - 1) > 0.9 && v > 0.45)) ? STEEL : RUST;
    for (const side of [1, -1]) {
      const base = m.pos.length / 3;
      for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
        const u = i / NU, v = j / NV, p = S(u, v, side), pu = sub(S(Math.min(1, u + 0.01), v, side), S(Math.max(0, u - 0.01), v, side)), pv = sub(S(u, Math.min(1, v + 0.01), side), S(u, Math.max(0, v - 0.01), side));
        const n = mul(norm(cross(pu, pv)), side > 0 ? 1 : -1);
        vert(m, p, dot(n, [0, 0, side]) < 0 ? mul(n, -1) : n, w, 1, 0.5 + 0.03 * noise(u * 9, v * 9, side), 0, edgeMat(u, v));
      }
      for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
        const a = base + j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1;
        if (side > 0) m.idx.push(a, b, d, a, d, c); else m.idx.push(a, d, b, a, c, d);
      }
    }
    // the rim: a hard band joining the two faces all round the plate
    const rim: [number, number][] = []; for (let i = 0; i <= NU; i++) rim.push([i / NU, 1]); for (let j = NV - 1; j >= 0; j--) rim.push([1, j / NV]); for (let i = NU - 1; i >= 0; i--) rim.push([i / NU, 0]); for (let j = 1; j <= NV; j++) rim.push([0, j / NV]);
    const rb = m.pos.length / 3;
    rim.forEach(([u, v], k) => {
      const a = S(u, v, 1), b = S(u, v, -1), nxt = rim[(k + 1) % rim.length], prv = rim[(k - 1 + rim.length) % rim.length];
      const t = norm(sub(S(nxt[0], nxt[1], 0), S(prv[0], prv[1], 0))), n = norm(cross(t, [0, 0, 1])), mt = v > 0.5 || u === 0 || u === 1 ? edgeMat(u, Math.max(v, 0.5)) : RUST;
      vert(m, a, n, w, 1, 0.85, 0, mt); vert(m, b, n, w, 1, 0.85, 0, mt);
    });
    for (let k = 0; k < rim.length; k++) { const a = rb + k * 2, b = rb + ((k + 1) % rim.length) * 2; m.idx.push(a, a + 1, b + 1, a, b + 1, b); }
    // the tread: the top edge of the blade rolled over either side of the socket, for the foot
    for (const s of [1, -1]) pipe(m, [[s * 0.035, bladeBase + 0.006, 0.0], [s * 0.08, bladeBase + 0.004, -0.004], [s * 0.125, bladeBase + 0.002, -0.006]], 0.008, RUST, () => w, { sides: 6, caps: true, flat: 0.75 });
  }
  return m;
}

// ---------------------------------------------------------------- the lantern
/** A hurricane lantern: a squat tin fuel tank, a glass globe lit from inside (the globe is the ember material, so it glows; brightest at the flame), a guard of wires
 *  round the globe, a vented cap, and a wire bail. Origin: the top of the bail, where it hangs; it hangs down -Y. About 0.36 m tall. */
export async function lantern(): Promise<Mesh> {
  const m = empty(), w: W = [[0, 1]];
  const y0 = -0.36;
  // the tank
  lathe(m, [0, y0, 0], [[0, 0], [0.06, 0.0], [0.072, 0.008], [0.078, 0.03], [0.074, 0.05], [0.06, 0.06], [0.055, 0.064], [0.05, 0.066]], 18, RUST, w);
  // the burner collar
  lathe(m, [0, y0 + 0.066, 0], [[0.05, 0], [0.042, 0.006], [0.042, 0.014], [0.046, 0.016]], 16, IRON, w);
  // the globe: fat in the middle; mask brightest at the flame
  const gp: [number, number][] = []; for (let i = 0; i <= 12; i++) { const t = i / 12, y = 0.016 + t * 0.15; gp.push([0.044 + 0.022 * Math.sin(t * Math.PI) ** 0.8 - 0.012 * t, y]); }
  lathe(m, [0, y0 + 0.066, 0], [[0, 0.016], ...gp, [0, 0.166]], 16, FLAME, w, i => clamp(1 - Math.abs(i - 5) / 7));
  // the guard: six wires from the tank to the cap, two rings
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * Math.PI * 2 + 0.26, c = Math.cos(a), s = Math.sin(a), pts: V3[] = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8, r = 0.058 + 0.026 * Math.sin(t * Math.PI) ** 0.8 - 0.012 * t; pts.push([c * r, y0 + 0.07 + t * 0.165, s * r]); }
    pipe(m, pts, 0.0026, IRON, () => w, { sides: 4 });
  }
  for (const [yy, r] of [[y0 + 0.13, 0.083], [y0 + 0.2, 0.075]] as const) pipe(m, ring([0, yy, 0], [0, 1, 0], [1, 0, 0], r, r, 24), 0.003, IRON, () => w, { sides: 4, closed: true });
  // the cap: a cone with a vented crown
  lathe(m, [0, y0 + 0.232, 0], [[0.05, 0], [0.068, 0.004], [0.07, 0.01], [0.046, 0.04], [0.03, 0.05], [0.03, 0.062], [0.036, 0.066], [0.024, 0.075], [0, 0.078]], 16, RUST, w);
  // the bail: a wire loop from the cap's sides over the top
  const bail: V3[] = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI, yb = y0 + 0.245; bail.push([Math.cos(a) * 0.075, yb + Math.sin(a) * (-0.006 - yb), 0]); }
  pipe(m, bail, 0.0035, IRON, () => w, { sides: 5, caps: true });
  // the wire lift for the globe, and a ring at the top where it hangs
  pipe(m, ring([0, -0.006, 0], [0, 0, 1], [1, 0, 0], 0.012, 0.012, 12), 0.003, IRON, () => w, { sides: 4, closed: true });
  return m;
}
