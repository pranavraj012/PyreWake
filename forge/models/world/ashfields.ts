// Region 1 set dressing (the Ashfields): cold pyres, the Great Banyan and its hanging roots, banyan arches over the sunken road, graves and earth heaps, an offering bowl, a cloth pole and its strip, the shrine where the hero rests, and the root gate (closed and open).
// Origins: on the floor at the middle of each piece unless noted. Materials are ids from src/render/mats.ts.
import { Field, any, ball, box, cone, curve, cyl, ell, fbm, mix, noise, ridged, rng, sstep, type V3, add, clamp } from '../../sdf.ts';
import { bakeAO, decimate, merge, meshField, type Baked, type Mesh } from '../../mesher.ts';
import { sheet } from '../../sheet.ts';

// mats
const STONE = 16, BANYAN = 17, SHROUD = 18, CHAR = 19, BONE = 20, ASH = 21, ROPE = 11, IRON = 12, CLAY = 25, MARIGOLD = 6, LEAF = 27, TIMBER = 41, DRY = 24;

const erode = (a: number, seed: number) => (x: number, y: number, z: number) =>
  a * (0.9 * fbm(x * 1.7 + seed, y * 1.7, z * 1.7, 3) + 0.55 * Math.max(0, fbm(x * 5 + seed, y * 5, z * 5, 3) - 0.08) * 3 + 0.12 * noise(x * 24, y * 24, z * 24));

/** [field, voxel, material, triangle budget, optional bounds] */
type Part = [Field, number, number, number, [V3, V3]?];
async function bakeParts(parts: Part[], reach: number): Promise<Mesh> {
  const b: Baked[] = parts.map(([f, voxel, mat, , bounds]) => meshField(f, { voxel, mat, bounds }));
  const s = b.map(q => q.sample), out: Mesh[] = [];
  for (let i = 0; i < b.length; i++) { bakeAO(b[i].mesh, s, reach); out.push(await decimate(b[i].mesh, parts[i][3])); }
  return merge(out);
}

