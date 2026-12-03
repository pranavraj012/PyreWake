import { arcade, hangingLine, houseFront, pavilion, watchTower } from './cityArchitecture.ts';
import { pilgrimRoad, reeds, ridge, ringCourse, roadPaving } from './cityGround.ts';
import { BASALT, CHAR, PAVER, SANDSTONE, SLATE, Masonry } from './masonry.ts';
import type { Reach } from './reach.ts';

type Section = (name: string, shadow: boolean, draw: (b: Masonry) => void) => void;
const quarterTurn = Math.PI / 2;

function districtGate(b: Masonry, width: number, height: number, depth: number) {
  const radius = width / 2, rise = radius * 0.81;
  for (const side of [-1, 1]) {
    const x = side * (radius + 0.79);
    b.block(x, -0.8, 0, 1.66, height + 0.82, depth, BASALT);
    b.block(x, 0, 0, 2.01, .48, depth + .58, SANDSTONE);
    b.block(x, height - .44, 0, 2.02, .39, depth + .42, PAVER);
  }
  b.arch(0, height, 0, radius, rise, depth, SANDSTONE);
  b.block(0, height + rise + radius * .22, 0, width + 3.48, .38, depth + .67, BASALT);
}

export function burningDistrict(reach: Reach, section: Section) {
  const market = reach.id === 'cloth-market', rise = reach.id === 'procession-rise';
  const widths = market ? [12, 17] : rise ? [13, 13] : [8, 8], end = rise ? -58 : market ? -57 : -54;
  section('broken procession paving', false, b => roadPaving(b, reach));
  for (const side of [-1, 1]) section(side < 0 ? 'west street frontage' : 'east street frontage', true, b => {
    const faceX = side * (widths[side < 0 ? 0 : 1] + 1.65);
    let cursor = 13.2;
    for (let row = 0; row < 9; row++) {
      const w = 6.7 + b.random() * 2.6, z = cursor - w / 2;
      const crossesAlley = side < 0 && ((!market && !rise && cursor > 0 && cursor - w < 8) || (rise && cursor > -17 && cursor - w < -7));
      const setback = crossesAlley ? (rise ? 10.5 : 14.0) : b.random() * .8;
      const x = faceX + side * setback, variant = row + (side < 0 ? 2 : 5) + (market ? 2 : rise ? 1 : 0);
      b.at(x, 0, z, -side * quarterTurn, 1, () => houseFront(b, w - .24, 4.1 + b.random() * 1.7, variant, 'market'));
      if (!b.simple && row % 3 === 2) b.at(x + side * 7.5, .1, z - 1.3, -side * quarterTurn, 1, () => watchTower(b, 9 + row * .63, 2.0, variant % 2 ? 'spire' : 'dome'));
      cursor -= w;
    }
  });
  section('processional gate and skyline', true, b => {
    b.at(0, 0, end, 0, 1, () => districtGate(b, 9.1, 4.8, 2.85));
    b.at(-8.62, -.15, end - 1.64, 0, 1, () => watchTower(b, 10.85, 2.67));
    b.at(8.48, -.18, end - 1.07, 0, 1, () => watchTower(b, 12.12, 2.44, 'spire'));
    b.at(-19, .1, end - 3.0, .08, 1, () => arcade(b, 3, 5.0, 3.19, 2.54));
    b.at(19, .1, end - 4.3, -.18, 1, () => arcade(b, 3, 5.0, 3.39, 2.54));
    // A roofed memorial deep inside the gate replaces the empty bright horizon through its arch.
    b.at(2.6, .12, end - 24.7, 0.13, 1, () => { b.block(0, -1, 0, 16, 3.2, 9, BASALT); b.at(0, 2.2, 0, 0, 1, () => pavilion(b, 3.76)); });
    for (const [x, z, h, r] of [[-22, -32, 16, 2.91], [24, -25, 11, 2.63], [-41, -45, 19, 3.61], [36, -47, 16, 2.98]])
      b.at(x, 0, end + z, 0, 1, () => watchTower(b, h, r, 'spire'));
  });
  section('suspended funeral linens', false, b => {
    const count = market ? 4 : rise ? 2 : 3;
    for (let i = 0; i < count; i++) {
      const z = -3.4 - i * 13.6;
      hangingLine(b, [-widths[0] - 1.6, 8.1 + i * .14, z], [widths[1] + 1.61, 7.42, z - 4 - i], .84 + i * .19, true);
    }
  });
}

