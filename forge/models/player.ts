// The Pyrekeeper.
import { HUMAN, boneIndex, ARM_DIR } from '../../src/anim/skeletons.ts';
import { CLOTHS, clothWeights } from '../../src/anim/cloth.ts';
import { Field, add, any, ball, belly, box, clamp, cone, cross, curve, dot, ell, fbm, lerp3, mix, mul, noise, norm, ridged, sstep, sub, tube, type Shape, type V3 } from '../sdf.ts';
import { bakeAO, decimate, merge, meshField, type Baked, type Mesh } from '../mesher.ts';
import { sheet } from '../sheet.ts';

const b = boneIndex(HUMAN), at = (n: string) => HUMAN[b[n]].pos as V3;
const SIDES = [['L', 1], ['R', -1]] as const;
const mir = (p: V3, s: number): V3 => [p[0] * s, p[1], p[2]];
const D = ARM_DIR as V3;

/** Overlapping bandage ridges around the segment a->b. */
function bands(a: V3, c: V3, pitch: number, depth: number, slant: number) {
  const ax = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], L = Math.hypot(...ax), d = ax.map(v => v / L) as V3;
  return (x: number, y: number, z: number) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2], t = px * d[0] + py * d[1] + pz * d[2];
    const qx = px - d[0] * t, qz = pz - d[2] * t, an = Math.atan2(qz, qx);
    const u = t / pitch + Math.sin(an + t * 9) * slant + an / (Math.PI * 2) + 0.18 * noise(x * 30, y * 30, z * 30), f = u - Math.floor(u);
    return depth * (f * 0.9 - (f > 0.86 ? (f - 0.86) / 0.14 : 0));
  };
}

/** Signed distance to a closed 2D polygon, negative inside. */
function sdPoly(P: [number, number][], x: number, y: number) {
  let d = Infinity, s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [ax, ay] = P[j], [bx, by] = P[i], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay;
    const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)), dx = wx - ex * t, dy = wy - ey * t;
    d = Math.min(d, dx * dx + dy * dy);
    const c1 = y >= ay, c2 = y < by, c3 = ex * wy > ey * wx;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
  }
  return s * Math.sqrt(d);
}

/** The hood: a cloth shell standing off the skull, cut open at the face with a rolled hem, falling loose behind and onto the mantle. */
function hood(F: (k: number, voxel: number, mat: number, tris: number) => Field) {
  const h = F(0.02, 0.0034, 46, 6500); h.bone = b.head;
  // the outer volume: over the skull, the brim carried forward over the brow, the back falling loose from the crown, the sides and throat down to the shoulders
  h.put(ell([0, 1.7, -0.006], [0.102, 0.116, 0.124]));
  h.put(ell([0, 1.738, 0.066], [0.106, 0.066, 0.088], [-0.22, 0, 0]), { k: 0.05 });
  h.put(cone([0, 1.765, -0.07], [0, 1.775, -0.14], 0.056, 0.03), { k: 0.07 });
  h.put(ell([0, 1.55, -0.145], [0.1, 0.18, 0.04], [0.3, 0, 0]), { k: 0.04, bone: b.neck });
  for (const [, s] of SIDES) h.put(cone([0.098 * s, 1.655, 0.03], [0.128 * s, 1.5, -0.025], 0.036, 0.058), { k: 0.05, bone: b.neck });
  h.put(cone([0, 1.585, 0.0], [0, 1.48, -0.022], 0.104, 0.142), { k: 0.045, bone: b.neck });
  h.put(cone([0, 1.5, -0.02], [0, 1.465, -0.03], 0.118, 0.128), { k: 0, bone: b.chest }); // inside the cowl: only ties the hem to the chest
  // the hem: dipping to a soft point between the shoulder blades and a shallow V at the breast, uneven with the folds
  h.put(any((x, y, z) => { const c = z / (Math.hypot(x, z) || 1); return 1.468 - 0.07 * sstep(-0.35, -1, c) ** 1.5 - 0.022 * sstep(0.5, 1, c) + 0.012 * noise(x * 14, 3, z * 14) + 0.007 * Math.sin(Math.atan2(x, z) * 7) - y; }), { op: 'int', k: 0.004, bone: b.chest });
  // hollow it round the head and neck
  h.put(ell([0, 1.688, 0.006], [0.09, 0.115, 0.117]), { op: 'sub', k: 0.02 });
  h.put(cone([0, 1.6, 0.0], [0, 1.44, -0.02], 0.074, 0.09), { op: 'sub', k: 0.02, bone: b.neck });
  // the lower drape is a thin layer lying on the mantle, its hem open underneath
  const outer = h.prims.slice(0, 7);
  h.put(any((x, y, z) => Math.max(h.raw(x, y, z, outer) + 0.016, y - 1.545)), { op: 'sub', k: 0.02, bone: b.chest });
  // the face opening: an arched oval, a little pointed at the brow
  const N = 44, open: [number, number][] = [];
  for (let i = 0; i < N; i++) {
    const t = i / N * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    open.push([0.097 * s * (1 - 0.24 * Math.max(0, c) ** 2) * (c < 0 ? 1 - 0.22 * c * c : 1), 1.662 + (c > 0 ? 0.084 : 0.106) * c]);
  }
  // the hem rolls round the opening, sitting on the front of the cloth wherever the cut meets it
  const rim: V3[] = open.map(([x, y]) => {
    let z = 0.32; while (z > -0.05 && h.raw(x, y, z, h.prims) > 0) z -= 0.0015;
    const l = Math.hypot(x, y - 1.662) || 1;
    return [x + x / l * 0.004, y + (y - 1.662) / l * 0.004, z - 0.008] as V3;
  });
  rim.push(rim[0]);
  h.put(any((x, y, z) => Math.max(sdPoly(open, x, y), -z), [0, 1.66, 0.1], 0.2), { op: 'sub', k: 0.008 });
  h.put(tube(rim, t => 0.0125 + 0.0025 * Math.sin(t * Math.PI * 10) + 0.003 * Math.max(0, Math.cos(t * Math.PI * 2 + Math.PI)) ** 4), { k: 0.012 });
  // big slack folds laid on the cloth: from each temple back and down to the nape, and from the crown point down the back
  const C: V3 = [0, 1.69, -0.01], onCloth = (d: V3): V3 => {
    const l = Math.hypot(...d), u = d.map(v => v / l) as V3; let inside = false;
    for (let t = 0; t < 0.3; t += 0.001) { const p = add(C, mul(u, t)); if (h.raw(p[0], p[1], p[2], h.prims) < 0) inside = true; else if (inside) return add(C, mul(u, t - 0.006)); }
    return add(C, mul(u, 0.12));
  };
  const fold = (ds: V3[], r: number) => h.put(tube(curve(ds.map(onCloth), 16), t => r * Math.sin(Math.PI * (0.08 + 0.84 * t)) ** 0.7), { k: 0.022 });
  for (const [, s] of SIDES) {
    fold([[0.62 * s, 0.62, 0.42], [0.9 * s, 0.35, -0.05], [0.8 * s, -0.05, -0.55], [0.5 * s, -0.55, -0.75]], 0.012);
    fold([[0.75 * s, 0.1, 0.62], [0.95 * s, -0.25, 0.25], [0.85 * s, -0.7, -0.1]], 0.01);
    fold([[0.12 * s, 0.75, -0.62], [0.32 * s, 0.25, -0.95], [0.38 * s, -0.3, -0.92], [0.3 * s, -0.75, -0.7]], 0.0115);
  }
  fold([[-0.03, 0.55, -0.85], [0.02, 0.0, -1], [-0.04, -0.6, -0.85]], 0.009);
  h.displace((x, y, z) => {
    // the hem stays smooth
    const keep = z > -0.03 ? Math.max(sstep(0.006, 0.04, sdPoly(open, x, y)), sstep(0.03, -0.03, z)) : 1;
    // folds hang from the crown: taut on top, deepening down the back and sides, a sharp crease and a round ridge
    const a = Math.atan2(x, -z - 0.03), fall = sstep(1.85, 1.68, y);
    const u = a * 3.6 + 1.3 * noise(x * 7, y * 3, z * 7) + Math.sign(a) * (1.74 - y) * 5;
    const fold = (1 - Math.abs(Math.sin(u))) ** 2 * fall * (0.55 + 0.45 * noise(a * 2, y * 9, 1));
    // the cloth gathers in soft sagging rings under the chin
    const w = (y - 1.1 * x * x - 0.2 * z * z) * 58 + 1.4 * noise(x * 10, y * 6, z * 10);
    const ring = (1 - Math.abs(Math.sin(w))) ** 2 * sstep(1.6, 1.52, y) * sstep(-0.3, 0.5, z / (Math.hypot(x, z) || 1));
    // a sewn seam from brow to nape: a groove with the stitched ridge in it
    const ax = Math.abs(x), seam = (sstep(0.009, 0.004, ax) - 1.6 * sstep(0.0035, 0.0, ax)) * sstep(1.58, 1.66, y) * sstep(0.13, 0.09, z);
    // creases cut in only as far as the cloth is thick; the rest of the fold stands out as a ridge
    const d = keep * (0.02 * fold + 0.009 * ring - 0.012);
    return Math.min(d, mix(0.0025, 0.006, sstep(1.54, 1.6, y))) + 0.0025 * seam + 0.0012 * noise(x * 60, y * 60, z * 60);
  }, 0.022);
  return h;
}

