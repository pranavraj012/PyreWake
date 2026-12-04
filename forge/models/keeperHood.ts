import { decimate, merge, type Mesh } from '../mesher.ts';
import { sheet } from '../sheet.ts';
import { clamp, cross, lerp3, mix, noise, norm, sstep, sub, type V3 } from '../sdf.ts';

// Stations run from the bound opening over the crown to the gathered nape.
// Width, crown height, throat height, and depth at the crown, temple and throat.
const stations = [
  [0.073, 1.723, 1.551, 0.152, 0.103, 0.119],
  [0.082, 1.751, 1.522, 0.129, 0.070, 0.102],
  [0.091, 1.781, 1.489, 0.082, 0.018, 0.064],
  [0.095, 1.794, 1.467, 0.017, -0.037, -0.002],
  [0.095, 1.781, 1.451, -0.052, -0.089, -0.060],
  [0.086, 1.736, 1.449, -0.116, -0.128, -0.113],
  [0.065, 1.655, 1.453, -0.148, -0.155, -0.137],
  [0.038, 1.553, 1.452, -0.160, -0.158, -0.145],
  [0.000, 1.485, 1.485, -0.149, -0.149, -0.149],
];

function profile(v: number, axis: number) {
  const p = clamp(v) * (stations.length - 1), i = Math.min(Math.floor(p), stations.length - 2), t = p - i;
  const a = stations[Math.max(0, i - 1)][axis], b = stations[i][axis];
  const c = stations[i + 1][axis], d = stations[Math.min(i + 2, stations.length - 1)][axis];
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

function drape(u: number, v: number): V3 {
  const a = 2 * Math.PI * (0.5 - u), s = Math.sin(a), c = Math.cos(a);
  const crown = Math.max(c, 0), throat = Math.max(-c, 0);
  const xWidth = profile(v, 0), top = profile(v, 1), bottom = profile(v, 2);
  const height = 0.5 + 0.5 * c;
  const y = mix(bottom, top, height ** (1 - .18 * crown * sstep(.07,.31,v)));
  const z = profile(v, 4) + (profile(v, 3) - profile(v, 4)) * crown ** 1.7
    + (profile(v, 5) - profile(v, 4)) * throat ** 2.2;
  const folds = sstep(0.012, 0.15, v) * sstep(0.94, 0.56, v);
  const pleat = (start: number, end: number, amplitude: number, width: number) => {
    const lane = mix(start, end, sstep(0.07, 0.70, v));
    const angle = Math.atan2(Math.sin(a - lane), Math.cos(a - lane));
    return amplitude * (Math.exp(-((angle / width) ** 2)) - .57 * Math.exp(-(((angle + width * .72) / (width * .76)) ** 2)));
  };
  const pull = folds * (pleat(-0.36, -1.34, .007, .19) + pleat(-1.22, -1.92, .0085, .18)
    + pleat(.44, 1.14, .0075, .20) + pleat(1.07, 1.83, .011, .18) + pleat(2.17, 1.94, .008, .14));
  const slouch = 1 - sstep(0.76, 1, v);
  const bias = sstep(0.02, 0.28, v) * sstep(0.99, 0.62, v);
  const tilt = slouch * (0.009 * crown - 0.004 * s * (0.4 + crown)) - bias * 0.010;
  const tuck = (0.013 + 0.009 * sstep(.10,.35,v)) * throat ** 0.65 * sstep(0.60, 0.04, v);
  const seam = sstep(.018, .006, Math.abs(u - seamCenter(v))) * sstep(.02, .11, v) * sstep(.85, .68, v);
  const ridge = .011 * sstep(-.12, .58, s) * crown * bias;
  return [s * (xWidth + pull - tuck) + tilt,
    y + c * (pull + .0018 * seam) + ridge + slouch * (0.010 * s * crown + 0.003 * s * throat),
    z + slouch * (0.007 * s + 0.0023 * noise(s * 8, c * 8, v * 8)) - .0014 * seam * sstep(.37,.64,v)];
}

function seamCenter(v: number) { return 0.482 + 0.037 * sstep(.13, .74, v); }

function turnBinding(mesh: Mesh, nu: number, nv: number) {
  const lining = (nu + 1) * (nv + 1), start = mesh.pos.length / 3;
  const position = (i: number) => mesh.pos.slice(i * 3, i * 3 + 3) as V3;
  for (let i = 0; i <= nu; i++) {
    const along = sub(position(Math.min(nu, i + 1)), position(Math.max(0, i - 1)));
    const fold = norm(cross(along, sub(position(lining + i), position(i))));
    for (const side of [i, lining + i]) {
      mesh.pos.push(...position(side)); mesh.nrm.push(...fold);
      mesh.si.push(...mesh.si.slice(side * 4, side * 4 + 4));
      mesh.sw.push(...mesh.sw.slice(side * 4, side * 4 + 4));
      mesh.col.push(.75, .5, .5, 75);
    }
    if (i < nu) {
      const j = start + i * 2;
      mesh.idx.push(j, j + 2, j + 1, j + 2, j + 3, j + 1);
    }
  }
}

/** Sample the top side of the baked mantle so the pin shares its skin weights. */
function mantleSurface(mantle: Mesh, x: number, z: number) {
  const { idx, pos, si, sw } = mantle;
  let y = -Infinity, support: [number, number, number] = [0, 0, 0], face: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < idx.length; i += 3) {
    const ia = idx[i], ib = idx[i + 1], ic = idx[i + 2];
    const a = ia * 3, b = ib * 3, c = ic * 3;
    const ax = pos[a] - pos[c], az = pos[a + 2] - pos[c + 2], bx = pos[b] - pos[c], bz = pos[b + 2] - pos[c + 2];
    const dx = x - pos[c], dz = z - pos[c + 2], det = ax * bz - az * bx;
    if (Math.abs(det) < 1e-10) continue;
    const u = (dx * bz - dz * bx) / det, v = (ax * dz - az * dx) / det, w = 1 - u - v;
    if (u < 0 || v < 0 || w < 0) continue;
    const height = u * pos[a + 1] + v * pos[b + 1] + w * pos[c + 1];
    if (height > y) { y = height; support = [u, v, w]; face = [ia, ib, ic]; }
  }
  if (!Number.isFinite(y)) return undefined;
  const skin = new Map<number, number>();
  face.forEach((i, corner) => {
    for (let slot = 0; slot < 4; slot++) {
      const k = i * 4 + slot, bone = si[k], weight = sw[k] * support[corner];
      skin.set(bone, (skin.get(bone) ?? 0) + weight);
    }
  });
  return { y, skin };
}

