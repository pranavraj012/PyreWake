// Region 1 (the Ashfields) lesser foes: the Mourner (a shroud on the human frame), the Pyre-hound (a starved quadruped on its own frame), the Hanging One (a wrapped corpse on the human frame, posed by its view).
import { boneIndex, HOUND_FRAME, HUMAN } from '../../../src/anim/skeletons.ts';
import { Field, add, cone, cross, curve, ell, len, lerp3, mix, mul, noise, norm, ridged, sstep, sub, tube, type V3 } from '../../sdf.ts';
import { bakeAO, decimate, merge, meshField, type Mesh } from '../../mesher.ts';
import { sheet } from '../../sheet.ts';

type Part = [Field, number, number, number, number?]; // field, voxel, material, target triangles, soft
async function bakeParts(parts: Part[], reach: number): Promise<Mesh[]> {
  const baked = parts.map(([f, voxel, mat, , soft]) => meshField(f, { voxel, mat, soft: soft ?? 0.02, smoothSkin: 3 })), s = baked.map(q => q.sample), out: Mesh[] = [];
  for (let i = 0; i < baked.length; i++) { bakeAO(baked[i].mesh, s, reach); out.push(await decimate(baked[i].mesh, parts[i][3])); }
  return out;
}
/** A sheet cut into bands down its length, each its own material; only the last is torn. */
function bands(f: (u: number, v: number) => V3, list: [number, number, number][], o: { nu: number; nv: number; tatter?: number; seed?: number; inner?: number; weights: (u: number, v: number) => [number, number][] }): Mesh[] {
  return list.map(([v0, v1, mat], i) => sheet((u, v) => f(u, v0 + (v1 - v0) * v), { nu: o.nu, nv: Math.max(3, Math.round(o.nv * (v1 - v0))), mat, inner: o.inner ?? mat, tatter: i === list.length - 1 ? o.tatter : 0, seed: o.seed, weights: (u, v) => o.weights(u, v0 + (v1 - v0) * v) }));
}
/** Points of a helix round the segment a-b: `turns` wraps, radius r. */
function helix(a: V3, b: V3, r: number, turns: number, n = 48): V3[] {
  const L = len(sub(b, a)), d = norm(sub(b, a)), t1 = norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), t2 = cross(d, t1), out: V3[] = [];
  for (let i = 0; i <= n; i++) { const s = i / n, th = s * turns * Math.PI * 2; out.push(add(add(a, mul(d, s * L)), add(mul(t1, Math.cos(th) * r), mul(t2, Math.sin(th) * r)))); }
  return out;
}

// ---------------------------------------------------------------- the Mourner
const H = boneIndex(HUMAN), P = (n: string) => HUMAN[H[n]].pos as V3;
/** The shroud's radius down its height (y, metres), from the neck to the floor. */
const PROF: [number, number][] = [[1.56, 0.1], [1.48, 0.1], [1.36, 0.2], [1.1, 0.165], [0.8, 0.15], [0.45, 0.17], [0.15, 0.21], [0, 0.27]];
function prof(y: number): number {
  for (let i = 0; i < PROF.length - 1; i++) { const [ya, ra] = PROF[i], [yb, rb] = PROF[i + 1]; if (y <= ya && y >= yb) return mix(rb, ra, (y - yb) / (ya - yb)); }
  return PROF[PROF.length - 1][1];
}
/** The shroud: v 0 at the neck, 1 at the floor; it trails backward over the ground at the hem. */
function shroud(u: number, v: number): V3 {
  const a = u * Math.PI * 2, y = 1.56 * (1 - v), hem = sstep(0.82, 1, v);
  const fold = 1 + 0.07 * Math.sin(a * 5 + y * 5) + 0.045 * Math.sin(a * 9 - y * 2.3) + 0.03 * noise(Math.cos(a) * 1.5 + 7, y * 2, Math.sin(a) * 1.5);
  const r = prof(y) * fold * (1 + 0.1 * hem * (0.5 + 0.5 * Math.cos(a - 0.7)));
  return [Math.sin(a) * r, Math.max(0.005, y), Math.cos(a) * r * 0.8 - 0.16 * hem];
}
/** The hood: a bowed head's cowl, open at the neck, its front dropped. */
function cowl(u: number, v: number): V3 {
  const a = u * Math.PI * 2, th = Math.PI * (0.12 + 0.8 * v), drop = sstep(0.2, 1, v), front = Math.max(0, Math.cos(a));
  return [Math.sin(th) * Math.sin(a) * 0.096, 1.62 + Math.cos(th) * 0.125 - 0.05 * drop * front, 0.03 + Math.sin(th) * Math.cos(a) * 0.112 + 0.04 * drop * front];
}
/** A wide sleeve on the upper arm, open toward the elbow; the forearm is bare. */
function sleeve(S: 'L' | 'R'): (u: number, v: number) => V3 {
  const s0 = P('upperArm.' + S), e = P('foreArm.' + S), d = norm(sub(e, s0)), n1 = norm(cross(d, [0, 0, 1])), n2 = cross(d, n1);
  return (u, v) => {
    const a = u * Math.PI * 2, c = lerp3(s0, e, v * 0.68), r = (0.072 - 0.012 * v + 0.012 * Math.pow(v, 6)) * (1 + 0.06 * Math.sin(a * 3 + v * 4));
    return add(c, add(mul(n1, Math.cos(a) * r), mul(n2, Math.sin(a) * r)));
  };
}