/** A chain of tapered cones along a polyline; rad(t) is the radius from the first point (t = 0) to the last (t = 1). */
function chain(f: Field, pts: V3[], rad: (t: number) => number, k = 0.04): Field {
  const n = pts.length - 1;
  for (let i = 1; i <= n; i++) f.put(cone(pts[i - 1], pts[i], rad((i - 1) / n), rad(i / n)), { k });
  return f;
}
const unit = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ------------------------------------------------------------ cold pyre
/** A cold pyre: a log crib on four corner posts, charred logs heaped on top, ash bed, bones in the ash. variant 0 and 1 stand; 2 has slumped and cracked open. */
export async function coldPyre(variant: 0 | 1 | 2): Promise<Mesh> {
  const r = rng(700 + variant * 53), wood = new Field(0.02), ash = new Field(0.12), bone = new Field(0.01);
  const half = 0.95 + r() * 0.12, H = variant === 1 ? 2.05 : 1.85, collapse = variant === 2, L = variant === 1 ? 9 : 8;
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    const snapped = collapse && sx < 0 && sz > 0;
    wood.put(cone([sx * half, -0.05, sz * half], [sx * half + (collapse ? 0.14 * sz : 0), snapped ? 1.05 : H + 0.3, sz * half], 0.13, 0.11));
  }
  for (let l = 0; l < L; l++) {
    const y0 = 0.12 + l * 0.2, slumped = collapse && l >= 5, slump = slumped ? (l - 4) * 0.13 : 0;
    const along = l % 2 === 0;
    for (let i = 0; i < 4; i++) {
      if (r() < 0.1 && l > 1) continue;
      const o = -0.5 + i * 0.33 + (r() - 0.5) * 0.08, R = 0.095 + r() * 0.03;
      const e = half + 0.22 + r() * 0.12, dz = slumped ? (r() - 0.5) * 0.9 : 0, t = slumped ? (r() - 0.5) * 0.3 : 0;
      const y = y0 - slump + (r() - 0.5) * 0.03, tw = (r() - 0.5) * 0.1;
      if (along) wood.put(cone([-e, y, o + dz], [e, y + t, o + dz + tw], R, R * 0.9));
      else wood.put(cone([o + dz, y, -e], [o + dz + tw, y + t, e], R, R * 0.9));
    }
  }
  // charred logs heaped in the middle, the top of the pyre
  const top = L * 0.2 + 0.06;
  for (let i = 0; i < 7; i++) {
    const a = r() * Math.PI * 2, d = r() * (collapse ? 1.1 : 0.55), c: V3 = [Math.cos(a) * d, top - (collapse ? 0.2 : 0) + r() * 0.25, Math.sin(a) * d];
    const dir = unit([r() - 0.5, (r() - 0.5) * 0.4, r() - 0.5]), R = 0.085 + r() * 0.03;
    wood.put(cone(add(c, [-dir[0] * 0.38, -dir[1] * 0.38, -dir[2] * 0.38]), add(c, [dir[0] * 0.38, dir[1] * 0.38, dir[2] * 0.38]), R, R * 0.8));
  }
  if (collapse) wood.put(cone([half + 0.4, 0.1, -1.2], [half - 0.15, 0.95, 0.3], 0.11, 0.09));
  // ash bed and drifts
  ash.put(ell([0, 0.01, 0], [half + 0.6, 0.1, half + 0.5]), { k: 0.1 }).displace((x, y, z) => 0.05 * fbm(x * 2.2, y * 2, z * 2.2, 4), 0.07);
  for (let i = 0; i < 5; i++) {
    const a = r() * Math.PI * 2, d = 1.5 + r() * 0.9, s = 0.4 + r() * 0.3;
    ash.put(ell([Math.cos(a) * d, 0.02, Math.sin(a) * d], [s, 0.12 + r() * 0.08, s * (0.8 + r() * 0.5)], [0, 0, r() * 3]), { k: 0.2 });
  }
  // bones: a skull and a few long bones in the ash
  const nb = variant === 1 ? 10 : 8;
  for (let i = 0; i < nb; i++) {
    const a = r() * Math.PI * 2, d = 1.7 + r() * 0.9, p: V3 = [Math.cos(a) * d, 0.03, Math.sin(a) * d];
    const q: V3 = add(p, [(r() - 0.5) * 0.5, 0.01, (r() - 0.5) * 0.5]);
    if (i === 0) { bone.put(ball([p[0], 0.1, p[2]], 0.1)).put(ball([p[0] + 0.05, 0.1, p[2] + 0.05], 0.085), { op: 'sub', k: 0.02 }); continue; }
    bone.put(cone(p, q, 0.018, 0.016)).put(ball(p, 0.03)).put(ball(q, 0.028));
  }
  const bb: [V3, V3] = [[-3.2, -0.05, -3.2], [3.2, 0.6, 3.2]];
  // cold timber, not the ember-veined charred wood (mat 19): the pyre is unlit
  return bakeParts([[wood, 0.025, DRY, 2300], [ash, 0.06, ASH, 700], [bone, 0.012, BONE, 500, bb]], 0.4);
}

