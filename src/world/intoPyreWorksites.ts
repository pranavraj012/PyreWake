import { BASALT, CHAR, CINDER, IRON, LINEN, Masonry, PAVER, SANDSTONE, SLATE, type Point } from './masonry.ts';
import { rng } from './regions/build.ts';

const TIMBER = 24, COARSE_LINEN = 55;

/** Pick one of the two stone flags, clinker or loose ash without changing the old layout seed. */
export function kilnTreadMaterial(x: number, z: number, vault: boolean, roll: number) {
  if (z < (vault ? -25.8 : -28.5)) return Math.floor(roll * 4);
  const scorch = vault
    ? .8 * Math.exp(-((Math.abs(x) - 7.5) ** 2 * .23 + (z + 21) ** 2 * .032))
    : Math.exp(-(x * x * .076 + (z + 15) ** 2 * .039));
  const spill = vault
    ? .92 * Math.exp(-((x + 7.4) ** 2 * .16 + (z + 7.9) ** 2 * .058))
    : .89 * Math.exp(-((x - 5.65) ** 2 * .23 + (z + 10.4) ** 2 * .032));
  // The aisle wears down to stone. Powder still collects in joints beside the work benches.
  const aisle = .7 * Math.exp(-(x * x * .092));
  const clinker = .16 + scorch * .46, ash = (.29 - aisle * .17) * (1 - scorch * .84) + spill * .27;
  if (roll < clinker) return 2;
  if (roll < clinker + ash) return 3;
  return roll < (1 + clinker + ash) * .5 ? 0 : 1;
}

function stoker(b: Masonry, foot: Point, grip: Point, rake: boolean) {
  b.beam(foot, grip, .025, IRON, 5);
  const [x, y, z] = foot;
  if (rake) {
    b.beam([x - .17, y, z], [x + .17, y, z], .022, IRON, 4);
    for (let i = -2; i <= 2; i++) b.beam([x + i * .072, y, z], [x + i * .072, y - .025, z + .083], .012, IRON, 4);
  } else {
    b.beam(foot, [x + .094, y + .027, z - .065], .025, IRON, 5);
    b.beam([x + .094, y + .027, z - .065], [x + .095, y + .075, z - .102], .025, IRON, 5);
  }
  const [gx, gy, gz] = grip;
  b.beam([gx + .012, gy - .24, gz + .042], grip, .038, CHAR, 5);
}

function toolRack(b: Masonry) {
  for (const x of [-.58, .58]) {
    b.block(x, -.035, .03, .32, .25, .63, BASALT);
    b.beam([x, .12, -.17], [x + .03, .94, -.24], .052, IRON, 5);
  }
  b.beam([-.68, .91, -.22], [.69, .91, -.22], .046, IRON, 4);
  b.block(.09, .137, .24, 1.42, .076, .52, SANDSTONE);
  stoker(b, [-.56, .21, .42], [-.43, 1.43, -.55], false);
  stoker(b, [-.12, .23, .52], [.06, 1.53, -.67], true);
  stoker(b, [.54, .21, .48], [.38, 1.38, -.59], false);
}

function clinker(b: Masonry, x: number, y: number, z: number, n: number, cold: boolean) {
  for (let i = 0; i < n; i++) {
    const dx = (b.random() - .5) * .98, dz = (b.random() - .5) * .6;
    const top = y + .025 + b.random() * .1, s = .085 + b.random() * .09;
    b.at(x + dx, y, z + dz, b.random() * Math.PI, 1, () => {
      const ridge: Point = [.012, top - y, -.02];
      const base: Point[] = [[-s, 0, s * .52], [0, 0, s * .84], [s * .9, 0, s * .46], [s * .6, 0, -s * .75], [-s * .6, 0, -s * .6]];
      const mat = cold ? i % 3 ? CINDER : SANDSTONE : i % 4 ? CHAR : BASALT;
      for (let j = 0; j < base.length; j++) b.face([base[j], base[(j + 1) % base.length], ridge], mat, .83 + b.random() * .15, .24);
    });
  }
}

function coolingPan(b: Masonry) {
  for (const x of [-.48, .49]) b.block(x, -.053, 0, .29, .27, .58, BASALT);
  b.block(0, .203, 0, 1.43, .063, .73, IRON);
  for (const x of [-.7, .7]) b.block(x, .25, 0, .057, .13, .75, IRON);
  for (const z of [-.35, .35]) b.block(0, .25, z, 1.44, .1, .057, IRON);
  for (const x of [-1, 1]) b.beam([x * .68, .28, -.31], [x * .86, .38, -.31], .035, IRON, 4);
  clinker(b, 0, .271, 0, b.simple ? 6 : 12, false);
}

