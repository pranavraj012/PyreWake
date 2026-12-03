// The people of the Ashfields, on their own frames (src/anim/peopleFrames.ts), skinned, each baked [full, lo, xs] like the foes:
// - Ammaji, the Ash-Reader: a small old widow sitting cross-legged on a mat, her white sari gone grey with ash pulled over her head, a lined face
//   with deep-set half-shut eyes and three stripes of ash on the brow, thin bony forearms, a rosary of dark beads in her hands, a brass bowl of ash
//   and a clay lamp beside her.
// - Lohar the smith: a broad, heavy-armed man with a belly, bare-chested under a scorched leather apron, an off-white dhoti to the knees, an ochre
//   turban, a thick moustache and short beard, linen wraps on his forearms, an iron kada, his hammer in his right fist.
// Skin, cloth masses and faces are distance fields (the voxel mesher); everything thin (fingers, beads, straps, the pallu's edge, the turban's
// windings, the hammer) is explicit geometry, so nothing thin turns to clay.
import { AMMAJI_FRAME, LOHAR_FRAME } from '../../../src/anim/peopleFrames.ts';
import { boneIndex, type BoneDef } from '../../../src/anim/skeletons.ts';
import { Field, add, ball, belly, cone, ell, mix, mul, noise, norm, sstep, sub, type V3 } from '../../sdf.ts';
import type { Mesh } from '../../mesher.ts';
import { sheet } from '../../sheet.ts';
import { ao, bandMesh, emptyMesh, lods, skinBy, tubeMesh, vcount, voxels, type W } from '../foes/kit.ts';

const SKIN = 63, HAIR = 7, BONE = 10, ROPE = 11, RUST = 12, ASHG = 21, CLAY = 25, LINEN = 32, SOOT = 33, COPPER = 38, TIMBER = 41, IRONB = 45, LEATHER = 47, WRAP = 48, HEM = 53, DHOTI = 57, PAGDI = 62, WOOD = 24, EMBER = 44, MAT = 26, DARKSKIN = 63, SCLERA = 64;

type Put = (f: Field, s: Parameters<Field['put']>[0], bone: string, k?: number, op?: 'add' | 'sub') => void;
const putter = (B: Record<string, number>): Put => (f, s, bone, k = 0.02, op = 'add') => { f.put(s, { bone: B[bone], k, op }); };

/** A face, sculpted in its own frame (c the centre of the skull, fw the way it looks, up its up), into `skin`; the eyes into `eye`.
 *  `old`: hollow cheeks, a thin mouth, deep lines on the brow; else a heavy brow and a broad nose. Returns the frame's mapping. */
