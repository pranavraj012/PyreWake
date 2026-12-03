import { BASALT, BRASS, CHAR, IRON, LIME, LINEN, MADDER, Masonry, PAVER, SANDSTONE, SLATE, type Point } from './masonry.ts';

// The courses of a pillar become wider at the foot, the impost and the drip moulding.
function pier(b: Masonry, x: number, z: number, height: number, radius: number, mat: number) {
  const r = radius;
  b.turned(x, 0, z, [[r * 1.39, 0], [r * 1.39, 0.18], [r * 1.16, 0.24], [r * 1.16, 0.43], [r, 0.51],
  [r * 0.82, height - 0.51], [r * 1.02, height - 0.45], [r * 1.19, height - 0.28], [r * 1.27, height - 0.2], [r * 1.27, height]], b.simple ? 6 : 8, mat);
}

function cornice(b: Masonry, w: number, d: number, h: number, mat: number) {
  b.block(0, h, 0, w, 0.18, d, mat);
  b.block(0, h + 0.18, 0, w + 0.34, 0.12, d + 0.34, PAVER);
  b.block(0, h + 0.3, 0, w + 0.54, 0.13, d + 0.54, mat);
}

function canopy(b: Masonry, r: number) {
  const profile: [number, number][] = [[1.05, 0], [1.12, 0.08], [1.11, 0.17], [0.91, 0.22], [0.92, 0.3], [0.87, 0.48], [0.7, 0.69], [0.46, 0.86], [0.2, 1.0], [0.12, 1.11]];
  b.turned(0, 0, 0, profile.map(([a, h]) => [a * r, h * r]), b.simple ? 12 : 24, PAVER, 0.045);
  b.turned(0, r * 1.1, 0, [[r * 0.1, 0], [r * 0.18, r * 0.11], [r * 0.11, r * 0.2], [r * 0.045, r * 0.28], [r * 0.025, r * 0.68]], 8, BRASS);
}

// Open mourning pavilions. Sky and river remain visible between their columns.
export function pavilion(b: Masonry, r: number, mat = BASALT) {
  b.block(0, -0.34, 0, 2 * r + 0.82, 0.47, 2 * r + 0.82, mat);
  b.block(0, 0.13, 0, 2 * r + 0.44, 0.16, 2 * r + 0.44, PAVER);
  const h = 2.05 * r;
  for (const x of [-r, r]) for (const z of [-r, r]) pier(b, x, z, h, 0.16 * r, mat);
  for (let i = 0; i < 4; i++) b.at(0, 0, 0, i * Math.PI / 2, 1, () => b.arch(0, h * 0.79, r, r * 0.84, r * 0.5, r * 0.32, mat));
  cornice(b, 2 * r + 0.23, 2 * r + 0.23, h * 0.79 + r * 0.74, mat);
  b.at(0, h * 0.79 + r * 0.74 + 0.43, 0, 0, 1, () => canopy(b, 1.23 * r));
}

// A staggered brick spire with an open lantern above the enclosed chamber.
export function watchTower(b: Masonry, height: number, r: number, roof: 'dome' | 'spire' = 'dome') {
  b.turned(0, -5.4, 0, [[r * 1.24, 0], [r * 1.22, 4.43]], 8, BASALT);
  b.turned(0, -1, 0, [[r * 1.22, 0], [r * 1.22, 1.4], [r * 1.07, 1.6], [r, height - 1], [r * 1.09, height - 0.77], [r * 1.09, height - 0.5], [r, height - 0.34], [r, height]],
    8, BASALT);
  for (let i = 0; i < 8; i++) b.at(0, 0, 0, i * Math.PI / 4, 1, () => {
    b.block(0, 1.0, r * 0.94, r * 0.23, height - 3, r * 0.22, SANDSTONE);
    b.arch(0, height * 0.62, r * 0.98, r * 0.17, r * 0.28, r * 0.14, PAVER, false);
    b.block(0, height * 0.62 - r * 0.69, r * 0.98, r * 0.26, r * 0.72, 0.11, CHAR);
  });
  if (roof === 'dome') b.at(0, height - 0.84, 0, Math.PI / 4, 1, () => pavilion(b, r * 0.70));
  else b.turned(0, height - 1, 0, [[r * 1.04, 0], [r * 0.99, 0.38], [r * 0.85, 0.45], [r * 0.72, r * 0.83], [r * 0.83, r * 0.9], [r * 0.56, r * 1.05], [r * 0.41, r * 1.7], [r * 0.14, r * 2.57], [r * 0.04, r * 2.98]], 8, SANDSTONE);
}

