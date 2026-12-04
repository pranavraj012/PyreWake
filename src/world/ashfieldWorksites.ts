import { BASALT, CHAR, CINDER, IRON, LINEN, PAVER, SANDSTONE, SLATE, type Masonry, type Point } from './masonry.ts';

const TIMBER = 61, SACK = 55;
const stations = [
  { x: -5.2, z: 8.75, yaw: 0.24, kind: 'sorting' },
  { x: 5.85, z: 6.1, yaw: -0.57, kind: 'cart' },
  { x: -5.2, z: -6.4, yaw: 0.89, kind: 'fuel' },
  { x: 5.7, z: -5.8, yaw: -0.57, kind: 'sorting' },
  { x: 7.1, z: -23.3, yaw: -0.31, kind: 'fuel' },
  { x: 15.9, z: -41.2, yaw: 0.79, kind: 'cart' },
] as const;

// The thin patches sit above the collision floor. Separate the char left by
// sorting the coals from silt washed into the wheel ruts.
function deposit(b: Masonry, x: number, z: number, w: number, d: number, mat: number, y = 0.02) {
  const count = b.simple ? 8 : 12;
  const rim = Array.from({ length: count }, (_, i): Point => {
    const a = i * Math.PI * 2 / count, r = 0.64 + b.random() * 0.36;
    return [x + w * r * Math.cos(a), y, z + d * r * Math.sin(a)];
  });
  const center: Point = [x + 0.16 * w, y + 0.016, z];
  for (let i = 0; i < count; i++) b.face([center, rim[(i + 1) % count], rim[i]], mat, 0.83 + b.random() * 0.12, 0.13);
}

// A short, unraised run of stones. Missing ends disappear under the deposited ash.
function spur(b: Masonry, x: number, z: number, dx: number, dz: number, n: number) {
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    if (i > 0 && b.random() < f * 0.26) continue;
    const yaw = 0.25 * (b.random() - 0.5);
    b.at(x + f * dx + yaw, 0, z + f * dz + yaw, yaw, 1, () => {
      b.slab(0, 0.028 + b.random() * 0.016, 0, 0.63 + b.random() * 0.5, 0.58 + b.random() * 0.45, b.random() > 0.6 ? SLATE : PAVER);
      if (b.random() < 0.55) b.slab(-0.81, 0.023, 0.14, 0.3 + b.random() * 0.24, 0.28, BASALT);
    });
  }
}

function ruts(b: Masonry, x: number, z: number, length: number, yaw: number) {
  b.at(x, 0, z, yaw, 1, () => {
    const segments = Math.ceil(length / 1.15);
    for (const side of [-1, 1]) for (let i = 0; i < segments; i++) {
      if (b.random() < 0.09) continue;
      const y = 0.011 + i % 2 * 0.002, z0 = i * length / segments, dz = length / segments;
      const edge = side * (0.6 + 0.07 * Math.sin(i * 0.6));
      b.face([[edge - 0.12, y, z0 + dz], [edge + 0.095, y, z0 + dz], [edge + 0.12, y, z0], [edge - 0.13, y, z0]], CINDER, 0.78, 0.08);
      if (!b.simple && b.random() < 0.52) b.slab(edge + side * 0.15, 0.031, z0 + dz * 0.42, 0.12, 0.16, BASALT, 0.024);
    }
  });
}

function fuel(b: Masonry, x: number, y: number, z: number, n: number) {
  for (let i = 0; i < n; i++) {
    const layer = i > 3, j = i % 4, side = (j - 1.5 + (layer ? 0.34 : 0)) * 0.16;
    const end = 0.32 + b.random() * 0.34, r = 0.051 + b.random() * 0.03, sag = b.random() * 0.07;
    const Y = y + (layer ? 0.17 : 0.075), a: Point = [x + side, Y, z - end], t: Point = [x + side + sag, Y + sag * 0.48, z + end];
    b.beam(a, t, r, layer ? TIMBER : CHAR, b.simple ? 4 : 5);
    if (!b.simple) b.beam([t[0], t[1], t[2] - .012], [t[0], t[1], t[2] + .004], r * 0.71, SANDSTONE, 5);
  }
}

function rake(b: Masonry, x: number, y: number, z: number, yaw: number) {
  b.at(x, y, z, yaw, 1, () => {
    b.beam([0, 0, 0.72], [0, 0.03, -0.49], 0.034, TIMBER, 5);
    b.beam([0, 0.03, -0.45], [0, 0.018, -0.67], 0.044, IRON, 5);
    b.beam([-0.2, 0.018, -0.67], [0.2, 0.018, -0.67], 0.026, IRON, 4);
    for (let i = -2; i <= 2; i++) b.beam([i * .09, .015, -.654], [i * .09, -.024, -.79], .016, IRON, 4);
  });
}