function face(put: Put, skin: Field, eye: Field, c: V3, fw: V3, up: V3, s: number, old: boolean) {
  const side = norm([up[1] * fw[2] - up[2] * fw[1], up[2] * fw[0] - up[0] * fw[2], up[0] * fw[1] - up[1] * fw[0]]);
  const L = (x: number, y: number, z: number): V3 => add(c, add(mul(side, -x * s), add(mul(up, y * s), mul(fw, z * s))));
  const R = (v: V3): V3 => [v[0] * s, v[1] * s, v[2] * s];
  put(skin, ell(L(0, 0.02, -0.01), R([0.074, 0.088, 0.094])), 'head', 0.02);           // the skull
  put(skin, ell(L(0, -0.04, 0.05), R(old ? [0.064, 0.07, 0.06] : [0.066, 0.074, 0.064])), 'head', 0.025); // the face's mass
  put(skin, ell(L(0, 0.016, 0.083), R(old ? [0.057, 0.012, 0.02] : [0.062, 0.017, 0.024])), 'head', 0.012); // the brow
  for (const sd of [1, -1]) {
    put(skin, ball(L(0.031 * sd, -0.002, 0.094), 0.018 * s), 'head', 0.012, 'sub');         // the eye socket
    put(eye, ball(L(0.031 * sd, -0.004, 0.08), 0.0112 * s), 'head', 0.002);                // the eyeball, set deep
    // the lids: heavy and half shut on the old woman, a hooded upper lid on the smith
    put(skin, ell(L(0.031 * sd, old ? 0.0005 : 0.0025, 0.087), R([0.017, old ? 0.0105 : 0.0085, 0.0095])), 'head', 0.004);
    put(skin, ell(L(0.031 * sd, -0.015, 0.09), R([0.015, 0.005, 0.008])), 'head', 0.004);
    put(skin, ell(L(0.047 * sd, -0.026, 0.072), R(old ? [0.02, 0.013, 0.02] : [0.024, 0.016, 0.022])), 'head', 0.012); // cheekbone
    if (old) put(skin, ell(L(0.046 * sd, -0.062, 0.068), R([0.019, 0.026, 0.018])), 'head', 0.018, 'sub');           // the hollow under it
    put(skin, cone(L(0.058 * sd, -0.02, 0.0), L(0.025 * sd, -0.097, 0.07), (old ? 0.012 : 0.019) * s, 0.016 * s), 'head', 0.018); // the jaw
    put(skin, ell(L(0.017 * sd, -0.052, 0.104), R([0.011, 0.0085, 0.011])), 'head', 0.006);                         // the nose's wing
    put(skin, ell(L(0.024 * sd, -0.066, 0.1), R([0.0035, 0.014, 0.006])), 'head', 0.004, 'sub');                     // the fold beside the mouth
    put(skin, ell(L(0.072 * sd, -0.01, -0.005), R([0.008, 0.022, 0.014])), 'head', 0.006);                           // the ear
  }
  put(skin, cone(L(0, -0.004, 0.098), L(0, -0.043, 0.116), (old ? 0.007 : 0.0095) * s, (old ? 0.01 : 0.014) * s), 'head', 0.008); // the nose's bridge
  put(skin, ball(L(0, -0.046, 0.112), (old ? 0.0115 : 0.0145) * s), 'head', 0.007);                                   // its tip
  for (const sd of [1, -1]) put(skin, ball(L(0.008 * sd, -0.056, 0.111), 0.0042 * s), 'head', 0.002, 'sub');           // nostrils
  put(skin, ell(L(0, -0.077, 0.097), R(old ? [0.021, 0.0055, 0.011] : [0.025, 0.009, 0.013])), 'head', 0.006);        // lips
  put(skin, ell(L(0, -0.078, 0.107), R([0.022, 0.0022, 0.01])), 'head', 0.002, 'sub');                               // the mouth's line
  put(skin, ball(L(0, -0.103, 0.083), (old ? 0.017 : 0.021) * s), 'head', 0.014);                                     // chin
  return L;
}

/** Rest positions by bone name. */
const at = (F: BoneDef[], B: Record<string, number>) => (n: string) => F[B[n]].pos as V3;

/** Four fingers and a thumb on a hand, curled (0 open, 1 a fist), as tubes skinned to `bone` (the thumb to the hand). */
function fingers(m: Mesh, wr: V3, kn: V3, palmN: V3, side: number, curl: number, r0: number, bone: number, thumbBone: number, mat: number, len = 1) {
  const dn = norm(sub(kn, wr)), across = norm([dn[1] * palmN[2] - dn[2] * palmN[1], dn[2] * palmN[0] - dn[0] * palmN[2], dn[0] * palmN[1] - dn[1] * palmN[0]]);
  for (let i = 0; i < 5; i++) {
    const thumb = i === 4, off = thumb ? 0 : (i - 1.5) * r0 * 2.15, L = (thumb ? 0.055 : [0.075, 0.085, 0.08, 0.065][i]) * len;
    let p: V3 = thumb ? add(mix3(wr, kn, 0.35), add(mul(across, -side * r0 * 3.2), mul(palmN, r0))) : add(kn, mul(across, off * side));
    let d: V3 = thumb ? norm(add(dn, add(mul(across, -side * 0.7), mul(palmN, 0.6)))) : dn;
    const pts: V3[] = [p];
    for (let k = 1; k <= 6; k++) { d = norm(add(d, mul(palmN, curl * (k < 2 ? 0.25 : 0.5)))); p = add(p, mul(d, L / 6)); pts.push(p); }
    const v0 = vcount(m);
    tubeMesh(m, pts, t => r0 * (1 - 0.3 * t) * (1 + 0.15 * Math.max(0, Math.cos(t * Math.PI * 3))), { mat, sides: 6, point: false, capStart: false, cv: (t) => 0.5 + 0.1 * Math.cos(t * Math.PI * 6) });
    skinBy(m, v0, () => [[thumb ? thumbBone : bone, 1]]);
  }
}
const mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