/** The Mourner: a gaunt figure under a long grey-white shroud that drags on the floor, its head bowed under the cowl, long bare arms, ash on the hem. */
export async function mourner(): Promise<Mesh> {
  const sk = new Field(0.02), hd = new Field(0.02);
  sk.put(ell([0, 1.6, 0.04], [0.078, 0.1, 0.088]), { bone: H.head }).put(cone([0, 1.5, -0.02], [0, 1.6, 0.0], 0.05, 0.058), { bone: H.neck });
  for (const S of ['L', 'R'] as const) {
    const e = P('foreArm.' + S), w = P('hand.' + S), d = norm(sub(w, e));
    sk.put(cone(e, w, 0.03, 0.021), { bone: H['foreArm.' + S], k: 0.02 });
    hd.put(cone(w, add(w, mul(d, 0.05)), 0.04, 0.03), { bone: H['hand.' + S], k: 0.012 });
    for (let i = 0; i < 4; i++) {
      const b = add(add(w, mul(d, 0.05)), [0, 0, (i - 1.5) * 0.016]), m1 = add(b, mul(d, 0.045)), tip = add(m1, add(mul(d, 0.038), [0, -0.012, 0]));
      hd.put(cone(b, m1, 0.0125, 0.011), { bone: H['hand.' + S], k: 0.006 }).put(cone(m1, tip, 0.011, 0.007), { bone: H['hand.' + S], k: 0.006 });
    }
    hd.put(cone(add(w, mul(d, 0.02)), add(add(w, mul(d, 0.06)), [0, 0, 0.035]), 0.011, 0.008), { bone: H['hand.' + S], k: 0.006 });
  }
  const sheets: Mesh[] = [
    ...bands(shroud, [[0, 0.9, 18], [0.9, 1, 39]], { nu: 56, nv: 66, tatter: 0.22, seed: 3, inner: 18, weights: (_u, v) => { const s = sstep(0.25, 0.6, v); return [[H.chest, 1 - s], [H.hips, s]]; } }),
    sheet(cowl, { nu: 36, nv: 14, mat: 18, inner: 18, seed: 7, weights: (_u, v) => { const s = sstep(0.7, 1, v); return [[H.head, 1 - s], [H.neck, s]]; } }),
    sheet(sleeve('L'), { nu: 22, nv: 12, mat: 18, inner: 18, tatter: 0.18, seed: 11, weights: () => [[H['upperArm.L'], 1]] }),
    sheet(sleeve('R'), { nu: 22, nv: 12, mat: 18, inner: 18, tatter: 0.18, seed: 13, weights: () => [[H['upperArm.R'], 1]] }),
  ];
  return merge([...await bakeParts([[sk, 0.0042, 9, 4200, 0.016], [hd, 0.0028, 9, 1400, 0.012]], 0.12), ...sheets]);
}

