import { BASALT, CHAR, CINDER, IRON, LINEN, PAVER, SANDSTONE, SLATE, type Masonry, type Point } from './masonry.ts';
import { HUB_WORK_AREAS } from './regions/hub.ts';

const timber = 41;
const clay = 25;
const copper = 38;
const jute = 11;
const hide = 47;
const fadedCloth = 55;

function jar(b: Masonry, x: number, y: number, z: number, r: number, h: number) {
  b.turned(x, y, z, [[r * .69, 0], [r * .93, h * .14], [r, h * .55], [r * .74, h * .81],
    [r * .58, h * .91], [r * .67, h], [r * .47, h], [r * .41, h * .76]], b.simple ? 8 : 13, clay);
}

function dish(b: Masonry, x: number, y: number, z: number, r: number, mat: number) {
  b.turned(x, y, z, [[r * .53, 0], [r, r * .43], [r, r * .59], [r * .83, r * .59], [r * .58, r * .14]], 8, mat);
}

function weaveMat(b: Masonry, x: number, z: number, w: number, d: number, base: number) {
  const edge = [[-w * .5, d * .34], [-w * .35, d * .5], [w * .39, d * .45], [w * .5, d * .31],
    [w * .47, -d * .39], [w * .30, -d * .49], [-w * .46, -d * .46]];
  b.face(edge.map(([a, e], i): Point => [x + a, .025 + .004 * (i % 2), z + e]), base, .83);
  const lines = b.simple ? 11 : 18;
  for (let i = 0; i < lines; i++) {
    const px = x - w * .38 + w * .76 * i / (lines - 1);
    const inner = d * (.33 + .07 * Math.sin(i * 3.17)), outer = inner + d * .085;
    b.beam([px, .026, z + inner], [px + .02, .021, z + outer], .007, jute, 4);
  }
}

function restBench(b: Masonry) {
  const { width, depth } = HUB_WORK_AREAS.restBench;
  for (const x of [-1.13, .63]) b.block(x, 0, -.03, .51, .38, .62, BASALT);
  b.slab(-.27, .48, 0, width - .56, depth, PAVER, .12);
  b.slab(-.35, .503, .23, width * .63, .29, SANDSTONE, .048);
  b.block(1.34, 0, -.04, .59, .19, .62, SLATE);
  jar(b, 1.34, .19, -.05, .28, .37);
  dish(b, 1.34, .55, -.01, .16, copper);
  b.block(-.84, .48, -.19, .42, .044, .33, LINEN);
  b.block(-.75, .524, -.18, .37, .031, .29, fadedCloth);
  b.block(-.71, .555, -.20, .045, .012, .28, jute);
  for (const [x, z, w] of [[-1.25, .76, .75], [-.40, .86, .72], [.49, .72, .61], [.98, 1.41, .67]]) {
    b.slab(x, .033, z, w, .54, x < .2 ? SLATE : SANDSTONE, .035);
  }
}

function anvil(b: Masonry) {
  const stump = [[.39, 0], [.42, .067], [.39, .23], [.36, .57], [.33, .64]] as [number, number][];
  b.turned(0, 0, 0, stump, b.simple ? 8 : 12, timber);
  for (const y of [.15, .52]) b.turned(0, y, 0, [[.399 - .10 * y, 0], [.400 - .10 * y, .054]], 9, IRON);
  b.block(0, .64, 0, .64, .09, .47, IRON);
  b.block(-.07, .73, 0, .37, .15, .35, IRON);
  b.block(-.15, .88, 0, .71, .14, .36, IRON);
  b.slab(-.12, 1.035, 0, .77, .37, 14, .027);
  b.beam([.175, .94, 0], [.64, .992, .01], .107, IRON, 8);
  b.beam([.17, .953, .012], [.64, .996, .02], .053, 14, 5);
  b.beam([-.42, 1.055, -.128], [.15, 1.057, .10], .023, IRON, 5);
}

function bellows(b: Masonry) {
  const ribs = [
    [-.43, .29, .06], [-.31, .34, .21], [0, .30, .23], [.33, .19, .14], [.47, .095, .064],
  ];
  for (let n = 1; n < ribs.length; n++) {
    const [a, w, open] = ribs[n - 1], [c, width, gap] = ribs[n];
    const lower: Point[] = [[-w,.02,a],[w,.02,a],[width,.02,c],[-width,.02,c]];
    const upper: Point[] = [[-w,open,a],[w,open,a],[width,gap,c],[-width,gap,c]];
    b.face(lower, timber);
    b.face([...upper].reverse(), timber);
    b.face([lower[0], lower[3], upper[3], upper[0]], hide);
    b.face([lower[1], upper[1], upper[2], lower[2]], hide);
    for (const side of [-1, 1]) for (const f of [.28, .63]) {
      b.beam([side * w, .02 + (open - .02) * f, a], [side * width, .02 + (gap - .02) * f, c], .018, hide, 4);
    }
  }
  b.face([[-.29, .02, -.43], [-.29, .06, -.43], [.29, .06, -.43], [.29, .02, -.43]], hide);
  b.beam([0,.07,.44], [0,.071,.83], .049, IRON, 6);
  b.beam([.025,.15,-.3], [.032,.16,-.77], .04, timber, 5);
}