function sieve(b: Masonry, x: number, y: number, z: number, radius: number) {
  b.turned(x, y, z, [[radius * .82, 0], [radius, 0.05], [radius, 0.1]], b.simple ? 8 : 12, TIMBER);
  b.turned(x, y + 0.1, z, [[radius * .85, 0], [radius * .87, .009]], b.simple ? 8 : 12, CHAR);
  if (!b.simple) for (let i = -1; i <= 1; i++) {
    const d = i * radius * 0.33, l = 0.8 * Math.sqrt(radius ** 2 - d ** 2);
    b.beam([x - l, y + .114, z + d], [x + l, y + .114, z + d], .005, IRON, 4);
    b.beam([x + d, y + .114, z - l], [x + d, y + .114, z + l], .005, IRON, 4);
  }
}

function sortingBench(b: Masonry) {
  for (const x of [-0.76, 0.62]) {
    b.block(x, -.03, -.04, .35, .23, .58, BASALT);
    b.block(x - 0.045, .195, -.03, .18, .32, .35, CHAR);
  }
  for (const z of [-.25, -.026, .198]) b.block(-.13, .508, z, 2.03, .058, .205, TIMBER);
  b.cloth(.46, .584, -.21, .81, .29, .61, LINEN);
  sieve(b, -.61, .574, -.02, .26);
  rake(b, -.31, .62, -.015, 1.74);
  b.turned(-1.25, -.024, -.14, [[.17, 0], [.25, .09], [.29, .31], [.22, .43], [.16, .46], [.15, .51]], b.simple ? 8 : 12, SANDSTONE);
  b.turned(-1.25, .491, -.14, [[.172, 0], [.169, .03]], b.simple ? 8 : 12, CHAR);
  const hoops = b.simple ? 7 : 10, x = 1.27, z = 0.35;
  b.turned(x, .016, z, [[.17, 0], [.19, .1], [.22, .29], [.227, .3]], hoops, TIMBER);
  b.turned(x, .262, z, [[.224, 0], [.231, .029], [.224, .047]], hoops, IRON);
  b.turned(x, .312, z, [[.209, 0], [.209, .005]], hoops, CHAR);
  for (let i = 0; i < 4; i++) {
    const grip = (j: number): Point => [x - .21 * Math.cos(j * Math.PI / 4), .293 + .19 * Math.sin(j * Math.PI / 4), z - .076 * Math.sin(j * Math.PI / 4)];
    b.beam(grip(i), grip(i + 1), .016, IRON, 4);
  }
}

function wheel(b: Masonry, x: number, y: number, z: number, broke = false) {
  const n = b.simple ? 8 : 12, r = .31;
  const rim = Array.from({ length: n }, (_, i): Point => [x, y + Math.cos(i / n * Math.PI * 2) * r, z + Math.sin(i / n * Math.PI * 2) * r]);
  for (let i = 0; i < n; i++) {
    if (broke && i === 2) continue;
    b.beam(rim[i], rim[(i + 1) % n], .032, CHAR, 4);
    if (i % 2 === 0) b.beam([x, y, z], rim[i], .024, TIMBER, 4);
  }
  b.beam([x - .078, y, z], [x + .076, y, z], .078, TIMBER, 6);
  b.beam([x - .081, y, z], [x + .081, y, z], .04, IRON, 5);
}

function handcart(b: Masonry, broken: boolean) {
  const h = broken ? 0.32 : 0.41;
  b.beam([-.73, .31, -.21], [.73, .31, -.21], .052, TIMBER, 4);
  wheel(b, -.65, .31, -.21); wheel(b, .65, .31, -.21, broken);
  for (const x of [-.46, .46]) {
    b.beam([x, h, -.8], [x * .72, .2, 1.16], .059, TIMBER, 4);
    b.beam([x, .04, .34], [x, h, .34], .049, CHAR, 4);
    b.block(x, h, -.16, .062, .22, 1.17, TIMBER);
  }
  for (let i = -2; i <= 2; i++) b.block(i * .172, h, -.18, .157, .055, 1.16, i % 2 ? CHAR : TIMBER);
  b.block(0, h + .065, -.73, .86, .15, .062, CHAR);
  fuel(b, -.027, h + .04, -.22, b.simple ? 4 : 6);
  if (!broken) b.cloth(.28, h + .235, -.69, .26, .21, .62, SACK);
}

