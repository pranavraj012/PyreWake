import { BRASS, IRON, LINEN, MADDER, SLATE, type Masonry, type Point } from './masonry.ts';
import { bollard, coil } from './ghatWorksites.ts';
import { HOSPICE_MOORINGS, SICK_BEDS, SICK_COT_HEIGHT } from './regions/hillRoad.ts';

const WOOD = 41,
  ROPE = 11,
  OLD_LINEN = 55,
  HEM = 53,
  COPPER = 38;
const sides = (b: Masonry) => (b.simple ? 8 : 14);

// Follow the contour of a cup back down inside the lip. A dark, recessed inside
// remains visible from above on a shelf or next to a bed.
function basin(b: Masonry, x: number, y: number, z: number, radius: number) {
  const r = radius;
  b.turned(
    x,
    y,
    z,
    [
      [r * 0.44, 0],
      [r * 0.51, 0.022],
      [r * 0.67, r * 0.25],
      [r, r * 0.5],
      [r * 1.03, r * 0.57],
      [r * 0.94, r * 0.57],
      [r * 0.73, r * 0.3],
      [r * 0.42, r * 0.18],
    ],
    sides(b),
    COPPER
  );
}

function jug(b: Masonry, x: number, y: number, z: number, s: number) {
  b.at(x, y, z, 0.23, s, () => {
    b.turned(
      0,
      0,
      0,
      [
        [0.087, 0],
        [0.115, 0.03],
        [0.16, 0.13],
        [0.149, 0.22],
        [0.07, 0.27],
        [0.061, 0.33],
        [0.083, 0.345],
        [0.08, 0.36],
        [0.056, 0.358],
        [0.042, 0.32],
      ],
      sides(b),
      COPPER
    );
    b.beam([0.061, 0.304, 0], [0.179, 0.304, 0], 0.017, BRASS);
    b.beam([0.179, 0.304, 0], [0.194, 0.237, 0], 0.017, BRASS);
    b.beam([0.194, 0.237, 0], [0.145, 0.169, 0], 0.017, BRASS);
  });
}

// A compression roll. The ties pinch into the cloth and the visible end is
// turned back into the roll. The axis follows the x direction.
function linenRoll(b: Masonry, x: number, y: number, z: number, length: number, r: number, mat = OLD_LINEN) {
  const count = sides(b);
  const ring = (u: number, radius: number, i: number): Point => {
    const a = (i * 2 * Math.PI) / count,
      crease = 1 + 0.048 * Math.sin(3 * a + u * 2.6);
    return [x + length * u, y + radius * (1 + 0.79 * crease * Math.sin(a)), z + radius * Math.cos(a) * crease];
  };
  const profile = [
    [-0.5, 0.78],
    [-0.47, 1],
    [-0.3, 1.04],
    [-0.265, 0.88],
    [-0.232, 0.92],
    [0, 1.07],
    [0.232, 0.92],
    [0.265, 0.88],
    [0.3, 1.03],
    [0.48, 0.99],
    [0.5, 0.79],
  ];
  for (let k = 1; k < profile.length; k++) {
    const [u0, r0] = profile[k - 1],
      [u1, r1] = profile[k];
    for (let i = 0; i < count; i++)
      b.face(
        [ring(u0, r * r0, i), ring(u1, r * r1, i), ring(u1, r * r1, i + 1), ring(u0, r * r0, i + 1)],
        k === 4 || k === 7 ? ROPE : mat
      );
  }
  for (const side of [-1, 1]) {
    const u = 0.5 * side;
    const end = Array.from({ length: count }, (_, i) => ring(u, r * 0.78, i));
    b.face(side < 0 ? end : [...end].reverse(), mat, 0.78);
    if (!b.simple) {
      let last: Point = [x + length * u + side * 0.004, y + r, z];
      for (let i = 1; i <= 14; i++) {
        const a = i * 0.65,
          rd = (r * i) / 21;
        const next: Point = [last[0], y + r + rd * 0.76 * Math.sin(a), z + rd * Math.cos(a)];
        b.beam(last, next, 0.006, HEM, 3);
        last = next;
      }
    }
  }
}