function memorialHall(b: Masonry, w: number, h: number) {
  b.block(0, -5.8, -1.5, w + 2.3, 6.8, 9, BASALT);
  b.at(0, 1, 2.7, 0, 1, () => arcade(b, 3, w / 3, h, 2.08));
  for (const side of [-1, 1]) b.block(side * w * .49, 1, -1, w * .1, h + 2.4, 7, SANDSTONE);
  b.at(-w * .18, h + 3.35, -1.6, 0, 1, () => pavilion(b, 1.92));
}

export function lastPyreDistrict(reach: Reach, section: Section) {
  section('circular memorial floor', false, b => {
    pilgrimRoad(b, -23.6, -8, () => 0, 3.35);
    pilgrimRoad(b, 4.3, 22.6, z => Math.sin(z * .12) * .45, 4.23);
    for (const radius of [4.6, 5.41, 7.2]) ringCourse(b, 0, -.85, radius, radius + .61, Math.ceil(radius * 3.6), radius > 7);
    for (const p of reach.props ?? []) if (p.lit) { ringCourse(b, p.x, p.z, 3.33, 3.89, 20); ringCourse(b, p.x, p.z, 3.97, 4.25, 24, true); }
  });
  section('vaulted cremation court', true, b => {
    // Offset pavilions and broken cloisters leave the north, east and southern passages clear.
    b.at(-17, 0, -25.1, 0.04, 1, () => memorialHall(b, 17.8, 4.8));
    b.at(12.9, .4, -26.7, -.12, 1, () => arcade(b, 3, 5.6, 4.8, 3.35));
    b.at(24.7, 0, -18, -.15, 1, () => watchTower(b, 8.9, 2.85));
    b.at(-26, 0, 5, quarterTurn, 1, () => arcade(b, 4, 5.8, 4.25, 2.9));
    b.at(-23.3, .35, 22.9, .13, 1, () => pavilion(b, 2.43));
    b.at(26, 0, 16.1, -quarterTurn, 1, () => arcade(b, 2, 5.5, 3.8, 3));
  });
  section('distant funerary towers', false, b => {
    b.at(-32.8, 1.6, -43.4, .2, 1, () => watchTower(b, 11.5, 3.16, 'spire'));
    b.at(24.1, 2.5, -58, .14, 1, () => watchTower(b, 15.8, 3.4, 'spire'));
    b.at(7.8, 1.3, -44.5, -.24, 1, () => arcade(b, 4, 6.8, 5.4, 3.4));
  });
}

function kiln(b: Masonry, r: number, height: number) {
  // The funnel narrows above a squat fire chamber; soot marks the iron hoops and open mouth.
  b.turned(0, -.65, 0, [[r * 1.3, 0], [r * 1.3, 1], [r * 1.16, 1.35], [r * 1.06, 2.05], [r * .64, 3.34], [r * .46, 3.67],
  [r * .43, height * .58], [r * .31, height - .46], [r * .42, height - .31], [r * .42, height]], b.simple ? 10 : 16, BASALT);
  for (const [f, rad] of [[.56, .46], [.81, .39], [.98, .42]]) b.turned(0, height * f - .65, 0, [[r * rad, 0], [r * rad, .16]], 12, CHAR);
  b.arch(0, .37, r * 1.12, r * .52, .94, 0.47, SANDSTONE, false);
  b.block(0, .04, r * 1.13, r * .92, .74, .18, CHAR);
}