// ------------------------------------------------------------ the Great Banyan
/** The landmark: a banyan 24 m tall, a crown some 40 m across, a bole fed by buttress strands, limbs that send down aerial roots. Some roots reach the ground as pillars; a few are charred at the tips. Origin at the foot of the bole. */
export async function greatBanyan(): Promise<Mesh> {
  const r = rng(2026), T = new Field(0.3), Lm = new Field(0.2), Rt = new Field(0.1), C = new Field(0.1);
  // bole and buttress strands
  T.put(cone([0, -0.3, 0], [0, 9.6, 0], 2.4, 1.3), { k: 0.5 });
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2 + r() * 0.2, Rr = 2.5 + r() * 1.0;
    chain(T, curve([[Math.cos(a) * Rr * 1.5, -0.3, Math.sin(a) * Rr * 1.5], [Math.cos(a) * Rr * 0.9, 1.6, Math.sin(a) * Rr * 0.9], [Math.cos(a + 0.05) * Rr * 0.7, 4.2, Math.sin(a + 0.05) * Rr * 0.7], [Math.cos(a + 0.1) * Rr * 0.65, 7.4, Math.sin(a + 0.1) * Rr * 0.65], [Math.cos(a + 0.12) * 1.2, 9.4, Math.sin(a + 0.12) * 1.2]], 10), t => 1.15 - 0.55 * t, 0.3);
  }
  // main limbs out of the bole, with sub-limbs; their points are where the aerial roots hang from
  const anchors: V3[] = [];
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2 + (r() - 0.5) * 0.35;
    let p: V3 = [Math.cos(a) * 1.0, 9.0 + r() * 0.6, Math.sin(a) * 1.0], h = a;
    const pts: V3[] = [p], dy = [1.1, 0.7, 0.3, -0.1, -0.35];
    for (let j = 0; j < 5; j++) { h += (r() - 0.5) * 0.22; const s = 3.9 + r() * 0.8; p = add(p, [Math.cos(h) * s, dy[j] * (0.8 + r() * 0.5), Math.sin(h) * s]); pts.push(p); }
    const cv = curve(pts, 16);
    chain(Lm, cv, t => mix(0.95, 0.28, t), 0.3);
    for (let k = 2; k <= 4; k += 2) for (let b = 0; b < 2; b++) {
      const s = cv[k * 3], hh = h + (r() - 0.5) * 1.6;
      const sub = curve([s, add(s, [Math.cos(hh) * 2.2, 0.2, Math.sin(hh) * 2.2]), add(s, [Math.cos(hh) * 4.4, -0.2, Math.sin(hh) * 4.4])], 6);
      chain(Lm, sub, t => mix(0.42, 0.12, t), 0.2); anchors.push(...sub.slice(2));
    }
    anchors.push(...cv.slice(4));
  }
  const roots = anchors.filter(a => Math.hypot(a[0], a[2]) > 6);
  // the crown: a dome and a layered ring of lobes at the limb tips, in their own field so its lumps do not swallow the limbs
  const K = new Field(0.25);
  K.put(ell([0, 13.6, 0], [10.5, 5.6, 10.5]), { k: 1.6 });
  for (let i = 0; i < 26; i++) { // a shell of lobes: the crown rises in the middle and spreads and droops at the rim
    const a = i / 26 * Math.PI * 2 + r() * 0.3, d = 8.5 + r() * 6, rim = Math.min(1, Math.max(0, (d - 8.5) / 6));
    const y = 14.5 - rim * 4.2 + r() * 2.5, s = 2.6 + r() * 1.8;
    K.put(ell([Math.cos(a) * d, y, Math.sin(a) * d], [s * 1.4, s * 0.75, s * 1.3], [r() * 0.4, r() * 6, r() * 0.4]), { k: 1.2 });
  }
  for (let i = 0; i < 7; i++) { // tall lobes over the middle, so the crown is not one flat cloud
    const a = i / 7 * Math.PI * 2 + r() * 0.5, d = 2.5 + r() * 5;
    K.put(ell([Math.cos(a) * d, 17.5 + r() * 2.5, Math.sin(a) * d], [2.4 + r() * 1.2, 2.2 + r() * 1.2, 2.4 + r() * 1.2], [r() * 0.4, r() * 6, r() * 0.4]), { k: 1.2 });
  }
  K.displace((x, y, z) => 0.9 * fbm(x * 0.22, y * 0.22, z * 0.22, 4) + 0.35 * ridged(x * 0.9, y * 0.9, z * 0.9, 3) - 0.2 + 0.03 * noise(x * 4, y * 4, z * 4), 1.6);
  // aerial roots: ropes that hang from the crown, pillars that reach the ground
  for (let i = 0; i < 130; i++) {
    const a = roots[Math.floor(r() * roots.length)];
    const pillar = r() < 0.3, charred = !pillar && r() < 0.08, outward = Math.atan2(a[2], a[0]) + (r() - 0.5) * 0.5;
    const ye = pillar ? 0 : 2.5 + r() * 6.5, dist = pillar ? 0 : 0.6 + r() * 1.2;
    const ctrl: V3[] = [];
    for (let j = 0; j <= 5; j++) {
      const t = j / 5, sway = Math.sin(t * 3 + i) * (pillar ? 0.4 : 0.7);
      ctrl.push([a[0] + Math.cos(outward) * dist * t + sway, mix(a[1], ye, t), a[2] + Math.sin(outward) * dist * t + sway * 0.6]);
    }
    const pts = curve(ctrl, 12);
    const rad = pillar ? (t: number) => mix(0.22, 0.5, t) : (t: number) => mix(0.2 + r() * 0.05, 0.085, t);
    chain(charred ? C : Rt, pts, rad, 0.12);
  }
  return bakeParts([[T, 0.16, BANYAN, 5000], [Lm, 0.2, BANYAN, 5000], [K, 0.25, BANYAN, 7000], [Rt, 0.1, BANYAN, 6500], [C, 0.1, CHAR, 900]], 0.9);
}