function sling(b: Masonry, z: number, width: number, mat: number, height: number) {
  const verts = (x: number, offset: number): Point => [x, height - 0.043 * (1 - (x / 0.38) ** 2), z + offset];
  for (let i = 0; i < 4; i++) {
    const x0 = (i / 4 - 0.5) * 0.76,
      x1 = x0 + 0.19;
    b.face([verts(x0, -width / 2), verts(x0, width / 2), verts(x1, width / 2), verts(x1, -width / 2)], mat);
  }
}

// The cover sags over the sides of the frame; its red woven border follows the
// same folds as the cloth. An occupied cot has a head, shoulders, knees and heels.
function bedCover(b: Masonry, occupied: boolean, variant: number, h: number) {
  const nx = b.simple ? 8 : 14,
    nz = b.simple ? 12 : 24,
    phase = variant * 1.63;
  const point = (i: number, j: number): Point => {
    const u = (i / nx) * 2 - 1,
      v = j / nz,
      z = -0.88 + 1.74 * v;
    const ax = Math.abs(u),
      edge = Math.max(0, (ax - 0.76) / 0.24);
    const x = 0.5 * u - edge * 0.055 * Math.sign(u);
    const bell = (a: number) => Math.exp(-a * a);
    const outline = occupied
      ? 0.254 * bell((z + 0.34) / 0.38) * bell((u + 0.07) / 0.66) +
        0.165 * bell((z + 0.7) / 0.17) * bell((u - 0.09) / 0.42) +
        0.141 * bell((z - 0.17) / 0.62) * bell((u - 0.1) / 0.5) +
        0.065 * bell((z - 0.66) / 0.23) * bell((u - 0.09) / 0.43)
      : 0;
    const fold = (0.008 + 0.013 * edge + 0.012 * Number(occupied)) * Math.sin(10 * z + 3 * u + phase) * Math.cos(4 * u - z);
    const y =
      h + 0.024 + outline + fold - edge * (0.135 + 0.036 * Math.sin(3 * z + phase)) - 0.042 * Math.max(0, (v - 0.91) / 0.09);
    return [x, y, z + 0.021 * Math.sin(4 * u + phase) * v];
  };
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const stripe = j === nz - 2;
      const mat = stripe ? (variant % 3 === 1 ? HEM : MADDER) : variant % 3 === 1 ? OLD_LINEN : LINEN;
      b.face([point(i, j), point(i, j + 1), point(i + 1, j + 1), point(i + 1, j)], mat, 0.92, 0.42);
    }
}

function cot(b: Masonry, x: number, y: number, z: number, covered: boolean, variant: number) {
  b.at(x, y, z, 0, 1, () => {
    const h = SICK_COT_HEIGHT;
    for (const dx of [-0.396, 0.396]) {
      for (const dz of [-0.89, 0.89]) {
        b.turned(
          dx,
          0,
          dz,
          [
            [0.043, 0],
            [0.059, 0.042],
            [0.038, 0.12],
            [0.042, h - 0.09],
            [0.06, h - 0.065],
            [0.049, h + 0.02],
          ],
          6,
          WOOD
        );
      }
      b.beam([dx, h - 0.065, -0.95], [dx, h - 0.065, 0.95], 0.043, WOOD, 6);
    }
    for (const end of [-0.89, 0.89]) b.beam([-0.4, h - 0.062, end], [0.4, h - 0.062, end], 0.046, WOOD, 6);
    for (let row = 0; row < 9; row++) sling(b, -0.8 + row * 0.2, 0.14, OLD_LINEN, h - 0.018);
    bedCover(b, covered, variant, h);
  });
}

function countingStand(b: Masonry, x: number, y: number, z: number, yaw: number, knots: number) {
  b.at(x, y, z, yaw, 1, () => {
    // A short cord loops over the arm, weighted with a brass name tag.
    b.turned(
      0,
      0,
      0,
      [
        [0.135, 0],
        [0.145, 0.04],
        [0.058, 0.075],
        [0.038, 0.14],
        [0.032, 1.32],
      ],
      6,
      WOOD
    );
    b.beam([0.0, 1.28, 0], [0.39, 1.3, 0], 0.031, WOOD);
    b.beam([0.0, 1.1, 0], [0.23, 1.29, 0], 0.021, WOOD);
    b.beam([0.322, 1.32, 0], [0.33, 0.59, 0.017], 0.013, OLD_LINEN, 5);
    for (let i = 0; i < knots; i++)
      b.turned(
        0.328,
        1.16 - i * 0.074,
        0.013,
        [
          [0.016, 0],
          [0.03, 0.014],
          [0.024, 0.034],
          [0.013, 0.042],
        ],
        6,
        OLD_LINEN
      );
    b.turned(
      0.33,
      0.55,
      0.017,
      [
        [0.016, 0],
        [0.044, 0.022],
        [0.032, 0.055],
        [0.012, 0.066],
      ],
      7,
      BRASS
    );
  });
}

