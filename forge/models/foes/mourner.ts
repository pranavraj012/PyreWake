// The Mourner: a gaunt, stooped body under a heavy funeral shroud of two layers (a mantle over the shoulders and arms, a long robe to the ground that
// drags its torn, ash-black hem), the face hidden but a skull pressing through the cloth that is pulled tight over it, and long bony bare forearms with
// clawed hands coming out from under the mantle. Built on MOURNER_FRAME (its rest is the stoop; metres, faces +Z).
import { boneIndex, MOURNER_FRAME } from '../../../src/anim/skeletons.ts';
import { Field, add, ball, belly, cone, ell, mix, mul, noise, norm, sstep, sub, type V3 } from '../../sdf.ts';
import type { Mesh } from '../../mesher.ts';
import { sheet } from '../../sheet.ts';
import { ao, emptyMesh, hash, lods, segs, skinBy, skinBySegs, tubeMesh, vcount, voxels, type W } from './kit.ts';

const B = boneIndex(MOURNER_FRAME), P = (n: string) => MOURNER_FRAME[B[n]].pos as V3;
const SHROUD = 52, HEM = 53, SKIN = 54, NAIL = 10;

// the skull's own frame: its centre, the way the face looks (forward and down), and its up
const C: V3 = [0, 1.6, 0.31], FW = norm([0, -0.5, 1]), UP = norm([0, 1, 0.5]);
const L = (x: number, y: number, z: number): V3 => add(C, add([x, 0, 0], add(mul(UP, y), mul(FW, z))));

/** The mantle: from the yoke over the shoulders to a torn hem; wide at the sides (the arms are under it), longest at the back. u round, v down. */
function mantle(u: number, v: number): V3 {
  const a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
  const y = mix(1.52, 0.8 + 0.18 * Math.abs(s) - 0.05 * Math.max(0, -c), v);
  const rx = mix(0.13, 0.35, Math.pow(sstep(0, 0.5, v), 0.6)), rz = mix(0.11, 0.26, Math.pow(sstep(0, 0.55, v), 0.6));
  const fold = 1 + Math.pow(v, 0.7) * (0.1 * Math.sin(a * 7 + 0.6) + 0.05 * Math.sin(a * 13 + v * 3) + 0.06 * noise(c * 2 + 3, v * 2, s * 2));
  return [s * rx * fold, y, 0.03 + v * 0.05 + c * rz * fold];
}
/** The robe: from under the mantle to the ground, flaring, its hem trailing behind over the ash. */
function robe(u: number, v: number): V3 {
  const a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), hem = sstep(0.75, 1, v), back = Math.max(0, -c);
  const y = Math.max(0.006, mix(1.3, 0.0, v) + 0.015 * hem * (1 + Math.sin(a * 5)));
  const r = mix(0.17, 0.28, Math.pow(v, 0.8)), fold = 1 + (0.04 + 0.1 * v) * Math.sin(a * 9 + v * 2 + 0.6 * noise(c, v * 2, s)) + 0.06 * v * noise(c * 2.5, v * 3 + 1, s * 2.5);
  return [s * r * fold * 1.05, y, -0.05 + c * r * fold * 0.92 - 0.28 * hem * back * back];
}