// ------------------------------------------------------------ banyan arch
/** Three roots fused into an arch over the sunken road (the road runs along z; the arch spans x, about 7.4 m, 6 m high). Hanging roots (the Hanging Ones wait on them) drop from its crown. variant 1 has a root spiralling one leg and longer ropes. */
export async function banyanArch(variant: 0 | 1): Promise<Mesh> {
  const r = rng(515 + variant * 77), A = new Field(0.05), Q = new Field(0.035);
  const thick = [0.5, 0.34, 0.42];
  for (let i = 0; i < 3; i++) {
    const zo = (i - 1) * 0.4 + (r() - 0.5) * 0.2;
    const pts: V3[] = [];
    for (let k = 0; k <= 28; k++) {
      const s = k / 28, th = Math.PI * s;
      pts.push([-3.7 * Math.cos(th), 6.0 * Math.pow(Math.sin(th), 0.6) - 0.9 * (1 - Math.sin(th)), zo + 0.3 * Math.sin(th * 2 + i * 2) * (variant ? 1.5 : 1)]);
    }
    const rr = thick[i];
    chain(A, pts, t => rr * (0.62 + 0.38 * Math.abs(2 * t - 1)) + 0.04 * Math.sin(t * 17 + i), 0.12);
    // knots where the strands wind past each other
    for (const k of [6, 14, 22]) A.put(ball(pts[k], rr * 0.82 + r() * 0.1), { k: 0.15 });
  }
  // buttress roots that feed the legs into the ground
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    const z = -0.5 + i * 0.5 + (r() - 0.5) * 0.2, x0 = side * 3.7, x1 = side * (3.7 + 1.2 + r() * 0.8);
    chain(A, curve([[x0, 0.5, z], [x0 + side * 0.4, -0.1, z], [x1, -0.25, z + (r() - 0.5) * 0.6]], 6), t => mix(0.3, 0.14, t), 0.1);
  }
  // hanging ropes from the crown
  for (let i = 0; i < (variant ? 12 : 9); i++) {
    const x0 = -2.2 + r() * 4.4, y0 = 4.4 + r() * 1.3, z0 = -0.8 + r() * 1.6, ye = 1.1 + r() * (variant ? 2.6 : 2.0), sw = (r() - 0.5) * 0.4;
    const ctrl: V3[] = [];
    for (let j = 0; j <= 4; j++) { const t = j / 4; ctrl.push([x0 + sw * Math.sin(t * 3 + i), mix(y0, ye, t), z0 + 0.25 * Math.sin(t * 2 + i)]); }
    chain(Q, curve(ctrl, 10), t => mix(0.13, 0.065, t), 0.08);
  }
  if (variant === 1) { // a root spiralling the left leg
    const ctrl: V3[] = [];
    for (let k = 0; k <= 30; k++) { const t = k / 30, ph = t * 6.2; ctrl.push([-3.5 + 0.7 * Math.cos(ph), 0.2 + 3.6 * t, 0.7 * Math.sin(ph)]); }
    chain(Q, ctrl, t => mix(0.14, 0.08, t), 0.06);
  }
  const bb: [V3, V3] = [[-4.4, -1.2, -1.5], [4.4, 6.8, 1.5]];
  return bakeParts([[A, 0.05, BANYAN, 5200, bb], [Q, 0.035, BANYAN, 3200, bb]], 0.5);
}

