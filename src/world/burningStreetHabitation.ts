import { BASALT, BRASS, CHAR, CINDER, IRON, LIME, LINEN, MADDER, PAVER, SANDSTONE, SLATE, type Masonry, type Point } from './masonry.ts';
import type { Reach } from './reach.ts';

const timber = 41;
const clay = 25;
const rope = 11;
const sootLinen = 53;

const turn = Math.PI / 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Continue the inhabited floor from the house plinth to the street without crossing a travel lane. */
export function streetApron(b: Masonry, width: number, inset: number) {
  const front = Math.max(.84, inset);
  b.block(0, -.24, (front - .36) / 2, width, .235, front + .36, BASALT);
  const count = Math.ceil(width / 1.37);
  const course = width / count;
  for (let i = 0; i < count; i++) {
    const x = (i + .5) * course - width / 2;
    b.block(x, -.06, front - .18, course - .024, .087 + (i % 3) * .013, .34, i % 3 === 1 ? SANDSTONE : SLATE);
  }
  b.block(0, -.045, .36, width * .63, .16, .56, PAVER);
}

function pot(b: Masonry, x: number, y: number, z: number, r: number, h: number, mat = clay) {
  // Open mouth, shoulder and scored rim remain readable against soot-dark joinery.
  b.turned(x, y, z, [[r * .56, 0], [r * .89, h * .12], [r, h * .42], [r * .76, h * .76],
    [r * .51, h * .85], [r * .61, h * .96], [r * .60, h], [r * .43, h], [r * .37, h * .66]], b.simple ? 8 : 12, mat);
}

function bowl(b: Masonry, x: number, y: number, z: number, r: number, mat = clay) {
  b.turned(x, y, z, [[r * .64, 0], [r, r * .47], [r, r * .61], [r * .84, r * .61], [r * .68, r * .15]], b.simple ? 8 : 12, mat);
}

function bench(b: Masonry, width: number, depth: number, height: number) {
  for (const side of [-1, 1]) {
    b.block(side * (width / 2 - .19), 0, 0, .15, height, depth * .88, timber);
    b.beam([side * (width / 2 - .25), .17, 0], [side * width * .22, height, 0], .045, CHAR, 4);
  }
  for (let i = -1; i <= 1; i++) b.block(0, height, i * depth / 3, width + .04 * i, .084, depth / 3 - .014, timber);
}

function linenStack(b: Masonry, x: number, y: number, z: number, width: number, layers: number) {
  for (let i = 0; i < layers; i++) {
    b.at(x + .031 * (i % 2), y + i * .064, z - i * .013, (i % 3 - 1) * .08, 1,
      () => b.block(0, 0, 0, width - i * .034, .06, .48 - i * .018, i % 3 === 1 ? sootLinen : LINEN));
  }
  b.block(x + width * .24, y + layers * .064 - .003, z - .024, .038, .018, .42, rope);
}

function smear(b: Masonry, x: number, y: number, z: number, rx: number, rz: number, mat: number) {
  const rim: Point[] = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 2 * Math.PI / 9, uneven = .67 + .33 * b.random();
    rim.push([x + Math.cos(a) * rx * uneven, y, z - Math.sin(a) * rz * uneven]);
  }
  b.face(rim, mat, .82, .18);
}

