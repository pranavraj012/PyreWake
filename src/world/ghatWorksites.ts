import { LEVEL } from '../render/water.ts';
import { BASALT, BRASS, CHAR, IRON, LINEN, PAVER, SANDSTONE, SLATE, type Masonry, type Point } from './masonry.ts';
import type { Reach } from './reach.ts';
import { FERRY, LANDING_BOLLARDS, TOLL_COUNTER, WEST_PIER_BOWLS } from './regions/ghats.ts';

interface Hull { x: number; y: number; z: number; width: number; height: number; length: number; yaw: number }
export const GHAT_HULLS = {
  steps: { ...FERRY, y: -.35, width: 1.55, height: 1.45, length: 1.75, yaw: 1.12 },
  skiff: { x: 8.9, y: -.33, z: -43.8, width: 1.48, height: 1.4, length: 1.65, yaw: -.22 },
  ferry: { x: 7.7, y: -.34, z: -43.8, width: 2.22, height: 2.1, length: 2.2, yaw: .32 },
} satisfies Record<string, Hull>;

export function hullPoint(hull: Hull, [x, y, z]: Point): Point {
  const c = Math.cos(hull.yaw), s = Math.sin(hull.yaw);
  x *= hull.width; z *= hull.length;
  return [hull.x + x * c + z * s, hull.y + y * hull.height, hull.z + z * c - x * s];
}

const timber = 24;
const dryWood = 41;
const rope = 11;
const copper = 38;

const mix = (a: number, b: number, u: number) => a + (b - a) * u;
export function saggingLine(b: Masonry, from: Point, to: Point, sag: number, radius = .034) {
  const count = b.simple ? 6 : 10;
  let prev = from;
  for (let i = 1; i <= count; i++) {
    const u = i / count, next: Point = [mix(from[0], to[0], u),
      mix(from[1], to[1], u) - sag * Math.sin(Math.PI * u), mix(from[2], to[2], u)];
    b.beam(prev, next, radius, rope, b.simple ? 4 : 6);
    prev = next;
  }
}

export function coil(b: Masonry, x: number, y: number, z: number, r: number) {
  const count = b.simple ? 21 : 43;
  const point = (i: number): Point => {
    const u = i / count, a = u * Math.PI * 9.1, radius = r * (1 - u * .78);
    return [x + Math.cos(a) * radius, y + (.038 - .015 * u) + .012 * Math.sin(a * .29), z + Math.sin(a) * radius * .77];
  };
  for (let i = 0; i < count; i++) b.beam(point(i), point(i + 1), .021, rope, b.simple ? 4 : 5);
}

export function bollard(b: Masonry, x: number, z: number, top: number, height = .69) {
  const r = .14, cap = top + height;
  b.turned(x, top - .46, z, [[r, 0], [r, height + .33], [r * 1.22, height + .33],
    [r * 1.22, height + .44], [r * .9, height + .46]], b.simple ? 7 : 10, timber);
  for (const y of [top + .12, cap - .14]) {
    b.turned(x, y, z, [[r * 1.04, 0], [r * 1.04, .054]], 7, y > top + .2 ? rope : IRON);
  }
  b.beam([x - .26, cap - .20, z], [x + .26, cap - .20, z], .055, timber, 5);
}

function deckStructure(b: Masonry, x0: number, x1: number, z0: number, z1: number, top: number, tread: number) {
  const span = (z1 - z0) / Math.ceil((z1 - z0) / 2.45);
  const sides = [x0 + .32, x1 - .31];
  for (const x of sides) {
    b.block(x, top - .44, (z1 + z0) / 2, .23, .22, z1 - z0, timber);
    for (let z = z0 + .40; z < z1; z += span) {
      b.block(x, -.94, z, .26, top + .89, .33, timber);
      b.block(x, LEVEL - .16, z, .267, .26, .336, SLATE);
      if (!b.simple) b.beam([x, -.18, z - .53], [x, top - .27, z + .36], .073, timber, 5);
    }
  }
  for (let i = 0; i < Math.floor((z1 - z0) / tread); i++) {
    const z = z1 - tread * (.5 + i);
    for (const x of sides) {
      b.block(x + .014 * Math.sin(i * 2), top + .001, z, .045, .010, .043, IRON);
    }
  }
}