// ------------------------------------------------------------ graves
/** An open grave cut into the ground: a pit with earth walls, a spoil ridge on one side. variant 0: a skull and bones on the floor, a spade stuck in the spoil. variant 1: a bound shroud bundle and a spade lying on the spoil. */
export async function grave(variant: 0 | 1): Promise<Mesh> {
  const r = rng(88 + variant * 19), E = new Field(0.03), B = new Field(0.012), S = new Field(0.012), W = new Field(0.012);
  const fy = variant ? -0.95 : -1.15, hx = variant ? 0.85 : 0.95, hz = 0.42;
  E.put(box([0, -0.6, 0], [2.2, 0.8, 1.5], 0.42))
    .put(box([0, (fy + 1) / 2, 0], [hx, (1 - fy) / 2, hz], 0.04), { op: 'sub', k: 0.06 })
    .put(box([0, 0.02, 0], [hx + 0.22, 0.2, hz + 0.18], 0.12), { op: 'sub', k: 0.08 }) // the lip of the cut, sloping in
    .put(ell([1.55, 0.02, 0], [0.5, 0.2, 1.2]), { k: 0.12 })
    .displace(erode(0.06, 3), 0.12);
  if (variant === 0) {
    B.put(ball([0.2, fy + 0.12, 0.05], 0.1)).put(ball([0.26, fy + 0.13, 0.12], 0.08), { op: 'sub', k: 0.02 });
    for (let i = 0; i < 4; i++) { const z = -0.2 + i * 0.1; B.put(cone([-0.12, fy + 0.04, z], [0.12, fy + 0.02, z + 0.05], 0.018, 0.016)); }
    B.put(cone([-0.65, fy + 0.04, -0.2], [0.5, fy + 0.04, 0.25], 0.03, 0.025)).put(ball([-0.65, fy + 0.04, -0.2], 0.04)).put(ball([0.5, fy + 0.04, 0.25], 0.04));
    B.put(cone([1.45, 0.25, -0.35], [1.7, 0.2, 0.3], 0.02, 0.018));
  } else {
    S.put(ell([-0.2, fy + 0.14, 0], [0.55, 0.14, 0.22], [0, 0.1, 0.3]), { k: 0.06 }).displace((x, y, z) => 0.012 * ridged(x * 6, y * 6, z * 6, 2), 0.02);
    B.put(ball([0.5, fy + 0.1, 0.12], 0.1)).put(ball([0.56, fy + 0.11, 0.2], 0.08), { op: 'sub', k: 0.02 });
  }
  const spade = (f: Field, shaft: [V3, V3]) => { f.put(cone(shaft[0], shaft[1], 0.028, 0.02)); };
  if (variant === 0) { // spade upright in the spoil
    spade(S, [[1.72, 0.1, 0.5], [1.8, 1.3, 0.6]]);
    W.put(box([1.7, 0.08, 0.5], [0.15, 0.14, 0.012], 0.006, [0, 0, 0.12]), { k: 0.02 });
  } else { // spade lying on the spoil
    spade(S, [[1.2, 0.25, -0.6], [1.9, 0.25, -0.22]]);
    W.put(box([1.98, 0.24, -0.12], [0.15, 0.13, 0.012], 0.006, [0, -0.7, 0]), { k: 0.02 });
  }
  const bb: [V3, V3] = [[-2.4, -1.5, -1.7], [2.4, 1.2, 1.7]];
  return bakeParts([[E, 0.03, ASH, 2000, bb], [B, 0.012, BONE, 450, bb], [S, 0.012, variant ? SHROUD : TIMBER, 350, bb], [W, 0.012, IRON, 300, bb]], 0.4);
}