function washBench(b: Masonry) {
  for (const x of [-0.79, 0.79]) {
    for (const z of [-0.28, 0.28]) b.block(x, 0, z, 0.077, 0.75, 0.079, WOOD);
    b.beam([x, 0.13, -0.29], [x, 0.13, 0.29], 0.034, WOOD);
  }
  b.beam([-0.83, 0.15, 0], [0.83, 0.15, 0], 0.038, WOOD);
  for (let i = 0; i < 3; i++) b.block(0, 0.726, -0.25 + i * 0.246, 1.83, 0.066, 0.237, WOOD);
  basin(b, -0.28, 0.792, 0.035, 0.29);
  jug(b, 0.49, 0.792, -0.046, 0.92);
  linenRoll(b, 0.35, 0, 0.08, 0.61, 0.15);
  // A rinsed strip lies over the front edge, where a seated attendant can reach.
  b.cloth(-0.48, 0.89, 0.34, 0.36, 0.43, 0.046, LINEN);
}

// The weave crosses around the stakes, with daylight between the courses.
// A rolled dressing peeks out under the handle.
function dressingBasket(b: Masonry, x: number, y: number, z: number, scale: number) {
  b.at(x, y, z, -0.27, scale, () => {
    const n = b.simple ? 12 : 24,
      courses = b.simple ? 5 : 8;
    const wicker = (i: number, course: number, lift: number): Point => {
      const a = (i * 2 * Math.PI) / n,
        t = course / (courses - 1);
      const r = 0.24 + 0.066 * Math.sin(t * 1.9) + 0.009 * Math.cos(i * Math.PI + course * Math.PI);
      return [Math.cos(a) * r, 0.043 + 0.34 * t + lift, Math.sin(a) * r * 0.8];
    };
    b.turned(
      0,
      0,
      0,
      [
        [0.21, 0],
        [0.247, 0.043],
        [0.255, 0.07],
      ],
      n,
      WOOD
    );
    for (let i = 0; i < n; i += 2) b.beam(wicker(i, 0, 0), wicker(i, courses - 1, 0.019), 0.018, WOOD, 4);
    for (let j = 0; j < courses; j++)
      for (let i = 0; i < n; i++) {
        b.face(
          [wicker(i + 1, j, 0), wicker(i, j, 0), wicker(i, j, 0.033), wicker(i + 1, j, 0.033)],
          j % 3 === 0 ? ROPE : WOOD
        );
      }
    let last: Point = [-0.29, 0.39, 0];
    for (let i = 1; i <= 10; i++) {
      const a = (i * Math.PI) / 10;
      const next: Point = [-0.29 * Math.cos(a), 0.39 + 0.26 * Math.sin(a), 0];
      b.beam(last, next, 0.022, ROPE);
      last = next;
    }
    linenRoll(b, 0, 0.232, -0.057, 0.44, 0.082, LINEN);
    linenRoll(b, 0, 0.219, 0.087, 0.41, 0.081, OLD_LINEN);
  });
}

function moorFerry(b: Masonry) {
  for (const p of HOSPICE_MOORINGS) bollard(b, p.x, p.z, 0.32, 0.54);
  const right = HOSPICE_MOORINGS[1];
  coil(b, right.x - 0.45, 0.32, right.z - 0.51, 0.33);
  // Rub-rails protect the hull from the chipped edge of the landing.
  for (const x of [3.7, 5.23, 6.7]) {
    b.beam([x, -0.72, 10.13], [x, 0.33, 10.13], 0.087, WOOD, 6);
    b.turned(
      x,
      0.16,
      10.13,
      [
        [0.099, 0],
        [0.099, 0.05],
      ],
      7,
      IRON
    );
  }
  b.beam([3.58, 0.04, 10.13], [6.82, 0.04, 10.13], 0.076, WOOD, 7);
}

