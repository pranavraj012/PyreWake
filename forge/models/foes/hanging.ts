// The Hanging One: a corpse dried on its rope. Too tall, the limbs too long (the hands hang to the knees), the neck stretched; grey skin shrunk onto the
// ribs and joints, wound in strips of old grave linen that have real thickness, spiral round every limb and the trunk, overlap, gape to show the skin,
// and come loose in frayed ends; the head bound blind; a three-strand noose with its hangman's knot under the ear, the cut-off rope above it.
// Built on HANGED_FRAME (upright at rest, metres, faces +Z); its view hangs it by the neck.
import { boneIndex, HANGED_FRAME } from '../../../src/anim/skeletons.ts';
import { Field, add, ball, belly, cone, cross, ell, len, mix, mul, noise, norm, ridged, sstep, sub, type V3 } from '../../sdf.ts';
import type { Mesh } from '../../mesher.ts';
import { ao, bandMesh, emptyMesh, hash, lods, onSurface, segs, skinBy, skinBySegs, tubeMesh, vcount, voxels, type Seg, type W } from './kit.ts';

const B = boneIndex(HANGED_FRAME), P = (n: string) => HANGED_FRAME[B[n]].pos as V3;
const SKIN = 54, LINEN = 55, DIRTY = 48, ROPE = 11, NAIL = 10, HOLE = 43;
const mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
/** The knot: under the left ear, behind; the rope leaves it upward. */
export const KNOT: V3 = [0.06, 1.79, -0.045];

/** A limb as the bands see it: from a to b, its radius along the way. */
interface Limb { a: V3; b: V3; r: (t: number) => number; bone: string; next?: string; on: string[] }