// Front faces +Z. Floors sit behind actual openings and leave a deep shadow below a cantilevered balcony.
export function houseFront(b: Masonry, width: number, depth: number, variant: number, style: 'market' | 'ward' | 'river', lowRoof = false) {
  const stone = style === 'river' ? SLATE : variant % 3 === 0 ? SANDSTONE : BASALT;
  const stucco = style === 'ward' ? LIME : variant % 3 === 1 ? SANDSTONE : PAVER;
  const spring = 2.03 + (variant % 3) * 0.17, bay = width / 2 - 0.59, top = spring + bay * 0.52 + 0.78;
  const up = 3.06 + (variant % 4) * 0.34, h = lowRoof ? top + .23 : top + up, rz = -depth / 2;
  b.block(0, -0.62, rz, width, 0.8, depth + 0.1, BASALT);
  b.block(0, 0.18, -depth + 0.25, width, h - 0.18, 0.50, stone);
  for (const sign of [-1, 1]) {
    b.block(sign * (width / 2 - 0.23), 0.16, rz, 0.46, h - 0.16, depth, stone);
    b.at(sign * (width / 2 - 0.31), 0.16, 0, 0, 1, () => pier(b, 0, 0, spring, 0.35, PAVER));
  }
  b.arch(0, spring, 0, bay, bay * 0.52, 0.76, stone);
  b.block(0, top - 0.18, rz, width + 0.24, 0.33, depth + 0.74, stone);
  b.block(0, top + 0.05, rz, width + 0.46, 0.15, depth + 1.05, PAVER);

  if (lowRoof) {
    // The upper rooms burnt away here, leaving the back wall and the broken roof beam exposed.
    b.block(-width * .24, h, -depth + .25, width * .51, .74, .5, stone);
    b.beam([-width * .42, h + .31, -depth + .66], [width * .38, h - .04, -.22], .14, CHAR, 4);
    for (const x of [-width * .31, width * .13]) {
      b.beam([x, top - .67, -.2], [x, top - .28, .84], .105, CHAR, 4);
      b.cloth(x, top - .32, .79, width * .19, .52, .12, style === 'ward' ? LINEN : MADDER);
    }
    return h;
  }

  const windows = width > 8.2 ? 3 : 2, span = (width - 0.58) / windows, base = top + 0.28, mid = base + up * 0.53;
  for (let i = 0; i < windows; i++) {
    const x = (i - (windows - 1) / 2) * span, w = span * 0.34, archRise = up * 0.26;
    const recess = variant % 3 === 0 ? 0.16 : 0.42;
    b.block(x, base, -recess, span, 0.60, 0.52, stucco);
    for (const s of [-1, 1]) b.block(x + s * (span * 0.5 - (span * 0.5 - w) / 2), base + 0.58, -recess, span * 0.5 - w, up - 0.58, 0.53, stucco);
    b.arch(x, mid, -recess, w, archRise, 0.54, stucco);
    b.block(x, mid + archRise + w * 0.18, -recess, span * 0.75, Math.max(0.2, h - (mid + archRise + w * 0.18)), 0.53, stucco);
    b.block(x, base + 0.52, 0.02, 2 * w + 0.33, 0.12, 0.9, PAVER);
    if ((i + variant) % 3 === 0) {
      // A pierced screen lies behind the reveal and casts diagonal shadows.
      for (let j = -2; j <= 2; j++) {
        const x0 = x + j * w * 0.31;
        b.beam([x0 - w * 0.17, base + 0.66, -recess - 0.36], [x0 + w * 0.17, mid + archRise * 0.45, -recess - 0.36], 0.035, CHAR, 4);
        b.beam([x0 + w * 0.17, base + 0.66, -recess - 0.37], [x0 - w * 0.17, mid + archRise * 0.45, -recess - 0.37], 0.035, CHAR, 4);
      }
    } else if (style === 'market' && i === 0) {
      b.cloth(x, mid + 0.14, -0.01, w * 1.5, up * 0.58, 0.32, variant % 2 ? LINEN : MADDER);
    }
  }
  const balcony = variant % 3 !== 0 || style === 'ward';
  if (balcony) {
    b.block(0, top - 0.13, 0.57, width - 0.4, 0.21, 1.3, CHAR);
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * (width - 1.05) / 4;
      b.beam([x, top - 0.84, 0.02], [x, top - 0.19, 1.03], 0.105, CHAR, 4);
      b.turned(x, top + 0.05, 1.1, [[0.06, 0], [0.08, 0.15], [0.047, 0.56], [0.067, 0.83]], 6, CHAR);
    }
    b.block(0, top + 0.85, 1.1, width - 0.78, 0.1, 0.12, CHAR);
  }
  b.at(0, 0, rz, 0, 1, () => cornice(b, width + 0.1, depth + 0.2, h, stone));
  if (variant % 4 === 1) {
    // Missing tiles expose the triangular roof trusses.
    for (let k = 0; k < 5; k++) {
      const x = (k - 2) * (width - 0.52) / 4;
      b.beam([x, h + 0.42, 0.25], [x, h + 1.56, rz - 0.18], 0.11, CHAR, 4);
      if (k !== 1) b.beam([x, h + 1.56, rz - 0.18], [x, h + 0.42, -depth - 0.1], 0.11, CHAR, 4);
    }
    b.beam([-width * 0.5, h + 1.53, rz - 0.18], [width * 0.5, h + 1.53, rz - 0.18], 0.13, CHAR);
  } else {
    b.block(0, h + 0.4, -depth + 0.2, width, 0.61, 0.31, stone);
    for (const s of [-1, 1]) b.block(s * (width / 2 - 0.15), h + 0.4, rz, 0.31, 0.46, depth, stone);
    if (variant % 4 === 2) b.at(width * 0.13, h + 0.41, rz, 0, 1, () => pavilion(b, Math.min(1.2, width * 0.13), stucco));
  }
  if (style === 'market' && variant % 3 !== 0) {
    b.cloth(-width * 0.08, top - 0.27, 0.08, width * 0.73, 0.72, 1.30, variant % 2 ? LINEN : MADDER);
  }
  if (style === 'market') {
    // The frontage sheltered a business before it burnt. Its stock sits well behind the roadside lip.
    const left = -width * .31;
    if (variant % 3 === 0) {
      // Charred split shutters still hang on their lintel; the rest lie against the rear jamb.
      for (let i = 0; i < 6; i++) {
        const x = left + i * .26;
        b.beam([x, .23, -.55 - i * .065], [x + .26, 2.05 + (i % 3) * .19, -.94], .14, CHAR, 4);
      }
      for (let i = 0; i < 3; i++) b.beam([-.15, .25, -1.23 + i * .19], [width * .29, .49 + i * .07, -1.36 + i * .16], .13, CHAR, 5);
    } else {
      b.block(0, .8, -1.15, width * .66, .14, 1.22, CHAR);
      for (const s of [-1, 1]) b.block(s * width * .255, .18, -1.16, .16, .63, 1.05, CHAR);
      if (variant % 3 === 1) {
        for (let i = 0; i < 5; i++) {
          const x = left + .43 + i * .48, r = .17 + (i % 3) * .052;
          b.turned(x, .95, -1.23 + (i % 2) * .26, [[r * .64, 0], [r * .94, .075], [r * 1.13, r * 1.29], [r * .85, r * 1.96], [r * .63, r * 2.23], [r * .86, r * 2.31], [r * .86, r * 2.43]], b.simple ? 7 : 11, i % 3 === 0 ? 38 : 25);
        }
      } else {
        for (let i = 0; i < 3; i++)b.beam([left + .29, .97 + i * .12, -1.3 - i * .13], [left + 2.34, .97 + i * .12, -1.24 - i * .13], .146, i % 2 ? LINEN : MADDER, 8);
        b.cloth(width * .15, .99, -.64, .77, .53, .16, LINEN);
      }
    }
  }
  if (style !== 'market') b.cloth(-bay * 0.48, spring + 0.52, -0.29, bay * 0.69, 1.33, 0.10, LINEN);
  return h;
}