export function ashDistrict(reach: Reach, section: Section) {
  const pyres = reach.id === 'pyres', road = reach.id === 'road';
  section('worn funerary paths', false, b => {
    if (pyres) {
      pilgrimRoad(b, -58, 20, z => z < 0 ? Math.min(24, Math.max(0, -z - 7) * .5) + Math.sin(z * .15) * 1.05 : Math.sin(z * .17), 3.35);
      for (const p of reach.props ?? []) if (p.model.startsWith('ashPyre')) ringCourse(b, p.x, p.z, 2.3 * (p.s ?? 1), 2.71 * (p.s ?? 1), 19, true);
    } else if (road) pilgrimRoad(b, -145, -64, z => 24 + Math.sin(z * .11) * .79, 3.8);
    else {
      pilgrimRoad(b, -219, -152, z => 24 + Math.sin(z * .1) * 1.01, 2.75);
      ringCourse(b, 24, -186, 10.32, 10.74, 46, true);
    }
  });
  section('crematory ruins', true, b => {
    if (pyres) {
      b.at(-37.5, 1, -13.2, quarterTurn, 1, () => memorialHall(b, 16.4, 3.91));
      b.at(-22, .25, -64.9, .08, 1, () => arcade(b, 4, 5.4, 5, 3.4));
      b.at(10.7, -.15, -65.9, -.17, 1, () => kiln(b, 3.12, 13.8));
      b.at(35.4, .05, -54.7, -.2, 1, () => kiln(b, 2.87, 10.2));
      b.at(40.3, 1, -17.5, -quarterTurn, 1, () => arcade(b, 3, 6.3, 3.7, 2.6));
    } else if (road) {
      b.at(11.2, .3, -79.6, quarterTurn, 1, () => arcade(b, 4, 5.6, 4.4, 2.5));
      b.at(39.4, .3, -143.2, -.17, 1, () => kiln(b, 3.52, 12.9));
      b.at(8, .3, -151.2, .09, 1, () => memorialHall(b, 17.0, 4.3));
    } else {
      b.at(42.2, .4, -221.8, -.1, 1, () => memorialHall(b, 18.4, 4.1));
      b.at(10.7, .1, -223.7, .07, 1, () => watchTower(b, 9.9, 3.61, 'spire'));
      b.at(-14.1, 1, -187.4, quarterTurn, 1, () => arcade(b, 4, 5.5, 4.1, 2.75));
      b.at(63, .1, -178, -.04, 1, () => kiln(b, 3.2, 11.7));
    }
  });
}