// ============================================================================================ Ammaji
export async function ammaji(): Promise<[Mesh, Mesh, Mesh]> {
  const F = AMMAJI_FRAME, B = boneIndex(F), P = at(F, B), put = putter(B);
  const skin = new Field(0.015), eye = new Field(0.003), cloth = new Field(0.03), mat = new Field(0.02);
  // the head: bowed forward over the beads
  const HC: V3 = [0, 0.86, 0.15], FW = norm([0, -0.42, 1]), UP = norm([0, 1, 0.42]);
  const L = face(put, skin, eye, HC, FW, UP, 0.94, true);
  skin.displace((x, y, z) => {
    // lines across the brow and crow's feet; fine crumple elsewhere
    const brow = sstep(0.86, 0.9, y) * sstep(0.12, 0.2, z);
    return -0.0009 * Math.abs(Math.sin(y * 900)) * brow - 0.0004 * Math.abs(noise(x * 300, y * 300, z * 300));
  }, 0.0015);
  // the neck, mostly hidden, thin and corded
  put(skin, cone(P('neck'), add(P('head'), [0, 0.02, 0.0]), 0.034, 0.036), 'neck', 0.02);
  // forearms: from under the sari at the elbow to the wrist, bony; the hands
  for (const [S, sd] of [['L', 1], ['R', -1]] as const) {
    const el = P('foreArm.' + S), wr = P('hand.' + S), kn = P('fing.' + S);
    put(skin, cone(mix3(el, wr, 0.25), wr, 0.024, 0.017), 'foreArm.' + S, 0.012);
    put(skin, ball(add(wr, [0.008 * sd, 0.004, 0]), 0.014), 'hand.' + S, 0.006);
    put(skin, ell(mix3(wr, kn, 0.5), [0.026, 0.011, 0.034]), 'hand.' + S, 0.012);
    for (let i = 0; i < 4; i++) put(skin, ball(add(kn, [((i - 1.5) * 0.016) * sd, 0.004, 0]), 0.0085), 'hand.' + S, 0.005);
  }
  // the toes of the left foot, out from under the hem
  for (let i = 0; i < 5; i++) put(skin, ell(add(P('toe.L'), [0.016 * i - 0.03, 0.0, 0.01 - Math.abs(i - 1) * 0.006]), [0.0075, 0.007, 0.014]), 'toe.L', 0.006);
  put(skin, ell(add(P('foot.L'), [-0.05, -0.005, 0.0]), [0.04, 0.022, 0.06], [0, 0.4, 0]), 'foot.L', 0.02);

  // ---- the sari: one heavy cloth over everything, pulled over the head as a hood, open at the face
  const hood = L(0, 0.01, -0.015);
  put(cloth, ell(add(hood, mul(FW, -0.012)), [0.092, 0.104, 0.1]), 'head', 0.025);
  put(cloth, ell(L(0, -0.025, 0.115), [0.074, 0.115, 0.085]), 'head', 0.012, 'sub');                // the opening: the whole face shows, the hood's edge frames it                        // the opening for the face
  put(cloth, belly(L(0, -0.02, -0.06), [0, 0.66, -0.05], 0.09, 0.11, 0.12), 'neck', 0.06);           // down the back of the head to the hump
  put(cloth, ell([0, 0.63, 0.0], [0.19, 0.09, 0.13]), 'chest', 0.06);                                // the shoulders, rounded
  put(cloth, belly([0, 0.3, -0.03], [0, 0.6, 0.02], 0.17, 0.165, 0.15), 'spine2', 0.07);             // the bent back and chest
  put(cloth, ell([0, 0.46, 0.06], [0.15, 0.13, 0.11]), 'chest', 0.06);
  for (const [S] of [['L'], ['R']] as const) {
    put(cloth, cone(P('upperArm.' + S), P('foreArm.' + S), 0.048, 0.042), 'upperArm.' + S, 0.03);   // the sleeves of the drape
    put(cloth, cone(P('foreArm.' + S), mix3(P('foreArm.' + S), P('hand.' + S), 0.3), 0.04, 0.03), 'foreArm.' + S, 0.02);
  }
  // the lap and the crossed legs under the cloth; the knees out to the sides
  put(cloth, ell([0, 0.1, 0.12], [0.36, 0.11, 0.28]), 'hips', 0.08);
  for (const [S, sd] of [['L', 1], ['R', -1]] as const) {
    put(cloth, cone(P('thigh.' + S), P('shin.' + S), 0.085, 0.07), 'thigh.' + S, 0.05);
    put(cloth, cone(P('shin.' + S), P('foot.' + S), 0.065, 0.05), 'shin.' + S, 0.04);
    void sd;
  }
  // folds: deep where the cloth falls from the head and pools on the ground, none on the face's edge
  cloth.displace((x, y, z) => {
    const an = Math.atan2(x, z - 0.05), fall = sstep(0.95, 0.55, y);
    const pool = sstep(0.2, 0.02, y);
    return -fall * (0.012 * Math.pow(Math.abs(Math.sin(an * 7 + y * 6 + 0.9 * noise(x * 5, y * 3, z * 5))), 3)) - pool * 0.01 * Math.abs(Math.sin(x * 40 + z * 23)) - 0.003 * Math.abs(noise(x * 22, y * 22, z * 22));
  }, 0.02);
  // the mat she sits on: woven reed, its edge frayed
  put(mat, ell([0, 0.006, 0.08], [0.62, 0.012, 0.52]), 'hips', 0.01);
  mat.displace((x, _y, z) => 0.002 * Math.sin(x * 160) * Math.sin(z * 9), 0.003);

  const [vs, ve, vc, vm] = voxels([[skin, 0.0028, SKIN, 0.015], [eye, 0.0016, SCLERA, 0.004], [cloth, 0.006, LINEN, 0.04], [mat, 0.012, MAT, 0.02]]);
  // the eyes: dark irises looking down into the lap, within the lids
  const iris = emptyMesh();
  for (const sd of [1, -1]) { const c = L(0.031 * sd, -0.01, 0.0905), v0 = vcount(iris); tubeMesh(iris, [add(c, mul(FW, -0.002)), add(c, mul(FW, 0.0018))], () => 0.0062, { mat: HAIR, sides: 8, point: false, capStart: true }); skinBy(iris, v0, () => [[B.head, 1]]); }

  // ---- explicit: fingers holding the beads, the rosary, the ash on her brow, the pallu's edge, the bowl and the lamp
  const ex = emptyMesh();
  for (const [S, sd] of [['L', 1], ['R', -1]] as const) fingers(ex, P('hand.' + S), P('fing.' + S), norm([-sd * 0.3, -0.3, -0.4]), sd, S === 'R' ? 0.7 : 0.45, 0.0075, B['fing.' + S], B['hand.' + S], SKIN, 0.9);
  // the rosary: 54 beads on a loop, from her right fingers down over the lap and back up into the left hand
  const loop: V3[] = [], kR = P('fing.R'), kL = P('fing.L');
  for (let i = 0; i <= 54; i++) { const t = i / 54, a = t * Math.PI; loop.push([mix(kR[0], kL[0], t) , mix(kR[1], kL[1], t) - Math.sin(a) * 0.12, mix(kR[2], kL[2], t) + Math.sin(a) * 0.05]); }
  tubeMesh(ex, loop, () => 0.0012, { mat: ROPE, sides: 4, point: false });
  { const v0 = vcount(ex); for (let i = 0; i < 54; i += 1) { const p = loop[i]; tubeMesh(ex, [add(p, [-0.004, 0, 0]), add(p, [0.004, 0, 0])], t => 0.0058 * Math.sin(Math.PI * (0.15 + 0.7 * t)), { mat: WOOD, sides: 6, point: false, capStart: true }); }
    skinBy(ex, v0, p => { const k = sstep(kR[0], kL[0], p[0]); return [[B['fing.R'], 1 - k], [B['fing.L'], k], [B.hips, 0.4 * Math.sin(Math.PI * k)]]; }); }
  // three stripes of ash across the brow (tripundra), and a dot of red between the brows
  { const v0 = vcount(ex);
    for (const dy of [0.034, 0.025, 0.016]) { const pts: V3[] = []; for (let i = 0; i <= 8; i++) { const x = -0.032 + i * 0.008; pts.push(L(x, dy + 0.004 * (x * x) * 40, 0.108 - x * x * 3.4)); } tubeMesh(ex, pts, () => 0.0022, { mat: ASHG, sides: 4, flat: 0.35, side: FW, point: false }); }
    skinBy(ex, v0, () => [[B.head, 1]]); }
  // the pallu's edge: the end of the sari hanging from the hood over her right shoulder to the lap, its border darker
  const pallu = sheet((u, v) => {
    const top = L(-0.1, 0.07 - 0.12 * u, -0.06 + 0.1 * u);
    const fall: V3 = [0.04 * v, -0.5 * v, 0.03 + 0.12 * v * (0.5 + u) + 0.015 * Math.sin(u * 9)];
    return add(top, add(fall, [0.01 * Math.sin(v * 7 + u * 3), 0, -0.015 * Math.sin(u * Math.PI) * (1 - v)]));
  }, { nu: 18, nv: 14, mat: LINEN, inner: HEM, tatter: 0.18, seed: 4, weights: (_u, v) => [[B.head, 1 - sstep(0.15, 0.6, v)], [B.chest, sstep(0.15, 0.6, v) * (1 - sstep(0.7, 1, v))], [B.spine2, sstep(0.7, 1, v)]] });
  // the border: a narrow band down the pallu's front edge
  { const v0 = vcount(ex), pts: V3[] = [], outs: V3[] = [];
    for (let i = 0; i <= 14; i++) { const v = i / 14, top = L(-0.1, -0.05, 0.04); pts.push(add(top, [0.04 * v + 0.006 * Math.sin(v * 7), -0.5 * v, 0.03 + 0.18 * v + 0.01])); outs.push(norm([-0.5, 0.2, 1])); }
    bandMesh(ex, pts, outs, () => 0.024, 0.004, { mat: HEM, fray: 0.2 });
    skinBy(ex, v0, p => { const k = sstep(0.75, 0.45, p[1]); return [[B.head, 1 - k], [B.chest, k]]; }); }
  // beside her on the mat: a brass bowl of ash (the Ash-Reader's) and a clay lamp, lit
  { const v0 = vcount(ex), bx = 0.42, bz = 0.22;
    const prof: [number, number][] = [[0.0, 0.0], [0.05, 0.002], [0.08, 0.02], [0.09, 0.05], [0.085, 0.06], [0.078, 0.05]];
    for (let k = 0; k < 28; k++) { const a0 = k / 28 * Math.PI * 2, a1 = (k + 1) / 28 * Math.PI * 2; for (let j = 0; j < prof.length - 1; j++) tubeMesh(ex, [[bx + Math.cos(a0) * prof[j][0], prof[j][1] + 0.012, bz + Math.sin(a0) * prof[j][0]], [bx + Math.cos(a0) * prof[j + 1][0], prof[j + 1][1] + 0.012, bz + Math.sin(a0) * prof[j + 1][0]]], () => 0.006, { mat: COPPER, sides: 3, point: false }); void a1; }
    const lx = 0.36, lz = 0.36;
    tubeMesh(ex, [[lx, 0.012, lz], [lx, 0.03, lz], [lx + 0.05, 0.034, lz]], t => 0.04 * (1 - 0.5 * t), { mat: CLAY, sides: 10, point: false, capStart: true });
    tubeMesh(ex, [[lx + 0.045, 0.034, lz], [lx + 0.05, 0.045, lz]], () => 0.004, { mat: EMBER, sides: 5 });
    skinBy(ex, v0, () => [[B.hips, 1]]); }
  const ashHeap = new Field(0.01); ashHeap.put(ell([0.42, 0.055, 0.22], [0.07, 0.025, 0.07]), { bone: B.hips });
  const [va] = voxels([[ashHeap, 0.006, ASHG, 0.01]]);

  const samples = [vs.sample, vc.sample, vm.sample];
  ao([ex, pallu, iris], samples, 0.05);
  // the cloth darker under the hood and in the lap's folds; the skin of the face shadowed by the hood
  for (let v = 0; v < vs.mesh.pos.length / 3; v++) { const p: V3 = [vs.mesh.pos[v * 3], vs.mesh.pos[v * 3 + 1], vs.mesh.pos[v * 3 + 2]]; if (p[1] > 0.7) vs.mesh.col[v * 4] *= 0.75 + 0.25 * sstep(0.17, 0.25, p[2]); }
  console.log(`  ammaji: skin ${vs.mesh.idx.length / 3}, cloth ${vc.mesh.idx.length / 3}, explicit ${ex.idx.length / 3}`);
  return lods([
    { m: vs.mesh, t: [6000, 2400, 900] }, { m: ve.mesh, t: [400, 160, 0] }, { m: iris, t: [1e6, 1e6, 0] },
    { m: vc.mesh, t: [7000, 2600, 1400] }, { m: vm.mesh, t: [600, 200, 100] }, { m: va.mesh, t: [200, 60, 0] },
    { m: ex, t: [1e6, 2200, 0] }, { m: pallu, t: [1e6, 400, 120] },
  ]);
}