function ashSieve(b: Masonry) {
  b.block(-.52, -.049, .01, .31, .63, .47, BASALT);
  b.block(.63, -.049, .01, .29, .63, .43, SLATE);
  for (let i = -1; i < 2; i++) b.block(.035, .565, i * .214, 1.68, .067, .198, TIMBER);
  b.cloth(.48, .66, -.16, .53, .35, .51, COARSE_LINEN);
  const sides = b.simple ? 8 : 12;
  b.turned(-.39, .626, -.02, [[.22, 0], [.28, .065], [.27, .14]], sides, TIMBER);
  b.turned(-.39, .751, -.02, [[.235, 0], [.234, .015]], sides, CHAR);
  for (const d of [-.11, 0, .11]) {
    b.beam([-.59, .774, -.02 + d], [-.19, .774, -.02 + d], .008, IRON, 4);
    b.beam([-.39 + d, .774, -.23], [-.39 + d, .774, .18], .008, IRON, 4);
  }
  const x = -.93, z = .32;
  b.turned(x, .012, z, [[.15, 0], [.27, .15], [.29, .33], [.26, .49], [.21, .53]], sides, SANDSTONE);
  b.turned(x, .535, z, [[.24, 0], [.245, .026]], sides, TIMBER);
  b.beam([x - .12, .57, z], [x + .12, .57, z], .027, TIMBER, 4);
  clinker(b, .43, .018, .56, b.simple ? 4 : 7, true);
}

function apron(b: Masonry, width: number, depth: number) {
  // Replaced flags and narrow kerbs collect the grit pushed out from under the objects.
  for (let i = 0; i < (b.simple ? 4 : 7); i++) {
    const x = (b.random() - .5) * width, z = (b.random() - .5) * depth;
    b.slab(x, .037 + b.random() * .018, z, .52 + b.random() * .66, .43 + b.random() * .52, i % 3 ? SLATE : BASALT, .042);
  }
  b.slab(0, .052, -depth * .49, width * .88, .27, PAVER);
}

export function kilnWorksites(vault: boolean, phone: boolean) {
  const b = new Masonry(phone, rng(vault ? 1348 : 2583));
  if (vault) {
    b.at(-8.02, 0, -7.83, .68, 1, () => { apron(b, 2.8, 2.5); ashSieve(b); });
    b.at(7.59, 0, -2.97, -.61, .91, () => { apron(b, 2.9, 2.2); coolingPan(b); });
    b.at(-8.77, 0, -16.8, .4, .85, () => {
      apron(b, 1.37, 2.36);
      b.cloth(0, .31, -.21, 1.2, .28, .33, LINEN);
      b.block(.02, -.04, 0, 1.08, .19, .6, BASALT);
      clinker(b, -.12, .043, .51, b.simple ? 3 : 7, true);
    });
  } else {
    b.at(6.54, 0, -10.73, -.54, 1, () => { apron(b, 2.2, 2.1); toolRack(b); });
    b.at(5.99, 0, -12.39, -.29, 1, () => { apron(b, 1.95, 1.72); coolingPan(b); });
    b.at(-5.69, 0, -4.2, .53, .94, () => {
      apron(b, 2.72, 2.25);
      b.block(0, -.038, -.34, 1.56, .2, .3, SANDSTONE);
      b.block(-.27, -.026, .32, 1.43, .155, .31, BASALT);
      for (let i = -2; i <= 2; i++) {
        const x = i * .19, d = .47 + b.random() * .25;
        b.beam([x + .11, .23, d], [x, .2, -d], .078, CHAR, 5);
      }
      clinker(b, .54, .039, .81, b.simple ? 4 : 8, true);
    });
    b.at(-12.32, 0, 6.78, .17, .85, () => {
      apron(b, 1.85, 1.27);
      b.block(0, -.06, .36, 1.63, .28, .52, BASALT);
      clinker(b, .09, .047, -.16, b.simple ? 4 : 8, true);
      b.beam([-.66, .11, -.49], [.53, .11, -.4], .028, IRON, 5);
    });
  }
  return b.geometry();
}