export function hillDistrict(reach: Reach, section: Section) {
  const shore = reach.id === 'shore-steps';
  section('stratified gorge', false, b => {
    for (const slab of reach.ground) if (slab.kind === 'box') {
      b.block((slab.x0 + slab.x1) / 2, -4.7, (slab.z0 + slab.z1) / 2, slab.x1 - slab.x0, slab.top + 4.52, slab.z1 - slab.z0, SLATE);
    }
    for (const side of [-1, 1]) ridge(b, side, shore ? 15.8 : 15.2, -63, 14, shore ? 13.6 : 16.8, -.9);
    // The exposed rock below the skyline reaches behind the gate, enclosing the saddle at its head.
    b.at(0, -1.0, -48, quarterTurn, 1, () => ridge(b, 1, 0, -44, 44, 13.8));
    for (const [x, z, r, h] of [[-15, -54, 8.1, 7.4], [13.3, -61, 13.4, 7.2], [-1, -66, 8.2, 6.8]]) {
      b.turned(x, -2, z, [[r * 1.36, 0], [r * 1.24, h * 0.41], [r * 1.25, h * 0.47], [r * 0.98, h * .86], [r * 0.89, h + 2.03]], 9, BASALT);
    }
  });
  section('hillside hospices', true, b => {
    if (shore) {
      b.at(-10.8, 1.1, -5.3, quarterTurn, 1, () => {
        b.block(0, -3.2, -2.6, 9.24, 3.15, 6.5, SLATE);
        houseFront(b, 8.72, 5.8, 3, 'ward');
      });
      b.at(13.0, 2.31, -8.1, -quarterTurn, 1, () => {
        b.block(0, -4.2, 0, 17.96, 4.13, 3.18, SLATE);
        arcade(b, 3, 5.6, 2.71, 2.6);
      });
      b.at(-11.6, 2.5, -24.0, .13, 1, () => memorialHall(b, 10.85, 3.16));
      b.at(11.6, 3.8, -37.0, -.09, 1, () => watchTower(b, 10.7, 2.35));
    } else {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++)b.at(side * (12.42 + i * .28), 0.05, -1.3 - i * 8.4, -side * quarterTurn, 1, () => houseFront(b, 8.3, 5.0, i + 4, 'ward'));
      }
      b.at(-11.8, 2.18, -43.6, .17, 1, () => memorialHall(b, 10.8, 4.8));
      b.at(10.6, 2.2, -44.5, -.08, 1, () => watchTower(b, 9.99, 2.4, 'spire'));
    }
  });
  section('high ridge sanctuary', false, b => {
    b.at(-15, 7.1, -54, 0.17, 1, () => watchTower(b, 11.8, 3.1, 'spire'));
    b.at(13.3, 6.8, -61, -.14, 1, () => memorialHall(b, 20, 4.2));
    b.at(-1, 6.4, -66, 0.04, 1, () => watchTower(b, 14.6, 3.8));
  });
}

export function ghatDistrict(reach: Reach, section: Section) {
  const steps = reach.id === 'ferry-steps', toll = reach.id === 'toll-quay', z = steps ? -38 : toll ? -53 : -51;
  section('flooded waterworks', true, b => {
    // Interrupted bridge on the diagonal. The ferry is visible through its open central span.
    b.at(-15.5, -2.1, z, -0.21, 1, () => arcade(b, 4, 7.45, 4.6, 2.63, SLATE));
    b.at(23.6, -2.65, z - 8.3, -0.21, 1, () => arcade(b, 2, 7.45, 4.6, 2.63, SLATE));
    b.at(-30.3, -0.2, z - 3, .1, 1, () => watchTower(b, 9.9, 2.6));
    b.at(20.3, -.2, z - 11.5, -.26, 1, () => watchTower(b, 12.9, 2.77, 'spire'));
    if (steps) {
      b.at(14.7, 2.2, 20.1, -quarterTurn, 1, () => houseFront(b, 10.8, 6.4, 3, 'river'));
      b.at(-19.1, 2.1, 18.5, quarterTurn, 1, () => arcade(b, 3, 6.7, 4.05, 3.11, SLATE));
    } else {
      b.at(-15.9, -.06, -6.9, quarterTurn, 1, () => houseFront(b, 8.65, 5.03, toll ? 2 : 5, 'river'));
      b.at(16.2, -.21, -13.5, -quarterTurn, 1, () => memorialHall(b, 12.75, 3.8));
    }
  });
  section('eroded river terraces', false, b => {
    const shoreX = steps ? -28.7 : -21.3;
    for (let i = 0; i < 7; i++) {
      const x = shoreX - i * .93, y = -1.23 + i * .29;
      for (let j = 0; j < 6; j++)b.block(x, y, -14 - j * 2.8 + (i % 2) * .24, 1.6, 0.49, 2.72 + b.random() * .22, b.random() < .35 ? BASALT : SLATE);
    }
    for (let i = 0; i < (b.simple ? 6 : 14); i++) reeds(b, shoreX - b.random() * 5.4, 0.16, -8.5 - b.random() * 23.4, b.simple ? 9 : 18);
    b.at(-48, -.6, z - 22, 0.1, 1, () => memorialHall(b, 24.1, 4.8));
    b.at(33, -1, z - 29, -.11, 1, () => watchTower(b, 14.3, 3.14));
  });
}