// ============================================================================================ Lohar
export async function lohar(): Promise<[Mesh, Mesh, Mesh]> {
  const F = LOHAR_FRAME, B = boneIndex(F), P = at(F, B), put = putter(B);
  const skin = new Field(0.03), eye = new Field(0.003), hair = new Field(0.01), dhoti = new Field(0.03), turban = new Field(0.02);
  const HC: V3 = [0, 1.72, 0.03], FW: V3 = norm([0, -0.06, 1]), UP: V3 = norm([0, 1, 0.06]);
  const L = face(put, skin, eye, HC, FW, UP, 1.05, false);
  // the neck: thick, the trapezius sloping hard to the shoulders
  put(skin, cone(P('neck'), add(P('head'), [0, 0.03, 0]), 0.065, 0.06), 'neck', 0.03);
  // the torso: a deep chest, heavy pectorals, a hard belly, broad back
  put(skin, ell([0, 1.38, 0.0], [0.2, 0.16, 0.14]), 'chest', 0.05);
  put(skin, belly([0, 1.0, 0.0], [0, 1.3, 0.01], 0.17, 0.19, 0.18), 'spine1', 0.05);
  put(skin, ell([0, 1.1, 0.06], [0.17, 0.15, 0.13]), 'spine1', 0.05); // the belly
  for (const [S, sd] of [['L', 1], ['R', -1]] as const) {
    put(skin, ell([0.095 * sd, 1.41, 0.085], [0.115, 0.06, 0.04], [0, 0, -0.12 * sd]), 'chest', 0.03);    // pectoral: a flat slab
    put(skin, ell([0.12 * sd, 1.38, -0.09], [0.1, 0.13, 0.06]), 'chest', 0.03);                          // shoulder blade
    put(skin, cone([0.06 * sd, 1.56, -0.01], [0.21 * sd, 1.49, -0.01], 0.06, 0.045), 'chest', 0.04);      // trapezius
    const u = P('upperArm.' + S), e = P('foreArm.' + S), w = P('hand.' + S);
    put(skin, ell(add(u, [0.035 * sd, -0.04, 0]), [0.075, 0.1, 0.075]), 'upperArm.' + S, 0.02);          // deltoid
    put(skin, belly(u, e, 0.07, 0.075, 0.058), 'upperArm.' + S, 0.03);
    put(skin, ell(add(mix3(u, e, 0.55), [0, 0, 0.04]), [0.045, 0.08, 0.045]), 'upperArm.' + S, 0.015);   // biceps
    put(skin, belly(e, w, 0.055, 0.06, 0.036, 0.3), 'foreArm.' + S, 0.03);                               // the forearm, heavy from the hammer
    // the hand: a broad fist
    const kn = add(w, mul(norm(sub(w, e)), 0.085));
    put(skin, ell(mix3(w, kn, 0.5), [0.03, 0.05, 0.042]), 'hand.' + S, 0.015);
    for (let i = 0; i < 4; i++) put(skin, ball(add(kn, [0, 0, (i - 1.5) * 0.02]), 0.014), 'hand.' + S, 0.008);
  }
  // the legs below the dhoti: calves, ankles, bare feet with spread toes
  for (const [S, sd] of [['L', 1], ['R', -1]] as const) {
    const k = P('shin.' + S), a = P('foot.' + S), t = P('toe.' + S);
    put(skin, belly(k, a, 0.06, 0.065, 0.04, 0.3), 'shin.' + S, 0.03);
    put(skin, ell(mix3(a, t, 0.45), [0.045, 0.03, 0.09]), 'foot.' + S, 0.02);
    for (let i = 0; i < 5; i++) put(skin, ell(add(t, [((i - 1) * 0.018) * sd, -0.005, 0.03 - Math.abs(i - 1) * 0.008]), [0.009, 0.009, 0.018]), 'toe.' + S, 0.006);
  }
  skin.displace((x, y, z) => -0.0012 * Math.abs(noise(x * 120, y * 120, z * 120)) - 0.0006 * Math.abs(noise(x * 400, y * 400, z * 400)), 0.002);
  // the dhoti: wrapped from the waist to the knees, tucked between the legs, its pleats in front
  put(dhoti, belly([0, 0.86, 0.0], [0, 1.06, 0.01], 0.19, 0.2, 0.185), 'hips', 0.05);
  for (const [S] of [['L'], ['R']] as const) put(dhoti, cone(P('thigh.' + S), mix3(P('thigh.' + S), P('shin.' + S), 1.08), 0.115, 0.09), 'thigh.' + S, 0.05);
  dhoti.displace((x, y, z) => -0.006 * Math.pow(Math.abs(Math.sin(Math.atan2(x, z) * 9 + y * 4)), 2) - 0.002 * Math.abs(noise(x * 30, y * 30, z * 30)), 0.008);
  // the hair: a short thick beard round the jaw, a heavy moustache, the eyebrows
  for (const sd of [1, -1]) {
    put(hair, cone(L(0.058 * sd, -0.02, 0.02), L(0.03 * sd, -0.1, 0.075), 0.012, 0.018), 'head', 0.015);
    put(hair, belly(L(0.003 * sd, -0.064, 0.11), L(0.05 * sd, -0.092, 0.096), 0.006, 0.012, 0.005, 0.35), 'head', 0.006); // moustache
    put(hair, ell(L(0.032 * sd, 0.026, 0.095), [0.022, 0.006, 0.008]), 'head', 0.004);                                     // brow
  }
  put(hair, ell(L(0, -0.112, 0.07), [0.045, 0.03, 0.04]), 'head', 0.02);
  put(skin, ell(L(0, -0.07, 0.1), [0.026, 0.012, 0.016]), 'head', 0.006, 'sub'); // the mouth under the moustache
  hair.displace((x, y, z) => -0.0025 * Math.abs(Math.sin(x * 700 + noise(x * 50, y * 50, z * 50) * 4)), 0.003);
  // the turban: a bound cap over the skull
  put(turban, ell(L(0, 0.06, -0.01), [0.088, 0.07, 0.096]), 'head', 0.02);
  const [vs, ve, vh, vd, vt] = voxels([[skin, 0.0042, DARKSKIN, 0.03], [eye, 0.0018, SCLERA, 0.004], [hair, 0.003, HAIR, 0.01], [dhoti, 0.006, DHOTI, 0.04], [turban, 0.005, PAGDI, 0.02]]);
  const ex = emptyMesh(), hd = (n: string): W => [[B[n], 1]];
  // the turban's windings: a long band wound round, each turn crossing a little higher, the tail down the back
  { const v0 = vcount(ex), pts: V3[] = [], outs: V3[] = [];
    for (let i = 0; i <= 140; i++) { const t = i / 140, a = t * Math.PI * 2 * 4.2, h = 0.0 + t * 0.07 + 0.012 * Math.sin(a * 0.5), r = 0.104 - t * 0.022 + 0.004 * Math.sin(a * 3);
      const tilt = 0.25 * Math.cos(a); pts.push(L(Math.sin(a) * r, h + tilt * 0.06, Math.cos(a) * r * 1.08 - 0.01)); outs.push(norm(sub(pts[pts.length - 1], L(0, h, -0.01)))); }
    bandMesh(ex, pts.map((p, i) => add(p, mul(outs[i], 0.008 + 0.004 * Math.sin(i * 0.9)))), outs, () => 0.03, 0.01, { mat: PAGDI, fray: 0.1, seed: 5 });
    const tail: V3[] = [], tout: V3[] = []; for (let i = 0; i <= 10; i++) { const v = i / 10; tail.push(L(0.02 * Math.sin(v * 4), 0.02 - v * 0.22, -0.1 - v * 0.03)); tout.push([0, 0, -1]); }
    bandMesh(ex, tail, tout, t => 0.05 * (1 - 0.3 * t), 0.005, { mat: PAGDI, fray: 0.4, seed: 6 });
    skinBy(ex, v0, p => p[1] > 1.6 ? hd('head') : [[B.head, 0.5], [B.neck, 0.5]]); }
  // the eyes' irises
  for (const sd of [1, -1]) { const c = L(0.031 * sd, -0.005, 0.0905), v0 = vcount(ex); tubeMesh(ex, [add(c, mul(FW, -0.002)), add(c, mul(FW, 0.0018))], () => 0.0066, { mat: HAIR, sides: 8, point: false, capStart: true }); skinBy(ex, v0, () => hd('head')); }
  // the leather apron: a heavy bib from the chest to the knees, scorched dark at the hem, on a strap round the neck and a cord round the waist
  const apron = sheet((u, v) => {
    const y = mix(1.43, 0.5, v), w = mix(0.15, 0.24, sstep(0, 0.35, v)), x = (u - 0.5) * 2 * w;
    const zc = y > 1.2 ? 0.185 + 0.05 * sstep(1.43, 1.3, y) : y > 0.95 ? 0.245 : 0.235 + 0.05 * (0.95 - y);
    return [x, y, zc - x * x * 1.2 + 0.006 * Math.sin(v * 20 + u * 3)];
  }, { nu: 12, nv: 22, mat: LEATHER, inner: SOOT, tatter: 0.05, seed: 8, weights: (u, v) => {
    const y = mix(1.43, 0.5, v); if (y > 1.25) return [[B.chest, 1]]; if (y > 1.05) return [[B.spine2, 0.6], [B.chest, 0.4]]; if (y > 0.9) return [[B.hips, 0.7], [B.spine1, 0.3]];
    const sd = u > 0.5 ? 'L' : 'R'; return [[B.hips, 0.6], [B['thigh.' + sd], 0.4]]; } });
  { const v0 = vcount(ex), strap: V3[] = [], so: V3[] = [];
    for (let i = 0; i <= 24; i++) { const a = -Math.PI * 0.42 + i / 24 * Math.PI * 1.84 + Math.PI / 2; strap.push([Math.cos(a) * 0.085, 1.53 + 0.035 * Math.sin(a), Math.sin(a) * 0.075 + 0.01]); so.push([Math.cos(a), 0.3, Math.sin(a)]); }
    bandMesh(ex, strap, so, () => 0.022, 0.005, { mat: LEATHER });
    const cord: V3[] = []; for (let i = 0; i <= 32; i++) { const a = i / 32 * Math.PI * 2; cord.push([Math.cos(a) * 0.205, 1.04, Math.sin(a) * 0.19 + 0.012]); }
    tubeMesh(ex, cord, () => 0.006, { mat: ROPE, sides: 5, point: false });
    skinBy(ex, v0, p => p[1] > 1.3 ? [[B.chest, 0.6], [B.neck, 0.4]] : [[B.spine1, 0.5], [B.hips, 0.5]]); }
  // linen wraps on the forearms, an iron kada on the left wrist
  for (const [S, sd] of [['L', 1], ['R', -1]] as const) {
    const e = P('foreArm.' + S), w = P('hand.' + S), v0 = vcount(ex), d = norm(sub(w, e));
    const pts: V3[] = [], outs: V3[] = [];
    for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * Math.PI * 2 * 5, c = mix3(e, w, 0.45 + 0.5 * t), rr = mix(0.05, 0.04, t) + 0.004;
      const u = norm([d[1], -d[0], 0]), vv = norm([d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]);
      const o: V3 = add(mul(u, Math.cos(a)), mul(vv, Math.sin(a))); pts.push(add(c, mul(o, rr))); outs.push(o); }
    bandMesh(ex, pts, outs, () => 0.028, 0.003, { mat: WRAP, fray: 0.15 });
    if (sd > 0) { const ring: V3[] = []; const c = mix3(e, w, 0.97), u = norm([d[1], -d[0], 0]), vv = norm([d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]);
      for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI * 2; ring.push(add(c, add(mul(u, Math.cos(a) * 0.045), mul(vv, Math.sin(a) * 0.045)))); }
      tubeMesh(ex, ring, () => 0.007, { mat: RUST, sides: 6, point: false }); }
    skinBy(ex, v0, () => hd('foreArm.' + S));
  }
  // the hammer in his right fist, its head hanging by his knee: an ash-wood haft, a square iron head with mushroomed faces
  { const v0 = vcount(ex), w = P('hand.R'), grip = add(w, [0, -0.06, 0.02]);
    tubeMesh(ex, [add(grip, [0, 0.09, 0]), add(grip, [0.005, -0.15, 0.01]), add(grip, [0.01, -0.38, 0.02])], t => 0.017 - 0.003 * t, { mat: TIMBER, sides: 8, point: false, capStart: true });
    const h = add(grip, [0.01, -0.42, 0.02]);
    tubeMesh(ex, [add(h, [0, 0, -0.1]), add(h, [0, 0, -0.085]), add(h, [0, 0, 0.085]), add(h, [0, 0, 0.1])], t => (t < 0.1 || t > 0.9 ? 0.052 : 0.046), { mat: IRONB, sides: 4, point: false, capStart: true, flat: 1 });
    skinBy(ex, v0, () => hd('hand.R')); }
  // the fingers round the haft (right) and loose (left)
  fingers(ex, P('hand.R'), add(P('hand.R'), mul(norm(sub(P('hand.R'), P('foreArm.R'))), 0.085)), norm([0.6, 0, 0.3]), -1, 1.0, 0.0105, B['hand.R'], B['hand.R'], DARKSKIN);
  fingers(ex, P('hand.L'), add(P('hand.L'), mul(norm(sub(P('hand.L'), P('foreArm.L'))), 0.085)), norm([-0.6, 0, 0.3]), 1, 0.45, 0.0105, B['hand.L'], B['hand.L'], DARKSKIN);
  const samples = [vs.sample, vd.sample, vt.sample, vh.sample];
  ao([ex, apron], samples, 0.08);
  // soot on the apron's hem and on the dhoti's front: darken by height
  for (let v = 0; v < apron.pos.length / 3; v++) apron.col[v * 4] *= mix(0.55, 1, sstep(0.5, 0.8, apron.pos[v * 3 + 1]));
  void EMBER;
  console.log(`  lohar: skin ${vs.mesh.idx.length / 3}, dhoti ${vd.mesh.idx.length / 3}, explicit ${ex.idx.length / 3}`);
  return lods([
    { m: vs.mesh, t: [9000, 3200, 1500] }, { m: ve.mesh, t: [400, 160, 0] }, { m: vh.mesh, t: [2000, 700, 200] },
    { m: vd.mesh, t: [3000, 1100, 500] }, { m: vt.mesh, t: [800, 300, 120] },
    { m: ex, t: [1e6, 2400, 0] }, { m: apron, t: [1e6, 500, 200] },
  ]);
}