/** A heap of dug earth with clods round its foot and two bones poking out. */
export async function earthHeap(): Promise<Mesh> {
  const r = rng(301), H = new Field(0.035), B = new Field(0.012), C = new Field(0.03);
  H.put(ell([0, 0.1, 0], [1.25, 0.42, 0.9]), { k: 0.3 }).put(ell([-0.6, 0.05, 0.4], [0.6, 0.25, 0.5]), { k: 0.3 }).put(ell([0.7, 0.04, -0.35], [0.55, 0.2, 0.5]), { k: 0.3 })
    .displace(erode(0.07, 11), 0.15);
  for (let i = 0; i < 14; i++) { const a = r() * Math.PI * 2, d = 1.3 + r() * 0.7; C.put(ball([Math.cos(a) * d, 0.04, Math.sin(a) * d], 0.08 + r() * 0.08)); }
  B.put(cone([-0.2, 0.25, 0.1], [-0.45, 0.42, 0.25], 0.025, 0.02)).put(cone([0.35, 0.22, -0.2], [0.6, 0.38, -0.32], 0.022, 0.018));
  return bakeParts([[H, 0.035, ASH, 2200], [C, 0.03, ASH, 800], [B, 0.012, BONE, 200]], 0.35);
}

// ------------------------------------------------------------ offerings
/** An offering: a terracotta bowl of marigold heads and leaves, a small clay lamp beside it. */
export async function offeringBowl(): Promise<Mesh> {
  const r = rng(615), Bo = new Field(0.008), F = new Field(0.007), Lf = new Field(0.007), La = new Field(0.007);
  // a flared terracotta bowl: thin wall, a foot ring
  Bo.put(cyl([0, 0.012, 0], 0.11, 0.012, 0.005, 12)).put(cone([0, 0.02, 0], [0, 0.13, 0], 0.13, 0.25), { k: 0.01 })
    .put(cone([0, 0.05, 0], [0, 0.2, 0], 0.1, 0.225), { op: 'sub', k: 0.01 });
  Bo.displace(erode(0.005, 5), 0.008);
  for (let i = 0; i < 18; i++) {
    const a = r() * Math.PI * 2, d = r() * 0.17, p: V3 = [Math.cos(a) * d, 0.16 + r() * 0.12, Math.sin(a) * d], R = 0.034 + r() * 0.014;
    F.put(ball(p, R), { k: 0.01 });
    for (let k = 0; k < 4; k++) { const b = k / 4 * Math.PI * 2 + a; F.put(ell([p[0] + Math.cos(b) * R * 0.9, p[1], p[2] + Math.sin(b) * R * 0.9], [R * 0.7, R * 0.45, R * 0.7], [0, b, 0]), { k: 0.012 }); }
  }
  for (let i = 0; i < 7; i++) { const a = r() * Math.PI * 2, d = r() * 0.16; const p: V3 = [Math.cos(a) * d, 0.2, Math.sin(a) * d]; Lf.put(ell(add(p, [0, 0.03, 0]), [0.045, 0.009, 0.02], [0.3, a, 0.5]), { k: 0.01 }); }
  // the lamp
  La.put(cyl([0.38, 0.02, 0.05], 0.07, 0.03, 0.008, 10)).put(cyl([0.38, 0.045, 0.05], 0.05, 0.03, 0.006, 10), { op: 'sub', k: 0.01 });
  La.put(cone([0.38, 0.05, 0.05], [0.44, 0.058, 0.05], 0.01, 0.006));
  return bakeParts([[Bo, 0.01, CLAY, 1100], [F, 0.008, MARIGOLD, 900], [Lf, 0.008, LEAF, 150], [La, 0.008, CLAY, 300]], 0.3);
}