function hearth(b: Masonry) {
  b.block(0, .02, -.18, 3.88, .18, 1.68, PAVER);
  b.block(-.22, .20, -.37, 3.44, 2.32, .28, SANDSTONE);
  for (const side of [-1, 1]) {
    b.block(side * .69 - .35, .20, .01, .39, .95, .78, BASALT);
    b.block(side * .69 - .35, .85, .06, .48, .22, .82, LIME);
  }
  b.arch(-.35, .99, .07, .51, .36, .77, SANDSTONE);
  b.block(-.35, .21, -.20, 1.01, .95, .08, CHAR);
  b.block(-.35, 1.45, .01, 1.62, .15, .87, PAVER);
  b.block(-.35, 1.59, -.23, 1.15, .84, .42, BASALT);
  // Smoke rises off-centre where the plaster and mantel are burnt through.
  b.face([[-1.00, 1.42, .397], [.09, 1.40, .397], [-.03, 1.85, .397], [-.39, 2.19, .397], [-.81, 2.05, .397]], CHAR, .71, .20);
  b.block(-.35, .205, .34, .94, .043, .77, CINDER);
  b.beam([-.78, .29, .15], [-.20, .25, .59], .073, CHAR, 5);
  b.beam([-.15, .30, .08], [-.65, .29, .46], .065, CHAR, 4);
  pot(b, -.38, .27, .39, .233, .39, IRON);
  b.at(1.12, .20, .18, -.08, 1, () => {
    bench(b, 1.07, .48, .42);
    bowl(b, -.30, .51, .01, .16, 38);
    linenStack(b, .19, .51, 0, .46, 3);
  });
  pot(b, 1.52, .20, .53, .24, .53);
  pot(b, 1.75, .21, -.06, .17, .34);
  b.beam([-1.55, .22, .42], [-1.67, 1.42, -.09], .037, timber, 5);
  smear(b, -.30, .205, .61, .64, .21, CHAR);
}

function wheel(b: Masonry, x: number, y: number, z: number) {
  const r = .62, ring = 12;
  for (let i = 0; i < ring; i++) {
    const a = i * 2 * Math.PI / ring, end = (i + 1) * 2 * Math.PI / ring;
    const point = (angle: number): Point => [x, y + Math.cos(angle) * r, z + Math.sin(angle) * r];
    b.beam(point(a), point(end), .063, i % 3 === 0 ? IRON : timber, 4);
    if (i % 2 === 0) b.beam([x, y, z], point(a), .036, timber, 4);
  }
  b.beam([x - .11, y, z], [x + .12, y, z], .115, IRON, 8);
}

function evacuationCart(b: Masonry) {
  for (const x of [-.81, .81]) {
    wheel(b, x, .72, .10);
    b.beam([x * .8, .88, -1.06], [x * .77, .31, 1.63], .059, timber, 4);
    for (const z of [-.92, .84]) b.block(x * .98, .84, z, .13, .76, .14, CHAR);
    for (const y of [1.03, 1.32]) b.block(x, y, -.08, .09, .24, 1.83, timber);
  }
  b.beam([-.84, .72, .10], [.84, .72, .10], .068, IRON, 6);
  for (let i = 0; i < 6; i++) b.block((i - 2.5) * .272, .85, -.05, .254, .11, 1.96 - (i % 3) * .11, timber);
  b.block(0, .99, -.96, 1.63, .51, .12, CHAR);
  b.at(-.43, .96, -.48, -.24, 1, () => linenStack(b, 0, 0, 0, .62, 5));
  pot(b, .31, .96, -.58, .20, .51);
  b.cloth(.45, 1.32, -.13, .57, .7, .21, sootLinen);
  b.beam([-.57, 1.35, .57], [.73, 1.16, -.68], .024, rope, 4);
}

function cuttingTable(b: Masonry) {
  bench(b, 3.36, 1.23, .85);
  b.block(-.44, .935, .07, 1.95, .032, .96, LINEN);
  b.cloth(-.51, 1.06, .61, 1.60, .69, .15, LINEN);
  b.cloth(-.92, 1.04, .62, .07, .61, .153, MADDER);
  linenStack(b, .92, .935, .05, 1.03, 4);
  b.beam([-1.41, .99, -.29], [.41, .99, -.29], .044, BRASS, 5);
  for (let i = 0; i < 7; i++) b.block(-1.27 + .25 * i, 1.01, -.25, .018, .026, .04, IRON);
  b.beam([-.36, .982, .33], [-.05, .985, .19], .026, IRON, 4);
  b.beam([-.36, .982, .33], [-.02, .982, .42], .026, IRON, 4);
  b.beam([-.50, 1.0, .31], [-.31, .99, .34], .046, BRASS, 6);
  for (const [x, len, mat] of [[-1.02, 1.20, sootLinen], [.28, 1.53, MADDER], [.72, 1.32, LINEN]]) {
    b.beam([x - len * .5, .31, -.25], [x + len * .5, .31, -.25], .146, mat, 8);
  }
  b.at(2.03, 0, -.12, -.25, .86, () => { pot(b, 0, 0, 0, .26, .47); });
}

