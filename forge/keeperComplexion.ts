import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { clamp, sstep } from './sdf.ts';

const source = 'assets/materials/keeper-complexion-source.webp';
const size = 512;
// Rest-space millimetres from (0, 1.676), followed by pixels in the 1254-square source.
const landmarks = [
  [0, 60, 633, 161], [-42, 45, 305, 243], [42, 46, 940, 242],
  [0, 31, 632, 329], [-55, 23, 251, 371], [56, 23, 1002, 370],
  [-30, 13, 434, 426], [29, 13.8, 839, 423], [0, 14, 632, 444],
  [-29.2, .7, 441, 518], [29.2, 1.9, 826, 519],
  [-43, 2.5, 337, 523], [43, 3.3, 933, 526], [-16, -.7, 526, 531], [16, .6, 729, 535],
  [-30, -12.3, 433, 579], [30, -11.4, 838, 580],
  [-43, -23.5, 370, 662], [44, -21.9, 899, 659], [-59, -29, 265, 689], [60, -27, 998, 691],
  [-50, -46, 320, 818], [49, -46, 946, 825],
  [-2.2, -32.4, 637, 742], [-10.2, -42.1, 554, 792], [10.2, -42.1, 722, 789], [0, -47, 637, 817],
  [-5.3, -54.5, 602, 856], [4.7, -54.3, 664, 850],
  [-25.5, -68.6, 484, 947], [25.5, -70, 787, 949], [0, -67.4, 634, 943],
  [0, -76, 635, 1008], [-44, -78, 342, 991], [44, -78, 925, 1000],
  [0, -91, 638, 1109], [-29, -94, 423, 1117], [29, -94, 855, 1121],
  [0, -108, 637, 1215], [-48, -103, 326, 1135], [48, -103, 953, 1140],
];

function radial(x: number, y: number, u: number, v: number) {
  const r = (x - u) ** 2 + (y - v) ** 2;
  return r * Math.log(r + 1e-14);
}

/** A thin plate spline taking the face's bind coordinates back into the source. */
function register(width: number, height: number) {
  const points = landmarks.map(([x, y, sx, sy]) => [x / 77, y / 102, sx / 1254, sy / 1254]);
  const n = points.length;
  const rows = points.map(([x, y, u, v], i) => [
    ...points.map(([px, py], j) => radial(x, y, px, py) + (i === j ? 5e-5 : 0)), 1, x, y, u, v,
  ]);
  rows.push(...[0, 1, 2].map(k => [...points.map(p => k === 0 ? 1 : p[k - 1]), 0, 0, 0, 0, 0]));
  for (let i = 0; i < rows.length; i++) {
    let pivot = i;
    for (let j = i + 1; j < rows.length; j++) if (Math.abs(rows[j][i]) > Math.abs(rows[pivot][i])) pivot = j;
    [rows[i], rows[pivot]] = [rows[pivot], rows[i]];
    const divisor = rows[i][i];
    if (Math.abs(divisor) < 1e-12) throw new Error('Degenerate keeper complexion landmarks');
    for (let j = i; j < n + 5; j++) rows[i][j] /= divisor;
    for (let j = 0; j < rows.length; j++) {
      if (j === i) continue;
      const factor = rows[j][i];
      for (let k = i; k < n + 5; k++) rows[j][k] -= factor * rows[i][k];
    }
  }
  return (x: number, y: number) => {
    const u = x / 77, v = y / 102;
    const features = [...points.map(([px, py]) => radial(u, v, px, py)), 1, u, v];
    const sample = (col: number) => features.reduce((value, f, i) => value + f * rows[i][col], 0);
    return [sample(n + 3) * width, sample(n + 4) * height];
  };
}