/** A bamboo pole, 2.7 m, with nodes and a crossbar at the top. The strip hangs from the crossbar (see clothStrip). */
export async function clothPole(): Promise<Mesh> {
  const P = new Field(0.012), Q = new Field(0.012);
  P.put(cone([0, -0.1, 0], [0, 2.7, 0], 0.034, 0.026));
  for (const y of [0.45, 1.05, 1.65, 2.25]) Q.put(cyl([0, y, 0], 0.042, 0.022, 0.006, 10));
  Q.put(cone([-0.24, 2.6, 0], [0.24, 2.6, 0], 0.024, 0.02));
  return bakeParts([[P, 0.012, DRY, 500], [Q, 0.012, DRY, 250]], 0.25);
}

/** The torn shroud strip for the cloth pole, hanging from its top edge at the origin (-y). About 1 m long. Its own piece, so it can be simulated later. */
export async function clothStrip(): Promise<Mesh> {
  const m = sheet((u, v) => [
    (u - 0.5) * 0.22 + Math.sin(v * 5 + u * 2) * 0.03 * v,
    -v * 1.0,
    0.02 * Math.sin(v * 3) * v,
  ], { nu: 12, nv: 30, mat: SHROUD, tatter: 0.45, weights: () => [[0, 1]], seed: 7, inner: SHROUD });
  return decimate(m, 1400);
}

/** The shrine where the hero rests: a stone shrine on a plinth, a lamp niche facing +z, a stepped curving tower with a finial. About 2.4 m. */
export async function ashShrine(): Promise<Mesh> {
  const S = new Field(0.02), C = new Field(0.012);
  S.put(box([0, 0.09, 0], [1.05, 0.09, 1.0], 0.012)).put(box([0, 0.3, 0], [0.82, 0.12, 0.72], 0.01)).put(box([0, 0.72, 0], [0.7, 0.36, 0.58], 0.01))
    .put(box([0, 1.1, 0], [0.82, 0.05, 0.7], 0.008));
  for (const [x, z] of [[0.72, 0.6], [-0.72, 0.6], [0.72, -0.6], [-0.72, -0.6]]) S.put(cyl([x, 0.72, z], 0.07, 0.36, 0.01, 8), { k: 0.02 });
  S.put(box([0, 0.03, 1.15], [0.9, 0.03, 0.22], 0.01));
  S.put(any((x, y, z) => {
    const t = clamp((y - 1.15) / 0.9), w = 0.5 * Math.pow(1 - t, 1.5) + 0.08, ax = Math.abs(x), az = Math.abs(z);
    const rib = 0.02 * (1 - sstep(0.0, 0.09, Math.abs(((Math.atan2(z, x) / Math.PI * 4) % 1 + 1) % 1 - 0.5)));
    return Math.max(ax - w + rib, az - w + rib, 1.15 - y, y - 2.02) * 0.7;
  }, [0, 1.6, 0], 0.9), { k: 0.03 });
  S.put(ell([0, 2.0, 0], [0.2, 0.09, 0.2]), { k: 0.03 }).put(cone([0, 2.08, 0], [0, 2.4, 0], 0.06, 0.018), { k: 0.02 }).put(ball([0, 2.46, 0], 0.07), { k: 0.02 });
  S.put(box([0, 0.66, 0.7], [0.22, 0.2, 0.14], 0.03), { op: 'sub', k: 0.03 });
  C.put(cyl([0, 0.42, 0.56], 0.085, 0.035, 0.01, 10)).put(cyl([0, 0.44, 0.56], 0.06, 0.03, 0.006, 10), { op: 'sub', k: 0.01 });
  S.displace(erode(0.012, 9), 0.02);
  return bakeParts([[S, 0.02, STONE, 3600, [[-1.25, -0.05, -1.3], [1.25, 2.6, 1.3]]], [C, 0.012, CLAY, 300, [[-0.2, 0.3, 0.3], [0.2, 0.6, 0.85]]]], 0.5);
}