function packingCounter(b: Masonry) {
  bench(b, 2.94, 1.08, .79);
  linenStack(b, -.65, .874, .10, 1.10, 5);
  linenStack(b, .65, .874, .02, 1.04, 3);
  b.beam([.21, .91, -.35], [1.19, .91, -.38], .058, rope, 6);
  b.block(.51, .18, -.16, 1.10, .16, .79, timber);
  for (const x of [.06, .95]) b.block(x, .34, -.16, .13, .44, .66, CHAR);
  for (let i = 0; i < 3; i++) b.block(.50, .40 + i * .12, .20, 1.04, .095, .066, timber);
  b.at(-1.13, 0, .13, .28, .9, () => {
    pot(b, 0, 0, 0, .30, .59);
    bowl(b, .11, .58, .03, .204);
  });
}

function collapsedCanopy(b: Masonry) {
  // The fallen ridge still holds one sail. A snapped foot and its splice show on the near end.
  const ridgeA: Point = [-2.24, 1.33, -.67], ridgeB: Point = [2.37, .43, -1.51];
  const hemA: Point = [-2.37, .16, 1.59], hemB: Point = [2.03, .18, 1.23];
  b.beam(ridgeA, ridgeB, .12, CHAR, 5);
  b.beam(hemA, [2.18, .22, 1.20], .086, timber, 4);
  b.beam([-2.38, .15, -1.36], ridgeA, .095, CHAR, 4);
  b.beam(ridgeA, hemA, .079, timber, 4);
  b.beam([-.05, .89, -1.07], [-.07, .19, 1.41], .079, timber, 5);
  b.beam(ridgeB, hemB, .085, CHAR, 4);
  b.beam([2.03, .18, 1.23], [2.43, .066, 1.75], .065, timber, 4);
  const count = b.simple ? 6 : 11;
  const point = (u: number, v: number): Point => [
    lerp(lerp(ridgeA[0], ridgeB[0], u), lerp(hemA[0], hemB[0], u), v),
    lerp(lerp(ridgeA[1], ridgeB[1], u), lerp(hemA[1], hemB[1], u), v)
      + .064 * Math.sin(u * 31) * v - .12 * Math.sin(v * Math.PI),
    lerp(lerp(ridgeA[2], ridgeB[2], u), lerp(hemA[2], hemB[2], u), v),
  ];
  for (let i = 0; i < count; i++) {
    const u0 = i / count, u1 = (i + 1) / count, torn = i > count * .48;
    const hem = (u: number) => torn ? .57 + .37 * Math.abs(Math.sin(u * 77.3)) : .99;
    for (const [a, d, mat] of [[0, .54, LINEN], [.54, 1, sootLinen]]) {
      const face = [point(u0, Math.min(a, hem(u0))), point(u1, Math.min(a, hem(u1))),
        point(u1, Math.min(d, hem(u1))), point(u0, Math.min(d, hem(u0)))];
      b.face(face, mat);
      b.face([...face].reverse(), mat, .74);
    }
  }
  for (let i = 0; i < 5; i++) b.block(-2.21, .31 + .065 * i, 1.43 - i * .10, .19, .024, .087, rope);
  b.at(.86, .033, 1.42, -.23, 1, () => linenStack(b, 0, 0, 0, .79, 3));
}