export function ashfieldWorkGround(b: Masonry, reach: string) {
  if (reach === 'pyres') {
    spur(b, -2.25, 12.35, -5.75, -3.33, 7);
    spur(b, 1.96, 6.85, 5.4, -4.85, 7);
    spur(b, 2.8, -3.65, 5.16, -.3, 6);
    spur(b, -2.64, -6.6, -5.64, 1.5, 6);
    spur(b, 7.44, -25.1, -4.12, 3.44, 5);
    spur(b, 15.96, -39.7, -6.22, -4.61, 7);
    for (const [i, p] of stations.entries()) {
      b.at(p.x, 0, p.z, p.yaw, 1, () => {
        deposit(b, -.39, .16, 2.15, 1.55, CINDER);
        deposit(b, .94, -.31, 1.21, 1.32, i % 2 ? CINDER : BASALT, .035);
        ruts(b, -.25, .93, 3.8, -.26);
        for (let j = 0; j < (b.simple ? 5 : 12); j++) {
          const q = b.random() * Math.PI * 2, r = .9 + b.random() * 1.5;
          b.slab(Math.cos(q) * r, .034, Math.sin(q) * r, .15 + b.random() * .29, .14 + b.random() * .38, b.random() < .58 ? CHAR : SLATE);
        }
      });
    }
    // A damaged shoulder to the original paving, where men habitually step off the flags.
    for (const side of [-1, 1]) for (let i = 0; i < 11; i++) {
      const z = 13.1 - i * 1.95, x = 0.78 * Math.sin(z * .17) + side * (2.2 + b.random() * .85);
      if (i % 4 !== 2) deposit(b, x, z, .47 + b.random() * .31, .89 + b.random() * .46, CINDER, .008);
      if (i % 4 === 1) b.slab(x + side * .18, .031, z + .32, .46, .66, PAVER);
    }
  } else if (reach === 'road') {
    for (const side of [-1, 1]) {
      ruts(b, 24 + side * 3, -91, 21, side * 0.018);
      for (let i = 0; i < 7; i++) {
        const z = -71 - 3.4 * i;
        b.slab(24 + side * (3.35 + b.random() * .25), .034, z, .68, .91 + b.random() * .48, i % 3 ? BASALT : PAVER);
      }
    }
    spur(b, 27.65, -101.4, 6.34, -1.69, 7);
    spur(b, 20.44, -100.4, -8.6, -4.16, 7);
    deposit(b, 17.7, -100.7, 2.6, 1.97, CINDER);
    deposit(b, 29.1, -103.2, 2.0, 1.21, CINDER);
  } else {
    spur(b, 21.85, -159.4, -4.3, -6.6, 8);
    spur(b, 26.72, -161.2, 4.05, -3.12, 6);
    spur(b, 16.73, -166.6, -9.6, -5.0, 8);
    for (const [x, z] of [[18.4, -166.1], [10.5, -170.6], [27.6, -164.1]]) deposit(b, x, z, 2.15, 1.3, CINDER);
    ruts(b, 19, -167.6, 7.8, .8);
  }
}

export function ashfieldWorksites(b: Masonry, reach: string) {
  if (reach === 'pyres') {
    for (const [i, p] of stations.entries()) {
      if (b.simple && i === 4) continue;
      b.at(p.x, 0, p.z, p.yaw, 1, () => {
        if (p.kind === 'sorting') sortingBench(b);
        else if (p.kind === 'cart') handcart(b, i > 2);
        else {
          b.block(-.14, -.036, .21, 1.64, .14, .29, PAVER);
          b.block(.04, -.033, -.38, 1.53, .13, .24, BASALT);
          fuel(b, -.31, .096, -.05, b.simple ? 6 : 8);
          fuel(b, .48, .092, -.18, b.simple ? 4 : 6);
          rake(b, .89, .055, .23, .23);
        }
      });
    }
  } else if (reach === 'road') {
    // Reused flags pin the disturbed soil at the lip of the root tunnel.
    for (const side of [-1, 1]) b.at(24 + 3.55 * side, 0, -72.9, side * 0.11, 1, () => {
      for (let i = 0; i < 3; i++) b.slab(side * .05, .075 - i * .012, i * -.74, .64 - i * .1, .72, i % 2 ? SLATE : BASALT, .1);
    });
    b.at(30.6, 0, -103.3, -.61, .88, () => handcart(b, true));
  } else {
    // A knocked-over load carrier and a small board for sorting the cleared yard's stone.
    b.at(18.14, 0, -165.28, -0.46, .91, () => handcart(b, true));
    b.at(10.58, 0, -170.58, 0.97, .84, () => sortingBench(b));
  }
}