function forge(b: Masonry) {
  const { width, depth } = HUB_WORK_AREAS.forge;
  b.block(0, -.15, 0, width, .19, depth, BASALT);
  for (const x of [-1.65, -.66, .30, 1.44]) b.slab(x, .059, .97, .89, .42, PAVER, .07);
  for (const x of [-2.0, 2.0]) {
    b.block(x, .045, -.96, .28, 2.65, .26, timber);
    b.block(x, .044, .96, .30, 2.48, .25, timber);
    b.beam([x, 2.42, .96], [x, 2.68, -.96], .105, timber, 4);
    b.beam([x, 1.76, -.96], [x + .46 * Math.sign(-x), 2.63, -.96], .072, CHAR, 4);
  }
  b.beam([-2.16, 2.50, 1.04], [2.16, 2.50, 1.04], .083, timber, 5);
  b.beam([-2.18, 2.71, -1.04], [2.18, 2.71, -1.04], .106, timber, 5);
  for (let i = 0; i < (b.simple ? 6 : 10); i++) {
    const x = -2.10 + i * 4.18 / (b.simple ? 5 : 9);
    b.beam([x, 2.74 + .039 * Math.cos(i), -1.09], [x - .03, 2.52, .98 - i % 3 * .07], .055, CHAR, 4);
  }
  const clothCols = b.simple ? 8 : 14;
  for (const [lo, hi, mat] of [[-2.13, .55, fadedCloth], [.60, 2.14, 53]]) {
    for (let i = 0; i < clothCols; i++) {
      const a = lo + (hi - lo) * i / clothCols, c = lo + (hi - lo) * (i + 1) / clothCols;
      const hang = (x: number) => 2.48 - .16 * Math.abs(Math.sin(x * 2.2)) + .024 * Math.sin(x * 19);
      const face: Point[] = [[a, hang(a), 1.14], [c, hang(c), 1.14], [c, 2.78, -1.10], [a, 2.78, -1.10]];
      b.face(face, mat); b.face([...face].reverse(), mat, .86);
    }
  }
  for (const x of [-1.97, -1.91, .51, .57, 1.92, 2.00]) {
    b.beam([x, 2.53, .96], [x, 2.43, 1.16], .021, jute, 4);
  }

  b.block(-1.17, .041, -.22, 1.52, .60, 1.31, BASALT);
  b.block(-1.17, .63, -.22, 1.67, .15, 1.38, SANDSTONE);
  b.block(-1.15, .78, -.60, 1.44, .19, .38, CHAR);
  b.block(-1.19, .782, -.09, .89, .025, .63, CINDER);
  for (const x of [-1.59, -1.36, -1.03]) {
    const z = -.14 + .1 * Math.sin(x * 11);
    b.at(x, .81, z, x * .5, 1, () => b.slab(0, .087, 0, .22, .26, CHAR, .081));
  }
  b.at(-.24, .69, -.32, -Math.PI * .47, .83, () => bellows(b));
  for (const x of [.43, 1.69]) b.block(x, .04, -.19, .19, .67, .73, timber);
  for (let i = 0; i < 3; i++) b.block(1.06, .70, -.53 + i * .25, 1.59, .093, .226, timber);
  b.beam([.55,.83,-.38], [1.64,.82,-.20], .042, IRON, 4);
  b.beam([.63,.83,-.36], [1.56,.85,-.45], .033, IRON, 4);
  b.beam([.47,.87,.03], [1.06,.85,.19], .052, timber, 5);
  b.block(1.02, .80, .16, .12, .115, .30, IRON);
  b.at(1.45, .80, .02, .17, 1, () => b.block(0, 0, 0, .57, .045, .33, hide));
  jar(b, 1.60, .045, .50, .33, .49);
}

function ashTable(b: Masonry) {
  const { width, depth } = HUB_WORK_AREAS.ashTable;
  for (const x of [-.39, .39]) b.block(x, .012, 0, .16, .33, .57, timber);
  b.block(0, .326, 0, width, .077, depth, timber);
  b.block(-.16, .403, 0, .72, .029, .53, fadedCloth);
  dish(b, -.33, .432, -.03, .21, copper);
  dish(b, .17, .431, -.035, .18, clay);
  b.turned(-.33, .459, -.03, [[.103, 0], [.113, .016], [.071, .035]], 8, 21);
  for (let i = 0; i < 7; i++) {
    const px = .16 + .12 * Math.cos(i * 2.39), pz = -.032 + .12 * Math.sin(i * 2.39);
    b.turned(px, .479, pz, [[.018, 0], [.025, .018], [.017, .035]], 6, i % 3 ? clay : 20);
  }
  b.block(.43, .404, .131, .13, .022, .25, SLATE);
  for (let i = 0; i < 4; i++) b.block(.412, .426, .064 + i * .043, .035, .002, .010, PAVER);
  b.beam([.54, .415, -.175], [.24, .436, -.25], .013, LINEN, 4);
}

export function lastPyreHabitation(b: Masonry) {
  for (const [key, draw] of [['forge', forge], ['anvil', anvil], ['ashTable', ashTable], ['restBench', restBench]] as const) {
    const { x, z } = HUB_WORK_AREAS[key];
    b.at(x, 0, z, 0, 1, () => draw(b));
  }
  weaveMat(b, 9.10, 4.25, 1.64, 1.35, fadedCloth);
  weaveMat(b, 7.75, 5.18, 1.39, .94, SLATE);
  for (const [x, z, w, d] of [[-14.01, 1.84, .85, .67], [-13.1, 1.54, .94, .77], [-12.08, 1.34, .96, .79], [-11.16, 1.04, .80, .69]]) {
    b.slab(x, .033, z, w, d, SLATE, .018);
  }
}