function loom(b: Masonry) {
  b.block(0, -.19, -.19, 3.86, .2, 2.11, SANDSTONE);
  for (const side of [-1, 1]) {
    const x = side * 1.15;
    b.block(x, 0, .42, .16, 2.43, .16, timber);
    b.block(x, 0, .03, .21, .11, 1.08, CHAR);
    b.beam([x, .05, -.49], [x, 1.43, .39], .063, timber, 4);
    b.block(x, .62, .44, .21, .11, .21, IRON);
    b.block(x, 2.18, .44, .21, .13, .21, IRON);
  }
  b.beam([-1.34, 2.30, .42], [1.34, 2.30, .42], .101, timber, 8);
  b.beam([-1.29, .62, .42], [1.35, .62, .42], .097, timber, 8);
  b.beam([-1.18, 1.37, .47], [.92, 1.42, .50], .045, CHAR, 4);
  const panel = (a: number, c: number, mat: number, top: number, foot: number) => {
    const p: Point[] = [[a, foot, .525], [c, foot - .023, .525], [c, top + .025, .477], [a, top, .477]];
    b.face(p, mat); b.face([...p].reverse(), mat, .76);
  };
  panel(-1, .93, LINEN, 1.40, .65);
  panel(-1, .93, MADDER, .84, .73);
  panel(-1, .93, sootLinen, .90, .85);
  for (let i = 0; i < (b.simple ? 14 : 26); i++) {
    const x = -1 + 1.92 * i / (b.simple ? 13 : 25);
    b.beam([x, 2.28, .50], [x + .04 * Math.sin(i), i % 7 === 2 ? 1.77 : 1.40, .49], i % 4 ? .009 : .015, i % 5 ? LINEN : MADDER, 4);
  }
  b.beam([.25, 1.20, .51], [.62, 1.30, .55], .038, timber, 6);
  b.at(-1.48, 0, .41, .1, .73, () => { pot(b, 0, 0, 0, .27, .49); });
  b.at(1.48, 0, -.03, -.31, .72, () => { bench(b, .85, .54, .49); linenStack(b, 0, .58, .02, .70, 4); });
}

function washStation(b: Masonry) {
  b.block(0, -.16, -.29, 4.38, .22, 1.98, SLATE);
  b.block(-.72, .06, -.18, 1.60, .61, .81, BASALT);
  b.block(-.72, .59, -.18, 1.83, .11, 1.24, PAVER);
  for (const side of [-1, 1]) {
    b.block(-.72 + side * .84, .68, -.18, .16, .20, 1.20, LIME);
    b.block(-.72, .68, -.18 + side * .53, 1.65, .19, .16, LIME);
  }
  b.block(-.72, .701, -.18, 1.45, .015, .89, SLATE);
  b.block(-.72, .68, -.68, .58, .69, .22, LIME);
  b.beam([-.72, 1.18, -.58], [-.72, 1.18, -.21], .048, BRASS, 6);
  b.beam([-.72, 1.18, -.21], [-.72, 1.07, -.12], .046, BRASS, 6);
  bowl(b, -.26, .716, -.17, .25, 38);
  b.cloth(-1.12, .94, .39, .49, .63, .11, LINEN);
  b.at(.94, .061, -.08, 0, 1, () => {
    bench(b, 1.44, .69, .68);
    linenStack(b, -.17, .77, 0, .87, 6);
    bowl(b, .49, .77, -.09, .142, 38);
  });
  pot(b, 1.60, .062, .52, .27, .62);
  smear(b, -.52, .061, .50, .61, .29, BASALT);
}

function vigilShelf(b: Masonry) {
  b.block(0, .01, -.05, 2.42, .23, .96, PAVER);
  b.block(0, .23, -.22, 2.21, .25, .69, SANDSTONE);
  for (const [x, z, r] of [[-.72,.04,.15],[-.33,-.1,.12],[.66,.02,.17],[.8,-.23,.10]]) {
    bowl(b, x, .49, z, r);
    b.block(x, .5, z + r * .27, .024, .019, .052, CHAR);
  }
  linenStack(b, .19, .48, -.10, .55, 2);
}