export async function hanging(): Promise<Mesh[]> {
  const sk = new Field(0.02), mouth = new Field(0.01);
  // every prim is also kept by its bone, so a band can be laid on the surface of its own limb only (not pulled onto the arm hanging beside the trunk)
  const rec: [Parameters<Field['put']>[0], string, number][] = [];
  const put = (s: Parameters<Field['put']>[0], bone: string, k = 0.02, op: 'add' | 'sub' = 'add', f = sk) => { if (f === sk && op === 'add') rec.push([s, bone, k]); return f.put(s, { bone: B[bone], k, op }); };
  const surfOf = (bones: string[]) => { const f = new Field(0.02); for (const [sh, b, k] of rec) if (bones.includes(b)) f.put(sh, { bone: B[b], k }); return f; };
  // ---- the body under the linen: shrunk to the bone
  put(ell([0, 1.5, 0.0], [0.12, 0.14, 0.08]), 'chest', 0.03);
  put(ell([0, 1.6, -0.01], [0.15, 0.05, 0.065]), 'chest', 0.04); // the shoulders' bar
  put(ell([0, 1.3, -0.02], [0.075, 0.1, 0.05]), 'spine1', 0.03); // the belly, fallen in
  put(ell([0, 1.1, 0.0], [0.115, 0.075, 0.07]), 'hips', 0.03);
  for (const sd of [1, -1]) {
    put(ball([0.09 * sd, 1.14, 0.04], 0.026), 'hips', 0.02); // hip bones
    for (let i = 0; i < 6; i++) { // ribs under the skin
      const y = 1.6 - i * 0.045, pts: V3[] = [];
      for (let k = 0; k <= 8; k++) { const ph = -0.3 + k / 8 * 2.2; pts.push([sd * Math.sin(ph) * (0.118 - i * 0.004), y - 0.03 * k / 8, Math.cos(ph) * 0.078]); }
      put(tubeSdf(pts, () => 0.0075), 'chest', 0.01);
    }
  }
  put(cone([0, 1.6, -0.01], P('head'), 0.036, 0.03), 'neck', 0.02); // the neck, stretched
  put(ell([0, 1.705, 0.03], [0.012, 0.018, 0.012]), 'neck', 0.008); // the larynx
  // the head: bound blind, the jaw dropped
  put(ell([0, 1.875, 0.015], [0.068, 0.088, 0.083]), 'head', 0.02);
  put(ell([0, 1.81, 0.045], [0.05, 0.035, 0.05]), 'head', 0.02); // jaw
  mouth.put(ell([0, 1.818, 0.085], [0.024, 0.016, 0.02]), { bone: B.head, k: 0.006 });
  // arms: long, thin, the elbow's knob; legs: the knee's knob, long feet pointing down
  for (const [S, sd] of [['L', 1], ['R', -1]] as const) {
    const sh = P('upperArm.' + S), el = P('foreArm.' + S), wr = P('hand.' + S), kn = P('claw.' + S), hi = P('thigh.' + S), ki = P('shin.' + S), an = P('foot.' + S), to = P('toe.' + S);
    put(ball(sh, 0.035), 'upperArm.' + S, 0.03);
    put(belly(sh, el, 0.03, 0.033, 0.022), 'upperArm.' + S, 0.015);
    put(ball(el, 0.024), 'foreArm.' + S, 0.012);
    put(belly(el, wr, 0.022, 0.025, 0.015), 'foreArm.' + S, 0.012);
    put(ball(add(wr, [0.008 * sd, 0, 0]), 0.016), 'hand.' + S, 0.008);
    put(ell(mix3(wr, kn, 0.55), [0.012, 0.055, 0.028], [0, 0, -0.2 * sd]), 'hand.' + S, 0.012);
    put(belly(hi, ki, 0.06, 0.055, 0.032, 0.3), 'thigh.' + S, 0.03);
    put(ball(add(ki, [0, 0, 0.015]), 0.03), 'shin.' + S, 0.015);
    put(belly(ki, an, 0.03, 0.033, 0.02, 0.3), 'shin.' + S, 0.015);
    put(ball(an, 0.024), 'foot.' + S, 0.012);
    put(cone(an, to, 0.026, 0.018), 'foot.' + S, 0.012);
    put(cone(to, add(to, [0, -0.005, 0.05]), 0.016, 0.01), 'toe.' + S, 0.008);
  }
  sk.displace((x, y, z) => -0.0028 * ridged(x * 45, y * 45, z * 45, 2) - 0.0012 * Math.abs(noise(x * 130, y * 130, z * 130)), 0.004);

  const [vs, vm] = voxels([[sk, 0.0034, SKIN, 0.016], [mouth, 0.0024, HOLE, 0.01]]);
  const samples = [vs.sample, vm.sample];
  const sg: Seg[] = segs(HANGED_FRAME, HANGED_FRAME.map(d => d.name), { head: [0, 1.96, 0.02], 'toe.L': [0.1, 0.0, 0.16], 'toe.R': [-0.1, 0.0, 0.16], 'claw.L': [0.39, 0.55, 0.02], 'claw.R': [-0.39, 0.55, 0.02] });

  // ---- the bindings: bands of linen wound round each limb and the trunk, with gaps, loose ends that hang, frayed edges
  const wrap = emptyMesh(), loose = emptyMesh();
  const limbs: Limb[] = [];
  for (const [S, sd] of [['L', 1], ['R', -1]] as const) {
    limbs.push({ a: add(P('upperArm.' + S), [0.01 * sd, -0.03, 0]), b: P('foreArm.' + S), r: t => 0.034 - 0.006 * t, bone: 'upperArm.' + S, next: 'foreArm.' + S, on: ['upperArm.' + S] });
    limbs.push({ a: P('foreArm.' + S), b: P('hand.' + S), r: t => 0.026 - 0.008 * t, bone: 'foreArm.' + S, next: 'hand.' + S, on: ['foreArm.' + S] });
    limbs.push({ a: add(P('thigh.' + S), [0, -0.04, 0]), b: P('shin.' + S), r: t => 0.058 - 0.022 * t, bone: 'thigh.' + S, next: 'shin.' + S, on: ['thigh.' + S] });
    limbs.push({ a: P('shin.' + S), b: add(P('foot.' + S), [0, 0.03, 0]), r: t => 0.033 - 0.01 * t, bone: 'shin.' + S, next: 'foot.' + S, on: ['shin.' + S] });
  }
  limbs.push({ a: [0, 1.06, 0.0], b: [0, 1.6, -0.01], r: () => 0.12, bone: 'spine1', on: ['chest', 'spine1', 'hips'] });
  let seed = 11;
  for (const l of limbs) {
    const L = len(sub(l.b, l.a)), d = norm(sub(l.b, l.a)), e1 = norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), e2 = cross(d, e1);
    const trunk = l.bone === 'spine1', bandW = trunk ? 0.05 : 0.036, pitch = bandW * 0.92, surf = surfOf(l.on);
    // two wraps, crossing (one each way), each a run of turns with a gap here and there
    for (let pass = 0; pass < (trunk ? 2 : 2); pass++) {
      const turns = L / pitch * (pass ? 0.55 : 1), sgn = pass ? -1 : 1, ph = hash(seed, 1) * 6.28, n = Math.max(20, Math.round(turns * 10));
      let run: V3[] = [], out: V3[] = [];
      const flush = () => { if (run.length > 4) bandMesh(wrap, run, out, () => bandW * (0.8 + 0.3 * hash(seed, run.length)), 0.0055, { mat: hash(seed, 3) > 0.35 ? LINEN : DIRTY, inner: DIRTY, seed: seed++, fray: 0.45 }); run = []; out = []; };
      for (let i = 0; i <= n; i++) {
        const t = i / n, th = sgn * t * turns * Math.PI * 2 + ph, c = add(l.a, mul(d, t * L * 0.98 + 0.01));
        const rad = add(mul(e1, Math.cos(th)), mul(e2, Math.sin(th))), gap = noise(t * 7 + seed, pass * 3, 0.5) > 0.42;
        if (gap) { flush(); continue; }
        // laid on the limb's own skin, the second pass over the first
        const [sp, nn] = onSurface(surf, add(c, mul(rad, l.r(t))));
        run.push(add(sp, mul(nn, 0.0045 + pass * 0.0045 + 0.002 * noise(t * 20, seed, 1)))); out.push(nn);
      }
      flush();
    }
    // loose ends: strips coming off the wrap and hanging (the view poses them with the limb), frayed at the tip
    const ends = trunk ? 3 : 1;
    for (let k = 0; k < ends; k++) {
      const t0 = trunk ? 0.15 + 0.3 * k : 0.7 + 0.25 * hash(seed, 9), th = hash(seed, 7) * 6.28, c = add(l.a, mul(d, t0 * L)), rad = add(mul(e1, Math.cos(th)), mul(e2, Math.sin(th)));
      const start = add(onSurface(surf, add(c, mul(rad, l.r(t0))))[0], mul(rad, 0.008)), long = 0.14 + 0.2 * hash(seed, 5), pts: V3[] = [], out: V3[] = [];
      for (let i = 0; i <= 10; i++) { const s = i / 10; pts.push(add(add(start, mul(rad, 0.03 * Math.sin(s * 2) + 0.01 * s)), [0.01 * Math.sin(s * 9 + k), -long * s, 0.008 * Math.cos(s * 7)])); out.push(rad); }
      const v0 = vcount(loose);
      bandMesh(loose, pts, out, s => (trunk ? 0.04 : 0.03) * (1 - 0.55 * s), 0.004, { mat: LINEN, inner: DIRTY, seed: seed++, fray: 0.7 });
      const bone = l.bone; skinBy(loose, v0, p => { const s = Math.min(1, Math.max(0, (start[1] - p[1]) / long)); return [[B[bone], 1 - 0.4 * s], ...(l.next ? [[B[l.next], 0.4 * s] as [number, number]] : [])]; });
    }
  }
  // the head: bound round and round, crossing over the crown, the eyes and the mouth covered; a slit of dark where the jaw has dropped
  const hc: V3 = [0, 1.875, 0.015], headSurf = surfOf(['head']);
  for (let k = 0; k < 7; k++) {
    const tilt = -0.5 + k * 0.17, pts: V3[] = [], out: V3[] = [];
    for (let i = 0; i <= 28; i++) {
      const a = i / 28 * Math.PI * 2 * 0.92 + k, r: V3 = [Math.sin(a), Math.sin(tilt) * Math.cos(a) * 0.9 + (k - 3) * 0.06, Math.cos(a) * Math.cos(tilt)];
      const rn = norm(r), [sp, nn] = onSurface(headSurf, add(hc, [rn[0] * 0.075, rn[1] * 0.095, rn[2] * 0.09]));
      if (sp[1] < 1.8 && sp[2] > 0.03) continue;
      pts.push(add(sp, mul(nn, 0.004 + 0.003 * (k % 2)))); out.push(nn);
    }
    if (pts.length > 4) bandMesh(wrap, pts, out, () => 0.034, 0.005, { mat: k % 3 ? LINEN : DIRTY, inner: DIRTY, seed: seed++, fray: 0.4 });
  }
  skinBySegs(wrap, 0, sg.filter(s => !/claw|toe/.test(HANGED_FRAME[s.bone].name)), 0.012);

  // ---- the hands: long fingers, black nails (rigid on the claw bone, which curls them)
  const fing = emptyMesh(), nails = emptyMesh();
  for (const [S, sd] of [['L', 1], ['R', -1]] as const) {
    const kn = P('claw.' + S), wr = P('hand.' + S), dn = norm(sub(kn, wr)), palm: V3 = [-sd, 0, 0.2];
    for (let i = 0; i < 5; i++) {
      const thumb = i === 4, z = thumb ? 0.03 : (i - 1.5) * 0.016, ln = thumb ? 0.08 : [0.13, 0.15, 0.145, 0.12][i];
      const st: V3 = thumb ? add(mix3(wr, kn, 0.3), [-0.004 * sd, 0, 0.022]) : add(kn, [0, 0, z]);
      let p = st, dd = thumb ? norm(add(dn, [-0.25 * sd, 0, 0.6])) : norm(add(dn, [0, 0, z * 1.4]));
      const pts: V3[] = [];
      for (let k = 0; k <= 9; k++) { pts.push(p); dd = norm(add(dd, mul(palm, k < 3 ? 0.02 : 0.09))); p = add(p, mul(dd, ln / 9)); }
      const v0 = vcount(fing);
      tubeMesh(fing, pts, t => 0.0085 * (1 - 0.3 * t) * (1 + 0.25 * Math.max(0, Math.cos(t * Math.PI * 2.6))), { mat: SKIN, sides: 6, point: false });
      skinBy(fing, v0, () => [[B[(thumb ? 'hand.' : 'claw.') + S], 1]]);
      const tp = pts[pts.length - 1], c1 = add(tp, mul(norm(add(dd, mul(palm, 0.4))), 0.024)), n0 = vcount(nails);
      tubeMesh(nails, [add(tp, mul(dd, -0.008)), tp, c1], t => 0.0066 * (1 - 0.7 * t), { mat: NAIL, sides: 5, flat: 0.7, side: palm });
      skinBy(nails, n0, () => [[B[(thumb ? 'hand.' : 'claw.') + S], 1]]);
    }
  }

  // ---- the noose: three twisted strands round the neck, the hangman's coils at the knot, and the cut rope standing up out of it
  const rope = emptyMesh();
  const strand3 = (path: V3[], R: number, twist: number) => {
    for (let s = 0; s < 3; s++) {
      const pts: V3[] = [];
      for (let i = 0; i < path.length; i++) {
        const dA = norm(sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)])), e1 = norm(cross(dA, Math.abs(dA[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), e2 = cross(dA, e1);
        const th = i * twist + s * 2.094;
        pts.push(add(path[i], add(mul(e1, Math.cos(th) * R * 0.55), mul(e2, Math.sin(th) * R * 0.55))));
      }
      tubeMesh(rope, pts, () => R * 0.6, { mat: ROPE, sides: 5, point: false, capStart: true, cv: (_t, a) => 0.5 + 0.1 * Math.cos(a) });
    }
  };
  const loop: V3[] = [];
  for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2 + 0.9, y = 1.745 + 0.02 * Math.cos(a - 0.9); loop.push([Math.sin(a) * 0.052, y, -0.004 + Math.cos(a) * 0.046]); }
  strand3(loop, 0.012, 0.55);
  // the coils of the knot, wound round the standing part
  const kb = add(KNOT, [0, -0.04, 0]), coil: V3[] = [];
  for (let i = 0; i <= 60; i++) { const s = i / 60, a = s * Math.PI * 2 * 6; coil.push(add(kb, [Math.cos(a) * 0.017, s * 0.085, Math.sin(a) * 0.017])); }
  tubeMesh(rope, coil, () => 0.0075, { mat: ROPE, sides: 5, point: false, capStart: true });
  // the standing part: up from the knot (the view carries it on to the root), its strands opened where it was cut
  const up: V3[] = []; for (let i = 0; i <= 12; i++) up.push(add(kb, [0.004 * Math.sin(i), i * 0.02, 0]));
  strand3(up, 0.012, 0.6);
  skinBy(rope, 0, p => { const k = sstep(1.78, 1.84, p[1]); return [[B.neck, 1 - k * 0.5], [B.head, k * 0.5]] as W; });

  ao([wrap, loose, fing, nails, rope], samples, 0.07);
  return lods([
    { m: vs.mesh, t: [8000, 2400, 1500] }, { m: vm.mesh, t: [80, 40, 0] },
    { m: wrap, t: [9000, 2100, 1200] }, { m: loose, t: [1e6, 1e6, 120] },
    { m: fing, t: [1e6, 560, 0] }, { m: nails, t: [1e6, 1e6, 0] }, { m: rope, t: [1e6, 520, 200] },
  ]);
}

/** A polyline tube as a distance field. */
function tubeSdf(pts: V3[], rad: (t: number) => number): ReturnType<typeof cone> {
  const n = pts.length - 1, sg = pts.slice(1).map((b, i) => cone(pts[i], b, rad(i / n), rad((i + 1) / n)));
  let c: V3 = [0, 0, 0]; for (const p of pts) c = add(c, mul(p, 1 / pts.length));
  const r = Math.max(...pts.map(p => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]))) + rad(0);
  return [(x, y, z) => { let d = 1e9; for (const s of sg) { const v = s[0](x, y, z); if (v < d) d = v; } return d; }, c, r];
}