function coverage(x: number, y: number) {
  const ellipse = (xx: number, cx: number, cy: number, rx: number, ry: number) => Math.hypot((xx - cx) / rx, (y - cy) / ry);
  const ax = Math.abs(x), eye = x > 0 ? 1.2 : 0;
  const shape = sstep(1, .72, ellipse(x, 0, -24, 77, 101));
  const socket = sstep(.68, 1.25, ellipse(ax, 29, eye, 18, 10.5));
  const nostril = sstep(.68, 1.45, ellipse(ax, 10.6, -42.4, 6.5, 4.8));
  const mouth = sstep(.68, 1.29, ellipse(x, 0, -67.7, 32, 4.9));
  const perimeter = sstep(-106, -86, y) * sstep(73, 57, y) * sstep(73, 52, ax);
  return shape * socket * nostril * mouth * perimeter;
}

/** Keep albedo variation and pores from the source, with most baked lighting removed. */
export async function bakeKeeperComplexion(out: string) {
  if (!fs.existsSync(source)) return;
  const { data, info: { width, height } } = await sharp(source).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const at = register(width, height);
  const warped = Buffer.alloc(size * size * 3), mask = Buffer.alloc(size * size), brow = Buffer.alloc(size * size);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    // This rest-space domain matches keeperComplexion in the game shader.
    const x = -77 + 154 * (i + .5) / size, y = 77 - 204 * (j + .5) / size;
    const [sx, sy] = at(x, y), u = clamp(sx, 0, width - 1.01), v = clamp(sy, 0, height - 1.01);
    const a = u | 0, b = v | 0, du = u - a, dv = v - b, src = (b * width + a) * 3, dst = (j * size + i) * 3;
    for (let c = 0; c < 3; c++) {
      const top = data[src + c] * (1 - du) + data[src + c + 3] * du;
      const bottom = data[src + c + width * 3] * (1 - du) + data[src + c + width * 3 + 3] * du;
      warped[dst + c] = top * (1 - dv) + bottom * dv;
    }
    mask[j * size + i] = Math.round(255 * coverage(x, y));
    const ax = Math.abs(x), eye = x > 0 ? 1.2 : 0;
    const arch = Math.hypot((ax - 30) / 26, (y - eye - 12.2) / 11.5);
    const healing = x > 0 ? .49 + .51 * sstep(.5, 2.8, Math.abs(x - 47 - (y - 15) * .3)) : 1;
    brow[j * size + i] = Math.round(255 * sstep(1.14, .62, arch) * healing);
  }

  const raw3 = { raw: { width: size, height: size, channels: 3 as const } };
  const [tight, broad] = await Promise.all([sharp(warped, raw3).blur(6).raw().toBuffer(), sharp(warped, raw3).blur(30).raw().toBuffer()]);
  const pigment = Buffer.alloc(size * size * 4), skinRatio = [1.24, .96, .65];
  const luma = (image: Buffer, i: number) => .29 * image[i] + .58 * image[i + 1] + .13 * image[i + 2];
  for (let p = 0; p < size * size; p++) {
    const i = p * 3, j = p * 4, mid = luma(tight, i), wide = luma(broad, i);
    const fine = luma(warped, i), relief = (fine - mid) / Math.max(50, mid);
    const tone = (mid - wide) / Math.max(58, wide), base = (wide - 139) / 139;
    const brows = brow[p] / 255, hair = sstep(130, 49, fine) * brows;
    for (let c = 0; c < 3; c++) {
      const broadChroma = broad[i + c] / Math.max(48, wide);
      const localChroma = (tight[i + c] / Math.max(48, mid) - broadChroma) * .73;
      const signal = 2.4 * relief + .94 * tone + .62 * base + 1.5 * localChroma + .35 * (broadChroma - skinRatio[c]) - hair * .24;
      pigment[j + c] = Math.round(127.5 * (1 + clamp(signal, -.44 - brows * .22, .44)));
    }
    pigment[j + 3] = mask[p];
  }
  await sharp(pigment, { raw: { width: size, height: size, channels: 4 } })
    .webp({ quality: 89, alphaQuality: 93 }).toFile(path.join(out, 'keeper-complexion.webp'));
}