function tideFace(b: Masonry, x0: number, x1: number, z0: number, z1: number, y: number) {
  // Thin broken limescale at the high-water mark, above the live river, on slightly recessed blocks.
  const w = x1 - x0, d = z1 - z0;
  const count = Math.ceil(Math.hypot(w, d) / 1.26);
  for (let i = 0; i < count; i++) {
    const u = i / count, v = (i + .75 + .23 * b.random()) / count;
    const a: Point = [mix(x0, x1, u), y + .028 * b.random(), mix(z0, z1, u)];
    const c: Point = [mix(x0, x1, v), y + .034 * b.random(), mix(z0, z1, v)];
    const face: Point[] = [a, c, [c[0], c[1] + .04 + .042 * b.random(), c[2]], [a[0], a[1] + .047, a[2]]];
    b.face(face, i % 4 === 0 ? PAVER : SLATE, .75, .26);
    b.face([...face].reverse(), SLATE, .73, .25);
  }
}

function ferrySteps(b: Masonry) {
  deckStructure(b, .89, 5.11, -18.0, -12.02, .34, .36);
  const boat = GHAT_HULLS.steps;
  for (const { x, z, h } of LANDING_BOLLARDS) bollard(b, x, z, .34, h);
  const [left, right] = LANDING_BOLLARDS;
  const stern = hullPoint(boat, [-.23, .796, -2.50]);
  saggingLine(b, [left.x, 1.07, left.z], stern, .32, .049);
  saggingLine(b, [right.x, .95, right.z], hullPoint(boat, [-.52, .89, 1.84]), .17, .037);
  coil(b, 1.43, .342, -15.92, .28);
  coil(b, 4.84, .342, -16.06, .28);
  for (const x of [1.32, 2.07, 4.57]) {
    const z = -17.94, y = .31;
    b.beam([x, y, z], [x, .04, z - .061], .063, rope, 5);
    b.turned(x, .061, z - .14, [[.13, 0], [.17, .031], [.16, .19], [.13, .23]], 8, rope);
  }
  for (const { x, z } of WEST_PIER_BOWLS) {
    b.block(x, .245, z, .86, .108, .79, BASALT);
    b.block(x, .348, z, .92, .045, .83, PAVER);
  }
  for (const x of [-9.5, -4.50]) {
    saggingLine(b, [x, .73, -13.49], [x, .72, -15.53], .32);
    for (const z of [-13.49, -15.53]) bollard(b, x, z, .25, .58);
  }
  tideFace(b, -3.985, -3.985, -17.94, -12.01, LEVEL + .021);
  tideFace(b, -10.015, -10.015, -17.92, -12.0, LEVEL + .03);
}

function oarRack(b: Masonry) {
  for (const x of [-.89, .89]) {
    b.block(x, -.28, -.06, .18, 1.39, .27, timber);
    b.beam([x, .63, -.43], [x, .62, .31], .066, timber, 5);
    b.beam([x, .32, -.39], [x, .61, .19], .071, dryWood, 4);
  }
  b.beam([-.98, .69, -.12], [1.03, .67, -.04], .076, dryWood, 5);
  b.beam([-1.21, .76, .04], [1.12, .74, .14], .033, dryWood, 6);
  const blade: Point[] = [[-1.77, .756, -.14], [-1.80, .757, .11], [-1.50, .748, .24], [-1.13, .751, .04], [-1.52, .752, -.16]];
  const edge = blade.map(([x, y, z]): Point => [x, y + .028, z]);
  b.face(edge, dryWood);
  b.face([...blade].reverse(), timber);
  for (let i = 0; i < blade.length; i++) {
    const j = (i + 1) % blade.length;
    b.face([blade[i], blade[j], edge[j], edge[i]], timber);
  }
  b.beam([-1.66, .77, .037], [-1.09, .76, .05], .054, timber, 4);
  b.beam([-.93, .83, -.30], [1.26, .80, -.21], .043, dryWood, 5);
  b.beam([.92, .79, -.228], [1.39, .77, -.22], .076, timber, 6);
  // A hammock of spare netting is knotted under the rack, with a gap for the last repair.
  for (let i = 0; i < 8; i++) {
    const x = -.75 + i * .15;
    b.beam([x, .659, -.082], [x + .14, .23 + .07 * (i % 3), -.20], .010, rope, 4);
  }
  saggingLine(b, [-.78, .48, -.15], [.42, .51, -.14], .085, .010);
  coil(b, .80, .014, .23, .23);
}