function bierCover(b: Masonry) {
  // Height and width taper to the foot, and the loose ends drop over the edge of the bier.
  const ribs = [[-1.26, .13, .05], [-1.17, .28, .17], [-.94, .36, .31], [-.69, .38, .22],
    [-.45, .54, .29], [-.12, .55, .29], [.22, .48, .22], [.67, .40, .16], [1.07, .34, .19], [1.30, .19, .06]];
  const cols = b.simple ? 8 : 14;
  const point = (angle: number, row: number): Point => {
    const [z, w, h] = ribs[row];
    const across = Math.sin(angle), crown = Math.cos(angle);
    return [w * across + .046 * (row / ribs.length), .66 + h * crown - .074 * Math.abs(across) ** 6
      + .019 * Math.sin(angle * 19 + row * .23), z + .038 * across];
  };
  for (let row = 0; row < ribs.length - 1; row++) {
    for (let i = 0; i < cols; i++) {
      const a = (i / cols - .5) * Math.PI, c = ((i + 1) / cols - .5) * Math.PI;
      b.face([point(a, row), point(a, row + 1), point(c, row + 1), point(c, row)],
        i === 0 || i === cols - 1 ? sootLinen : LINEN, .9, .36);
    }
  }
  for (const row of [0, ribs.length - 1]) {
    const [z, w] = ribs[row];
    const hem = (i: number): Point => [(i / cols - .5) * w * 2 + .046 * row / ribs.length,
      .61 - .13 * Math.sin(Math.PI * i / cols) + .024 * Math.sin(i * 2.5), z + .046 * (row ? 1 : -1)];
    for (let i = 0; i < cols; i++) {
      const a = point((i / cols - .5) * Math.PI, row), c = point(((i + 1) / cols - .5) * Math.PI, row);
      const face = [a, c, hem(i + 1), hem(i)];
      b.face(row ? [...face].reverse() : face, sootLinen, .79, .41);
    }
  }
}

export function burningHabitation(b: Masonry, reach: Reach) {
  if (reach.id === 'cinder-gate') {
    b.at(8.97, 0, -3.65, -turn, 1, () => hearth(b));
    b.at(-6.22, 0, -22.87, Math.PI, 1, () => evacuationCart(b));
    b.at(-8.80, 0, -18.10, turn, .9, () => {
      b.block(0, .012, -.20, 1.85, .21, 1.06, PAVER);
      pot(b, -.46, .222, -.12, .29, .59);
      pot(b, .14, .222, .03, .25, .46);
      bowl(b, .63, .223, -.20, .21);
    });
  } else if (reach.id === 'cloth-market') {
    b.at(-12.81, 0, -5.30, turn, 1, () => packingCounter(b));
    b.at(-12.81, 0, -23.7, turn, 1, () => cuttingTable(b));
    b.at(18.07, 1.2, -24.0, -turn, 1, () => loom(b));
    b.at(0, 0, -29, 0, 1, () => collapsedCanopy(b));
    b.at(-12.55, 0, -35.5, turn, 1, () => {
      b.block(0, .016, -.22, 2.78, .21, 1.25, PAVER);
      for (const x of [-.88, .13, .72]) pot(b, x, .229, -.22, .28, .50, clay);
      b.cloth(.25, .75, .4, 1.50, .49, .12, sootLinen);
    });
    b.at(-12.57, 0, -44.9, turn, 1, () => {
      bench(b, 2.82, 1.06, .73);
      linenStack(b, -.61, .814, 0, 1.27, 4);
      linenStack(b, .65, .814, -.06, .88, 6);
    });
  } else {
    b.at(-13.92, 0, -30.74, turn, 1, () => washStation(b));
    b.at(-13.62, 0, -43.20, turn, 1, () => vigilShelf(b));
    b.at(13.70, 0, -43.62, -turn, 1, () => vigilShelf(b));
    b.at(9.5, 0, -42, 0, 1, () => bierCover(b));
  }
}