export async function player(): Promise<Mesh> {
  const parts: [Field, number, number, number][] = []; // field, voxel, mat, tris
  const F = (k: number, voxel: number, mat: number, tris: number) => { const f = new Field(k); parts.push([f, voxel, mat, tris]); return f; };

  // ---- head: no face to see, only the dark inside the hood, a brow shelf and two deep sockets
  const head = F(0.02, 0.003, 43, 1600); head.bone = b.head;
  head.put(ell([0, 1.69, 0.0], [0.074, 0.098, 0.094])).put(ell([0, 1.64, 0.04], [0.058, 0.085, 0.06]), { k: 0.04 });
  head.put(cone([-0.046, 1.684, 0.082], [0.046, 1.684, 0.082], 0.012, 0.012), { k: 0.014 });
  for (const [, s] of SIDES) head.put(ell([0.031 * s, 1.668, 0.094], [0.02, 0.011, 0.014], [0, 0, 0.3 * s]), { op: 'sub', k: 0.01 });
  head.put(cone([0, 1.6, 0.0], [0, 1.47, -0.02], 0.052, 0.06), { bone: b.neck });
  // two embers set deep in the sockets, slanted down toward the nose
  const eyes = F(0, 0.0011, 44, 500); eyes.bone = b.head;
  for (const [, s] of SIDES) eyes.put(ell([0.029 * s, 1.667, 0.082], [0.0085, 0.0028, 0.004], [0, 0, 0.32 * s]), { mask: 1 });

  // ---- half-mask of black iron from the bridge of the nose to under the chin, riveted at the cheek, slotted to breathe
  const mask = F(0.004, 0.0021, 45, 2400); mask.bone = b.head;
  {
    const form = new Field(0.04); form.put(ell([0, 1.69, 0.0], [0.074, 0.098, 0.094])).put(ell([0, 1.64, 0.04], [0.058, 0.085, 0.06]));
    form.put(cone([0, 1.66, 0.09], [0, 1.632, 0.104], 0.01, 0.016), { k: 0.03 }); // the nose under the iron
    mask.put(any((x, y, z) => {
      const sh = Math.abs(form.raw(x, y, z, form.prims) - 0.009) - 0.0032;
      const top = y - (1.657 - 0.34 * Math.abs(x) + 0.0 * x), bot = 1.566 - y + 0.25 * Math.max(0, -z), back = -0.012 - z;
      return Math.max(sh, top, bot, back);
    }, [0, 1.62, 0.04], 0.12));
    for (const [, s] of SIDES) for (const [x, y] of [[0.055, 1.632], [0.058, 1.593]]) {
      let z = 0.15; while (z > 0 && mask.raw(x * s, y, z, mask.prims) > 0) z -= 0.001;
      mask.put(ball([x * s, y, z - 0.001], 0.0042), { k: 0.002 });
    }
    mask.displace((x, y, z) => {
      const ax = Math.abs(x), keel = -0.0018 * sstep(0.006, 0.0015, ax) * sstep(0.02, 0.06, z);
      const v = (y - 1.586) / 0.011, f = v - Math.floor(v), slot = v > 0 && v < 2 ? 0.0045 * sstep(0.28, 0.12, Math.abs(f - 0.5)) * sstep(0.01, 0.014, ax) * sstep(0.042, 0.036, ax) : 0;
      return keel + slot + 0.0006 * noise(x * 90, y * 90, z * 90);
    }, 0.005);
  }

  const hoodF = hood(F);

  // shoulder mantle
  const mantle = F(0.03, 0.0045, 46, 3600); mantle.bone = b.chest;
  mantle.put(ell([0, 1.425, -0.02], [0.205, 0.105, 0.14])).put(cone([0, 1.5, -0.02], [0, 1.4, -0.02], 0.1, 0.15), { k: 0.06 });
  for (const [S, s] of SIDES) mantle.put(ell(mir([0.18, 1.425, -0.015], s), [0.082, 0.085, 0.088]), { bone: b['upperArm.' + S], k: 0.05 }).put(ball(mir([0.11, 1.45, -0.01], s), 0.085), { bone: b['clav.' + S], k: 0.05 });
  mantle.put(any((x, y, z) => (1.345 + 0.022 * noise(x * 16, 2, z * 16) + 0.012 * noise(x * 50, 5, z * 50) + (z > 0 ? 0.03 : -0.03) - 0.05 * Math.abs(x) - y) * 0.8), { op: 'int', k: 0.006 });
  mantle.displace((x, y, z) => { const a = Math.atan2(x, z + 0.02), t = sstep(1.5, 1.38, y); return -0.011 * t * ridged(a * 3.2 + noise(x * 5, y * 5, z * 5) * 0.5, y * 2.2, 1, 2) + 0.007 * t + 0.0015 * noise(x * 60, y * 60, z * 60); }, 0.012);

  // ---- torso tunic, sleeves
  const tunic = F(0.05, 0.005, 48, 5000); tunic.bone = b.chest;
  tunic.put(ell([0, 1.33, -0.005], [0.158, 0.17, 0.115])).put(ell([0, 1.2, -0.005], [0.136, 0.16, 0.1]), { bone: b.spine2 }).put(ell([0, 1.1, 0], [0.13, 0.13, 0.1]), { bone: b.spine1 }).put(ell([0, 0.98, -0.005], [0.158, 0.125, 0.12]), { bone: b.hips });
  for (const [S, s] of SIDES) {
    tunic.put(ell(mir([0.068, 1.36, 0.07], s), [0.08, 0.06, 0.04], [0.2, 0, 0]), { k: 0.05 }).put(ell(mir([0.09, 1.3, -0.07], s), [0.075, 0.12, 0.045]), { k: 0.05 });
    const u = mir(at('upperArm.L'), s), e = mir(at('foreArm.L'), s);
    tunic.put(ball(add(u, [0.004 * s, -0.004, 0]), 0.067), { bone: b['upperArm.' + S] });
    tunic.put(belly(u, lerp3(u, e, 0.97), 0.058, 0.064, 0.05, 0.4), { bone: b['upperArm.' + S], k: 0.04 });
    tunic.put(cone(lerp3(u, e, 0.9), add(e, mul(mir(D, s), 0.035)), 0.05, 0.048), { bone: b['foreArm.' + S], k: 0.02 });
  }
  const slv = SIDES.map(([, s]) => bands(mir(at('upperArm.L'), s), mir(at('foreArm.L'), s), 0.026, -0.0032, 0.35));
  tunic.displace((x, y, z) => {
    const ax = Math.abs(x);
    if (ax > 0.2) return slv[x > 0 ? 0 : 1](x, y, z) - 0.002 * ridged(x * 25, y * 25, z * 25, 2);
    const wr = (y + x * (z > 0 ? 0.42 : -0.42)) * 24 + noise(x * 8, y * 8, z * 8) * 0.8, edge = 0.0045 * (wr - Math.floor(wr)) * sstep(1.12, 1.2, y);
    const folds = 0.0075 * ridged(x * 6 + y * 4, y * 13 - x * 6, z * 6, 2) * (0.5 + sstep(1.28, 1.08, y));
    return -folds - edge + 0.004 + 0.0015 * noise(x * 40, y * 40, z * 40);
  }, 0.012);

  // ---- hardened leather cuirass over the wraps
  const cui = F(0.012, 0.0038, 47, 6000); cui.bone = b.chest;
  cui.put(ell([0, 1.3, -0.003], [0.163, 0.17, 0.124])).put(ell([0, 1.18, -0.003], [0.147, 0.15, 0.112]), { bone: b.spine2, k: 0.06 }).put(ell([0, 1.09, 0], [0.139, 0.1, 0.11]), { bone: b.spine1, k: 0.05 });
  for (const [, s] of SIDES) cui.put(ell(mir([0.064, 1.335, 0.076], s), [0.076, 0.062, 0.045], [0.2, 0, 0]), { k: 0.04 }).put(ell(mir([0.205, 1.4, -0.005], s), [0.09, 0.13, 0.1]), { op: 'sub', k: 0.02 });
  cui.put(any((x, y, z) => Math.max(y - (z > 0 ? 1.405 : 1.47) + 1.1 * x * x, 1.045 - y)), { op: 'int', k: 0.01 });
  cui.displace((x, y, z) => {
    // overlapping lames below the breast: each one swells to a hard lip that stands proud of the next
    const v = (1.36 - y) / 0.062, f = v - Math.floor(v), lame = y < 1.25 ? 0.0045 - 0.008 * sstep(0, 1, f) ** 0.7 + 0.003 * sstep(0.93, 1, f) : 0, seam = 0.004 * sstep(0.006, 0.002, Math.abs(x)) * (z > 0 ? 1 : 0);
    const st = 0.0028 * sstep(0.55, 0.9, Math.cos(x * 260)) * sstep(0.12, 0.06, Math.abs(f - 0.8)) * (y < 1.25 ? 1 : 0);
    return lame + seam - st + 0.0022 * fbm(x * 26, y * 26, z * 26, 3);
  }, 0.011);

  // ---- burnt forearms and hands, closed on a grip
  const arms = F(0.016, 0.0032, 1, 7000);
  for (const [S, s] of SIDES) {
    const e = mir(at('foreArm.L'), s), w = mir(at('hand.L'), s), d = mir(D, s), n: V3 = [-0.766 * s, -0.643, 0];
    arms.bone = b['foreArm.' + S];
    const P = (al: number, nn: number, zz: number, o: V3 = w): V3 => [o[0] + d[0] * al + n[0] * nn, o[1] + d[1] * al + n[1] * nn, o[2] + zz];
    arms.put(cone(e, w, 0.036, 0.024)).put(belly(P(-0.02, 0.012, 0.012, e), P(-0.04, 0.004, 0.008), 0.02, 0.041, 0.014, 0.28)).put(belly(P(0, -0.014, 0.008, e), P(-0.06, -0.004, 0), 0.018, 0.035, 0.013, 0.3)).put(belly(P(-0.03, -0.004, 0.026, e), P(-0.05, 0.0, 0.02), 0.014, 0.03, 0.01, 0.25));
    arms.bone = b['hand.' + S];
    arms.put(ell(P(0.012, 0, 0), [0.025, 0.021, 0.028]), { k: 0.02 }).put(ell(P(0.05, -0.002, 0.004), [0.034, 0.02, 0.038]), { k: 0.02 });
    arms.put(cone(P(0.02, 0, 0.016), P(0.085, -0.004, 0.026), 0.018, 0.016)).put(cone(P(0.02, 0, -0.012), P(0.082, -0.004, -0.028), 0.018, 0.015)).put(cone(P(0.03, 0, 0), P(0.085, -0.004, 0), 0.019, 0.016));
    for (let i = 0; i < 4; i++) {
      const z = 0.031 - i * 0.021, r = [0.0105, 0.011, 0.0105, 0.0092][i], L = [0.94, 1, 0.95, 0.82][i];
      const k0 = P(0.088 - (i === 3 ? 0.006 : 0), -0.006, z), k1 = P(0.118 * L + 0.003, 0.008, z * 1.04), k2 = P(0.108 * L, 0.044, z * 1.04), k3 = P(0.078, 0.052, z);
      arms.put(cone(k0, k1, r * 1.1, r), { k: 0.007 }).put(ball(k0, r * 1.18), { k: 0.01 }).put(cone(k1, k2, r, r * 0.92), { k: 0.005 }).put(cone(k2, k3, r * 0.92, r * 0.8), { k: 0.005 });
    }
    const t0 = P(0.03, 0.014, 0.03), t1 = P(0.062, 0.032, 0.05), t2 = P(0.092, 0.052, 0.034);
    arms.put(cone(t0, t1, 0.017, 0.0125), { k: 0.012 }).put(cone(t1, t2, 0.012, 0.0095), { k: 0.005 });
  }
  arms.displace((x, y, z) => { const c = ridged(x * 26, y * 26, z * 26, 2); return 0.0028 * sstep(0.6, 0.74, c) - 0.0014 * fbm(x * 50, y * 50, z * 50, 2); }, 0.004);

  // ---- trousers
  const legs = F(0.04, 0.005, 5, 3600);
  for (const [S, s] of SIDES) {
    const h = mir(at('thigh.L'), s), k = mir(at('shin.L'), s), f = mir(at('foot.L'), s);
    legs.bone = b['thigh.' + S];
    legs.put(cone(add(h, [0, -0.02, 0]), k, 0.093, 0.064)).put(belly(add(h, [0.01 * s, -0.04, 0.03]), add(k, [0, 0.06, 0.016]), 0.05, 0.072, 0.045, 0.45)).put(belly(add(h, [0, -0.06, -0.035]), add(k, [0, 0.05, -0.015]), 0.05, 0.066, 0.04, 0.45));
    legs.bone = b['shin.' + S];
    legs.put(ell(add(k, [0, 0, 0.006]), [0.062, 0.07, 0.066])).put(cone(k, lerp3(k, f, 0.8), 0.066, 0.056), { k: 0.03 }).put(ell(lerp3(k, f, 0.8), [0.058, 0.04, 0.058]), { k: 0.03 });
  }
  legs.put(ell([0, 0.94, -0.01], [0.15, 0.1, 0.115]), { bone: b.hips });
  legs.displace((x, y, z) => { const t = sstep(0.6, 0.42, y); return -0.012 * ridged(x * 7, y * (9 + t * 9) + x * 5, z * 7, 2) * (0.6 + t) + 0.008 + 0.0015 * noise(x * 50, y * 50, z * 50); }, 0.014);

  // ---- shin wraps
  const shins = F(0.02, 0.004, 48, 3200);
  const sb = SIDES.map(([, s]) => bands(mir(at('shin.L'), s), mir(at('foot.L'), s), 0.026, -0.0036, 0.35));
  for (const [S, s] of SIDES) {
    const k = mir(at('shin.L'), s), f = mir(at('foot.L'), s); shins.bone = b['shin.' + S];
    shins.put(cone(lerp3(k, f, 0.34), lerp3(k, f, 0.84), 0.07, 0.061), { k: 0.01 });
    shins.put(any((x, y) => y - 0.37 - 0.01 * noise(x * 40, 1, 1)), { op: 'int', k: 0.006 });
  }
  shins.displace((x, y, z) => sb[x > 0 ? 0 : 1](x, y, z), 0.008);

  // ---- linen wraps from the elbow down the forearm, loose over the burnt skin
  const wraps = F(0.01, 0.0036, 48, 2000);
  for (const [S, s] of SIDES) {
    const e = mir(at('foreArm.L'), s), d = mir(D, s), bd = bands(e, mir(at('hand.L'), s), 0.022, -0.0034, 0.4), q1 = s > 0 ? 0.085 : 0.075;
    wraps.put(any((x, y, z) => {
      const t = (x - e[0]) * d[0] + (y - e[1]) * d[1] + (z - e[2]) * d[2], r = Math.hypot(x - e[0] - d[0] * t, y - e[1] - d[1] * t, z - e[2] - d[2] * t);
      const end = q1 + 0.008 * noise(x * 50, y * 50, z * 50);
      return Math.max(r - (0.0415 - 0.06 * Math.max(0, t)), 0.01 - t, t - end) + bd(x, y, z);
    }, add(e, mul(d, 0.05)), 0.09), { bone: b['foreArm.' + S] });
  }

  // ---- hard leather: boots, belts, harness, bracer, pouches. Flat-cut, with real thickness and square edges
  const lea = F(0.004, 0.0034, 47, 7800);
  const rbox = (a: number, c: number, e: number, r: number) => Math.hypot(Math.max(a + r, 0), Math.max(c + r, 0), Math.max(e + r, 0)) + Math.min(Math.max(a, c, e) + r, 0) - r;
  /** A flat strap along a polyline lying on the body: `w` half-width across, `th` half-thickness along the outward normal, square-cut ends. */
  const strapS = (ctrl: V3[], out: (p: V3) => V3, w: number, th: number, lift: number): Shape => {
    const pts = ctrl.map(p => add(p, mul(out(p), lift))), n = pts.length - 1;
    const segs = pts.slice(1).map((q, i) => { const a = pts[i], ab = sub(q, a), L = Math.hypot(...ab), t = mul(ab, 1 / L), o = out(lerp3(a, q, 0.5)), nn = norm(sub(o, mul(t, dot(o, t)))); return { a, t, L, nn, bb: cross(t, nn) }; });
    let c: V3 = [0, 0, 0]; for (const p of pts) c = add(c, mul(p, 1 / pts.length));
    return any((x, y, z) => {
      let best = 1e9, d = 1e9;
      segs.forEach((s, i) => {
        const px = x - s.a[0], py = y - s.a[1], pz = z - s.a[2], u = px * s.t[0] + py * s.t[1] + pz * s.t[2], uc = clamp(u, 0, s.L);
        const qx = px - s.t[0] * uc, qy = py - s.t[1] * uc, qz = pz - s.t[2] * uc, dd = qx * qx + qy * qy + qz * qz;
        if (dd >= best) return; best = dd;
        const along = i === 0 && u < 0 ? -u : i === n - 1 && u > s.L ? u - s.L : -1;
        d = rbox(Math.abs(qx * s.nn[0] + qy * s.nn[1] + qz * s.nn[2]) - th, Math.abs(qx * s.bb[0] + qy * s.bb[1] + qz * s.bb[2]) - w, along, 0.0012);
      });
      return d;
    }, c, Math.max(...pts.map(p => Math.hypot(...sub(p, c)))) + w + th);
  };
  /** A belt: a flat band round an ellipse, tilted down to one hip. */
  const belt = (y0: number, rx: number, rz: number, tilt: number, w: number, th: number): Shape => any((x, y, z) => {
    const k = Math.hypot(x / rx, z / rz), rad = (k - 1) * Math.min(rx, rz) * 1.08;
    return rbox(Math.abs(rad) - th, Math.abs(y - y0 - tilt * x / rx) - w, -1, 0.0012);
  }, [0, y0, 0], Math.max(rx, rz) + w + 0.02);
  const torsoOut = (p: V3) => norm([p[0], 0, p[2] + 0.005]);
  for (const [S, s] of SIDES) {
    const f = mir(at('foot.L'), s), t = mir(at('toe.L'), s);
    lea.bone = b['foot.' + S];
    // the boot: shaft with a turned-down cuff, a hard heel and a stacked sole that stands out from the upper
    lea.put(cone(add(f, [0, 0.11, 0]), add(f, [0, -0.02, 0]), 0.056, 0.044), { k: 0.03 }).put(ell(add(f, [0, -0.045, -0.025]), [0.037, 0.045, 0.048]), { k: 0.03 }).put(cone(add(f, [0.003 * s, -0.028, 0.02]), add(t, [0, 0.018, 0]), 0.042, 0.034), { k: 0.04 });
    lea.put(any((x, y, z) => { const r = Math.hypot(x - f[0], z - f[2] - 0.004); return rbox(Math.abs(r - 0.062) - 0.005, Math.abs(y - f[1] - 0.112) - 0.021, -1, 0.0015); }, add(f, [0, 0.112, 0]), 0.09), { k: 0.002 });
    for (let i = 0; i < 2; i++) lea.put(strapS([add(f, [-0.05 * s, 0.045 - i * 0.04, 0.0 + i * 0.03]), add(f, [0, 0.048 - i * 0.04, 0.045 + i * 0.03]), add(f, [0.05 * s, 0.05 - i * 0.04, 0.002 + i * 0.03])], p => norm([p[0] - f[0], 0, p[2] - f[2] + 0.01]), 0.007, 0.0028, 0.004), { k: 0.002 });
    lea.bone = b['toe.' + S];
    lea.put(ell(add(t, [-0.002 * s, 0.006, 0.03]), [0.042, 0.033, 0.062]), { k: 0.03 });
    lea.bone = b['foot.' + S];
    lea.put(box([f[0] + 0.004 * s, 0.012, 0.045], [0.046, 0.012, 0.14], 0.004), { k: 0.003 });
  }
  // the bracer on the sword arm: a hard shell with rolled lips, laced on the inside
  {
    const e = mir(at('foreArm.L'), -1), d = mir(D, -1), wl = Math.hypot(...sub(mir(at('hand.L'), -1), e)), q0 = 0.075, q1 = 0.205;
    lea.put(any((x, y, z) => {
      const t = (x - e[0]) * d[0] + (y - e[1]) * d[1] + (z - e[2]) * d[2], r = Math.hypot(x - e[0] - d[0] * t, y - e[1] - d[1] * t, z - e[2] - d[2] * t);
      const R = 0.036 - 0.016 * Math.min(1, t / wl) + 0.012, lip = 0.0022 * (sstep(q0 + 0.012, q0, t) + sstep(q1 - 0.012, q1, t));
      return rbox(Math.abs(r - R - lip) - 0.0034 - lip, Math.abs(t - (q0 + q1) / 2) - (q1 - q0) / 2, -1, 0.0012);
    }, add(e, mul(d, (q0 + q1) / 2)), 0.1), { bone: b['foreArm.R'] });
  }
  // two straps round each upper arm, cinching the sleeve wraps
  for (const [S, s] of SIDES) {
    const u = mir(at('upperArm.L'), s), e = mir(at('foreArm.L'), s), d = norm(sub(e, u)), L = Math.hypot(...sub(e, u));
    for (const [q, R] of [[0.42, 0.064], [0.66, 0.058]]) lea.put(any((x, y, z) => {
      const t = (x - u[0]) * d[0] + (y - u[1]) * d[1] + (z - u[2]) * d[2], r = Math.hypot(x - u[0] - d[0] * t, y - u[1] - d[1] * t, z - u[2] - d[2] * t);
      return rbox(Math.abs(r - R) - 0.0042, Math.abs(t - q * L) - 0.0085, -1, 0.0012);
    }, lerp3(u, e, q), 0.09), { bone: b['upperArm.' + S] });
  }
  // belts: a broad sword belt and a slung lower one
  lea.put(belt(1.045, 0.146, 0.118, 0.004, 0.019, 0.0045), { bone: b.hips }).put(belt(0.998, 0.162, 0.13, 0.024, 0.012, 0.004), { bone: b.hips });
  // baldric: right shoulder across to the left hip, and round the back
  const har = curve([[-0.11, 1.46, 0.07], [-0.06, 1.38, 0.118], [0.02, 1.26, 0.122], [0.09, 1.14, 0.106], [0.13, 1.06, 0.06]], 24), harB = curve([[-0.11, 1.46, -0.1], [-0.04, 1.34, -0.135], [0.05, 1.2, -0.125], [0.13, 1.06, -0.07]], 24);
  for (const [pts, lo, hi] of [[har, 1.27, 1.47], [har, 1.13, 1.27], [har, 0.9, 1.13], [harB, 1.27, 1.47], [harB, 1.13, 1.27], [harB, 0.9, 1.13]] as const) {
    const seg = pts.filter(p => p[1] >= lo - 0.025 && p[1] <= hi + 0.025);
    if (seg.length > 1) lea.put(strapS(seg, torsoOut, 0.016, 0.0035, 0.004), { bone: lo > 1.2 ? b.chest : lo > 1.1 ? b.spine2 : b.spine1, k: 0.002 });
  }
  lea.put(box([0.12, 0.965, 0.09], [0.034, 0.042, 0.022], 0.004, [0.1, 0.6, 0.08]), { bone: b.hips }).put(box([0.12, 0.995, 0.1], [0.037, 0.012, 0.025], 0.003, [0.1, 0.6, 0.08]), { bone: b.hips, k: 0.002 }).put(box([0.165, 0.955, 0.0], [0.02, 0.05, 0.036], 0.004, [0, 0, 0.1]), { bone: b.hips }).put(box([-0.1, 0.975, -0.11], [0.05, 0.036, 0.026], 0.005, [0, 0.4, 0]), { bone: b.hips });
  // satchel on the left hip with a strapped flap, and the pouch cord
  lea.put(box([0.19, 0.935, 0.0], [0.04, 0.07, 0.07], 0.008, [0, 0.1, 0]), { bone: b.hips, k: 0.004 }).put(box([0.195, 0.982, 0.0], [0.046, 0.02, 0.077], 0.004, [0, 0.1, 0]), { bone: b.hips, k: 0.002 });
  lea.put(box([0.236, 0.93, 0.03], [0.006, 0.045, 0.012], 0.002), { bone: b.hips });
  // stitch grooves a little in from every edge would need the edge distance; a fine grain and a few scuffs instead
  lea.displace((x, y, z) => 0.0011 * fbm(x * 45, y * 45, z * 45, 3) + 0.0009 * sstep(0.62, 0.8, ridged(x * 30, y * 30, z * 30, 2)), 0.0022);

  // ---- burnished black iron: buckles, rings, clasps, rivets
  const met = F(0.002, 0.0022, 45, 3200);
  const onto = (fl: Field, x: number, y: number, z0: number, dz: number) => { let z = z0; for (let i = 0; i < 400 && fl.raw(x, y, z, fl.prims) > 0; i++) z += dz; return z; };
  // square belt buckle with its tongue
  {
    const z = onto(lea, 0, 1.045, 0.25, -0.001) + 0.002;
    met.put(any((x, y, zz) => Math.max(rbox(Math.abs(x) - 0.027, Math.abs(y - 1.045) - 0.025, Math.abs(zz - z) - 0.0035, 0.0012), -rbox(Math.abs(x) - 0.017, Math.abs(y - 1.045) - 0.015, -1, 0.001)), [0, 1.045, z], 0.045), { bone: b.hips });
    met.put(box([0.004, 1.045, z + 0.002], [0.022, 0.0026, 0.0026], 0.001), { bone: b.hips });
    for (const x of [-0.07, -0.11, 0.07, 0.11]) met.put(ball([x, 1.045, onto(lea, x, 1.045, 0.25, -0.001)], 0.0042), { bone: b.hips });
  }
  // the baldric's ring at the breast
  met.put(any((x, y, z) => { const r = Math.hypot(x - 0.02, y - 1.262) - 0.021; return Math.hypot(r, z - 0.142) - 0.0045; }, [0.02, 1.262, 0.142], 0.03), { bone: b.spine2 });
  // a wrist band and rivets on the bracer
  {
    const e = mir(at('foreArm.L'), -1), d = mir(D, -1), wl = Math.hypot(...sub(mir(at('hand.L'), -1), e));
    met.put(any((x, y, z) => {
      const t = (x - e[0]) * d[0] + (y - e[1]) * d[1] + (z - e[2]) * d[2], r = Math.hypot(x - e[0] - d[0] * t, y - e[1] - d[1] * t, z - e[2] - d[2] * t), R = 0.036 - 0.016 * Math.min(1, t / wl) + 0.0175;
      return rbox(Math.abs(r - R) - 0.0028, Math.abs(t - 0.17) - 0.006, -1, 0.001);
    }, add(e, mul(d, 0.17)), 0.08), { bone: b['foreArm.R'] });
  }

  // ---- the cloak clasps: two iron bosses on the mantle, a bar between
  const clasp: V3[] = SIDES.map(([, s]) => { const x = 0.072 * s, y = 1.405; return [x, y, onto(mantle, x, y, 0.3, -0.001) + 0.004] as V3; });
  for (const c of clasp) met.put(any((x, y, z) => { const r = Math.hypot(x - c[0], y - c[1]); return rbox(r - 0.017, Math.abs(z - c[2]) - 0.0045 + 0.004 * sstep(0.008, 0.017, r), -1, 0.0015); }, c, 0.03), { bone: b.chest });
  met.put(cone(add(clasp[0], [0, 0, 0.003]), add(clasp[1], [0, 0, 0.003]), 0.0042, 0.0042), { bone: b.chest });
  const cord = F(0.004, 0.0034, 11, 1500); cord.bone = b.hips;
  for (const [x0, z0, y1, wob] of [[0.07, 0.128, 0.82, 0.01], [0.105, 0.112, 0.78, -0.012], [-0.12, 0.1, 0.84, 0.01]] as const) {
    const cp = curve([[x0, 1.0, z0], [x0 + wob, 0.93, z0 + 0.016], [x0 + wob * 1.6, (1.0 + y1) / 2 - 0.02, z0 + 0.02], [x0 + wob * 0.6, y1, z0 + 0.014]], 14);
    cp.slice(1).forEach((q, i) => cord.put(cone(cp[i], q, 0.0068, 0.0068), { k: 0.003 }));
    cord.put(ball(cp[cp.length - 1], 0.015), { k: 0.004 }).put(ball(add(cp[cp.length - 1], [0, -0.025, 0]), 0.011), { k: 0.004 });
  }
  cord.displace((x, y, z) => 0.0012 * Math.sin((x * 3 + y * 5 + z * 3) * 140), 0.002);

  // ---- iron lamellar: right pauldron, right tasset, chest half-plate, knee
  const iron = F(0.003, 0.0034, 4, 7500);
  const lam = (u: number, v: number, pu: number, pv: number) => { const row = Math.floor(v / pv), a = u / pu + (row & 1) * 0.5, fu = Math.abs(a - Math.floor(a) - 0.5) * 2, fv = v / pv - row; return 0.0035 * sstep(0.8, 0.98, fu) + 0.004 * fv; };
  const binding = F(0, 0.0034, 38, 430);
  for (let i = 0; i < 5; i++) {
    const cen: V3 = [-0.19 - i * 0.021, 1.463 - i * 0.035, -0.016];
    const radius = 0.137 - i * 0.007;
    const bone = i === 0 ? b['clav.R'] : b['upperArm.R'];
    const plate = (rim: boolean) => any((x, y, z) => {
      const dx = x - cen[0], dy = (y - cen[1]) * 1.18, dz = (z - cen[2]) * 0.91;
      const shell = Math.hypot(dx, dy, dz) - radius;
      const edge = -0.72 * dx + 0.62 * dy - 0.017;
      const end = -0.643 * dx - 0.766 * dy - 0.056;
      if (rim) return Math.max(Math.abs(shell - 0.007) - 0.004, Math.abs(edge - 0.007) - 0.007, end);
      return Math.max(Math.abs(shell) - 0.007, -edge, end);
    }, cen, radius * 1.3);
    iron.put(plate(false), { bone });
    if (i === 0) binding.put(plate(true), { bone });
  }
  for (let i = 0; i < 4; i++) {
    const y0 = 0.985 - i * 0.052;
    iron.put(any((x, y, z) => { const a = Math.atan2(-x, z + 0.005), r = Math.hypot(x, z + 0.005), R = 0.153 + i * 0.011 + (y0 - y) * 0.12; return Math.max(Math.abs(r - R) - 0.0085, Math.abs(y - y0) - 0.034, Math.abs(a - 1.45) * 0.15 - 0.105) * 0.85; }, [-0.15, y0, 0], 0.2), { bone: i < 2 ? b.hips : b['thigh.R'] });
  }
  for (const [S, s] of SIDES) { const k = mir(at('shin.L'), s); iron.put(any((x, y, z) => { const q = Math.hypot((x - k[0]) * 1.1, (y - k[1]) * 0.85, z - k[2]); return Math.max(Math.abs(q - 0.077) - 0.0045, k[2] + 0.032 - z); }, k, 0.09), { bone: b['shin.' + S] }); }
  iron.displace((x, y, z) => {
    let p = 0;
    if (x < -0.1 && y > 1.2) p = lam(z + 3, -y * 0.766 + x * -0.643 + 3, 0.03, 0.034); else if (x < -0.1 && y > 0.7 && y < 1.05) p = lam(Math.atan2(-x, z) * 0.16 + 3, 3 - y, 0.028, 0.052);
    return p + 0.0012 * noise(x * 40, y * 40, z * 40);
  }, 0.009);

  // ---- braid
  const hair = F(0.004, 0.0034, 7, 2600);
  const bp = curve([[0, 1.63, -0.1], [0.012, 1.56, -0.155], [0.02, 1.46, -0.168], [0.02, 1.32, -0.165], [0.014, 1.18, -0.152], [0.008, 1.06, -0.145]], 40);
  for (let k = 0; k < 3; k++) {
    const ph = k / 3 * Math.PI * 2, pts = bp.map((p, i) => { const t = i / 40, a = t * 26 + ph, r = 0.013 * (1 - t * 0.55); return [p[0] + Math.sin(a) * r, p[1], p[2] + Math.sin(a * 2) * r * 0.55] as V3; });
    pts.slice(1).forEach((p, i) => { const t = i / 40; hair.put(cone(pts[i], p, 0.0145 * (1 - t * 0.6), 0.0145 * (1 - (i + 1) / 40 * 0.6)), { bone: p[1] > 1.46 ? b.braid1 : p[1] > 1.32 ? b.braid2 : p[1] > 1.18 ? b.braid3 : b.braid4, k: 0.003 }); });
  }
  for (const y of [1.5, 1.12]) hair.put(cone([0.015, y, -0.158], [0.015, y - 0.02, -0.158], 0.02, 0.02), { bone: y > 1.3 ? b.braid1 : b.braid4, k: 0.002 });
  hair.displace((x, y, z) => 0.0013 * Math.sin((x * 9 + z * 5) * 60 + y * 90), 0.002);

  // ---- mesh all solid parts
  const baked: Baked[] = [];
  for (const [f, voxel, mat] of parts) baked.push(meshField(f, { voxel, mat, soft: 0.018, smoothSkin: Math.round(0.03 / voxel) }));
  const samples = baked.map(q => q.sample), out: Mesh[] = [];
  for (let i = 0; i < baked.length; i++) {
    const m = baked[i].mesh; bakeAO(m, samples, 0.16);
    // the inside of the hood takes no light: every face turned toward the head is darkened, deepest behind the brim
    if (parts[i][0] === hoodF) for (let v = 0; v < m.pos.length / 3; v++) {
      const p: V3 = [m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]], n: V3 = [m.nrm[v * 3], m.nrm[v * 3 + 1], m.nrm[v * 3 + 2]];
      const inward = dot(n, norm(sub([0, 1.672, -0.01], p))), deep = sstep(0.16, 0.08, p[2]) * sstep(1.5, 1.56, p[1]);
      m.col[v * 4] *= 1 - 0.94 * sstep(0.05, 0.5, inward) * (0.35 + 0.65 * deep);
    }
    out.push(await decimate(m, parts[i][3]));
  }

  // ---- cloth sheets: tabard front/back and sash tails (simulated at runtime later)
  for (const c of CLOTHS) {
    if (!c.hem) { out.push(sheet(c.at, { nu: c.nu, nv: c.nv, mat: c.mat, inner: c.inner, tatter: c.tatter, seed: c.seed, weights: (u, v) => clothWeights(c, b, u, v) })); continue; }
    const v0 = 1 - c.hem[0];
    if (c.name === 'cape') {
      // Width across the collar and hem for each edge of the inset funeral linen.
      const edges = [[0, 0], [0.40, 0.58], [0.435, 0.61], [0.81, 0.78], [0.85, 0.805], [0.89, 0.835], [1, 1]];
      const fabrics = [c.mat, 6, 52, 60, 6, c.mat];
      for (let i = 0; i < fabrics.length; i++) {
        const left = edges[i], right = edges[i + 1];
        const atWidth = (u: number, v: number) => mix(mix(left[0], left[1], v), mix(right[0], right[1], v), u);
        const columns = Math.max(2, Math.round(c.nu * Math.max(right[0] - left[0], right[1] - left[1])));
        out.push(sheet((u, v) => c.at(atWidth(u, v), v * v0), {
          nu: columns, nv: Math.round(c.nv * v0), mat: fabrics[i], inner: fabrics[i] === c.mat ? c.inner : fabrics[i],
          weights: (u, v) => clothWeights(c, b, atWidth(u, v), v * v0),
        }));
      }
    } else {
      out.push(sheet((u, v) => c.at(u, v * v0), { nu: c.nu, nv: Math.round(c.nv * v0), mat: c.mat, inner: c.inner, weights: (u, v) => clothWeights(c, b, u, v * v0) }));
    }
    out.push(sheet((u, v) => c.at(u, v0 + v * c.hem![0]), { nu: c.nu, nv: 7, mat: c.hem[1], inner: c.hem[1], tatter: c.tatter * 1.5, seed: c.seed, weights: (u, v) => clothWeights(c, b, u, v0 + v * c.hem![0]) }));
  }
  out.push(sheet((u, v) => { const a = mix(0, Math.PI * 2, u); const k = 1.062 - v * 0.068 + Math.sin(a) * 0.012; return [Math.sin(a) * (0.158 + 0.006 * Math.sin(v * 22 + a * 2)), k, Math.cos(a) * (0.126 + 0.006 * Math.sin(v * 22 + a * 2))] as V3; }, { nu: 48, nv: 10, mat: 6, weights: () => [[b.hips, 1]] }));
  return merge(out);
}