// A chain of arch bays under a massive aqueduct. A broken end exposes the thickness of the stone.
export function arcade(b: Masonry, bays: number, width: number, spring: number, depth: number, stone = BASALT) {
  const r = width * 0.42, rise = r * 0.85;
  for (let i = 0; i <= bays; i++) {
    const x = (i - bays / 2) * width;
    b.block(x, -0.62, 0, width * 0.19, spring + 0.62, depth, stone);
    b.block(x, spring - 0.29, 0, width * 0.25, 0.30, depth + 0.27, PAVER);
    b.block(x, -0.38, 0, width * 0.25, 0.8, depth + 0.33, stone);
    if (i < bays) b.arch(x + width / 2, spring, 0, r, rise, depth, stone);
  }
  const top = spring + rise + r * 0.21;
  b.block(0, top, 0, width * bays + width * 0.19, 0.56, depth + 0.33, stone);
  b.block(0, top + 0.55, 0, width * bays + width * 0.26, 0.16, depth + 0.49, PAVER);
}

export function hangingLine(b: Masonry, a: Point, end: Point, sag: number, cloth: boolean) {
  let prev = a;
  for (let i = 1; i <= 12; i++) {
    const t = i / 12, p: Point = [a[0] + (end[0] - a[0]) * t, a[1] + (end[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (end[2] - a[2]) * t];
    b.beam(prev, p, 0.031, IRON, 4);
    if (cloth && i % 3 === 1) b.cloth(p[0], p[1], p[2], 0.31 + b.random() * 0.43, 0.58 + b.random(), 0.13, i === 7 ? MADDER : LINEN);
    prev = p;
  }
}