function litter(b: Masonry) {
  for (const side of [-1, 1]) {
    const x = side * 0.405;
    b.beam([x, 0.7, -1.52], [x, 0.7, 1.52], 0.047, WOOD, 8);
    for (const end of [-1, 1]) {
      b.beam([x, 0.7, 1.12 * end], [x, 0.7, 1.4 * end], 0.055, OLD_LINEN, 7);
      for (const d of [1.14, 1.36]) b.beam([x, 0.7, d * end], [x, 0.7, (d + 0.024) * end], 0.06, ROPE, 7);
    }
  }
  for (const end of [-0.74, 0.74]) {
    b.beam([-0.55, 0, end], [0.2, 0.69, end], 0.044, WOOD);
    b.beam([0.51, 0, end], [-0.22, 0.69, end], 0.044, WOOD);
    b.beam([-0.51, 0.64, end], [0.51, 0.64, end], 0.047, WOOD);
  }
  for (let row = 0; row < 9; row++) sling(b, -0.81 + row * 0.2, 0.16, OLD_LINEN, 0.7);
  bedCover(b, false, 2, 0.7);
  linenRoll(b, 0, 0.71, -0.59, 0.61, 0.115, LINEN);
}

function intakeAwning(b: Masonry) {
  const h = (x: number, z: number) => 2.48 + 0.31 * x - 0.085 * z;
  for (const x of [-1.08, 1.08])
    for (const z of [-1.76, 1.76]) {
      b.beam([x - 0.035, 0, z], [x, h(x, z) + 0.07, z], 0.046, WOOD, 6);
      b.turned(
        x,
        0.02,
        z,
        [
          [0.1, 0],
          [0.088, 0.12],
          [0.062, 0.15],
        ],
        6,
        SLATE
      );
    }
  for (const x of [-1.08, 1.08]) b.beam([x, h(x, -1.76), -1.76], [x, h(x, 1.76), 1.76], 0.038, WOOD);
  const cols = b.simple ? 8 : 14,
    rows = b.simple ? 11 : 19;
  const point = (i: number, j: number): Point => {
    const u = i / cols,
      v = j / rows,
      x = (u - 0.5) * 2.18,
      z = (v - 0.5) * 3.52;
    const sag = Math.sin(Math.PI * u) * (0.22 + 0.16 * Math.sin(Math.PI * v)) + 0.08 * Math.sin(Math.PI * v);
    return [x, h(x, z) - sag + 0.043 * Math.sin(6 * Math.PI * u + 0.93 * v) * Math.sin(Math.PI * u), z];
  };
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const a = point(i, j),
        c = point(i + 1, j + 1),
        d = point(i + 1, j),
        e = point(i, j + 1);
      const patch = i > cols * 0.52 && i < cols * 0.86 && j > rows * 0.57 && j < rows * 0.82;
      const mat = i === 1 || i === cols - 2 ? MADDER : patch ? OLD_LINEN : LINEN;
      b.face([a, e, c, d], mat);
      b.face([d, c, e, a], mat, 0.76);
    }
  litter(b);
}

/** A patient arrives under canvas, is carried up the stair, then receives water and a counting cord. */
export function hospiceLife(b: Masonry, shore: boolean) {
  if (shore) {
    moorFerry(b);
    b.at(5.18, 0.32, -0.48, -0.09, 1, () => intakeAwning(b));
    dressingBasket(b, 5.53, 0.32, 0.15, 0.83);
    cot(b, 10.4, 2.88, -20.8, false, 1);
    b.at(10.4, 2.88, -20.8, 0, 1, () => linenRoll(b, 0, 0.488, -0.57, 0.6, 0.097));
    return;
  }
  SICK_BEDS.forEach((bed, i) => {
    cot(b, bed.x, 0, bed.z, !bed.sleeper, i);
    if (!bed.sleeper) {
      // Mount the post within the bedstead footprint, out of the combat aisle.
      const side = Math.sign(bed.x);
      countingStand(b, bed.x + side * 0.37, 0, bed.z - 0.76, (-side * Math.PI) / 2, 3 + (i % 4));
      // Each family left water or cloth within reach; keep it under the cot's edge.
      basin(b, bed.x - side * 0.3, 0, bed.z + 0.57, 0.21);
    }
  });
  cot(b, -10.4, 1.92, -34.2, true, 2);
  b.at(-6.45, 0, -11.01, -1.44, 1, () => washBench(b));
  dressingBasket(b, -6.42, 0, -11.6, 0.91);
}