function lanternWalk(b: Masonry) {
  deckStructure(b, 1, 7, -48, -41, .34, 1.25);
  b.at(7.94, .674, -37.23, Math.PI / 2, 1, () => oarRack(b));
  const postTop: Point = [7.28, 1.17, -42.5];
  saggingLine(b, postTop, hullPoint(GHAT_HULLS.skiff, [-.66, .73, .74]), .25);
  coil(b, 6.61, .342, -42.74, .24);
  for (const x of [-6.8, 8]) {
    for (const z of [-35.5, -39]) {
      b.block(x - .28, .663, z + .53, .55, .22, .61, SANDSTONE);
    }
  }
  for (const x of [-8.02, 10.015]) {
    b.block(x, -.38, -29.25, .42, .57, 1.81, SLATE);
    tideFace(b, x - .23, x + .23, -28.33, -28.33, LEVEL + .01);
  }
}

function fareCounter(b: Masonry) {
  b.block(0, -.02, -.21, 2.27, .76, .78, BASALT);
  b.slab(0, .84, -.18, TOLL_COUNTER.width, TOLL_COUNTER.depth, SANDSTONE, .13);
  b.block(-.58, .84, -.19, .55, .047, .53, timber);
  for (const x of [-.78, -.59, -.42]) {
    b.block(x, .888, -.19, .038, .014, .42, IRON);
  }
  b.turned(.26, .85, -.23, [[.15, 0], [.28, .123], [.25, .13], [.15, .047]], 9, copper);
  for (let i = 0; i < 5; i++) {
    const x = .24 + .09 * Math.sin(i * 2.1), z = -.24 + .10 * Math.cos(i * 2.1);
    b.turned(x, .90, z, [[.033, 0], [.034, .014]], 6, BRASS);
  }
  b.cloth(.74, .85, .243, .52, .49, .13, LINEN);
  b.beam([.67, .902, -.095], [1.00, .914, -.25], .023, dryWood, 5);
}

function gangPlank(b: Masonry, from: Point, to: Point, width: number) {
  const length = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const dx = (to[2] - from[2]) / length, dz = (from[0] - to[0]) / length;
  const at = (t: number, side: number, lift = 0): Point => [mix(from[0], to[0], t) + dx * side, mix(from[1], to[1], t) + lift, mix(from[2], to[2], t) + dz * side];
  const count = Math.max(4, Math.ceil(length / .22));
  for (let i = 0; i < count; i++) {
    const a = (i + .031) / count, c = (i + .969) / count;
    b.face([at(a, -width), at(c, -width), at(c, width), at(a, width)], dryWood);
    b.face([at(a, width), at(c, width), at(c, -width), at(a, -width)], timber);
  }
  for (const side of [-.73, .73]) b.beam(at(0, side * width, -.046), at(1, side * width, -.046), .068, timber, 5);
}

function tollQuay(b: Masonry) {
  deckStructure(b, 1, 7, -42, -31, .29, .46);
  tideFace(b, -8.97, .98, -31.002, -31.002, LEVEL + .014);
  tideFace(b, 7.02, 9.96, -31.002, -31.002, LEVEL + .021);
  b.at(TOLL_COUNTER.x, .39, TOLL_COUNTER.z, 0, 1, () => fareCounter(b));
  for (const x of [.93, 7.12]) {
    for (const z of [-32, -34, -36, -38]) saggingLine(b, [x, 1.09, z], [x, 1.09, z - 2], .21, .028);
  }
  const boat = GHAT_HULLS.ferry;
  saggingLine(b, [7.12, 1.12, -38], hullPoint(boat, [-.30, .85, 2.31]), .24, .041);
  saggingLine(b, [7.12, 1.12, -40], hullPoint(boat, [-.677, .71, -.40]), .33, .044);
  const gunwale = hullPoint(boat, [-.72, .766, .97]);
  gangPlank(b, [5.08, .301, -41.12], gunwale, .46);
  gangPlank(b, gunwale, hullPoint(boat, [-.33, .77, .97]), .46);
  coil(b, 6.57, .292, -39.61, .23);
}

export function ghatWorksites(b: Masonry, reach: Reach) {
  if (reach.id === 'ferry-steps') ferrySteps(b);
  else if (reach.id === 'lamp-banks') lanternWalk(b);
  else tollQuay(b);
}