// ------------------------------------------------------------ root gate
/** A gate of woven roots across a path: two posts, an arched lintel, a lattice of roots, lashed with rope. `closed` stands across the gap with a sealing rope; `open` has the lattice swung back on its left post, leaving the gap. */
async function rootGate(open: boolean): Promise<Mesh> {
  const W = new Field(0.02), Rope = new Field(0.014), PX = 1.32;
  // the lattice is built in local coordinates and swung about the left post when open
  const xf = (p: V3): V3 => {
    if (!open) return p;
    const th = 1.45, dx = p[0] + PX, dz = p[2];
    return [-PX + dx * Math.cos(th) + dz * Math.sin(th), p[1], -dx * Math.sin(th) + dz * Math.cos(th)];
  };
  const line = (f: Field, pts: V3[], rad: number) => { const q = pts.map(xf); for (let i = 1; i < q.length; i++) f.put(cone(q[i - 1], q[i], rad, rad)); };
  for (const s of [-1, 1]) {
    W.put(cone([s * PX, -0.3, 0], [s * PX, 2.9, 0], 0.3, 0.2), { k: 0.06 });
    for (let k = 0; k < 3; k++) { const a = k * 2.1 + (s > 0 ? 0.5 : 0); W.put(cone([s * PX + Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], [s * PX, 1.0, 0], 0.1, 0.07), { k: 0.1 }); }
    W.put(ball([s * PX, 1.6, 0], 0.2), { k: 0.1 });
  }
  chain(W, curve([[-PX, 2.8, 0], [-0.9, 3.25, 0], [0, 3.45, 0], [0.9, 3.25, 0], [PX, 2.8, 0]], 16), t => 0.18 - 0.03 * Math.sin(Math.PI * t), 0.06);
  // lattice: verticals and horizontals, over and under
  for (let i = 0; i < 7; i++) {
    const x = -1.1 + i * 0.367, pts: V3[] = [];
    for (let k = 0; k <= 19; k++) { const y = k * 0.15; pts.push([x, y, 0.1 * Math.sin(y * Math.PI / 0.45 + i * Math.PI)]); }
    line(W, pts, 0.06);
  }
  for (let j = 0; j < 6; j++) {
    const y = 0.35 + j * 0.48, pts: V3[] = [];
    for (let k = 0; k <= 26; k++) { const x = -1.36 + k * 0.1; pts.push([x, y + 0.02 * Math.sin(k), -0.1 * Math.sin(x * Math.PI / 0.367 + j * Math.PI)]); }
    line(W, pts, 0.06);
  }
  if (!open) { // the sealing rope, wound across the lattice
    const pts: V3[] = [];
    for (let k = 0; k <= 60; k++) { const t = k / 60, ph = t * Math.PI * 2 * 6; pts.push([-1.3 + 2.6 * t, 1.6 + 0.16 * Math.sin(ph), 0.16 * Math.cos(ph)]); }
    for (let k = 1; k < pts.length; k++) Rope.put(cone(pts[k - 1], pts[k], 0.035, 0.035));
  }
  // lashings round the posts
  for (const s of [-1, 1]) for (const y of [0.9, 2.1]) {
    const ring: V3[] = []; for (let k = 0; k <= 20; k++) { const a = k / 20 * Math.PI * 2; ring.push([s * PX + Math.cos(a) * 0.29, y + 0.02 * Math.sin(a * 2), Math.sin(a) * 0.29]); }
    for (let k = 1; k < ring.length; k++) Rope.put(cone(ring[k - 1], ring[k], 0.03, 0.03));
  }
  return bakeParts([[W, 0.02, BANYAN, 4000, [[-1.6, -0.5, -0.6], [1.6, 3.6, 0.6]]], [Rope, 0.014, ROPE, 900, [[-1.6, -0.5, -0.6], [1.6, 3.6, 0.6]]]], 0.4);
}
export const rootGateClosed = () => rootGate(false);
export const rootGateOpen = () => rootGate(true);