export async function mourner(): Promise<Mesh[]> {
  const hood = new Field(0.02), arm = new Field(0.015);
  const put = (f: Field, s: Parameters<Field['put']>[0], bone: string, k = 0.02, op: 'add' | 'sub' = 'add') => f.put(s, { bone: B[bone], k, op });
  // ---- the hood: one solid of cloth pulled over a skull and falling to the shoulders, the hump and the yoke
  // the skull under it, swollen by the cloth's thickness (so its hollows are shallow under the cloth)
  put(hood, ell(L(0, 0.02, -0.02), [0.074, 0.084, 0.098]), 'head', 0.02);
  put(hood, ell(L(0, 0.012, 0.068), [0.07, 0.026, 0.032]), 'head', 0.01); // brow
  for (const sd of [1, -1]) put(hood, ell(L(0.052 * sd, -0.038, 0.06), [0.028, 0.024, 0.034]), 'head', 0.012); // cheekbones
  put(hood, ell(L(0, -0.072, 0.075), [0.045, 0.034, 0.04]), 'head', 0.014); // teeth
  put(hood, ell(L(0, -0.106, 0.055), [0.05, 0.022, 0.046]), 'head', 0.014); // jaw
  for (const sd of [1, -1]) put(hood, ball(L(0.031 * sd, -0.014, 0.112), 0.019), 'head', 0.012, 'sub'); // the eye pits pressing in
  put(hood, ell(L(0, -0.048, 0.118), [0.01, 0.014, 0.014]), 'head', 0.008, 'sub'); // the nose's hole
  put(hood, ell(L(0, -0.088, 0.118), [0.04, 0.007, 0.012]), 'head', 0.006, 'sub'); // the line of the teeth
  // the cloth falls from the back of the skull to the hump, and hangs from the jaw in front of the chest
  put(hood, belly(L(0, 0.0, -0.06), [0, 1.62, -0.06], 0.07, 0.1, 0.12), 'neck', 0.07);
  put(hood, ell([0, 1.62, -0.05], [0.13, 0.08, 0.13]), 'chest', 0.06); // the hump
  put(hood, ell([0, 1.54, 0.02], [0.2, 0.085, 0.15]), 'chest', 0.05); // the shoulders
  put(hood, ell([0, 1.42, 0.03], [0.21, 0.13, 0.17]), 'spine2', 0.05); // the yoke
  for (const sd of [1, -1]) put(hood, belly(L(0.07 * sd, -0.03, -0.04), [0.15 * sd, 1.46, 0.06], 0.025, 0.04, 0.045), 'neck', 0.06); // the veil falling at the sides of the face
  put(hood, belly(L(0, -0.11, 0.03), [0, 1.36, 0.22], 0.05, 0.07, 0.06), 'chest', 0.06); // under the chin, down the breast
  // folds: deep where the cloth falls from the head, none on the face
  hood.displace((x, y, z) => {
    const face = sstep(0.06, 0.02, Math.hypot(x, y - C[1] + 0.02, z - C[2] - 0.05) - 0.07);
    const an = Math.atan2(x, z - 0.05), fall = sstep(1.68, 1.5, y) * (1 - face);
    return -fall * (0.014 * Math.pow(Math.abs(Math.sin(an * 6 + y * 3 + 0.8 * noise(x * 6, y * 3, z * 6))), 3) + 0.006 * Math.abs(noise(x * 16, y * 5, z * 16))) - 0.0025 * Math.abs(noise(x * 60, y * 60, z * 60));
  }, 0.02);

  // ---- the arms: thin upper arms under the cloth; bare forearms of two bones, the elbow's knob, the wrist's; a narrow palm with its knuckles
  for (const [S, sd] of [['L', 1], ['R', -1]] as const) {
    const sh = P('upperArm.' + S), el = P('foreArm.' + S), wr = P('hand.' + S), kn = P('claw.' + S), d = norm(sub(wr, el)), side: V3 = [sd, 0, 0];
    put(arm, cone(sh, el, 0.036, 0.026), 'upperArm.' + S, 0.02);
    put(arm, ball(add(el, [0, 0.005, -0.012]), 0.025), 'foreArm.' + S, 0.014);
    put(arm, cone(add(el, mul(side, 0.008)), add(wr, add(mul(side, 0.009), [0, 0, -0.006])), 0.019, 0.012), 'foreArm.' + S, 0.008); // ulna
    put(arm, cone(add(el, [0, -0.03, 0.012]), add(wr, add(mul(side, -0.006), [0, 0, 0.008])), 0.016, 0.014), 'foreArm.' + S, 0.008); // radius
    put(arm, belly(add(el, [0, -0.02, 0]), add(el, add(mul(d, 0.17), [0, 0, 0.004])), 0.018, 0.024, 0.014), 'foreArm.' + S, 0.02); // the last of the flesh
    put(arm, ball(add(wr, mul(side, 0.011)), 0.014), 'hand.' + S, 0.006); // the wrist's knob
    put(arm, ell(mix3(wr, kn, 0.5), [0.012, 0.05, 0.028], [0.25, 0, 0]), 'hand.' + S, 0.012); // palm, edge on
    for (let i = 0; i < 4; i++) put(arm, ball(add(kn, [0, 0.004, (i - 1.5) * 0.017]), 0.0105), 'hand.' + S, 0.006); // knuckles
  }
  arm.displace((x, y, z) => -0.0016 * Math.abs(noise(x * 90, y * 90, z * 90)) - 0.001 * Math.abs(noise(x * 260, y * 40, z * 260)), 0.003);

  const [vh, va] = voxels([[hood, 0.0042, SHROUD, 0.04], [arm, 0.0026, SKIN, 0.012]]);
  // the hood's weights: smooth the face onto the head, the drape between head and chest
  const all = segs(MOURNER_FRAME, MOURNER_FRAME.map(d => d.name), { 'claw.L': add(P('claw.L'), [0.01, -0.16, 0.04]), 'claw.R': add(P('claw.R'), [-0.01, -0.16, 0.04]), head: L(0, 0, 0.12) });

  // ---- the fingers: long, three-jointed, hooked; black claws. Rigid on the claw bone (it curls them); the thumb on the hand
  const fing = emptyMesh(), nails = emptyMesh();
  for (const [S, sd] of [['L', 1], ['R', -1]] as const) {
    const kn = P('claw.' + S), wr = P('hand.' + S), dn = norm(sub(kn, wr)), palm: V3 = [-sd, 0, 0.15];
    for (let i = 0; i < 5; i++) {
      const thumb = i === 4, z = thumb ? 0.03 : (i - 1.5) * 0.017, len = thumb ? 0.085 : [0.13, 0.15, 0.145, 0.12][i];
      const st: V3 = thumb ? add(mix3(wr, kn, 0.3), [-0.004 * sd, 0, 0.024]) : add(kn, [0, 0.0, z]);
      const dir = thumb ? norm(add(dn, [-0.25 * sd, 0, 0.6])) : norm(add(dn, [0, 0, z * 1.6]));
      const pts: V3[] = []; let p = st, dd = dir;
      for (let k = 0; k <= 9; k++) { pts.push(p); const seg = len / 9; dd = norm(add(dd, mul(palm, k < 3 ? 0.03 : 0.12))); p = add(p, mul(dd, seg)); }
      const v0 = vcount(fing);
      tubeMesh(fing, pts, t => 0.0095 * (1 - 0.35 * t) * (1 + 0.22 * Math.max(0, Math.cos(t * Math.PI * 2.6)) ), { mat: SKIN, sides: 6, point: false, cv: (t, a) => 0.5 + 0.12 * Math.cos(t * Math.PI * 5.2) * Math.max(0, Math.cos(a)) });
      skinBy(fing, v0, () => [[B[(thumb ? 'hand.' : 'claw.') + S], 1]]);
      // the claw: a hooked black nail from the last joint
      const tp = pts[pts.length - 1], cd = norm(add(dd, mul(palm, 0.5))), c1 = add(tp, mul(cd, 0.028)), c2 = add(c1, mul(norm(add(cd, mul(palm, 0.9))), 0.026));
      const n0 = vcount(nails);
      tubeMesh(nails, [add(tp, mul(dd, -0.01)), tp, c1, c2], t => 0.0078 * (1 - 0.8 * t), { mat: NAIL, sides: 5, flat: 0.7, side: palm, cv: () => 0.6 });
      skinBy(nails, n0, () => [[B[(thumb ? 'hand.' : 'claw.') + S], 1]]);
    }
  }

  // ---- the shroud's sheets: the mantle (its sides go with the arms beneath it), the robe (its skirt with the legs), loose strips
  const armW = (u: number, v: number): W => {
    const a = u * Math.PI * 2, s = Math.sin(a), side = s > 0 ? 'L' : 'R', k = sstep(0.4, 0.95, Math.abs(s)) * sstep(0.1, 0.6, v) * 0.6, top = 1 - sstep(0.0, 0.35, v);
    return [[B['upperArm.' + side], k], [B.chest, (1 - k) * (0.4 + 0.6 * top)], [B.spine2, (1 - k) * (0.6 - 0.6 * top)]];
  };
  const robeW = (u: number, v: number): W => {
    const a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), side = s > 0 ? 'L' : 'R', leg = sstep(0.25, 0.8, v) * (0.2 + 0.3 * Math.abs(s) + 0.1 * Math.max(0, c)), low = sstep(0.55, 1, v) * Math.max(0, c);
    return [[B.spine1, (1 - sstep(0, 0.3, v)) * 0.8], [B.hips, 0.6], [B['thigh.' + side], leg * (1 - low * 0.6)], [B['shin.' + side], leg * low * 0.8]];
  };
  const mant = sheet(mantle, { nu: 52, nv: 20, mat: SHROUD, inner: HEM, tatter: 0.26, seed: 5, weights: armW });
  const robeTop = sheet((u, v) => robe(u, v * 0.86), { nu: 52, nv: 20, mat: SHROUD, inner: HEM, seed: 7, weights: (u, v) => robeW(u, v * 0.86) });
  const robeHem = sheet((u, v) => robe(u, 0.86 + v * 0.14), { nu: 52, nv: 5, mat: HEM, inner: HEM, tatter: 0.55, seed: 9, weights: (u, v) => robeW(u, 0.86 + v * 0.14) });
  // the sleeves: wide, torn, from the shoulder to halfway down the forearm; they go up with the arm, so a raised arm is a tall pale shape
  const sleeves: Mesh[] = [];
  for (const [S, sd] of [['L', 1], ['R', -1]] as const) {
    const sh = add(P('upperArm.' + S), [-0.03 * sd, 0.03, -0.01]), el = P('foreArm.' + S), wr = P('hand.' + S), end = mix3(el, wr, 0.5);
    const d1 = norm(sub(el, sh)), n1 = norm([d1[1], -d1[0], 0]), n2: V3 = [0, 0, 1];
    sleeves.push(sheet((u, v) => {
      const a = u * Math.PI * 2, c = v < 0.6 ? mix3(sh, el, v / 0.6) : mix3(el, end, (v - 0.6) / 0.4), r = 0.075 + 0.075 * Math.pow(v, 1.4);
      const f = 1 + 0.12 * Math.sin(a * 5 + v * 4) * v, sag = 0.05 * v * v;
      return add(add(c, add(mul(n1, Math.cos(a) * r * f), mul(n2, Math.sin(a) * r * f * 0.9))), [0, -sag, -sag * 0.6]);
    }, { nu: 22, nv: 12, mat: SHROUD, inner: HEM, tatter: 0.34, seed: sd > 0 ? 31 : 37, weights: (_u, v) => { const k = sstep(0.45, 0.75, v); return [[B['upperArm.' + S], 1 - k], [B['foreArm.' + S], k]]; } }));
  }
  // loose strips of shroud hanging from the mantle's edge and the shoulders
  const strips: Mesh[] = [];
  for (let i = 0; i < 7; i++) {
    const a = [0.5, 1.3, 2.1, 2.9, 3.6, 4.4, 5.5][i] + 0.2 * hash(i, 3), top = mantle(a / (Math.PI * 2), 0.82), len = 0.22 + 0.3 * hash(i, 5), w = 0.035 + 0.035 * hash(i, 7);
    const t1 = norm([Math.cos(a), 0, -Math.sin(a)]), out = norm([Math.sin(a), 0, Math.cos(a)]);
    const wts = armW(a / (Math.PI * 2), 0.9);
    strips.push(sheet((u, v) => add(add(top, mul(t1, (u - 0.5) * w * (1 - 0.4 * v))), add([0, -len * v, 0], mul(out, 0.012 + 0.03 * v * v + 0.006 * Math.sin(v * 9 + i)))), { nu: 2, nv: 9, mat: SHROUD, inner: HEM, tatter: 0.4, seed: 20 + i, weights: () => wts }));
  }

  // AO: the cloth and the arms shade each other; the sheets darken under the hood (they have no field of their own)
  const samples = [vh.sample, va.sample];
  ao([fing, nails], samples, 0.05);
  ao([mant, robeTop, robeHem, ...strips, ...sleeves], samples, 0.14);
  // the robe darkens under the mantle, and the mantle on its inside
  for (const m of [robeTop, robeHem]) for (let v = 0; v < m.col.length / 4; v++) { const y = m.pos[v * 3 + 1]; m.col[v * 4] *= mix(0.45, 1, sstep(1.05, 0.8, y)); }
  void all; void skinBySegs;

  return lods([
    { m: vh.mesh, t: [5200, 1900, 1100] }, { m: va.mesh, t: [2600, 800, 400] },
    { m: fing, t: [1e6, 520, 0] }, { m: nails, t: [1e6, 1e6, 0] },
    { m: mant, t: [1e6, 1300, 800] }, { m: robeTop, t: [1e6, 950, 600] }, { m: robeHem, t: [1e6, 500, 250] },
    ...strips.map(m => ({ m, t: [1e6, 60, 0] as [number, number, number] })),
    ...sleeves.map(m => ({ m, t: [1e6, 420, 200] as [number, number, number] })),
  ]);
}
const mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
