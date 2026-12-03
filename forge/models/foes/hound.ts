// The Pyre-hound: a starved pariah dog, burnt. Deep keel of a chest with every rib standing out, the waist tucked up to the spine, hip bones and shoulder blades
// under charred hide, sinewy legs with their real joints (elbow, wrist, stifle, hock), toed paws, a long narrow skull with the lips pulled off the teeth,
// erect ears, a thin low tail, and cracks of ember along the ribs, the spine and the legs. Built on HOUND_FRAME (metres; faces +Z).
import { boneIndex, HOUND_FRAME } from '../../../src/anim/skeletons.ts';
import { Field, add, ball, belly, cone, ell, mul, norm, ridged, sstep, sub, noise, type V3 } from '../../sdf.ts';
import type { Mesh } from '../../mesher.ts';
import { ao, emptyMesh, hash, lods, onSurface, segs, skinBy, skinBySegs, tubeMesh, vcount, voxels, type Seg, type TubeOpt } from './kit.ts';

const B = boneIndex(HOUND_FRAME), P = (n: string) => HOUND_FRAME[B[n]].pos as V3;
const HIDE = 51, TOOTH = 10, GUM = 15, EMBER = 22, EYE = 44;

export async function hound(): Promise<Mesh[]> {
  const bd = new Field(0.02), eye = new Field(0.01), mouth = new Field(0.01);
  const put = (s: Parameters<Field['put']>[0], bone: string, k = 0.02, f = bd) => f.put(s, { bone: B[bone], k });
  // ---- the trunk: a deep keel of ribs, a waist tucked to nothing, the pelvis under the hide
  put(ell([0, 0.505, 0.17], [0.083, 0.13, 0.165]), 'chest', 0.03);
  put(ell([0, 0.575, 0.13], [0.078, 0.07, 0.17]), 'chest', 0.03);
  put(ell([0, 0.44, 0.3], [0.05, 0.06, 0.05]), 'chest', 0.03); // the breastbone's point
  put(ell([0, 0.6, 0.24], [0.045, 0.05, 0.1]), 'chest', 0.03); // withers
  put(belly([0, 0.575, 0.02], [0, 0.575, -0.22], 0.05, 0.04, 0.05), 'spine1', 0.035); // the loin, thin
  put(ell([0, 0.555, -0.06], [0.05, 0.045, 0.12]), 'spine1', 0.03); // flank web, tucked up
  put(ell([0, 0.585, -0.3], [0.06, 0.058, 0.09]), 'hips', 0.03);
  for (const sd of [1, -1]) {
    const S = sd > 0 ? 'L' : 'R';
    // ribs: nine hoops down the barrel, sloping back as they fall, standing out of the hide
    for (let i = 0; i < 9; i++) {
      const z0 = 0.29 - i * 0.03, pts: V3[] = [];
      for (let k = 0; k <= 10; k++) {
        const ph = 0.25 + k / 10 * 2.35, zc = z0 - 0.05 * k / 10, rx = 0.083 * (1 - 0.15 * Math.pow(i / 8 - 0.4, 2)), ry = 0.13;
        pts.push([sd * (Math.sin(ph) * rx + 0.004), 0.505 + Math.cos(ph) * ry * (k < 2 ? 1.05 : 1), zc]);
      }
      bd.put(tubeSdf(pts, t => 0.0085 * (1 - 0.3 * t)), { bone: B.chest, k: 0.012 });
    }
    // shoulder blade: a ridge from the withers to the point of the shoulder
    put(belly([0.045 * sd, 0.62, 0.23], [0.075 * sd, 0.46, 0.31], 0.02, 0.03, 0.022), 'chest', 0.02);
    // hip bone points and the seat bones, sharp under the skin
    put(ball([0.058 * sd, 0.625, -0.22], 0.022), 'hips', 0.02); put(ball([0.045 * sd, 0.56, -0.385], 0.02), 'hips', 0.02);
    // ---- the hind leg: a lean thigh and hamstring, the stifle, the gaskin, the hock with its tendon, the long cannon
    const hu = P('hUpper.' + S), hl = P('hLower.' + S), hm = P('hMeta.' + S), hp = P('hPaw.' + S);
    put(belly(hu, hl, 0.045, 0.055, 0.025, 0.4), 'hUpper.' + S, 0.03);
    put(belly([0.055 * sd, 0.57, -0.375], [hl[0], hl[1] - 0.01, hl[2] - 0.065], 0.022, 0.032, 0.016), 'hUpper.' + S, 0.022); // hamstring
    put(ball(hl, 0.02), 'hLower.' + S, 0.015);
    put(belly(hl, hm, 0.02, 0.028, 0.012, 0.3), 'hLower.' + S, 0.015);
    put(cone([hl[0], hl[1] - 0.04, hl[2] - 0.08], [hm[0], hm[1] + 0.005, hm[2] - 0.025], 0.009, 0.007), 'hLower.' + S, 0.01); // Achilles tendon, standing off the bone
    put(ball([hm[0], hm[1], hm[2] - 0.012], 0.016), 'hMeta.' + S, 0.012);
    put(cone(hm, hp, 0.013, 0.011), 'hMeta.' + S, 0.01);
    paw(bd, hp, sd, 'hPaw.' + S, 0.9);
    // ---- the foreleg: the upper arm's muscle, the elbow's point, the straight forearm, the wrist, the pastern
    const fu = P('fUpper.' + S), fl = P('fLower.' + S), fp = P('fPast.' + S), fw = P('fPaw.' + S);
    put(belly(fu, fl, 0.035, 0.042, 0.022), 'fUpper.' + S, 0.025);
    put(ball([fl[0], fl[1] + 0.005, fl[2] - 0.02], 0.019), 'fLower.' + S, 0.012); // the point of the elbow
    put(belly(fl, fp, 0.019, 0.022, 0.012, 0.25), 'fLower.' + S, 0.012);
    put(ball(fp, 0.015), 'fPast.' + S, 0.01);
    put(cone(fp, fw, 0.012, 0.011), 'fPast.' + S, 0.008);
    paw(bd, fw, sd, 'fPaw.' + S, 1);
  }
  // spine: knuckles of bone down the back from the withers to the tail
  for (let z = 0.3; z >= -0.4; z -= 0.032) {
    const y = z > 0.15 ? 0.65 - (z - 0.15) * 0.25 : z > -0.18 ? 0.625 + 0.012 * Math.sin((z + 0.18) * 9) : 0.63 - (z + 0.18) * 0.1;
    put(ell([0, y, z], [0.011, 0.012, 0.012]), z > 0.03 ? 'chest' : z > -0.24 ? 'spine1' : 'hips', 0.012);
  }
  // ---- neck and head: a thin neck, the windpipe under it; a long narrow skull, the crest, the cheek arches, eye pits, a long muzzle with snarl wrinkles
  put(belly([0, 0.6, 0.3], [0, 0.77, 0.47], 0.055, 0.045, 0.036), 'neck', 0.03);
  put(cone([0, 0.56, 0.32], [0, 0.72, 0.49], 0.016, 0.014), 'neck', 0.015);
  put(ell([0, 0.797, 0.51], [0.044, 0.042, 0.06]), 'head', 0.02);
  put(cone([0, 0.835, 0.46], [0, 0.828, 0.55], 0.007, 0.005), 'head', 0.012);
  for (const sd of [1, -1]) {
    put(cone([0.044 * sd, 0.785, 0.5], [0.036 * sd, 0.772, 0.575], 0.011, 0.008), 'head', 0.012); // cheek arch
    bd.put(ball([0.03 * sd, 0.797, 0.562], 0.0135), { bone: B.head, k: 0.006, op: 'sub' }); // eye pit
    eye.put(ell([0.03 * sd, 0.795, 0.56], [0.0085, 0.0075, 0.0075]), { bone: B.head, k: 0.003 });
  }
  put(cone([0, 0.792, 0.56], [0, 0.776, 0.7], 0.026, 0.0145), 'head', 0.02); // the muzzle
  put(ell([0, 0.778, 0.705], [0.013, 0.011, 0.011]), 'head', 0.008); // nose
  for (let i = 0; i < 3; i++) put(cone([-0.02, 0.808 - i * 0.003, 0.6 + i * 0.018], [0.02, 0.808 - i * 0.003, 0.6 + i * 0.018], 0.0045, 0.0045), 'head', 0.006); // snarl wrinkles
  // the lower jaw: two thin rami to the chin, the cheek muscle at the hinge
  for (const sd of [1, -1]) {
    put(cone([0.028 * sd, 0.758, 0.5], [0.009 * sd, 0.738, 0.685], 0.012, 0.008), 'jaw', 0.012);
    put(ell([0.035 * sd, 0.77, 0.51], [0.012, 0.022, 0.025]), 'head', 0.015); // masseter
  }
  // gums and tongue, wet and dark: the lips are burnt off the teeth
  for (const sd of [1, -1]) {
    mouth.put(cone([0.021 * sd, 0.758, 0.56], [0.012 * sd, 0.758, 0.69], 0.006, 0.005), { bone: B.head, k: 0.004 });
    mouth.put(cone([0.019 * sd, 0.744, 0.56], [0.009 * sd, 0.742, 0.68], 0.0055, 0.0045), { bone: B.jaw, k: 0.004 });
  }
  mouth.put(ell([0, 0.748, 0.6], [0.014, 0.006, 0.06]), { bone: B.jaw, k: 0.004 });
  // the tail: thin, hairless, hung low
  bd.put(tubeSdf([P('tail1'), [0, 0.57, -0.47], P('tail2'), P('tail3'), [0, 0.33, -0.63]], t => 0.022 - 0.016 * t), { bone: B.tail2, k: 0.012 });
  // the hide: scarred and cracked, the intercostal hollows deep
  bd.displace((x, y, z) => -0.0022 * ridged(x * 55, y * 55, z * 55, 2) - 0.0012 * Math.abs(noise(x * 140, y * 140, z * 140)), 0.004);

  // ember cracks: the hide split open along the flanks, over the shoulder and the thigh, down the neck and the spine; a groove cut in the hide, fire in the groove.
  // Laid on the surface first (before the grooves are cut), each a jagged line with a fork or two.
  const crack = emptyMesh(), cracks: [V3[], number][] = [];
  const lay = (ctrl: V3[], w: number, seed: number) => {
    const pts: V3[] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, sx = t * (ctrl.length - 1), a = Math.min(Math.floor(sx), ctrl.length - 2), u = sx - a, j = i === 0 || i === 12 ? 0 : 1;
      const q = add(add(ctrl[a], mul(sub(ctrl[a + 1], ctrl[a]), u)), mul([0.012 * (hash(seed, i) - 0.5), 0.014 * (hash(seed + 1, i) - 0.5), 0.014 * (hash(seed + 2, i) - 0.5)], j));
      pts.push(onSurface(bd, q)[0]);
    }
    cracks.push([pts, w]);
    // a fork off the middle
    const m = pts[5 + (seed % 3)], [, n] = onSurface(bd, m), side = norm(sub(pts[8], pts[3])), off = norm(add(mul(side, 0.4), [n[2] * 0.6, -0.8, -n[0] * 0.6]));
    const f: V3[] = []; for (let i = 0; i <= 5; i++) f.push(onSurface(bd, add(m, add(mul(off, 0.012 * i), [0.004 * (hash(seed + 7, i) - 0.5), 0, 0.004 * (hash(seed + 9, i) - 0.5)])))[0]);
    cracks.push([f, w * 0.6]);
  };
  let seed = 3;
  for (const sd of [1, -1]) {
    lay([[0.055 * sd, 0.61, 0.25], [0.078 * sd, 0.55, 0.22], [0.088 * sd, 0.49, 0.2], [0.08 * sd, 0.42, 0.17]], 0.0055, seed++);
    lay([[0.055 * sd, 0.6, 0.1], [0.08 * sd, 0.53, 0.08], [0.085 * sd, 0.46, 0.05]], 0.005, seed++);
    lay([[0.045 * sd, 0.6, -0.04], [0.05 * sd, 0.57, -0.12], [0.056 * sd, 0.6, -0.21]], 0.0045, seed++);
    lay([[0.062 * sd, 0.61, -0.25], [0.085 * sd, 0.52, -0.29], [0.092 * sd, 0.43, -0.26]], 0.005, seed++);
    lay([[0.05 * sd, 0.61, 0.28], [0.07 * sd, 0.53, 0.3], [0.08 * sd, 0.44, 0.29], [0.08 * sd, 0.37, 0.25]], 0.005, seed++);
    lay([[0.032 * sd, 0.66, 0.36], [0.04 * sd, 0.71, 0.41], [0.036 * sd, 0.76, 0.46]], 0.004, seed++);
  }
  lay([[0.004, 0.648, 0.21], [-0.004, 0.636, 0.07], [0.004, 0.628, -0.08], [-0.003, 0.63, -0.22]], 0.0045, seed++);
  for (const [pts, w] of cracks) {
    bd.put(tubeSdf(pts, t => w * (0.4 + 0.6 * Math.sin(Math.PI * t))), { bone: B.chest, k: 0.003, op: 'sub' });
    tubeMesh(crack, pts, t => w * 0.8 * (0.35 + 0.65 * Math.sin(Math.PI * t)), { mat: EMBER, sides: 5, point: false });
  }
  // fire at the back of the throat: the open jaws show it
  const fire = new Field(0.01); fire.put(ell([0, 0.752, 0.56], [0.014, 0.01, 0.03]), { bone: B.head, k: 0.004 });

  const [vb, ve, vm, vf] = voxels([[bd, 0.0032, HIDE, 0.016], [eye, 0.0022, EYE, 0.01], [mouth, 0.0022, GUM, 0.01], [fire, 0.0024, EMBER, 0.01]]);
  // weights of the rib hoops and the tail come from their prims; re-skin the tail by segments for a smooth bend
  const samples = [vb.sample, ve.sample, vm.sample, vf.sample];

  // ---- explicit thin parts: teeth, claws, ears, ember cracks
  const tooth = emptyMesh(), claw = emptyMesh(), ear = emptyMesh();
  /** One tooth, rigid on the skull (up) or the jaw. */
  const fang = (up: boolean, pts: V3[], r: number, o: Partial<TubeOpt> = {}) => { const v0 = vcount(tooth); tubeMesh(tooth, pts, t => r * (1 - 0.75 * t), { mat: TOOTH, sides: 5, capStart: true, ...o }); skinBy(tooth, v0, () => [[up ? B.head : B.jaw, 1]]); };
  for (const sd of [1, -1]) {
    // upper: a long canine, three premolars and the carnassial; lower: a canine and a row; small incisors in front
    fang(true, [[0.0165 * sd, 0.762, 0.665], [0.018 * sd, 0.743, 0.669], [0.017 * sd, 0.724, 0.663]], 0.005);
    fang(false, [[0.0125 * sd, 0.738, 0.663], [0.0138 * sd, 0.755, 0.661], [0.0135 * sd, 0.768, 0.655]], 0.0044);
    for (let i = 0; i < 4; i++) {
      const z = 0.648 - i * 0.022, x = (0.019 + i * 0.0025) * sd, h = i === 3 ? 0.013 : 0.008;
      fang(true, [[x, 0.758, z], [x, 0.758 - h, z - 0.002]], 0.0034, { sides: 4, flat: 0.6, side: [0, 0, 1] });
      fang(false, [[x * 0.92, 0.742, z + 0.006], [x * 0.92, 0.742 + h * 0.8, z + 0.004]], 0.003, { sides: 4, flat: 0.6, side: [0, 0, 1] });
    }
    for (let i = 0; i < 3; i++) { const x = (0.003 + i * 0.0045) * sd; fang(true, [[x, 0.76, 0.694 - i * 0.002], [x, 0.751, 0.696 - i * 0.002]], 0.0022, { sides: 4 }); }
    // ears: pricked, thin, cupped forward, the left one torn
    const base: V3 = [0.034 * sd, 0.828, 0.478], tip: V3 = [0.06 * sd, 0.89, 0.468];
    tubeMesh(ear, [base, add(base, [0.012 * sd, 0.025, 0.002]), add(base, [0.02 * sd, 0.045, -0.002]), tip], t => 0.027 * Math.pow(1 - t, 0.85) * (sd > 0 && t > 0.5 && t < 0.72 ? 0.6 : 1), { mat: HIDE, sides: 8, flat: 0.3, side: [1, 0, 0.3], capStart: true, cv: (_t, a) => Math.sin(a) > 0.3 ? 0.36 : 0.56 });
  }
  // claws: four on each paw, curved, dark
  for (const [nm, sd] of [['fPaw.L', 1], ['fPaw.R', -1], ['hPaw.L', 1], ['hPaw.R', -1]] as const) {
    const c = P(nm), k = nm[0] === 'h' ? 0.9 : 1;
    for (let i = 0; i < 4; i++) {
      const [x, z] = TOES[i], p: V3 = [c[0] + x * sd * k, 0.016, c[2] + (z + 0.012) * k];
      tubeMesh(claw, [p, [p[0], 0.01, p[2] + 0.011], [p[0], 0.002, p[2] + 0.017]], t => 0.0035 * (1 - 0.7 * t), { mat: TOOTH, sides: 4, capStart: true });
    }
  }
  // skin the explicit parts by distance to the frame's bones
  const all = HOUND_FRAME.map(d => d.name);
  const sg: Seg[] = segs(HOUND_FRAME, all, { 'fPaw.L': [0.07, 0.01, 0.33], 'fPaw.R': [-0.07, 0.01, 0.33], 'hPaw.L': [0.075, 0.01, -0.29], 'hPaw.R': [-0.075, 0.01, -0.29], head: [0, 0.78, 0.7], jaw: [0, 0.738, 0.69], tail3: [0, 0.33, -0.63] });
  skinBySegs(ear, 0, sg.filter(s => s.bone === B.head), 0.01);
  skinBySegs(claw, 0, sg.filter(s => /Paw/.test(HOUND_FRAME[s.bone].name)), 0.01);
  skinBySegs(crack, 0, sg.filter(s => !/Paw|jaw|tail3|Past|Meta/.test(HOUND_FRAME[s.bone].name)), 0.02);
  ao([tooth, claw, ear, crack], samples, 0.06);
  for (let v = 0; v < crack.col.length / 4; v++) crack.col[v * 4] = 1;

  return lods([
    { m: vb.mesh, t: [10500, 2800, 2400] }, { m: ve.mesh, t: [120, 60, 0] }, { m: vm.mesh, t: [500, 220, 0] }, { m: vf.mesh, t: [80, 40, 0] },
    { m: tooth, t: [1e6, 1e6, 0] }, { m: claw, t: [1e6, 1e6, 0] }, { m: ear, t: [1e6, 300, 120] }, { m: crack, t: [1e6, 1e6, 0] },
  ]);
}
/** Toe offsets of a paw (x, z from its centre), the two middle toes forward. */
const TOES: [number, number][] = [[-0.022, 0.012], [-0.008, 0.026], [0.008, 0.026], [0.022, 0.012]];
/** A paw: four toes with their pads, the big pad behind, all on the ground. */
function paw(f: Field, c: V3, sd: number, bone: string, k: number) {
  for (const [x, z] of TOES) f.put(ell([c[0] + x * sd * k, 0.014, c[2] + z * k], [0.0105 * k, 0.012, 0.014 * k]), { bone: B[bone], k: 0.006 });
  f.put(ell([c[0], 0.018, c[2] - 0.004], [0.022 * k, 0.016, 0.018 * k]), { bone: B[bone], k: 0.012 });
}
/** The kit's polyline tube as a distance field (kept local: the sdf's own tube is the same). */
function tubeSdf(pts: V3[], rad: (t: number) => number): ReturnType<typeof cone> {
  const n = pts.length - 1, sg = pts.slice(1).map((b, i) => cone(pts[i], b, rad(i / n), rad((i + 1) / n)));
  let c: V3 = [0, 0, 0]; for (const p of pts) c = add(c, mul(p, 1 / pts.length));
  const r = Math.max(...pts.map(p => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]))) + rad(0);
  return [(x, y, z) => { let d = 1e9; for (const s of sg) { const v = s[0](x, y, z); if (v < d) d = v; } return d; }, c, r];
}