// ---------------------------------------------------------------- the Pyre-hound
/** A lean quadruped, starved: ribs, a spine ridge, a long jaw with teeth, charred hide, and cracks of ember along the flanks. Built on HOUND_FRAME (metres; faces +Z). */
export async function hound(): Promise<Mesh> {
  const HB = boneIndex(HOUND_FRAME), bd = new Field(0.02), tooth = new Field(0.02), glow = new Field(0.02);
  // torso: the chest deep and ribbed, the belly tucked, the hips narrow
  bd.put(ell([0, 0.66, 0.3], [0.135, 0.17, 0.22]), { bone: HB.chest }).put(ell([0, 0.64, 0.0], [0.11, 0.13, 0.2]), { bone: HB.spine1, k: 0.04 }).put(ell([0, 0.65, -0.32], [0.12, 0.15, 0.17]), { bone: HB.hips, k: 0.04 });
  for (let z = -0.42; z <= 0.46; z += 0.06) bd.put(ell([0, 0.7 - 0.02 * Math.abs(z - 0.1), z], [0.016, 0.02, 0.03]), { bone: z > 0.2 ? HB.chest : z > -0.15 ? HB.spine1 : HB.hips, k: 0.012 });
  for (const sd of [1, -1]) for (let z = 0.16; z <= 0.44; z += 0.07) bd.put(ell([0.115 * sd, 0.64, z], [0.024, 0.03, 0.018]), { bone: HB.chest, k: 0.012 }); // the ribs under the hide
  bd.displace((x, y, z) => -0.006 * Math.pow(Math.max(0, Math.cos((z - 0.3) * 36)), 4) * sstep(0.1, 0.25, Math.abs(x)) * sstep(0.7, 0.6, y) - 0.003 * ridged(x * 30, y * 30, z * 30, 2), 0.008);
  // neck, head, the long jaw
  bd.put(cone([0, 0.7, 0.5], [0, 0.76, 0.62], 0.075, 0.06), { bone: HB.neck, k: 0.03 }).put(ell([0, 0.77, 0.66], [0.07, 0.075, 0.095]), { bone: HB.head, k: 0.02 });
  bd.put(cone([0, 0.775, 0.7], [0, 0.785, 0.93], 0.056, 0.024), { bone: HB.head, k: 0.02 }).put(cone([0, 0.7, 0.68], [0, 0.69, 0.9], 0.034, 0.011), { bone: HB.jaw, k: 0.02 });
  for (const sd of [1, -1]) bd.put(cone([0.04 * sd, 0.8, 0.6], [0.07 * sd, 0.84, 0.52], 0.03, 0.01), { bone: HB.head, k: 0.01 });
  for (let k = 0; k < 8; k++) tooth.put(cone([0, 0.72, 0.745 + k * 0.024], [0, 0.703, 0.745 + k * 0.024], 0.0075, 0.002), { bone: HB.jaw, k: 0.003 });
  // legs: thin forelegs with their knee and paw; thick hind thighs with the hock
  for (const sd of [1, -1]) {
    const S = sd > 0 ? 'L' : 'R', fu = [0.09 * sd, 0.62, 0.34], fk = [0.09 * sd, 0.34, 0.36], fp = [0.09 * sd, 0.04, 0.4];
    bd.put(cone(fu as V3, fk as V3, 0.046, 0.03), { bone: HB['fUpper.' + S], k: 0.012 }).put(ball2(fk as V3, 0.024), { bone: HB['fLower.' + S], k: 0.01 });
    bd.put(cone(fk as V3, [fk[0], 0.05, 0.4] as V3, 0.03, 0.02), { bone: HB['fLower.' + S], k: 0.01 }).put(ell([0.09 * sd, 0.03, 0.44], [0.05, 0.03, 0.08]), { bone: HB['fPaw.' + S], k: 0.012 });
    const hu = [0.1 * sd, 0.6, -0.16], hk = [0.1 * sd, 0.34, -0.2], hp = [0.1 * sd, 0.04, -0.18];
    bd.put(ell(hu as V3, [0.092, 0.12, 0.13]), { bone: HB['hUpper.' + S], k: 0.03 }).put(cone(hu as V3, hk as V3, 0.06, 0.036), { bone: HB['hUpper.' + S], k: 0.02 });
    bd.put(cone(hk as V3, [hk[0], 0.05, -0.19] as V3, 0.03, 0.018), { bone: HB['hLower.' + S], k: 0.01 }).put(ell([0.1 * sd, 0.03, -0.2], [0.05, 0.03, 0.075]), { bone: HB['hPaw.' + S], k: 0.012 });
    // ember cracks down the flank, glowing through the charred hide
    const crack: V3[] = []; for (let i = 0; i <= 14; i++) { const q = i / 14; crack.push([sd * (0.122 - 0.02 * Math.sin(q * 3)), 0.66 + 0.05 * Math.cos(q * 5) - 0.02 * q, 0.42 - q * 0.62]); }
    glow.put(tube(crack, t => 0.0045 * (1 - 0.6 * t)), { bone: HB.spine1, k: 0.004 });
  }
  // the spine's ridge and the tail
  bd.put(tube([[0, 0.66, -0.2], [0, 0.62, -0.4], [0, 0.58, -0.56], [0, 0.53, -0.7]], t => 0.034 - 0.028 * t), { bone: HB.tail2, k: 0.012 });
  // eyes: two embers in the skull
  for (const sd of [1, -1]) glow.put(ell([0.031 * sd, 0.79, 0.73], [0.016, 0.011, 0.014]), { bone: HB.head, k: 0.006 });
  bd.displace((x, y, z) => 0.0014 * ridged(x * 60, y * 60, z * 60, 2), 0.003);
  return merge(await bakeParts([[bd, 0.0036, 1, 9000, 0.018], [tooth, 0.0024, 10, 700, 0.01], [glow, 0.0026, 22, 1000, 0.01]], 0.1));
}
const ball2 = (c: V3, r: number) => ell(c, [r, r, r]);