export async function keeperHood(head: number, neck: number, chest: number, mantle: Mesh): Promise<[Mesh, Mesh]> {
  const weights = (u: number, v: number): [number, number][] => {
    const [, y] = drape(u, v);
    const h = sstep(1.513, 1.665, y), c = sstep(1.550, 1.469, y);
    return [[head, h], [neck, (1 - h) * (1 - c)], [chest, (1 - h) * c]];
  };
  const edge = 0.042;
  const nu = 112, nv = 37;
  const depth = (v: number) => v <= 5 / nv ? v * edge * nv / 5 : mix(edge, 0.999, (v * nv - 5) / (nv - 5));
  const shell = sheet((u, t) => {
    const v = depth(t), [x, y, z] = drape(u, v), a = Math.PI * 2 * (0.5 - u);
    const roll = .00155 * Math.sin(Math.PI * clamp(v / edge));
    return [x + roll * Math.sin(a), y + roll * Math.cos(a), z + roll * .22];
  }, {
    nu, nv, mat: 74, inner: 43, thickness: .0034, weights: (u, t) => weights(u, depth(t)),
  });
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const v = depth(j / nv);
    // The mask retains distance in the crown seam and the turn of the face binding.
    const lane = Math.abs(i / nu - seamCenter(v));
    const seam = sstep(.024,.004,lane) * sstep(.042,.105,v) * sstep(.86,.72,v);
    const turn = v < edge ? .55 + .45 * (1 - v / edge) : 0;
    shell.col[(j * (nu + 1) + i) * 4 + 2] = Math.max(seam * .48, turn);
  }
  turnBinding(shell, nu, nv);

  // The loose panel crosses the hood and gathers into its shoulder pin.
  // Its high edge follows the shell, while the pleat can lift and turn away lower down.
  const pin: V3 = [0.146, 1.505, 0.061];
  const pinSeat = mantleSurface(mantle, pin[0], pin[2]);
  if (pinSeat) pin[1] = pinSeat.y + .0016;
  const pinWeights: [number, number][] = pinSeat ? [...pinSeat.skin] : [[chest, 1]];
  const sewn = (u: number, t: number) => sstep(.59, .93, u) * sstep(.89, .55, t);
  const panelShape = (u: number, t: number): V3 => {
    const across = u * 2 - 1;
    const shellU = mix(.31, .156, sstep(0, .85, t)) + across * mix(.069, .032, sstep(.44,.92,t));
    const shellV = .465 - t * .18 + .016 * across;
    const [x, y, z] = drape(shellU, shellV);
    const lift = mix(-.002, .0032, sstep(0, .20, t)) + .0022 * Math.sin(Math.PI * t) * Math.sin(u * 7 + t * 4);
    const pleat = mix(lift, -.0017, sewn(u, t));
    const p: V3 = [x + pleat, y + pleat * .19, z - pleat * .22];
    const width = .006 + 0.011 * sstep(1.00,.57,t);
    const bound: V3 = [pin[0] + across * width * .55, pin[1] + across * width * .78, pin[2] - across * width];
    const wrapped = lerp3(p, bound, sstep(.40, 1, t) * (1 - sewn(u, t) * .88));
    const seat = mantleSurface(mantle, wrapped[0], wrapped[2]);
    if (seat) wrapped[1] = mix(wrapped[1], Math.max(wrapped[1], seat.y + .0031), sstep(.47,.69,t) * (1 - sewn(u, t) * .88));
    return wrapped;
  };
  const panelWeights = (u: number, t: number): [number, number][] => {
    const [x, y, z] = panelShape(u, t);
    const seat = mantleSurface(mantle, x, z);
    const panelHead = sstep(1.558, 1.661, y) * sstep(.95, .30, t);
    const bind = sstep(.39, .91, t) * (1 - sewn(u, t) * .72);
    const blend = new Map([[head, (1 - bind) * panelHead], [neck, (1 - bind) * (1 - panelHead)]]);
    for (const [bone, weight] of seat?.skin ?? pinWeights) blend.set(bone, (blend.get(bone) ?? 0) + weight * bind);
    return [...blend];
  };
  const panel = sheet(panelShape, {
    nu: 14, nv: 28, mat: 76, inner: 76, thickness: .0028, weights: panelWeights,
  });
  const selvedge = sheet((u, v) => {
    const p = panelShape(0.02 + u * .072, v);
    return [p[0] + .0011, p[1] + .0006, p[2]];
  }, { nu: 3, nv: 25, mat: 75, inner: 75, thickness: .0018, weights: (u, t) => panelWeights(.02 + u * .072, t) });
  const fastener = sheet((u, v) => {
    const angle = 2 * Math.PI * u, radius = .0002 + .0082 * v;
    const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius;
    const dome = .0023 + .0018 * (1 - v * v);
    return [pin[0] + .96 * x + .24 * dome, pin[1] - .23 * x + .69 * y + .71 * dome,
      pin[2] - .13 * x - .72 * y + .66 * dome];
  }, { nu: 22, nv: 5, mat: 37, inner: 37, thickness: .0015, weights: () => [...pinWeights] });
  return [merge([await decimate(shell, 6350), panel, selvedge, fastener]),
    merge([await decimate(shell, 2930), await decimate(panel, 450), await decimate(selvedge, 156), await decimate(fastener, 120)])];
}