// ---------------------------------------------------------------- the Hanging One
/** A thin wrapped corpse: dead skin under linen, the head in a wrapped ball, a rope loop at the neck, long limbs, loose strips hanging from the wrists. Posed by its view (the human frame, hung by the neck). */
export async function hanging(): Promise<Mesh> {
  const sk = new Field(0.02), hd = new Field(0.02), wr = new Field(0.02), rp = new Field(0.02);
  // the body: narrow chest, ribs on the chest, a hollow belly, thin limbs
  sk.put(ell([0, 1.3, 0.0], [0.13, 0.16, 0.09]), { bone: H.chest, k: 0.03 }).put(ell([0, 1.07, 0.0], [0.09, 0.1, 0.075]), { bone: H.spine1, k: 0.03 }).put(ell([0, 0.96, 0.0], [0.11, 0.09, 0.09]), { bone: H.hips, k: 0.03 });
  sk.put(cone([0, 1.5, -0.01], [0, 1.6, 0.0], 0.04, 0.046), { bone: H.neck }).put(ell([0, 1.64, 0.0], [0.066, 0.085, 0.07]), { bone: H.head, k: 0.02 });
  sk.displace((x, y, z) => -0.004 * Math.pow(Math.max(0, Math.cos((y - 1.3) * 60)), 3) * sstep(0.1, 0.2, Math.abs(x)) * sstep(1.4, 1.2, y) - 0.003 * ridged(x * 40, y * 40, z * 40, 2), 0.006);
  for (const S of ['L', 'R'] as const) {
    sk.put(cone(P("upperArm." + S), P("foreArm." + S), 0.034, 0.026), { bone: H['upperArm.' + S], k: 0.012 }).put(cone(P("foreArm." + S), P("hand." + S), 0.026, 0.02), { bone: H['foreArm.' + S], k: 0.012 });
    sk.put(cone(P("thigh." + S), P("shin." + S), 0.052, 0.034), { bone: H['thigh.' + S], k: 0.02 }).put(cone(P("shin." + S), P("foot." + S), 0.034, 0.024), { bone: H['shin.' + S], k: 0.012 });
    const w = P('hand.' + S), d = norm(sub(w, P('foreArm.' + S)));
    for (let i = 0; i < 4; i++) { const b = add(w, add(mul(d, 0.03), [0, 0, (i - 1.5) * 0.014])), t = add(b, mul(d, 0.08 + 0.01 * i)); hd.put(cone(b, t, 0.0085, 0.005), { bone: H['hand.' + S], k: 0.005 }); }
    // linen strips round each limb, spiralled
    wr.put(tube(helix(P("upperArm." + S), P("foreArm." + S), 0.04, 2.2), () => 0.0085), { bone: H['upperArm.' + S] });
    wr.put(tube(helix(P("foreArm." + S), P("hand." + S), 0.031, 2.5), () => 0.0075), { bone: H['foreArm.' + S] });
    wr.put(tube(helix(P("thigh." + S), P("shin." + S), 0.054, 3.1), () => 0.0085), { bone: H['thigh.' + S] });
    wr.put(tube(helix(P("shin." + S), P("foot." + S), 0.033, 2.4), () => 0.0075), { bone: H['shin.' + S] });
  }
  // the head: a wrapped ball, with a gap for the eyes
  wr.put(ell([0, 1.64, 0.0], [0.095, 0.12, 0.1]), { bone: H.head, k: 0.02 });
  wr.put(tube(helix([0, 1.58, -0.1], [0, 1.7, 0.09], 0.09, 2.0), () => 0.006), { bone: H.head });
  // the torso: bands of linen round the ribs, and a sash down the hips
  for (const [y, rx, bone] of [[1.1, 0.1, H.spine1], [1.24, 0.12, H.chest], [1.34, 0.12, H.chest]] as const) {
    const ring: V3[] = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2; ring.push([Math.sin(a) * rx, y + 0.01 * Math.sin(a * 3), Math.cos(a) * rx * 0.66]); }
    wr.put(tube(ring, () => 0.0048), { bone });
  }
  // the rope: a loop at the neck with its knot at the back, its free end going up (the view draws it to the anchor)
  const loop: V3[] = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2; loop.push([Math.sin(a) * 0.068, 1.5 + 0.018 * Math.cos(a * 2), Math.cos(a) * 0.068 * 0.88]); }
  rp.put(tube(loop, () => 0.0085), { bone: H.neck, k: 0.005 }).put(ell([0, 1.5, -0.07], [0.016, 0.014, 0.012]), { bone: H.neck, k: 0.006 });
  // strips of linen hanging from the wrists and the waist
  const strips: Mesh[] = [];
  for (const S of ['L', 'R'] as const) {
    const sd = S === 'L' ? 1 : -1, w = P('hand.' + S);
    strips.push(sheet((u, v) => [w[0] + (u - 0.5) * 0.05 * sd + 0.02 * sd * v, w[1] - 0.5 * v, w[2] - 0.01 * v + 0.012 * Math.sin(v * 7 + u)], { nu: 3, nv: 14, mat: 48, tatter: 0.5, seed: 31 + (sd > 0 ? 1 : 0), inner: 48, weights: (_u, v) => [[H['hand.' + S], 1 - sstep(0.2, 0.6, v) * 0.5], [H['foreArm.' + S], sstep(0.2, 0.6, v) * 0.5]] }));
  }
  strips.push(sheet((u, v) => [(u - 0.5) * 0.2 + 0.02 * Math.sin(v * 5), 0.98 - 0.5 * v, 0.07 - 0.02 * v + 0.01 * Math.sin(u * 9)], { nu: 8, nv: 8, mat: 48, tatter: 0.5, seed: 41, inner: 48, weights: () => [[H.hips, 1]] }));
  return merge([...await bakeParts([[sk, 0.0042, 9, 4200, 0.016], [hd, 0.003, 9, 900, 0.012], [wr, 0.0042, 48, 3200, 0.016], [rp, 0.0032, 11, 800, 0.01]], 0.1), ...strips]);
}
